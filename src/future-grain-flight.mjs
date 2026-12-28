// Presentation only. Positions in survey metres, velocities in the world
// frame (not relative to the rover). No air drag or frame history.
const g=1.62,interval=.4,skip=.10,restitution=.21,slide=.48,limit=.38
// Bounds in the launch frame of future-car. The 0.46 rad guard hem
// starts at .55 + .566 sin(.46). Include the folded lip at both ends.
const pan=[2.06,.76,.382,1.56],deck=[1.38,.976,.615,1.42]
const arch=[.55,.245,.80,1.164],tyre=[.51,.20,.04,1.10]
const wheelX=1.55,wheelY=1.075

export function grainArc(start,initial,t){
 const p=start.map((x,i)=>x+t*initial[i]),vel=initial.slice()
 p[2]-=.5*g*t*t
 vel[2]-=g*t
 return {p,vel}
}

// Sweep in the translation frame over this short flight. Intersect the
// horizontal slabs first, then take the extrema of z on that time interval.
function obstruction({hub,axis=[1,0],side=1,axle=-1,speed=0,hand},p,v,t,r){
 let state,first=Infinity
 function contact(label,time){
  if(time<first){first=time;state=label}
 }
 if(hand?.[3]>0){
  // The maximum deviation from a chord is g*dt^2/8.
  const step=t/16,width=hand[3]+r+g*step*step/8
  let a=p.map((x,i)=>x-hand[i])
  const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
  for(let i=1;i<=16;i++){
   const b=grainArc(p,v,i*step).p.map((x,j)=>x-hand[j])
   const d=b.map((x,j)=>x-a[j]),f=Math.max(0,Math.min(1,-dot(a,d)/Math.max(dot(d,d),1e-12)))
   const q=a.map((x,j)=>x+f*d[j])
   if(dot(q,q)<=width*width){contact('hand',(i-1+f)*step);break}
   a=b
  }
 }
 if(!hub)return state
 const [c,s]=axis,dx=p[0]-hub[0],dy=p[1]-hub[1]
 const x=dx*c+dy*s+axle*wheelX,y=dy*c-dx*s+side*wheelY
 const vx=v[0]*c+v[1]*s-speed,vy=v[1]*c-v[0]*s
 const z=u=>p[2]-hub[2]+(v[2]-g*u/2)*u
 function crosses(label,[w,h,low,high],u=x,b=y){
  let from=0,to=t
  for(const [q,d,a] of [[u,vx,w+r],[b,vy,h+r]]){
   if(!d){if(Math.abs(q)>a)return;continue}
   const m=(-a-q)/d,n=(a-q)/d
   from=Math.max(from,Math.min(m,n))
   to=Math.min(to,Math.max(m,n))
  }
  if(from>to||z(Math.max(from,Math.min(to,v[2]/g)))<low-r||Math.min(z(from),z(to))>high+r)return
  // For the mass inventory, retain the first stop even when a later
  // point of the unrestricted arc also enters a different solid.
  const dz=z(from),up=v[2]-g*from
  if(dz<low-r)from+=(up-Math.sqrt(Math.max(0,up*up+2*g*(dz-low+r))))/g
  else if(dz>high+r)from+=(up+Math.sqrt(up*up+2*g*(dz-high-r)))/g
  contact(label,from)
 }
 crosses('body',pan)
 crosses('body',deck)
 for(const a of [-1,1]){
  const u=x-a*wheelX,b=y-side*wheelY
  crosses('guard',arch,u,b)
  // The emitting mesh is porous. Grains from the front axle can
  // meet the following wheel before they reach the ground.
  if(a!==axle)crosses('wheel',tyre,u,b)
 }
 return state
}

// CPU reference for the vertex path. Contact heights are piecewise
// linear between terrain samples. Solve the parabolic intersection on
// the first interval that ends below the road. The optional small skip
// is the only speed loss before the grain comes to rest.
export function grainFlight(options){
 const {start,initial,age,floor=()=>0,hub,radius:r=0,bounce=1}=options
 if(age<0)return {state:'unborn'}
 let t0=0,h0=(hub?.[2]??floor(start[0],start[1]))+r
 for(let i=1;i<=8;i++){
  const t=i===8?age:Math.min(age,i*interval)
  const arc=grainArc(start,initial,t),h=floor(arc.p[0],arc.p[1])+r
  if(arc.p[2]<=h){
   const dt=Math.max(1e-6,t-t0),slope=(h-h0)/dt
   const u=initial[2]-g*t0-slope,height=Math.max(0,grainArc(start,initial,t0).p[2]-h0)
   const speed=Math.sqrt(u*u+2*g*height)
   const hit=t0+Math.min(dt,(u+speed)/g)
   const stop=obstruction(options,start,initial,hit,r)
   if(stop)return {state:stop}
   if(bounce>=skip||age===0)return {state:'ground'}
   const origin=grainArc(start,initial,hit).p
   const kick=[initial[0]*slide,initial[1]*slide,Math.min(limit,speed*restitution)]
   const second=grainArc(origin,kick,age-hit)
   if(second.p[2]<=floor(second.p[0],second.p[1])+r)return {state:'ground'}
   const shifted=hub?.map((x,j)=>j<2?x+(options.axis?.[j]??(1-j))*(options.speed??0)*hit:x)
   const blocked=obstruction({...options,hub:shifted},origin,kick,age-hit,r)
   return blocked?{state:blocked}:{state:'flying',...second,bounced:true}
  }
  if(t===age){
   const blocked=obstruction(options,start,initial,t,r)
   return blocked?{state:blocked}:{state:'flying',...arc,bounced:false}
  }
  t0=t;h0=h
 }
}

