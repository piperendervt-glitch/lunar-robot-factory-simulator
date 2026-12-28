import {SUPPLY} from './physics.mjs'
import {slotGap,approachRisk} from './port-physics.mjs'
import {orbitalSale} from './orbit-market.mjs'
import {record} from './incidents.mjs'
import {padLit,towered} from './depot.mjs'

const same=(a,b)=>a.x===b.x&&a.y===b.y
export function guideAt(w,site){
 return [w.port,...w.aprons||[]].find(a=>a?.guide&&same(a,site))
}
export function overlapAt(w,site,arrival){
 return (w.port.slots||[]).some(s=>s.id!==site.slot&&Math.abs(s.at-arrival)<slotGap(s,site))
}
export function registerSlot(w,ship,kind='cargo'){
 const p=w.port
 const at=kind==='departure'?w.t:Math.round(30*(w.t+ship.left))/30
 const id=p.serial=(p.serial||0)+1
 const {x,y,tier}=ship
 const entry={id,x,y,tier,kind,at}
 for(const other of p.slots||[])if(Math.abs(other.at-at)<slotGap(other,entry)){
  other.overlap=entry.overlap=true
 }
 p.slots=(p.slots||[]).filter(s=>s.at>=w.t-86400).slice(-23).concat(entry)
 if(kind==='departure')return
 ship.slot=id
 if(kind==='cargo'){
  p.lastFlight={x,y,tier,items:{...ship.items}}
  if(ship.departure!=null)registerSlot(w,ship,'departure')
  if(ship.exportCargo){
   const {key,kg,dest}=ship.exportCargo
   ;(p.outbound??=[]).push({key,kg,dest,arrival:w.t+(dest==='leo'?SUPPLY.small.flight:3600),slot:id})
   delete ship.exportCargo
  }
 }
}
export function finalRisk(w,ship,base){
 const a=guideAt(w,ship)
 const lit=!!a?.lit&&!a.damage||padLit(w,ship)
 const overlap=w.port?.slots?.find(s=>s.id===ship.slot)?.overlap
 return approachRisk(base,lit,!!overlap&&!towered(w,ship))
}
export function settleFlights(w){
 const p=w.port
 while(p.outbound?.some(l=>l.arrival<=w.t)){
  const i=p.outbound.findIndex(l=>l.arrival<=w.t)
  const [f]=p.outbound.splice(i,1)
  const sale=orbitalSale(w,f.dest,f.key,f.kg)
  p.lastExport={...f,...sale}
  record(w,'departed',f.key,f.dest,sale.net)
 }
}
