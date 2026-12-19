import assert from 'node:assert/strict'
import {init,rates} from '../src/sim.mjs'
import {lunarPanel,pvEfficiency} from '../src/power.mjs'
import {fuelKwh,bathTemperature,bathCapacity,hydrogenTank,winterRates,winterInterval,winterStep} from '../src/winter-plant.mjs'
import {towerQuote} from '../src/ridge.mjs'
import {ground} from '../src/terrain.mjs'
import {reactorInterval,reactorTick} from '../src/reactor.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)
// Fixed gas mass and compressibility. 30 MPa × T/300 at constant V,
// or 95 L × T/300 at constant P. Hoop shell: 1.5 × 30 × .095 × 1600/240.
for(const [T,p,litres,kg] of [[300,30,95,28.5],[150,15,47.5,14.25],[80,8,25.333333333333,7.6]]){
 const q=hydrogenTank(T)
 close(q.pressure,p);close(q.volume*1000,litres);close(q.shell,kg)
}
const world=()=>init({tier:'heavy',items:{rfc:1,gasTank:1,sandBath:1}})
// 18 kg water → 2 kg H2 + 16 kg O2. Electrolysis + compression at
// 20 MJ/kg takes 360 MJ = 100 kWh. The net ratio includes purge losses.
for(const [roundTrip,kwh] of [[.40,40],[.48,48],[.55,55]]){
 const w=world()
 w.winter.gas=18
 w.winter.assumptions.roundTrip=roundTrip
 close(fuelKwh(w),kwh)
}
// At 48% round-trip, 1 kW output supplies (.995*16/9.6-1)*.6 =
// .395 kW heat. Solve for partial recovery, saturation, then stack limit.
for(const [electric,heat,output,recovered] of [[.895,.5,1,.395],[1.2,.3,1.2,.3],[2,1,2,.79]]){
 const w=world(),heater={kw:heat}
 Object.assign(w.winter,{fuel:'discharge',gas:18,recover:true})
 const q=winterRates(w,()=>({enabled:true}),[heater,{kw:electric}],heater,0,10,60)
 close(q.output,output);close(q.recovery,recovered);close(heater.kw,heat-recovered)
}
function integrate(w,seconds,gen){
 const s={rates:rates(w,w.sun,w.temp,seconds/2),ice:w.ice,tailings:w.tailings}
 winterInterval(w,s)
 winterStep(w,s,seconds)
 close(s.rates.gen,gen)
 return s.rates.winter
}
// .48 × 20 MJ/kg = 9.6 MJ/kg = 8/3 kWh/kg. At 1 kW draw,
// use .375 kg/h. Return 99.5% to water. Reject .375 × .995 × 16/3.6 − 1.
for(const [hours,kg,water,leak,heat] of [
 [1,.375,.373125,.001875,.6583333333333],[2,.75,.74625,.00375,1.3166666666667],[3,1.125,1.119375,.005625,1.975]
]){
 const w=world()
 w.lunarOnly=true
 Object.assign(w.winter,{fuel:'discharge',gas:18})
 const q=integrate(w,3600*hours,1)
 close(18-w.winter.gas,kg);close(w.winter.water,water);close(w.winter.leaked,leak)
 close(w.winter.electricOut,hours);close(q.waste*hours,heat)
}
// 4 kW surplus for 1, 2 and 3 hours. 5 MJ/kg extraction or 20 MJ/kg
// electrolysis. 4/20 of electrical input is rejected during electrolysis.
for(const [hours,melt,gas] of [[1,2.88,.72],[2,5.76,1.44],[3,8.64,2.16]]){
 const w=world()
 w.equipment.reactor=1
 w.winter.fuel='charge'
 w.ice=18
 integrate(w,hours*3600,10)
 close(w.winter.water,melt);close(w.ice,18-melt)
 integrate(w,hours*3600,10)
 close(w.winter.gas,gas);close(w.winter.water,melt-gas)
 close(w.winter.rejected,hours*.8)
}
// .9 kJ/kg/K × 1200 K sensible + 360 kJ/kg latent = .4 kWh/kg.
for(const [kg,kwh] of [[30,12],[60,24],[120,48]])close(bathCapacity(kg),kwh)
// 120 kg has 108 kJ/K, equivalent to .03 kWh/K until the 1500 K plateau.
// Loss at the start of the sample is E/200 kW at the default insulation.
for(const [kwh,T,loss] of [[9,600,.045],[18,900,.09],[36,1500,.18],[48,1500,.24]]){
 const w=world()
 Object.assign(w.winter,{bathKg:120,bathKwh:kwh})
 close(bathTemperature(w),T)
 close(rates(w).winter.loss,loss)
}
// D = 25 ln 2 gives 1/2, 1/4 or 1/8 of the specified conversion.
for(const [aging,eta] of [[1,.03],[2,.015],[3,.0075]])close(pvEfficiency(25*Math.LN2,0,{pv:.06,aging}),eta)
// Each post adds 10 kg. The PV (incl. first pair) is 28 kg. 4 × 10 kg
// outrigger beams. One 3.7 kg pair per extra 100 m. 200 V, 1.79735 A,
// and .0036439668 kW of I²R per 100 m add up including unused loops.
for(const [height,extra,kg,hub,loss] of [[1,0,78,2.94,.00364396680138],
 [5,2,125.4,6.94,.01093190040414],[10,6,190.2,11.94,.02550776760966]]){
 const w=world(),t={x:18,y:-54,height,extra,ridge:true,k:'pv',id:'t1'}
 const q=towerQuote(w,t)
 close(q.kg,kg);close(q.hub-ground(t.x,t.y,w),hub)
 close(lunarPanel(w,{...t,metres:q.metres},{x:0,y:0,z:1,vis:1}).loss,loss)
}
// A flat reference plane isolates the mast height. At rated output and
// zero shielding: 10/(5²+2.54²), 10/(10²+6.54²), 10/(20²+11.54²) Gy/h.
for(const [height,d,gy] of [[1,5,.31794884838927],[5,10,.07004194111434],[10,20,.01875568766228]]){
 const w=world(),t={x:d,y:-500,height,ready:true,id:'t1'}
 w.terrain.estimated=true
 w.winter.towers.push(t)
 w.fission={x:0,y:-500,shield:0}
 const s={rates:{fission:{kw:10,rate:.00004}}}
 reactorInterval(w,s)
 reactorTick(w,s,3600)
 close(t.pvDose,gy)
 close(w.coreDose,.00004)
}
console.log('PASS hydrogen shell, fuel mass and heat, phase-change enthalpy, ageing, remote PV line losses')
