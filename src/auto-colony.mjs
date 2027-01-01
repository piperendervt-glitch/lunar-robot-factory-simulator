// Remain at the landing site. Flight spending requires explicit permission.
import {additionalContract} from './auto-foundry.mjs'
import {apronAt,location} from './apron.mjs'
import {shelter} from './building-space.mjs'
import {base} from './easy-base.mjs'
import {cargoAshore,feed,leadReady,need,resting,unstick} from './easy-kit.mjs'
import {making} from './easy-make.mjs'
import {homeKit,people} from './easy-people.mjs'
import {readiness} from './habitat.mjs'
import {MIN_COVER,pressureCase} from './habitat-physics.mjs'
import {rule,scheduled} from './power.mjs'
import {dock} from './realism.mjs'
import {capacity} from './rover.mjs'
import {diet} from './safety-physics.mjs'
import {SERVICE,serviceQuote} from './services.mjs'
import {chassis,plan,shippingQuote} from './sim.mjs'
import {leadIndex} from './site-lead.mjs'
import {flights,landingSite} from './supply.mjs'
import {townQuote} from './town.mjs'
import {solar} from './auto-solar.mjs'

const layout=['pod','tunnel','pod','pod','lock']
const carrying=r=>r.freight||r.service==='haul'||r.loading||r.installing||r.ramp||r.goal?.id===-4
const pending=w=>w.order||cargoAshore(w)||w.rovers.some(carrying)
const paved=p=>!!p?.paved&&!p.damage
const kit=w=>{
 const items=homeKit(w)
 if(!w.equipment.mre)items.mre=1
 if(!w.equipment.extruder)items.extruder=1
 return items
}

export function colonyQuote(w){
 const tier='large',items=kit(w),site=location(w)
 const q=shippingQuote(w,tier,items)
 const err=pending(w)?'busy':w.habitats.length||!q.mass?'have':q.err||
  (!landingSite({...w,landing:site},tier,()=>true)?'site':'')
 return {...q,err,tier,items,cost:q.total,seconds:flights[tier].flight,
  args:err?null:[tier,items,null,site]}
}

export function colonyState(w){
 const rooms=w.habitats?.filter(h=>!h.broken&&layout.includes(h.kind))||[]
 const shields=rooms.filter(h=>shelter(w,h)?.sand>=MIN_COVER).length
 return {pad:paved(apronAt(w)),rooms:rooms.length,shields,
  ready:shields>=layout.length&&readiness(w).ready}
}

function pave(w,a,ctx,pad){
 a.reason='freightPad'
 const cmd=pad?.ready?'freightLay':'freightPrint'
 const err=serviceQuote(w,cmd)
 if(err==='feed')return feed(w,a,ctx,SERVICE.paving+w.packedFeed)
 const busy=leadReady(w,a,ctx,leadIndex(w))
 if(busy)return busy
 if(err)return need('Check the freight landing site and rover ('+err+'). You can also arrange delivery manually.',
  '補給船用の着陸場とローバーを確認してください（'+err+'）。手動での補給も可能です。')
 return {do:['service',[cmd,location(w)]]}
}

export function unload(w,a,ctx){
 a.reason=w.order?'flight':'haul'
 const order=base.haul.next(w,a,ctx)
 if(order.done)return
 if(!cargoAshore(w)||order.do?.[0]!=='haul'||order.do[1][0]!=='repeat')return order
 // An idle vehicle in the assembly bay blocks the returning hoist.
 // Clear it once. Dispatch one load at a time so both loaded vehicles
 // never wait for the same unloading point.
 if(w.rovers.some(carrying)){
  if(w.rovers.some(r=>r.stalled&&carrying(r)))
   return need('Check the cargo route to the hopper.','補給品を運ぶローバーの経路を確認してください。')
  return {wait:true}
 }
 const i=leadIndex(w)
 const busy=leadReady(w,a,ctx,i)
 if(busy)return busy
 const j=w.rovers.findIndex((r,n)=>n!==i&&Math.hypot(r.x-dock.x,r.y-dock.y)<chassis+.75)
 if(j!==-1){
  const r=w.rovers[j]
  if(r.goal)return {wait:true}
  if(r.stalled)return unstick(w,j,a)||need('Clear the hopper entrance.','ホッパーの前を空けてください。')
  // At night an empty parked rover may be waiting for sunlight. Only
  // interrupt an idle charge wait, never a suspended trip or a player's queue.
  const trip=r.pausedTrip
  const parked=r.retreat==='wait'&&trip&&!trip.goal&&!trip.dig&&!trip.lowered&&!trip.waitDock
  const free=resting(w,j)||parked&&resting({...w,rovers:w.rovers.map(o=>o===r?{...r,retreat:null}:o)},j)
  const side=free&&!r.load&&!r.coldPack&&scheduled(w,'rover'+j)&&
   [[3,-6],[4,-8.5],[1,-9],[9,-5],[9,-7],[7,-5],[7,-7],[5,-5],[3,-4]]
    .map(([x,y])=>({x,y})).find(p=>w.rovers.every(o=>o===r||Math.hypot(p.x-o.x,p.y-o.y)>=2)&&plan(w,r,p))
  if(!side)return need('Move the parked rover away from the hopper.','待機中のローバーをホッパーの前から移動してください。')
  if(r.kwh<=.2*capacity(r))return {do:['field',[i,{kind:'rescue',target:j}],i]}
  return {do:['field',[j,{kind:'move',...side}],j]}
 }
 return {do:['haul',['once']]}
}

