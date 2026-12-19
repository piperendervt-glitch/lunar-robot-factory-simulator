import {SUPPLY,SOIL} from './physics.mjs'
import {prices,specs,MANIFEST,ROVER,roverSlots} from './power.mjs'
import {supplyRing} from './deposition.mjs'
import {ground} from './terrain.mjs'
import {stagePlan} from './impact.mjs'
import {portReserved,reusePlan,reuseShip} from './services.mjs'

// A dedicated launch buys the entire stack. Prices for the contents
// remain the existing lot prices, prorated to whole units and whole kg.
import {USD_PER_CR} from './industry.mjs'
export {USD_PER_CR}
export function pricedFlights(vehicles){
 return Object.fromEntries(Object.entries(vehicles).map(([key,f])=>{
  const usd=10e6+350*f.booster
  return [key,{...f,usd,cost:usd/USD_PER_CR}]
 }))
}
export const flights=pricedFlights(SUPPLY)
// Deck hardware is ordered in whole sets. Identical crates, in powers of
// two, keep the remaining fraction exact across trips and JSON reloads.
export const fittings={
 reactor:{mass:MANIFEST.reactor,volume:2,price:200,max:1,crates:8},
 solar:{mass:specs.solar.mass,volume:.2,price:45,max:2},
 battery:{mass:MANIFEST.battery,volume:.16,price:40,max:4},
 sieve:{mass:MANIFEST.hopper,volume:.4,price:50,max:1,crates:2},
 furnace:{mass:MANIFEST.furnace,volume:1,price:120,max:1,crates:4},
 rails:{mass:MANIFEST.rails,volume:.4,price:45,max:1,crates:2},
 starter:{mass:MANIFEST.starter,volume:.2,price:12,max:1},
 builder:{mass:MANIFEST.builders/2,volume:.2,price:55,max:2},
 parts:{mass:MANIFEST.parts,volume:.4,price:80,max:1,crates:2},
 science:{mass:20,volume:.06,price:30,max:1},
 cable:{mass:25,volume:.1,price:15,max:1},
 methane:{mass:70,volume:.2,price:7,max:1},
 extractor:{mass:180,volume:.48,price:95,max:1,crates:2},
 tank:{mass:90,volume:.4,price:45,max:1,crates:2},
 rack:{mass:80,volume:.2,price:65,max:1},
 parcel:{mass:10,volume:.02,price:2,max:1}
}
export const freight={
 feed:{mass:1,volume:1/SOIL.rho,price:prices.feed/100},
 core:{mass:MANIFEST.core,volume:.1,price:prices.core/2},
 rover:{mass:ROVER.mass,volume:1.2,price:prices.rover},
 film:{mass:specs.film.mass-specs.film.print,volume:.08,price:prices.film},
 mirror:{mass:specs.mirror.mass-specs.mirror.print,volume:.1,price:prices.mirror},
 ...fittings,
 spares:{mass:120,volume:.2,price:42}
}
export const oldLot=type=>({[type]:type==='feed'?100:type==='core'?2:1})

