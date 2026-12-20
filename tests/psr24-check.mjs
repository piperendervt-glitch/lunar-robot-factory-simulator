// Optional sensitivity check after tests/psr24-flight.mjs. Load a copy of
// the actual starting configuration. Only the annual run can earn a grade.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {MOON,sky} from '../src/physics.mjs'
import {trackingLight} from '../src/solar.mjs'
import {staticYear} from '../src/sim.mjs'
import {annual,axes,readArchive} from '../src/winter-record.mjs'

const {initial:w,trial,assumptions}=readArchive(readFileSync('logs/winter24/psr24.md','utf8'))
const snapshot=JSON.stringify(w)
let longest=0,run=0
for(let t=0;t<MOON.year;t+=300){
 const sun=sky(w.t+t,undefined,w)
 const lit=[0,1,2].some(i=>trackingLight(w,null,sun,i)>0)
 run=lit?0:run+300
 longest=Math.max(longest,run)
}
assert.equal(longest,1019400)
console.log('All three apertures dark, longest hours',longest/3600)
let minimum=-1
for(const roundTrip of axes.roundTrip){
 const q=staticYear(w,{...assumptions,roundTrip})
 assert.equal(q.level,undefined)
 assert.equal(q.loss,null)
 assert.ok(q.lowest>=minimum)
 minimum=q.lowest
 console.log('Fixed layout',roundTrip,q.lowest,q.missing)
}
const low=annual(w,{settings:{...assumptions,roundTrip:.4}})
assert.equal(low.level,undefined)
assert.equal(low.missing,0)
assert.equal(low.loss,null)
assert.ok(Math.abs(low.lowest-17.00728)<.00001&&low.lowest<trial.lowest)
assert.equal(JSON.stringify(w),snapshot)
console.log('Forecast at 40%',low.lowest,low.missing)
