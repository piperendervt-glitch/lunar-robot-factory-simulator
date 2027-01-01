import * as T from 'three'
import {SUN_RADIUS,SOIL,terrainLight} from './physics.mjs'
import {NEAR_ICE,terrainNodes,changedNodes} from './terrain.mjs'
import {LEGS,FOOT,foundation,pose,ground} from './sim.mjs'
import {rayUniforms,rayDeclarations} from './ray-light.mjs'
import {bodies} from './yards.mjs'
import {ranges,rangeTest} from './visit-sun.mjs'
import {cacheShadows} from './shadow-cache.mjs'

export const spread=Math.tan(SUN_RADIUS)
export const penumbra=d=>2*d*spread
export const shadowLength=(h,el)=>h/Math.tan(el)
// Very weak diffuse return from the sunlit rim to the cold trap.
export function rimBounce(w,goal){
 const {x,y,r}=NEAR_ICE
 const weight=Math.max(0,1-Math.hypot(goal.x-x,goal.y-y)/r)
 if(!weight||w.sun.z<=0)return 0
 let lit=0
 for(let i=0;i<8;i++){
  const a=x+r*Math.cos(i*Math.PI/4),b=y+r*Math.sin(i*Math.PI/4)
  lit+=terrainLight(w.sun,a,b,ground(a,b,w)+.05,w)
 }
 return weight*lit/8*.04*SOIL.albedo*w.sun.z
}

// Two overlapping light-space windows. A near receiver can have a very
// distant caster, so both windows include the same long stretch along the ray.
const params={value:new T.Vector4()}
const discWeight={value:1}
const farHeight={value:96}
const rowOffset={value:0}
const blendCentre={value:new T.Vector4(.5,.5,.5,.5)}
// Contact rows, cubic rows, lower-quality disc rays and high-quality
// disc pairs. Keep the filter extents as data. D3D otherwise expands
// the depth comparison, including the staggered row lookup, per tap,
// twice for each material that can see both solar windows.
const sunSamples={value:new Int32Array([3,4,6,8])}
export function solarMaps(scene,sun,maxSize=4096,tour=false){
 const distant=new T.DirectionalLight(0xffffff,0)
 scene.add(distant,distant.target)
 const reuse=cacheShadows(scene,sun,distant,blendCentre.value)
 let sleeping=false
 function window(light,width,height,range,n,m,bias,lift=0){
  const s=light.shadow,c=s.camera
  c.up.set(0,0,1)
  if(s.mapSize.x!==n||s.mapSize.y!==m){
   s.map?.dispose();s.map=null
   s.mapSize.set(n,m)
  }
  s.normalBias=bias
  s.bias=-.004/(2*range)
  Object.assign(c,{left:-width/2,right:width/2,top:lift+height/2,bottom:lift-height/2,near:1,far:2*range+1})
  c.updateProjectionMatrix()
 }
 return (direction,enabled,{shadow=2,distance=600,soft=true,solarDisc=false,traced=false,level,tourVR,surfaceNight=false}={},park,world,blend=1)=>{
  let range=distance+40
  const n=[512,1024,2048,4096][shadow]
  // Three keys every lit program on the number of shadow-casting lights.
  // Keep both bindings at sunset, but only render a missing map (a cold
  // night load or resize). The direct solar intensity is already zero.
  const dark=!tour&&surfaceNight&&!enabled&&shadow>0&&!traced
  if(sleeping&&!dark)sun.shadow.autoUpdate=distant.shadow.autoUpdate=true
  sleeping=dark
  sun.castShadow=distant.castShadow=(enabled||dark)&&shadow>0&&!traced
  if(!sun.castShadow){
   // An unshadowed tour can follow the full desktop view directly.
   // Leave no interleaved projection active during the transition.
   if(tour){
    distant.shadow.rowOffset=rowOffset.value=0
    scene.userData.visitBounds?.()
   }
   reuse(false)
   return
  }
  // At grazing incidence a 34 m tower can shade a receiver more than a
  // kilometre away. Extend both depth intervals, preserving texel pitch.
  if(park?.length){
   const p=sun.target.position
   for(const t of park)if(t.ready||t.stages){
    const x=t.x-p.x,y=t.y-p.y
    if(Math.abs(x*direction.y-y*direction.x)<distance+40)
     range=Math.max(range,Math.abs(x*direction.x+y*direction.y)+40)
   }
  }
  sun.position.copy(sun.target.position).addScaledVector(direction,range+1)
  distant.position.copy(sun.position)
  distant.target.position.copy(sun.target.position)
  const near=solarDisc&&shadow===3?Math.min(5120,maxSize):n
  window(sun,32,18,range,near,near,.004+14/near)
  // For a 26 m throw the full penumbra measures only 24 cm. Give
  // the long axis of the wide tour window a sub-penumbra sample.
  const columns=tour&&!tourVR&&shadow>=2?Math.min(maxSize,8192):Math.min(4096,2*n)
  // The upper process decks are 70 m above the station. A symmetric
  // 96 m window cut them in half when viewed from a passenger seat,
  // reporting full sunlight above the cut. Keep the wider window on
  // the elevation range of the survey, with a guard around the eye.
  farHeight.value=tour?128:96
  const lift=tour?Math.max(-32,Math.min(32,-174-sun.target.position.z)):0
  window(distant,2*distance,farHeight.value,range,columns,n,.012+70/n,lift)
  rowOffset.value=tour&&!tourVR&&shadow>=2&&scene.userData.staggerSun?n/(2*columns):0
  distant.shadow.rowOffset=rowOffset.value
  if(dark){
   for(const s of [sun.shadow,distant.shadow]){
    s.autoUpdate=false
    s.needsUpdate=!s.map
   }
  }
  // Discard any daylight cache so sunrise always renders current geometry.
  reuse(!dark&&level==='high'&&shadow===2&&world&&!world.lineWork,direction,range,distance)
  discWeight.value=blend
  params.value.set(distance,2*range,soft&&blend>0?spread:0,shadow)
  if(tour)scene.userData.visitBounds?.({tourVR,shadow,distance,soft},params.value,blend)
 }
}

