// A reversible electric tanker. Chainage follows the four surveyed
// streets from the hall to the southern gate. +X is the outbound end.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,stock,tilt,along,lathe} from './mesh.mjs'
import {wheel,both,steel,rim,alloy,dark,white,safety} from './heavy-geometry.mjs'
import {clamp} from './physics.mjs'
import {rideAt,futureGround} from './future-plan.mjs'
import {yardZero} from './future-ride.mjs'
import {haulSpec as m} from './future-machine-spec.mjs'
import {shiftFinish} from './future-machine-finish.mjs'

const {min,max,cos,sin,hypot,atan,atan2,PI,sign}=Math
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const radius=4.85,trim=radius*(1-PI/4)
const timetable=new WeakMap()
function schedule(plan){
 if(timetable.has(plan))return timetable.get(plan)
 // Each junction has a level five metre approach. Round each corner
 // within that apron, stopping at its centre to check for cross traffic.
 const route=plan.transport,legs=[]
 let clock=0,s=0
 function leg(i,start,end,wait,service){
  const line=route[i]
  // At a corner, each leg replaces one radius of straight road with
  // half a quarter circle. Use the actual length for braking and tyres.
  if(!start&&i>0)start+=trim
  if(end===line.at(-1).s&&i<route.length-1)end-=trim
  const length=end-start
  const v=min(m.speed,Math.sqrt(length*m.acceleration))
  const ramp=v/m.acceleration,duration=length/v+ramp
  const stop=clock+duration
  legs.push({i,line,start,end,v,ramp,clock,stop,wait,service,s:s-start})
  clock=stop+wait
  s+=length
 }
 const dock=plan.tanks.y-route[1][0].y
 leg(0,30,route[0].at(-1).s,12,false)
 leg(1,0,dock,32,true)
 leg(1,dock,route[1].at(-1).s,12,false)
 leg(2,0,route[2].at(-1).s,12,false)
 leg(3,0,route[3].at(-1).s,18,false)
 const result={legs,period:2*clock+38}
 timetable.set(plan,result)
 return result
}
// At the zero of the yard's timetable the tanker is on its way north. It
// comes back to the street of the first factories after the visitors.
export const headStart=336
// Midpoint of the outbound filling stop, on the same clock as truckAt.
export function truckService(plan){
 const {legs,period}=schedule(plan),dock=legs.find(l=>l.service)
 return {time:dock.stop+dock.wait/2-headStart,period}
}
export function truckAt(plan,since){
 const {legs,period}=schedule(plan),t=since+headStart
 const phase=t-period*Math.floor(t/period),out=phase<=period/2-19
 const u=max(0,out?phase:period-38-phase)
 const a=legs.find(l=>u<=l.stop+l.wait)??legs.at(-1)
 const {line,v,ramp,start,end}=a
 const dt=u-a.clock,left=a.stop-u,acc=m.acceleration
 const d=dt<ramp?start+.5*acc*dt**2:left<ramp?end-.5*acc*max(0,left)**2:start+v*(dt-.5*ramp)
 const q=rideAt(d,line)
 const z1=rideAt(d-m.axle,line).z,z2=rideAt(d+m.axle,line).z
 const pitch=atan((z2-z1)/(2*m.axle))
 const R=radius,speed=(out?1:-1)*max(0,min(v,acc*dt,acc*left))
 const metres=a.s+d
 let curvature=0
 const into=d-line.at(-1).s
 const j=d<R?a.i-1:into> -R&&a.i<plan.transport.length-1?a.i:-1
 if(j>=0){
  const corner=plan.transport[j].at(-1),heading=corner.yaw
  const dir=sign(plan.transport[j+1][0].yaw-heading)
  const angle=d<R?PI/2+(d-R)/R:1+into/R
  const x=R*(sin(angle)-1),y=dir*R*(1-cos(angle))
  q.x=corner.x+x*cos(heading)-y*sin(heading)
  q.y=corner.y+x*sin(heading)+y*cos(heading)
  q.yaw=heading+dir*angle
  curvature=dir/R
 }
 const service=a.service?ease(-left/5)-ease((-left-27)/5):0
 q.z=futureGround(q.x,q.y)
 return {...q,pitch,v:speed,curvature,service,street:a.i,metres}
}

