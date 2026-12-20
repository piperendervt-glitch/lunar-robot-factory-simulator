// Dispatch of the lander's optional electric/thermal store. All pressures
// refer to the dedicated gas bottles. No connection to propellant plumbing.
import {E_ICE,E_MELT} from './industry.mjs'
import {mixOre} from './geology.mjs'

export const RFC={kg:18,charge:4,output:2,purge:.005,hhv:16e6/3.6e6,coupling:.6,
 melt:E_MELT/3.6e6,electrolysis:(E_ICE-E_MELT)/3.6e6}
// Comparative sizing only. Hold the compressibility factor fixed and
// change gas temperature. The flown tank remains at the lander.
export function hydrogenTank(kelvin){
 const pressure=30*kelvin/300,volume=.095*kelvin/300
 return {pressure,volume,shell:1.5*pressure*.095*1600/240}
}
export const BATH={kg:120,feed:.25e6/3.6e6,auger:.5,heater:4,
 cp:900,latent:360000,room:300,liquid:1500,drain:1,loss:.005}
export const bathCapacity=kg=>kg*((BATH.liquid-BATH.room)*BATH.cp+BATH.latent)/3.6e6
export const defaultAssumptions={pv:.045,aging:1,roundTrip:.48,heatLoss:1}
export function winterState(){
 return {assumptions:{...defaultAssumptions},fuel:'off',sand:'off',recover:false,
  water:0,gas:0,leaked:0,iceUsed:0,electricIn:0,electricOut:0,recovered:0,rejected:0,
  bathKg:0,bathKwh:0,bathIn:0,bathOut:0,bathLoss:0,towers:[]}
}
export const winterMass=w=>w.winter?w.winter.water+w.winter.gas+w.winter.bathKg:0
const yieldPerKg=b=>RFC.electrolysis*b.assumptions.roundTrip
export const fuelKwh=w=>w.winter?w.winter.gas*yieldPerKg(w.winter):0
export function bathTemperature(w){
 const b=w.winter
 return b?.bathKg?Math.min(BATH.liquid,BATH.room+b.bathKwh*3.6e6/(b.bathKg*BATH.cp)):BATH.room
}
export function winterCommand(w,key,value){
 const b=w.winter
 if(w.tip)return 'down'
 if(key==='recover'){
  if(typeof value!=='boolean')return 'invalid'
 }else if(!['fuel','sand'].includes(key)||!['off','charge','discharge','cycle'].includes(value))return 'invalid'
 if(!b||(key==='sand'?!w.equipment.sandBath:!w.equipment.rfc||!w.equipment.gasTank))return 'missing'
 b[key]=value;w.span=null
 return ''
}

