import assert from 'node:assert/strict'
import {transmission,clarify,annealing,glassPlan,glassLoss,glassDemand} from '../src/glassworks.mjs'
import {metalState,metalQuote,metalCommand,metalLoad,metalRates,metalInterval,metalStep} from '../src/metallurgy.mjs'
const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<=tol,a+' ≠ '+b)

// 1 mm basalt. At (14,5), (12.5,3.5), (16.5,7) wt% the optical
// depths .15 Fe + .09 Ti are 2.55, 2.19 and 3.105. Two interfaces pass .92.
for(const [fe,ti,light] of [[14,5,.071835132721],[12.5,3.5,.102963408728],[16.5,7,.041238557075]]){
 close(transmission(fe,ti),light)
}
// A lens recast at 5 mm has five times the optical depth but only one
// pair of external surfaces. Raise .95, .97 and .99 to the fifth power.
for(const [sheet,lens] of [[.874,.7118784625],[.8924,.790035303644],[.9108,.874910845908]]){
 const metal=metalState()
 metal.glassStock.glass.push(sheet)
 const q=metalQuote({metal,equipment:{}},'lens')
 close(q.transmission,lens)
}
// The mold takes 6.5 kg out of 6.5, 13 or 19.5 kg of uniform alloy.
// All, half or a third of the original dissolved .6 kg goes with it.
for(const [iron,si] of [[6.5,0],[13,.3],[19.5,.4]]){
 const metal=metalState()
 Object.assign(metal.stock,{iron,mold:1})
 metal.alloySi=.6
 assert.equal(metalCommand({metal,equipment:{mre:1}},'ingot'),'')
 close(metal.alloySi,si)
}
// Samples contain (.5,.3), (.9,1.2), (1,3) kg Fe/Ti in 20 kg slag.
// Retaining 5% in 15 kg gives elemental percentages (1/6,.1),
// (.3,.4), (1/3,1) and optical depths .034, .081 and .14.
// .95 × (9 Fe / 7 + 5 Ti / 3) kg of oxide must fit in 5 kg.
for(const [kg,fe,ti,oxides,expected,clear] of [
 [20,.5,.3,1.085714285714,.889245784267,true],
 [40,1.8,2.4,2.999285714286,.848418196129,true],
 [80,4,12,5.971428571429,.799809576567,false]
]){
 const q=clarify(kg,fe,ti)
 close(q.rejects,oxides);close(q.light,expected)
 assert.equal(q.clear,clear)
}
// Effective emitting area .002 m², sigma .05670374 W/m² per 10⁶ K⁴.
for(const [T,loss] of [[300,0],[873,.064953069573],[1473,.532972507239],[1673,.887515999993]]){
 close(glassLoss(T),loss)
}
// 600 + 30 d² s, holding loss 64.953 W + 100 W for drive/control.
for(const [mm,t] of [[1,630],[5,1350],[30,27600]]){
 const q=annealing(mm)
 close(q.seconds,t);close(q.kw,.164953069573)
}
// 1,300 × 1,373 = 1,784,900 J/kg. Heat at 4 kW and 80%,
// cool at 2.5 kW with a 300 W pump. Add 9,000 s drawing or
// the 1,350 / 630 s anneals above. No residual enthalpy on release.
for(const [kg,mm,H,seconds,total] of [
 [9,0,16064100,5020.03125,20445.67125],
 [15,5,26773500,8366.71875,20426.11875],
 [20,1,35698000,11155.625,26064.825]
]){
 const steps=glassPlan(kg,mm)
 close(steps[0].J*.8,H)
 close(steps[0].J/4000,seconds)
 close(steps.reduce((v,s)=>v+s.J/(1000*s.kw),0),total)
 close(steps.reduce((v,s)=>v+s.retained*s.J,0),0,1e-7)
}
// The next interval sees the heater duty needed to replace the
// deficit. 20 kg, so each missing mK takes 26 J. A whole tick at
// 4 kW restores at most 133 1/3 J in addition to radiation.
for(const [gap,J,kw] of [[.001,26,.78],[.005,130,3.9],[1,26000,4]]){
 const steps=glassPlan(20,1)
 const q=glassDemand({glassT:873-gap,job:{steps,index:2,p:.5}},steps[2])
 close(q.deficit,J,1e-8);close(q.kw-q.loss,kw)
}
// In the first 13 s at 300 K the 16 kg raw charge has no initial
// radiative loss. 52/26/13 kJ into the heater. 80% divided by
// 20,800 J/K gives 2, 1 or .5 K. Remaining heat goes to the panel.
for(const [fraction,delta,exhaust] of [[1,2,10400],[.5,1,5200],[.25,.5,2600]]){
 const w={metal:metalState(),equipment:{mre:1,glassworks:1},tailings:16,tailingsFe:14,tailingsOre:10}
 close(metalQuote(w,'darkGlass').seconds,20977.86)
 assert.equal(metalCommand(w,'darkGlass'),'')
 const circuit=metalLoad(w,(id,kind,kw)=>({kw,fraction}),{enabled:true})
 const span={rates:{metal:metalRates(w,circuit)}}
 metalInterval(w,span,t=>assert.ok(t>=13))
 metalStep(w,span,13,true)
 close(w.metal.glassT,300+delta)
 close(w.metal.energy.panel,exhaust)
}
console.log('PASS glass transmission, oxide partition, hold, draw, heat ramps, pulse recovery')
