import {SUPPLY,SOIL} from './physics.mjs'
import {prices,specs,MANIFEST,ROVER,roverSlots} from './power.mjs'
import {supplyRing} from './deposition.mjs'
import {ground} from './terrain.mjs'

// A dedicated launch buys the entire stack. Prices for the contents
// remain the existing lot prices, prorated to whole units and whole kg.
export const USD_PER_CR=700000
export const flights=Object.fromEntries(Object.entries(SUPPLY).map(([key,f])=>{
 const usd=10e6+350*f.booster
 return [key,{...f,usd,cost:usd/USD_PER_CR}]
}))
export const freight={
 feed:{mass:1,volume:1/SOIL.rho,price:prices.feed/100},
 core:{mass:MANIFEST.core,volume:.1,price:prices.core/2},
 rover:{mass:ROVER.mass,volume:1.2,price:prices.rover},
 film:{mass:specs.film.mass-specs.film.print,volume:.08,price:prices.film},
 mirror:{mass:specs.mirror.mass-specs.mirror.print,volume:.1,price:prices.mirror}
}
export const oldLot=type=>({[type]:type==='feed'?100:type==='core'?2:1})

// All package volumes are integral multiples of the volume of 1 kg
// of feed. Sum in those units so an exact fit never overflows by an ulp.
const space=item=>item.volume*SOIL.rho
export function shippingQuote(w,tier,items){
 const f=Object.hasOwn(flights,tier)&&flights[tier]
 let mass=0,units=0,goods=0
 let valid=f&&items&&typeof items==='object'&&!Array.isArray(items)
 if(valid)for(const [key,n] of Object.entries(items)){
  if(!Object.hasOwn(freight,key)||!Number.isSafeInteger(n)||n<0){valid=false;break}
  const item=freight[key]
  mass+=n*item.mass;units+=n*space(item);goods+=n*item.price
 }
 const volume=units/SOIL.rho,total=goods+(f?.cost||0),remaining=w.credits-total
 const err=!valid?'invalid':w.tip?'down':w.order?'busy':!w.free?'lock':!mass?'empty':
  mass>f.cargo?'mass':volume>f.volume?'volume':(items.rover||0)>roverSlots(w)?'slots':remaining<0?'fund':''
 return {mass,volume,goods,total,remaining,err}
}

// Pack intact kits first and fill the remaining bin with feed. Collectors
// drive themselves out, so they never count against another vehicle's bin.
export function freightBatch(stock){
 const items={}
 let mass=0,units=0
 for(const key of ['core','film','mirror','feed']){
  const item=freight[key],n=Math.min(stock[key]||0,Math.floor((ROVER.cap-mass)/item.mass),
   Math.floor((.25*SOIL.rho-units)/space(item)))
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
  if(w.cells.some(c=>tooClose(l,c))||w.jobs.some(j=>j.dest&&tooClose(l,j.dest)))continue
  if(w.landers.some(a=>Math.hypot(x-a.x,y-a.y)<r+footprint(a.tier)+1.5))continue
  const z=ground(x,y,w)
  if([[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dy])=>Math.abs(ground(x+dx,y+dy,w)-z)>.2*r))continue
  const p=pickup(l)
  if(!w.landers.some(a=>Math.hypot(p.x-a.x,p.y-a.y)<footprint(a.tier)+1)&&reachable(p))return l
 }
 return null
}
