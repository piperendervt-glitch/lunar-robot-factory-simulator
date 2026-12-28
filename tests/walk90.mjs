import assert from 'node:assert/strict'
import {vrOptions,loadWalk,chooseWalk,walkOptions,stickSpeedOptions} from '../src/vr-options.mjs'
import {directionOrder,walkOrder,sampleWalk,finishWalk} from '../src/vr-walk.mjs'
import {walkEye} from '../src/vr-walk-view.mjs'
import {suitMotion} from '../src/suit-motion.mjs'
import {stride} from '../src/eva-physics.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {debugWorld} from '../src/debug-suit.mjs'
import {command,advanceTicks} from '../src/sim.mjs'

const saved={...vrOptions},normal=stride().speed
const near=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const send=(w,order)=>assert.equal(command(w,'eva',order),'')
const forward=(y=1)=>directionOrder(0,0,0,{forward:y})
const modes=['stick','room','arms','feet']
const stop=['move',{x:0,y:0}]
{
 const old={mode:'feet',gain:1.35,feetGain:1.55,haptics:false}
 const store={vrWalk:old},load=()=>loadWalk(k=>store[k],(k,v)=>store[k]=JSON.parse(JSON.stringify(v)))
 for(const stickSpeed of [undefined,null,'1.2',false,NaN,Infinity,-1,.4,2.1,1.23]){
  loadWalk(()=>({...old,stickSpeed}))
  assert.equal(vrOptions.stickSpeed,1)
  for(const key in old)assert.equal(vrOptions[key],old[key])
 }
 load()
 const change=step=>chooseWalk('vrWalk:stickSpeed:'+step)
 for(let i=0;i<7;i++)change(-1)
 assert.equal(vrOptions.stickSpeed,.5)
 for(let i=5;i<=20;i++){
  load()
  assert.equal(vrOptions.stickSpeed,i/10)
  assert.equal(vrOptions.feetGain,old.feetGain)
  change(1)
 }
 assert.equal(store.vrWalk.stickSpeed,2)
 for(const ja of [true,false]){
  const ui={D:(en,jp)=>ja?jp:en,button:(k,t,c,off)=>'<button id="'+k+'"'+(off?' disabled':'')+'>'+t+'</button>'}
  const html=stickSpeedOptions(ui)
  assert.ok(html.includes(ja?'2.0×　秒速 1.80 m':'2.0×　1.80 m/s'))
  assert.ok(html.includes('vrWalk:stickSpeed:1" disabled'))
  for(const mode of modes){
   chooseWalk('vrWalk:'+mode)
   assert.equal(walkOptions(ui).includes(html),mode==='stick')
  }
 }
 load()
 assert.equal(vrOptions.stickSpeed,2)
 change('reset')
 assert.equal(store.vrWalk.stickSpeed,1)
 assert.equal(store.vrWalk.mode,'feet')
 loadWalk(()=>({}))
}

// Execute both the pre-setting calculation and the input adapter on
// independent copies of the same mission, including release and yaw.
{
 const before=await startWorld('moonwalk'),after=await startWorld('moonwalk')
 for(const [x,y,angle,ticks] of [[0,1,0,20],[.37,.92,.6,11],[-1,1,-.25,9],[0,0,0,5],[.5,-.8,2,9]]){
  const norm=Math.max(1,Math.hypot(x,y)),a=Math.cos(angle)/norm,b=Math.sin(angle)/norm
  const original=x||y?['move',{x:x*a-y*b,y:x*b+y*a}]:stop
  const actual=directionOrder(angle,0,0,{across:x,forward:y})??stop
  assert.deepEqual(actual,original)
  send(before,original);send(after,actual)
  advanceTicks(before,ticks);advanceTicks(after,ticks)
  assert.ok(JSON.stringify(after)===JSON.stringify(before),'1× changed the world')
 }
}

