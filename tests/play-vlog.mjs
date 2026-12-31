// One isolated page as served by --visit --vlog. Even querying the device
// list would be a failure. No WebGL context, microphone or browser needed.
import assert from 'node:assert/strict'
import {readLog,padOf} from '../src/play-lines.mjs'
globalThis.document={querySelector:s=>s==='meta[name="lunar-vlog"]'?{content:'on'}:null}
Object.defineProperty(globalThis,'navigator',{value:{get mediaDevices(){assert.fail('Vlog touched media devices')}}})
globalThis.location={protocol:'http:'}
const {suitBreath,breathModes}=await import('../src/breath.mjs')
const {playLog}=await import('../src/play-log.mjs')
assert.ok(!breathModes.includes('mic'))
const breath=suitBreath()
await breath.set('mic')
assert.equal(breath.state.mode,'auto')
let bytes=Buffer.alloc(0),saved,send,clock=0
Object.defineProperty(globalThis,'performance',{value:{now:()=>clock}})
globalThis.fetch=async(path,options)=>{
 if(path==='/record/')return {ok:true,json:()=>({folder:'local',free:5e9,vlog:true})}
 assert.match(path,/^\/record\/vlog\/\d{8}-\d{6}\/moves\.jsonl\/\d+$/)
 assert.equal(Number(path.split('/').at(-1)),bytes.length)
 if(!bytes.length)await new Promise(r=>{send=r})
 bytes=Buffer.concat([bytes,options.body])
 return {ok:true,json:()=>({size:bytes.length})}
}
const finished=new Promise(resolve=>{saved=resolve})
const log=playLog({D:t=>t,button:(_,s)=>s},()=>{},saved)
assert.match(log.card(),/data-vlog/)
assert.match(log.card(),/B twice/)
assert.doesNotMatch(log.card(),/recordLevel|recordHeard|record-mic/)
await log.press('record')
assert.match(log.card(),/will not be saved/)
assert.equal(log.begin({}),false)
await log.press('record')
await log.press('record-mic:0')
const arming=log.arm()
assert.ok(log.begin({visit:'tour'}))
await arming
assert.equal(log.mic,null)
assert.equal(log.stream,null)
assert.match(log.status(),/motion only/)
const pose=x=>({position:{x,y:1,z:-2},orientation:{x:0,y:0,z:.6,w:.8}})
const inputSources=['left','right'].map((handedness,i)=>({handedness,gripSpace:pose(i+1),
 gamepad:{axes:[0,0,.5,i],buttons:[{pressed:!i,touched:true,value:i?.25:1}]}}))
const frame={session:{inputSources},getViewerPose:()=>({views:[],transform:pose(0)}),getPose:p=>({transform:p})}
const space={},world=[9,8,7,0,0,4,-8,2.4,0,0]
for(clock of [0,1000,2000]){
 log.picture({now:clock,dt:.02,frame,space,world,choice:{mode:'stick'},recenter:!clock?'start':null,resumed:clock===2000})
 if(!clock)assert.equal(typeof send,'function','First tracked image must be sent immediately')
 log.tick()
}
log.end()
setTimeout(send,1) // The last picture arrived during an outstanding periodic write.
assert.match(await finished,/0 min 2 s, motion only/)
const result=readLog(bytes.toString('utf8'))
assert.equal(result.head.vlog,true)
assert.equal(result.head.voice,null)
assert.equal(result.head.visit,'tour')
assert.equal(result.anchors.length,0)
assert.equal(result.events.some(e=>e.name.startsWith('mic')),false)
assert.equal(result.events.at(-1).name,'end')
assert.ok(result.events.some(e=>e.name==='recenter')&&result.events.some(e=>e.name==='tracking-resumed'))
assert.equal(result.frames.length,3)
for(const f of result.frames){
 assert.deepEqual(f.head,[0,1,-2,0,0,.6,.8])
 assert.deepEqual(f.world,world)
 for(const [i,hand] of [f.left,f.right].entries()){
  assert.deepEqual(hand[0],[i+1,1,-2,0,0,.6,.8])
  assert.deepEqual(padOf(hand),inputSources[i].gamepad)
 }
}
console.log('PASS Vlog motion-only start, saved breath preference, input, pending writes and end')
