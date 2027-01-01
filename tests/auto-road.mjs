import assert from 'node:assert/strict'
import {road,roadCount,roadTarget} from '../src/auto-road.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {sent} from '../src/easy-kit.mjs'
import {roadFactor} from '../src/terrain.mjs'
import {roadPreference} from '../src/traverse.mjs'
import {command,init,advanceTicks,restorePower,rates} from '../src/sim.mjs'

// Supply only the district milestones to the planner. Obtain all actual
// materials by digging, hauling and sieving on the original launch map.
let w=fieldLaunch(init())
const a={},plan={hangars:1,stores:1,pad:1}
const order=()=>road(w,a,{bus:rates(w)},plan)
assert.equal(roadCount({}),0)
assert.equal(road(w,a,{}, {...plan,stores:0}),null)
assert.equal(road(w,a,{}, {...plan,pad:0}),null)
assert.equal(road({...w,landing:{x:9,y:-8}},a,{},plan),null)
assert.equal(road({...w,habitats:[{x:9,y:-8}]},a,{},plan),null)
assert.equal(road({...w,lines:[{kind:'road',ready:false}]},a,{},plan),null)
assert.equal(roadTarget,4)
for(let j=0;j<roadTarget;j++){
 for(let i=0;i<720;i++){
  const action=order()
  assert.ok(action&&!action.need)
  const previous=w.feed
  if(action.do){
   assert.equal(command(w,...action.do),'')
   sent(a,action)
  }
  if(action.do?.[0]==='line'){
   const l=w.lines.at(-1)
   assert.equal(l.kind,'road')
   assert.equal(roadCount(w),j)
   assert.ok(Math.abs(previous-w.feed-8*l.length)<1e-8)
   assert.ok(l.grade<=.2&&l.points.every(p=>Math.hypot(p.x-w.port.x,p.y-w.port.y)>=4))
   if(!j){
    advanceTicks(w,30*3600)
    assert.equal(w.lineWork.phase,'print')
    w=restorePower(JSON.parse(JSON.stringify(w)))
   }
   advanceTicks(w,30*12*3600,[0,0],()=>!w.lineWork||w.rovers[0].stalled)
   assert.ok(!w.lineWork&&!w.rovers[0].stalled)
   assert.equal(roadCount(w),j+1)
   for(const {x,y} of l.points)assert.equal(roadFactor(w,x,y),7)
   assert.equal(order(),null)
   break
  }
  advanceTicks(w,30*60)
 }
 assert.equal(roadCount(w),j+1)
 plan.hangars+=3
 plan.stores++
}
assert.equal(roadPreference(w,10,-8),.25)
assert.ok(w.delivered>0)
assert.equal(order(),null)
console.log('Automatic roads OK')