// All package volumes are integral multiples of the volume of 1 kg
// of feed. Sum in those units so an exact fit never overflows by an ulp.
const space=item=>item.volume*SOIL.rho
export function packing(items){
 let mass=0,units=0,goods=0
 let valid=!!items&&typeof items==='object'&&!Array.isArray(items)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(items))
 if(valid)for(const [key,n] of Object.entries(items)){
  if(!Object.hasOwn(freight,key)||!Number.isSafeInteger(n)||n<0){valid=false;continue}
  const item=freight[key]
  mass+=n*item.mass;units+=n*space(item);goods+=n*item.price
 }
 return {mass,volume:units/SOIL.rho,goods,valid}
}
// Count orders still being hauled as well as installed equipment.
export function fittingSlots(w,key){
 const pending=ship=>ship.items[key]||0
 const connected=key==='methane'&&w.port?.own?.methane!=null&&!w.port.own.ready
 return fittings[key].max-w.equipment[key]-(w.unpacked[key]||0)-Number(connected)-
  w.landers.reduce((n,l)=>n+pending(l),0)-w.rovers.reduce((n,r)=>n+(r.freight?.[key]||0),0)
}
export function shippingQuote(w,tier,items,point=null){
 const f=Object.hasOwn(flights,tier)&&flights[tier]
 const stage=f?stagePlan(tier,point):null
 const {mass,volume,goods,valid}=packing(items)
 const ship=tier==='small'&&w.port?.reuse&&w.port.own?.ready&&reuseShip(w)
 const discount=ship?reusePlan(mass,USD_PER_CR).discount:0
 const total=goods+(f?.cost||0)-discount,remaining=w.credits-total
 const err=!valid||!f?'invalid':w.tip?'down':w.order?'busy':!w.free?'lock':!mass?'empty':
  mass>f.cargo?'mass':volume>f.volume?'volume':(items.rover||0)>roverSlots(w)?'slots':
  Object.keys(fittings).some(k=>items[k]&&items[k]>fittingSlots(w,k))?'mounts':stage?.err|| (remaining<0?'fund':'')
 return {mass,volume,goods,discount,total,remaining,err,stage}
}

// Pack intact kits first and fill the remaining bin with feed. Collectors
// drive themselves out, so they never count against another vehicle's bin.
export function freightBatch(stock){
 const items={}
 let mass=0,units=0
 for(const key of ['core','film','mirror',...Object.keys(fittings),'spares','feed']){
  if(!stock[key])continue
  const item=freight[key],parts=item.crates||1
  const n=Math.min(stock[key],Math.floor((ROVER.cap-mass)*parts/item.mass)/parts,
   Math.floor((.25*SOIL.rho-units)*parts/space(item))/parts)
  if(n){items[key]=n;mass+=item.mass*n;units+=space(item)*n}
 }
 return {items,mass,volume:units/SOIL.rho}
}

// Clear the 2.75-scale ramp with the rear wheels before turning.
export const pickup=l=>({x:l.x,y:l.y+3.45*flights[l.tier].scale})
export const footprint=tier=>1.6*flights[tier].scale
// Limit the peak plume weight to 1% at the nearest edge of the base.
// The fainter outer plume can still reach it. Deposition resolves each
// receiver against its height and the ballistic envelope at touchdown.
const clearance=tier=>supplyRing(flights[tier].scale)+Math.sqrt(1/.01-1)
export const tooClose=(l,c)=>Math.hypot(Math.max(0,Math.abs(l.x-c.x)-.5),
 Math.max(0,Math.abs(l.y-c.y)-.5))<clearance(l.tier)

// Survey outwards along the south edge. Require a clear footprint, a
// reachable north ramp and a pad-to-centre grade within the wheel limit.
export const FIELD_SOUTH=-26
export function landingSite(w,tier,reachable){
 const r=footprint(tier)
 const lanes=Array.from({length:22},(_,i)=>i-10).sort((a,b)=>Math.abs(a+2)-Math.abs(b+2))
 for(let y=-13.5;y>=FIELD_SOUTH;y-=.5)for(const x of lanes){
  if(-2.9-y<clearance(tier))continue
  const l={tier,x,y}
  if(portReserved(w)&&Math.hypot(x-w.port.x,y-w.port.y)<r+3.1)continue
  if(w.cells.some(c=>tooClose(l,c))||w.jobs.some(j=>j.dest&&tooClose(l,j.dest)))continue
  if(w.landers.some(a=>Math.hypot(x-a.x,y-a.y)<r+footprint(a.tier)+1.5))continue
  const z=ground(x,y,w)
  if([[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dy])=>Math.abs(ground(x+dx,y+dy,w)-z)>.2*r))continue
  const p=pickup(l)
  if(!w.landers.some(a=>Math.hypot(p.x-a.x,p.y-a.y)<footprint(a.tier)+1)&&reachable(p))return l
 }
 return null
}
