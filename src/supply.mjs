import {parkFootprint} from './park-space.mjs'
import {SUPPLY,SOIL} from './physics.mjs'
import {sidings} from './builder-berths.mjs'
import {vitaminFields,vitamins} from './vitamins.mjs'
import {townFields} from './town-cargo.mjs'
import {townOccupied,podBlocked} from './town-space.mjs'
import {TIE} from './masonry.mjs'
import {specs,MANIFEST,ROVER} from './power.mjs'
import {roverSpec,roverModel} from './rover.mjs'
import {supplyRing} from './deposition.mjs'
import {ground} from './terrain.mjs'
import {stagePlan} from './impact.mjs'
import {portReserved,reusePlan,reuseShip} from './services.mjs'
import {launchCost} from './economy.mjs'
import {hydroPlan,hydroKit} from './port-physics.mjs'
import {FIELD_SOUTH,inLandingField,freightField} from './apron.mjs'
import {standing} from './yards.mjs'
import {returning,giantPlan} from './depot.mjs'
export {FIELD_SOUTH,inLandingField,freightField}

export const flights=SUPPLY
// Deck hardware is ordered in whole sets. Identical crates, in powers of
// two, keep the remaining fraction exact across trips and JSON reloads.
export const fittings={
 reactor:{mass:MANIFEST.reactor,volume:2,max:1,crates:8},
 solar:{mass:specs.solar.mass,volume:.2,max:2},
 battery:{mass:MANIFEST.battery,volume:.16,max:4},
 sieve:{mass:MANIFEST.hopper,volume:.4,max:1,crates:2},
 furnace:{mass:MANIFEST.furnace,volume:1,max:1,crates:4},
 rails:{mass:MANIFEST.rails,volume:.4,max:1,crates:2},
 starter:{mass:MANIFEST.starter,volume:.2,max:1},
 builder:{mass:MANIFEST.builders/2,volume:.2,max:2},
 parts:{mass:MANIFEST.parts,volume:.4,max:1,crates:2},
 science:{mass:20,volume:.06,max:1},
 cable:{mass:25,volume:.1,max:1},
 methane:{mass:70,volume:.2,max:1},
 extractor:{mass:180,volume:.48,max:1,crates:2},
 tank:{mass:90,volume:.4,max:1,crates:2},
 rfc:{mass:80,volume:.2,max:1},
 gasTank:{mass:65,volume:.2,max:10},
 sandBath:{mass:75,volume:.24,max:1},
 rack:{mass:80,volume:.2,max:1},
 parcel:{mass:10,volume:.02,max:1},
 mast:{mass:12,volume:.04,max:1},
 mre:{mass:260,volume:.8,max:1,crates:4},
 extruder:{mass:140,volume:.4,max:1,crates:2},
 ebm:{mass:180,volume:.6,max:1,crates:4},
 lathe:{mass:90,volume:.24,max:1},
 anode:{mass:8,volume:.02,max:1},
 glassworks:{mass:150,volume:.44,max:1,crates:2},
 coater:{mass:100,volume:.32,max:1,crates:2},
 nozzle:{mass:1,volume:.004,max:4},
 crucible:{mass:2,volume:.008,max:4},
 dopant:{mass:1,volume:.004,max:4},
 controller:{mass:2,volume:.008,max:24},
 harness:{mass:1,volume:.004,max:24},
 ...vitaminFields((mass,volume)=>({mass,volume,max:24})),
 pack:{mass:vitamins.pack[0],volume:vitamins.pack[1],max:128},
 ...townFields((mass,volume,price,en,ja,crates)=>({mass,volume,max:64,...(crates?{crates}:{})}))
}
export const freight={
 feed:{mass:1,volume:1/SOIL.rho},
 core:{mass:MANIFEST.core,volume:.1},
 rover:{mass:ROVER.mass,volume:1.2},
 film:{mass:specs.film.mass-specs.film.print,volume:.08},
 mirror:{mass:specs.mirror.mass-specs.mirror.print,volume:.1},
 ...fittings,
 spares:{mass:120,volume:.2},
 tie:{mass:TIE.mass,volume:.02}
}
export const oldLot=type=>({[type]:type==='feed'?100:type==='core'?2:1})

// One bill of materials per rover. Custom vehicles are priced at the
// same cost per kg as the standard vehicle on this flight's price list.
export function roverCargo(spec,e){
 // A manifest may contain an editable draft. Snapshot the hardware
 // before consulting the model cache used by deployed vehicles.
 const {mass,volume}=roverModel(roverSpec(spec))
 return {mass,volume,price:e.prices.rover*(mass/ROVER.mass)}
}

