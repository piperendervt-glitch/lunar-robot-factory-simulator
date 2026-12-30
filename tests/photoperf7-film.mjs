// XR poses at non-integer picture times, independent of WebGL or a browser.
import assert from 'node:assert/strict'
import {Matrix4,PerspectiveCamera,Quaternion,Vector3} from 'three'
import {cut,filtered,offsets,sample,snapshot,vertical} from '../tools/film-sample.mjs'
import {clockOf} from '../src/play-lines.mjs'
import {soundtrack} from '../tools/film-sound.mjs'
import {hud,visorHud} from '../tools/film-visor.mjs'

const close=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b)
const point=(now,x,yaw=0,az=0)=>({
 now,world:[x,0,2,az],events:[],head:[x,0,0,0,Math.sin(yaw/2),0,Math.cos(yaw/2)]
})
const frames=[point(0,0),point(20,.10,.18),point(40,0)]
const raw={rotation:0,position:0},light={rotation:35,position:24}
const centre=filtered(frames,1,light)
close(centre.d.length(),.02)
close(centre.q.angleTo(filtered(frames,1,raw).q),Math.PI/60)
close(filtered(frames,1,raw).d.length(),0)
close(filtered(frames,1,{rotation:35,position:0}).d.length(),0)
close(filtered(frames,1,{rotation:0,position:24}).q.angleTo(filtered(frames,1,raw).q),0)
// The same pose written with the other quaternion sign.
const signs=[point(0,0,.05),point(12,0,.05),point(24,0,.05)]
signs[1].head=signs[1].head.map((x,i)=>i<3?x:-x)
close(filtered(signs,1,light).q.angleTo(filtered(signs,0,light).q),0)
assert(cut(frames[0],point(1,0,0,Math.PI/6)))
assert(cut(frames[0],{...frames[1],events:[{name:'room'}]}))
assert(cut(frames[0],point(400,0)))
assert(!cut(point(0,0,0,Math.PI-.01),point(20,0,0,-Math.PI+.01)))

function state(x,yaw,side){
 const pose=point(x*100,.01*x,x*Math.PI/3)
 const frame={eye:[x,1,2],elapsed:x,door:x,car:{x,yaw,at:Math.sin,line:[0,2]},
  arrival:{p:{x,z:20-x},inside:'cabin'}}
 const left=new Vector3(x,1.3,1.7)
 left.orientation=new Quaternion().fromArray(pose.head,3)
 const body={left,right:null,pose:{x,yaw,feet:[{x,y:side}]}}
 return snapshot({frame,az:0,hands:{right:[x,0,2]}},body,pose,filtered([pose],0,raw),[0,0,0])
}
const a=state(0,Math.PI-.01,1),b=state(1,-Math.PI+.01,1)
const before=JSON.stringify([a,b])
const mid=sample(a,b,.5)
close(mid.eye.x,.5)
close(mid.eye.y,1)
close(mid.eye.z,2)
close(mid.frame.arrival.p.z,19.5)
close(mid.frame.car.yaw,Math.PI)
close(mid.frame.car.at(Math.PI/2),1)
close(mid.frame.door,.5)
close(mid.frame.elapsed,.5)
close(mid.bearing,Math.PI/6)
close(mid.body.pose.feet[0].x,.5)
close(mid.body.left.x,.5)
close(mid.body.left.orientation.angleTo(a.body.left.orientation),Math.PI/6)
close(mid.hands.right[0],.5)
assert.equal(mid.body.eye,mid.eye)
assert.equal(JSON.stringify([a,b]),before)
b.f.arrival.inside='bridge'
close(sample(a,b,.95).eye.x,0)
close(sample(a,b,1).eye.x,1)
a.offset=[.005,.01,-.03]
const p=sample(a,a,0).eye
close(p.x,.005);close(p.y,1.03);close(p.z,2.01)
for(const h of [60,96,110])
 close(Math.tan(vertical(h)*Math.PI/360)*16/9,Math.tan(h*Math.PI/360))
