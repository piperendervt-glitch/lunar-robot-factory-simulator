import {tasks,earthQuote,usable,slots} from './offload.mjs'
import {bill} from './machines.mjs'
import {available} from './reliability.mjs'
import {capture,columns} from './remote-sensor.mjs'
import {pilotState} from './actuation.mjs'
import {rates} from './power.mjs'
import {vehicle} from './rover.mjs'
import {plan} from './sim.mjs'
import {dock} from './realism.mjs'
import {lineCommand} from './line-dispatch.mjs'

const point=({x,y})=>({x,y})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const pathLength=(from,path,to)=>{
 let length=0
 for(const next of [...path,to]){length+=distance(from,next);from=next}
 return length
}

// Freeze the station's surveyed geometry and traffic at issue. No seed,
// ore grade, future weather, unobserved underground composition or mutable
// world pointer goes into the service packet.
function survey(w,rover){
 const {rev,dz,road,passes,impacts}=w.terrain
 const body=({x,y,tier,arrived,departure})=>({x,y,tier,arrived,departure})
 const d=w.driver
 return structuredClone({
  rover,rev:w.rev,terrain:{rev,dz,road,passes,impacts},
  rovers:w.rovers.map(({x,y,v,ramp,goal,spec})=>({x,y,v,spec,ramp:!!ramp,goal:!!goal})),
  sites:w.sites.filter(s=>!s.line&&!s.ice&&s.m>0&&!w.rovers.some(r=>r.dig===s.id||r.goal?.id===s.id))
   .map(({x,y,id,m})=>({x,y,id,m})),
  buildings:w.buildings.map(({x,y,z,kind,level,rot,approach,broken})=>({x,y,z,kind,level,rot,approach,broken})),
  habitats:w.habitats.map(point),landers:w.landers.map(body),
  park:{units:(w.park?.units||[]).map(({x,y,ready,foundation,fallen,fallX,fallY,reach,panels})=>
   ({x,y,ready,foundation,fallen,fallX,fallY,reach,panels}))},
  fission:w.fission&&point(w.fission),winter:{towers:w.winter.towers.map(point)},
  port:{guest:w.port.guest&&body(w.port.guest),bridge:w.port.bridge},
  lines:w.lines.filter(l=>l.kind==='road'||l.kind==='rail').map(({kind,ready,built,points,corners,carts})=>
   ({kind,ready,built,points,corners,carts:carts?.map(({s})=>({s}))})),
  driver:d&&{x:d.x,y:d.y,z0:d.z0,az:d.az,pitch:d.pitch,length:d.length,job:d.job,follow:d.follow,
   sections:d.sections.map(({arc,fillHeight,broken})=>({arc,fillHeight,broken:!!broken}))}
 })
}

// Compare complete out-and-back routes. A large but almost exhausted bin
// is not necessarily worth visiting. Re-use the surface traction limits.
function routes(map){
 const rover=map.rover,r=map.rovers[rover]
 let best
 for(const s of map.sites){
  const path=plan(map,r,s)
  if(!path)continue
  const start=map.rovers[rover]={...r,x:s.x,y:s.y}
  const home=plan(map,start,dock)
  map.rovers[rover]=r
  if(!home)continue
  const length=pathLength(r,path,s)+pathLength(s,home,dock)
  const kg=Math.min(s.m,vehicle(r).cap)
  if(!best||length*best.kg<best.length*kg)best={site:s.id,x:s.x,y:s.y,kg,length,path}
 }
 return {rover,from:point(r),...best}
}
export function bestPeriod(rate){
 // Maximise kg / dispatch up to the 100 kg bin, breaking ties by latency.
 return Math.max(60,Math.min(3600,Math.ceil(100/rate)))
}
export function analyseFrame(obs){
 let slopes=0,pairs=0
 const points=new Map(obs.indices.map((key,i)=>[key,obs.points[i]]))
 for(const [key,p] of points){
  const q=points.get(key+columns)
  if(!q)continue
  pairs++
  if(Math.abs(q[2]-p[2])>.2*Math.hypot(p[0]-q[0],p[1]-q[1]))slopes++
 }
 const nearest=obs.objects.map(p=>distance(obs,p)).sort((a,b)=>a-b)[0]
 return {pairs,slopes,objects:obs.objects.length,nearest:nearest??null}
}
export function solveOrder(key,p){
 if(key==='route')return routes(p)
 if(key==='image')return analyseFrame(p)
 if(key==='timetable')return {...p,period:bestPeriod(p.rate)}
 const b=bill('lRover',p.design)
 const missing=Object.entries(b.input).filter(([key,n])=>!(p.stock[key]>=n-1e-10)).length
 return {control:b.design.control,sensor:b.design.sensor,invalid:b.invalid,missing,share:b.share,
  watts:b.watts+b.kw*1000,hours:b.hours,mass:b.mass}
}
export const haulLines=w=>w.lines.filter(l=>l.ready&&l.drive&&l.hopper&&!l.freight&&l.received>0&&w.t>l.commissioned)

