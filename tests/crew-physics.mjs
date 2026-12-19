import assert from 'node:assert/strict'
import {crewPayload,fatigueAfter,nextCrewWindow,cabinKWh,researchFee} from '../src/crew.mjs'

const near=(value,expected)=>assert.ok(Math.abs(value-expected)<1e-8,value+' ≠ '+expected)
// The ascent engine retains the launch reserve for four seats in every
// case. 1,480 (exp(1900 / (360 × 9.80665)) − 1) = 1,055.08114052 kg.
// 2 × 1 person-days. 1.6 + 6 + 1.68 + .05 = 9.33 kg.
// × 1.1 + 105.3 = 115.563. Landing 1,140 + 170 + 1,055.08114 + 115.563.
// 3 × 13. Food 31.2, water 117, O2 32.76 + .65. Cargo:
// 181.61 × 1.1 + 105.3 + 24 = 329.071. Three seats weigh 255 kg.
// 4 × 30. Water 360 × .1 + 12, O2 100.8 + 1.5, food 96.
// 246.3 × 1.1 + 105.3 + 24 + 40 = 440.23. Four seats weigh 340 kg.
for(const [count,days,backup,recycle,food,water,oxygen,cargo,kg] of [
 [2,1,false,false,1.6,6,1.73,115.563,2480.64414052],
 [3,10,true,false,31.2,117,33.41,329.071,2779.15214052],
 [4,27,true,true,96,48,102.3,440.23,2975.31114052]
]){
 const q=crewPayload({count,days,backup,recycle})
 for(const [k,v] of Object.entries({food,water,oxygen,cargo,kg}))near(q[k],v)
 near(q.methane+q.oxidizer,1055.08114052)
}
// 7 days × 86,400 = 604,800 s. Exact tick, just missed, next free slot.
near(nextCrewWindow(604800),604800)
near(nextCrewWindow(604800+1/30),1209600)
near(nextCrewWindow(1,1814400),1814400)
// A shift adds 8/24. Rest removes 4/16. Overtime saturates at one.
near(fatigueAfter(0,8,true),1/3)
near(fatigueAfter(.75,4,false),.5)
near(fatigueAfter(.4,18,true),1)
// Half-kW cabin: 120 s of coupling + 4 s/metre. Distances 0, 60, 420 m.
near(cabinKWh(120),1/60)
near(cabinKWh(360),.05)
near(cabinKWh(1800),.25)
// Full day at standard rate, 8 h at 1.2 times tariff with a quarter
// performance loss, then 4 h at .8 times tariff and half performance.
near(researchFee(86400,1,0),5.4)
near(researchFee(28800,1.2,.25),1.62)
near(researchFee(14400,.8,.5),.36)
console.log('PASS crew transport, mission stores, ascent mass, windows and shift fatigue')
