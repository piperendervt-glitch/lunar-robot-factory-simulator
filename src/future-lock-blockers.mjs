import {lockLoads,lockPipes,axis} from './future-airlock-spec.mjs'

const {sin,cos}=Math
const num=v=>v.toFixed(6)
const pipes=lockPipes.map(({angle,distance,radius})=>
 [distance*cos(angle),axis+distance*sin(angle),radius])
// First four travel with the tender. The other four are on pallets.
const boxes=[
 [1.65,0,.89],[.355,.715,.34],[-1.87,0,1.09],[.205,.695,.455],
 [.145,.548,1.445],[.25,.247,.673],[-1.14,.485,1.645],[.25,.247,.673],
 ...lockLoads.flatMap(([x,s,n])=>[[x,2.679*s,.085+.332*n],[.987,.4,.332*n]])
]
// The centre and half-size of each obstruction occupy consecutive
// entries. Keep the two ranges independent when pallets are moved.
export const lockBoxEnds=new Int32Array([boxes.length-2*lockLoads.length,boxes.length])
const array=items=>'vec3['+items.length+']('+items.map(p=>'vec3('+p.map(num)+')').join()+')'

// Intersect cones in the local lock frame. Radius is at the source,
// not a screen-space blur. The extrusion of a circular pipe covers a
// strip in the projected source. Integrate both edges so a thin rail
// cannot eclipse a wide patch, even when the axis ray hits its centre.
export const lockBlockers=`
 uniform float lockCar;
 const vec3 lockRuns[5]=${array(pipes)};
 float runShade(vec2 p,vec2 d,vec2 centre,float width,float radius){
  float t=dot(centre-p,d)/max(.00001,dot(d,d));
  if(t<=0.||t>=1.)return 1.;
  float dist=length(p+t*d-centre),r=.004+radius*t;
  return 1.-smoothstep(-r,r,width-dist)+smoothstep(-r,r,-width-dist);
 }
 // Project the box onto planes normal to the segment. Separating
 // directions are the three cross products of the ray with its edges.
 float boxTransmission(vec3 p,vec3 d,vec3 centre,vec3 halfSize,vec3 radius){
  vec3 q=p-centre;
  vec3 a=abs(d);
  float t=-dot(q,d)/max(.00001,dot(d,d));
  if(all(lessThan(abs(q),halfSize))||t<0.||t>1.)return 1.;
  vec3 span=a.yzx*halfSize.zxy+a.zxy*halfSize.yzx;
  vec3 scale=inversesqrt(max(vec3(.000001),a.yzx*a.yzx+a.zxy*a.zxy));
  // Width of an elliptical emitter projected onto each separating axis.
  vec3 da=radius.yzx*a.zxy,db=radius.zxy*a.yzx;
  vec3 r=.006+t*scale*sqrt(da*da+db*db);
  vec3 s=abs(cross(q,d));
  vec3 blocked=smoothstep(-r,r,(span-s)*scale)
              -smoothstep(-r,r,(-span-s)*scale);
  blocked=mix(blocked,vec3(1.),greaterThanEqual(scale,vec3(999.)));
  return 1.-min(blocked.x,min(blocked.y,blocked.z));
 }
 float boxShade(vec3 p,vec3 d,vec3 centre,vec3 halfSize,float radius){
  return boxTransmission(p,d,centre,halfSize,vec3(radius));
 }
 const vec3 boxes[${boxes.length}]=${array(boxes)};
 // D3D inlines the full silhouette for each box at a fixed count.
 // Keep this faster path on the shell and deck, which fill the view.
 // For the smaller receivers a loop saves substantial link time.
 #if defined(TOUR_SOFT_SUN) && !defined(SURFACE_SCANS) && !defined(LOCK_TYRE)
  uniform ivec2 lockBoxEnds;
 #else
  const ivec2 lockBoxEnds=ivec2(${lockBoxEnds.join()});
 #endif
 float movingPath(vec3 p,vec3 emitter,vec2 spanLight){
  vec3 d=emitter-p;
  vec3 car=p-vec3(lockCar,0.,0.);
  bool truck=lockCar<=12.&&min(car.x,car.x+d.x)<2.2&&max(car.x,car.x+d.x)>-2.2;
  // Lower plate seen through the gap under the chassis. Intersect
  // the near face, not the centre of the entire truck.
  float v=1.;
  if(truck&&p.z<.388&&emitter.z>.388){
   float t=(.388-p.z)/d.z;
   vec2 r=(.006+spanLight*t);
   vec2 hit=abs(car.xy+t*d.xy),span=vec2(1.985,.706);
   vec2 cover=smoothstep(-r,r,span-hit)-smoothstep(-r,r,-span-hit);
   v=1.-cover.x*cover.y;
  }
  #ifdef LOCK_TYRE
   // Cross-sections of the nearest mesh wheel, from the first
   // grouser to the axle. A point just outside the contact patch
   // can still be screened from a low emitter on the opposite side.
   vec2 wheelSide=mix(vec2(-1.),vec2(1.),greaterThanEqual(car.xy,vec2(0.)));
   vec2 offset=car.xy-wheelSide*LOCK_TYRE.xy;
   if(truck&&d.z>.04&&abs(offset.x)<1.37&&abs(offset.y)<.87){
    const vec3 heights=vec3(.024,.159,LOCK_TYRE.z);
    for(int j=0;j<3;j++){
     float h=heights[j],t=(h-p.z)/d.z;
     if(t<=0.||t>1.)continue;
     vec2 span=vec2(sqrt(h*(2.*LOCK_TYRE.z-h)),LOCK_TYRE.w);
     vec2 r=(.006+t*spanLight),hit=abs(offset+t*d.xy);
     vec2 cover=smoothstep(-r,r,span-hit)-smoothstep(-r,r,-span-hit);
     v=min(v,1.-cover.x*cover.y);
    }
   }
  #endif
  if(truck)for(int i=0;i<lockBoxEnds.x;i+=2)v=min(v,boxTransmission(car,d,boxes[i],boxes[i+1],spanLight.xyy));
  return v;
 }
 float fittingPath(vec3 p,vec3 emitter,float radius){
  vec3 d=emitter-p;
  float v=1.;
  bool pallets=p.z<1.65&&abs(p.y)>1.5;
  if(pallets)for(int i=lockBoxEnds.x;i<lockBoxEnds.y;i+=2)v=min(v,boxShade(p,d,boxes[i],boxes[i+1],radius));
  float side=p.y>0.?1.:-1.;
  vec3 q=vec3(p.x,abs(p.y),p.z),r=vec3(d.x,d.y*side,d.z);
  // Service trays project radially from the shell. Project the cone
  // into their two local cross-sections, including the cable crowns.
  float wall=length(q.yz-vec2(0.,2.24));
  // The highest deck vertex is at zero. Even with the 6 mm normal
  // offset it never reaches either the trays or the pipe bank. Keep
  // the radial rib test below: the bottom corners can reach its rim.
  #if !defined(LOCK_TYRE) || !defined(TOUR_SOFT_SUN)
  if(wall>3.4&&q.z>3.8&&abs(q.x)<9.36){
   for(int i=0;i<2;i++){
    vec2 axis=i==0?vec2(.76219,.64727):vec2(.22875,.97348);
    vec2 b=vec2(-axis.y,axis.x),at=q.yz-vec2(0.,2.24);
    vec2 a=vec2(dot(at,axis),dot(at,b)),u=vec2(dot(r.yz,axis),dot(r.yz,b));
    if(a.x>3.55&&abs(a.y)<.8)
     v*=runShade(a*vec2(1.,.6),u*vec2(1.,.6),vec2(3.664,0.),.118,radius);
   }
  }
  #endif
  // The first crossed stiffener screens the grazing rays. Beyond
  // it the same straight ray is already inside the clear aperture.
  if(wall>3.72&&abs(r.x)>.001){
   float pitch=2.;
   float rib=pitch*round((q.x+sign(r.x)*1.)/pitch)-sign(r.x)*.073;
   float t=(rib-q.x)/r.x;
   if(t>0.&&t<1.&&abs(rib)<9.){
    float h=length(q.yz+t*r.yz-vec2(0.,2.24));
    float cone=.004+radius*t;
    v*=1.-smoothstep(3.764-cone,3.764+cone,h);
   }
  }
  if(q.y>2.8){
   // The exit and check displays have opaque backs. They are on
   // the starboard wall only. The other side has a clear aisle.
   if(p.y<0.&&q.z<2.9){
    for(int i=0;i<2;i++)
     v=min(v,boxShade(q,r,vec3(.83+1.72*float(i),3.006,2.04),vec3(.613,.074,.213),radius));
   }
   #if !defined(LOCK_TYRE) || !defined(TOUR_SOFT_SUN)
   if(p.z>2.1&&p.z<4.5&&abs(p.x)<9.36){
    for(int i=0;i<5;i++)v*=runShade(q.yz,r.yz,lockRuns[i].xy,lockRuns[i].z,radius);
   }
   #endif
   float bracket=clamp(2.*round(.5*p.x),-8.,8.);
   v=min(v,boxShade(q,r,vec3(bracket,3.31,.756),vec3(.074,.177,.799),radius));
   float rack=q.x< -1.73?-7.36:3.9;
   v=min(v,boxShade(q,r,vec3(rack,3.45,1.048),vec3(.427,.204,.891),radius));
   for(int j=0;j<2;j++)
    v*=runShade(q.yz,r.yz,vec2(3.402,1.58+.131*float(j)),.052,radius);
  }
  if(pallets){
   if(q.z<.009&&q.y>2.274&&q.y<3.05&&r.z>.0001){
    float t=(.009-q.z)/r.z;
    float pitch=10./84.;
    float gap=abs(mod(q.x+t*r.x,pitch)-.5*pitch);
    float pen=.001+radius*t;
    v*=mix(smoothstep(.016-pen,.016+pen,gap),1.-.032/pitch,smoothstep(.02,.06,pen));
   }
   if(abs(p.x)>2.5&&abs(p.x)<8.94){
    v*=runShade(q.yz,r.yz,vec2(2.14,.592),.019,radius);
    v*=runShade(q.yz,r.yz,vec2(2.14,1.093),.034,radius);
    float post=sign(p.x)*(2.5+1.288*round((abs(p.x)-2.5)/1.288));
    v=min(v,boxShade(q,r,vec3(post,2.14,.543),vec3(.031,.031,.543),radius));
   }
  }
  // The rear coaming face clips rays from the sunlit approach.
  if(emitter.x>9.49&&p.x<9.49){
   float t=(9.49-p.x)/d.x;
   vec2 h=abs(p.yz+t*d.yz-vec2(0.,2.24));
   // Apron light occupies the lower half of the opening. Project
   // its horizontal and vertical half extents separately.
   float rim=min(min((2.35-h.x)/radius,(2.3-h.y)/1.135),
                 (4.31-h.x-h.y)/length(vec2(radius,1.135)));
   v*=smoothstep(-t,t,rim);
  }
  return v;
 }
 float lockPath(vec3 p,vec3 emitter,float radius){
  return movingPath(p,emitter,vec2(radius))*fittingPath(p,emitter,radius);
 }
`