// All package volumes are integral multiples of the volume of 1 kg
// of feed. Sum in those units so an exact fit never overflows by an ulp.
const space=item=>item.volume*SOIL.rho
export function packing(items,e,roverSpec){
 let mass=0,units=0,goods=0
 let valid=!!items&&typeof items==='object'&&!Array.isArray(items)&&
  [Object.prototype,null].includes(Object.getPrototypeOf(items))
 // A single design still means n identical vehicles (including old saves).
 // An explicit list must cover the manifest exactly. Never quote one list
 // and then silently fill a different number of slots at launch.
 const individual=Array.isArray(roverSpec)
 if(valid&&individual&&roverSpec.length!==(items.rover??0))valid=false
 if(valid)for(const [key,n] of Object.entries(items)){
  if(!Object.hasOwn(freight,key)||!Number.isSafeInteger(n)||n<0){valid=false;continue}
  if(key==='rover'&&individual){
   let kg=0
   for(const spec of roverSpec){
    if(!spec||typeof spec!=='object'||Array.isArray(spec)){valid=false;break}
    const item=roverCargo(spec,e)
    kg+=Math.round(item.mass*10)
    units+=space(item)
    goods+=item.price
   }
   mass+=kg/10
   continue
  }
  const item=key==='rover'?roverCargo(roverSpec,e):freight[key]
  mass+=n*item.mass;units+=n*space(item);goods+=n*(item.price??e.prices[key])
 }
 return {mass,volume:units/SOIL.rho,goods,valid}
}
// From the extra flight to the unloading arm, a crate occupies one place
// at a time. The regular flight is checked separately at booking.
export function incomingFittings(w,key){
 const pending=ship=>ship.items[key]||0
 return (w.unpacked[key]||0)+w.landers.reduce((n,l)=>n+pending(l),0)+
  w.rovers.reduce((n,r)=>n+(r.freight?.[key]||0),0)+(w.port?.extra?.items[key]||0)+
  (w.lines||[]).reduce((sum,l)=>sum+(l.carts||[]).reduce((a,c)=>a+(c.freight?.[key]||0),0),0)
}
// Count orders still being hauled as well as installed equipment.
export function fittingSlots(w,key){
 const connected=key==='methane'&&w.port?.own?.methane!=null&&!w.port.own.ready
 const slots=key==='builder'?Math.max(0,2-w.equipment.builder)+sidings(w).length:fittings[key].max-w.equipment[key]
 const reserved=key==='builder'?[w,...w.factories||[]].filter(a=>a.metal?.job?.id==='lBuilder'||a.metal?.ready?.id==='lBuilder').length:0
 return slots-incomingFittings(w,key)-Number(connected)-reserved
}
export function shippingQuote(w,tier,items,point=null,roverSpec){
 const f=Object.hasOwn(flights,tier)&&flights[tier]
 const stage=f?stagePlan(tier,point):null
 const {mass,volume,goods,valid}=packing(items,w.economy,roverSpec)
 const back=tier==='giant'&&w.landers.length&&returning(w)
 const ship=tier==='small'&&w.port?.reuse&&w.port.own?.ready&&reuseShip(w)
 const hydro=ship&&w.port.own.hydro
 const discount=back?giantPlan(mass,w.economy).discount:ship?(hydro?hydroPlan:reusePlan)(mass,w.economy).discount:0
 const total=goods+(f?launchCost(f,w.economy):0)-discount,remaining=w.credits-total
 const err=!valid||!f?'invalid':w.tip?'down':w.order?'busy':!w.free?'lock':!mass?'empty':
  mass+(hydro?hydroKit:0)>f.cargo?'mass':volume>f.volume?'volume':
  items.mre&&[...w.cells,...w.jobs.map(j=>j.dest)].some(c=>c&&c.x>=-11&&c.x<=-10&&c.y===-1&&c.z-c.h<3.1)?'mounts':
  Object.keys(fittings).some(k=>items[k]&&items[k]>fittingSlots(w,k))?'mounts':stage?.err|| (remaining<0?'fund':'')
 // The + button adds one standard rover. A custom design is always
 // weighed and packed individually by packing(), regardless of fleet size.
 const roverRoom=f&&valid?Math.max(0,Math.floor(Math.min(
  (f.cargo-(hydro?hydroKit:0)-mass)/freight.rover.mass,
  (f.volume*SOIL.rho-Math.round(volume*SOIL.rho))/space(freight.rover)))):0
 return {mass,volume,goods,discount,total,remaining,err,stage,roverRoom}
}

