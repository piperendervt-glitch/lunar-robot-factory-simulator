import assert from 'node:assert/strict'
import {sandLoad,bucklingLoad,padSettlement,vibration,tremor,lift,architectureQuote} from '../src/architecture.mjs'
import {protection} from '../src/building-space.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)

// 2 m square; soil volume .32, .50, 2.00 m³; 480, 750, 3000 kg at
// 1.624 N/kg. Roof dead weight 16 × 5.5 = 88 kg, M=(dead+sand)g L/8
// and the separated skins have Z=(88/2200/2)*.03=6e-4 m³.
for(const [d,N,MPa] of [[.08,779.52,.384346666667],[.125,1218,.567046666667],[.5,4872,2.089546666667]]){
 close(sandLoad(d),N)
 const q=architectureQuote({temp:270},{kind:'store',x:8,y:-12,sand:d})
 close(q.mpa,MPa)
 // At the shallowest depth the foundation reaches its limit first.
 if(d===.08)assert.equal(q.mode,'settlement')
 close(q.stress,Math.max(MPa/4,q.settlement/.06))
}
// Euler. 15 kN m² / 9 m², /36 m², and a 360 kN m² member /36 m².
close(bucklingLoad(15e9,1e-6,3),Math.PI**2*5000/3)
close(bucklingLoad(15e9,1e-6,3,2),Math.PI**2*1250/3)
close(bucklingLoad(160e9,2.25e-6,6),Math.PI**2*10000)
// Compression at each shoe. K/π = 140+8200, 210+18450 and
// 2(280+32800) N/m; the last one is on twice-prefirmed soil.
close(padSettlement(1000,.1),.03816665301963916)
close(padSettlement(2000,.15),.03411681523942022)
close(padSettlement(3000,.20,2),.014433640546423397)
// At 0, 10 and 20 m the same touchdown has 1, 1/2, 1/5 of
// the .12 m/s² impulse. The overturning arm is measured to the seat.
for(const [d,kg,h,F,M] of [[0,100,3,12,36],[10,50,2,3,6],[20,500,6,12,72]]){
 const v=vibration(kg,tremor(554,0,d),h)
 close(v.shear,F);close(v.moment,M)
}
// Open directions change dust deposition and thermal conductance.
// Two layers of 4 cm cut residual penetration from .2 to .05.
for(const [n,d,dust,thermal,meteor] of [[0,0,.60,.75,.20],[1,.04,.48,.62,.10],[3,.08,.24,.36,.05]]){
 const p=protection(n,d)
 close(p.dust,dust);close(p.thermal,thermal);close(p.meteor,meteor)
}
// Test load path: 80% motor, 50% gear. Each kg m lifted therefore
// costs 4.06 J at the lead; 100 W mean at the winch, 500 W while on.
for(const [kg,h,J] of [[10,3,121.8],[25,6,609],[100,9,3654]]){
 const q=lift(kg,h,{input:500,efficiency:.8,hours:100},{efficiency:.5,hours:500})
 close(q.work,J*.4);close(q.joules,J);close(q.seconds,J/100)
 close(q.hours,J/1800000);close(q.wear,J/180000000)
}
console.log('PASS roof bending and sand loads, seat settlement, Euler load, shaking, shelter and crane work')
