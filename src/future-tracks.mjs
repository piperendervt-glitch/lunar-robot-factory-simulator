// Recording only. The pressure field and the grouser history belong to
// this view's terrain, never to a mission. The inputs may be sought
// directly to a filming mark or revisited in a different camera.
import {forecourt,plan,rideAt} from './future-plan.mjs'
import {heavyTravel,yardZero} from './future-ride.mjs'
import {truckAt} from './future-haul.mjs'
import {haulSpec,roverAt,roverSpec} from './future-machine-spec.mjs'
import {suspension} from './future-suspension.mjs'
import {EXCAVATOR,rolling} from './heavy.mjs'
import {SCALE,STRIDE,numericSample} from './terrain.mjs'
import {pressureChanges} from './sim-bridge.mjs'
import {rememberTracks} from './wheel-marks.mjs'

const carSpec=plan.car
const tender={...carSpec,axle:Math.abs(carSpec.wheels[0][0]),n:carSpec.wheels.length,D:2*carSpec.radius,b:carSpec.tread}
const tanker={...haulSpec,mass:haulSpec.mass+haulSpec.limit}
const rover={...roverSpec,axle:roverSpec.axles.at(-1)}
const apron=[roverAt(plan,8),roverAt(plan,16)]
const digger={...EXCAVATOR,ballast:0,wheels:[-1,1].flatMap(i=>[-1,1].map(j=>[i*EXCAVATOR.axle,j*EXCAVATOR.track]))}
const vehicles=new WeakMap()
// A 5 mm veneer of tracked fines sits on the fired deck. Use the real
// bearing pressure but stop both tooth cuts and residual bed at the slab.
export const roadDust=.005
// Repeated traffic has already squeezed the upper layer to the sides.
// Two triangular lips, each 16 cm wide, share the material from a
// 40 cm tyre sinking 19 mm. Slumping redistributes it along the rut.
export const lipHeight=carSpec.tread*carSpec.sink/.16
// Break up the lip into slumped fines and discrete clods. Place them
// by chainage, independent of the heading of the pressure lattice.
export function wheelLips(i,j,size){
 const out=[]
 let first=Infinity,last=-Infinity
 for(const p of plan.track){
  if(Math.abs(p.x-(i+.5)*size)>size/2+4||Math.abs(p.y-(j+.5)*size)>size/2+4)continue
  first=Math.min(first,p.s);last=Math.max(last,p.s)
 }
 for(const tyre of [-1,1])for(const edge of [-1,1]){
  for(let k=Math.max(Math.ceil((first-4)/1.65),Math.ceil(plan.road.threshold/1.65));1.65*k<=last+2;k++){
   if(1.65*k>plan.track.at(-1).s-4)break
   let seed=Math.imul(8*k+tyre+2*edge,2654435761)
   const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
   // A friable patch breaks into several pieces. The intervening
   // fines have the same profile but no raised discrete fragments.
   const start=1.65*k+rand()*1.5,count=Math.floor(11*rand()**1.52)
   for(let p0=start,n=0;n<count;n++,p0+=.04+.133*rand()){
    const p=rideAt(p0),d=.044+.209*rand()**1.53
    const offset=tyre*Math.abs(carSpec.wheels[0][1])+edge*(carSpec.tread/2+.38*d+.072*rand())
    const x=p.x-offset*Math.sin(p.yaw),y=p.y+offset*Math.cos(p.yaw)
    const shape=rand()*24|0,turn=p.yaw+1.17*(rand()-.5),long=.36+.5*rand()
    const flat=2*Math.min(.04+.01*rand(),d*(.21+.17*rand()))/d,tone=rand()
    if(Math.floor(x/size)===i&&Math.floor(y/size)===j)
     out.push({trail:true,clod:true,windrow:true,x,y,d,shape,turn,long,flat,sunk:.5,tone,lean:0})
   }
  }
 }
 return out
}
const ramp=plan.roads[1]
// The two curved or oblique paved streets, indexed by five metre cells.
const bends=new Map()
for(const line of plan.street)for(const p of line)for(let i=-1;i<2;i++)for(let j=-1;j<2;j++){
 const k=Math.floor(p.x/5)+i+4096*(Math.floor(p.y/5)+j)
 if(!bends.has(k))bends.set(k,[])
 bends.get(k).push(p)
}
function onSlab(x,y){
 const w=plan.road.width/2
 if(Math.abs(x-ramp[0].x)<w&&y>=plan.factory.y&&y<=ramp.at(-1).y)return true
 if(Math.abs(x-forecourt.x)<plan.factory.width/2&&Math.abs(y-forecourt.y)<forecourt.half)return true
 // Points lie at most two metres apart: measure across the heading.
 const near=bends.get(Math.floor(x/5)+4096*Math.floor(y/5))
 if(near)for(const p of near){
  const c=Math.cos(p.yaw),s=Math.sin(p.yaw),u=x-p.x,v=y-p.y
  if(Math.abs(u*c+v*s)<=1.05&&Math.abs(v*c-u*s)<w)return true
 }
 return plan.transport.some(line=>{
  const a=line[0],b=line.at(-1)
  return x>Math.min(a.x,b.x)-w&&x<Math.max(a.x,b.x)+w&&y>Math.min(a.y,b.y)-w&&y<Math.max(a.y,b.y)+w
 })
}
const key=(x,y)=>Math.round(x*SCALE)+STRIDE*Math.round(y*SCALE)
function hubs(p,m,fn){
 if(m===tender&&p.wheels){
  for(const q of p.wheels){
   if(Math.abs(q.y-plan.airlock.y)<plan.airlock.diameter/2&&Math.abs(q.x-plan.airlock.x)<plan.airlock.length/2)continue
   fn(q.x,q.y,q.c,q.s,q.h)
  }
  return
 }
 const c=Math.cos(p.yaw),s=Math.sin(p.yaw),pitch=Math.cos(p.pitch||0)
 for(const [a,v] of m.wheels){
  const u=a*pitch,x=p.x+u*c-v*s,y=p.y+u*s+v*c
  if(Math.abs(y-plan.airlock.y)<plan.airlock.diameter/2&&Math.abs(x-plan.airlock.x)<plan.airlock.length/2)continue
  fn(x,y,c,s)
 }
}

