import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {beginTrial,trialOrigin,trialTick,YEAR_TICKS} from '../src/winter-trial.mjs'
assert.equal(YEAR_TICKS,946728000) // 365.25 × 86,400 × 30
// 2 kW generated, 4 kW requested (1 base, .5 heating, 2.5 other).
// Fraction .5 / .75 / 1 delivers 2 / 3 / 4 kW including battery.
// Useful work .25 + .25 + .5 + .5 + .5 = 2 kW. Partial integration
// at h/2 must not double count the first half when finishing the interval.
for(const [h,f,generated,need,used,missing,heatLost,contact,work] of [
 [1,.5,2,4,2,2,.25,0,2],
 [2,.75,4,8,6,2,.25,0,4],
 [4,1,8,16,16,0,0,4,8]
]){
 const w=init()
 w.onboardOff=true
 assert.equal(beginTrial(w),'')
 const s={end:h*108000,rates:{gen:2,draw:4,grid:f,loads:[
  {id:'base',kw:1,enabled:true,fraction:f},{id:'heater',kw:.5,enabled:true,fraction:f}],
  sieve:.25,lineKw:.25,print:.5,extractor:.5,metal:{use:.5}}}
 trialOrigin(w,s,0)
 trialTick(w,s,s.end/2)
 trialTick(w,s,s.end)
 const q=w.trial
 assert.deepEqual([q.generated,q.needed,q.used,q.missing,q.unservedHeat,q.contact,q.production],
  [generated,need,used,missing,heatLost,contact,work])
 assert.equal(q.first,f<1?0:null)
}
// Three daily means from deltas, including a final quarter-day.
for(const [seconds,gen,used,g,u] of [[86400,48,24,2,1],[90000,25,75,1,3],[21600,18,12,3,2]]){
 const w=init()
 beginTrial(w,'forecast')
 const q=w.trial
 q.generated=10;q.used=12
 const prior=q.end-seconds*30
 q.points.push({tick:prior,generated:10,consumed:12})
 const s={end:q.end,rates:{gen,draw:used,grid:1,loads:[]}}
 trialOrigin(w,s,q.end-108000)
 trialTick(w,s,q.end)
 const p=q.points.at(-1)
 assert.deepEqual([p.gen,p.used],[g,u])
}
console.log('PASS hand-integrated winter meter, interval replacement and daily means')