function request(w,key,index){
 if(w.offload?.job)return 'busy'
 const q=earthQuote(key,0,w.economy.multipliers.price)
 if(w.credits<q.total)return 'fund'
 // Check the would-be transmitter load before charging. Once accepted,
 // a transmission can pause and resume if the link fails in flight.
 const preview=rates({...w,offload:{...w.offload,job:{phase:'up'}}})
 if(!preview.freeMbps)return 'noDataLink'
 let packet
 if(key==='route'){
  if(!Number.isInteger(index)||!w.rovers[index]||w.radio?.local[index]===false)return 'unavailable'
  packet=survey(w,index)
 }else if(key==='image'){
  const bus=rates(w)
  if(w.camera!==0||!bus.camera||w.radio?.local[0]===false||!available(w,'rover0'))return 'noFrame'
  packet=capture(w,pilotState(w,'rover',bus),bus.lights.rovers[0].speed)
 }else if(key==='timetable'){
  const line=haulLines(w).find(l=>l.id===index)
  if(!line)return 'noFlow'
  packet={id:line.id,rate:line.received/(w.t-line.commissioned)}
 }else packet={design:{...w.metal.design},stock:{...w.equipment,...w.metal.stock,feed:w.feed-w.packedFeed}}
 const o=w.offload??={}
 w.credits-=q.total
 o.linkCost=(o.linkCost||0)+q.link
 o.cpuCost=(o.cpuCost||0)+q.cpu
 o.job={key,packet,sent:w.t,phase:'up',left:q.up}
 return ''
}

export function computeOrder(w,action,index,go){
 w.span=null
 if(Object.hasOwn(tasks,action))return request(w,action,index)
 const o=w.offload
 if(!o)return 'missing'
 if(action==='cancel'){
  if(!o.job)return 'invalid'
  delete o.job
  return ''
 }
 if(action==='native'){
  delete o.trip;delete o.mode;delete o.outage;o.armed=false
  return ''
 }
 if(action==='schedule'){
  const p=o.results?.timetable
  if(!p||w.lines.find(l=>l.id===p.id)?.fault)return 'missing'
  const error=lineCommand(w,p.id,'period',p.period,plan)
  return error||lineCommand(w,p.id,'mode','timed',plan)
 }
 if(!slots(action))return 'invalid'
 const p=o.results?.route,i=p?.rover,r=w.rovers[i]
 if(!r||!p.site||!w.sites.some(s=>s.id===p.site&&s.m>0)||distance(p.from,r)>.5)return 'stalePlan'
 if(o.trip||!i&&w.aiAuto||r.serviced||r.goal||r.dig||r.load||r.remote||r.hold||r.ramp||r.service||
    r.loading||r.installing||r.grade||r.unloading||r.recharging||r.v||r.tools||!available(w,'rover'+i))return 'busy'
 if(!usable(o.cards?.[0])||action==='split'&&!usable(o.cards[1]))return 'spares'
 // A stale map is a forecast. The field controller validates the live
 // path at departure and replans around new cuts during the drive.
 const goal={x:p.x,y:p.y,id:p.site},path=plan(w,r,goal)
 if(!path)return 'blocked'
 o.mode=action;o.rover=i;o.applied=w.t;o.connected=0
 o.trip={site:p.site,phase:'out'}
 o.armed=false;delete o.outage
 go(w,r,goal,path)
 return ''
}

// This program is one operator-authorised round trip. It never selects a
// second site. An explicit stop or a replacement order cancels the return.
export function returnLeg(w,go,event){
 const o=w.offload,t=o.trip,r=w.rovers[o.rover]
 if(r.stalled||r.serviced)return
 if(r.remote||r.service||r.grade||r.goal&&r.goal.id!==(t.phase==='out'?t.site:-1)){
  delete o.trip
  return
 }
 if(r.goal||r.unloading||r.dig)return
 if(!r.load){delete o.trip;return}
 if(t.phase==='home'||!(w.span?.rates||rates(w)).control.rover)return
 const goal={...dock,id:-1},path=plan(w,r,goal)
 if(!path){r.stalled=goal;event(w,'stalled')}
 else go(w,r,goal,path)
 t.phase='home'
}
