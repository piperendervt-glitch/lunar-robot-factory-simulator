import assert from 'node:assert/strict'
import {advanceTicks,executeCommand,init,rates,request,target} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {configure} from '../src/power.mjs'
import {SOIL} from '../src/physics.mjs'
import {SCALE,ground} from '../src/terrain.mjs'
import {JOINT} from '../src/masonry.mjs'
import {actuate,capabilities,pilotState,cuttingEdge,roverPose} from '../src/actuation.mjs'

const send=(w,c)=>assert.equal(actuate(w,{kind:'rover',...c}),'')
const builder=(w,c)=>send(w,{kind:'builder',...c})
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' != '+b)
const reload=w=>JSON.parse(JSON.stringify(w))
const plant=(realism={},items={})=>init({tier:'heavy',items:{rover:1,reactor:1,battery:1,...items},realism})
{
 const w=init(presets.minimum)
 assert.equal(actuate(w,{kind:'rover'}),'missing')
 assert.equal(actuate(w,{kind:'builder'}),'missing')
 assert.equal(pilotState(w),null)
 assert.equal(pilotState(w,'builder'),null)
}
{
 const w=plant({battery:true,wear:true,remote:true}),r=w.rovers[0],kwh=r.kwh
 r.spec={...r.spec,mount:'none'}
 r.lights={head:false,work:false}
 send(w,{armTarget:.5,wristTarget:1,turn:1})
 assert.equal(w.camera,0)
 assert.equal(executeCommand(w,{cmd:'target',args:[0]}),'busy')
 assert.equal(executeCommand(w,{cmd:'reactor',args:['deploy']}),'busy')
 assert.equal(target(w,0),false)
 const angle=r.a
 advanceTicks(w,30)
 near(r.a-angle,.30)
 near(r.arm,.055)
 near(r.wrist,.1)
 assert.ok(r.kwh<kwh)
 configure(w,'rover0',1,'off')
 const saved=reload(r)
 advanceTicks(w,20)
 near(saved.arm,r.arm);near(saved.a,r.a);near(saved.wrist,r.wrist)
 assert.equal(pilotState(w).powered,false)
 configure(w,'rover0',1,'all')
 send(w,{exit:true})
 assert.equal(w.camera,-1)
 assert.ok(!r.remote&&!w.pilot)
}
{
 const w=plant({wear:true}),r=w.rovers[0]
 send(w,{grip:true})
 advanceTicks(w,300)
 assert.equal(r.load,0)
 const replay=reload(w)
 advanceTicks(w,300)
 for(let i=0;i<3;i++)advanceTicks(replay,100)
 assert.deepEqual(reload(w),reload(replay))
 assert.ok(r.load>0&&w.pilot.force>0&&!w.pilot.stopped)
 assert.ok(w.pilot.contactTime>10&&w.pilot.contactTime<20)
 near(w.health.rover0.parts.blade.used,r.load)
 const removed=-Object.values(w.terrain.dz).reduce((a,b)=>a+b,0)/SCALE**2*SOIL.rho
 near(removed,r.load)
}
{
 const w=plant(),r=w.rovers[0]
 send(w,{grip:true,reflex:{force:10}})
 advanceTicks(w,450)
 const observed=pilotState(w)
 assert.equal(observed.stopped,'force')
 assert.ok(observed.force>=10&&observed.contactTime<=w.t)
 send(w,{drive:1})
 advanceTicks(w,30)
 near(r.y,observed.y);near(r.arm,observed.arm)
 send(w,{resume:true,tool:-1})
 advanceTicks(w,60)
 assert.ok(!w.pilot.stopped&&r.arm<observed.arm)
}
{
 // A landed fragment is under the bucket. The tooth descends without
 // horizontal motion and must stop above the fragment, even without a reflex.
 const w=plant(),r=w.rovers[0]
 const {x,y}=cuttingEdge(roverPose(w,r),.25,0),z=ground(x,y,w)+.12
 w.debris.push({id:w.uid++,x,y,z,h:.12,k:'',landed:true,rev:w.terrain.rev,vx:0,vy:0,vz:0})
 send(w,{grip:true})
 advanceTicks(w,450)
 const edge=cuttingEdge(roverPose(w,r),r.arm,r.wrist)
 assert.ok(edge.z>=z&&edge.z-z<=.001)
 assert.ok(w.pilot.force>0&&!w.pilot.stopped)
 assert.equal(r.load,0)
 send(w,{tool:-1})
 advanceTicks(w,30)
 assert.ok(cuttingEdge(roverPose(w,r),r.arm,r.wrist).z>edge.z)
}
{
 const w=plant({},{rover:2}),[a,b]=w.rovers
 b.x=a.x;b.y=a.y-2;b.standby=true
 send(w,{drive:1,reflex:{force:1}})
 advanceTicks(w,300)
 assert.equal(w.pilot.stopped,'force')
 assert.ok(a.y-b.y>1.156&&a.v===0&&a.w===0)
 const prior=a.y
 send(w,{resume:true,drive:-1})
 advanceTicks(w,60)
 assert.ok(a.y>prior)
}
{
 const w=init(),r=w.rovers[0],start=r.y
 send(w,{waypoint:1})
 advanceTicks(w,450)
 assert.ok(start-r.y>=1&&start-r.y<1.05)
 assert.equal(w.pilot.waypoint,0)
 assert.equal(r.v,0)
 assert.equal(r.w,0)
}
for(const loss of [true,false])for(const radio of [true,false]){
 const w=plant({radio}),r=w.rovers[0]
 send(w,{drive:1,reflex:{loss}})
 advanceTicks(w,30)
 if(radio)w.earthDir=[0,0,-1]
 else configure(w,'base',1,'off')
 advanceTicks(w,2)
 const y=r.y
 advanceTicks(w,30)
 assert.equal(w.pilot.stopped,loss?'loss':'')
 assert.equal(r.y===y,loss)
}
for(const rack of [0,1])for(const enabled of [true,false]){
 const w=plant({},{rack})
 if(!enabled)configure(w,'rack',1,'off')
 assert.equal(capabilities(w).tilt,!!rack)
 send(w,{drive:1,reflex:{tilt:1}})
 advanceTicks(w,30)
 assert.equal(w.pilot.stopped,rack&&enabled?'tilt':'')
 if(rack&&enabled)assert.ok(rates(w).rackDraw>=1)
}
{
 const w=init()
 builder(w,{drive:1,armTarget:.2,wristTarget:.3})
 const a=pilotState(w,'builder')
 advanceTicks(w,30)
 const b=pilotState(w,'builder')
 assert.ok(b.x>a.x&&b.x-a.x<.09)
 near(b.arm,.03);near(b.wrist,.1)
 configure(w,'builder0',1,'off')
 advanceTicks(w,30)
 assert.equal(pilotState(w,'builder').powered,false)
 near(pilotState(w,'builder').x,b.x)
 near(pilotState(w,'builder').arm,b.arm)
}
{
 // Take over a paid, sintered member on the real carriage. No input
 // means no grip, travel or fitting even while the builder has power.
 const w=plant({structure:true},{starter:1,rails:1,builder:1,furnace:1,feed:40})
 assert.equal(request(w,0,0),'')
 const j=w.jobs[0]
 advanceTicks(w,5625*30)
 assert.equal(j.phase,'grip')
 builder(w,{})
 advanceTicks(w,15);near(j.q,0)
 builder(w,{grip:true})
 advanceTicks(w,5*30)
 assert.equal(j.phase,'out')
 near(j.s,0)
 builder(w,{drive:1})
 advanceTicks(w,8*30)
 assert.equal(j.phase,'lock')
 near(j.q,0)
 // Repeat the same placement with an occupied destination. The builder
 // must not seat a second part in that volume, even with reflexes off.
 const obstructed=reload(w),blocked=obstructed.jobs[0]
 obstructed.cells.push({...blocked.dest,id:obstructed.uid++})
 obstructed.rev++
 builder(obstructed,{grip:true})
 advanceTicks(obstructed,30*30)
 assert.ok(!blocked.fixed&&blocked.q>0&&blocked.q<4)
 assert.equal(obstructed.cells.length,2)
 assert.equal(obstructed.pilot.force,JOINT.limit)
 assert.equal(obstructed.pilot.stopped,'')
 builder(obstructed,{grip:true,reflex:{force:100}})
 advanceTicks(obstructed,1)
 assert.equal(obstructed.pilot.stopped,'force')
 builder(w,{grip:true,reflex:{force:10}})
 advanceTicks(w,5*30)
 assert.equal(w.pilot.stopped,'force')
 near(w.pilot.force,48.72)
 assert.ok(!j.fixed&&w.cells.length===1)
 builder(w,{resume:true,grip:true})
 advanceTicks(w,30*30)
 assert.ok(j.fixed&&w.cells.length===2&&w.feed===10)
 builder(w,{drive:-1})
 advanceTicks(w,8*30)
 assert.equal(w.jobs.length,0)
}
console.log('PASS teleoperation actuators, duty, terrain mass, contact, reflexes, waypoints and real builder job')