// Above the reach of the near window the usual 18 m look-ahead can
// leave its entire resolution in empty space. Track the receiving
// surface under the lower half of the frame. This moves only the
// orthographic crop, never the light, the observer or the far map.
export function groundWindow(sun,camera,beam,ground,height){
 const {shadow,target}=sun,c=shadow.camera
 const eye=camera.position
 const ray=eye.clone().set(0,-.5/camera.projectionMatrix.elements[5],-1)
  .applyQuaternion(camera.quaternion).normalize()
 const blend=T.MathUtils.smoothstep(height,7,12)*T.MathUtils.smoothstep(-ray.z,0,.12)
 if(!blend)return
 const pitch=Math.max(.08,-ray.z),reach=(c.far-c.near)/4
 // A damped height solve follows a ramp continuously. Picking the first
 // crossing instead can jump between two banks when looking over a lip.
 let d=Math.min(reach,height/pitch)
 const p=eye.clone()
 for(let i=0;i<6;i++){
  p.copy(eye).addScaledVector(ray,d)
  const level=ground(p.x,p.y)
  d=.5*(d+T.MathUtils.clamp((eye.z-level)/pitch,0,reach))
 }
 p.copy(eye).addScaledVector(ray,d)
 p.z=ground(p.x,p.y)+2
 p.lerp(target.position,1-blend)
 // Keep the world lattice fixed during a pan, down to a single texel.
 const axis=eye.clone().set(-beam.y,beam.x,0).normalize()
 const offset=step=>Math.round(axis.dot(p)/step)*step-axis.dot(target.position)
 const x=offset(32/shadow.mapSize.x)
 axis.crossVectors(beam,axis)
 const y=offset(18/shadow.mapSize.y)
 c.left=x-16;c.right=x+16;c.bottom=y-9;c.top=y+9
 c.updateProjectionMatrix()
}