// Pack intact kits first and fill the remaining bin with feed. Collectors
// drive themselves out, so they never count against another vehicle's bin.
export function freightBatch(stock,limit=ROVER.cap){
 const items={}
 let mass=0,units=0
 for(const key of ['core','film','mirror',...Object.keys(fittings),'spares','tie','feed']){
  if(!stock[key])continue
  const item=freight[key],parts=item.crates||1
  const n=Math.min(stock[key],Math.floor((limit-mass)*parts/item.mass)/parts,
   Math.floor((.25*SOIL.rho-units)*parts/space(item))/parts)
  if(n){items[key]=n;mass+=item.mass*n;units+=space(item)*n}
 }
 return {items,mass,volume:units/SOIL.rho}
}

// Clear the 2.75-scale ramp with the rear wheels before turning.
// The giant lander lowers its two boxes to the ground beside it instead.
export const cargoSpot=l=>({x:l.x,y:l.y+(l.tier==='giant'?10.4:0)})
export const pickup=l=>({x:l.x,y:l.y+(l.tier==='giant'?14.2:3.45*flights[l.tier].scale)})
export const footprint=tier=>1.6*flights[tier].scale
// Only solid bodies exclude a site. The original 1% slow-dust contour
// helps suggest a nearby Intro site but never limits a player's choice.
const suggested=tier=>supplyRing(flights[tier].scale)+Math.sqrt(1/.01-1)
export const tooClose=(l,c)=>Math.hypot(Math.max(0,Math.abs(l.x-c.x)-.5),
 Math.max(0,Math.abs(l.y-c.y)-.5))<footprint(l.tier)

// The nearest finished round pad that suits a ship of this class.
export const bigPads=w=>(w.terrain?.slabs||[]).filter(e=>e.stage==='done'&&e.shape==='circle'&&e.width>=20&&!e.hurt)
function* candidates(w,tier){
 if(!w.landing&&tier==='giant')for(const e of bigPads(w))yield {x:e.x,y:e.y}
 if(w.landing){
  if(inLandingField(w.landing))yield w.landing
  return
 }
 if(w.realism?.remote){
  for(let row=0;row<4;row++)for(const i of [0,1,-1,2,-2])
   yield {x:freightField.x+10*i,y:freightField.y-10*row}
  return
 }
 const lanes=Array.from({length:22},(_,i)=>i-10).sort((a,b)=>Math.abs(a+2)-Math.abs(b+2))
 for(let y=-13.5;y>=-26;y-=.5)for(const x of lanes){
  if(-2.9-y<suggested(tier))continue
  if(standing(w).some(c=>Math.hypot(Math.max(0,Math.abs(x-c.x)-.5),Math.max(0,Math.abs(y-c.y)-.5))<suggested(tier)))continue
  yield {x,y}
 }
}
// A specified coordinate is exact. Never move it to a more distant,
// better screened or easier to reach site on behalf of the operator.
export function landingSite(w,tier,reachable){
 const r=footprint(tier)
 for(const {x,y} of candidates(w,tier)){
  const l={tier,x,y}
  if(townOccupied(w,l,r))continue
  if(portReserved(w)&&Math.hypot(x-w.port.x,y-w.port.y)<r+3.1)continue
  if(w.fission&&Math.hypot(x-w.fission.x,y-w.fission.y)<r+2.5)continue
  if(parkFootprint(w,x,y,r+1.5)||w.winter?.towers.some(t=>Math.hypot(x-t.x,y-t.y)<r+2.5))continue
  if(standing(w).some(c=>tooClose(l,c))||w.jobs.some(j=>j.dest&&tooClose(l,j.dest)))continue
  if(podBlocked(w,x,y,r+1.5)||w.landers.some(a=>Math.hypot(x-a.x,y-a.y)<r+footprint(a.tier)+1.5))continue
  const extra=w.port?.extra
  if(extra&&Math.hypot(x-extra.x,y-extra.y)<r+footprint(extra.tier)+1.5)continue
  const z=ground(x,y,w)
  if([[r,0],[-r,0],[0,r],[0,-r]].some(([dx,dy])=>Math.abs(ground(x+dx,y+dy,w)-z)>.2*r))continue
  const p=pickup(l)
  if(podBlocked(w,x,(y+p.y)/2,1,0,(p.y-y)/2))continue
  if(p.y> -2.04||Math.hypot(Math.max(0,Math.abs(p.x+1)-.62),Math.max(0,-p.y-2.9))<.65)continue
  if(!w.landers.some(a=>Math.hypot(p.x-a.x,p.y-a.y)<footprint(a.tier)+1)&&reachable(p))return l
 }
 return null
}
