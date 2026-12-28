import {finalRisk} from './port-traffic.mjs'
// Counter-based random samples. Stream separation keeps unrelated operations
// (and the number of renders / save points) out of each event's sequence.
export function draw(seed,stream,index){
 let x=seed^0x811c9dc5
 for(let i=0;i<stream.length;i++)x=Math.imul(x^stream.charCodeAt(i),0x01000193)
 x=Math.imul(x^index,0x9e3779b1)
 x=Math.imul(x^(x>>>16),0x85ebca6b)
 x=Math.imul(x^(x>>>13),0xc2b2ae35)
 return ((x^(x>>>16))>>>0)/4294967296
}

export function record(w,type,id,detail='',value=0){
 const entry={t:w.t,type,id,detail,value}
 ;(w.history??=[]).push(entry)
 w.events.push(type)
 if(w.events.length>10)w.events.shift()
 return entry
}

const risk={small:[.02,.07],medium:[.015,.05],large:[.01,.04],giant:[.01,.04]}
export function flightRisk(tier,successes=0){
 const [a,b]=risk[tier],factor=10/(10+Math.min(10,successes))
 const launch=a*factor,landing=b*factor
 return {launch,landing,loss:launch+(1-launch)*landing}
}
export function registerFlight(w,cost){
 const f=w.order
 const book=w.flights??={count:0,landed:{}}
 const n=++book.count
 f.trial={n,cost,...flightRisk(f.tier,book.landed[f.tier])}
}
// Loss on ascent precedes upper-stage injection. A failed approach falls
// outside the playable field before terminal descent. No ramp or local plume.
export function checkFlight(w){
 const f=w.order,{trial}=f
 if(!trial)return
 const {n,cost,launch,landing}=trial
 let type
 if(!trial.launched){
  trial.launched=true
  if(draw(w.seed,'launch',n)<launch)type='launchLost'
 }
 if(!type&&f.left<=7&&!trial.approach){
  trial.approach=true
  if(draw(w.seed,'landing',n)<finalRisk(w,f,landing))type='landingLost'
 }
 if(type){
  const incident=record(w,type,f.tier,n,cost)
  incident.cargo=f.items
  if(type==='launchLost'&&w.port?.outbound)w.port.outbound=w.port.outbound.filter(a=>a.slot!==f.slot)
  if(w.port?.slots)w.port.slots=w.port.slots.filter(a=>a.id!==f.slot)
  w.order=null
 }else if(!f.left){
  const log=w.flights.landed
  log[f.tier]=(log[f.tier]||0)+1
 }
}
