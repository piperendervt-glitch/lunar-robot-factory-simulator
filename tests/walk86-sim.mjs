// Input to the calculation is always an EVA order. No headset or DOM.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {startWorld} from '../src/starts/index.mjs'
import {debugWorld} from '../src/debug-suit.mjs'
import {init,command,advanceTicks,restorePower,SAVE_VERSION} from '../src/sim.mjs'
import {walkSuit,stepSite} from '../src/eva-walk.mjs'
import {packRates,strainAfter,stride} from '../src/eva-physics.mjs'
import {ground,excavate} from '../src/terrain.mjs'
import {missionText} from '../src/save-text.mjs'
import {before69} from './additions69.mjs'

const fresh=()=>startWorld('moonwalk')
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<=tol,a+' ≠ '+b)
const order=(w,...args)=>assert.equal(command(w,'eva',args),'',JSON.stringify(args))
const stop=w=>order(w,'move',{x:0,y:0})
const pose=w=>w.crew.eva
assert.equal(SAVE_VERSION,40)

// Full JSON after each leg in the original e878a7e world (Node 24).
// Includes partial stick deflection, digital diagonal keys and release.
{
 const w=await fresh()
 for(const [x,y,ticks,hash] of [
  [0,1,65,'1e32a459d83bc7f18ffccd3113e5cf74712285936c0c405dfe8d469ded8d9dcd'],
  [.37,.92,21,'c289815d4d94eb3f4051d5c374e6dd7ca9257f132a424adc12bcfde530771000'],
  [0,0,21,'4a4288de0691590ab785940163dd3c4f1d82bb4b2ab44f7f4251a51e649d53d9'],
  [-1,-1,45,'9e860ea442c4ad0ac286fbfd39ada22a7757047cfc5820ca27fd648ddf12a53f'],
  [1,0,33,'c37ac1a16d1b4e340a70910a8b87dd5ba875dc517af726a980650143bf7b07e2'],
  [.5,-.8,26,'bafe2abf65c9909ec6e930381c58947ccbd6ba2d84d50b78d47b22392e516412'],
  [0,0,20,'bae69de550cd87b6337a584e5983cca4c4391c5f9c9755ab13ddebc0481e6af2']
 ]){
  order(w,'move',{x,y})
  advanceTicks(w,ticks)
  assert.equal(createHash('sha256').update(JSON.stringify(before69(w))).digest('hex'),hash)
 }
}
for(const [r,watts,kw] of [[0,100,.12],[.5,200,.15],[1,300,.18],[2,500,.24]]){
 const rate=packRates('walk',0,0,r)
 near(rate.oxygen*100/.035,watts)
 near(rate.kwh,kw)
 near(strainAfter(0,'walk',3600,r),r/8)
 const w=await fresh(),e=pose(w)
 e.sample=1;e.part={kg:19}
 const {x,y,suit,strain,exertion}=e
 order(w,'pace',{x:0,y:1,speed:.9*r})
 advanceTicks(w,1)
 const p=pose(w)
 near(p.x,x)
 near(p.y-y,r*stride(exertion,20).speed/30)
 near((suit.oxygen-p.suit.oxygen)*108000,rate.oxygen)
 near((suit.kwh-p.suit.kwh)*108000,kw)
 if(r)near(p.strain-strain,r/(30*28800))
}
{
 const w=await fresh(),e=pose(w)
 for(const [kind,v] of [['pace',{x:1,y:0,speed:Infinity}],['pace',{x:1,y:0,speed:1.81}],
  ['pace',{x:0,y:0,speed:1}],['walk',{x:NaN,y:0}],['walk',{x:0,y:0,speed:-1}]]){
  assert.equal(command(w,'eva',[kind,v]),'invalid')
 }
 for(const key of ['fallen','task','auto']){
  e[key]=key==='task'?{action:'inspect'}:true
  for(const kind of ['walk','pace'])assert.equal(command(w,'eva',[kind,{x:1,y:0,speed:1}]),'busy')
  assert.ok(e[key])
  e[key]=false
 }
}
{
 // A wall 1 m to the north. The broad phase has a 21 cm body radius.
 const w=await fresh(),{x,y,z}=pose(w)
 w.buildings.push({kind:'wall',level:0,rot:0,x,y:y+2,z})
 const notices=()=>w.history.filter(h=>h.type==='evaDone').length,before=notices()
 for(let i=0;i<120;i++){
  order(w,'walk',{x:x+.45,y:y+1.4})
  const p=pose(w)
  advanceTicks(w,1)
  assert.ok(Math.hypot(pose(w).x-p.x,pose(w).y-p.y)<=2.5/30+1e-9)
 }
 const hit=pose(w)
 assert.ok(hit.move.blocked&&hit.y>y+.67&&hit.y<=y+.76&&hit.x>x+.42)
 order(w,'pace',{x:0,y:1,speed:1.8})
 advanceTicks(w,120)
 const p=pose(w)
 assert.ok(p.move.blocked&&p.y<=y+.79&&!p.fallen)
 assert.ok(stepSite(w,p,p.x,p.y)&&!stepSite(w,p,p.x,p.y+.06))
 assert.ok(notices()-before<=1)
 order(w,'walk',{x,y})
 advanceTicks(w,30)
 assert.ok(!pose(w).move.blocked&&Math.hypot(pose(w).x-x,pose(w).y-y)<=.03)
}
{
 const w=await fresh(),{x,y}=pose(w)
 excavate(w,{x,y:y+.17},8,.17)
 order(w,'walk',{x,y:y+.4})
 advanceTicks(w,30)
 assert.ok(pose(w).fallen&&pose(w).suit.damage>0)
}
{
 // Parked and moving machines share the ordinary suit's contact rules.
 const w=await fresh(),e=pose(w),rover=w.rovers[0]
 Object.assign(rover,{x:e.x,y:e.y+1.04,v:0,w:0,dig:null,loading:false})
 order(w,'pace',{x:0,y:1,speed:1.8})
 assert.equal(walkSuit(w,e,.9,0,1/30),'')
 assert.ok(e.move.blocked&&!e.fallen)
 rover.v=-.1
 assert.equal(walkSuit(w,e,.9,0,1/30),'blocked')
 assert.ok(e.fallen&&e.machineHit&&e.suit.damage>=.75)
}
{
 // The same narrow switchback and upper floor opening as tests/eva.
 const w=await fresh(),e=pose(w),x=67,z=ground(x,-30,w)+.12
 w.buildings=[{kind:'floor',x,y:-30,z,rot:0,level:0},
  {kind:'floor',x,y:-30,z:z+3,rot:0,level:1,hole:true},
  {kind:'stairs',x,y:-30,z,rot:0,level:0}]
 Object.assign(e,{x:x-.4,y:-30.7,z})
 for(const [y,h] of [[-29.3,z+3],[-30.7,z]]){
  order(w,'walk',{x:e.x,y})
  for(let i=0;i<90&&e.move.y;i++)assert.equal(walkSuit(w,e,.9,0,1/30),'')
  near(e.z,h)
  assert.ok(!e.fallen&&Math.abs(e.y-y)<=.03)
 }
}
{
 const w=await debugWorld(init({tier:'heavy',items:{}})),{x,y}=pose(w)
 order(w,'speed',3)
 order(w,'pace',{x:1,y:0,speed:1.8})
 advanceTicks(w,30)
 near(pose(w).x-x,5.4)
 order(w,'walk',{x,y})
 advanceTicks(w,30)
 near(pose(w).x-x,2.9) // A position target keeps its physical limit at ×3.
 order(w,'warp',{x,y,z:ground(x,y,w)})
 advanceTicks(w,30)
 near(pose(w).x,x)
 assert.deepEqual(pose(w).move,{x:0,y:0})
 w.buildings.push({kind:'wall',level:0,rot:0,x,y:y+2,z:pose(w).z})
 order(w,'pace',{x:0,y:1,speed:1.8})
 advanceTicks(w,30)
 const p=pose(w)
 assert.ok(p.move.blocked&&p.y<=y+.79&&p.y>y+.73)
 assert.ok(stepSite(w,p,p.x,p.y)&&!stepSite(w,p,p.x,p.y+.06))
}