// The thin upper weather jacket protects the cold barrel. Separate
// fore and aft pump cabinets leave a clear side service connection.
function tanker(fine){
 const n=fine?32:12
 B(0,0,.89,6.26,2.03,.63,dark,.123,.05)
 B(0,0,1.52,6.4,3.4,.2,alloy,.18,.043)
 for(const s of both){
  B(2.76*s,0,1.98,.695,2.59,.87,white,.11,.05)
  B(3.13*s,0,2.064,.087,1.83,.217,'112333')
  B(3.13*s,0,1.75,.066,2.39,.087,safety)
  B(0,1.63*s,1.48,5.92,.134,.165,rim)
  B(1.54*s,0,1.76,.36,1.62,.406,steel)
  for(const j of both){
   B(3.145*s,j*1.04,2.07,.094,.215,.204,'74faff')
   if(fine){
    B(2.62*s,j*1.315,1.946,.297,.084,.546,steel)
    for(let k=0;k<6;k++)B(2.62*s,j*1.36,1.765+k*.072,.24,.011,.03,rim)
   }
  }
 }
 for(const x of m.axles)R([x,-1.48,.69],[x,1.48,.69],.149,alloy,8)
 along([-2.34,0,2.8],[2.34,0,2.8],()=>{
  lathe([[0,0],[.056,.45],[.184,.78],[.34,.95],[.55,1.02],
    [4.13,1.02],[4.34,.95],[4.5,.78],[4.624,.45],[4.68,0]],white,n)
  for(const z of [.76,3.92])C(0,0,z,1.069,.175,steel,n)
  for(const z of [1.37,3.31])C(0,0,z,1.038,.091,safety,n)
  if(fine)for(let i=0;i<14;i++)group([0,0,0],i*PI/7,()=>{
   B(1.02,0,2.34,.029,.028,3.57,'c2c4c2')
   for(const z of [1.04,3.64])B(1.038,0,z,.026,.073,.117,rim)
  })
 })
 for(const side of both){
  R([-2.4,side*1.23,1.944],[2.4,side*1.23,1.944],.094,steel,8)
  R([0,side*.93,2.64],[0,side*1.52,2.64],.214,dark,8)
  R([0,side*1.46,2.64],[0,side*1.61,2.64],.267,safety,10)
  if(fine)for(let i=0;i<10;i++){
   const x=-2.25+i*.5
   B(x,side*1.23,1.768,.068,.146,.319,alloy)
   R([x-.036,side*1.23,1.944],[x+.036,side*1.23,1.944],.114,rim,8)
  }
 }
 C(.44,0,3.857,.213,.179,alloy,12)
 C(.44,0,3.977,.268,.089,safety,12)
 if(fine)for(const s of both){
  B(-2.776,.47*s,2.684,.064,.061,.65,alloy)
  for(let i=0;i<7;i++)B(-3.143,i*.284-.852,1.24,.065,.054,.121,steel)
  B(0,1.48*s,1.664,4.52,.074,.102,'bc8260')
 }
}

// Steering is a rotation in the local horizontal frame, followed by
// rotation around the stub axle. Steering and rolling are independent.
export function truckHubs(p,ground){
 const c=cos(p.yaw),s=sin(p.yaw),cp=cos(p.pitch),sp=sin(p.pitch)
 return m.wheels.map(([u,v,r])=>{
  const a=u*cp,x=p.x+a*c-v*s,y=p.y+a*s+v*c
  const steer=atan2(p.curvature*u,1-p.curvature*v)
  const angle=(p.metres-v*(p.yaw-PI))/r
  const h=(ground(x,y)-p.z-u*sp-.005)/cp+r
  return {u,v,x,y,steer,angle,h}
 })
}
export function haul(plan,kit){
 const root=new T.Group(),body=new T.Group()
 root.name='tanker'
 root.add(body)
 const low=kit.mesh(()=>tanker(false),false),rings=[]
 shiftFinish(low.geometry,'body',m)
 body.add(low)
 for(const level of [0,1]){
  const rim=kit.mesh(()=>stock(m.D/2.2,m.b/.8,()=>wheel(level,!!level)),false)
  shiftFinish(rim.geometry,'wheel',m,level)
  rings.push(m.wheels.map(([x,y])=>{
   const o=rim.clone()
   body.add(o)
   return o
  }))
 }
 // A telescoping insulated fill coupling opens only at the storage stop.
 const sleeve=kit.mesh(()=>tilt([0,0,0],-PI/2,()=>C(0,0,.5,.157,1,alloy,10)),false)
 sleeve.position.set(0,1.52,2.64)
 body.add(sleeve)
 // An insulated underground feed comes up just outside the paving.
 // Mount the coupling at the truck port's *inclined* stop position.
 const q=truckAt(plan,schedule(plan).legs[1].stop+8-headStart)
 const x=q.x-5.3,y=q.y-2.64*sin(q.pitch),z=kit.ground(x,y)
 const h=q.z+2.64*cos(q.pitch)-z
 const pump=kit.mesh(()=>{
  B(0,0,.134,.82,1.18,.36,'878682',.11)
  B(0,0,h/2,.56,.74,h,dark,.066)
  R([-.38,0,h],[.29,0,h],.243,alloy,12)
  R([.245,0,h],[.30,0,h],.307,safety,12)
  C(-.301,.25,h*.497,.091,h,steel,10)
 },false)
 pump.name='fill-coupling'
 pump.position.set(x,y,z)
 root.add(pump)
 let high
 function closeUp(){
  if(high)return
  high=kit.mesh(()=>tanker(true))
  shiftFinish(high.geometry,'body',m)
  high.visible=false
  body.add(high)
 }
 root.userData.visitGeometry=closeUp
 function update(eye,frame,g,lod=1){
  const p=truckAt(plan,(frame.elapsed??yardZero)-yardZero)
  const d=hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z)
  // From the rear seat the filling truck is already visible through
  // the side of the gate long before it comes within 126 m.
  const fine=g.density>=2||g.density>0&&d*lod<(high?.visible?150:126)
  if(fine)closeUp()
  low.visible=!fine
  if(high)high.visible=fine
  body.position.set(p.x,p.y,p.z)
  body.rotation.set(0,-p.pitch,p.yaw,'ZYX')
  const hubs=truckHubs(p,kit.ground)
  for(let j=0;j<2;j++)rings[j].forEach((o,i)=>{
   o.visible=Number(fine)===j
   if(!o.visible)return
   const {u,v,h,angle,steer}=hubs[i]
   o.position.set(u,v,h)
   o.rotation.set(-sign(v)*PI/2,0,steer,'ZXY')
   o.rotateZ(sign(v)*angle)
  })
  sleeve.scale.y=.2+3.28*p.service
 }
 return {root,update}
}
