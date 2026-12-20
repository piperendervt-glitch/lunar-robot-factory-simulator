import assert from 'node:assert/strict'
import {fixture,plan} from './ryugu-campaign.mjs'
import {advanceTicks,command,restorePower} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {groundTemperature,sky} from '../src/physics.mjs'
import {terrainState,impactGround,ground} from '../src/terrain.mjs'
import {estimate} from '../src/ryugu-surface.mjs'
import {warpTimes,warpTicks,warpButtons,reportTime} from '../src/ryugu-clock.mjs'

const copy=x=>JSON.parse(JSON.stringify(x))
const w=fixture()
assert.equal(command(w,'ryugu',['launch',plan]),'')
const m=w.ryugu
assert.deepEqual(warpTimes(w).map(a=>a.t),[m.start,reportTime(m.out.end,m.kit)])
const ui={D:(en,ja)=>ja,elapsed:t=>String(t),button:(k,label)=>k+' '+label}
assert.ok(warpButtons(w,ui).includes(m.start+' まで進める'))
assert.ok(warpButtons(w,{...ui,pauseAtEvent:false}).includes(m.start+' を過ぎても進める'))
assert.ok(warpButtons(w,ui).includes('月の基地'))

// Isolate just the interval from arrival to receipt of the last report,
// as in plans40. The shipped starts and hands-on runs fly the full route.
m.phase='out';w.t=m.out.end-60;w.span=null;w.sun=sky(w.t,undefined,w)
advanceTicks(w,30*1000)
assert.equal(w.ryuguReport.mission.surface.phase,'hover')
const orders=[{action:'touch',speed:.02},{action:'hop',east:.014,north:-.001,up:.043,target:{lat:0,lon:1.6}}]
assert.equal(command(w,'ryugu',['plan',{orders}]),'')
assert.equal(command(w,'ryugu',['plan',{orders:[{action:'wait',seconds:200}]}]),'')
const scheduled=w.ryuguReport.schedule
assert.deepEqual(scheduled.map(a=>a.action),['touch','hop','wait'])
assert.deepEqual(scheduled[1].target,orders[1].target)
assert.ok(scheduled[1].path.length>1)
assert.ok(!('target' in m.uplink[0].orders[1]))
assert.equal(scheduled[0].start,m.uplink[0].due)
assert.equal(scheduled[1].start,scheduled[0].end)
const a=estimate(w.ryuguReport,scheduled[1].start+300)
assert.ok(a.z>0&&a.flight)
assert.equal(m.surface.phase,'hover')
const times=warpTimes(w)
const initial=w.t,goal=times.at(-1).t
assert.ok(goal>scheduled.at(-1).end)
const run=(world,ticks)=>simulate(world,{speed:1000,expedition:true,ticks,steer:[0,0]})
const uninterrupted=restorePower(copy(w))
const all=run(uninterrupted,warpTicks(2e6,initial,goal,false))
assert.equal(all.reason,undefined)
assert.deepEqual(all.notifications.filter(o=>o.seq).map(o=>o.seq),[1,2,3])
run(w,warpTicks(2e6,w.t,times[0].t,false))
assert.equal(w.t,times[0].t)
const resumed=restorePower(copy(w))
assert.deepEqual(resumed.ryuguReport.schedule,copy(scheduled))
run(resumed,warpTicks(2e6,resumed.t,goal,false))
assert.equal(resumed.t,goal)
assert.deepEqual(copy(resumed.ryuguReport),copy(uninterrupted.ryuguReport))
assert.deepEqual(copy(resumed.ryugu),copy(uninterrupted.ryugu))
const r=resumed.ryuguReport
assert.ok(!r.pending&&r.schedule[1].receivedPath)
assert.deepEqual(r.schedule[1].target,orders[1].target)
assert.deepEqual(r.schedule[1].path.at(-1),{lat:r.mission.surface.lat,lon:r.mission.surface.lon,z:0})
for(const [i,result] of r.mission.surface.results.entries()){
 const item=r.schedule[i]
 assert.ok(item.reported)
 assert.equal(item.end,result.t)
 assert.equal(item.start,result.t-result.seconds)
 assert.equal(item.reason,result.reason)
}

// Two craters in opposite quadrants. Each fresh isolated stamp agrees
// at the rim, within a node of its boundary, and at weight-zero corners.
const lunar={terrain:terrainState()}
for(const sign of [1,-1]){
 const other={terrain:terrainState()}
 const hit={x:sign*20.033,y:sign*40.017,radius:1.5,depth:.5,escaped:.25}
 const before=ground(hit.x,hit.y,lunar)
 impactGround(lunar,hit);impactGround(other,hit)
 assert.notEqual(before,ground(hit.x,hit.y,lunar))
 for(const dx of [0,1,1.5,2.05,2.16,2.21]){
  const x=hit.x+dx,y=hit.y
  assert.equal(ground(x,y,lunar),ground(x,y,other))
 }
 const sun=sky(4500)
 for(const y of [hit.y,hit.y+1,hit.y,hit.y-1,hit.y])
  assert.equal(groundTemperature(sun,hit.x,y,lunar),groundTemperature(sun,hit.x,y,copy(lunar)))
}
console.log('PASS scheduled fast-forward, overlapping plans, delayed positions, resumed paths and terrain caches')
