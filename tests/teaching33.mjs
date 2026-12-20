import assert from 'node:assert/strict'
import {init,advanceTicks,command,restorePower,request,ROVER} from '../src/sim.mjs'
import {fieldLaunch,drivePanel} from './legacy-field33.mjs'
import {contracts} from '../src/contracts.mjs'
import {teachTrip} from './teach-trip.mjs'
import {teachingPanel} from '../src/teaching-ui.mjs'
import {mayRoute} from '../src/teaching.mjs'
import {configure,rates} from '../src/power.mjs'
import {presets} from '../src/manifest.mjs'

const sieve=contracts.find(c=>c.id==='sieve')
assert.equal(sieve.done({delivered:200,raw:140.01}),false)
assert.equal(sieve.done({delivered:200,raw:140}),true)
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const act=(w,k)=>command(w,'teach',[k],0)
const hud=w=>drivePanel(w,w.rovers[0],{dx:0,dy:0,fraction:1},{
 D:(en,jp)=>jp,button:(key,title,style,disabled)=>title+(disabled?'×':'')
})
{
 const w=fieldLaunch(init({tier:'heavy',items:{...presets.standard.items,reactor:0,rover:2}}))
 const start=w.rovers.map(({x,y})=>[x,y])
 assert.equal(act(w,'play0'),'missing')
 assert.equal(command(w,'standby',[1,false],1),'')
 assert.equal(command(w,'standby',[1,true],1),'')
 assert.ok(!w.rovers[1].quarry)
 assert.equal(act(w,'record'),'')
 assert.ok(hud(w).includes('記録中'))
 assert.equal(act(w,'finish'),'busy')
 assert.equal(act(w,'cancel'),'')
 advanceTicks(w,600*30)
 assert.deepEqual(w.rovers.map(({x,y})=>[x,y]),start)
 assert.ok(!w.rovers.some(r=>r.goal||r.dig||r.load||r.lowered))
 assert.equal(w.delivered,0)
 assert.equal(w.progress,0)
 assert.equal(w.jobs.length,0)
}
{
 // Key steering produces a sampled trail too. Save it during a moving
 // leg, then release the controls and let the wheels come to a stop.
 const w=fieldLaunch(init())
 assert.equal(act(w,'record'),'')
 advanceTicks(w,85,[0,-1])
 assert.ok(w.teaching.recording.trail.length>0)
 const resumed=copy(w)
 advanceTicks(w,500,[0,0])
 advanceTicks(resumed,500,[0,0])
 assert.deepEqual(w.teaching,resumed.teaching)
 const leg=w.teaching.recording.steps.at(-1)
 assert.ok(leg.path.length&&leg.y===w.rovers[0].y)
 assert.equal(act(w,'finish'),'busy')
 assert.equal(act(w,'cancel'),'')
}
{
 // An uncrewed supply flight alone cannot dispatch a surface vehicle.
 const w=fieldLaunch(init({tier:'heavy',items:{reactor:1,battery:1,rover:1}}))
 assert.equal(command(w,'order',['small',{rover:1,core:1},null,null]),'')
 advanceTicks(w,30*300000,undefined,()=>!w.order)
 advanceTicks(w,30*600)
 assert.equal(w.rovers.length,1)
 assert.deepEqual(w.landers[0].items,{rover:1,core:1})
 assert.equal(command(w,'haul',['once']),'')
 advanceTicks(w,30*120)
 assert.equal(w.rovers.length,2)
 assert.ok(w.rovers[1].standby&&!w.rovers[1].ramp)
 assert.equal(w.freightRoute.mode,'hold')
 assert.equal(w.landers[0].items.core,1)
 assert.ok(!w.rovers.some(r=>r.goal||r.load||r.dig))
}
{
 const w=fieldLaunch(init())
 const until=(fn,max=18000)=>{
  if(!fn())advanceTicks(w,30*max,undefined,fn)
  assert.ok(fn(),String(fn))
 }
 teachTrip(w,until,0)
 const t=w.teaching
 assert.deepEqual(t.tape.map(s=>s.op),['move','move','down','move','up','move','align','dump'])
 assert.ok(t.tape[3].path.length>0)
 assert.equal(act(w,'once0'),'')
 assert.ok(w.teaching.run&&!w.accounts.paid.frame)
 assert.equal(act(w,'stop0'),'')
 assert.equal(request(w,0,0,1),'')
 until(()=>!w.jobs.length)
 assert.ok(w.accounts.paid.frame)
 const replacing=copy(w)
 assert.equal(act(replacing,'record'),'')
 replacing.offload={results:{route:{rover:0}}}
 assert.equal(command(replacing,'offload',['lean']),'busy')
 assert.equal(act(replacing,'cancel'),'')
 assert.deepEqual(replacing.teaching.tape,t.tape)
 const r=w.rovers[0]
 const lunar={machine:{design:{control:'core'}}}
 assert.equal(mayRoute(w,lunar),false)
 assert.equal(mayRoute(w,r),true)
 for(const ja of [true,false]){
  const view=teachingPanel(w,(en,jp)=>ja?jp:en,(k,s)=>'['+k+']'+s)
  assert.ok(view.includes('teach:once0')&&view.includes('teach:avoid0'))
  assert.ok(view.includes(ja?'くり返す':'Repeat'))
  assert.ok(!view.includes('undefined')&&!view.includes('NaN'))
 }
 const fixed=copy(w)
 fixed.rovers[0].machine=lunar.machine
 assert.equal(act(fixed,'avoid0'),'missing')
 assert.equal(act(fixed,'play0'),'')
 assert.equal(fixed.teaching.run.adaptive,false)
 const smart=copy(w)
 assert.equal(act(smart,'avoid0'),'')
 advanceTicks(smart,1)
 assert.ok(smart.teaching.run.adaptive&&!smart.rovers[0].goal.fixedPath)
 const pc=smart.teaching.run.pc
 assert.equal(act(smart,'endMove0'),'')
 assert.equal(smart.teaching.run.pc,pc)
 assert.ok(!smart.rovers[0].goal)
 assert.equal(act(smart,'stop0'),'')
 assert.ok(!smart.teaching.run&&!smart.rovers[0].goal)
 const script=JSON.stringify(t.tape)
 configure(w,'rover0',1,'off')
 assert.equal(act(w,'play0'),'power')
 configure(w,'rover0',1,'all')
 assert.equal(act(w,'play0'),'')
 configure(w,'rover0',1,'off')
 advanceTicks(w,900)
 assert.equal(t.run.pc,0)
 assert.equal(rates(w).rovers[0],0)
 configure(w,'rover0',1,'all')
 until(()=>r.load>10)
 assert.ok(r.lowered&&r.goal.fixedPath&&r.load<ROVER.cap)
 assert.ok(hud(w).includes('再生中 4/8')&&hud(w).includes('再生停止')&&hud(w).includes('具を上げる×'))
 assert.equal(command(w,'tool',[0,'up'],0),'busy')
 const saved=copy(w)
 advanceTicks(w,1500)
 advanceTicks(saved,41)
 advanceTicks(saved,1459)
 assert.equal(JSON.stringify(w),JSON.stringify(saved))
 until(()=>t.laps===2)
 assert.equal(act(w,'stop0'),'')
 assert.ok(!t.run&&!r.goal)
 assert.ok(Math.abs(w.delivered-600)<1e-6)
 assert.equal(JSON.stringify(t.tape),script)
 const soil=w.delivered
 advanceTicks(w,30*600)
 assert.equal(w.delivered,soil)
 until(()=>!w.raw)
 const build=(id,h=1,k='')=>{
  assert.equal(request(w,id,0,h,k),'')
  const j=w.jobs[0]
  until(()=>!w.jobs.length)
  return j.dest.id
 }
 const a=w.cells[1].id,b=build(a),c=build(b,.5)
 build(c,1,'belt');build(b,1,'coil');build(a,1,'fab')
 advanceTicks(w,30*600)
 assert.equal(w.progress,0)
 assert.equal(w.rovers.length,1)
 assert.equal(command(w,'assemble',[true]),'')
 until(()=>w.rovers.length===2)
 advanceTicks(w,30*600)
 assert.ok(w.rovers[1].standby&&!w.rovers[1].goal&&!w.rovers[1].load)
 assert.equal(w.delivered,soil)
}
console.log('PASS 33 · no spontaneous dispatch, demonstration, fixed and chip control, power, save and two hauls')
