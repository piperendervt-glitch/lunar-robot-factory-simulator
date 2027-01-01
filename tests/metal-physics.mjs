import assert from 'node:assert/strict'
import {allocate} from '../src/power.mjs'
import {splitCharge,radiate,bedLoss,linerLoss,panelKW,beamPower,bathCapacity,metalState,metalPayload,
 metalLoad,metalRates,metalInterval,metalStep,metalCommand,metalQuote} from '../src/metallurgy.mjs'
const close=(x,y,tol=1e-9)=>assert.ok(Math.abs(x-y)<=tol,x+' ≠ '+y)

// A 4 kW finishing pulse can ask for at most 8 kW. A 12 kW source
// feeds 2 kW of higher priority first. With 5 competing kW, all 4 fit.
// With 9, ask for 4 × 9 / (10 − 4) = 6; 6 × 10/15 = 4.
// With 24, the unconstrained 16 exceeds 8; 8 × 10/32 = 2.5.
for(const [other,ask,got] of [[5,4,4],[9,6,4],[24,8,2.5]]){
 const pulse={enabled:true,rank:1,kw:4,pulse:{target:4,peak:8}}
 const loads=[{enabled:true,rank:2,kw:2},{enabled:true,rank:1,kw:other},pulse]
 for(let repeat=0;repeat<2;repeat++){
  allocate(loads,12)
  close(pulse.kw,ask);close(pulse.kw*pulse.fraction,got)
  close(loads[1].fraction,pulse.fraction)
 }
}

// Fe × .85 plus Si at 1% of the charge. Each kg reduced yields oxygen
// in ratios 2/7 (Fe), 8/7 (Si), 8/9 (Al) and 2/3 (Ti).
// 100 kg · 14% Fe: 11.9 × 2/7 + 1 × 8/7 = 4.542857 kg O₂.
// 60 kg · 12.5% Fe: 6.375, .6, 60 × .0875 × .8 and 60 × .035 × .45.
// O₂ = 1.82142857 + .68571429 + 3.73333333 + .63 = 6.87047619.
// 60 kg · 16.5% Fe: 8.415, .6, 60 × .07 × .8 and 60 × .07 × .45.
// O₂ = 2.40428571 + .68571429 + 2.98666667 + 1.26 = 7.33666667.
for(const [kg,fe,ti,deep,ironFe,iron,aluminium,titanium,oxygen,slag] of [
 [100,14,5,false,11.9,12.9,0,0,4.5428571429,82.5571428571],
 [60,12.5,3.5,true,6.375,6.975,4.2,.945,6.8704761905,41.0095238095],
 [60,16.5,7,true,8.415,9.015,3.36,1.89,7.3366666667,38.3983333333]
]){
 const result=splitCharge(kg,fe,ti,deep)
 for(const [k,v] of Object.entries({ironFe,iron,aluminium,titanium,oxygen,slag}))close(result[k],v)
 close(result.iron+result.aluminium+result.titanium+result.oxygen+result.slag,kg)
}

// T⁴ − 300⁴ in 10⁹ K⁴ is 0, 32.90625, 121.5 and 648.
// Multiply by .05670374 for kW/m², then .0012 or .024 m² effective area.
for(const [T,flux,jacket,layer] of [
 [300,0,0,0],[450,1.865907444375,.002239088933,.044781778665],
 [600,6.88950441,.008267405292,.16534810584],[900,36.74402352,.044092828224,.88185656448]
]){
 close(radiate(T,1),flux);close(linerLoss(T),jacket);close(bedLoss(T),layer)
 // At 900 K .88185656448 kW of cooling supports twice that at the gun.
 close(beamPower(T),T===900?1.76371312896:3)
}
close(panelKW,3.358633399875) // 1.8 × 1.865907444375

const sample=(w,seconds,fraction=1)=>{
 const circuit=metalLoad(w,(id,kind,kw)=>({id,kind,kw,fraction}),{enabled:true})
 const r=metalRates(w,circuit),span={rates:{metal:r}}
 metalInterval(w,span,t=>assert.ok(t>=seconds))
 metalStep(w,span,seconds,true)
 return r
}
const factory=()=>({equipment:{mre:1,lathe:1,ebm:1,extruder:1},
 metal:metalState(),tailings:60,tailingsFe:14,tailingsOre:10})
