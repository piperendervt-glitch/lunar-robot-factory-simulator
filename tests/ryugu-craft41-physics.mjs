import assert from 'node:assert/strict'
import {craftDraft,craftCost,craftLoad} from '../src/ryugu-craft.mjs'
import {craftEstimate,nightCheck} from '../src/ryugu-estimate.mjs'
import {optics,sampleSpecies} from '../src/ryugu-surface.mjs'
import {podBudget,payloadCapacity,returnBurns} from '../src/ryugu-flight.mjs'
import {economy} from '../src/economy.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {delivery} from '../src/ryugu.mjs'
const near=(x,y,tol=1e-7)=>assert.ok(Math.abs(x-y)<tol,x+' vs '+y)
const w={economy:economy({preset:'standard'})}
// The 0.6 kWh battery weighs 600/200 = 3 kg. The other modules are
// 3 kg navigation + 3 legs + 1 antenna + bag & bin (4/18 per kg)
// + vessel (4/18 per kg). This gives 14, 11 (no legs), 50 kg.
// Moon default: 78+28+19+14+4+.025+6+.5+47 = 196.525 kg.
// Earth: replace 78/28/19 by 60/55/21. Cost = 55+45+35 if mirror
// fitted, +55*module kg/24 +32*pod dry/8 +8 chip +9 if claw fitted.
for(const [name,modules,left,lunar,earth,cost] of [
 ['efficient',14,14,196.525,207.525,200+1/12],
 ['light',11,17,121.525,130.525,149+5/24],
 ['heavy',50,142,995.525,1006.525,522+7/12]
]){
 const o=craftDraft(name),q=craftLoad(o)
 near(q.survey,modules);near(q.leftover,left);near(q.mass,lunar)
 near(craftLoad({...o,route:'earth'}).mass,earth)
 near(craftCost(w,o),cost)
}
// Corrected speed gives exactly a mass ratio of two at each burn.
// 4, 8, 16 kg dry per 2.5, 5, 10 kg of capacity. The ascent burn
// includes both later fuel loads, so their ratio is 4 : 2 : 1.
const dv=2854.929755260
for(const [size,count,dry,kg,departure,capture,descent] of [
 [2.5,1,4,1,20,10,5],[5,3,24,6,120,60,30],[10,4,64,30,376,188,94]
]){
 const o=craftDraft()
 Object.assign(o.craft,{pod:size,pods:count})
 const {kit}=craftLoad(o)
 near(kit.podDry,dry);near(kit.pod,size*count)
 const burns=returnBurns(kg,{departure:dv-50,capture:dv,descent:dv},kit)
 near(burns.departure,departure);near(burns.capture,capture);near(burns.descent,descent)
 near(podBudget(kg,3*dv-50,kit),departure+capture+descent)
 near(payloadCapacity(departure+capture+descent,3*dv-50,kit),kg)
 near(payloadCapacity(2000,3*dv-50,kit),size*count)
}
// Per cut: 10 × .90 = 9 kg. Carbon = 9 × .0367 × .3 = .09909 kg.
// The sealed species weigh .288 + .36333 + .008196428571 + .03825.
// The fourth cut tops off the 2.5 kg container. Carbon / total sample
// stays at .09909 / .697776428571. Round *up* for 100 kg.
for(const [cuts,cargo,carbon,trips] of [
 [1,.697776428571,.09909,1010],[2,1.395552857143,.19818,505],
 [3,2.093329285714,.29727,337],[4,2.5,.355020590918,282]
]){
 const o=craftDraft()
 o.craft.cuts=cuts
 const p=craftEstimate(o),species=sampleSpecies(p)
 near(p.kg,cuts*10);near(p.cargo,cargo);near(p.carbon,carbon);near(p.trips,trips)
 near(Object.values(species).reduce((a,b)=>a+b),cargo)
 near(p.residue,8.302223571428572*cuts)
 near(p.kg*.9,p.residue+p.vented+p.remaining+p.cargo)
}
// 1,000 W/m² × 6 × .045 = 270 W. Subtract tracker 8 W and
// 1.128 × (262 / 200)² = 1.9357608 W from each independent pair.
// Projected mirror: 4 sqrt((1−1.26/hypot(.76,1.31,1.26))/2)
// = 1.6980908 m². Absorbed heat is projected × 1000 × .82 × .6.
// Momentum area = 1 + n × (6 × 1.12 + projected × 1.82).
for(const [n,W,J,N] of [
 [1,260.0642392,835.46067859,.000036060030818],
 [2,520.1284784,1670.92135718,.000068784420684],
 [4,1040.2569568,3341.84271436,.000134233200416]
]){
 const p=optics({flux:1000,east:0,north:0,up:1},.045,n,true,6*n)
 near(p.solar,W);near(p.beam,J);near(p.pressure,N,1e-12)
 near(optics({flux:1000,east:0,north:0,up:1},.045,n,true,6*n,true).beam,J*.88/.82)
}
// 13,740 dark seconds at the origin. No heater. 33 W standby /
// .95 discharge efficiency uses 477284.210526 J at every capacity.
for(const [pack,kg,left] of [[.6,3,1682715.789474],[1.2,6,3842715.789474],[2.4,12,8162715.789474]]){
 const o=craftDraft()
 o.craft.pack=pack
 const q=craftLoad(o)
 const n=nightCheck({...q,time:1863*DAY,fuel:q.attitude})
 near(n.seconds,13740);near(n.battery,left,1e-5);near(q.components.pack,kg)
}
// At 405 d the light time is 803.68 s. On top of that,
// 4096/(789.54 × gain) s rounded to the next 1/30 second.
for(const [radio,seconds] of [[.5,814+2/30],[1,808+27/30],[2,806+9/30]])
 near(delivery(405*DAY,1,{radio})-405*DAY,seconds)
console.log('PASS Ryugu craft module masses, prices, payload ratios, gas fractions, thermal and communication budgets')
