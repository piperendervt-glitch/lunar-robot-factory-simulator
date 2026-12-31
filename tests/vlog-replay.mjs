// Test the offline player's event comparison without a real XR session.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {runInNewContext} from 'node:vm'
import {readLog} from '../src/play-lines.mjs'

const script=readFileSync(new URL('play-replay.js',import.meta.url),'utf8')
async function check({filmEnd=1,expected='return',recorded=true,elapsed=2,delta=0,
 detached=true,terminal=true,extra=false,firstButton=true}={}){
 const T={log:{mark(){}},follow(){},trial:{frame:{elapsed:.000049}},landing:false,
  vrOptions:{},u:{frame:{eye:[.000049,.000049,.000049]},az:.000004,helmet:{}}}
 const H={session:{}},w={}
 const go=()=>{
  if(H.clock===6000&&firstButton)T.log.mark('press','return')
  H.step=go
 }
 H.step=go
 runInNewContext(script,{window:w,lab:{trial:T},fakeHeadset:H,setTimeout})
 const pose=[0,0,0,0,0,0,1],hand=[pose,0,32,0,[0,0,0,0,0,1],[0,0,0,0]]
 const frame=(t,right=0)=>['f',t,.01,pose,0,right,[delta,0,0,0,0,0,0,0,0,0]]
 const data=[{v:1,visit:'tour',vlog:true},frame(4000)]
 if(recorded)data.push(['e',6000,'press','return'])
 data.push(frame(6000,firstButton?hand:0),frame(6250))
 if(extra)data.push(['e',6350,'trial',{type:'stand'}])
 data.push(['e',6400,'press',expected],frame(6000+elapsed*1000,detached?0:hand))
 if(terminal)data.push(['e',9000,'end',null])
 return w.replayVisit(readLog(data.map(d=>JSON.stringify(d)).join('\n')),{filmEnd})
}
const ok=await check()
assert.equal(ok.eventMismatch,null)
assert.ok(ok.peak.combined>.0001&&ok.peak.metres<.0001&&ok.off<.0001)
assert.equal(ok.terminalExit.last,3)
for(const change of [{filmEnd:2.1},{elapsed:3.1},{expected:'visor'},{detached:false},
 {terminal:false},{extra:true},{recorded:false},{firstButton:false}]){
 assert.ok((await check(change)).eventMismatch,JSON.stringify(change))
}
assert.ok((await check({delta:.00025})).off>.0001)
console.log('PASS replay units, detached terminal B outside cut, mismatches inside the cut')
