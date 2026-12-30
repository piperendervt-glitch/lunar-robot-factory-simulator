import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,Vector3,WebGLRenderTarget} from 'three'
import {adapt,visitField,visitAim,visitAdapt,meterSize} from '../src/exposure.mjs'
import {sensor} from '../src/sensor.mjs'
import {headsetPictures} from '../src/vr-demo.mjs'

const [w,h]=meterSize,card=new Uint8Array(4*w*h)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,[a,b])
// Bright and dark patches of equal solid angle, changing only the
// fraction under the fixation weight. Black sky gets zero weight.
function fill(b,weight=48){
 for(let i=0;i<card.length;i+=4){
  card[i]=b;card[i+2]=weight;card[i+3]=255
 }
}
fill(94)
for(let i=0;i<card.length;i+=48)card[i]=244
const shadow=visitField(card,1)
near(shadow.shade,1-1/12)
near(shadow.field,1)
near(visitAim(4,1,shadow.field,12),7)
near(visitAim(11.5,1,shadow.field,12),14.5)
fill(94,27)
assert.ok(visitField(card,1).field<.05)
fill(94,41)
near(visitField(card,1).field,1)
near(visitAim(4,2,shadow.field,9),9)
fill(212)
for(let i=0;i<card.length;i+=40)card[i]=10
near(visitField(card,1).field,0)
near(visitAim(4,1,0,12),4)
fill(0,0)
near(visitField(card,1).field,0)
near(visitField(card,2).field,1)
near(visitField(card,1,{key:12}).indoor,Math.log2(.18*136000/12))
fill(196,15)
near(visitField(card,2).field,0)
fill(196,4)
assert.ok(visitField(card,2).field>0&&visitField(card,2).field<1)
for(const mode of [1,2]){
 const tau=mode===1?1.45:.56
 near(visitAdapt(0,1,tau,1,mode),1-Math.exp(-1))
 near(visitAdapt(1,0,.16,1,mode),Math.exp(-1))
 for(const rate of [24,72,90,120]){
  let ev=0
  for(let i=0;i<rate*5;i++)ev=visitAdapt(ev,1,1/rate,1,mode)
  near(ev,1-Math.exp(-5/tau))
 }
}
near(visitAdapt(0,4,.5,1,0),adapt(0,4,.5))
// Exercise the real left/right draw path with deliberately conflicting
// cards. Only one reading and one adaptation step are allowed per pair.
const was=globalThis.__QA__,old=globalThis.visitMeter
globalThis.__QA__=true
try{
 const scene=new Scene(),camera=new PerspectiveCamera(80,1,.05,13000),beam=new Vector3(0,0,-1)
 Object.assign(scene.userData,{lunarGround:true,lensHood:true,meterEntry:true})
 camera.userData.maxFilmGain=2896
 const session=new EventTarget(),target=new WebGLRenderTarget(3302,1766)
 let reads=0,gain,axis
 const renderer={xr:{isPresenting:true,getSession:()=>session},capabilities:{maxSamples:4},
  setRenderTarget(){},initRenderTarget(){},
  readRenderTargetPixels(rt,x,y,width,height,dst){reads++;dst.set(card)},
  render(m){const u=m.material?.uniforms;if(u?.gain){gain=u.gain.value;axis=u.windowAxis.value}}}
 const detector=sensor(renderer)
 const u={walker:{},frame:{},graphics:headsetPictures.smooth('visit')}
 const eye=i=>detector.draw(scene,camera,beam,1,1/144,u,true,
  {eye:i,target,x:i*1651,y:0,width:1651,height:1766,sceneScale:1,aa:4})
 fill(212)
 const initial=eye(0).ev
 near(eye(1).ev,initial)
 assert.equal(reads,1)
 scene.userData.meterEntry=false
 let exposure=initial
 for(let i=0;i<72;i++){
  fill(96)
  const left=eye(0),before=gain
  fill(240)
  const right=eye(1)
  near(left.ev,right.ev)
  near(before,gain)
  exposure=visitAdapt(exposure,Math.log2(2896/6)+3,1/72,1,1)
  near(right.ev,exposure)
 }
 assert.equal(reads,73)
 u.frame.arrival={chair:{yaw:1}}
 fill(125,0)
 near(eye(0).ev,11.4-Math.log2(6))
 near(eye(1).ev,11.4-Math.log2(6))
 near(axis,0)
 camera.up.set(0,0,1)
 camera.lookAt(Math.cos(1),Math.sin(1),-.28)
 camera.updateMatrixWorld()
 fill(213)
 const daylight=eye(0)
 near(axis,1)
 assert.ok(daylight.ev<11.4-Math.log2(6))
 near(eye(1).ev,daylight.ev)
 session.dispatchEvent(new Event('end'))
}finally{
 if(was===undefined)delete globalThis.__QA__;else globalThis.__QA__=was
 if(old===undefined)delete globalThis.visitMeter;else globalThis.visitMeter=old
}
console.log('PASS visit shadow and window fields, two adaptation rates, one setting per stereo pair')
