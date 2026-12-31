import assert from 'node:assert/strict'
import {init,advanceTicks,step,restorePower,plan,target,command,tripEstimate} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {presets} from '../src/manifest.mjs'
import {roughState} from '../src/rough.mjs'
import {ground,ICE_BASIN,rocksAt,rockContact} from '../src/terrain.mjs'
import {cellAt,feel,look,reach,shadow,ensureMapping,knownRocks} from '../src/mapping-record.mjs'
import {routeHeight,routeKnownAt} from '../src/traverse.mjs'
import {routeKnown,routeReason,groundObservation} from '../src/atlas-route.mjs'
import {routeReport,surveyWarning} from '../src/route-report.mjs'
import {settingsFor} from '../src/challenge-setup.mjs'
import {predictSlide,slideLabel} from '../src/slide-warning.mjs'

const world=(seed=554,drive=false)=>fieldLaunch(init({...presets.standard,seed,realism:{preset:'intro',rough:true,remote:true,drive}}))
const copy=w=>JSON.parse(JSON.stringify(w))
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const en=a=>a,ja=(a,b)=>b
const stops=w=>(w.history||[]).filter(e=>e.type==='stalled'&&e.detail==='rock')
const ahead=(p,d)=>({x:p.x+d,y:p.y})
const go=(w,p)=>assert.ok(target(w,0,'point',null,p))
let slowest=0
function timed(run){
 const start=performance.now()
 run()
 slowest=Math.max(slowest,performance.now()-start)
}

{
 close(reach(1.4,.05),11.83,.005)
 close(shadow(1.4,.3,10),2.73,.005)
 const w=world(),off=init()
 assert.equal(settingsFor(w,{rough:false}).rough,true)
 assert.equal(settingsFor(off,{rough:true}).rough,false)
 const path=[{x:-80,y:0},{x:80,y:0}]
 assert.deepEqual(routeKnown(off,path),{known:160,unknown:0})
 assert.deepEqual(routeKnown(w,[]),{known:0,unknown:0})
 assert.deepEqual(routeKnown(w,path),{known:120,unknown:40})
 assert.deepEqual(groundObservation(w,{x:-61,y:0},true),{unknown:true})
 feel(w,-61,0,{by:1})
 assert.equal(groundObservation(w,{x:-61,y:0},true).z,cellAt(w,-61,0).z)
 feel(w,60,0,{by:1})
 for(const p of [path,[...path].reverse()]){
  const {known,unknown}=routeKnown(w,p)
  close(known,121.5)
  close(unknown,38.5)
 }
 assert.ok(routeKnownAt(w,-2,-515)&&!routeKnownAt(w,-2,-470))
 assert.equal(surveyWarning(9.999,en),'')
 assert.match(surveyWarning(10,en),/10 m.*rock/)
 assert.equal(surveyWarning(319.8,ja),'測っていない所を約 320 m 通ります。岩で止まるかもしれません')
}