// Use a gap between two rows, away from the port. An existing row or
// a player-selected location is never moved to fit a new delivery.
function locate(w,m){
 if(m.x!=null)return true
 const room=w.habitats.find(h=>h.kind==='pod')
 if(room){m.x=room.x;m.y=room.y;return true}
 for(const y of [-25,-26,-19,-27])for(const x of [-2,0,-4,-8,2,-12]){
  let last
  const ok=layout.every((kind,i)=>{
   const q=townQuote(w,{kind,x:x+2*i,y,mode:'oxygen',patch:true})
   const clear=(!q.err||q.err==='stock'||q.err==='rover')&&(i===0||Math.abs(q.z-last)<=.2)
   last=q.z
   return clear
  })
  if(ok){m.x=x;m.y=y;return true}
 }
 return false
}

export function colony(w,a,ctx){
 const m=a.colony??={},pad=apronAt(w)
 // Report completion once below. Subsequent decisions keep the same
 // settlement and offer the next expansion, including on older saves.
 if(m.finished)return solar(w,a,ctx,unload)
 if(w.lineWork||w.port.work){
  a.reason=w.port.work?'freightPad':w.lineWork.plan?.kind==='shield'?'shield':'habitat'
  const i=leadIndex(w)
  if(w.rovers[i]?.stalled)return unstick(w,i,a)||need('Check the route to the site.','建設現場までの経路を確認してください。')
  return
 }
 if(!m.supplied&&pending(w)){
  const missing=kit(w)
  const needed=items=>Object.keys(missing).some(k=>items?.[k]>0)
  if(needed(w.order?.items)||w.landers.some(l=>needed(l.items))||
   w.rovers.some(r=>needed(r.freight)||r.installing?.some(k=>missing[k])))
   return unload(w,a,ctx)
 }
 if(!w.habitats.length&&!m.supplied){
  if(!paved(pad)&&!w.landers.some(l=>Math.hypot(l.x-location(w).x,l.y-location(w).y)<4))return pave(w,a,ctx,pad)
  if(Object.keys(kit(w)).length){
   const q=colonyQuote(w)
   if(q.args&&a.autoOrders)return {do:['order',q.args]}
   if(q.err==='fund'){
    const earn=additionalContract(w,a,ctx)
    if(earn)return earn
    if(a.autoOrders)return need('Earn credits for the habitat shipment.','居住区の補給にあと '+Math.ceil(q.cost-w.credits)+' Cr 必要です。')
   }
   a.reason='supply'
   a.issue=['Order the habitat supplies or deliver the missing parts manually.',
    '居住区の補給便を注文するか、不足する部品を手動で補給してください。']
   return {wait:true}
  }
  m.supplied=true
 }
 if(!locate(w,m))return need('No clear site fits the five rooms.','5部屋がつながる平らな建設地を確保してください。')
 if(!w.habitats.length&&!m.air){
  a.reason='oxygen'
  // Fill the five volumes and cover the standard readiness interval,
  // including leakage. Round up to a whole kg before production.
  if(m.want==null){
   const days=readiness(w).days
   m.want=Math.ceil(layout.reduce((kg,kind)=>{
    const gas=pressureCase(kind,'oxygen')
    return kg+gas.o+days*gas.daily
   },days*diet.oxygen))
  }
  const order=making.oxygen.next(w,m,ctx)
  if(!order.done)return order
  if(w.equipment.extractor&&rule(w,'extractor').when!=='off')
   return {do:['configure',['extractor',rule(w,'extractor').rank,'off']]}
  m.air=true
 }
 const state=colonyState(w)
 if(state.ready){m.finished=true;a.reason='complete';return}
 a.reason=state.rooms===5&&state.shields<5?'shield':'habitat'
 const order=people.settle.next(w,m,ctx)
 if(order.done)return need('Check pressure, air, water and the radio link.','気密、酸素、水と通信を確認してください。')
 return order
}
