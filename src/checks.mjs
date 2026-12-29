// The run of a system test: which step comes next, what is ticked off, when a
// movement worth seeing begins, and which test follows. No screen and no
// storage here. The texts are in checks-list.mjs, the screens in checks-ui.mjs.
import {tests,testOf,sceneOf,ranks} from './checks-list.mjs'

export const verdicts={pass:['Pass','合格'],fail:['Fail','不合格'],hold:['Undecided','保留']}
export const sequence=()=>['A','B','C'].flatMap(r=>ranks[r].order)
export const freshRun=(o={})=>({test:'',scene:'',done:[],marks:{},slowed:{},memo:'',small:false,...o})
// What was kept over a reload. Anything that does not fit is a fresh start.
export function readRun(text){
 let o
 try{o=JSON.parse(text)}catch{}
 const t=o&&testOf(o.test)
 if(!t&&!(o?.test===''&&sceneOf(o.scene)))return null
 return freshRun({test:o.test,scene:t?t.scene:o.scene,small:!!o.small,
  done:Array.isArray(o.done)?o.done.filter(i=>t?.steps[i]):[],marks:o.marks&&typeof o.marks==='object'?o.marks:{},slowed:o.slowed&&typeof o.slowed==='object'?o.slowed:{},memo:String(o.memo||'')})
}
export const stepNow=run=>{
 const t=testOf(run.test)
 return t?t.steps.findIndex((s,i)=>!run.done.includes(i)):-1
}
export function tick(run,i,on=!run.done.includes(i)){
 const done=run.done.filter(n=>n!==i)
 return {...run,done:on?[...done,i].sort((a,b)=>a-b):done}
}
// A button was pressed. The last key of a step does it: the step and those
// before it are over. t is the game time, from which the moments count.
export function pressed(run,key,t){
 const steps=testOf(run.test)?.steps
 if(!steps)return run
 const at=stepNow(run),i=steps.findIndex((s,n)=>s.keys.at(-1)===key&&(n>=at||at<0))
 // Pressed once more, a shot or an order starts its count again.
 const again=i<0?steps.findIndex(s=>s.keys.at(-1)===key):-1
 if(i<0&&again<0)return run
 const n=i<0?again:i
 return {...run,done:i<0?run.done:[...new Set([...run.done,...steps.slice(0,i+1).keys()])].sort((a,b)=>a-b),
  ...(t==null?{}:{marks:{...run.marks,[n]:t},slowed:{}})}
}
// The moments of a test, counted from the step that starts them.
export function moments(run,t){
 return (testOf(run.test)?.at||[]).map(([step,from,to,speed,where,what])=>{
  const start=run.marks[step],left=start==null||t==null?null:start+from-t
  return {from,to,speed,where,what,left,state:left==null?'wait':left>0?'later':start+to-t>0?'now':'over'}
 })
}
// How far ahead to slow down, in game seconds, by the speed of the clock. The
// first change leaves half a minute at 10x to get ready.
const lead=speed=>speed>=1000?240:speed>=100?40:speed>1?4:0
// The speed to change to now, once for each moment and each stage, so that a
// person who speeds up again on purpose is left alone.
export function slower(run,t,speed){
 for(const [n,m] of moments(run,t).entries()){
  if(m.left==null||m.state==='over')continue
  const stage=m.left<=lead(10)?2:1,want=stage===2?m.speed:Math.max(10,m.speed)
  if(m.left<=lead(speed)&&speed>want&&!(run.slowed?.[n]>=stage))return {to:want,run:{...run,slowed:{...run.slowed,[n]:stage}}}
 }
 return null
}
// The next test without a result, after this one and then from the start.
export function nextTest(run,results){
 const order=sequence(),i=order.indexOf(run.test)
 return [...order.slice(i+1),...order.slice(0,Math.max(0,i))].find(id=>!results[id])||''
}
// Whether a test can go on in the world that is open now.
export const goesOn=(run,id)=>{
 const t=testOf(id)
 return !!t&&t.scene===run.scene&&run.scene==='moonwalk'
}
export function count(results){
 const n={pass:0,fail:0,hold:0}
 for(const t of tests)if(results[t.id])n[results[t.id].verdict]++
 return {...n,left:tests.length-n.pass-n.fail-n.hold,all:tests.length}
}
export const usedBy=scene=>tests.filter(t=>t.scene===scene)
// What a headset shows, one sheet after the other: the steps and what to see
// of this test, and of those that go on from it.
export function sheets(run,ja=true){
 const t=testOf(run.test)
 if(!t?.vr)return []
 const more=t.scene==='moonwalk'?sequence().filter(id=>id!==t.id&&testOf(id).vr&&testOf(id).scene==='moonwalk'&&testOf(id).after):[]
 return [t.id,...more].map(testOf).flatMap(a=>[
  {title:(ja?'試験 ':'TEST ')+a.id+'　手順',name:a.name,rows:a.steps.map((s,i)=>i+1+'　'+plain(s.text))},
  {title:(ja?'試験 ':'TEST ')+a.id+'　合格の条件',name:a.name,rows:[...a.focus?['◎　'+plain(a.focus)]:[],...a.pass.map(s=>'・　'+plain(s))]}])
}
export const plain=text=>text.replace(/ ?\*([^*]+)\* ?/g,'「$1」')