const charging=mode=>mode==='cycle'||mode==='charge'
const discharging=mode=>mode==='cycle'||mode==='discharge'
// Operator-selected surplus / deficit relays sit ahead of the battery on
// the DC bus. A measured stream can run out within a weather sample. Limit
// each valve by the inventory at its start, never the incoming stream.
export function winterRates(w,load,loads,heater,gen,cooling,seconds){
 const b=w.winter,e=w.equipment
 if(!b||!e.rfc&&!e.sandBath||w.tip)return
 const rfc=e.rfc&&load('rfc','rfc',0),bath=e.sandBath&&load('sandBath','sandBath',0)
 const fuel=rfc?.enabled&&e.gasTank?b.fuel:'off',sand=bath?.enabled?b.sand:'off'
 const hours=Math.max(seconds,1/30)/3600,ticksPerHour=108000
 const q={melt:0,charge:0,output:0,waste:0,recovery:0,feed:0,sandIn:0,sandOut:0,
  loss:Math.min(b.bathKwh/hours,b.bathKwh*BATH.loss*b.assumptions.heatLoss)}
 let delta=gen-loads.reduce((s,l)=>s+l.kw,0)
 if(discharging(sand)&&(delta<0||sand==='discharge')){
  q.sandOut=Math.min(heater.kw,BATH.drain,Math.max(0,b.bathKwh*ticksPerHour-q.loss),sand==='cycle'?-delta:Infinity)
  heater.kw-=q.sandOut
  delta+=q.sandOut
 }
 if(delta<0&&discharging(fuel)){
  // Heat returned to the heater loop displaces electrical demand. Solve
  // P + min(H, a P) = deficit, so cogeneration cannot charge itself.
  const ratio=RFC.hhv*(1-RFC.purge)/yieldPerKg(b)-1
  const a=b.recover?ratio*RFC.coupling:0
  q.output=Math.min(RFC.output,fuelKwh(w)*ticksPerHour,cooling/ratio,Math.max(-delta-heater.kw,-delta/(1+a)))
  q.waste=ratio*q.output
  q.recovery=Math.min(heater.kw,a*q.output)
  heater.kw-=q.recovery
 }else if(delta>0){
  if(charging(fuel)){
   const head=Math.max(0,e.gasTank*RFC.kg-b.water-b.gas)
   // The retort and the RFC never both withdraw from the same bin.
   const ice=w.feedIce&&e.extractor?0:w.ice
   const reject=1-RFC.hhv/RFC.electrolysis
   q.charge=Math.min(delta,RFC.charge,cooling/reject,b.water*RFC.electrolysis/hours)
   q.melt=Math.min(delta-q.charge,RFC.charge-q.charge,Math.min(head,ice)*RFC.melt/hours)
   q.waste=q.charge*reject
   rfc.kw=q.melt+q.charge
   delta=Math.max(0,delta-rfc.kw)
  }
  if(charging(sand)&&!q.sandOut){
   if(b.bathKg<BATH.kg-1e-9){
    const available=!w.feedIce&&e.extractor?0:w.tailings
    q.feed=Math.min(delta,BATH.auger,Math.min(BATH.kg-b.bathKg,available)*BATH.feed/hours)
   }else q.sandIn=Math.min(delta,BATH.heater,Math.max(0,(bathCapacity(b.bathKg)-b.bathKwh)/hours+q.loss))
   bath.kw=q.feed+q.sandIn
  }
 }
 return q
}

// Copy scalars, never the route geometry. The one-tick and long-step
// paths use identical origins even across JSON save / resume.
export function winterInterval(w,s,until){
 if(!s.rates.winter)return
 const {towers,assumptions,...state}=w.winter
 s.winter=state
 // As with the electrical battery, sustain full output through the last
 // complete tick, then use the remaining joules on a fractional tick.
 const q=s.rates.winter
 const reserve=(kwh,kw)=>until?.(Math.floor(kwh*108000/kw+1e-6)/30)
 if(q.output)reserve(fuelKwh(w),q.output)
 if(q.sandOut)reserve(state.bathKwh,q.sandOut+q.loss)
}
export function winterStep(w,s,dt){
 const q=s.rates.winter
 if(!q)return
 const h=dt/3600,b=w.winter,a=s.winter
 const melt=Math.min(s.ice,q.melt*h/RFC.melt),charge=Math.min(a.water,q.charge*h/RFC.electrolysis)
 const use=Math.min(a.gas,q.output*h/yieldPerKg(b))
 w.ice-=melt
 b.iceUsed=a.iceUsed+melt
 b.gas=a.gas-use+charge
 b.water=a.water-charge+melt+use*(1-RFC.purge)
 b.leaked=a.leaked+use*RFC.purge
 b.electricIn=a.electricIn+(q.melt+q.charge)*h
 b.electricOut=a.electricOut+q.output*h
 b.recovered=a.recovered+q.recovery*h
 b.rejected=a.rejected+(q.waste-q.recovery)*h
 // Withdraw the original assay before adding any new sieve rejects.
 const feed=Math.min(s.tailings,q.feed*h/BATH.feed)
 if(feed){
  const fresh=Math.max(0,w.tailings-s.tailings),left=s.tailings-feed
  w.tailings=left+fresh
  w.tailingsOre=fresh?mixOre(left,s.tailingsOre,fresh,w.rawOre):s.tailingsOre
  w.tailingsFe=fresh?mixOre(left,s.tailingsFe,fresh,w.rawFe):s.tailingsFe
 }
 b.bathKg=a.bathKg+feed
 b.bathKwh=Math.max(0,a.bathKwh+(q.sandIn-q.sandOut-q.loss)*h)
 b.bathIn=a.bathIn+q.sandIn*h
 b.bathOut=a.bathOut+q.sandOut*h
 b.bathLoss=a.bathLoss+q.loss*h
}
