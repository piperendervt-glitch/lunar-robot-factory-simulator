// A small rover as a rigid body on four driven wheels. No friction trick
// holds it upright: weight, wind, tyres and motors decide.
import {wheel as bekker} from './physics.mjs'
import {conditions,groundOf,windVector} from './earth-env.mjs'
import * as yard from './earth-yard.mjs'
export const STEP=.0005
// The default practice rover remains a four-wheel kit with geared 12 V motors.
// See docs/rover91.md for the proposed dimensions of the first build.
export const prototype01={wheel:.08,width:.01,base:.11,track:.18,rpm:75}
export const rover={
 mass:2.5,          // kg, with wheels and battery
 wheel:.12,width:.06,wheelMass:.12, // m, m, kg
 base:.2,track:.24, // m between axles, and between wheel centres
 cg:.085,           // m above level ground
 rpm:200,stall:.6,amps:2.3,idle:.12, // of each motor at `volts`
 volts:12,cells:3,wattHours:24,inner:.09, // battery, ohm inside
 electronics:5,     // W, computer, camera and radio
 cd:1.05            // of a box facing the wind
}
export const limits={mass:[.5,20,.1],wheel:[.06,.3,.005],width:[.01,.15,.005],base:[.1,.6,.01],track:[.12,.6,.01],cg:[.03,.35,.005],
 rpm:[30,600,5],stall:[.05,5,.05],amps:[.3,15,.1],wattHours:[3,200,1],electronics:[0,40,.5]}
