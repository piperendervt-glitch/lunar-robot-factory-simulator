import assert from 'node:assert/strict'
import {forecastDose,stayDose} from '../src/safety-physics.mjs'
import {hitProbability} from '../src/reliability.mjs'
import {protection} from '../src/building-space.mjs'
import {accommodations} from '../src/habitat.mjs'

const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-10,actual+' ≠ '+expected)
// mSv per resident, no reactor. Expected daily rate is background×24
// plus 0.08 storm-hours. At 0.5 m the increments are 0.156 + 0.15.
// At 1 m they are 0.078 + 0.009375. At 2 m, 0.0195 + 2.4/65536.
for(const [depth,days,total] of [
 [0,3,8.136],[.5,30,9.18],[1,100,8.7375],[2,120,2.34439453125]
])close(stayDose(forecastDose({},null,depth),days),total)

// A 5.4 m² shell has vulnerable area .054 m². For 365 out of 365.25
// days, integrate 1.5 x .054 x protection x 365/365.25, then 1-exp(-x).
// No cover, a canopy with 12.5 cm and the two crew-year fixture roofs.
for(const [depth,chance] of [
 [null,.07775517935640464],[.125,.001853941509414],[.5,.000002794744445805],[.75,3.672021604433e-8]
])close(hitProbability(.054*(depth==null?1:protection(0,depth).meteor),365*86400),chance)

// Reserve the last pod or the designated refuge(s), not the largest pod.
// 14/3.5 = 4 bunks and 7/1.75 = 4 refuge places for the first arrangement.
for(const [volumes,chosen,bunks,refuge] of [
 [[7,7,7],[],4,4],[[3.5,7,7],[0],4,2],[[7,3.5,7,7],[0,3],3,4]
]){
 const pods=volumes.map((volume,i)=>({volume,use:chosen.includes(i)?'refuge':'home'}))
 const a=accommodations(pods)
 close(a.space/3.5,bunks)
 close(a.escape/1.75,refuge)
}
console.log('PASS per-person stay dose, pressure-shell puncture probabilities and dedicated refuge capacity')
