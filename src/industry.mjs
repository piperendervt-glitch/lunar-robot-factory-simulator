// Material flows use kilograms. Assembly, melt and rack loads share the door
// radiators. The constants and limitations are itemised in MODEL.md.
import {mixOre,REFERENCE_ORE} from './geology.mjs'
import {earthVisible} from './solar.mjs'
import {SERVICE} from './services.mjs'
import {channelMbps,DIRECT_MBPS} from './radio.mjs'
import {videoAllocation} from './remote-clock.mjs'
import {serving,transmitting,packetRate} from './offload.mjs'

import {E_ICE,E_MELT,cryoMass} from './cryo-physics.mjs'
export {E_ICE,E_MELT,cryoMass}
export const E_EXTRACT=6e6,TANK_O2=250,TANK_H2=5
export const EXTRACT_KW=4,RACK_KW=4
export const oxygenCapacity=w=>w.equipment.tank?TANK_O2+(w.metal?.installed.shell?50:0):0
const RADIO_KW=.1,LOCAL_KW=1,DATA_PER_KW=2.5
export const oxygenYield=(ore=REFERENCE_ORE)=>.10+.001*ore
export const sellablePower=(kw,mbps)=>Math.min(kw,mbps/DATA_PER_KW)
export const computeRevenue=(kwh,e)=>kwh*e.compute

export function industryState(){
 return {rawOre:REFERENCE_ORE,rawFe:14,tailings:0,tailingsFe:14,tailingsOre:REFERENCE_ORE,slag:0,
  ice:0,water:0,melting:false,feedIce:false,oxygen:0,hydrogen:0,oxygenMade:0,boiled:0,hydrogenBoiled:0,
  computeKwh:0,computeCredits:0}
}
// A closed, batch-fed retort separates ice from the sealed bin. Finish
// each melted batch before heating another. Both stages use the existing
// processor, electrical circuit and hatch radiators.
export function extraction(w){
 const ice=w.feedIce,melt=ice&&(!w.water||w.melting),stock=ice?melt?w.ice:w.water:w.tailings
 const oxygen=ice?8/9:oxygenYield(w.tailingsOre),hydrogen=ice?1/9:0
 const headroom=w.equipment.tank?Math.max(0,Math.min((oxygenCapacity(w)-w.oxygen)/oxygen,
  ice?(TANK_H2-w.hydrogen)/hydrogen:Infinity)):0
 // The inlet valve can fill the remaining room no faster than one
 // weather sample. This avoids on/off chatter as a full tank boils.
 const energy=ice?melt?E_MELT:E_ICE-E_MELT:E_EXTRACT
 const kg=Math.min(stock,Math.max(0,headroom-(melt?w.water||0:0)))
 const kw=kg?Math.min(EXTRACT_KW,headroom*energy/60000):0
 return {kg,oxygen,hydrogen,ice,melt,energy,kw}
}

// Each circuit is exposed to the ordinary priority and shift controls.
export function industryLoads(w,sun,load,base){
 const e=w.equipment,g=w.port?.guest,guest=g?.connected&&!w.port.damage&&w.t<g.arrived+SERVICE.duration
 const input=e.extractor?extraction(w):null
 const extractor=input&&load('extractor','extractor',base.enabled?input.kw:0)
 const orders=serving(w)
 const channel=w.terrain?.estimated&&w.radio?w.radio.mbps:w.radio||orders?channelMbps(w):DIRECT_MBPS
 const online=(guest||e.rack&&sun.vis>0)&&base.enabled&&(w.radio?channel>0:earthVisible(w,sun))
 const radio=(e.rack||guest||orders)&&load('radio','radio',online||orders&&channel&&base.enabled?RADIO_KW:0)
 const cloud=online&&radio.enabled&&sun.vis>0
 const local=w.aiAuto||w.pilot?.kind==='rover'&&w.pilot.reflex.tilt>0||!!w.lines?.some(l=>l.mode==='optimize')
 const rack=e.rack&&load('rack','rack',cloud?RACK_KW:local&&base.enabled?LOCAL_KW:0)
 return {extractor,rack,radio,guest,input,channel,local,orders}
}
export function industryRates(w,base,circuits,cool){
 const {extractor,rack,radio,guest,input,channel,local,orders}=circuits
 const full=l=>l?.fraction===1&&l.kw>0&&base.fraction===1
 const link=full(radio)?channel:0
 const guestMbps=guest?Math.min(2,link):0
 const processing=full(rack)&&cool===1?rack.kw:0
 // Remote operators need Earth. An already commissioned local planner
 // needs only a working rack and the surface route to its vehicle.
 const ai=w.radio?.local[0]===false?0:processing
 const video=videoAllocation(w,channel,guestMbps)
 const free=packetRate(link,guestMbps,video)
 const packetMbps=orders&&transmitting(w)?free:0
 const compute=processing?sellablePower(processing-(local?LOCAL_KW:0),free-packetMbps):0
 return {...(w.radio?{channel}:{}),link,guestMbps,ai,compute,income:computeRevenue(compute,w.economy)/3600,
  ...(orders?{earthMbps:link,carrier:channel,packetMbps,freeMbps:free}:{}),
  extractor:extractor?extractor.kw*Math.min(extractor.fraction,base.fraction):0,input}
}

