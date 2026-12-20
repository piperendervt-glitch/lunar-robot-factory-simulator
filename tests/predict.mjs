import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {predict,predictionError,learnTraction} from '../src/predict.mjs'
import {SOIL} from '../src/physics.mjs'
import {benchmark,driveTask,models,scenes} from '../src/telemetry-lab.mjs'

const source=readFileSync(new URL('../src/predict.mjs',import.meta.url),'utf8')
// Every imported symbol is a public instrument constant or a pure solver.
// A terrain getter, site/sim import, dynamic import or global fails this test.
const imports=[...source.matchAll(/^import .+$/gm)].map(m=>m[0])
assert.deepEqual(imports,[
 "import {MOON,blade,clamp,cruise,overturn,wheel} from './physics.mjs'",
 "import {roverSpec,vehicle} from './rover.mjs'",
 "import {PLANT} from './power.mjs'",
 "import {ARM_SPEED} from './realism.mjs'"
])
assert.doesNotMatch(source,/\b(?:globalThis|document|window|process|Date|Math\.random|eval|require)\b|\bimport\s*\(/)
const input={t:2,kind:'rover',x:0,y:0,z:0,a:0,pitch:0,roll:0,v:0,w:0,load:0,current:0,
 arm:.4,wrist:0,drive:0,turn:0,tool:0,grip:false,force:0,points:[[.88,-.11,0],[1,0,0]],indices:[1,2],
 objects:[{type:'lander',x:4,y:0,z:0,width:1,depth:1,h:1}],reflexes:{force:true,tilt:false,loss:true}}
const controls=[{t:2.3,tool:1,wristTarget:.1,drive:1,turn:0,grip:true}]
for(const model of models){
 const o=structuredClone(input),cmd=structuredClone(controls)
 const before=predict([input],controls,2.564,model)
 // Even nested, enumerable decoys must not be copied into result packets.
 for(const v of [o,...o.objects,o.reflexes,...cmd]){
  for(const k of ['sim','terrain','seed','soil','world','ground','hidden']){
   Object.defineProperty(v,k,{get(){throw Error('forbidden '+k)},enumerable:true})
  }
  Object.freeze(v)
 }
 const after=predict([o],cmd,2.564,model)
 assert.deepEqual(after,before)
 assert.deepEqual(predict([input],controls,0,model).state,input)
 assert.deepEqual(predictionError(predict([input],controls,0,model).state,input),
  {cm:0,deg:0,px:0,seconds:null})
 assert.deepEqual(predict([input],controls,2.564,model),before)
 after.state.points[0][0]=8;after.state.objects[0].x=9
 assert.equal(o.points[0][0],.88)
 assert.equal(o.objects[0].x,4)
}
assert.equal(predict([],[],2).state,null)
assert.throws(()=>predict([input],[],-1))
assert.throws(()=>predict([input],[],2,'unknown'))
const grip=[{t:2,grip:true}]
const contact=predict([input],grip,2.564)
const fall=predict([{...input,objects:[{type:'fall',x:1,y:0,z:.1,h:.25,vz:0}]}],[],1)
assert.equal(fall.state.contactKind,'fall')
assert.equal(predictionError(fall.state,{...input,contactTime:2.5},'probe').seconds,null)
assert.ok(contact.contact[0]<contact.state.contactTime&&contact.contact[1]>contact.state.contactTime)
assert.equal(predict([{...input,points:[]}],grip,2.564).contact,null)
assert.equal(predict([input],[{t:2,grip:true,reflex:{force:1}}],2.564).state.stopped,'force')
const old={t:1,drive:1,reflex:{force:1}}
const withReflex=predict([{...input,grip:true}],[old],2.564).state
assert.equal(withReflex.x,input.x)
assert.equal(withReflex.stopped,'force')
const contactNow={...input,contactTime:1,force:4,stopped:'force'}
assert.equal(predictionError(predict([contactNow],[],1).state,contactNow).seconds,null)
assert.equal(predict([input],[{t:5,drive:1}],2.564).state.x,0)
assert.equal(predict([input],[{t:2,kind:'builder',drive:1}],2.564).state.x,0)
assert.equal(predict([input],controls,2.564,'hold').state.x,0)
assert.equal(predict([input],controls,2.564,'linear').state.x,0)
assert.ok(predict([input],controls,2.564).state.x>0)
const gap=predict([input],[{t:2,waypoint:4.5}],1500000)
assert.ok(gap.state.coarse&&gap.state.t===1500002&&Math.abs(gap.state.x-4.5)<.01)
// A stable measured 20% slip implies a 0.8038691 traction multiplier.
// Repeating the experiment overwhelms the prior without a persistent cache.
const history=Array.from({length:61},(_,i)=>({...input,t:i/10,w:.18,v:.144,drive:1}))
const residual=h=>Math.abs(learnTraction(h)-.8038691)
assert.ok(residual(history)<.001&&residual(history)<residual(history.slice(0,4)))
assert.equal(predict(history,[],2,'learn').gain,learnTraction(history))
assert.equal(predict(history,[],2,'twin').gain,1)
// Alter even the shared world soil table. All hypotheses must still match.
const soilBefore={...SOIL}
const replay=()=>models.map(model=>predict(history,[{t:6,drive:1,grip:true}],2.564,model))
const reference=replay()
try{
 Object.assign(SOIL,{kc:NaN,kphi:NaN,c:NaN,phi:NaN,K:NaN,rho:NaN})
 assert.deepEqual(replay(),reference)
}finally{Object.assign(SOIL,soilBefore)}
const results=benchmark(554)
assert.deepEqual(results,benchmark(554))
assert.notDeepEqual(driveTask(554,'D',180),driveTask(555,'D',180))
assert.equal(results.errors.length,scenes.length*models.length)
for(const scene of scenes)for(const model of models){
 const row=results.errors.find(r=>r.scene===scene&&r.model===model)
 assert.equal(row.n,24)
 for(const metric of ['cm','deg','px'])assert.ok(row[metric].every(Number.isFinite))
 if(['dig','tenon','fall','tip'].includes(scene)){
  if(model==='hold'){assert.equal(row.seconds,null);assert.equal(row.misses,row.n)}
  if(model==='twin')assert.ok(row.seconds.every(Number.isFinite))
 }
}
const mean=model=>results.errors.find(r=>r.scene==='flat'&&r.model===model).cm[0]
assert.ok(mean('learn')<mean('twin')&&mean('twin')<mean('hold'))
assert.equal(results.tasks.length,13)
assert.equal(results.tasks[0].failures,0)
for(const r of results.tasks){
 if(r.mode==='D')assert.equal(r.failures,0)
 if(r.delay>=180&&r.mode!=='D')assert.equal(r.failures,r.n)
 if(r.delay>0&&r.mode==='A')assert.equal(r.accidents,r.n)
 assert.ok(r.time>2*r.delay)
}
if(process.argv[1]?.endsWith('predict.mjs')){
 console.table(results.errors.map(r=>Object.fromEntries(Object.entries(r).map(([k,v])=>
  [k,Array.isArray(v)?v.map(x=>x.toFixed(3)).join(' / '):v]))))
 console.table(results.tasks)
}
console.log('PASS observation boundary, replay, convergence, contact and delayed driving comparisons')
