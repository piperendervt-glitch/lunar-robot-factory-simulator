// The visit to the projected base, without a renderer: the lock, the ride,
// getting off, the guided round, the doors, the words and the chosen day.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {trialState,lockTimes,ventPressure,reach} from '../src/trial.mjs'
import {drives} from '../src/trial-path.mjs'
import {captions} from '../src/trial-script.mjs'
import {doors,nearDoor,doorReach} from '../src/trial-doors.mjs'
import {seenUtc,setSeen,daylightAt} from '../src/future-date.mjs'
import {presets,shiftDate,iso} from '../src/trial-date.mjs'
import {plan} from '../src/future-plan.mjs'
import {rideDuration} from '../src/future-ride.mjs'
import {airGain,airCut} from '../src/trial-sound.mjs'

const t=trialState(),said=[],log=[]
function run(seconds,dt=.1){
 for(let k=Math.round(seconds/dt);k>0;k--){
  const f=t.advance(dt)
  assert.ok(f.fade>=0&&f.fade<=1&&f.pressure>=0&&f.pressure<=1)
  for(const e of t.take()){log.push(e.type);if(e.type==='say')said.push(e.id)}
 }
 return t.frame
}
// The doors wait for the scene outside, whatever the clock says.
run(60);assert.equal(t.stage,'lock');assert.equal(t.frame.pressure,1);assert.equal(t.frame.door,0)
t.open();run(lockTimes.vent/2)
assert.ok(t.frame.pressure<.1&&t.frame.pressure>0&&t.frame.door===0,'air leaves before the doors part')
run(lockTimes.vent/2+lockTimes.open+.5)
assert.equal(t.stage,'foot');assert.equal(t.frame.pressure,0);assert.equal(t.frame.door,1)
assert.deepEqual(log.splice(0),['vent','doors','out'])
let last=1;for(let s=0;s<=lockTimes.vent;s+=.25){const p=ventPressure(s);assert.ok(p<=last);last=p}
assert.ok(airGain(0)===0&&airGain(1)===1&&airCut(.1)<airCut(1))
// The tender stands still while the visitor walks.
const at={...t.frame.car};run(20);assert.equal(t.frame.car.x,at.x);assert.equal(t.frame.car.v||0,0)
const h=t.frame.handles[0];assert.ok(t.near(h[0]+1,h[1],h[2])<reach)
assert.ok(t.board()&&!t.board());run(6)
assert.equal(t.stage,'seat');assert.ok(!t.canLeave()&&!t.leave(),'nobody gets off a moving car')
run(rideDuration()+5)
assert.ok(log.includes('depart')&&log.includes('arrive'))
const stop={...t.frame.car};run(90);assert.equal(t.frame.car.x,stop.x,'it stays where it arrived')
assert.ok(t.leave());run(5);assert.equal(t.stage,'foot')
assert.ok(Math.hypot(t.frame.car.x-stop.x,t.frame.car.y-stop.y)<1e-6)
// Out to the pad with the guide, and back to the same stop.
log.length=0;assert.ok(t.board());run(drives[0].duration+12)
assert.equal(t.frame.leg,1);assert.ok(log.includes('arrive'))
run(52);assert.equal(t.frame.leg,2,'who stays in the seat is driven back')
run(drives[1].duration+10)
const end=t.frame.car,back=Math.hypot(end.x-stop.x,end.y-stop.y);assert.ok(back<6,'back at the stop, '+back.toFixed(1)+' m off')
assert.ok(t.leave())
const cues=drives.flatMap(d=>d.cues.map(c=>c.id));assert.deepEqual(said,cues);assert.equal(new Set(cues).size,cues.length)
for(const id of cues)assert.ok(captions[id],id)
for(const [id,[en,ja]] of Object.entries(captions))assert.ok(en&&/[\u3040-\u30ff]/.test(ja),id)
// Ways in: each lit rail is found from the place in front of it, and none from the road.
assert.equal(doors.length,11)
for(const d of doors){const r=d.rails[0];assert.equal(nearDoor(r[0]+(d.out.x-r[0])*.3,r[1]+(d.out.y-r[1])*.3,d.out.z),d)}
assert.ok(!nearDoor(815,-1930,futureZ())&&doorReach<3)
function futureZ(){return t.frame.car.z||0}
// Another day turns the sky, never the site.
const site=JSON.stringify([plan.utc,plan.homes[0],plan.domes,plan.airlock]),design=daylightAt(plan.utc).direction
assert.equal(plan.utc,'2036-05-11T23:45:00Z');assert.equal(seenUtc(),plan.utc)
const seen=new Set()
for(const [,utc] of presets){setSeen(utc);assert.equal(seenUtc(),utc);seen.add(daylightAt(utc).direction.map(v=>v.toFixed(3)).join())}
assert.ok(seen.size>=3)
setSeen(plan.utc);assert.equal(seenUtc(),plan.utc);assert.deepEqual(daylightAt(seenUtc()).direction,design)
assert.equal(JSON.stringify([plan.utc,plan.homes[0],plan.domes,plan.airlock]),site)
assert.equal(iso(shiftDate(Date.parse('2036-01-31T00:00:00Z'),'month',1)).slice(0,7),'2036-02')
console.log('trial of the projected base ok')
