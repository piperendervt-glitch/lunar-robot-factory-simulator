import assert from 'node:assert/strict'
import {init,step,advanceTicks,command,dock,dumpPreview,terrainNodes,rates,restorePower,SAVE_VERSION} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {flightTicks} from '../src/radio.mjs'
import {MOON,SOIL} from '../src/physics.mjs'
import {SCALE} from '../src/terrain.mjs'
import {movingTool} from '../src/machine-duty.mjs'
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
const groundKg=w=>Array.from(terrainNodes(w)).reduce((m,[,,dz])=>m+dz*SOIL.rho/SCALE**2,0)
const roundTrip=w=>restorePower(JSON.parse(JSON.stringify(w)))
const field=(options={})=>{
 const w=init({...presets.standard,realism:{preset:'intro',...options}})
 w.fieldControl=true
 w.policy.sieve={rank:1,when:'off'}
 step(w)
 return w
}
const issue=(w,action)=>assert.equal(typeof action==='string'?
 command(w,'tool',[0,action],0):command(w,'target',[0,'point',null,action],0),'')
const finish=w=>{
 const r=w.rovers[0],done=()=>!movingTool(r)&&!r.goal&&!w.uplink?.length&&!w.radio?.queue.length
 advanceTicks(w,30*90,undefined,done)
 assert.ok(done()&&!r.stalled)
}
{
 const w=field(),r=w.rovers[0]
 const first={x:-1,y:-5},second={x:-1,y:-7}
 issue(w,first);finish(w)
 assert.ok(Math.hypot(r.x-first.x,r.y-first.y)<.08)
 assert.equal(r.load,0)
 issue(w,'down');finish(w)
 assert.equal(r.lift,1)
 advanceTicks(w,600)
 assert.equal(r.load,0)
 assert.equal(w.terrain.rev,0)
 issue(w,second)
 advanceTicks(w,120)
 assert.ok(r.load>0&&r.load<200&&r.v>0)
 near(groundKg(w),-r.load)
 const b=roundTrip(w)
 finish(w);finish(b)
 assert.equal(JSON.stringify(w),JSON.stringify(b))
 near(r.load,200);near(groundKg(w),-200)
 assert.equal(command(w,'tool',[0,'dump'],0),'busy')
 for(const op of ['up',dock]){issue(w,op);finish(w)}
 assert.equal(r.lift,0)
 assert.equal(dumpPreview(w,r).fraction,0)
 advanceTicks(w,300)
 assert.equal(w.raw,0)
 assert.equal(r.load,200)
 const stopped=roundTrip(w),vehicle=stopped.rovers[0]
 issue(stopped,'align');step(stopped)
 const heading=vehicle.a
 assert.ok(vehicle.aligning)
 assert.equal(command(stopped,'stop',[],0),'')
 advanceTicks(stopped,90)
 near(vehicle.a,heading)
 assert.ok(!vehicle.aligning&&!vehicle.tipping)
 issue(w,'align');finish(w)
 assert.equal(dumpPreview(w,r).fraction,1)
 issue(w,'dump')
 assert.ok(rates(w).loads.find(l=>l.id==='rover0').kw>=.56)
 advanceTicks(w,46)
 assert.ok(r.tipping.air.length&&r.load<200&&!w.raw)
 near(groundKg(w)+r.load+r.tipping.air.reduce((n,p)=>n+p.kg,0),0)
 const c=roundTrip(w)
 finish(w)
 while(c.rovers[0].tipping)step(c)
 assert.equal(JSON.stringify(w),JSON.stringify(c))
 near(w.raw,200);near(w.delivered,200);near(groundKg(w),-200)
 assert.ok(!w.feed&&!r.load&&!r.spilled&&!r.goal)
 console.log('PASS 33 · brake at waypoint, powered cut, carry, align and drop, including saves during cutting and flight')
}
{
 const w=field({wear:true,battery:true}),r=w.rovers[0]
 r.spec={...r.spec,mount:'none'}
 const before=r.kwh
 // Passing a survey stake with the implement raised no longer starts
 // the legacy site routine. Use a real ground command then manual keys.
 issue(w,w.sites[0]);finish(w)
 assert.ok(!r.dig&&!r.load)
 issue(w,'down');finish(w)
 advanceTicks(w,90,[0,-1])
 assert.ok(r.load>0&&r.kwh<before&&w.health.rover0.parts.blade.used>0)
 near(w.health.rover0.parts.blade.used,r.cutKg)
 near(groundKg(w),-r.load)
 console.log('PASS 33 · direct controls cut the real surface, with blade wear and battery drain')
}
for(const [x,received,spilled] of [[-2.7,144,0],[-2.4,96,48],[-4,0,144]]){
 const w=field(),r=w.rovers[0]
 Object.assign(r,{x,y:dock.y,a:-Math.PI/2,load:144,ore:12,fe:16,ice:9})
 step(w)
 near(dumpPreview(w,r).fraction,received/144)
 issue(w,'dump');finish(w)
 near(w.raw,received*15/16);near(w.ice,received/16)
 if(received){near(w.rawOre,12);near(w.rawFe,16)}
 near(groundKg(w),spilled);near(r.spilled||0,spilled)
 near(w.raw+w.ice+groundKg(w)+r.load,144)
}
{
 const w=field(),r=w.rovers[0]
 Object.assign(r,dock,{a:-Math.PI/2,load:144})
 issue(w,'dump')
 advanceTicks(w,50)
 const start=r.tipping.progress,air=r.tipping.air.length,kg=r.load
 assert.ok(air>0&&!w.raw)
 const failed=structuredClone(w),truck=failed.rovers[0]
 failed.tip={x:0,y:0,z:0,nx:1,ny:0,angle:Math.PI/2,rest:true}
 advanceTicks(failed,90)
 assert.equal(truck.tipping.progress,start)
 near(truck.load,kg)
 near(truck.spilled,air)
 near(groundKg(failed),air)
 assert.ok(!failed.raw&&!truck.tipping.air.length)
 w.policy.rover0={rank:1,when:'off'}
 advanceTicks(w,60)
 assert.equal(r.tipping.progress,start)
 assert.equal(r.load,kg)
 assert.equal(w.raw,air)
 assert.equal(r.tipping.air.length,0)
 delete w.policy.rover0
 finish(w)
 near(w.raw,144)
 console.log('PASS 33 · 144/96/0 kg reach the grate, remaining mass on ground. Free fall continues without power')
}
{
 const w=field({preset:'standard'}),r=w.rovers[0],flight=flightTicks(MOON.distance)
 issue(w,'down')
 advanceTicks(w,flight-1)
 assert.ok(!r.lowered&&w.uplink.length===1)
 const other=roundTrip(w)
 step(w);step(other)
 assert.ok(r.lowered&&!r.lift&&!w.uplink.length)
 assert.equal(JSON.stringify(w),JSON.stringify(other))
 advanceTicks(w,flight,[0,-1])
 assert.deepEqual(w.fieldSteer,[0,-1])
 assert.equal(r.y,-3.6)
 advanceTicks(w,flight,[0,0])
 assert.ok(r.y< -3.6)
 assert.deepEqual(w.fieldSteer,[0,0])
 const old=init()
 old.v=29
 const loaded=roundTrip(old)
 assert.equal(loaded.v,SAVE_VERSION)
 assert.ok(loaded.fieldControl&&!loaded.aiAuto)
 assert.deepEqual(loaded.rovers,old.rovers)
 console.log('PASS 33 · 29 migration, standard uplink, steering press/release and queued-command save')
}