// A small isolated obstacle has room on both sides for the escape turn.
const rock=(()=>{
 const w=world()
 return rocksAt(w,200,0,120).find(p=>p.h>.45*.32&&p.h<.4&&
  !rockContact(w,p.x-4,p.y,p.x-1,p.y,.578,.32)&&Math.abs(ground(p.x,p.y,w)-ground(p.x-4,p.y,w))<.05)
})()
function approach(drive=false){
 const w=world(554,drive)
 Object.assign(w.rovers[0],ahead(rock,-3),{a:0})
 return w
}
{
 const w=approach(),r=w.rovers[0],p=ahead(rock,45)
 const direct=plan(w,r,p)
 assert.ok(direct&&rockContact(w,r.x,r.y,p.x,p.y,.578,.32))
 assert.ok(!w.mapping)
 const other=copy(w)
 other.terrain.rough=roughState(555,w.terrain.rough.keep)
 assert.notDeepEqual(rocksAt(w,p.x,p.y,12),rocksAt(other,p.x,p.y,12))
 assert.ok(Array.from({length:40},(_,i)=>p.x-i).some(x=>ground(x,p.y,w)!==ground(x,p.y,other)))
 assert.deepEqual(plan(other,other.rovers[0],p),direct)
 assert.deepEqual(tripEstimate(other,other.rovers[0],p,direct),tripEstimate(w,r,p,direct))
 assert.equal(routeHeight(w,p.x,p.y),ground(p.x,p.y))
 look(w,{x:r.x,y:r.y,height:1.4,detail:.05,rays:72,by:1})
 const detour=plan(w,r,p)
 assert.ok(detour)
 assert.notDeepEqual(detour,direct)
 assert.equal(plan(w,r,rock),null)
 assert.match(routeReason(w,r,rock)[1],/岩/)
 const before=copy(w.mapping)
 other.mapping=copy(before)
 assert.deepEqual(plan(other,other.rovers[0],p),detour)
 assert.deepEqual(tripEstimate(other,other.rovers[0],p,detour),tripEstimate(w,r,p,detour))
 assert.deepEqual(copy(other.mapping),before)
 assert.equal(routeHeight(other,85,-30),cellAt(w,85,-30).z)
 console.log('PASS unseen terrain cannot change the route, including after a partial survey')
}
{
 for(const seen of [false,true]){
  const w=approach(true),r=w.rovers[0]
  if(seen)feel(w,r.x,r.y,{by:1})
  go(w,ahead(r,9))
  advanceTicks(w,30)
  close(r.w,seen?.18:.09)
  close(150/r.w,seen?833:1667,.5)
 }
 const manual=approach(true)
 advanceTicks(manual,30,[1,0])
 close(manual.rovers[0].w,.18)
 const w=approach(),r=w.rovers[0]
 advanceTicks(w,220,[1,0])
 assert.ok(r.stalled&&!r.goal&&!r.v&&distance(r,rock)>.578+rock.d/2)
 assert.equal(stops(w).length,1)
 assert.equal(cellAt(w,rock.x,rock.y).by,-1)
 assert.ok(cellAt(w,r.x+2,r.y)&&!cellAt(w,r.x-1,r.y)&&!cellAt(w,r.x+4,r.y))
 assert.match(routeReport(stops(w)[0],ja),/地図にない岩の手前で止まりました。先にミミズ型で測ると、よけて通れます/)
 assert.match(routeReport(stops(w)[0],en),/rock.*worm/)
 const slide=copy(w)
 Object.assign(slide.rovers[0],{v:.4,sliding:true})
 const before=copy(slide),prediction=predictSlide(slide,0)
 assert.ok(prediction.reasons.includes('rock'))
 assert.match(slideLabel({i:0,prediction},ja),/岩/)
 assert.deepEqual(slide,before)
 advanceTicks(w,180,[-1,0])
 assert.ok(!r.stalled&&r.x<rock.x-2)
 console.log('PASS automatic and manual speeds, forward observation, warning and reverse')
}
{
 const w=approach(),p=ahead(rock,4),r=w.rovers[0]
 go(w,p)
 advanceTicks(w,600,undefined,()=>r.goal?.scan)
 assert.equal(r.goal.scan,1800)
 const initial=copy(w),start=w.t,x=r.x
 advanceTicks(w,1799)
 assert.equal(r.x,x)
 assert.equal(r.goal.scan,1)
 assert.ok(!w.mapping)
 step(w)
 close(w.t-start,60)
 assert.ok(!r.goal.scan&&r.goal.detour.tries===1&&cellAt(w,rock.x,rock.y))
 assert.ok(knownRocks(w,rock.x,rock.y,.01).length)
 const n=advanceTicks(w,3000,undefined,()=>!r.goal)
 assert.ok(!r.stalled&&!r.goal&&distance(r,p)<.08)
 const batch=copy(initial)
 advanceTicks(batch,1800+n)
 let split=copy(initial)
 for(const ticks of [17,789,994,1,n-1]){
  advanceTicks(split,ticks)
  split=restorePower(copy(split))
 }
 assert.deepEqual(copy(batch),copy(w))
 assert.deepEqual(copy(split),copy(w))
 console.log('PASS 60 s scan, arrival, time partition and reload during and after observation')
}
{
 const w=approach(),r=w.rovers[0]
 go(w,rock)
 advanceTicks(w,3000,undefined,()=>r.stalled)
 assert.ok(r.stalled&&!r.goal&&!r.v&&stops(w).length===1)
 assert.equal(plan(w,r,rock),null)
 const parked=()=>[r.x,r.y,r.a,r.v,r.w,r.wheel,r.goal,stops(w).length]
 const before=parked()
 advanceTicks(w,3600)
 assert.deepEqual(parked(),before)
}
{
 // Simulate repeated obstruction of a new path by feeding the original
 // blocked leg back to the controller after each successful replan.
 const w=approach(),r=w.rovers[0],p=ahead(rock,4)
 go(w,p)
 const blocked=copy(r.path)
 for(let i=0;i<12;i++){
  advanceTicks(w,600,undefined,()=>r.goal?.scan)
  assert.equal(r.goal.scan,1800)
  advanceTicks(w,1800)
  assert.equal(r.goal.detour.tries,i+1)
  r.path=copy(blocked)
 }
 advanceTicks(w,600,undefined,()=>r.stalled)
 assert.ok(!r.goal&&r.stalled&&!r.v&&w.history.at(-1).detail==='rock')
 assert.equal(r.stalled.detour.tries,12)
 const count=stops(w).length
 advanceTicks(w,3600)
 assert.equal(stops(w).length,count)
 console.log('PASS blocked destination and retry limit without looping')
}

