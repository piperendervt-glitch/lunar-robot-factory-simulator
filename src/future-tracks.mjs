// Recording only. The pressure field and the grouser history belong to
// this view's terrain, never to a mission. The inputs may be sought
// directly to a filming mark or revisited in a different camera.
import {plan,rideAt} from './future-plan.mjs'
import {heavyTravel,rideDuration} from './future-ride.mjs'
import {truckAt} from './future-haul.mjs'
import {haulSpec,roverAt,roverSpec} from './future-machine-spec.mjs'
import {suspension} from './future-suspension.mjs'
import {EXCAVATOR,rolling} from './heavy.mjs'
import {SCALE,STRIDE} from './terrain.mjs'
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
const ramp=plan.roads[1]
function onSlab(x,y){
 const w=plan.road.width/2
 if(Math.abs(x-ramp[0].x)<w&&y>=plan.factory.y&&y<=ramp.at(-1).y)return true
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
 if(!state||state.terrain!==t||state.s>frame.car.s||state.time>frame.elapsed){
  if(state?.terrain===t){
   t.pressure={}
   t.trackRev++
  }
  state={terrain:t,s:0,parked:parked(),index:new Map()}
  vehicles.set(site,state)
 }
 state.s=frame.car.s
 state.time=frame.elapsed
 const marks=[],changes={from:t.trackRev,writes:{},deletes:[]}
 const wheels=state.parked.slice()
 // The excavators and tanker use fired roads. The tender follows a path
 // compacted by earlier traffic and makes full impressions in the soil.
 site.treads={contacts:wheels,layer:roadDust,onSlab,printMetres:40}
 function passage(id,p,m,line){
  if(!p)return
  const slab=m!==tender&&m!==rover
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
   marks.push({x,y,c,s,node:key(x,y),heavy:true,acrossScale,alongScale,layer:slab?roadDust*.52:Infinity})
  }
  // Short substeps also cover the greater than 10 cm pitch between
  // excavator teeth. Sampling at fixed chainages makes a low frame
  // rate or a seek produce the same trail on a curve.
  const n=Math.ceil(step*SCALE*1.5),delta=step/n
  for(let j=Math.floor(start/delta)+1;j<=Math.floor(rim/delta);j++){
   const d=encoded?heavyTravel(j*delta*2/m.D):j*delta
   const pos=m===tender?suspension(d,false):rideAt(d,line)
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
 passage(0,frame.car,tender,plan.route)
 passage(1,frame.lead,tender,plan.route)
 const column=frame.column||[frame.heavy]
 for(let i=0;i<column.length;i++)passage(2+i,column[i],digger,plan.roads[1])
 const truck=truckAt(plan,frame.elapsed-rideDuration())
 passage('tanker-'+truck.street,truck,tanker,plan.transport[truck.street])
 passage('rover',roverAt(plan,(frame.elapsed??rideDuration())-rideDuration()),rover,apron)
 if(t.trackRev!==changes.from)pressureChanges.set(t.pressure,{...changes,to:t.trackRev})
 if(marks.length)rememberTracks(t,[],marks)
}