function contacts(out,p,m,road){
 const {z}=rolling(m.mass+(m.load||0)+(m.ballast||0),Math.tan(p.pitch||0),0,m)
 const h=road?Math.min(roadDust,z):z
 hubs(p,m,(x,y,c,s,h0=h)=>out.push({x,y,c,s,h:h0,D:m.D,b:m.b,layer:road?roadDust:0,lift:0}))
}

function parked(){
 const out=[]
 for(const p of plan.cars.slice(2))contacts(out,p,tender,false)
 for(const p of plan.excavators.slice(1))if(!p.moving)contacts(out,p,digger,false)
 for(const group of [plan.cranes,plan.pavers,plan.carriers,plan.rovers.slice(1)]){
  for(const p of group)if(p.wheels){
   contacts(out,p,{...p,n:p.wheels.length},false)
  }
 }
 return out
}

export function updateTracks(site,frame){
 const t=site.terrain
 let state=vehicles.get(site)
 // The guided tour starts again from the stop on every lap.
 const lap=frame.car.lap||0
 if(!state||state.terrain!==t||state.lap===lap&&state.s>frame.car.s||state.time>frame.elapsed){
  if(state?.terrain===t){
   t.pressure={}
   t.trackRev++
  }
  state={terrain:t,s:0,parked:parked(),index:new Map()}
  // The excursion has no excavation or paving operations. A wheel is
  // the only thing that can bury a previously visible stone. Mirror the
  // same pressure samples under integer keys so the periodic check does
  // not format four large signed property names for every fragment.
  const field=state.field=new Map()
  for(const k in t.pressure)field.set(+k,t.pressure[k])
  site.wheelCover=(x,y)=>numericSample(field,x,y)>500
  vehicles.set(site,state)
 }
 state.s=frame.car.s;state.lap=lap
 state.time=frame.elapsed
 const marks=[],changes={from:t.trackRev,writes:{},deletes:[]}
 const wheels=state.parked.slice()
 // The excavators and tanker use fired roads. The tender follows a path
 // compacted by earlier traffic and makes full impressions in the soil.
 site.treads={contacts:wheels,layer:roadDust,onSlab,printMetres:40,wheelLips}
 function passage(id,p,m,line,at=suspension){
  if(!p)return
  const slab=m!==rover&&(m!==tender||onSlab(p.x,p.y))
  contacts(wheels,p,m,slab)
  const end=line.at(-1)
  const extended=p.s===end.s?(p.x-end.x)*Math.cos(end.yaw)+(p.y-end.y)*Math.sin(end.yaw):0
  const encoded=m===digger&&Number.isFinite(p.angle)
  const rim=encoded?p.angle*m.D/2:p.s+extended
  const old=state.index.get(id)
  if(old===rim||!Number.isFinite(rim))return
  // On entry render the preceding pressure window, not a straight
  // chord from the airlock. Subsequent samples count actual teeth.
  const start=Math.max(old??0,rim-Math.max(70,plan.cars[1].s))
  const step=Math.PI*m.D/32
  const acrossScale=m.b/EXCAVATOR.b,alongScale=m.D/EXCAVATOR.D
  let pa
  const write=(x,y)=>{
   const k=key(x,y)
   if((t.pressure[k]||0)<pa){
    changes.writes[k]=t.pressure[k]=pa
    state.field.set(k,pa)
    t.trackRev++
   }
  }
  function footprint(x,y,c,s){
   const n=Math.ceil(m.b*SCALE)
   for(let j=0;j<=n;j++){
    const u=(j/n-.5)*(m.b-.065)
    write(x-s*u,y+c*u)
   }
  }
  function tooth(x,y,c,s){
   write(x,y)
   marks.push({x,y,c,s,node:key(x,y),heavy:true,acrossScale,alongScale,layer:(m===tender?onSlab(x,y):slab)?roadDust*.52:Infinity})
  }
  // Short substeps also cover the greater than 10 cm pitch between
  // excavator teeth. Sampling at fixed chainages makes a low frame
  // rate or a seek produce the same trail on a curve.
  const n=Math.ceil(step*SCALE*1.5),delta=step/n
  for(let j=Math.floor(start/delta)+1;j<=Math.floor(rim/delta);j++){
   const d=encoded?heavyTravel(j*delta*2/m.D):j*delta
   const pos=m===tender?at(d,false):rideAt(d,line)
   if(m===tender)pa=Math.round(pos.pressure)
   else{
    const a=rideAt(d-m.axle,line),b=rideAt(d+m.axle,line)
    const grade=(b.z-a.z)/(2*m.axle)
    if(d<0||d>end.s){
     pos.x+=(d-pos.s)*Math.cos(pos.yaw)
     pos.y+=(d-pos.s)*Math.sin(pos.yaw)
    }
    pos.pitch=Math.atan(grade)
    pa=Math.round(rolling(m.mass,grade,0,m).pressure)
   }
   hubs(pos,m,footprint)
   if(j%n===0)hubs(pos,m,tooth)
  }
  state.index.set(id,rim)
 }
 // A tour continues the chainage of the approach road on its own line.
 if(!lap)passage(0,frame.car,tender,plan.route)
 else{
  const id='lap'+lap
  if(!state.index.has(id))state.index.set(id,frame.car.line[0].s)
  passage(id,frame.car,tender,frame.car.line,frame.car.at)
 }
 passage(1,frame.lead,tender,plan.route)
 const column=frame.column||[frame.heavy]
 for(let i=0;i<column.length;i++)passage(2+i,column[i],digger,plan.roads[1])
 const truck=truckAt(plan,frame.elapsed-yardZero)
 passage('tanker-'+truck.street,truck,tanker,plan.transport[truck.street])
 passage('rover',roverAt(plan,(frame.elapsed??yardZero)-yardZero),rover,apron)
 if(t.trackRev!==changes.from)pressureChanges.set(t.pressure,{...changes,to:t.trackRev})
 site.gravel?.tracks(t.pressure,changes.writes)
 if(marks.length)rememberTracks(t,[],marks,q=>
  Math.abs(q.x-frame.car.x)<20&&Math.abs(q.y-frame.car.y)<20)
}