const filters=`
 #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS >= 2
 uniform vec4 sunDisk,sunBlendCentre;
 uniform ivec4 sunSamples;
 uniform float farHeight,rowOffset;
 // In the wide projection a pair of rows carries two different
 // horizontal samples per column. Undo the shear for the *physical*
 // solar disc. Locate each of its taps in the interleaved depth image.
 bool pairedRows=false;
 ivec2 rowAddress(ivec2 cell,ivec2 size){
  int y=2*cell.y+(cell.x&1);
  return clamp(ivec2((cell.x+y-size.y/2)/2,y),ivec2(0),size-1);
 }
 // In a pair, the left sample is 1/4 of a virtual cell below centre,
 // and the right one is 1/4 above. Account for this on sloping walls.
 float subrow(float x){return .5*mod(x,2.)-.25;}
 vec4 sunDepth(sampler2D tex,vec2 p){
  vec4 depth=vec4(1.);
  if(pairedRows){
   ivec2 size=textureSize(tex,0);
   ivec2 cell=ivec2(floor(p*vec2(size)*vec2(2.,.5)));
   depth=texelFetch(tex,rowAddress(cell,size),0);
  }else depth=textureLod(tex,p,0.);
  return depth;
 }
 #if defined(WHEEL_TRAIL) || defined(PLANE_RECEIVER) || defined(SHELL_OPTICS)
  #define AREA_RECEIVER
  vec2 pixelVariance;
 #endif
 #ifdef PLANE_RECEIVER
 // Long flat walls can span metres of depth within the filter kernel.
 // Compare each sampled depth with the plane at that texel centre.
 vec2 planeRate=vec2(0.),planeSize=vec2(1.);
 bool facesSun=true;
 #endif
 float blockerGap(sampler2D tex,vec3 p,vec2 offset){
  #ifdef PLANE_RECEIVER
   vec2 centre=(floor((p.xy+offset)*planeSize)+.5)/planeSize;
   if(pairedRows)centre.y+=subrow(floor((p.x+offset.x)*planeSize.x))/planeSize.y;
   p.z+=dot(planeRate,centre-p.xy);
  #endif
  return (p.z-unpackRGBAToDepth(sunDepth(tex,p.xy+offset)))*sunDisk.y;
 }
 // The maps contain packed depths with NEAREST sampling. Interpolate
 // visibility after comparison. Interpolating depths invents blockers
 // halfway between the foreground and the ground behind it.
 #ifndef TOUR_POINT_SUN
 float solarTap(sampler2D tex,vec3 p,vec2 size,vec2 offset){
  vec2 f=fract((p.xy+offset)*size-.5);
  vec2 a=offset-f/size,b=a+1./size;
  #ifdef PLANE_RECEIVER
   // Four comparisons of one bilinear sample share a single cell.
   // The two x coordinates and two y coordinates are each projected
   // once, preserving the order and centres of all four depth tests.
   vec2 low=planeRate*((floor((p.xy+a)*size)+.5)/size-p.xy);
   vec2 high=planeRate*((floor((p.xy+b)*size)+.5)/size-p.xy);
   vec4 z=p.z+(vec4(low.x,high.x,low.x,high.x)+vec4(low.yy,high.yy));
   if(pairedRows){
    float dy=subrow(floor((p.x+a.x)*size.x))*planeRate.y/size.y;
    z+=vec4(dy,-dy,dy,-dy);
   }
   vec4 gap=(z-vec4(unpackRGBAToDepth(sunDepth(tex,p.xy+a)),
                    unpackRGBAToDepth(sunDepth(tex,p.xy+vec2(b.x,a.y))),
                    unpackRGBAToDepth(sunDepth(tex,p.xy+vec2(a.x,b.y))),
                    unpackRGBAToDepth(sunDepth(tex,p.xy+b))))*sunDisk.y;
  #else
  vec4 gap=vec4(blockerGap(tex,p,a),blockerGap(tex,p,vec2(b.x,a.y)),
                blockerGap(tex,p,vec2(a.x,b.y)),blockerGap(tex,p,b));
  #endif
  vec4 light=step(gap,vec4(.004));
  return mix(mix(light.x,light.y,f.x),mix(light.z,light.w,f.x),f.y);
 }
 #if defined(WHEEL_TRAIL) && defined(BROAD_BANKS)
 // A pinhole between two blockers can be only one open texel.
 // Counting the disc rays that happen to hit it produces a copy
 // of the sampling pattern. Give each covered texel its own area
 // in the projected disc, softening only the fractional outer row.
 float apertureLight(sampler2D tex,vec3 p,vec2 size,vec2 radius,float coarse){
  vec2 r=radius*size;
  float amount=(1.-smoothstep(.10,.22,coarse))*smoothstep(3.,5.,r.y)*(1.-smoothstep(11.,14.,r.y));
  if(amount<=0.||sunDisk.w<2.5)return coarse;
  vec2 centre=p.xy*size-.5;
  ivec2 base=ivec2(round(centre)),limit=ivec2(size)-1;
  vec2 f=centre-vec2(base);
  int top=int(ceil(r.y));
  float total=0.,openArea=0.;
  for(int j=-top;j<=top;j++){
   float y=(float(j)-f.y)/r.y;
   float xLimit=r.x*sqrt(max(0.,1.-y*y));
   int rangeX=int(ceil(xLimit));
   for(int i=-rangeX;i<=rangeX;i++){
    float dx=abs(float(i)-f.x);
    float area=max(0.,min(xLimit,dx+.5)-max(-xLimit,dx-.5));
    ivec2 address=clamp(base+ivec2(i,j),ivec2(0),limit);
    if(pairedRows)address=rowAddress(address,textureSize(tex,0));
    vec4 packedZ=texelFetch(tex,address,0);
    total+=area;
    openArea+=area*step((p.z-unpackRGBAToDepth(packedZ))*sunDisk.y,.004);
   }
  }
  return mix(coarse,openArea/max(1.,total),amount);
 }
 #endif
 float solarDisc(sampler2D tex,vec3 p,vec2 size,vec2 radius){
  // At contact the projected sun is smaller than a texel. Quadratic
  // B-spline reconstruction has unit weight and a continuous gradient.
  float width=max(radius.x*size.x,radius.y*size.y);
  float closeLight=0.;
  vec2 f=fract(p.xy*size)-.5;
  if(width<2.){
   vec3 x=vec3(.5*(.5-f.x)*(.5-f.x),.75-f.x*f.x,.5*(.5+f.x)*(.5+f.x));
   vec3 y=vec3(.5*(.5-f.y)*(.5-f.y),.75-f.y*f.y,.5*(.5+f.y)*(.5+f.y));
   for(int j=0;j<sunSamples.x;j++)for(int i=0;i<3;i++){
    vec2 tap=(vec2(float(i),float(j))-1.-f)/size;
    closeLight+=x[i]*y[j]*step(blockerGap(tex,p,tap),.004);
   }
  }
  // Opposite points in equal-area annuli. Keep the pattern fixed to
  // the light. The old screen-space rotation made straight edges grainy.
  float n=sunDisk.w>2.5?6.:4.;
  vec2 ray=vec2(.92387953,.38268343);
  float sum=0.;
  if(width>1.){
   #ifdef WHEEL_TRAIL
    // Fixed, antipodal disc pairs keep the ground penumbra continuous
    // across pixels, including a grazing view along the retaining wall.
    if(width>8.&&sunDisk.w>1.5)n+=2.;
   #endif
   for(int i=0;i<int(n);i++){
    vec2 tap=radius*ray*sqrt((float(i)+.5)/n);
    sum+=solarTap(tex,p,size,tap)+solarTap(tex,p,size,-tap);
    ray=mat2(.362375,.932032,-.932032,.362375)*ray;
   }
  }
  return mix(closeLight,sum/(2.*n),smoothstep(1.,2.,width));
 }
 #endif
 vec3 receiverPlane(vec3 p){
  #if defined(PLANE_RECEIVER) || defined(TOUR_IRRADIANCE)
   return cross(dFdx(p),dFdy(p));
  #else
   return vec3(0.);
  #endif
 }
 #if defined(SIGN_BACK) && !defined(TOUR_POINT_SUN)
 // The timetable looks through the concourse at the assembly hall.
 // A single blocker search alternates between the columns at 45 m,
 // the front truss at 62 m, the works at 90-100 m and open sky.
 // Integrate the solar disc of each depth band independently on a
 // world-aligned lattice. The short band covers passing equipment.
 float timetableLight(sampler2D tex,vec3 p,vec2 span,vec2 size){
  vec2 pitch=span/size;
  vec2 stride=span.x<33.?vec2(1.,2.)*clamp(size.x/512.,1.,8.):vec2(1.);
  vec2 grid=pitch*stride;
  vec4 radius=vec4(12.,45.,62.,95.)*sunDisk.z;
  float edge=.75*length(grid);
  ivec2 extent=ivec2(ceil((radius.w+edge)/grid+.5));
  vec2 centre=p.xy*size-.5;
  vec2 mid=round(centre/stride)*stride;
  vec4 area=vec4(0.),covered=vec4(0.);
  for(int j=-extent.y;j<=extent.y;j++){
   for(int i=-extent.x;i<=extent.x;i++){
    vec2 cell=mid+stride*vec2(float(i),float(j));
    vec2 offset=cell-centre;
    if(pairedRows)offset.y+=subrow(cell.x);
    float t=length(offset*pitch);
    if(t>=radius.w+edge)continue;
    vec4 w=1.-smoothstep(radius-edge,radius+edge,vec4(t));
    ivec2 tap=clamp(ivec2(cell),ivec2(0),ivec2(size)-1);
    if(pairedRows)tap=rowAddress(tap,textureSize(tex,0));
    float d=(p.z-unpackRGBAToDepth(texelFetch(tex,tap,0)))*sunDisk.y;
    vec4 beyond=smoothstep(vec4(1.,22.,51.,70.),vec4(2.,32.,57.,86.),vec4(d));
    // A foreground hit hides the corresponding piece of the farther
    // field. Count it only once, in the band containing its depth.
    area+=w*(1.-beyond.x+beyond);
    covered+=w*(beyond-vec4(beyond.yzw,0.));
   }
  }
  vec4 clear=1.-clamp(covered/max(area,vec4(.0001)),0.,1.);
  // Keep the straps, mounting bolts and steel lips at their own pitch.
  float contact=0.;
  vec2 f=fract(centre);
  for(int j=-1;j<sunSamples.y-1;j++)for(int i=-1;i<=2;i++){
   vec2 q=vec2(float(i),float(j))-f;
   float d=blockerGap(tex,p,q/size);
   vec2 w=1.-smoothstep(vec2(0.),vec2(2.),abs(q));
   contact+=.25*w.x*w.y*step(.004,d)*(1.-smoothstep(1.,2.,d));
  }
  return clear.x*clear.y*clear.z*clear.w*max(0.,1.-contact);
 }
 #endif
 #ifdef TOUR_SOFT_SUN
  uniform float discWeight;
  ${rangeTest}
  float filterWindow(sampler2D tex,vec3 p,vec2 span,vec2 size,float gap,bool remote);
 #endif
 float solarWindow(sampler2D tex,vec3 p,vec2 span,vec2 size,vec3 plane){
  #ifdef PLANE_RECEIVER
   planeRate=abs(plane.z)>1.e-16?-plane.xy/plane.z:vec2(0.);
   // At a grazing angle a single texel spans several metres of wall.
    // Bound the receiver by the slope of a 3 degree glancing ray.
    planeRate=clamp(planeRate,-19.08*span/sunDisk.y,19.08*span/sunDisk.y);
   planeSize=size;
  #elif defined(TOUR_IRRADIANCE)
   // A 195 mm column can be wider than a chest panel. Compare the
   // fragment at the centre of its own texel. Limit the extrapolated
   // depth to half a column; the next sample can lie on another limb.
   if(span.x>33.&&abs(plane.z)>1.e-16){
    vec2 offset=(.5-fract(p.xy*size))/size;
    float limit=.5*span.x/(size.x*sunDisk.y);
    p.z+=clamp(-dot(plane.xy,offset)/plane.z,-limit,limit);
   }
  #endif
  if(any(greaterThan(abs(p-.5),vec3(.5))))return 1.;
  bool remote=true;
  #if defined(TOUR_SOFT_SUN) && !defined(PLANE_RECEIVER) && !defined(SIGN_BACK)
   if(discWeight==1.){
    float flatDisc=uniformDisc(p,size,span,remote);
    if(flatDisc>=0.)return flatDisc;
   }
  #endif
  float gap=blockerGap(tex,p,vec2(0.));
  #ifdef TOUR_POINT_SUN
   return step(gap,.004);
  #else
  if(sunDisk.z==0.)return step(gap,.004);
  #ifdef TOUR_SOFT_SUN
   float visibility=filterWindow(tex,p,span,size,gap,remote);
   if(discWeight==1.)return visibility;
   return mix(step(gap,.004),visibility,discWeight);
 }
 float filterWindow(sampler2D tex,vec3 p,vec2 span,vec2 size,float gap,bool remote){
  #endif
  #ifdef SIGN_BACK
   return timetableLight(tex,p,span,size);
  #endif
  #ifdef PLANE_RECEIVER
   // An oblique wall silhouette may cover only one of the wide map's
   // columns. Integrate in texel space, with the solar radius of each
   // *individual* blocker. A single maximum distance switches abruptly
   // at the edge of a rail or boom. Here a missed tap contributes zero
   // occultation and never changes the width of its neighbours.
   vec2 pitch=span/size;
   if(span.x>33.&&sunDisk.w>=2.){
    float depth=max(0.,gap);
    // Cover a short throw even on the lit side of the silhouette.
    for(int j=-1;j<sunSamples.x-1;j++)for(int i=-1;i<=1;i++){
     if(i==0&&j==0)continue;
     vec2 delta=vec2(float(i),float(j))*vec2(1.,ceil(.12/pitch.y));
     depth=max(depth,blockerGap(tex,p,delta/size));
    }
    if(depth>.004&&depth*sunDisk.z<6.*pitch.y){
     float covered=0.,area=0.;
     // Variance along one axis of a uniform disc is R²/4. Add the
     // variance of the triangular texel reconstruction (pitch²/6).
     vec2 r=vec2(sunDisk.z*depth)/pitch;
     vec2 sigma2=.25*r*r+1./6.;
     int extent=min(8,int(ceil(2.8*sqrt(sigma2.y))));
     // Each tap is already at a texel centre. Address it directly,
     // without projecting it back through the full receiver plane.
     ivec2 cell=ivec2(floor(p.xy*size-.5)),last=ivec2(size)-1;
     vec2 f=fract(p.xy*size-.5),rate=planeRate/size;
     for(int j=-extent;j<=extent+1;j++)for(int i=-2;i<sunSamples.z-2;i++){
      vec2 dp=vec2(float(i),float(j))-f;
      ivec2 tap=clamp(cell+ivec2(i,j),ivec2(0),last);
      if(pairedRows){
       dp.y+=subrow(float(tap.x));
       tap=rowAddress(tap,textureSize(tex,0));
      }
      vec2 q=dp*dp;
      float dz=(p.z+dot(rate,dp)-unpackRGBAToDepth(texelFetch(tex,tap,0)))*sunDisk.y;
      // Both cases use the same weight except for the blocker radius.
      float blocked=1.-step(dz,.004);
      float relative=dz>.004?min(dz/depth,1.):1.;
      vec2 local=.25*r*r*relative*relative+1./6.;
      float weight=exp(-.5*dot(q,1./local));
      covered+=blocked*weight;
      area+=weight;
     }
     return 1.-covered/max(.0001,area);
    }
   }
  #endif
  // Estimate blocker depth on either side of a silhouette, then integrate
  // equal areas on the projected solar disc (orthographic PCSS).
  vec2 search=max(vec2(1.)/size,.065/span);
  float d=max(0.,gap);
  #if defined(WHEEL_TRAIL) && defined(BROAD_BANKS)
   // At a stone's edge the four diagonals can all miss a blocker
   // within the reconstruction kernel. Gather contact visibility and
   // blocker depth together so no tap is dropped on the bright side.
   bool contact=span.x<33.&&sunDisk.w>=2.;
   float smallDisc=0.;
   if(contact){
    vec2 f=fract(p.xy*size-.5);
    for(int j=-1;j<sunSamples.y-1;j++)for(int i=-1;i<=2;i++){
     vec2 dp=vec2(float(i),float(j))-f;
     vec2 w=1.-smoothstep(vec2(0.),vec2(2.),abs(dp));
     float dz=blockerGap(tex,p,dp/size);
     d=max(d,dz);
     smallDisc+=.25*w.x*w.y*step(dz,.004);
    }
   }else
  #endif
  {
   #ifdef PLANE_RECEIVER
    // A narrow pole can fall wholly between the four diagonals.
    vec2 axis=.99/size;
    d=max(d,max(blockerGap(tex,p,vec2(axis.x,0.)),blockerGap(tex,p,vec2(-axis.x,0.))));
    d=max(d,max(blockerGap(tex,p,vec2(0.,axis.y)),blockerGap(tex,p,vec2(0.,-axis.y))));
   #endif
   d=max(d,blockerGap(tex,p,search));
   d=max(d,blockerGap(tex,p,-search));
   d=max(d,blockerGap(tex,p,vec2(search.x,-search.y)));
   d=max(d,blockerGap(tex,p,vec2(-search.x,search.y)));
  }
  // A long penumbra can reach the lit side well beyond the first
  // search. Reject anything too close to obscure the disc at this offset.
  if(sunDisk.w>=2.&&remote&&d<.8/sunDisk.z){
   for(int i=0;i<sunSamples.x;i++){
    float r=.18*exp2(1.6*float(i));
    vec2 x=vec2(r/span.x,0.),y=vec2(0.,r/span.y);
    float hit=max(max(blockerGap(tex,p,x),blockerGap(tex,p,-x)),
                  max(blockerGap(tex,p,y),blockerGap(tex,p,-y)));
    if(hit*sunDisk.z>=r)d=max(d,hit);
   }
  }
  // The first wide search is 18 cm from the receiver. With a
  // millimetre-scale near map this can miss the whole sunward half
  // of a penumbra from a vehicle 10 to 30 metres away. Bridge the
  // gap in light space, retaining contact for nearby occluders.
  #ifdef AREA_RECEIVER
  #if defined(TOUR_SOFT_SUN) && defined(PLANE_RECEIVER)
   // The near window is 32 x 18 m. A pixel on a distant wall can
   // cover three rows but less than two columns. Use the independent
   // disc samples whenever either axis spans more than two texels.
   bool widePixel=any(greaterThan(12.*pixelVariance,4.*pitch*pitch));
  #else
   bool widePixel=12.*max(pixelVariance.x,pixelVariance.y)>4.*(span.x/size.x)*(span.x/size.x);
  #endif
  if(span.x<33.&&sunDisk.w>=2.&&farHeight>100.&&widePixel){
   if(d*sunDisk.z<.14){
    for(int i=0;i<sunSamples.x;i++){
     float r=.016*exp2(1.5*float(i));
     vec2 x=vec2(r/span.x,0.),y=vec2(0.,r/span.y);
     float hit=max(max(blockerGap(tex,p,x),blockerGap(tex,p,-x)),
                   max(blockerGap(tex,p,y),blockerGap(tex,p,-y)));
     if(hit*sunDisk.z>=.5*r)d=max(d,hit);
    }
   }
   if(d*sunDisk.z>4.*span.y/size.y){
    // Combine projected receiver area with the solar disc. One axis
    // of a disc has variance R^2/4, a box of width w has w^2/12.
    // At this scale separate the four texels of each bilinear tap
    // into distinct rays, to avoid visible quantised coverage steps.
    vec2 radius=sqrt(vec2(sunDisk.z*sunDisk.z*d*d)+4.*pixelVariance)/span;
    vec2 ray=vec2(.92387953,.38268343);
    float n=sunDisk.w>2.5?24.:16.,sum=0.;
    for(int i=0;i<int(n);i++){
     vec2 tap=radius*ray*sqrt((float(i)+.5)/n);
     sum+=step(blockerGap(tex,p,tap),.004)+step(blockerGap(tex,p,-tap),.004);
     ray=mat2(.362375,.932032,-.932032,.362375)*ray;
    }
    #if defined(WHEEL_TRAIL) && defined(BROAD_BANKS)
     return apertureLight(tex,p,size,radius,sum/(2.*n));
    #else
     return sum/(2.*n);
    #endif
   }
  }
  #endif
  if(d<=.004)return 1.;
  vec2 radius=max(.72/size,sunDisk.z*d/span);
  #if defined(WHEEL_TRAIL) || defined(PLANE_RECEIVER)
   // The far window is much wider than it is high. Integrate the
   // two adjacent columns as well as the solar disc across that axis.
   if(span.x>33.&&sunDisk.w>=2.&&!pairedRows)radius.x=max(radius.x,1.75/size.x);
  #endif
  #if defined(WHEEL_TRAIL) && defined(BROAD_BANKS)
   float w=max(radius.x*size.x,radius.y*size.y);
   if(contact&&w<1.45)return smallDisc;
  #endif
  #if defined(SUIT_CONTACT_SHADOW) || defined(PLANE_RECEIVER) || (defined(WHEEL_TRAIL) && defined(BROAD_BANKS))
   // Filter a narrow penumbra continuously in shadow texels. A rotated
   // sample disc can turn a palm shadow into notches across a fingertip.
   if(sunDisk.w>1.5 && max(radius.x*size.x,radius.y*size.y)<1.65
    #if defined(WHEEL_TRAIL) && defined(BROAD_BANKS)
     &&!contact
    #endif
   ){
    vec2 f=fract(p.xy*size-.5);
    float vis=0.;
    for(int iy=-1;iy<sunSamples.y-1;++iy)for(int ix=-1;ix<=2;++ix){
     vec2 offset=vec2(float(ix),float(iy))-f;
     vec2 w=1.-smoothstep(vec2(0.),vec2(2.),abs(offset));
     vis+=w.x*w.y*step(blockerGap(tex,p,offset/size),.004);
    }
    return .25*vis; // the four weights on each axis sum to two
   }
  #endif
  #ifndef TOUR_SOFT_SUN
  if(sunDisk.w>=2.){
  #endif
   float visibility=solarDisc(tex,p,size,radius);
   #if defined(WHEEL_TRAIL) && defined(BROAD_BANKS)
    if(contact)return apertureLight(tex,p,size,radius,mix(smallDisc,visibility,smoothstep(1.45,2.1,w)));
   #endif
   return visibility;
  #ifndef TOUR_SOFT_SUN
  }
  float a=6.283185*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
  vec2 r=vec2(cos(a),sin(a));
  float sum=0.;
  for(int j=0;j<sunSamples.z;j++){
   vec2 tap=radius*r*sqrt((float(j)+.5)/6.);
   sum+=step(blockerGap(tex,p,tap),.004);
   r=mat2(-.73737,.67549,-.67549,-.73737)*r;
  }
  return sum/6.;
  #endif
  #endif
 }
 float solarVisibility(){
  vec3 p=vDirectionalShadowCoord[0].xyz;
  vec3 delta=abs(p-sunBlendCentre.xyz);
  float border=max(max(delta.x,delta.y),delta.z);
  float end=sunBlendCentre.w,start=end-.08;
  float nearLight=1.,farLight=1.;
  // Evaluate screen derivatives across the whole fragment quad before
  // the two maps diverge at the overlap.
  vec3 q=vDirectionalShadowCoord[1].xyz;
  float outer=q.x;
  q.x-=rowOffset*(q.y-.5);
  vec3 frontPlane=receiverPlane(p),rearPlane=receiverPlane(q);
  #ifdef AREA_RECEIVER
   vec2 dx=dFdx(p.xy)*vec2(32.,18.),dy=dFdy(p.xy)*vec2(32.,18.);
   pixelVariance=(dx*dx+dy*dy)/12.;
  #endif
  #ifdef PLANE_RECEIVER
   // The standard opaque wall BRDF multiplies both lobes by max(N·L,0).
   // Keep derivatives above the branch for neighbouring lit fragments.
   if(!facesSun)return 0.;
  #endif
  if(border<end)nearLight=solarWindow(directionalShadowMap[0],p,vec2(32.,18.),directionalLightShadows[0].shadowMapSize,frontPlane);
  if(border>start&&outer>=0.&&outer<=1.){
   pairedRows=rowOffset>0.;
   vec2 size=directionalLightShadows[1].shadowMapSize;
   if(pairedRows)size*=vec2(2.,.5);
   farLight=solarWindow(directionalShadowMap[1],q,vec2(2.*sunDisk.x,farHeight),size,rearPlane);
   pairedRows=false;
  }
  return mix(nearLight,farLight,smoothstep(start,end,border));
 }
 #endif
`
// A nonzero row offset is only produced for the tall (128 m) tour
// window at shadow level 2 or 3. Give the compiler those four known
// outcomes. Keep the actual shear, near/far overlap and all tap positions.
const pairedFilters=filters
 .replace('pairedRows=rowOffset>0.;','pairedRows=true;')
 .replaceAll('sunDisk.w>=2.','true').replaceAll('sunDisk.w>1.5','true')
 .replace('farHeight>100.','true')
