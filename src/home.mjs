// The home of the crewed base: NASA's reference habitat, 4.4 m and 6.5 m
// across, in lunar iron instead of cloth. It joins the rooms the base
// already has, so air, water, heat, dose and crew follow the same rules.
import {groundTemperature} from './physics.mjs'
import {ground} from './terrain.mjs'
import {corners} from './building-space.mjs'
import {pressureCase} from './habitat-physics.mjs'
import {HOME} from './shelter.mjs'

const rooms=[['lock','lock'],['pod','work'],['pod','refuge'],['pod','home']]
// A room that belongs to a heavy work instead of to a cell of the town.
export function makeRoom(w,t,{room,use,kind,x,y,z,window,length}){
 const feet=corners.map(([a,b])=>ground(x+a,y+b,w)),c=pressureCase(room,'base',undefined,length)
 const h={id:w.uid++,home:t.id,room,use,kind,x,y,z,
  bottom:Math.min(...feet),feet,groundRev:w.terrain.rev,rot:0,window,mode:'base',extended:false,patch:true,
  doors:[],on:false,refill:false,outer:false,targetO:c.o,targetN:c.n,inflate:1,volume:c.volume,pressure:0,
  kelvin:groundTemperature(w.sun,x,y,w),o:0,n:0,co2:0,vapour:0,condensate:0,scrubbed:0,leaked:0,waterUsed:0,oUsed:0,nUsed:0,
  hole:false,repair:0,test:0,tested:false,checking:false,since:w.t,dose:0,energy:0,kw:0,solar:0,radiator:0}
 if(length)h.length=length
 ;(w.habitats??=[]).push(h)
 return h
}
export const join=(a,b)=>{a.doors.push({to:b.id,open:false});b.doors.push({to:a.id,open:false})}
export const roomsOf=(w,t)=>w.habitats.filter(h=>h.home===t.id)
export function settleHome(w,t){
 const made=rooms.map(([kind,use],level)=>{
  const x=t.x,y=t.y-(level?0:HOME.lock)
  const base=Math.max(...corners.map(([a,b])=>ground(t.x+2*a,t.y+2*b,w)))+.1
  return makeRoom(w,t,{room:level?'floor'+level:'lock',use,kind,x,y,z:base+(level<2?0:HOME.lower.h+(level-2)*HOME.upper.h/2),window:level>1})
 })
 for(let i=1;i<made.length;i++)join(made[i-1],made[i])
 // Homes 10 m apart share a passage between their ground floors.
 for(const side of [-1,1]){
  const o=w.heavy.find(a=>a!==t&&a.kind==='home'&&a.ready&&a.y===t.y&&a.x===t.x+side*HOME.pitch)
  const floor=o&&w.habitats.find(h=>h.home===o.id&&h.room==='floor1')
  if(floor)join(made[1],floor)
 }
 t.a=0;t.ok=null;t.proved=null
}
// One switch on the wall for all four rooms.
export function homeCommand(w,t,p,room){
 if(t.kind!=='home')return 'missing'
 if(p.work!=='life'||typeof p.on!=='boolean')return 'invalid'
 for(const h of roomsOf(w,t)){
  const err=h.on===p.on?'':room(w,h.id,p.on?'start':'stop')
  if(err)return err
 }
 return ''
}
// Thirty days of good air and warmth with nobody inside. The clock starts
// again whenever a room fails. It never forbids a flight.
export function homeTrial(w,good){
 for(const t of w.heavy||[])if(t.kind==='home'&&t.ready&&t.proved==null){
  if(!roomsOf(w,t).every(good))t.ok=null
  else if(t.ok==null)t.ok=w.t
  else if(w.t-t.ok>=HOME.trial)t.proved=w.t
 }
}
export const trialDays=(w,t)=>t.proved!=null?30:t.ok==null?0:(w.t-t.ok)/86400
// Which way out of a lock: beyond the porch, or straight on from the room
// behind it.
export function outside(h,inner,k=1){
 return h.home?{x:h.x,y:h.y-(HOME.dock-HOME.lock)+(k<1?.6:0)}:{x:h.x+k*(h.x-inner.x),y:h.y+k*(h.y-inner.y)}
}
