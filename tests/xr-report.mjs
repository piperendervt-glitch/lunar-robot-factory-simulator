import assert from 'node:assert/strict'
import {describeXR} from '../tools/xr-report.mjs'
import {xrReport} from '../src/xr-diagnostics.mjs'

let now=0,ready=false,disjoint=false,tracing=false,active=null,reads=0,deleted=0,starts=0
const gl={
 QUERY_RESULT_AVAILABLE:1,QUERY_RESULT:2,CURRENT_QUERY:3,
 getExtension:()=>({TIME_ELAPSED_EXT:4,GPU_DISJOINT_EXT:5}),
 isContextLost:()=>false,
 getQuery:()=>active,
 createQuery:()=>({}),
 beginQuery(target,q){assert.equal(active,null);active=q;starts++},
 endQuery(){assert.ok(active);active=null},
 deleteQuery(q){assert.notEqual(q,active);deleted++},
 getParameter:()=>disjoint,
 getQueryParameter(q,key){
  if(key===1)return ready
  reads++
  return 9_500_000
 }
}
const clock={now:()=>now},renderer={getContext:()=>gl}
const d=xrReport(clock,()=>tracing)
const mark=(time,name,value)=>{now=time;d.mark(name,value)}
function draw(time,kind='scene'){
 now=time;d.frame();now+=6;d.finish(kind)
}
mark(10,'request')
now=30010
assert.match(describeXR(d.report()),/応答の記録なし。要求から記録末尾まで 30000.00/)
mark(99140,'response')
let contexts=0
d.attach({frameRate:72},{getContext(){contexts++;return gl}})
assert.equal(contexts,0)
mark(99141,'configured')
mark(99142,'visibility','hidden')
draw(99143,'sign')
mark(99150,'visibility','visible')
assert.equal(contexts,0)
assert.equal(d.report().gpuStatus,undefined)
draw(99160,'sign')
assert.equal(contexts,1)
assert.equal(d.report().gpuStatus,'active')
mark(99200,'prepared')
draw(99200)
draw(99240)
assert.equal(starts,1)
assert.equal(reads,0)
const before=d.report()
ready=true
draw(99280)
assert.equal(before.segments[0].gpuMs,null)
assert.deepEqual(d.report().segments[0].gpuMs,{n:1,mean:9.5,max:9.5})
assert.equal(d.report().segments[1].gpuMs,null)
disjoint=true
draw(99320,'incomplete')
assert.equal(reads,1)
disjoint=false
draw(99360)
mark(99400,'visibility','hidden')
assert.equal(deleted,1)
draw(99800)
mark(100000,'visibility','visible')
draw(100000)
draw(100020)
mark(100100,'stop')
assert.equal(contexts,1)
assert.equal(deleted,2)
assert.equal(active,null)
const data=d.report()
data.events.push({name:'secret',ms:1})
const lines=describeXR(data)
assert.doesNotMatch(lines,/secret/)
assert.match(lines,/要求 → 応答  99130.00/)
assert.match(lines,/可視時間 300.00 ms、景色の両眼完了 6 回、毎秒 20.00 回/)
assert.match(lines,/準備\t72.00\t—/)
assert.match(lines,/景色\t72.00\t25.00/)
assert.match(lines,/景色\t72.00\t50.00/)
assert.match(lines,/72 FPS基準） 2 \/ 2、最長のP95 40.00 ms（開始 99200.00 ms）/)
const eyes=structuredClone(data)
eyes.segments[1].intervalMs.p95=13.89
eyes.segments[1].left={width:1651,height:1766,viewportWidth:1651,viewportHeight:1766,samples:4}
eyes.segments[1].right={width:85,height:72,viewportWidth:100,viewportHeight:100,samples:0}
eyes.segments[2].left={...eyes.segments[1].left,width:'secret'}
const detailed=describeXR(eyes)
assert.match(detailed,/72 FPS基準） 1 \/ 2/)
assert.match(detailed,/1651×1766 \(100.00%, MSAA 4\)\t85×72 \(85.00%×72.00%, MSAA 0\)/)
assert.doesNotMatch(detailed,/secret/)
assert.doesNotMatch(describeXR({...data,segments:data.segments.slice(0,1)}),/72 FPS基準/)
assert.deepEqual(data.segments[1].gpuMs,{n:1,mean:9.5,max:9.5})
assert.throws(()=>describeXR({...data,version:2}))
const old=structuredClone(data)
delete old.gpuStatus
for(const s of old.segments)delete s.gpuMs
assert.match(describeXR(old),/GPU 計測 記録なし/)
console.log(lines)

function attempt(context,expected,during=()=>{}){
 const trial=xrReport(clock,()=>tracing)
 trial.attach({},{getContext:()=>context})
 trial.mark('visibility','visible')
 trial.frame()
 during(trial)
 trial.finish('scene')
 trial.mark('stop')
 assert.equal(trial.report().gpuStatus,expected)
 assert.equal(active,null)
 return trial.report()
}
attempt({...gl,getExtension:()=>null},'unsupported')
attempt({...gl,getQuery:()=>({})},'busy')
attempt({...gl,isContextLost:()=>true},'lost')
attempt({...gl,createQuery:()=>null},'error')
assert.equal(attempt({...gl,beginQuery(){throw Error()}},'error').segments[0].scene,1)
assert.equal(attempt(gl,'active',t=>t.mark('stop')).segments.length,0)
const changed=xrReport(clock,()=>tracing)
changed.attach({},renderer)
changed.mark('visibility','visible')
changed.frame()
changed.finish('scene')
tracing=true
changed.frame()
changed.finish('scene')
changed.mark('stop')
assert.equal(changed.report().gpuStatus,'rayTracing')
assert.equal(changed.report().segments[0].scene,2)
assert.equal(active,null)
assert.match(describeXR(attempt(gl,'rayTracing')),/レイトレーシングの計測を優先/)
console.log('PASS XR timing report, delayed GPU samples, interruptions, timer conflicts and failures')
