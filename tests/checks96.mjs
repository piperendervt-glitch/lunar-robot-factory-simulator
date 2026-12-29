// The system tests with debug saves: the texts and the keys they name, how a
// run goes on, and the local server. No save of a test may reach the page or
// the repository.
import assert from 'node:assert/strict'
import {execFileSync,spawn} from 'node:child_process'
import {once} from 'node:events'
import {existsSync,readFileSync,readdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {tests,testOf,scenes,sceneOf,ranks} from '../src/checks-list.mjs'
import {freshRun,readRun,stepNow,tick,pressed,moments,slower,nextTest,goesOn,count,sheets,sequence} from '../src/checks.mjs'
import {pages} from '../src/easy-ui.mjs'
import {taskOf} from '../src/easy.mjs'
import {nextPage} from '../src/visor-hud.mjs'
import {departure} from '../src/departure.mjs'

// ---- the texts ----
assert.equal(tests.length,48)
assert.deepEqual(tests.map(t=>t.id),Array.from({length:48},(_,i)=>String(i+1).padStart(2,'0')))
assert.deepEqual([...sequence()].sort(),tests.map(t=>t.id),'every test has one place in the order')
assert.equal(scenes.length,17)
assert.deepEqual([ranks.A,ranks.B,ranks.C].map(r=>r.order.length),[9,13,26])
for(const s of scenes)assert.ok(tests.some(t=>t.scene===s.id),s.id+' is used')
const code=readdirSync(new URL('../src/',import.meta.url)).filter(f=>f.endsWith('.mjs')&&!f.startsWith('checks')).map(f=>readFileSync(new URL('../src/'+f,import.meta.url),'utf8')).join('\n')
for(const t of tests){
 assert.ok(sceneOf(t.scene)&&t.steps.length&&t.pass.length&&t.name,t.id)
 assert.ok(t.rank==='C'||t.focus,t.id+' says what to look at')
 for(const text of [t.focus,t.why,...t.steps.map(s=>s.text),...t.pass,...t.notes,...t.at.flatMap(a=>a.slice(4))])assert.equal(text.split('*').length%2,1,t.id+' '+text)
 for(const [step,from,to,speed] of t.at)assert.ok(t.steps[step]?.keys.length&&from<to&&speed>=1,t.id)
 if(t.after)assert.ok(testOf(t.after).scene===t.scene)
 // The pages, the jobs and the names of the buttons are those of the game.
 for(const key of t.steps.flatMap(s=>s.keys)){
  if(!key)continue
  const [cmd,a,b]=key.split(':')
  if(key[0]==='@')assert.ok(code.includes(key.slice(1)),t.id+' '+key)
  else if(cmd==='easy'&&a==='open')assert.ok(pages[b],t.id+' '+key)
  else if(cmd==='easy'&&a==='start')assert.ok(taskOf(b),t.id+' '+key)
  else assert.ok(code.includes("'"+cmd+(a?':':"'")),t.id+' '+key)
 }
}

// ---- a run ----
let run=freshRun({test:'09',scene:'stock'})
assert.equal(stepNow(run),0)
assert.equal(pressed(run,'easy',100),run,'a button on the way changes nothing')
run=pressed(run,'easy:start:frames',1000)
assert.deepEqual([run.done,run.marks],[[0],{0:1000}])
assert.deepEqual(moments(run,1000).map(m=>[m.state,m.left]),[['later',5640],['later',11280],['later',16920]])
assert.equal(slower(run,1000+5640-300,1000),null)
let slow=slower(run,1000+5640-200,1000)
assert.equal(slow.to,10)
assert.equal(slower(slow.run,1000+5640-150,1000),null,'sped up again on purpose')
slow=slower(slow.run,1000+5640-3,10)
assert.equal(slow.to,1)
assert.equal(slower(slow.run,1000+5640+10,10),null)
assert.equal(slower(slow.run,1000+11280-200,1000).to,10,'the next moment has its own turn')
assert.equal(moments(run,1000+5640+10)[0].state,'now')
assert.equal(moments(run,1000+5640+60)[0].state,'over')
assert.deepEqual(pressed(run,'easy:start:frames',9000).marks,{0:9000},'a second start counts anew')
// The last key of a later step also ends the steps before it, done by hand.
run=pressed(freshRun({test:'29',scene:'base'}),'shot:fire',50)
assert.deepEqual([run.done,stepNow(run)],[[0,1,2,3],4])
assert.deepEqual(tick(tick(run,4),0).done,[1,2,3,4])
assert.deepEqual(readRun(JSON.stringify(run)),run)
for(const bad of [null,'','{','{}','{"test":"99"}','{"test":"","scene":"nowhere"}'])assert.equal(readRun(bad),null)
assert.deepEqual(readRun('{"test":"01","done":[0,77],"marks":3}').done,[0])
assert.equal(readRun('{"test":"","scene":"crew"}').scene,'crew')
assert.equal(nextTest({test:''},{}),'01')
assert.equal(nextTest({test:'01'},{43:{}}),'38')
assert.equal(nextTest({test:'25'},{}),'33')
assert.equal(nextTest({test:'01'},Object.fromEntries(tests.map(t=>[t.id,{}]))),'')
assert.ok(goesOn({scene:'moonwalk'},'39')&&!goesOn({scene:'stock'},'09'))
assert.deepEqual(count({'01':{verdict:'pass'},'02':{verdict:'fail'}}),{pass:1,fail:1,hold:0,left:46,all:48})

// ---- in the headset ----
const v={}
v.guide=nextPage(v);assert.deepEqual(v.guide,{page:0});v.guide=nextPage(v);assert.equal(v.guide,null,'as before without a test')
v.pages=sheets(freshRun({test:'38',scene:'moonwalk'}))
assert.deepEqual(v.pages.map(p=>p.title.slice(3,5)),['38','38','44','44','39','39','40','40'])
for(const n of [0,1,2])assert.equal((v.guide=nextPage(v)).page,n)
v.guide={page:v.pages.length};assert.equal(nextPage(v),null)
v.debug={};v.guide={page:0};assert.equal(nextPage(v),null)
assert.deepEqual(sheets(freshRun({test:'07',scene:'landing'})),[])
assert.ok(!sheets(freshRun({test:'46',scene:'crew'})).some(p=>p.rows.join().includes('*')))

// ---- the title offers it only with the server of the tests ----
const ui={D:(a,b)=>b,ico:()=>'',button:(id,s)=>'<button data-key="'+id+'">'+s+'</button>'}
assert.ok(!departure(true,ui,[],[],'more').includes('check:list'))
assert.ok(departure(true,ui,[],[],'more',true).includes('check:list'))

// ---- the server ----
const cwd=fileURLToPath(new URL('../',import.meta.url))
async function serve(flags,ask){
 const child=spawn(process.execPath,['serve-vr.mjs','0','--no-open',...flags],{cwd,windowsHide:true}),gone=once(child,'exit')
 child.stderr.pipe(process.stderr,{end:false})
 try{
  const origin=String((await once(child.stdout,'data'))[0]).match(/http:\/\/127\.0\.0\.1:\d+/)[0]
  await ask((path,o={})=>fetch(origin+path,{...o,headers:{Origin:origin,...o.headers}}),origin)
 }finally{child.kill();await gone}
}
const post=(value,headers={})=>({method:'POST',body:JSON.stringify(value),headers:{'Content-Type':'application/json',...headers}})
await Promise.all([
 serve(['--checks'],async get=>{
  const page=await (await get('/')).text()
  assert.ok(page.includes('<meta name="debug-saves" content="on">'))
  const {saves}=await (await get('/checks/')).json()
  assert.ok(Array.isArray(saves))
  for(const id of saves.slice(0,2)){
   const r=await get('/checks/saves/'+id)
   assert.equal(r.status,200);assert.equal(r.headers.get('content-type'),'application/gzip')
  }
  for(const path of ['/checks/saves/nowhere','/checks/saves/../saves.json','/checks/saves/landing.json.gz','/checks/results.json','/private/debug-saves/saves.json'])assert.equal((await get(path)).status,404,path)
  assert.equal((await get('/checks/',{headers:{Origin:'https://example.com'}})).status,403)
  assert.equal((await get('/checks/',post({id:'01',verdict:'pass'},{Origin:'https://example.com'}))).status,403)
  assert.equal((await get('/checks/',post({id:'99',verdict:'pass'}))).status,400)
  assert.equal((await get('/checks/',post({id:'01',verdict:'great'}))).status,400)
  assert.equal((await get('/checks/',post({id:'01',verdict:'pass',memo:'x'.repeat(5000)}))).status,400)
  assert.equal((await get('/checks/',post({id:'01',memo:'x'.repeat(30000)}))).status,413)
  assert.equal((await get('/checks/',{method:'DELETE'})).status,405)
 }),
 serve([],async get=>{
  assert.ok(!(await (await get('/')).text()).slice(0,2000).includes('debug-saves'))
  assert.equal((await get('/checks/')).status,404)
 })
])
// Nothing of private/ is known to git.
assert.equal(execFileSync('git',['ls-files','private'],{cwd,encoding:'utf8'}),'')
const built=new URL('../play/LunarRobotFactorySimulator.html',import.meta.url),save=new URL('../private/debug-saves/saves/landing.json.gz',import.meta.url)
if(existsSync(save))assert.ok(!readFileSync(built,'utf8').includes(readFileSync(save).toString('base64').slice(200,400)))
console.log('checks96: 48 tests, 17 scenes')
