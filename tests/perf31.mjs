// Stress fixture only. No item here is used in the opening-to-contract run.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync,readFileSync,existsSync} from 'node:fs'
import {init,advanceTicks,executeCommand,restorePower} from '../src/sim.mjs'
import {finishHabitat} from '../src/habitat.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {motor} from '../src/drives.mjs'
import {dock} from '../src/realism.mjs'

const root='logs/perf31/'
mkdirSync(root,{recursive:true})
function fixture(){
 const w=init({tier:'heavy',items:{reactor:1,battery:1,rover:1,spares:1,earthWater:2,tank:1}})
 const cmd=(cmd,...args)=>assert.equal(executeCommand(w,{cmd,args}),'',JSON.stringify(args))
 const until=done=>{
  advanceTicks(w,12*86400*30,undefined,()=>done()||!!w.tip)
  assert.ok(done())
 }
 w.oxygen=60
 for(const [i,kind] of ['pod','tunnel','pod','pod','lock'].entries()){
  const h=finishHabitat(w,{kind,x:i*2-10,y:-21,mode:'oxygen',rot:0,extended:true,patch:true})
  const q=architectureQuote(w,{kind:'shield',x:h.x,y:h.y,sand:i===3?.75:.5,material:'iron'})
  assert.equal(q.err,'')
  installArchitecture(w,q.pieces)
 }
 for(const h of w.habitats)cmd('habitat',h.id,'start')
 until(()=>w.habitats.every(h=>h.tested||h.hole))
 for(const h of w.habitats)if(h.hole)cmd('habitat',h.id,'patch')
 until(()=>w.habitats.every(h=>h.tested))
 cmd('crew','plan',{count:4,days:98,shift:8,backup:true,recycle:true})
 cmd('crew','book')
 until(()=>w.crew.arrivals&&!w.crew.transfer)
 w.span=null
 const pieces=[]
 for(let i=0;i<141;i++){
  const q=architectureQuote(w,{kind:i<139?'hangar':'base',x:8+i%12*3,y:-34-3*Math.floor(i/12)})
  assert.equal(q.err,'')
  pieces.push(...q.pieces)
 }
 installArchitecture(w,pieces)
 assert.ok(w.buildings.every(p=>!p.broken))
 Object.assign(w.equipment,{rails:1,builder:2,furnace:1})
 for(let i=0;i<8;i++)w.rovers.push({...structuredClone(w.rovers[0]),x:9+2*i,y:-7})
 // Five linked 2 km railways. Solve the last waypoint of each for
 // the specified three-dimensional arc length on the measured terrain.
 let first=dock
 const {input,output,hours}=motor(),drive={input,output,hours}
 for(let i=0;i<5;i++){
  const count=i?2:1,y=i?first.y:-18,edge=y-(i?55:67)
  const path=[first,...(i?[]:[{x:2,y}]),{x:475,y},{x:475,y:edge},
   {x:-475,y:edge},{x:-475,y:edge-55}]
  let lo=-465,hi=465,l
  for(let n=0;n<40;n++){
   const x=(lo+hi)/2
   l=lineQuote(w,'rail',[...path,{x,y:edge-55}],{count,signals:true})
   if(l.length>2000)hi=x
   else lo=x
  }
  assert.equal(l.err,'metal')
  assert.ok(Math.abs(l.length-2000)<1e-6)
  Object.assign(l,{id:w.uid++,ready:true,commissioned:w.t,missing:[],err:'',built:l.length,drive:{...drive}})
  l.probes=l.points.filter((p,i)=>!(i%10)||p===l.points.at(-1))
  l.temperatures=l.probes.map(()=>290)
  for(let j=0;j<count;j++)l.carts.push({s:j?l.length-l.apron:l.apron,dir:j?-1:1,load:0,ice:0,
   phase:j?'load':'depart',kwh:0,run:0,...(j?{drive:{...drive}}:{})})
  w.lines.push(l)
  first=l.points.at(-1)
 }
 w.rev++
 advanceTicks(w,30)
 return w
}
const file=root+'base.json'
if(process.argv.includes('--rebuild')||!existsSync(file))writeFileSync(file,JSON.stringify(fixture()))
const json=readFileSync(file,'utf8')
const load=()=>restorePower(JSON.parse(json)),w=load()
const counts={members:w.buildings.length,metres:Math.round(w.lines.reduce((m,l)=>m+l.length,0)),people:w.crew.people.length,
 machines:w.rovers.length+w.equipment.builder+w.lines.reduce((n,l)=>n+l.carts.length,0)}
assert.deepEqual(counts,{members:1000,metres:10000,people:4,machines:20})
function measure(n,f){
 const samples=[]
 for(let i=0;i<n;i++){
  const start=performance.now()
  f()
  samples.push(performance.now()-start)
 }
 samples.sort((a,b)=>a-b)
 return {n,mean:samples.reduce((a,b)=>a+b)/n,p50:samples[n>>1],p95:samples[Math.ceil(n*.95)-1],max:samples.at(-1)}
}
const n=3600
const warm=load()
advanceTicks(warm,n)
const result={counts,bytes:Buffer.byteLength(json),utf16:json.length*2,
 restore:measure(25,load),stringify:measure(25,()=>JSON.stringify(w)),
 tick:measure(n,()=>advanceTicks(w,1))}
const resumed=load()
result.warp=measure(1,()=>advanceTicks(resumed,n))
assert.deepEqual(JSON.parse(JSON.stringify(resumed)),JSON.parse(JSON.stringify(w)))
assert.ok(!w.tip&&w.crew.people.length===4&&!w.buildings.some(p=>p.broken))
console.log(result)
writeFileSync(root+(process.argv[2]||'latest')+'-node.json',JSON.stringify(result,null,2))
