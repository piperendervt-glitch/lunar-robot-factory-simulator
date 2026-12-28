// The seed factory trial and its guide. The guide only reads the world:
// it never orders, and each result it ticks off is really there.
import assert from 'node:assert/strict'
import {gunzipSync} from 'node:zlib'
import {before61} from './additions61.mjs'
import {starts,trials,startWorld} from '../src/starts/index.mjs'
import {advanceTicks,command,rates} from '../src/sim.mjs'
import {lineIds} from '../src/machines.mjs'
import {availableSet,factoryQuote} from '../src/factories.mjs'
import {factoryPanel,orderPreview} from '../src/factory-ui.mjs'
import {seedTasks,watchSeed} from '../src/seed-guide.mjs'
import {departure,pauseMenu,confirmExit} from '../src/departure.mjs'

const ui=ja=>({ja,D:(en,jp)=>ja?jp:en,button:(id,title,css,off)=>'<button data-key="'+id+'"'+(off?' disabled':'')+'>'+title+'</button>',
 duration:s=>Math.round(s/60)+' min',name:String,txt:String,key:String,ico:()=>''})
const done=(w,memory)=>seedTasks(w,memory.seen,ui(true)).map(t=>t.done)
const options=(html,id)=>html.split('id="'+id+'"')[1].split('</select>')[0]
const ready=html=>[...(html.match(/<optgroup label="いま作れる物">(.*?)<\/optgroup>/)?.[1]||'').matchAll(/<option value="(\w+)"( selected)?>/g)]

assert.ok(trials.some(t=>t.id==='workshop'))
assert.ok(starts.every(s=>s.id!=='workshop'))
const w=await startWorld('workshop')
const raw=gunzipSync(Buffer.from((await import('../src/starts/workshop.mjs')).default,'base64'))
assert.ok(raw.equals(Buffer.from(JSON.stringify(before61(w)))),'the trial loads unchanged')
assert.equal(trials.find(t=>t.id==='workshop').day,Math.floor(w.t/86400))
assert.ok(!w.factories?.length&&!w.metal.job&&!w.jobs.length&&!w.accounts.adjusted)
assert.equal(Object.values(availableSet(w)).filter(Boolean).length,lineIds.length)

const memory={seen:new Set()},before=JSON.stringify(w)
watchSeed(w,memory)
assert.deepEqual(done(w,memory),[false,false,false,false,false])
for(const ja of [true,false]){
 const html=factoryPanel(w,rates(w),{...ui(ja),seed:{seen:memory.seen,hidden:false}})
 assert.doesNotMatch(html,/undefined|NaN|\[object/)
 assert.equal(html.match(/data-key="seedWhere:/g).length,5)
 assert.match(html,/seedArt-overview/)
 const plain=factoryPanel(w,rates(w),{...ui(ja),seed:{seen:memory.seen,hidden:true}})
 assert.doesNotMatch(plain,/seedArt|seedWhere/)
}
assert.equal(JSON.stringify(w),before,'reading the guide changes nothing')

// What can be made now is listed first, the quickest at the top.
let html=factoryPanel(w,rates(w),ui(true)),list=ready(options(html,'batch-0'))
const times=list.map(a=>factoryQuote(w,null,a[1]))
assert.ok(list.length>5&&times.every((q,i)=>!q.err&&(!i||q.seconds>=times[i-1].seconds)))
assert.deepEqual(list.filter(a=>a[2]).map(a=>a[1]),['mold'])
assert.match(orderPreview(w,null,'mold',ui(true)),/焼結材.*→.*砂型 <b>1 個/)

assert.equal(command(w,'factory',['connect',0]),'')
const second=w.factories[0]
html=factoryPanel(w,rates(w),ui(true))
assert.deepEqual(ready(options(html,'batch-'+second.id)).filter(a=>a[2]).map(a=>a[1]),['bolt'],'the second workshop is offered another job')
watchSeed(w,memory)
assert.deepEqual(done(w,memory),[true,false,false,false,false])
assert.equal(command(w,'metal',['mold']),'')
watchSeed(w,memory)
assert.ok(!memory.seen.has('both'))
assert.equal(command(w,'factory',['order',second.id,'bolt']),'')
assert.equal(command(w,'productionPlan',['add',second.id,0,'mold',2]),'')
watchSeed(w,memory)
assert.deepEqual(done(w,memory),[true,true,true,false,false])
html=factoryPanel(w,rates(w),ui(true))
assert.match(html,/ほかの工場が作っています/)
assert.ok(ready(options(html,'plan-recipe-'+second.id)).length>5,'a busy workshop still shows what could be planned')
for(let i=0;i<40&&!(w.metal.stock.mold>=2);i++){advanceTicks(w,30*300);watchSeed(w,memory)}
assert.equal(w.metal.stock.mold,2)
assert.equal(w.metal.stock.bolt,1)
assert.deepEqual(done(w,memory),[true,true,true,true,false])
advanceTicks(w,30*3600)
assert.equal(w.metal.stock.mold,2,'the plan stops at its target')
assert.match(factoryPanel(w,rates(w),ui(true)),/いま 2 \/ 目標 2 個 · 足りています/)

// The title says that nothing is lost, and leaving does not save.
for(const ja of [true,false]){
 const title=departure(true,ui(ja),starts,trials,'visit')
 assert.ok(!departure(true,ui(ja),starts,trials).includes('startBase:'),'the first page has no trial')
 assert.ok(title.indexOf('startBase:workshop')>0&&title.includes(ja?'いまの記録は消えません':'Your saved mission is kept'))
 const [,leave]=confirmExit(ui(ja),'title',true)
 assert.ok(leave.includes('discard:title')&&leave.includes('confirm:title'))
 assert.doesNotMatch(confirmExit(ui(ja),'title')[1],/discard:title/)
 assert.match(pauseMenu(ui(ja),true,false,true,true),ja?/体験中です/:/Trial\./)
}
console.log('PASS 55 seed factory trial: unchanged start, guide, suggested jobs, plan and leaving')
