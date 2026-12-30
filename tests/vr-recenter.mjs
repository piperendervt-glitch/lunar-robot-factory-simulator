import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Scene,Matrix4,Vector3,Quaternion,Euler,PerspectiveCamera} from 'three'
import {sampleWalk,finishWalk,walkOrder} from '../src/vr-walk.mjs'
import {vrOptions,walkOptions} from '../src/vr-options.mjs'
import {moonWalk,seatPose} from '../src/trial-walk.mjs'
import {helmetView} from '../src/helmet.mjs'
import {playLog} from '../src/play-log.mjs'
import {readLog} from '../src/play-lines.mjs'
import {cut,filtered} from '../tools/film-sample.mjs'

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
const point=(a,b)=>a.forEach((x,i)=>near(x,b[i]))
const hash=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex')
const noop=()=>{}
const modes=['stick','room','arms','feet']
const saved=['document','location','fetch','window','fakeHeadset','lab','replayVisit'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
const original={...vrOptions}
const text=[],buttons=new Set()
const ctx={measureText:t=>({width:t.length*26}),fillText:t=>text.push(t),clearRect:noop,
 save:noop,restore:noop,beginPath:noop,roundRect:noop,fill:noop,stroke:noop}
const doc={body:{append:b=>buttons.add(b)},createElement:tag=>tag==='button'?
 {remove(){buttons.delete(this)},click(){this.onclick()}}:{getContext:()=>ctx}}

function headset({mode='stick',y=1.65,z=2.4,ja=true,support=()=>z}={}){
 vrOptions.mode=mode
 const walk=moonWalk({support,solid:()=>false}),{w,e}=walk
 Object.assign(e,{x:4,y:-8,z,part:'sample'})
 const v={ja,stable:true,debug:{align:noop,frame:noop}},u={helmet:v,az:.48}
 const session=Object.assign(new EventTarget(),{visibilityState:'visible',updateRenderState:noop})
 const local=new EventTarget(),p=new Vector3(.12,y,.3),q=new Quaternion()
 const turn=(a,pitch=.12,roll=-.06)=>q.setFromEuler(new Euler(pitch,a,roll,'YXZ'))
 turn(.23)
 const cam=new PerspectiveCamera(75,1,.05,100)
 const sources=session.inputSources=['left','right'].map((handedness,i)=>({
  handedness,gamepad:{axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false}))},
  gripSpace:{x:i?.21:-.21,y:-.31,z:-.25}}))
 const button=sources[0].gamepad.buttons[3]
 const transform=position=>({position,orientation:q,matrix:new Matrix4().makeRotationFromQuaternion(q).setPosition(position).elements})
 const frame={session,getViewerPose:()=>frame.missing?null:{transform:transform(p.clone()),
  views:['left','right'].map((eye,i)=>({eye,projectionMatrix:cam.projectionMatrix.elements,
   transform:transform(new Vector3(i?.033:-.031,.002,.006).applyQuaternion(q).add(p))}))},
  getPose:g=>({transform:transform(p.clone().add(g))})}
 const xr={isPresenting:true,getFrame:()=>frame,getReferenceSpace:()=>local,
  getCamera:()=>({cameras:[0,1].map(()=>({viewport:{x:0,y:0,z:1,w:1}}))})}
 const helmet=helmetView(new Scene(),{xr,shadowMap:{},getRenderTarget:noop,setRenderTarget:noop,render:noop})
 function tick(now){
  sampleWalk(u,w,frame,local,now)
  if(!v.gait)return
  if(e.phase!=='seat')finishWalk(u,w,1)
  return v.tracking.eye
 }
 // Both final camera positions sent to the renderer. No GPU is required.
 function eyes(seat){
  const views=[]
  helmet.step(w,u,1/90)
  cam.position.copy(seat?new Vector3(...seat.eye):helmet.position(w,u))
  helmet.draw(u,cam,c=>views.push(c.clone()))
  assert.equal(views.length,2)
  near(views[0].position.distanceTo(views[1].position),.064)
  const direction=views[0].getWorldDirection(new Vector3())
  near(direction.z,new Vector3(0,0,-1).applyQuaternion(q).y)
  if(Math.abs(direction.z)<.99999)near(Math.sin(Math.atan2(-direction.x,direction.y)-u.az-v.yaw),0)
  return views[0].position.add(views[1].position).multiplyScalar(.5).toArray()
 }
 const visibility=state=>{session.visibilityState=state;session.dispatchEvent(new Event('visibilitychange'))}
 const pc=()=>{assert.equal(buttons.size,1);return [...buttons][0]}
 const end=()=>{session.dispatchEvent(new Event('end'));assert.equal(buttons.size,0)}
 return {e,w,p,q,u,v,button,tick,eyes,session,sources,frame,local,turn,visibility,pc,end,walk}
}

