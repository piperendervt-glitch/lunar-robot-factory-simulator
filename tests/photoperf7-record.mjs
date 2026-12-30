// The QA player uses the same two clocks with or without a frame reader.
// Run its browser script in isolation with the actual tour and arrival rules.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {readLog} from '../src/play-lines.mjs'
import {trialState} from '../src/trial.mjs'
import {arrivalState} from '../src/trial-arrival.mjs'

const player=readFileSync(new URL('./play-replay.js',import.meta.url),'utf8')
const fixture=landing=>{
 const state=landing?arrivalState():trialState()
 if(landing)state.skip('flight')
 return state
}
const put={x:17,y:3,z:1}
const floor=[[1,0,0,0,0,1,0,0,0,0,1,0,4,-1,2,1],[[0,0],[1,0],[0,1]]]
function recording(landing){
 const visit=landing?'arrival':'tour',trial=fixture(landing),rows=[{v:1,visit},['e',0,'options',{mode:'room'}],['e',0,'open']]
 trial.open()
 for(let i=0;i<32;i++){
  const f=trial.advance(.25),t=i*250
  if(!i)rows.push(['e',t,'floor',floor])
  if(i===2)rows.push(['e',t,'test-put',put])
  if(i===3)rows.push(['e',t,'reset'])
  for(const event of trial.take())rows.push(['e',t,'trial',event])
  const h=[i/16,0,0,0,0,0,1],hand=[h,0,1,3,[1,null],[0,.5]]
  rows.push(['f',t,.25,h,hand,0,[...f.rear,0,0,0,0,0,f.elapsed]])
 }
 return rows.map(v=>JSON.stringify(v)).join('\n')
}
function desk(landing){
 const trial=fixture(landing),u={frame:trial.frame,az:0,helmet:{}}
 let follow
 const mark=()=>{},T={readLog,trial,landing,u,log:{mark},vrOptions:{},jobs:()=>[],
  walk:{put(view,p){assert.equal(view,u);assert.deepEqual(p,put);T.placed=true}},
  follow(v){follow=v}}
 const H={session:{},local:new EventTarget(),step(){
  u.helmet.tracking??={}
  if(H.clock===750){
   assert.ok(T.placed&&T.reset)
   assert.equal(T.vrOptions.mode,'room')
   assert.equal(u.helmet.tracking.floor.boundsGeometry[1].x,5)
  }
  const [left]=H.session.inputSources
  assert.equal(left.handedness,'left')
  assert.equal(left.gripSpace.pose.x,H.pose().x)
  assert.equal(left.gamepad.axes[1],.5)
  assert.ok(left.gamepad.buttons[0].pressed&&left.gamepad.buttons[1].touched)
  if(follow.due('open')){T.log.mark('open');trial.open()}
  trial.advance(follow.dt)
  for(const e of trial.take())T.log.mark('trial',e)
  H.step=step
 }}
 const step=H.step
 H.local.addEventListener('reset',()=>T.reset=true)
 const window={}
 runInNewContext(player,{lab:{trial:T},fakeHeadset:H,window,Event,setTimeout})
 return async(...args)=>{
  try{return JSON.parse(JSON.stringify(await window.replayVisit(...args)))}
  finally{assert.equal(T.log.mark,mark);assert.ok(!follow)}
 }
}
for(const arrival of [false,true]){
 const text=recording(arrival),log=readLog(text)
 const plain=await desk(arrival)(text),read=[]
 const withReader=await desk(arrival)(log,{async each(i,f){read.push([i,f.now,f.world[8]])}})
 assert.equal(read.length,32)
 assert.deepEqual(plain,withReader)
 assert.equal(plain.off,0)
 assert.equal(plain.last,0)
 assert.equal(plain.eventMismatch,null)
 assert.deepEqual(plain.events.filter(v=>v[1]==='trial').map(v=>v[2].type),arrival?['touchdown','dock']:['vent'])
 await assert.rejects(desk(!arrival)(text),/Wrong visit/)
 await assert.rejects(desk(arrival)(text,{each(){throw Error('interrupted')}}),/interrupted/)
 log.frames[2].events.push({name:'press',data:'visor'})
 assert.equal((await desk(arrival)(log)).eventMismatch.i,2)
}
console.log('recorded tour and shuttle playback, with and without a frame reader ok')