// C = 24,000 + 900 m. Starting from 300 K, zero initial radiation.
// 30 s × (8, 4, 2) kW = 240, 120, 60 kJ. Each 3146 K of integrated
// absolute temperature change counts as a full thermal cycle.
for(const [kg,power,C,delta] of [[0,1,24000,10],[4,.5,27600,100/23],[10,.25,33000,20/11]]){
 const w=factory()
 w.metal.stock.iron=kg
 close(bathCapacity(w.metal),C)
 assert.equal(metalCommand(w,'melt'),'')
 sample(w,30,power)
 close(w.metal.T,300+delta);close(w.metal.cycles,delta/3146)
 close(w.metal.energy.heat,C*delta);close(w.metal.energy.radiated,0)
}
// One 6.5 kg charge, 0, 1/2 and 1 poured. Thermal mass
// 24 kJ/K + 5.85, 2.925 or 0. The pouring head must reject
// 6.5 × (.35 MJ + .9 kJ × 1573) = 11.47705 MJ through the loop.
{
 const w=factory()
 w.metal.T=1873
 Object.assign(w.metal.stock,{iron:6.5,mold:1})
 const q=metalQuote(w,'ingot')
 close(q.seconds,11477.05/3.358633399875)
 assert.equal(metalCommand(w,'ingot'),'')
 for(const [p,C] of [[0,29850],[.5,26925],[1,24000]]){
  w.metal.job.p=p
  close(bathCapacity(w.metal),C)
  close(metalPayload(w.metal),8.5) // retain casting and 2 kg mold until release
 }
}
// 4 kg slag + 3 kg Fe–Si and a 60 kg charge at 0, half, fully reduced.
// Half the Fe–Si and slag outputs remain on the deck at the midpoint.
for(const [p,kg] of [[0,67],[.5,65],[1,63]]){
 const m=metalState()
 m.job={id:'melt',stage:'melt',input:{tailings:60},p}
 m.stock.iron=3+8*p;m.slag=4+48*p
 close(metalPayload(m),kg)
 m.job={...m.job,stage:'heat',resume:p,p:.4}
 close(metalPayload(m),kg)
}
// For 30 s at the cold plate the beam deposits 3 kW × half duty
// into the part at full power, 750 W at half and zero when disconnected.
// Divide by 6 kJ/K. At 5.4 MJ/kg a 10 kg build needs 54 MJ.
for(const [supply,delta,p] of [[0,0,0],[.5,3.75,1/1200],[1,7.5,1/600]]){
 const w=factory()
 w.metal.stock.wire=10
 assert.equal(metalCommand(w,'wheel'),'')
 sample(w,30,supply)
 close(w.metal.bed,300+delta)
 close(w.metal.job.p,p)
 close(w.metal.energy.heat,6000*delta)
 close(w.metal.energy.panel,6000*delta)
 close(w.metal.energy.electric,12000*delta)
}
// 80% net EB output or 10% allowance over the finished mass for stock.
// Tool .25 kg and wheel 2 kg of swarf. 3.3 kg turned at 1.5 kW
// × 300 s per kg. 0.625, 1.25 and 10 kg wire × 1,800 s/kg.
// Beam: roll 11 MJ at 3 kW, then machine, engage the keys and proof-load.
for(const [id,input,chips,seconds] of [
 ['bolt',.625,.125,1125+187.5],['tool',1.25,.25,2250+375],
 ['wheel',10,2,18000+3000],['tie',3.3,.3,990],['beam',11,1,11000/3+3300+180+120]
]){
 const q=metalQuote(factory(),id)
 close(q.input.wire||q.input.rod,input)
 close(q.output.chips,chips);close(q.seconds,seconds)
}
console.log('PASS metal assays, reaction oxygen, bath enthalpy, radiative throughput, wire and stock allowances')