try{
 globalThis.document=doc
 let count=0
 for(const mode of modes)for(const route of ['reset','stick','pc'])for(const [y,to] of [[1.65,1.2],[1.2,1.65],[.8,1.65]]){
  const ja=y!==1.2
  const {e,w,p,u,v,button,tick,eyes,local,turn,pc,end}=headset({mode,y,ja})
  const before=hash(w),target=[e.x,e.y,e.z+1.57]
  tick(0);p.y=to;tick(100)
  const s=v.tracking
  for(let i=200;i<=600;i+=100)tick(i)
  assert.equal(s.applied,'start');assert.equal(s.recenters,1)
  point(eyes(),target)
  p.y-=.2;p.x+=.08;turn(.44)
  tick(700);assert.ok(eyes()[2]<target[2]-.15)
  const heading=u.az+v.yaw
  if(route==='reset'){
   local.dispatchEvent(new Event('reset'))
   p.set(-.42,-.16,.58);turn(-.7)
  }else if(route==='pc'){
   assert.equal(pc().textContent,ja?'視点を合わせ直す':'Recenter view')
   pc().click()
  }else{
   button.pressed=true
   for(let i=800;i<1800;i+=100)tick(i)
   tick(1799);assert.equal(s.recenters,1)
  }
  const t=route==='stick'?1800:800
  tick(t)
  assert.equal(s.applied,route)
  for(let i=0;i<=12;i++){
   if(i)tick(t+i*100)
   assert.equal(s.recenters,2)
   point(eyes(),target)
   near(u.az+v.body,heading);near(u.az+v.yaw,heading)
   assert.equal(hash(w),before)
   assert.ok(!walkOrder(v,e,u.az))
  }
  button.pressed=false;tick(t+1300)
  assert.equal(vrOptions.mode,mode)
  const html=walkOptions({D:(en,jp)=>ja?jp:en,button:()=>''})
  assert.ok(html.includes(ja?'視点がずれたら、左スティックを1秒押し込む':'hold the left stick down for 1 second'))
  end();count++
 }
 assert.equal(count,36)
 for(const t of ['視点がずれたら、左スティックを1秒押し込む','視点を合わせ直しました','View recentered'])assert.ok(text.includes(t))
 console.log('PASS 36 recenter combinations · stereo cameras, heading, walking orders and world hashes')

 for(const [y,z,expected] of [[.8,0,.77],[1.2,0,.37],[1.65,0,-.08],[0,0,1.57],[-.2,0,1.77],[1.2,2.4,2.77]]){
  const {tick,v,pc,end}=headset({y,z})
  tick(0);pc().click();const eye=tick(50)
  near(v.tracking.origin.z,expected);near(eye.z,z+1.57)
  console.log('Y, foot, origin, eye',y,z,v.tracking.origin.z,eye.z)
  end()
 }

 {
  const {tick,pc,v,frame,end}=headset()
  frame.missing=true;tick(0);pc().click();tick(800)
  assert.equal(v.tracking,undefined)
  frame.missing=false;tick(900)
  assert.equal(v.tracking.applied,'pc')
  for(let i=1000;i<=1800;i+=100)tick(i)
  assert.equal(v.tracking.recenters,1)
  end()
 }
 for(const reason of ['disconnect','missing','throw','menu','hidden','panel','gap']){
  const {tick,p,session,sources,frame,button,visibility,v,pc,end}=headset()
  tick(0);pc().click();tick(100)
  const s=v.tracking
  p.y-=.22;button.pressed=true;const crouch=tick(200).z
  tick(400)
  if(reason==='disconnect'){session.inputSources=[];tick(500);session.inputSources=sources}
  if(reason==='missing'){frame.missing=true;tick(500);frame.missing=false}
  if(reason==='throw')session.dispatchEvent(new Event('trackinglost'))
  if(reason==='panel'){v.panel={};tick(500);v.panel=null}
  if(reason==='menu'||reason==='hidden'){
   visibility(reason==='menu'?'visible-blurred':'hidden');visibility('visible')
  }
  const resume=reason==='gap'?1200:600
  near(tick(resume).z,crouch)
  for(let i=1;i<=14;i++)tick(resume+100*i)
  button.pressed=false;const after=tick(resume+1500)
  assert.equal(vrOptions.mode,'stick')
  assert.equal(s.recenters,reason==='hidden'?2:1)
  near(after.z,reason==='hidden'?2.4+1.57:crouch)
  end()
 }
 {
  const {tick,button,v,local,pc,turn,u,end}=headset()
  tick(0);tick(200);tick(400)
  local.dispatchEvent(new Event('reset'));pc().click();tick(500)
  assert.equal(v.tracking.applied,'reset')
  for(let i=600;i<1600;i+=100){button.pressed=true;tick(i)}
  button.pressed=false;tick(1599)
  assert.equal(vrOptions.mode,'room')
  const az=u.az+v.yaw
  for(const pitch of [-Math.PI/2,Math.PI/2]){
   turn(-1.3,pitch);pc().click();tick(1700+50*pitch)
   near(u.az+v.body,az)
  }
  assert.equal(v.tracking.recenters,3)
  end()
 }
 {
  const {tick,p,v,end}=headset()
  for(let i=0;i<=3000;i+=100){p.x+=.04;tick(i)}
  assert.equal(v.tracking.applied,'start')
  end()
 }
 for(const mode of modes){
  let floor=0
  const {tick,p,e,v,pc,end}=headset({mode,z:0,support:()=>floor})
  tick(0);pc().click();tick(100)
  p.x+=.08
  for(const z of [.04,.12,.259,.26,.261,null,3,-3]){
   floor=z;tick(150)
   near(v.tracking.ground,mode==='stick'||z===null||Math.abs(z)>.26?0:z)
  }
  // Feet cross the kerb after the head. No further head motion.
  e.z=floor=.31;tick(200)
  near(v.tracking.ground,.31)
  for(let i=1;i<=9;i++){p.y-=.2;assert.ok(tick(200+50*i).z-e.z>.30)}
  e.fallen=true;pc().click();near(tick(700).z-e.z,.65)
  p.y-=.2;tick(750);p.y-=.2;assert.ok(tick(800).z-e.z>.30)
  end()
 }
 {
  const {tick,p,e,v,pc,end}=headset({mode:'room',z:0,support:x=>(x-4)*.25})
  tick(0);pc().click();tick(100)
  for(let i=1;i<=8;i++){
   p.x+=.04
   const eye=tick(100+i*50)
   near(eye.z,1.57+(eye.x-e.x)*.25)
  }
  near(v.tracking.recenters,1);end()
 }
 for(const route of ['reset','stick']){
  const {tick,p,u,v,walk,local,button,turn,eyes,end}=headset()
  walk.sit();tick(0)
  const rear=[10,-5,2]
  seatPose(v,rear,u.az)
  p.y-=.2;tick(100)
  near(seatPose(v,rear,u.az).eye[2],1.8)
  const heading=u.az+v.yaw
  if(route==='reset'){turn(-.9);local.dispatchEvent(new Event('reset'));tick(200)}
  else{
   button.pressed=true
   for(let t=200;t<=1200;t+=100)tick(t)
  }
  assert.equal(v.tracking.applied,route)
  near(u.az+v.yaw,heading)
  point(eyes(seatPose(v,rear,u.az)),rear)
  end()
 }
 for(const mode of modes){
  const {tick,p,u,v,walk,pc,eyes,end}=headset({mode})
  tick(0);walk.sit();tick(100)
  const rear=[5,-2,3]
  seatPose(v,rear,u.az)
  p.x+=.1;p.y-=.2;tick(200)
  near(seatPose(v,rear,u.az).eye[2],2.8)
  pc().click()
  for(let i=0;i<10;i++){
   tick(300+i*50)
   rear[0]+=.1;rear[2]-=.03;u.az+=.04
   const hands=seatPose(v,rear,u.az)
   point(eyes(hands),rear)
   for(const side of ['left','right']){
    const dx=side==='left'?-.21:.21,c=Math.cos(u.az),s=Math.sin(u.az)
    point(hands[side],[rear[0]+c*dx-s*.25,rear[1]+s*dx+c*.25,rear[2]-.31])
   }
  }
  walk.put(u,{x:2,y:3,z:2.4});tick(850)
  point(eyes(),[2,3,3.97]);assert.equal(v.seat,null)
  end()
 }
 console.log('PASS hold boundaries, tracking gaps, hidden return, timing, support, fall and moving seats')
 {
  // The head peeks over a low step. Switching to stick must discard
  // this local height even though the step was below the cliff limit.
  const {tick,p,v,button,pc,end}=headset({mode:'feet',z:0,support:x=>x>4.04?.20:0})
  tick(0);pc().click();tick(50)
  p.x+=.08;tick(100);near(v.tracking.ground,.20)
  button.pressed=true;tick(150);button.pressed=false;tick(200)
  assert.equal(vrOptions.mode,'stick')
  p.x-=.08
  near(tick(250).z,1.57);near(v.tracking.ground,0)
  end()
 }
 {
  // Simulate a 4 cm command between input and display, at 1/4 tick.
  // A leftover stride would put the viewer 3 cm behind the suit.
  const {tick,u,w,v,e,pc,frame,local,sources,eyes,end}=headset()
  tick(0);eyes();pc().click()
  sources[0].gamepad.axes[3]=-1
  sampleWalk(u,w,frame,local,50)
  w.t+=1/30;e.y+=.04;e.distance+=.04
  // The normal status read updates the visitor oxygen, water and charge
  // for the new tick. Compare both sides at that same simulation time.
  w.status()
  const after=hash(w)
  finishWalk(u,w,u.walkFraction=.25)
  point(eyes(),[e.x,e.y,e.z+1.57])
  near(v.tracking.lastPose.y,e.y)
  assert.equal(hash(w),after)
  tick(60);point(eyes(),[e.x,e.y,e.z+1.57])
  end()
 }
 // In-memory recording only. Play the real reader against the same
 // sampleWalk adapter. The old raw reset used to preserve the lean.
 {
  let recording='',finish
  const savedLog=new Promise(done=>{finish=done})
  globalThis.location={protocol:'http:'}
  globalThis.fetch=async(url,data)=>{
   if(url==='/record/')return {ok:true,json:()=>({folder:'mock'})}
   recording+=new TextDecoder().decode(data.body)
   return {ok:true,json:()=>({size:data.body.length})}
  }
  const recorder=playLog({D:en=>en},noop,finish)
  recorder.mic.open=noop
  await recorder.arm()
  assert.ok(recorder.begin({visit:'tour'}))
  const a=headset()
  const world=({x,y,z},az)=>[x,y,z,az,0,4,-8,2.4,0,0]
  for(let i=0;i<28;i++){
   if(i===7)a.p.y-=.15
   if(i===8)a.pc().click()
   if(i===9)a.p.x+=.05
   if(i===10)a.local.dispatchEvent(new Event('reset'))
   a.button.pressed=i>=11&&i<=24
   if(i===16)a.p.y-=.12
   if(i===25){
    a.frame.missing=true;a.tick(2450);a.frame.missing=false
    a.p.x+=.10
   }
   if(i===27){
    a.session.dispatchEvent(new Event('trackinglost'));a.p.y+=.10
   }
   const eye=a.tick(i*100)
   recorder.picture({now:i*100,dt:.1,frame:a.frame,space:a.local,choice:vrOptions,
    world:world(eye,a.u.az),recenter:a.v.tracking.applied,resumed:a.v.tracking.resumed})
  }
  recorder.end();await savedLog;a.end()
  const log=readLog(recording)
  const applied=log.events.filter(e=>e.name==='recenter').map(e=>[e.now,e.data])
  assert.deepEqual(applied,[[500,'start'],[800,'pc'],[1000,'reset'],[2100,'stick']])
  assert.deepEqual(log.events.filter(e=>e.name==='tracking-resumed').map(e=>e.now),[2500,2700])
  assert.ok(cut(log.frames[24],log.frames[25]))
  assert.ok(cut(log.frames[7],log.frames[8]))
  near(filtered(log.frames,8,{position:100,rotation:100}).d.y,0)
  globalThis.window=globalThis
  await import('./play-replay.js')
  async function replay(log){
   const b=headset(),{u,session,local}=b,events=[]
   u.frame={}
   const T={u,log:{mark:noop},trial:{frame:{elapsed:0}},landing:false,vrOptions,
    follow:s=>{u.helmet.replayView=s?.recenter}}
   globalThis.lab={trial:T}
   const H=globalThis.fakeHeadset={session,local,step(){
    const p=H.pose()
    b.p.set(p.x,p.y,p.z);b.q.fromArray(p.q)
    const eye=b.tick(H.clock)
    u.frame.eye=[eye.x,eye.y,eye.z]
    if(b.v.tracking.applied)events.push([H.clock,b.v.tracking.applied])
    H.step=go
   }}
   const go=H.step
   const result=await replayVisit(log)
   assert.ok(result.off<1e-6,JSON.stringify(result))
   b.end()
   return events
  }
  assert.deepEqual(await replay(log),applied)
  const old=structuredClone(log)
  delete old.head.recenter
  old.frames=old.frames.slice(0,11)
  for(const [i,f] of old.frames.entries()){
   f.events=f.events.filter(e=>e.name!=='recenter')
   if(i>=7)f.world[2]=3.82
   if(i===10)f.world=old.frames[9].world
  }
  assert.deepEqual(await replay(old),[])
  console.log('PASS recorded frames, old and new replay and camera cuts')
 }
}finally{
 Object.assign(vrOptions,original)
 for(const [key,d] of saved)if(d)Object.defineProperty(globalThis,key,d);else delete globalThis[key]
}