// The yard, or for a test of a real rover one even ground without an end,
// rising towards x by `slope` degrees: e.field={ground,slope}.
const fields=new WeakMap
function siteOf(e){
 if(!e.field)return yard
 let s=fields.get(e.field)
 if(!s){
  const a=(e.field.slope||0)*Math.PI/180,k=Math.tan(a),name=e.field.ground
  s={height:x=>x*k,surface:()=>name,normal(x,y,out=[0,0,1]){out[0]=-Math.sin(a);out[1]=0;out[2]=Math.cos(a);return out}}
  fields.set(e.field,s)
 }
 return s
}
const level=(bare,x,y,r)=>{const h=bare(x,y);return bare(x-r,y)===h&&bare(x+r,y)===h&&bare(x,y-r)===h&&bare(x,y+r)===h}
// Fresh snow raises the surface everywhere alike.
export const cover=e=>e.place==='earth'&&e.snow>.005?e.snow:0
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
// Body to world, with the quaternion as x y z w.
export function matrix([x,y,z,w]){
 return [1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w),2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w),2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]
}
const turn=(m,v)=>[m[0]*v[0]+m[1]*v[1]+m[2]*v[2],m[3]*v[0]+m[4]*v[1]+m[5]*v[2],m[6]*v[0]+m[7]*v[1]+m[8]*v[2]]
const back=(m,v)=>[m[0]*v[0]+m[3]*v[1]+m[6]*v[2],m[1]*v[0]+m[4]*v[1]+m[7]*v[2],m[2]*v[0]+m[5]*v[1]+m[8]*v[2]]
// Outside measures of the body: length, width and height of the box between
// the wheels, its underside and the front area the wind sees.
export function shape(p){
 const r=p.wheel/2,floor=Math.max(.025,r*.62),long=p.base+.06,wide=Math.max(.05,p.track-p.width-.02)
 // A centre of mass above the usual parts means a load stacked on top.
 const tall=Math.max(.1,(p.cg-floor)*1.7)
 return {r,floor,long,wide,tall,mast:floor+tall+.16,
  front:wide*tall+2*p.width*p.wheel+.004,side:long*tall+2*Math.PI*r*r*.7+.004,middle:floor+tall*.55}
}
// Open circuit volts of a lithium cell by its charge.
export const cell=charge=>3.3+.9*charge-(charge<.1?3*(.1-charge):0)
export function start(p,place=[0,0,0],e={},keep={}){
 const {height:bare}=siteOf(e),s=shape(p),yaw=place[2]*Math.PI/180,m=p.mass,box=m-4*p.wheelMass
 // Wheels are point masses at their centres plus the box around the middle.
 const w=p.wheelMass,a=p.base/2,b=p.track/2,h=p.cg-s.r
 const I=[box*(s.wide**2+s.tall**2)/12+4*w*(b*b+h*h),box*(s.long**2+s.tall**2)/12+4*w*(a*a+h*h),box*(s.long**2+s.wide**2)/12+4*w*(a*a+b*b)]
 // Set it down on whatever is highest under the wheels.
 const c=Math.cos(yaw),q=Math.sin(yaw)
 const top=Math.max(...[[a,b],[a,-b],[-a,b],[-a,-b]].map(([x,y])=>bare(place[0]+x*c-y*q,place[1]+x*q+y*c)))+cover(e)
 return {p,s,I,t:0,pos:[place[0],place[1],top+p.cg+.002],vel:[0,0,0],q:[0,0,Math.sin(yaw/2),Math.cos(yaw/2)],spin:[0,0,0],
  wheels:[[a,b],[a,-b],[-a,b],[-a,-b]].map(([x,y])=>({at:[x,y,s.r-p.cg],bank:y>0?0:1,omega:0,angle:0,u:[0,0],sink:0,load:0,slip:0,drive:0,amps:0,resist:0,ground:''})),
  hold:Array.from({length:10},()=>[0,0]),command:[0,0],power:[0,0],charge:1,volts:p.cells*cell(1),amps:0,used:0,drag:[0,0,0],wind:[0,0,0],accel:[0,0,0],way:0,...keep}
}
const TYRE={flat:2e4,stretch:.0008} // Pa carried by a soft tyre, m it stretches before it slides
const angles=[-60,-40,-22,-10,0,10,22,40,60].map(a=>a*Math.PI/180)
// Traction of one tyre from how far its patch has been dragged, m.
export function grip(ground,W,D,b,slip,drag,z=0){
 const flat=W/(b*TYRE.flat)
 if(ground.kind==='firm')return {max:ground.mu*W,F:ground.mu*W*(1-Math.exp(-drag/TYRE.stretch)),L:Math.max(.004,flat),z:0,R:ground.roll*W}
 const at=bekker(W,0,D,b,ground.soil)
 let {z:sink,Rc}=at
 // Thin snow bears on what lies beneath once pressed through.
 if(sink>ground.layer){Rc*=(ground.layer/sink)**(ground.soil.n+1);sink=ground.layer}
 const L=Math.max(Math.sqrt(D*sink),flat),x=drag/ground.soil.K
 const shear=(b*L*ground.soil.c+W*Math.tan(ground.soil.phi))*(x<1e-6?x/2:1-(1-Math.exp(-x))/x)
 const rubber=ground.mu*W*(1-Math.exp(-drag/TYRE.stretch))
 // Lyasko: a spinning wheel digs itself in.
 const s=Math.min(1,Math.abs(slip)),dig=(1+s)/(1-.5*s)
 return {F:Math.min(shear,rubber),L,z:Math.min(sink*dig,ground.layer,D*.45),R:Rc+.015*W}
}
const N=[0,0,1]
export function step(o,e,dt=STEP){
 const {p,s}=o,{height:bare,normal,surface}=siteOf(e),raised=cover(e),height=(x,y)=>bare(x,y)+raised,c=o.now||conditions(e),m=matrix(o.q),{r}=s
 const F=[0,0,-p.mass*c.g],M=[0,0,0]
 const push=(f,arm)=>{F[0]+=f[0];F[1]+=f[1];F[2]+=f[2];const k=cross(arm,f);M[0]+=k[0];M[1]+=k[1];M[2]+=k[2]}
 const spin=turn(m,o.spin),speedAt=arm=>{const k=cross(spin,arm);return [o.vel[0]+k[0],o.vel[1]+k[1],o.vel[2]+k[2]]}
 // Two drivers, left and right. Volts follow the command within 0.15 s.
 for(let i=0;i<2;i++){
  const want=Math.max(-1,Math.min(1,o.command[i])),d=want-o.power[i],k=dt/.15
  o.power[i]+=Math.max(-k,Math.min(k,d))
 }
 const omega0=p.rpm*2*Math.PI/60,ohm=p.volts/p.amps
 const alive=o.charge>0,axis=turn(m,[0,1,0]),ahead=turn(m,[1,0,0])
 let amps=alive?p.electronics/o.volts:0
 // A tyre gives 2 mm under its share of the weight.
 const k=p.mass*c.g/4/.002,damp=1.1*Math.sqrt(k*p.mass/4),W0=p.mass*c.g/4
 for(const w of o.wheels){
  const arm0=turn(m,w.at),x=o.pos[0]+arm0[0],y=o.pos[1]+arm0[1],z=o.pos[2]+arm0[2]
  // Lowest part of the rim, in the plane of the wheel.
  normal(x,y,N)
  let along=dot(N,axis),d=[N[0]-along*axis[0],N[1]-along*axis[1],N[2]-along*axis[2]],l=Math.hypot(...d)||1
  d=d.map(v=>v/l)
  const front=cross(axis,d)
  let deep=-1,index=4,pens
  const flat=N[2]===1&&d[2]>.9999&&level(bare,x,y,r)
  const pen=a=>{
   const sa=Math.sin(a),ca=Math.cos(a),px=x+r*(front[0]*sa-d[0]*ca),py=y+r*(front[1]*sa-d[1]*ca),pz=z+r*(front[2]*sa-d[2]*ca)
   return (height(px,py)-pz)*(flat?1:Math.abs(d[2]*ca-front[2]*sa))
  }
  let a=0
  if(flat)deep=pen(0)
  else{
   pens=angles.map(pen)
   for(let i=0;i<9;i++)if(pens[i]>deep+1e-9||i===4&&pens[i]>=deep){deep=pens[i];index=i}
   a=angles[index]
   if(index&&index<8){
    // Fit the parabola through the deepest three, which are not evenly spaced.
    const u=angles[index-1]-a,v=angles[index+1]-a,A=pens[index-1]-deep,B=pens[index+1]-deep,q=u*v*(u-v)
    const h=(A*v-B*u)/q,g=(B*u*u-A*v*v)/q
    if(h<0){const top=Math.max(u,Math.min(v,-g/(2*h)));a+=top;deep=pen(a)}
   }
  }
  const sa=Math.sin(a),ca=Math.cos(a),up=[d[0]*ca-front[0]*sa,d[1]*ca-front[1]*sa,d[2]*ca-front[2]*sa]
  // A tilted wheel stands on its edge.
  const edge=-p.width/2*Math.max(-1,Math.min(1,along*8))
  const arm=[arm0[0]-r*up[0]+edge*axis[0],arm0[1]-r*up[1]+edge*axis[1],arm0[2]-r*up[2]+edge*axis[2]]
  const px=o.pos[0]+arm[0],py=o.pos[1]+arm[1]
  const name=surface(px,py),ground=w.now&&w.now.of===name?w.now.ground:(w.now={of:name,ground:groundOf(name,e)}).ground
  w.ground=ground.name
  const v=speedAt(arm),vn=dot(v,up),squeeze=deep-w.sink
  let load=squeeze>0?Math.max(0,k*squeeze-damp*vn):0
  load=Math.min(load,W0*40)
  let torque=0
  if(load>0){
   // Rolling direction lies in the surface.
   let f=cross(axis,up);const n=Math.hypot(...f)||1;f=f.map(q=>q/n)
   const g=cross(up,f),vx=dot(v,f),vy=dot(v,g),rim=w.omega*r
   const pace=Math.max(Math.abs(rim),Math.hypot(vx,vy)),slip=pace>.01?(rim-vx)/Math.max(Math.abs(rim),Math.abs(vx),.01):0
   const drag=Math.hypot(...w.u),t=grip(ground,load,p.wheel,p.width,slip,drag)
   // The dragged patch grows with sliding and is laid down anew by rolling.
   const L=ground.kind==='firm'?.012:t.L
   for(const [i,q] of [[0,vx-rim],[1,vy]])w.u[i]=(w.u[i]+q*dt)/(1+pace*dt/L)
   const cap=5*(ground.kind==='firm'?TYRE.stretch:ground.soil.K),u=Math.hypot(...w.u)
   if(u>cap){w.u[0]*=cap/u;w.u[1]*=cap/u}
   const h=Math.max(u,1e-9),fx=-t.F*w.u[0]/h,fy=-t.F*w.u[1]/h-.25*Math.sqrt(k*p.mass/4)*(Math.abs(vy)<.02?vy:0)
   // Rolling resistance acts against travel and dies out at rest.
   const R=t.R*Math.max(-1,Math.min(1,vx/.02))
   push([up[0]*load+f[0]*(fx-R)+g[0]*fy,up[1]*load+f[1]*(fx-R)+g[1]*fy,up[2]*load+f[2]*(fx-R)+g[2]*fy],arm)
   torque=-fx*r
   w.slip=slip;w.drive=fx;w.aside=fy;w.resist=R
   w.sink+=(t.z-w.sink)*Math.min(1,dt/.06)
  }else{w.u[0]=w.u[1]=0;w.slip=0;w.drive=0;w.aside=0;w.resist=0;w.sink*=1-Math.min(1,dt/.02)}
  w.load=load
  // Geared motor, shorted at zero command. Its gears turn it hard to push.
  const volts=alive?o.power[w.bank]*o.volts:0
  const free=omega0*volts/p.volts,slack=p.stall*(free-w.omega)/omega0
  const rub=.06*p.stall,J=.5*p.wheelMass*r*r+.5*p.wheelMass*r*r*2
  const next=w.omega+(slack+torque)*dt/J,brake=rub*dt/J
  w.omega=Math.abs(next)<=brake?0:next-Math.sign(next)*brake
  w.angle+=w.omega*dt
  const current=Math.abs(slack)/p.stall*(p.amps-p.idle)+(volts?p.idle:0)
  w.amps=volts?current:0
  amps+=w.amps*Math.abs(o.power[w.bank])
 }
 // Wind on the box and the wheels, at the middle of the side it meets.
 if(c.rho){
  const at=turn(m,[0,0,s.middle-p.cg]),z=Math.max(0,o.pos[2]+at[2]-height(o.pos[0],o.pos[1]))
  o.wind=windVector(e,z,o.t)
  const q=[o.wind[0]-o.vel[0],o.wind[1]-o.vel[1],o.wind[2]-o.vel[2]],v=Math.hypot(...q),b=back(m,q)
  const area=v?Math.abs(b[0]/v)*s.front+Math.abs(b[1]/v)*s.side+Math.abs(b[2]/v)*s.long*s.wide:0,f=.5*c.rho*p.cd*area*v
  o.drag=[q[0]*f,q[1]*f,q[2]*f]
  push(o.drag,at)
 }else{o.wind=[0,0,0];o.drag=[0,0,0]}
 // Corners of the body and the mast, for when it falls over.
 let hit=0
 const lx=s.long/2,ly=s.wide/2,low=s.floor-p.cg,high=low+s.tall
 for(let i=0;i<10;i++){
  const corner=i<8?[i&1?lx:-lx,i&2?ly:-ly,i&4?high:low]:[i&1?lx*.7+.02:lx*.7-.02,0,s.mast-p.cg]
  const arm=turn(m,corner),px=o.pos[0]+arm[0],py=o.pos[1]+arm[1],deep=height(px,py)-o.pos[2]-arm[2]
  if(deep<=0){o.hold[i][0]=o.hold[i][1]=0;continue}
  const up=normal(px,py,[0,0,1]),v=speedAt(arm),vn=dot(v,up),load=Math.min(W0*60,Math.max(0,k*deep*up[2]-damp*vn))
  hit+=load
  const slide=[v[0]-vn*up[0],v[1]-vn*up[1],v[2]-vn*up[2]],n=Math.hypot(...slide),mu=.5*load/Math.max(n,.01)
  push([up[0]*load-slide[0]*mu,up[1]*load-slide[1]*mu,up[2]*load-slide[2]*mu],arm)
 }
 o.body=hit
 const acc=F.map(f=>f/p.mass)
 for(let i=0;i<3;i++){o.vel[i]+=acc[i]*dt;o.pos[i]+=o.vel[i]*dt}
 o.accel=back(m,[acc[0],acc[1],acc[2]+c.g])
 // Euler's equations in the body frame.
 const T=back(m,M),L=[o.I[0]*o.spin[0],o.I[1]*o.spin[1],o.I[2]*o.spin[2]],gy=cross(o.spin,L)
 for(let i=0;i<3;i++)o.spin[i]+=(T[i]-gy[i])/o.I[i]*dt
 const [qx,qy,qz,qw]=o.q,[wx,wy,wz]=o.spin,h=dt/2
 const q=[qx+h*(qw*wx+qy*wz-qz*wy),qy+h*(qw*wy+qz*wx-qx*wz),qz+h*(qw*wz+qx*wy-qy*wx),qw-h*(qx*wx+qy*wy+qz*wz)],n=1/Math.hypot(...q)
 for(let i=0;i<4;i++)o.q[i]=q[i]*n
 // Battery
 o.amps=amps
 o.volts=Math.max(.5,p.cells*cell(o.charge)-amps*p.inner)
 const joule=o.volts*amps*dt
 o.used+=joule
 o.charge=Math.max(0,o.charge-(p.cells*cell(o.charge)*amps*dt)/(p.wattHours*3600))
 o.way+=Math.hypot(o.vel[0],o.vel[1])*dt
 o.t+=dt
 return o
}
// Any span of time in whole steps. The weather is read once per call.
export function advance(o,e,dt){
 o.now=conditions(e)
 for(const w of o.wheels)w.now=null
 o.owed=(o.owed||0)+dt
 const n=Math.floor(o.owed/STEP+1e-6)
 o.owed-=n*STEP
 for(let i=0;i<n;i++)step(o,e)
 return o
}
// Angles a level or a phone would show, in degrees, nose up and right side down.
export function attitude(o){
 const m=matrix(o.q)
 return {yaw:Math.atan2(m[3],m[0])*180/Math.PI,pitch:Math.asin(Math.max(-1,Math.min(1,m[6])))*180/Math.PI,roll:Math.atan2(-m[7],m[8])*180/Math.PI}
}
export const speed=o=>{const m=matrix(o.q);return o.vel[0]*m[0]+o.vel[1]*m[3]+o.vel[2]*m[6]}
// Tilt at which weight alone tips it over sideways or backwards.
export const tipping=p=>({side:Math.atan((p.track+p.width)/2/p.cg)*180/Math.PI,back:Math.atan(p.base/2/p.cg)*180/Math.PI})
