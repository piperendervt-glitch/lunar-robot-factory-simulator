import assert from 'node:assert/strict'
import {stride,footLift,walkSeconds,gripForce,openSuit,usePack,packRates,packSeconds,prebreath,
 toolSeconds,strainAfter,slopeLimit,dropping} from '../src/eva-physics.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
// 8 min + 2 min/kPa nitrogen. 101.325 × .79 = 80.04675 kPa.
close(prebreath('oxygen'),480)
close(prebreath('mix'),6360)
close(prebreath('air'),10085.61)

// 162 N·s / 180 kg with 0%, 20%, 40% loss. Vertical launch .7 v.
for(const [f,v,up,grip,seconds] of [[0,.90,.630,126,60],[.5,.72,.504,86,75],[1,.54,.378,46,100]]){
 const gait=stride(f)
 close(gait.speed,v)
 close(gait.seconds,2*up/1.624)
 close(gait.rise,up**2/3.248)
 close(gait.length,v*2*up/1.624)
 close(gripForce(f),grip) // Subtract .0025 m² × 29600 Pa = 74 N
 close(walkSeconds(54,f),seconds)
}
close(walkSeconds(81,0,20),100)
close(walkSeconds(90,0,18),110)
close(walkSeconds(72,.5,36),120)
// A 120 s exchange at 126 N requires the same grip impulse (15120 N s).
close(toolSeconds(120,0),120)
close(toolSeconds(120,.5),175.8139534883721)
close(toolSeconds(120,1),328.69565217391306)
close(strainAfter(0,'walk',3600),.125)
close(strainAfter(.1,'work',7200),.6)
close(strainAfter(.5,'rest',18000),.25)
close(slopeLimit(0,0),.62)
close(slopeLimit(.5,.5),.44)
close(slopeLimit(1,1),.26)
// Initial downward velocity v, g=1.624, distance v·t + .812 t².
for(const [v,t,d,end] of [[0,.5,.203,.812],[1,1,1.812,2.624],[2,2,7.248,5.248]]){
 close(dropping(v,t).descent,d)
 close(dropping(v,t).speed,end)
}
// At g=1.26 m/s² the hop lasts exactly 1 s and spans .9 m.
const hop=stride(0,0,1.26)
close(footLift(.225,hop),.118125)
close(footLift(.45,hop),.1575)
close(footLift(.9,hop),0)

// Starting with 1.2 kg, 1.2 kWh and 4 kg. Rest is battery limited.
// Walking and tool use boil 480 W and 620 W of latent heat respectively.
for(const [mode,h,oxygen,kwh,water,co2,seconds] of [
 ['rest',1,1.165,1.08,3.6832,.048125,36000],
 ['walk',2,.99,.84,2.6176,.28875,20833.33333333333],
 ['work',3,.78,.54,1.3216,.5775,16129.032258064516]
]){
 const s=openSuit(),r=packRates(mode)
 close(packSeconds(s,r),seconds)
 usePack(s,r,h*3600)
 close(s.oxygen,oxygen);close(s.kwh,kwh);close(s.water,water)
 close(s.energy,1.2-kwh);close(s.scrubbed,co2)
 close(packSeconds(s,r),seconds-h*3600)
}
// 10 minutes under 0, 30, 60 W solar load. Gas loss for 25%, 50%,
// 100% seal damage is .225, .45 and .9 kg on top of .0175 kg inhaled.
for(const [damage,light,oxygen,water] of [[.25,0,.9575,3.8848],[.5,.5,.7325,3.8776],[1,1,.2825,3.8704]]){
 const s=openSuit(),r=packRates('walk',damage,light)
 usePack(s,r,600)
 close(s.oxygen,oxygen);close(s.water,water);close(s.vented,1.1825-oxygen)
 usePack(s,r,86400)
 close(s.water,0);close(s.kwh,0);close(s.oxygen,0)
}
console.log('PASS suit oxygen, sublimation, battery, puncture, nitrogen washout, grip, gait, payload and walk duration')