for(const n of [1,2,3,16]){
 const all=[...offsets(n)]
 assert.equal(all.length,n*n)
 assert.equal(all.filter(o=>!o.hold).length,1)
 for(const axis of ['x','y']){
  assert(all.every(o=>Math.abs(o[axis])<.5))
  close(all.reduce((s,q)=>s+q[axis],0),0)
 }
}
// HUD sheets already carry a clock. Two real eyes followed by a grid
// of film projections must still advance the clock only once.
const helmet=Object.freeze({tracking:Object.freeze({dim:.9,time:1})})
const rig=new Matrix4().makeTranslation(1,2,3)
const pose={transform:{matrix:new Matrix4().makeTranslation(0,.3,-.2).elements}}
const lens=new PerspectiveCamera(vertical(96),16/9,.047,13000)
let ink=0,reads=0
const visor=visorHud({draw(renderer,cam,v,rig,pose,{first}){
 if(first)ink++
 if(cam!==lens){
  reads++
  assert.equal(v.tracking.dim,0)
  assert(cam.projectionMatrix.equals(lens.projectionMatrix))
  close(cam.position.x,1);close(cam.position.y,2.3);close(cam.position.z,2.8)
 }
}})
for(const first of [true,false])visor.draw(null,lens,helmet,rig,pose,{first})
for(const _ of offsets(3))hud(null,lens,helmet)
assert.equal(ink,1);assert.equal(reads,9)
assert.equal(helmet.tracking.dim,.9)
// The piecewise-linear clock exported to the voice resampler agrees
// with clockOf even if ticks are late or audio has gone missing.
const anchors=Array.from({length:70},(_,i)=>({sample:i*4800,now:700+100*i+(i%6)+30*(i>=50)}))
const clock=clockOf(anchors)
for(const [i,a] of anchors.slice(1).entries()){
 const l=anchors[i].sample,r=a.sample
 close(clock.sample((clock.at(l)+clock.at(r))/2),(l+r)/2)
}
// Four hours at ten anchors a second exceeds the argument limit of a
// single Math.max call. Include a late report followed by a punctual one.
{
 const n=4*3600*10
 const long=clockOf(Array.from({length:n},(_,i)=>({sample:i*4800,now:700+i*100+(i===n-2?13:0)})))
 assert.equal(long.latest,13);assert.equal(long.lost,0)
 close(long.at((n-2)*4800),700+(n-2)*100)
 close(long.sample(700+(n-2)*100)/48000,(n-2)/10)
}
// Test the offline scheduler with a one-shot, a loop and a delayed sound.
// Nothing in this test plays through an audio device.
const previous=new Map(['OfflineAudioContext','AudioContext','saveSound','__TRIAL_AUDIO__'].map(k=>[k,globalThis[k]]))
try{
 const starts=[]
 let bytes=0
 globalThis.__TRIAL_AUDIO__={touchdown:'AA=='}
 globalThis.saveSound=encoded=>{bytes+=Buffer.from(encoded,'base64').length}
 globalThis.OfflineAudioContext=class {
  constructor(n,length,rate){this.length=length;assert.equal(n,1);assert.equal(rate,48000)}
  async decodeAudioData(){return {duration:.5}}
  createBufferSource(){return {start:t=>starts.push(t)}}
  async startRendering(){return {getChannelData:()=>new Float32Array(this.length)}}
 }
 let ctx
 const sound={
  start(){ctx=new globalThis.AudioContext();ctx.createBufferSource().start()},
  update(){ctx.createBufferSource().start()},
  event(){setTimeout(()=>ctx.createBufferSource().start(),900)}
 }
 const audio=await soundtrack({sound},{volume:.65},1,24,24)
 sound.start()
 audio.tick(.2);sound.event()
 audio.tick(.45);sound.update()
 audio.tick(1.3)
 const trace=await audio.finish()
 assert.deepEqual(starts,[0,.45,1.1])
 assert.equal(trace.cues,3)
 assert.equal(bytes,4*48000)
}finally{
 for(const [name,value] of previous)if(value===undefined)delete globalThis[name];else globalThis[name]=value
}
console.log('ok photoperf7 film sampling, tracked body, lens, audio clock and offline scheduler')
