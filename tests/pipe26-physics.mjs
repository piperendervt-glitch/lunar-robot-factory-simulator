import assert from 'node:assert/strict'
import {tube,jointLoss,pipeTemperature,pipeCrossing,flowRate,boilingPoint} from '../src/line-physics.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b)

// D=10 mm, allowable loads per mm of seam = 80tFe + 200tF.
// At 4, 12 and 30 MPa the hoop demands are 20, 60 and 150 N/mm.
// Iron annuli have area π t(D+t), and 1 mm² × 1 m weighs 7.8 g.
for(const [p,t,f,min,limit,area,burst] of [
 [4,.25,0,.25,4,2.5625,false],
 [12,.1,.25,.125,11.6,1.01,true],
 [30,2,.25,1.25,42,24,false]
]){
 const q=tube(10,t,p,f)
 close(q.limit,limit);close(q.required,min);close(q.kgM,Math.PI*area*.0078)
 assert.equal(q.burst,burst)
}
// Sequential losses from 10 kg. With 10% per joint: 9, 8.1, 7.29 left.
close(jointLoss(10,1),.005)
close(jointLoss(10,2),.0099975)
close(jointLoss(10,3,.1),2.71)
// τ=C/U; after τ ln 2 the temperature is midway to equilibrium.
// Bare wall -> 100 K, buried -> 210+2/.02=310 K, insulated -> 350 K.
for(const [o,T,ambient,Wm,tau,half] of [
 [{},300,100,0,5000,200],
 [{buried:true},270,210,2,20000,290],
 [{insulated:true},250,350,0,400/.012,300]
]){
 close(pipeTemperature(T,ambient,Wm,tau*Math.LN2,o),half)
 close(pipeCrossing(T,ambient,Wm,half,o),tau*Math.LN2)
}
assert.equal(pipeCrossing(250,100,0,273,{}),Infinity)
// At 1 m/s the bore sweeps π×25 cm³/s; otherwise the pump delivers
// 100/5e6 = 20 cm³/s at 5 MPa and 100/1e7 = 10 cm³/s at 10 MPa.
close(flowRate(.5,1000),.025*Math.PI)
close(flowRate(5,64),.00128)
close(flowRate(10,8),.00008)
// Clausius–Clapeyron. log(p/p0)= -2.315748080, 0, +1.596274926.
// Corresponding inverse temperatures are ~0.00315340, .00267989, .00235349.
close(boilingPoint(.01),317.1180357224)
close(boilingPoint(.101325),373.15)
close(boilingPoint(.5),424.9010394958)
assert.equal(boilingPoint(30),Infinity)
console.log('PASS pipe hoop stress, joint loss, thermal RC, pump limits and boiling point')
