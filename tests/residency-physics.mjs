import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {economy} from '../src/economy.mjs'
import {account} from '../src/contracts.mjs'
import {consequences,crewControl} from '../src/residency.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b)
// Exercise the ledger separately from the environmental tests. One
// incident may contribute several findings for the same person.
//
// 1. 45 × 1/2 = 22.5. Trust 1 − .25 = .75. 240 × .75 = 180.
// 2. 180 × 1.5 = 270. Trust 1 − .25 − .20 = .55. 300 × .8 × .55 = 132.
// 3. Injury, duplicate, injury, then escalation of the first claim.
//    (45 + 0 + 45 + 135) × 2 = 450. 300 × 1.5 × .55 = 247.5.
// 4. Intro warning only. 240 × 1.2 × 1.25 = 360. Trust remains 1.
for(const [preset,price,income,findings,payments,total,trust,hours,receipt,restored] of [
 ['standard',.5,1,[[1,'injured']],[22.5],22.5,.75,12,180,.85],
 ['realistic',1.5,.8,[[1,'dead']],[270],270,.55,72,132,.65],
 ['realistic',2,1.5,[[1,'injured'],[1,'injured'],[2,'injured'],[1,'dead']],[90,0,90,270],450,.55,72,247.5,.65],
 ['intro',3,1.25,[[1,'warning']],[0],0,1,0,360,1]
]){
 const w=init(),c=w.crew
 w.economy=economy({preset,multipliers:{price,income}})
 w.credits=1000;w.t=60
 c.reports=findings.map(([person,outcome])=>({person,outcome,key:'evaAir',t:w.t}))
 consequences(w,0)
 assert.deepEqual(c.reports.map(r=>r.compensation||0),payments)
 close(c.compensation||0,total);close(w.credits,1000-total)
 close(c.trust,trust);close(c.holdUntil,hours?60+hours*3600:0)
 c.arrivals=1
 const sample={start:0,end:1800,rates:{loads:[{id:'base',fraction:1}]}}
 account(w,sample,1800,true)
 close(w.accounts.paid.firstCrew.cr,receipt)
 close(w.credits,1000-total+receipt)
 if(hours){
  w.t=c.holdUntil
  assert.equal(crewControl(w,'safety','review'),'')
 }
 close(c.trust,restored)
 // The post-investigation recovery applies only to future awards.
 account(w,sample,1800,true)
 close(w.accounts.paid.firstCrew.cr,receipt)
 close(w.credits,1000-total+receipt)
}
console.log('PASS compensation multipliers, repeat findings, trust-adjusted receivables and review recovery')