export function grainInventory(grains,time){
 const mass={flying:0,ground:0,wheel:0,body:0,guard:0,hand:0}
 for(const grain of grains){
  const {state}=grainFlight({...grain,age:time-grain.birth})
  if(state!=='unborn')mass[state]+=grain.mass
 }
 return mass
}

export const flightGLSL=`
 uniform vec4 grainHand;
 const float grainG=${g};
 vec3 grainPoint(vec3 p,vec3 v,float t){
  return p+t*(v-vec3(0.,0.,.5*grainG*t));
 }
 bool grainBox(vec3 p,vec3 v,vec2 inv,float t,float r,vec4 box){
  vec2 d=(box.xy+r)*abs(inv),mid=-p.xy*inv;
  vec2 lo=mid-d,hi=mid+d;
  float a=max(0.,max(lo.x,lo.y)),b=min(t,min(hi.x,hi.y));
  if(a>b)return false;
  float m=clamp(v.z/grainG,a,b);
  vec3 f=vec3(a,b,m);
  vec3 z=p.z+f*(v.z-.5*grainG*f);
  return z.z>=box.z-r&&min(z.x,z.y)<=box.w+r;
 }
 bool grainBlocked(vec3 start,vec3 initial,vec3 hub,vec2 axis,float speed,float side,float axle,float t,float r){
  if(grainHand.w>0.){
   float h=t/16.,w=grainHand.w+r+grainG*h*h/8.;
   vec3 a=start-grainHand.xyz;
   for(int j=1;j<=16;j++){
    vec3 b=grainPoint(start,initial,h*float(j))-grainHand.xyz,d=b-a;
    vec3 q=a+d*clamp(-dot(a,d)/max(dot(d,d),1.e-12),0.,1.);
    if(dot(q,q)<=w*w)return true;
    a=b;
   }
  }
  mat2 basis=mat2(axis.x,-axis.y,axis.y,axis.x);
  vec3 p=vec3(basis*(start.xy-hub.xy),start.z-hub.z);
  vec3 v=vec3(basis*initial.xy-vec2(speed,0.),initial.z);
  // Grains leaving the rear tread generally clear the vehicle before
  // they reach even the lowest surface of the pan.
  if(axle<0.&&v.x<0.){
   float exitTime=max(0.,min(t,(p.x+.55+r)/(-v.x)));
   if(p.z+exitTime*max(0.,v.z)<.382-r)return false;
  }
  vec2 inv=mix(vec2(-1.),vec2(1.),step(vec2(0.),v.xy))/max(abs(v.xy),vec2(1.e-8));
  vec3 car=p+vec3(${wheelX}*axle,${wheelY}*side,0.);
  if(grainBox(car,v,inv,t,r,vec4(${pan}))||grainBox(car,v,inv,t,r,vec4(${deck})))return true;
  if(grainBox(p,v,inv,t,r,vec4(${arch})))return true;
  p.x+=${2*wheelX}*axle;
  return grainBox(p,v,inv,t,r,vec4(${tyre}))||grainBox(p,v,inv,t,r,vec4(${arch}));
 }
 bool grainFlight(vec3 start,vec3 initial,vec3 hub,vec2 axis,float speed,float side,float axle,
                  float age,float radius,float bounce,out vec3 p,out vec3 vel){
  if(age<0.)return false;
  float prev=0.,level=hub.z+radius;
  for(int j=1;j<=10;j++){
   float t=j==10?age:min(age,float(j)*${interval});
   p=grainPoint(start,initial,t);
   float ground=dustFloor(p.xy)+radius;
   if(p.z<=ground){
    if(bounce>=${skip}||age==0.)return false;
    float dt=max(1.e-6,t-prev),slope=(ground-level)/dt;
    float u=initial.z-grainG*prev-slope;
    float ht=max(0.,grainPoint(start,initial,prev).z-level);
    float impact=sqrt(u*u+2.*grainG*ht),hit=prev+min(dt,(u+impact)/grainG);
    float dt2=age-hit;
    vec3 origin=grainPoint(start,initial,hit);
    vec3 kick=vec3(initial.xy*${slide},min(${limit},impact*${restitution}));
    p=grainPoint(origin,kick,dt2);
    if(p.z<=dustFloor(p.xy)+radius)return false;
    if(grainBlocked(start,initial,hub,axis,speed,side,axle,hit,radius))return false;
    vel=kick-vec3(0.,0.,grainG*dt2);
    return !grainBlocked(origin,kick,hub+vec3(axis*(speed*hit),0.),axis,speed,side,axle,dt2,radius);
   }
   if(t>=age)break;
   prev=t;
   level=ground;
  }
  vel=initial-vec3(0.,0.,grainG*age);
  return !grainBlocked(start,initial,hub,axis,speed,side,axle,age,radius);
 }
`
