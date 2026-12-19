// Material flows use kilograms. Assembly, melt and rack loads share the door
// radiators. The constants and limitations are itemised in MODEL.md.
import {mixOre,REFERENCE_ORE} from './geology.mjs'
import {earthVisible} from './solar.mjs'
import {SERVICE} from './services.mjs'

export const USD_PER_CR=700000
export const E_EXTRACT=6e6,E_ICE=25e6,TANK_O2=250,TANK_H2=5
export const EXTRACT_KW=4,RACK_KW=4,USD_PER_KWH=2
const RADIO_KW=.1,LOCAL_KW=1,LINK_MBPS=10,DATA_PER_KW=2.5
export const oxygenYield=(ore=REFERENCE_ORE)=>.10+.001*ore
export const sellablePower=(kw,mbps)=>Math.min(kw,mbps/DATA_PER_KW)
export const computeRevenue=kwh=>kwh*USD_PER_KWH/USD_PER_CR

export function industryState(){
 return {rawOre:REFERENCE_ORE,tailings:0,tailingsOre:REFERENCE_ORE,slag:0,
  ice:0,feedIce:false,oxygen:0,hydrogen:0,oxygenMade:0,boiled:0,hydrogenBoiled:0,
  computeKwh:0,computeCredits:0}
}
// Supplying ice in a later mission requires both an actual stock at the
// inlet and a feed selection. No site or spectral estimate creates ice.
export function extraction(w){
 const ice=w.feedIce,stock=ice?w.ice:w.tailings
 const oxygen=ice?8/9:oxygenYield(w.tailingsOre),hydrogen=ice?1/9:0
 const headroom=w.equipment.tank?Math.max(0,Math.min((TANK_O2-w.oxygen)/oxygen,
  ice?(TANK_H2-w.hydrogen)/hydrogen:Infinity)):0
 // The inlet valve can fill the remaining room no faster than one
 // weather sample. This avoids on/off chatter as a full tank boils.
 const energy=ice?E_ICE:E_EXTRACT,kg=Math.min(stock,headroom)
 const kw=kg?Math.min(EXTRACT_KW,headroom*energy/60000):0
 return {kg,oxygen,hydrogen,ice,energy,kw}
}

// Each circuit is exposed to the ordinary priority and shift controls.
export function industryLoads(w,sun,load,base){
 const e=w.equipment,g=w.port?.guest,guest=g?.connected&&!w.port.damage&&w.t<g.arrived+SERVICE.duration
 const input=e.extractor?extraction(w):null
 const extractor=input&&load('extractor','extractor',base.enabled?input.kw:0)
 const online=(guest||e.rack&&sun.vis>0)&&base.enabled&&earthVisible(w,sun)
 const radio=(e.rack||guest)&&load('radio','radio',online?RADIO_KW:0)
 const cloud=online&&radio.enabled&&sun.vis>0
 const rack=e.rack&&load('rack','rack',cloud?RACK_KW:w.aiAuto&&base.enabled?LOCAL_KW:0)
 return {extractor,rack,radio,guest,input}
}
export function industryRates(w,base,circuits,cool){
 const {extractor,rack,radio,guest,input}=circuits
 const full=l=>l?.fraction===1&&l.kw>0&&base.fraction===1
 const link=full(radio)?LINK_MBPS:0
 const guestMbps=guest?Math.min(2,link):0
 const ai=full(rack)&&cool===1?rack.kw:0
 const compute=ai?sellablePower(ai-(w.aiAuto?LOCAL_KW:0),link-guestMbps):0
 return {link,guestMbps,ai,compute,income:computeRevenue(compute)/3600,
  extractor:extractor?extractor.kw*Math.min(extractor.fraction,base.fraction):0,input}
}

// Solve dM/dt = rate − kM for a uniform incoming stream over the sample.
// expm1 avoids subtracting nearly equal masses at 30 Hz.
export function cryoMass(initial,incoming,dt,dailyLoss){
 const x=dt*Math.log1p(-dailyLoss)/86400
 return x?initial*Math.exp(x)+incoming*Math.expm1(x)/x:initial+incoming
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
  if(w.oxygenMade<1)until((1-w.oxygenMade)/(input.oxygen*kgPerSec))
 }
 if(w.equipment.extractor&&s.rates.sieve&&!w.tailings&&!w.feedIce)until(1/30)
 s.tailings=w.tailings;s.tailingsOre=w.tailingsOre;s.slag=w.slag;s.ice=w.ice
 s.oxygenMade=w.oxygenMade;s.computeKwh=w.computeKwh;s.computeCredits=w.computeCredits
}
export function industryStep(w,s,dt,rejects){
 const {input,extractor,compute,income}=s.rates
 const delivered=extractor?extractor*1000*dt/input.energy:0
 const kg=delivered&&delivered>=input.kg-1e-12?input.kg:delivered
 const dry=input?.ice?0:kg,oxygen=kg?kg*input.oxygen:0,hydrogen=kg?kg*input.hydrogen:0
 // Withdraw only the material present at the start of this interval.
 // New sieve rejects enter the hopper after the withdrawal.
 const left=s.tailings-dry
 w.tailings=left+rejects
 w.tailingsOre=rejects?mixOre(left,s.tailingsOre,rejects,w.rawOre):s.tailingsOre
 w.slag=s.slag+(dry?dry-oxygen:0)
 w.ice=s.ice-(kg-dry)
 w.oxygenMade=s.oxygenMade+oxygen
 storeGas(w,s,dt,oxygen,hydrogen)
 w.computeKwh=s.computeKwh+compute*dt/3600
 w.computeCredits=s.computeCredits+income*dt
 w.credits=s.credits+income*dt
 return extractor>0&&(input.ice?w.ice:w.tailings)<1e-9
}