// Transfer only the observations. Keep the rover, payload, lighting and
// clock identical, with no survey vehicles still crossing the road.
function strip(seed){
 const w=init({tier:'heavy',items:{mast:1,reactor:1,battery:1,rover:1,groundWorm:1},seed,realism:{rough:true}})
 const send=p=>assert.equal(command(w,'mapping',[p]),'')
 send({do:'unpack',kind:'worm'})
 const t=w.mapping.worms[0]
 send({do:'area',x0:-75,y0:-75,x1:75,y1:-55,worms:[t.id]})
 const a=w.mapping.areas[0]
 advanceTicks(w,15000*30,undefined,()=>!!a.t||t.phase==='wait'||t.phase==='blocked'&&!t.retry)
 assert.ok(a.t&&!a.missed&&a.known>.999)
 const {tiles,origins,owners,rocks,fine}=w.mapping
 return {t:w.t,map:{tiles,origins,owners,rocks,fine}}
}
function trip(w,p){
 const r=w.rovers[0],start=w.t
 let x=r.x,y=r.y,metres=0,scans=0,seen=false,loaded=false
 const progress=()=>{
  metres+=Math.hypot(r.x-x,r.y-y)
  x=r.x
  y=r.y
  if(r.goal?.scan)seen=true
  else if(seen){
   scans++
   seen=false
  }
  if(r.freight?.cable)loaded=true
  return r.stalled||(p?!r.goal:w.equipment.cable)
 }
 if(p)timed(()=>go(w,p))
 else{
  assert.equal(command(w,'haul',['once']),'')
  timed(()=>step(w))
 }
 const {unknown}=routeKnown(w,[r,...r.path,r.goal])
 // Time the boundary that performs the search, including the camera
 // commit on a detour and the pickup on the return leg.
 while(w.t-start<6000){
  advanceTicks(w,30*600,undefined,()=>progress()||r.goal?.scan===1||r.loading)
  if(progress())break
  if(r.goal?.scan===1||r.loading){
   timed(()=>step(w))
   if(progress())break
  }
 }
 assert.ok(!r.stalled&&!r.goal,JSON.stringify([w.seed,r.stalled,w.t]))
 if(p)assert.ok(distance(r,p)<.08)
 else assert.ok(loaded&&w.equipment.cable===1&&!w.landers[0].items.cable)
 const count=stops(w).length
 assert.equal(count,scans)
 return {stops:count,scans,seconds:w.t-start,metres,unknown}
}
const summary=q=>[q.stops,q.scans,q.seconds.toFixed(2),q.metres.toFixed(2),q.unknown.toFixed(2)].join(' ')
console.log('seed map stops scans s m unknown_m')
for(const seed of [2,4,5]){
 const {t,map}=strip(seed),w=world(seed,true),p={x:75,y:-65}
 advanceTicks(w,Math.round(t*30))
 Object.assign(w.rovers[0],{x:-75,y:-65,a:0})
 const mapped=copy(w)
 Object.assign(ensureMapping(mapped),map)
 const before=trip(w,p),after=trip(mapped,p)
 console.log(seed,'no',summary(before))
 console.log(seed,'yes',summary(after))
 assert.ok(before.stops>0&&before.unknown>10)
 assert.equal(after.stops,0)
 close(after.unknown,0)
 assert.ok(after.seconds<before.seconds)
}
{
 const w=world()
 w.landers.push({tier:'small',x:-2,y:-500,left:0,items:{cable:1}})
 console.log('PASS freight',summary(trip(w)))
 console.log('PASS ice',summary(trip(world(),ICE_BASIN)))
 console.log('Slowest timed route including dispatch or scan (ms)',slowest.toFixed(1))
}