// The headset has the same tall light window, with ordinary rows.
// Fold out the unused staggered lookups without changing any disc taps.
// Keep the original divisions by the uniform ray counts. Expanding
// a literal count both enlarges the shader and rounds taps differently.
const headsetFilters=pairedFilters
 .replace('pairedRows=true;','pairedRows=false;')
 .replace('sunDisk.w<2.5','true')
 .replace('bool pairedRows=false;', 'const bool pairedRows=false;')
 .replaceAll('   pairedRows=false;', '')
// At low sun the 6 mm periodic relief of the landing survey can
// repeatedly flip whole rows of grains across the terminator. Keep
// those heights for contact, silhouettes and depth, but let the soil
// material supply the small-scale slopes used to shade this surface.
const landingSlope=`
 uniform vec2 uOrigin;
 float landingRipple(vec2 p){
  float edge=max(abs(p.y)-1.9,max(p.x-1.4,-p.x-8.));
  float bed=clamp((edge-.2)*.48,0.,1.)*(1.-smoothstep(14.,22.,length(p+vec2(2.,0.))));
  return bed*.006*sin(6.*p.x+2.*p.y)*cos(5.*p.y);
 }
 vec2 landingGradient(vec2 p){
  // Area-weighted slope on the same six triangles as faceNormals.
  // Beyond the 10 cm grid the stretched rows have a coarser pitch.
  vec2 d=mix(vec2(.1),vec2(.52),step(vec2(13.),abs(p-uOrigin)));
  vec2 x=vec2(d.x,0.),y=vec2(0.,d.y);
  float a=landingRipple(p+x)-landingRipple(p-x);
  float b=landingRipple(p+y)-landingRipple(p-y);
  float c=landingRipple(p+d)-landingRipple(p-d);
  return (vec2(2.*a-b,2.*b-a)+c)/(6.*d);
 }
`
export function solarShader(sh,soil=false){
 // Loose stones share the mission flag but have no survey grid.
 if(soil&&sh.defines?.PHOTO_LANDING_SLOPE&&sh.uniforms.uOrigin){
  sh.vertexShader=landingSlope+sh.vertexShader.replace('#include <normal_vertex>',`$&
   if(length(position.xy+vec2(2.,0.))<22.&&disturbed==0.){
    vec3 correction=vec3(landingGradient(position.xy)*normal.z,0.);
    vNormal=normalize(transformedNormal+normalMatrix*correction);
   }`)
 }
 const windows=sh.defines?.TOUR_PAIRED_SUN?pairedFilters:sh.defines?.TOUR_SOFT_SUN?headsetFilters:filters
 sh.uniforms.sunDisk=params
 Object.assign(sh.uniforms,{discWeight,sunRanges:ranges})
 sh.uniforms.sunSamples=sunSamples
 sh.uniforms.farHeight=farHeight
 sh.uniforms.rowOffset=rowOffset
 sh.uniforms.sunBlendCentre=blendCentre
 Object.assign(sh.uniforms,rayUniforms)
 // The two headset visits never trace the Sun. On the skinned suit a
 // runtime test of rayTile would still reserve a seventeenth texture
 // unit including the bones. Leave the separate foil vertex path alone.
 const tourSuit=sh.defines?.TOUR_SOFT_SUN&&sh.defines.SUIT_CONTACT_SHADOW&&!sh.defines.PHOTO_RAYS
 sh.fragmentShader=(tourSuit?'':rayDeclarations)+sh.fragmentShader
  .replace('#include <shadowmap_pars_fragment>','$&\n'+windows)
  .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
  .replace(/directLight\.color \*= .*getShadow\( directionalShadowMap.*;/,`
   #if NUM_DIR_LIGHT_SHADOWS >= 2 && UNROLLED_LOOP_INDEX == 0
    #ifdef PLANE_RECEIVER
     facesSun=dot(geometryNormal,directLight.direction)>0.;
    #endif
    if(receiveShadow)directLight.color*=solarVisibility();
   #endif`)
  .replace('getDirectionalLightInfo( directionalLight, directLight );',tourSuit?'$&':`$&
   #if UNROLLED_LOOP_INDEX == 0
    if(rayTile.w>0.&&rayMode.y>0.&&receiveShadow)directLight.color*=texelFetch(rayAtlas,ivec2(gl_FragCoord.xy),0).r;
   #endif`)
 // The visible part of the same solar disc is bounded by both horizons.
 // Do not multiply two penumbrae. No changes to Earth, lamps or bounce.
 if(soil)sh.fragmentShader=sh.fragmentShader.replace(
  /getDirectionalLightInfo\( directionalLight, directLight \);[\s\S]*?RE_Direct\( directLight,/,
  code=>code.replace('RE_Direct( directLight,',`
   #if UNROLLED_LOOP_INDEX == 0
    directLight.color=min(directLight.color,directionalLight.color*soilSun);
   #endif
   RE_Direct( directLight,`))
}

// A grazing light-space texel can span a large strip of crater floor.
// For the cold trap also test the height field in plan view. Only the
// solar beam is affected. Lamps and Earth keep their own directions.
export function basinShadows(){
 const {x,y}=NEAR_ICE,n=201
 const data=new Uint16Array(n*n)
 const texture=new T.DataTexture(data,n,n,T.RedFormat,T.HalfFloatType)
 texture.minFilter=texture.magFilter=T.LinearFilter
 let source,rev,impacts,edited=new Set()
 const beam=new T.Vector4()
 function update(w,goal,soft){
  beam.w=0
  if(Math.hypot(goal.x-x,goal.y-y)>48)return
  const t=w.terrain,id=t.pressure??t,count=t.impacts?.length||0
  if(source!==id||rev!==t.rev){
   // The bridge keeps pressure identity across terrain snapshots. A reload
   // or new crater requires a full pass, a scoop only changes sparse dz.
   // Every 0.5 m texel is exactly a 0.1 m grid node (no interpolation).
   const full=source!==id||count!==impacts
   const known=full?null:changedNodes(t,rev)
   const next=new Set()
   for(const [a,b] of terrainNodes(known?{terrain:{dz:known}}:w)){
    const i=100+2*(a-x),j=100+2*(b-y)
    if(Number.isInteger(i)&&Number.isInteger(j)&&i>=0&&i<n&&j>=0&&j<n)next.add(i+n*j)
   }
   const refresh=k=>{
    const i=k%n,j=Math.floor(k/n)
    data[k]=T.DataUtils.toHalfFloat(ground(x+(i-100)*.5,y+(j-100)*.5,w))
   }
   if(full)for(let k=0;k<data.length;k++)refresh(k)
   else{
    for(const k of next)refresh(k)
    for(const k of edited)if(known)next.add(k)
     else if(!next.has(k))refresh(k)
   }
   edited=next;source=id;rev=t.rev;impacts=count
   texture.needsUpdate=true
  }
  beam.set(w.sun.x,w.sun.y,w.sun.z,soft?spread:1e-5)
 }
 function bind(sh){
  sh.uniforms.uBasin={value:texture}
  sh.uniforms.uBeam={value:beam}
  sh.fragmentShader=sh.fragmentShader.replace('#include <shadowmap_pars_fragment>',`$&
   uniform sampler2D uBasin;
   uniform vec4 uBeam;
   float ridgeDisc(vec3 p){
    vec2 q=p.xy-vec2(${x}.,${y}.);
    if(uBeam.w==0.||length(q)>20.)return 1.;
    float lit=1.;
    for(int i=1;i<=36;i++){
     float d=float(i);
     vec2 uv=.5+(q+d*uBeam.xy)/100.5;
     float z=textureLod(uBasin,uv,0.).r;
     lit=min(lit,smoothstep(-uBeam.w,uBeam.w,uBeam.z+(p.z+.025-z)/d));
    }
    return mix(lit,1.,smoothstep(16.,20.,length(q)));
   }
  `).replace('directLight.color*=solarVisibility();','directLight.color*=min(solarVisibility(),ridgeDisc(vWorld));')
 }
 return {update,bind}
}

// Receiver-space contact occlusion. Use the posed feet and wheel hubs,
// never a drop shadow suspended above the terrain. Fade with separation.
export function contactField(){
 const size=512,ppm=32,values=new Uint8Array(size*size)
 const texture=new T.DataTexture(values,size,size,T.RedFormat)
 texture.minFilter=texture.magFilter=T.LinearFilter
 const origin=new T.Vector2()
 function imprint(x,y,z,r,amount=.8){
  const k=amount*Math.max(0,1-Math.max(0,z)/r)
  if(!k)return
  const X=(x-origin.x)*ppm+size/2-.5,Y=(y-origin.y)*ppm+size/2-.5,R=r*ppm*2
  for(let j=Math.max(1,Math.ceil(Y-R));j<=Math.min(size-2,Y+R);j++)
   for(let i=Math.max(1,Math.ceil(X-R));i<=Math.min(size-2,X+R);i++){
    const q=((i-X)**2+(j-Y)**2)/(R*R)
    if(q<1)values[j*size+i]=Math.max(values[j*size+i],Math.round(255*k*(1-q)**2))
   }
 }
 function update(w,goal,fleet,active,structures=false){
  values.fill(0)
  origin.set(Math.round(goal.x),Math.round(goal.y))
  if(active){
   const body=pose(w)
   for(const leg of LEGS)for(const y of [-1.69,1.69]){
    const p=body.point(leg.x,y,0)
    imprint(p.x,p.y,p.z-ground(p.x,p.y,w),leg.r)
   }
   for(const {w:v,yard,cells} of bodies(w,body))for(const cell of cells)
    for(const p of foundation(cell,v,yard?pose(v):body).points)imprint(p.x+(yard?.x||0),p.y+(yard?.y||0),p.gap,FOOT.r)
   for(const {o,wheels} of fleet)if(o.visible){
    const p=new T.Vector3()
    o.updateWorldMatrix(true,false)
    for(const wheel of wheels){
     p.copy(wheel.position).applyMatrix4(o.matrixWorld)
     imprint(p.x,p.y,p.z-.16-ground(p.x,p.y,w),.113,.93)
    }
    imprint(o.position.x,o.position.y,o.position.z-ground(o.position.x,o.position.y,w),.56,.47)
   }
   if(structures){
    // Match the four actual bearings of the plinth. The saved feet
    // start at the south-west corner, independently of the door.
    function footing(p,d,r){
     if(!p.feet||Math.abs(p.x-goal.x)>10||Math.abs(p.y-goal.y)>10)return
     for(let i=0;i<4;i++){
      const x=p.x+(i===1||i===2?d:-d),y=p.y+(i<2?-d:d)
      if(Number.isFinite(p.feet[i]))imprint(x,y,p.feet[i]-ground(x,y,w),r,.92)
     }
    }
    for(const p of w.buildings||[])if(p.kind==='base'||p.kind==='pile'||p.kind==='crane')
     footing(p,p.kind==='pile'?.917:.824,p.kind==='pile'?.11:.23)
    for(const p of w.habitats||[])if(!p.home)footing(p,.785,.24)
   }
   const f=w.fission
   if(f?.modules)for(const x of [-.46,.46])for(const y of [-.46,.46])imprint(f.x+x,f.y+y,0,.12)
   for(const t of w.park?.units||[])if((t.ready||t.footing)&&Math.abs(t.x-goal.x)<14&&Math.abs(t.y-goal.y)<14)
    for(const p of t.feet||[])imprint(p.x,p.y,p.z-ground(p.x,p.y,w),.7)
  }
  texture.needsUpdate=true
 }
 // A vehicle on a steel plate has no survey point below the tyre.
 // Reuse the same contact profile in the receiver's local coordinates.
 function plate(x,y,samples){
  values.fill(0)
  origin.set(x,y)
  for(const p of samples)imprint(...p)
  texture.needsUpdate=true
 }
 return {update,plate,bind(sh,indirect=false){
  sh.uniforms.uFeet={value:texture};sh.uniforms.uCentre={value:origin}
  const contact='1.-texture2D(uFeet,.5+(vWorld.xy-uCentre)/16.).r'
  sh.fragmentShader='uniform sampler2D uFeet;uniform vec2 uCentre;\n'+(indirect?
   sh.fragmentShader.replace('#include <aomap_fragment>',`$&
    float footing=${contact};
    reflectedLight.indirectDiffuse*=footing;
    reflectedLight.indirectSpecular*=footing;`):
   sh.fragmentShader.replace('#include <opaque_fragment>',`outgoingLight*=${contact};
    #include <opaque_fragment>`))
 }}
}
