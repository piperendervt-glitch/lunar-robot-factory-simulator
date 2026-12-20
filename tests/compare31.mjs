// Alternative alignments on the same actual site, for the construction
// estimate only. Do not place a driver, spend money or change the clock.
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {combined,orders,expansion} from './driver31-estimate.mjs'
import {driverSurvey,driverAim,driverFlight,driverCatch,driverShot} from '../src/driver-physics.mjs'
import {driverPlan,segmentBill} from '../src/driver-work.mjs'
import {driverStructure} from '../src/driver-structure.mjs'
const w=JSON.parse(readFileSync('logs/pass31/intro/erector.json'))
const before=JSON.stringify(w)
const choices=[]
for(let az=90;az<=270;az+=1){
 for(let d=-50;d<=60;d++){
  const line={...combined,az,pitch:d/10,who:1}
  const survey=driverSurvey(w,line,5000)
  if(survey.err||driverPlan(w,line).err)continue
  const orbit=driverShot({...line,...orders.orbit,built:5000})
  if(orbit.err||!driverFlight(w,line,orbit).capture)continue
  const speed=driverAim(w,line,orders.surface.range)
  const shot=driverShot({...line,...orders.surface,built:100,speed})
  if(shot.err)continue
  const point=driverFlight(w,line,shot)
  if(Math.abs(point.range-orders.surface.range)>1||!driverCatch(point,point).caught)continue
  const sections=survey.segments.map((s,i)=>segmentBill(s,line,!i))
  const structure=driverStructure(w,line,sections,orbit)
  const {years,sinter,kWh}=expansion(w,line).at(-1)
  choices.push({az,pitch:line.pitch,years,sinter,kWh,high:survey.high,stress:structure.stress,unstable:!!structure.unstable})
 }
}
assert.ok(choices.some(({az,pitch})=>az===combined.az&&pitch===combined.pitch))
assert.equal(JSON.stringify(w),before)
console.log(choices.length,'alignments pass geometric and nominal flight checks')
console.table(choices.sort((a,b)=>a.years-b.years).slice(0,5))
console.table(choices.sort((a,b)=>a.stress-b.stress).slice(0,3))
