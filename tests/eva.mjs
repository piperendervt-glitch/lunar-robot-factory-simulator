import assert from 'node:assert/strict'
import {init,command,advanceTicks,step,restorePower,rates} from '../src/sim.mjs'
import {finishHabitat} from '../src/habitat.mjs'
import {evaStatus,evaTargets,evaHazards} from '../src/eva.mjs'
import {stepSite,walkSuit} from '../src/eva-walk.mjs'
import {openSuit} from '../src/eva-physics.mjs'
import {available} from '../src/reliability.mjs'
import {bill} from '../src/machines.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {ground,excavate} from '../src/terrain.mjs'
import {stopReason} from '../src/playback.mjs'

const run=(w,s,stop)=>advanceTicks(w,Math.round(s*30),undefined,stop)
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const cmd=(w,...args)=>assert.equal(command(w,'eva',args),'',String(args))
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
function departure(wear=true){
 const w=init({tier:'heavy',items:{reactor:1,battery:1,parts:1,rover:1},realism:{wear}})
 w.oxygen=25;w.equipment.earthWater=6
 const [home,lock]=['pod','lock'].map((kind,i)=>finishHabitat(w,{kind,mode:'oxygen',x:-4+i*2,y:-21}))
 for(const h of [home,lock])assert.equal(command(w,'habitat',[h.id,'start']),'')
 run(w,86400)
 assert.ok(home.tested&&lock.tested)
 // A crew flight already completed delivery in this fixture.
 const p={id:1,name:'試験員',role:'整備',health:'well',room:home.id,home:home.id,fatigue:0,shift:8,start:0,dose:0,annual:0}
 Object.assign(w.crew,{arrivals:1,lock:lock.id,people:[p],food:10,water:20,oxygen:35})
 assert.equal(command(w,'eva',['prepare']),'stock')
 w.crew.suits=1
 cmd(w,'prepare')
 assert.equal(w.crew.suits,0)
 assert.equal(command(w,'eva',['exit']),'state')
 const crossed=copy(w)
 run(w,12)
 for(let i=0;i<12*30;i++)step(crossed)
 assert.deepEqual(copy(w),copy(crossed))
 assert.equal(w.crew.people[0].room,lock.id)
 assert.ok(!home.doors[0].open&&!lock.outer)
 assert.equal(w.crew.eva.phase,'breathe')
 run(w,500)
 assert.equal(w.crew.eva.phase,'ready')
 const gas=lock.o
 cmd(w,'exit')
 const hatch=copy(w)
 for(let i=0;i<15*30;i++)step(hatch)
 run(w,3)
 assert.ok(lock.outer&&w.crew.people[0].room===lock.id)
 run(w,12)
 assert.deepEqual(copy(w),copy(hatch))
 assert.ok(!lock.outer&&lock.o<gas&&w.crew.people[0].room===0)
 assert.equal(w.crew.eva.phase,'outside')
 return w
}
const source=departure()
{
 const w=copy(source),e=w.crew.eva
 // A new crater beneath the wearer must not leave a suspended actor.
 excavate(w,{x:e.x,y:e.y},110,.3)
 w.span=null
 run(w,60,()=>w.crew.eva.drop!=null)
 assert.equal(w.crew.eva.drop,0)
 run(w,.3)
 close(e.z-w.crew.eva.z,.07308)
 run(w,2)
 const fallen=w.crew.eva
 assert.ok(fallen.fallen)
 close(fallen.z,ground(e.x,e.y,w))
}
{
 // In XR the direction changes with the head even with a held stick.
 // Each new sample may cut a slow interval but must not cancel its step.
 const w=copy(source),y=w.crew.eva.y
 for(let i=0;i<30;i++){
  cmd(w,'move',{x:i*.0001,y:1})
  step(w)
 }
 assert.ok(w.crew.eva.y-y>.85)
}
{
 const w=copy(source),e=w.crew.eva,q=evaStatus(w)
 close(e.z,ground(e.x,e.y,w))
 assert.equal(q.pressure,29.6)
 assert.equal(q.minutes,8)
 assert.equal(command(w,'eva',['pickup']),'range')
 assert.equal(command(w,'eva',['inspect',{target:'unregistered'}]),'invalid')
 assert.equal(command(w,'eva',['move',{x:NaN,y:0}]),'invalid')
 cmd(w,'visor')
 assert.equal(e.visor,false)
 cmd(w,'move',{x:0,y:-1})
 advanceTicks(w,121)
 const small=copy(w),save=copy(w)
 advanceTicks(w,301)
 for(let i=0;i<301;i++)step(small)
 advanceTicks(save,99)
 const resumed=copy(save)
 advanceTicks(resumed,202)
 assert.deepEqual(copy(w),copy(small))
 assert.deepEqual(copy(w),copy(resumed))
 assert.ok(w.crew.eva.y< -25&&evaStatus(w).back>4)
 assert.ok(w.crew.eva.suit.kwh<e.suit.kwh)
 cmd(w,'move',{x:0,y:0})
 const before=w.terrain.rev
 cmd(w,'assign','sample')
 run(w,40)
 assert.ok(w.terrain.rev>before)
 close(w.crew.eva.sample,.25)
 cmd(w,'return')
 run(w,3100)
 assert.equal(w.crew.eva,null)
 close(w.crew.samples,.25)
 assert.equal(w.crew.people[0].room,w.habitats[0].id)
 assert.equal(w.crew.reports.length,0)
 // Recharge on the actual circuit. With power shed the pack stays empty.
 const pack={...w.crew.suit},kw=rates(w).habitat
 cmd(w,'charge')
 close(rates(w).habitat,kw+.1)
 command(w,'configure',['habitat',1,'off'])
 run(w,60)
 assert.deepEqual(w.crew.suit,pack)
 command(w,'configure',['habitat',1,'all'])
 run(w,60)
 close(w.crew.suit.kwh,pack.kwh+.08/60)
 close(w.crew.suit.water,pack.water+.06)
 run(w,7200)
 close(w.crew.suit.kwh,1.2);close(w.crew.suit.water,4);close(w.crew.suit.oxygen,1.2)
 assert.equal(w.habitats[1].suitKW,0)
 assert.equal(command(w,'eva',['fresh']),'state')
 // A second delivery can replace a worn pack. Selecting it does not
 // erase the first one or change the shared oxygen balance.
 w.crew.suits=1
 cmd(w,'fresh');cmd(w,'prepare')
 assert.equal(w.crew.suits,0)
 assert.equal(w.crew.retiredSuits.length,1)
 assert.equal(w.crew.eva.suit.energy,0)
}
{
 const w=copy(source),p={target:'rover0',part:'blade'},spares=w.spares
 const h=w.health.rover0
 h.parts.blade.wear=1;h.failed='blade';h.worst=1
 assert.equal(evaTargets(w)[0].kg,2)
 cmd(w,'assign',{action:'replace',...p})
 run(w,15)
 close(w.spares,spares)
 run(w,35)
 assert.equal(w.crew.eva.part.kg,2)
 close(w.spares,spares-2)
 assert.equal(w.crew.replacements,0)
 assert.ok(!available(w,p.target))
 const resumed=copy(w)
 run(w,120);run(resumed,120)
 assert.deepEqual(copy(w),copy(resumed))
 assert.ok(available(w,p.target))
 assert.equal(h.parts.blade.serial,1);assert.equal(h.failed,'')
 assert.equal(w.crew.replacements,1)
 assert.equal(w.crew.eva.part,null)
 assert.equal(w.maintenance.scrap[0].kg,2)
 assert.ok(w.maintenance.seconds<400)
 cmd(w,'inspect');run(w,32)
 assert.ok(h.inspected&&w.crew.eva.inspection.target===p.target)
 cmd(w,'return')
 run(w,3000)
 assert.ok(!w.crew.eva&&w.crew.reports.length===0)
}
{
 // A parked collector blocks the front drawer. The same spares rack
 // can be reached from the core access on the side of the hull.
 const w=copy(source),r=w.rovers[0],before=w.spares
 Object.assign(r,{x:-2.7017,y:-2.4538,machine:bill('lRover',{sensor:'lvdtChip'})})
 cmd(w,'assign','replace')
 run(w,170,()=>w.crew.eva.task?.stage===2)
 const e=w.crew.eva
 assert.equal(e.task.clamped,2)
 assert.ok(e.x< -3.5)
 assert.ok(!available(w,'rover0'))
 cmd(w,'stop')
 assert.ok(available(w,'rover0'))
 assert.equal(w.crew.replacements,0)
 close(w.spares+e.part.kg,before)
 cmd(w,'replace')
 run(w,140)
 assert.equal(w.crew.replacements,1)
 cmd(w,'calibrate');run(w,90)
 assert.ok(r.machine.calibration.axes.length>0)
}
{
 const w=departure(false)
 assert.equal(w.health,undefined)
 cmd(w,'assign','replace');run(w,250)
 assert.equal(w.crew.replacements,1)
}
{
 const w=copy(source),h=w.habitats[1]
 h.hole=h.patch=true;h.tested=false
 cmd(w,'patch');run(w,200)
 assert.ok(!h.hole&&!h.patch&&!h.tested)
 // A rise and a seal patch are separate physical tasks.
 const e=w.crew.eva
 excavate(w,{x:e.x,y:e.y+.17},4,.17)
 cmd(w,'move',{x:0,y:1})
 run(w,1)
 assert.ok(w.crew.eva.fallen&&w.crew.eva.suit.damage>0)
 assert.ok(evaHazards(w).some(a=>a.key==='evaFall'))
 cmd(w,'rise');run(w,20)
 assert.ok(!w.crew.eva.fallen)
 cmd(w,'patch');run(w,60)
 assert.equal(w.crew.eva.suit.damage,0)
 assert.equal(w.crew.eva.suit.patch,false)
 assert.equal(w.crew.reports.length,0)
}
{
 // Opening the inner door before pressure recovery is possible and
 // exposes the adjacent pod to the depleted lock volume.
 const w=copy(source),h=w.habitats[0],before=h.pressure
 cmd(w,'return');run(w,30)
 assert.equal(w.crew.eva.phase,'pressurize')
 cmd(w,'return');run(w,20)
 assert.ok(h.pressure<.8*before)
 assert.equal(w.crew.eva,null)
}
for(const [preset,result] of [['intro','warning'],['standard','injured'],['realistic','dead']]){
 const w=copy(source)
 w.realism.preset=preset
 w.crew.eva.suit.oxygen=.001
 w.span=null;w.events=[]
 run(w,120,()=>!!stopReason(w.events,{}))
 assert.ok(w.crew.warnings.some(a=>a.key==='evaAir'))
 assert.equal(w.crew.eva.phase,'outside')
 assert.ok(w.crew.eva.suit.oxygen>0)
 run(w,200)
 const report=w.crew.reports.find(a=>a.key==='evaAir')
 assert.equal(report?.outcome,result)
 assert.equal(w.crew.people[0].health,result==='warning'?'well':result)
}
{
 const w=copy(source),e=w.crew.eva
 Object.assign(w.rovers[0],{x:e.x,y:e.y+1.15,v:-.1})
 assert.equal(stepSite(w,e,e.x,e.y+.2).machine,'moving')
 assert.ok(evaHazards(w).some(a=>a.key==='evaMachine'&&!a.danger))
 w.rovers[0].v=0
 assert.equal(stepSite(w,e,e.x,e.y+.2),null)
}
for(const kind of ['stairs','ramp']){
 const w=copy(source),z=ground(17,-30,w)+.12
 // Same switchback opening as the lookout. Walk up and back down.
 w.buildings=[{kind:'floor',x:17,y:-30,rot:0,z,level:0},
  {kind:'floor',x:17,y:-30,rot:0,z:z+3,level:1,hole:true},
  {kind,x:17,y:-30,z,rot:0,level:0}]
 const e={x:16.6,y:-30.7,z,distance:0,backtrack:0,trail:[],route:[],move:{x:0,y:1},suit:openSuit()}
 for(let i=0;i<80&&e.y< -29.35;i++)assert.equal(walkSuit(w,e,.8,0,.1),'')
 close(e.z,z+3)
 e.move.y=-1
 for(let i=0;i<80&&e.y> -30.65;i++)assert.equal(walkSuit(w,e,.8,0,.1),'')
 close(e.z,z)
}
{
 // Commissioned rail fixture. A powered cart reaches a stationary
 // operator. The same contact must occur inside bulk and 30 Hz runs.
 const w=copy(source),e=w.crew.eva
 const x=-2.7,y=-5
 Object.assign(e,{x,y,z:ground(x,y,w)})
 const l=lineQuote(w,'rail',[{x,y:-2.38},{x,y:-10}])
 Object.assign(l,{mode:'timed',drive:{input:100,output:80,hours:200},ready:true,commissioned:w.t,
  probes:[l.points[0],l.points.at(-1)],temperatures:[290,290],
  built:l.length,carts:[{s:1.35,dir:1,load:0,ice:0,phase:'run',kwh:0,run:0}]})
 w.lines.push(l)
 w.span=null
 const small=copy(w)
 run(w,3)
 for(let i=0;i<90;i++)step(small)
 assert.deepEqual(copy(w),copy(small))
 assert.equal(l.fault,'collision')
 assert.ok(w.crew.eva.fallen&&w.crew.eva.machineHit)
 assert.ok(evaHazards(w).some(a=>a.key==='evaMachine'&&a.danger))
}
console.log('PASS EVA prebreathing, lock doors, suit power, walking, samples, service, incident tiers and replay')
