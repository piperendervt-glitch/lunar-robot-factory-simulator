import assert from 'node:assert/strict'
import {advanceTicks,init,rates} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {openPilot,transmit,closePilot,pilotFrame} from '../src/teleop.mjs'
import {earthDisplay,externalFrame} from '../src/earth.mjs'
import {capture} from '../src/remote-sensor.mjs'
import {pilotState} from '../src/actuation.mjs'
import {projectPixel} from '../src/predict.mjs'
import {configure} from '../src/power.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {propagation} from '../src/remote-clock.mjs'
const moon=()=>init({...presets.standard,realism:{preset:'realistic'}})
const copy=v=>JSON.parse(JSON.stringify(v))
const view=w=>pilotFrame(w.teleop,w.t)
assert.equal(init().teleop.delay,false)
assert.ok(!init().downlink)
assert.ok(!init({...presets.standard,realism:{preset:'standard'}}).teleop.delay)
for(const [path,tick] of [['near',37],['moon',39],['far',41]]){
 const w=moon(),p=w.teleop
 assert.ok(p.delay&&w.downlink)
 p.path=path
 openPilot(w)
 assert.ok(!view(w).obs&&!w.pilot)
 advanceTicks(w,tick-1)
 assert.ok(!w.pilot)
 advanceTicks(w,1)
 assert.equal(w.pilot.kind,'rover')
 assert.equal(w.camera,0)
 advanceTicks(w,tick-1)
 assert.equal(view(w).obs,undefined)
 advanceTicks(w,1)
 const o=view(w).obs
 assert.equal(o.t,tick/30)
 assert.equal(o.fps,10)
 assert.ok(o.points.length>100&&o.points.length<=33*17)
 assert.equal(o.indices.length,o.points.length)
 for(const p of o.points){
  const [x,y]=projectPixel(o,p)
  assert.ok(x>=0&&x<640&&y>=0&&y<360)
 }
 // A distant obstacle and a target behind the camera cannot be measured.
 const sample=pilotState(w),reference=capture(w,sample,10)
 sample.reflexes.private=w.terrain
 assert.deepEqual(capture(w,sample,10),reference)
 w.debris.push({x:sample.x,y:sample.y+2,z:1,h:1},{x:sample.x,y:sample.y-30,z:1,h:1})
 assert.deepEqual(capture(w,sample,10),reference)
 w.debris.push({x:sample.x,y:sample.y-2,z:.55,h:1,landed:true})
 const masked=capture(w,sample,10)
 assert.ok(masked.objects.some(o=>o.type==='debris')&&masked.points.length<reference.points.length)
}
{
 const w=moon(),p=w.teleop
 openPilot(w)
 advanceTicks(w,90)
 const input={drive:1,tool:1}
 transmit(w,input)
 input.drive=-1
 assert.equal(p.commands.at(-1).drive,1)
 assert.ok(Math.abs(p.commands.at(-1).t-3-propagation(p))<1e-8)
 const before=copy(view(w))
 // Replace every unpublished datum without changing the receive stream.
 // No drawing/prediction input may depend on a mutable surface reference.
 const saved=copy(w)
 saved.rovers[0].y-=4
 saved.terrain.dz[123]=100
 saved.seed+=1
 saved.pilot.arm=1
 saved.teleop.flight=[]
 saved.teleop.queue=[]
 saved.downlink.queue=[]
 assert.deepEqual(copy(view(saved)),before)
 assert.equal(before.pending,1)
 assert.equal(w.pilot.drive,0)
 advanceTicks(w,38)
 assert.equal(w.pilot.drive,0)
 assert.ok(view(w).prediction.state.y<view(w).obs.y-.08)
 const resumed=copy(w)
 advanceTicks(w,1)
 assert.equal(w.pilot.drive,1)
 advanceTicks(w,95)
 for(let i=0;i<96;i++)advanceTicks(resumed,1)
 assert.deepEqual(copy(w),copy(resumed))
 assert.equal(p.ack,p.seq)
 assert.ok(p.errors.length&&p.errors.at(-1).horizon===2.6)
 p.mode='C'
 advanceTicks(w,3)
 assert.equal(p.errors.at(-1).mode,'B')
 assert.ok(JSON.stringify(w).length<1000000)
 assert.equal(p.commands.at(-1).drive,1)
 closePilot(w)
 assert.ok(!p.active&&w.pilot)
 advanceTicks(w,39)
 assert.ok(!w.pilot&&w.camera===-1)
}
{
 const w=init(),p=w.teleop
 openPilot(w)
 transmit(w,{turn:.7})
 advanceTicks(w,15)
 const f=view(w)
 assert.equal(f.obs.t,w.t)
 assert.equal(f.horizon,0)
 assert.equal(f.obs.a,f.prediction.state.a)
 assert.deepEqual(f.prediction.state,f.obs)
 assert.deepEqual(f.error,{cm:0,deg:0,px:0,seconds:null})
 assert.equal(p.history.length,6)
 assert.ok(Math.abs(w.rovers[0].a-f.obs.a)<.002)
 configure(w,'rover0',1,'off')
 advanceTicks(w,60)
 assert.equal(view(w).obs.t,.5)
 assert.equal(view(w).online,false)
}
{
 const w=moon(),p=w.teleop
 p.reflex.loss=true
 openPilot(w)
 advanceTicks(w,100)
 transmit(w,{drive:1})
 advanceTicks(w,140)
 w.earthDir=[0,0,-1]
 advanceTicks(w,60)
 const last=copy(earthDisplay(w)),frame=view(w).obs
 assert.equal(w.pilot.stopped,'loss')
 assert.ok(!frame.stopped)
 // An unreported incident and cargo change must stay off the ledger and
 // out of alerts even if playback would normally stop on this event.
 const cash=w.credits
 w.credits=1
 w.events.push('failure')
 const answer=simulate(w,{ticks:150,speed:100,steer:[0,0]})
 assert.equal(answer.last,undefined)
 assert.equal(answer.reason,undefined)
 assert.equal(earthDisplay(w).credits,cash)
 assert.deepEqual(copy(earthDisplay(w)),last)
 assert.equal(view(w).obs,frame)
 assert.equal(view(w).online,false)
 const display=externalFrame(w.downlink,w.t,1.282)
 assert.equal(display.obs.t,last.rovers[0].sampled)
 assert.ok(!('seed' in last)&&!('pilot' in last)&&!('teleop' in last))
 assert.deepEqual(last.terrain.dz,{})
 const before=view(w).prediction
 transmit(w,{turn:1})
 transmit(w,{turn:-1})
 assert.equal(p.queue.length,1)
 assert.deepEqual(view(w).prediction,before)
 delete w.earthDir
 advanceTicks(w,38)
 assert.equal(view(w).obs,frame)
 advanceTicks(w,45)
 assert.ok(view(w).online&&view(w).recovery.error.cm>5)
 assert.equal(view(w).obs.stopped,'loss')
 assert.equal(earthDisplay(w).credits,1)
 assert.ok(externalFrame(w.downlink,w.t,1.282).recovery)
 assert.equal(w.pilot.turn,-1)
 assert.equal(w.pilot.stopped,'loss')
 transmit(w,{resume:true})
 advanceTicks(w,39)
 assert.equal(w.pilot.stopped,'')
}
{
 const w=moon()
 openPilot(w)
 advanceTicks(w,90)
 transmit(w,{drive:1})
 advanceTicks(w,15)
 w.earthDir=[0,0,-1]
 advanceTicks(w,40)
 assert.equal(w.pilot.drive,0)
 delete w.earthDir
 advanceTicks(w,38)
 assert.equal(w.pilot.drive,0)
 advanceTicks(w,2)
 assert.equal(w.pilot.drive,1)
}
{
 const w=init({tier:'heavy',items:{rover:1,rack:1,reactor:1},realism:{preset:'standard',radio:true,remote:false}})
 w.earthHorizon=Math.PI/2
 w.radio.owned=true
 advanceTicks(w,2)
 assert.equal(w.radio.mbps,4)
 w.teleop.relay=.2
 openPilot(w)
 advanceTicks(w,44)
 assert.equal(w.pilot,undefined)
 advanceTicks(w,1)
 assert.ok(w.pilot)
 assert.ok(rates(w).compute<.1)
 advanceTicks(w,50)
 assert.equal(view(w).obs.fps,30/7)
 assert.equal(view(w).delay,propagation(w.teleop,true))
}
{
 const w=moon()
 w.teleop.path='mars'
 openPilot(w,'builder')
 advanceTicks(w,5399)
 assert.ok(!w.pilot)
 advanceTicks(w,1)
 assert.ok(w.pilot?.kind==='builder')
 advanceTicks(w,5401)
 assert.equal(view(w).delay,180)
 assert.equal(view(w).obs.kind,'builder')
 assert.ok(view(w).prediction.state.coarse)
 assert.ok(w.teleop.flight.length<=16)
}
console.log('PASS delayed uplink, masked depth, no hidden readouts, delayed reflex, replay, recorder, relay and Mars session')