export function tankInterval(w,s){
 s.oxygen=w.oxygen;s.boiled=w.boiled
 s.hydrogen=w.hydrogen;s.hydrogenBoiled=w.hydrogenBoiled
}
export function storeGas(w,s,dt,oxygen=0,hydrogen=0){
 if(!s.oxygen&&!s.hydrogen&&!oxygen&&!hydrogen)return
 w.oxygen=cryoMass(s.oxygen,oxygen,dt,.002)
 w.hydrogen=cryoMass(s.hydrogen,hydrogen,dt,.01)
 w.boiled=s.boiled+(s.oxygen+oxygen-w.oxygen)
 w.hydrogenBoiled=s.hydrogenBoiled+(s.hydrogen+hydrogen-w.hydrogen)
}
export function industryInterval(w,s,until){
 const {extractor,input}=s.rates
 if(extractor){
  const kgPerSec=extractor*1000/input.energy
  until(input.kg/kgPerSec)
  if(!input.melt&&w.oxygenMade<1)until((1-w.oxygenMade)/(input.oxygen*kgPerSec))
 }
 if(w.equipment.extractor&&s.rates.sieve&&!w.tailings&&!w.feedIce)until(1/30)
 s.tailings=w.tailings;s.tailingsOre=w.tailingsOre;s.slag=w.slag;s.ice=w.ice;s.water=w.water
 s.tailingsFe=w.tailingsFe
 s.oxygenMade=w.oxygenMade;s.computeKwh=w.computeKwh;s.computeCredits=w.computeCredits
}
export function industryStep(w,s,dt,rejects,anodeGas=0){
 const {input,extractor,compute,income}=s.rates
 const delivered=extractor?extractor*1000*dt/input.energy:0
 const kg=delivered&&delivered>=input.kg-1e-12?input.kg:delivered
 const dry=input?.ice?0:kg,melt=input?.melt?kg:0
 const oxygen=kg?(kg-melt)*input.oxygen:0,hydrogen=kg?(kg-melt)*input.hydrogen:0
 // Withdraw only the material present at the start of this interval.
 // New sieve rejects enter the hopper after the withdrawal.
 const left=s.tailings-dry
 w.tailings=left+rejects
 w.tailingsOre=rejects?mixOre(left,s.tailingsOre,rejects,w.rawOre):s.tailingsOre
 w.tailingsFe=rejects?mixOre(left,s.tailingsFe,rejects,w.rawFe):s.tailingsFe
 w.slag=s.slag+(dry?dry-oxygen:0)
 if(melt)w.melting=kg<input.kg
 w.ice=s.ice-melt;w.water=s.water+melt-(kg-dry-melt)
 w.oxygenMade=s.oxygenMade+oxygen+anodeGas
 // The retort has a metering valve. The anode vents any excess past the inlet.
 const captured=anodeGas?Math.min(anodeGas,Math.max(0,oxygenCapacity(w)-s.oxygen-oxygen)):0
 if(anodeGas)w.metal.vented=(s.metal||s.dock).vented+(anodeGas-captured)
 storeGas(w,s,dt,oxygen+captured,hydrogen)
 w.computeKwh=s.computeKwh+compute*dt/3600
 w.computeCredits=s.computeCredits+income*dt
 w.credits=s.credits+income*dt
 return extractor>0&&(input.ice?w.ice+w.water:w.tailings)<1e-9
}