for(const mode of modes){
 vrOptions.mode=mode
 const w=await debugWorld('moonwalk')
 for(const [scale,tilt,expected] of [[.5,1,.45],[1,1,.90],[1.5,.5,.675],[2,1,1.80]]){
  vrOptions.stickSpeed=scale
  const order=forward(tilt),y=w.crew.eva.y
  assert.equal(order[0],scale===1?'move':'pace')
  near(order[1].speed??normal*order[1].y,expected)
  send(w,order);advanceTicks(w,1)
  near((w.crew.eva.y-y)*30,expected)
  assert.deepEqual(directionOrder(0,0,1),['move',{x:0,y:1}])
  assert.deepEqual(directionOrder(0,0,1,{forward:0}),['move',{x:0,y:1}])
  assert.equal(forward(0),undefined)
 }
 const diagonal=directionOrder(Math.PI/2,0,0,{across:1,forward:1})[1]
 near(diagonal.x,-Math.SQRT1_2);near(diagonal.y,Math.SQRT1_2);near(diagonal.speed,1.8)
 const y=w.crew.eva.y
 send(w,['speed',3]);send(w,forward());advanceTicks(w,1)
 near((w.crew.eva.y-y)*30,5.4)
 // One frame per tick leaves a full 18 cm of carried motion to show.
 // Release must stop, but another real step must still move the feet.
 const e=w.crew.eva,eye={x:e.x,y},tail={x:0,y:e.y-y}
 const v={tracking:{eye,tail},gait:{physicalSpeed:0},stickWalking:true}
 assert.equal(walkOrder(v,e,0),undefined)
 if(mode!=='stick'){
  eye.x+=.15
  const [kind,target]=walkOrder(v,e,0)
  assert.equal(kind,'walk');near(target.x,eye.x);near(target.y,e.y)
 }
}

// Other continuous orders retain their own speeds at both extremes.
for(const mode of ['arms','room','feet']){
 vrOptions.mode=mode
 const other=scale=>{
  vrOptions.stickSpeed=scale
  const tracking={eye:{x:0,y:mode==='room'?.3:0},feet:{target:{x:0,y:.2}},manual:{},metres:.03,speed:.9}
  const gait={physicalSpeed:.8,yaw:0,armSpeed:mode==='arms'?.9:0}
  return walkOrder({tracking,gait},{x:0,y:0},0)
 }
 const order=other(1)
 assert.ok(order)
 for(const scale of [.5,2])assert.deepEqual(other(scale),order)
}
{
 const oxygen=[]
 for(const scale of [.5,1,2]){
  const w=await startWorld('moonwalk'),e=w.crew.eva
  vrOptions.stickSpeed=scale
  e.strain=.4-w.crew.people.find(p=>p.id===e.person).fatigue
  e.exertion=.4;e.sample=1;e.part={kg:19}
  const {y,suit}=e
  send(w,forward());advanceTicks(w,1)
  const end=w.crew.eva
  // move uses the exertion at tick end, pace bills after travelling.
  near((end.y-y)*30,stride(scale===1?end.exertion:.4,20).speed*scale)
  oxygen.push(suit.oxygen-end.suit.oxygen)
 }
 assert.ok(oxygen[0]>0&&oxygen[0]<oxygen[1]&&oxygen[1]<oxygen[2])
}

// No input or tracking reset between speeds. Check every display sample
// across 30 Hz tick boundaries, including the last interpolated step.
{
 const w=await debugWorld('moonwalk'),motion=suitMotion(),v={},u={az:0,helmet:v}
 const {x,y,z}=w.crew.eva
 for(let i=0;i<4;i++)w.buildings.push({kind:'floor',x,y:y+2*i,z,rot:0,level:0})
 const gamepad={axes:[0,0,0,-1],buttons:[]}
 const session={inputSources:[{handedness:'left',gamepad}],updateRenderState(){}}
 const transform={position:{x:0,y:1.6,z:0},orientation:{x:0,y:0,z:0,w:1}}
 const frame={session,getViewerPose:()=>({transform})}
 vrOptions.mode='stick'
 let i=0,last,prior=0,peak=0,contacts=0
 for(const scale of [.5,2,1,1.5,0]){
  if(scale)vrOptions.stickSpeed=scale
  else gamepad.axes[3]=0
  for(let j=0;j<90;j++,i++){
   sampleWalk(u,w,frame,{},1000*i/90)
   u.walkFraction=i%3/3
   if(i&&i%3===0){
    const order=directionOrder(0,0,0,v.tracking)
    v.stickWalking=!!order
    if(!j||i===3)send(w,order??stop)
    advanceTicks(w,1)
   }
   finishWalk(u,w,u.walkFraction)
   const {pose}=motion(w,u,1/90,true),eye=walkEye(v,{bob:0})
   near(pose.y,eye.y)
   const bob=eye.z-v.tracking.eye.z
   peak=Math.max(peak,Math.abs(bob))
   contacts+=pose.landings.length
   if(last){
    const active=j>0?scale:prior
    near(eye.y-last.y,i<=3?0:normal*active/90)
    assert.ok(Math.abs(eye.z-last.z)<=.5/90+1e-8)
   }
   last=eye
  }
  prior=scale
 }
 assert.ok(peak>.01&&contacts>=6)
 near(last.y,w.crew.eva.y)
 near(last.z,z+1.57)
}
Object.assign(vrOptions,saved)
console.log('PASS 90 · VR stick speeds, saved options, 1× commands and JSON, four modes, costs, 3× and continuous steps')
