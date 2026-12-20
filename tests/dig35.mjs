import assert from 'node:assert/strict'
import {init,command,advanceTicks,restorePower,SAVE_VERSION,ROVER,dock} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {ground,terrainDelta,terrainNodes,STRIDE,SCALE,pressureNodes} from '../src/terrain.mjs'
import {SOIL} from '../src/physics.mjs'
import {bladeContact} from '../src/collector.mjs'
import {movingTool} from '../src/machine-duty.mjs'
import {surveyCorner} from '../src/lola.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b)
const field=()=>fieldLaunch(init())
const resume=w=>restorePower(JSON.parse(JSON.stringify(w)))
const groundKg=w=>[...terrainNodes(w)].reduce((kg,[,,h])=>kg+h*SOIL.rho/SCALE**2,0)
const action=(w,op)=>assert.equal(command(w,'operate',[0,op],0),'')
function finish(w){
 const r=w.rovers[0]
 const done=()=>!r.operation&&!movingTool(r)&&!r.v&&!r.w&&!r.goal
 advanceTicks(w,30*90,undefined,done)
 assert.ok(done()&&!r.stalled)
}

{
 // Version 30 addresses used a shorter row. All four sparse maps
 // and the last traffic cell survive, including on the negative side.
 const old=field()
 old.v=30
 const key=-32768*45-17,road=-32768*9-3,next=-STRIDE*45-17,lane=-STRIDE*9-3
 Object.assign(old.terrain,{rev:1,dz:{[key]:-.12},pressure:{[key]:8765},road:{[key]:1},passes:{[road]:3}})
 old.rovers[0].lastLane=road
 const w=resume(old)
 assert.equal(w.v,SAVE_VERSION)
 near(terrainDelta(-1.7,-4.5,w),-.12)
 assert.deepEqual([...pressureNodes(w)],[[-1.7,-4.5,8765]])
 assert.equal(w.terrain.road[next],1)
 assert.equal(w.terrain.passes[lane],3)
 assert.equal(w.rovers[0].lastLane,lane)
 assert.deepEqual(resume(w).terrain,w.terrain)
}
{
 // A lowered implement spanning a depression cannot reach the floor.
 const w=field(),r=w.rovers[0]
 for(let i=-16;i<=-6;i++)for(let j=-47;j<=-43;j++)w.terrain.dz[i+STRIDE*j]=-.5
 w.terrain.rev++
 assert.equal(bladeContact(w,r).reach,0)
 Object.assign(r,{lowered:true,lift:1})
 advanceTicks(w,10,[0,-1])
 assert.ok(r.v>0)
 assert.equal(r.load,0)
 assert.equal(w.terrain.rev,1)
}
{
 // Same chassis, position and throttle. The lowered blade makes the
 // wheels slip more, consumes energy, and reduces ground speed.
 const a=field(),b=field(),r=a.rovers[0],s=b.rovers[0]
 for(const w of [a,b])w.rovers[0].spec={...w.rovers[0].spec,mount:'none'}
 Object.assign(r,{lowered:true,lift:1})
 for(const w of [a,b])advanceTicks(w,60,[0,-1])
 assert.ok(r.cutDepth>0&&r.v<s.v&&r.slip>s.slip)
 assert.ok(r.watts>s.watts&&r.kwh<s.kwh&&a.kwh===b.kwh)
 assert.equal(s.load,0)
 near(groundKg(a)+r.load,0)
}
{
 // Actual first cut. The last tick removes more than the free volume.
 // Compare the change in inventory with net terrain movement after
 // every release, then replay from a JSON save in mid-stroke.
 const w=field(),r=w.rovers[0],site=[-1.1,-5.2],before=ground(...site,w)
 action(w,'cut')
 advanceTicks(w,30*15,undefined,()=>r.load>100)
 assert.ok(r.load>100&&r.load<ROVER.cap&&r.cutDepth>0)
 const copy=resume(w)
 finish(w);finish(copy)
 assert.equal(JSON.stringify(copy),JSON.stringify(w))
 assert.ok(!r.lowered&&!r.lift&&r.overflowKg>0)
 near(r.load,ROVER.cap)
 near(groundKg(w)+r.load,0)
 const trough=ground(...site,w)
 assert.ok(trough<before-.05)
 assert.ok([...terrainNodes(w)].some(([x,,z])=>Math.abs(x+1.11)>.3&&z>0))
 action(w,'unload');finish(w)
 near(w.raw,200)
 near(w.raw+groundKg(w),0)
 near(ground(...site,resume(w)),trough)
 console.log('35 · cut depth at probe (m)',before-trough,'bin (kg)',w.raw,
  'side spill (kg)',r.overflowKg,'net terrain (kg)',groundKg(w))
}
{
 // Running the very same recorded 2 m pass again leaves a deeper
 // trench. Once beyond the mixed layer the reachable cut shrinks.
 const w=field(),r=w.rovers[0]
 const teach=op=>assert.equal(command(w,'teach',[op],0),'')
 teach('record')
 for(const op of [{x:-1,y:-5},'down',{x:-1,y:-7},'up',dock,'align','dump']){
  if(typeof op==='string')assert.equal(command(w,'tool',[0,op],0),'')
  else assert.equal(command(w,'target',[0,'point',null,op],0),'')
  finish(w)
 }
 teach('finish')
 const kg=[w.delivered],depth=[-terrainDelta(-1.1,-6.5,w)]
 near(kg[0],ROVER.cap)
 for(let n=1;n<=2;n++){
  const previous=w.delivered
  teach('once0')
  advanceTicks(w,30*120,undefined,()=>!w.teaching.run)
  assert.equal(w.teaching.last.reason,'done')
  kg.push(w.delivered-previous)
  depth.push(-terrainDelta(-1.1,-6.5,w))
  assert.ok(kg[n]>0&&kg[n]<kg[n-1]&&depth[n]>depth[n-1])
  near(groundKg(w)+w.raw,0)
 }
 assert.ok(depth[2]>.15)
 console.log('35 · repeated 2 m pass. Delivered kg',kg,'trench depth m',depth)
}
{
 // Keep the manual blade down with a full bin. Blade wear is computed
 // from the gross amount displaced, including the two deposited ridges.
 const w=field(),r=w.rovers[0]
 w.realism.wear=true
 Object.assign(r,{lowered:true,lift:1,load:199})
 advanceTicks(w,60,[0,-1])
 assert.equal(r.load,200)
 assert.ok(r.overflowKg>0)
 near(r.cutKg,1+r.overflowKg)
 near(groundKg(w)+r.cutKg-r.overflowKg,0)
}
{
 // A far-corner fixture starts on measured ground outside the original
 // 1.6 km east index range. No pressure or height can alias the base.
 const w=field(),p=surveyCorner(12000,-12000),r=w.rovers[0]
 Object.assign(r,p,{lowered:true,lift:1})
 advanceTicks(w,120,[0,-1])
 assert.ok(r.load>0)
 near(groundKg(w),-r.load)
 const land=resume(w)
 for(const [x,y,dz] of terrainNodes(land)){
  assert.ok(Math.hypot(p.x-x,p.y-y)<3)
  near(terrainDelta(x,y,land),dz)
 }
 assert.ok([...pressureNodes(land)].every(([x,y])=>Math.hypot(p.x-x,p.y-y)<3))
}
console.log('PASS 35 · cut reach, traction, side spoil, hopper, conserved terrain and v30 migration')
