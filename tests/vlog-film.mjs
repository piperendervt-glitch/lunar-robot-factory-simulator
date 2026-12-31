// Offline Vlog pass, using the production cues and real grip layout.
// No microphone, output audio device, headset, or browser is opened.
import assert from 'node:assert/strict'
import {Quaternion,Vector3} from 'three'
import {controllerPose} from '../src/suit-fingers.mjs'
import {filtered,snapshot,sample} from '../tools/film-sample.mjs'
import {effectFiles,soundtrack} from '../tools/film-sound.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b)
function gripPoint(v){
 const q=new Quaternion().setFromAxisAngle(new Vector3(0,1,0),.8*v)
 const point={now:20*v,events:[],world:[0,0,0,0],head:[0,0,0,...q.toArray()]}
 const buttons=[{value:v,touched:true},{value:v},{touched:!!v}]
 const control=controllerPose({left:{buttons},grips:{left:{orientation:q}}},'left',0)
 const left=Object.assign(new Vector3(.1*v,0,0),control)
 const frame={eye:[0,0,0],elapsed:0}
 return snapshot({frame,az:0,hands:{controllers:{left:control}}},
  {pose:{yaw:0},left},point,filtered([point],0,{position:0,rotation:0}),[0,0,0])
}
const a=gripPoint(0),b=gripPoint(1),mid=sample(a,b,.5)
for(const hand of [mid.body.left,mid.hands.controllers.left]){
 assert.equal(hand.fingers.length,5)
 for(let i=0;i<5;i++)close(hand.fingers[i],.5*(a.body.left.fingers[i]+b.body.left.fingers[i]))
 close(hand.orientation.angleTo(a.body.left.orientation),.4)
}
close(mid.body.left.x,.05)
close(mid.local.angleTo(a.head.q),.4)
assert.deepEqual(sample(a,b,1).body.left.fingers,b.body.left.fingers)
b.point.events=[{name:'recenter'}]
assert.deepEqual(sample(a,b,.99).body.left.fingers,a.body.left.fingers)

const old=new Map(['OfflineAudioContext','AudioContext','saveSound','__TRIAL_AUDIO__','speechSynthesis'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
try{
 const files={touchdown:'AQ==',lock:'Ag==',doors:'Aw==',belt:'BA==',sit:'BQ==',
  'ja/lock-start':'Bg==','en/lock-start':'Bw==','ja/shuttle-start':'CA==',contact:'CQ==',music:'Cg==',unknown:'Cw=='}
 assert.deepEqual(Object.keys(effectFiles(files)),['touchdown','lock','doors','belt','sit'])
 const decoded=[],played=[]
 let bytes=0
 function forbidden(){throw Error('Unexpected speech or live audio')}
 const node=()=>({
  connect(n){return n},disconnect(){},gain:{setTargetAtTime(){}},frequency:{setTargetAtTime(){}},
  start(t){played.push([this.buffer.code,t])},stop(){}
 })
 globalThis.AudioContext=forbidden
 globalThis.speechSynthesis={getVoices:forbidden,speak:forbidden}
 globalThis.__TRIAL_AUDIO__=files
 globalThis.OfflineAudioContext=class {
  constructor(ch,n,rate){this.n=n;assert.equal(ch,1);assert.equal(n,96000);assert.equal(rate,48000)}
  createGain=node
  createBiquadFilter=node
  createBufferSource=node
  async decodeAudioData(raw){
   const code=new Uint8Array(raw)[0]
   decoded.push(code)
   return {code,duration:.15}
  }
  async startRendering(){return {getChannelData:()=>new Float32Array(this.n)}}
 }
 globalThis.saveSound=encoded=>{bytes+=Buffer.from(encoded,'base64').length}
 const sound={start:forbidden,say:forbidden,update:forbidden,event:forbidden,stop:forbidden}
 const bus=await soundtrack({sound},{ja:true,volume:.65},1,30,30,true)
 sound.start()
 await Promise.resolve()
 sound.say('lock-start','ja')
 sound.event({type:'say',id:'lock-start'})
 sound.event({type:'chair'})
 const update=()=>sound.update({dt:.1,stage:'lock',frame:{},room:'lock',pressure:1,bare:false})
 update()
 bus.tick(.25);sound.event({type:'doors'})
 bus.tick(.5);sound.event({type:'belt'})
 bus.tick(1.6);update()
 const summary=await bus.finish()
 assert.deepEqual(decoded,[1,2,3,4,5])
 assert.deepEqual(played,[[2,0],[3,.25],[5,.5],[4,1.4]])
 assert.equal(summary.effectsOnly,true)
 assert.equal(summary.cues,4)
 assert.equal(bytes,48000*4)
 sound.stop()
}finally{
 for(const [name,descriptor] of old)if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]
}
console.log('PASS Vlog raw HMD, seated and walking gloves, reset cuts, effects-only audio and seek')