// Deliver the newest target when a tick is due, as in first-person play.
// A variable display interval can span two calculation ticks.
async function travel(kind,frames){
 const w=await fresh(),from=pose(w),{x,y,suit}=from
 let t=0,tick=0
 for(let i=0;t<6;i++){
  t=Math.min(6,t+1/frames[i%frames.length])
  const due=Math.floor(t*30+1e-9)-tick
  if(!due)continue
  if(kind==='pace')order(w,'pace',{x:0,y:1,speed:.9})
  else{
   const goal=y+Math.min(.9*t,5),e=pose(w)
   if(e.move.kind||goal-e.y>=.12)order(w,'walk',{x,y:goal,speed:.9*t<5?.9:0})
  }
  advanceTicks(w,due)
  tick+=due
 }
 const end=pose(w)
 assert.ok(!end.fallen&&end.y-y>4.9)
 if(kind==='walk')near(end.y-y,5,.03)
 return [end.y,...['oxygen','kwh','water'].map(k=>suit[k]-end.suit[k])]
}
for(const kind of ['walk','pace']){
 const runs=[]
 for(const frames of [[72],[80],[90],[60,97,77,24,81,70,93,110]])runs.push(await travel(kind,frames))
 const spread=runs[0].map((v,i)=>{
  const a=runs.map(r=>r[i])
  return (Math.max(...a)-Math.min(...a))/(i?Math.min(...a):1)
 })
 assert.ok(spread.every(d=>d<=.01),kind+' '+spread)
 console.log(kind,'spread in metres and consumption %',spread[0],100*Math.max(...spread.slice(1)))
}
{
 // A ten-minute, 1 m radius circuit outside the trial base. Include
 // the rest of the operating base when measuring the uncompressed save.
 const w=await fresh(),b=pose(w)
 const snap=()=>Buffer.byteLength(missionText(w,{}))
 const initial=snap(),count=b.trail.length,bytes=JSON.stringify(b.trail).length
 const path=[]
 for(let i=1;i<=18000;i++){
  const a=i*.9/30,x=b.x+Math.sin(a),y=b.y+Math.cos(a)-1
  const e=pose(w)
  if(e.move.kind||Math.hypot(e.x-x,e.y-y)>=.12)order(w,'walk',{x,y,speed:.9})
  advanceTicks(w,1)
  const p=pose(w)
  assert.ok(!p.move.blocked&&!p.fallen)
  path.push({x:p.x,y:p.y,z:p.z})
 }
 stop(w)
 const trail=pose(w).trail
 console.log('600 s walk ·',pose(w).distance-b.distance,'m · trail +',trail.length-count,
  'points, +',JSON.stringify(trail).length-bytes,'bytes · save',initial,'→',snap(),'bytes')
 assert.ok(trail.length-count<1500)
 // Match consecutive retained endpoints to the exact traversal, including
 // repeated passes through the same ground, then bound each chord error.
 let i=0
 for(let k=count;k<trail.length;k++){
  const a=trail[k-1],b=trail[k],dx=b.x-a.x,dy=b.y-a.y
  for(;;){
   const p=path[i++]
   if(p.x===b.x&&p.y===b.y)break
   const u=p.x-a.x,v=p.y-a.y,t=Math.max(0,Math.min(1,(u*dx+v*dy)/(dx*dx+dy*dy)))
   assert.ok(Math.hypot(u-dx*t,v-dy*t)<=.05)
  }
 }
 assert.equal(i,path.length)
 const restored=restorePower(JSON.parse(missionText(w,{})))
 order(restored,'return')
 const e=pose(restored)
 for(let j=0;e.route.length&&j<30000;j++)assert.equal(walkSuit(restored,e,.9,.2,1/30),'')
 assert.equal(e.route.length,0)
 assert.ok(Math.hypot(e.x-trail[0].x,e.y-trail[0].y)<1e-7)
}
console.log('PASS 86 · EVA targets, pace, contact, costs, controls and trail')
