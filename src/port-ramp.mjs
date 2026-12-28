import {SUPPLY} from './physics.mjs'
import {position,dist} from './line-physics.mjs'
import {lift} from './architecture.mjs'
import {motor} from './drives.mjs'
import {available} from './reliability.mjs'
import {dock,armTime} from './realism.mjs'
import {vehicle} from './rover.mjs'

// A short, direct rail route, a commissioned building crane within
// 4 m of both ends of the lift and a collector at the intake. The same
// packed lots, assembly steps and fractional crates as ordinary freight.
const reaches=(a,b)=>dist(a,b)<=4
const ramp=l=>({x:l.x,y:l.y+(l.tier==='giant'?14.2:3.45*SUPPLY[l.tier].scale)})
const working=c=>c?.kind==='crane'&&!c.broken&&c.wear<1
export function linkCranes(w,pad){
 const options=[]
 for(const line of w.lines){
  if(!line.ready||line.parent||line.kind!=='rail'||line.carts.length!==1||line.fault)continue
  const stand=position(line,line.length-line.apron)
  for(const c of w.buildings){
   if(!working(c)||!reaches(c,stand)||!reaches(c,ramp({...pad,tier:'small'})))continue
   options.push({id:c.id,line:line.id,x:c.x,y:c.y})
  }
 }
 return options
}
export function stagePickup(w,ship,freightBatch){
 if(ship.crew)return false
 const ref=w.aprons?.find(p=>p.x===ship.x&&p.y===ship.y)?.crane
 if(!ref||!reaches(ref,ramp(ship))||!w.lines.some(l=>l.id===ref.line&&l.freight))return false
 if(!ship.staged){
  const batch=freightBatch(ship.items,100)
  if(!batch.mass)return false
  ship.staged=batch
 }
 return true
}
export function rampJob(w,l){
 if(!l.freight)return null
 const c=w.buildings.find(b=>b.id===l.freight.crane)
 if(!working(c)||w.lineWork?.bays?.some(b=>b.pieces?.some(p=>p.crane===c.id)))return null
 const ship=w.landers.find(b=>b.x===l.freight.x&&b.y===l.freight.y&&!b.crew&&!b.items.rover)
 if(!ship?.staged||!reaches(c,ramp(ship)))return null
 const i=w.landers.indexOf(ship)
 if(w.rovers.some(r=>r.loading?.index===i||r.ramp?.index===i||r.goal?.index===i))return null
 const batch=ship.staged
 if(!batch.mass)return null
 const work=lift(batch.mass,3,motor('earth',1,c.core))
 return {ship,c,batch,work,seconds:Math.max(armTime(w)*4,work.seconds)}
}
export function loadCart(w,l,cart){
 const job=rampJob(w,l)
 if(!job||cart.load)return 'hopper'
 const {batch,c,work,ship}=job
 for(const [key,n] of Object.entries(batch.items))ship.items[key]-=n
 delete ship.staged
 c.hours+=work.hours;c.hoistJ+=work.joules
 if(w.realism.wear)c.wear+=work.wear
 cart.freight=batch.items;cart.load=batch.mass;cart.ice=0
}
export function unloadCart(w,l,cart){
 const i=w.rovers.findIndex((r,index)=>dist(r,dock)<.75&&vehicle(r).arm&&vehicle(r).cap>=cart.load&&
  !r.goal&&!r.service&&!r.loading&&!r.installing&&!r.recharging&&
  !r.load&&!r.remote&&!r.serviced&&!r.unloading&&!r.ramp&&!r.hold&&!r.dig&&!r.grade&&!r.tools&&!r.freight&&
  Math.abs(r.v)<.04&&available(w,'rover'+index))
 if(i<0)return 'dock'
 const r=w.rovers[i]
 r.freight=cart.freight;r.load=cart.load
 delete cart.freight
 // Use the regular powered unload/installation sequence at the dock.
 r.goal={...dock,id:-1};r.path=[];r.v=r.w=r.pull=0
}
