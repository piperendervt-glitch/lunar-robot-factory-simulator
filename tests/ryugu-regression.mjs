// Run separately from npm test. Requires the original v33 campaign saves.
//   node tests/ryugu-regression.mjs  (after the fresh v38 run in docs/driver43.md)
//   node tests/ryugu-regression.mjs --verify logs/ryugu40-intro-<run>
// Each section starts from exactly the file that its predecessor must reproduce.
// Compare the original run up to the first rail. Reinforced tracks cost
// more work, so use the independent unbroken v38 run from that point.
// --verify still checks every archived v37 world against the v33 originals.
import assert from 'node:assert/strict'
import {closeSync,copyFileSync,mkdirSync,mkdtempSync,openSync,readFileSync,readdirSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {availableParallelism} from 'node:os'
import {isDeepStrictEqual} from 'node:util'

const groups=[
 ['recheck','start','lifeSupport'],
 ['service','lifeSupport','ready','liquid','proof','aditParts','adit0','adit1','adit3','shift3','shift5','surfaceAgain'],
 ['mission','surfaceAgain','built400','caught']
]
const sections=groups.flatMap(([folder,...points])=>points.slice(1).map((stop,i)=>
 ({folder,start:points[i],stop})))
const input=folder=>'logs/rover38/'+folder+'/intro/'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const verify=process.argv[2]==='--verify'
const reinforced='logs/driver43/fresh/intro/'
const base=(folder,key)=>!verify&&read(input(folder)+key+'.json').driver?reinforced:input(folder)

// New zero-quantity cargo fields and their tariffs belong only to the schema.
// Independently check their values before comparing the rest without tolerance.
function compare(dir,folder,key){
 const actual=read(dir+key+'.json'),expected=read(input(folder)+key+'.json')
 assert.equal(expected.v,33)
 assert.equal(expected.seed,554)
 assert.equal(actual.v,verify?37:40)
 if(!verify&&expected.driver){
  const ref=read(reinforced+key+'.json')
  assert.equal(ref.v,38)
  assert.equal(ref.seed,554)
  assert.ok(!ref.accounts.adjusted&&ref.driver.sections.every(a=>a.supports===2&&!a.broken))
  for(const d of [actual.driver,ref.driver])for(const a of d.sections)a.feeds??=d.feeds
  assert.deepEqual(actual,{...ref,v:40},key+' reinforced world')
  assert.deepEqual(read(dir+key+'-rows.json'),read(reinforced+key+'-rows.json'),key+' ledger')
  return actual
 }
 assert.deepEqual(actual.operator,{seen:{},spoken:[],pending:[]})
 assert.deepEqual(actual.completions,[])
 delete actual.operator
 delete actual.completions
 for(const [name,price] of Object.entries({surveyPack:55,rockClaw:9,samplePod:32,launchBrace:11})){
  for(const table of [actual.plan.items,actual.equipment]){
   assert.equal(table[name],0)
   delete table[name]
  }
  assert.equal(actual.economy.prices[name],price*.95)
  delete actual.economy.prices[name]
 }
 for(const [name,base] of Object.entries({ryLaunch:90,ryArrival:140,ryGrip:75,ryWater:110,ryReturn:180})){
  assert.equal(actual.economy.contracts[name],base*1.2)
  delete actual.economy.contracts[name]
 }
 const rows=key+'-rows.json'
 assert.deepEqual(read(dir+rows),read(input(folder)+rows),key+' ledger')
 const {v,...world}=actual,{v:old,...previous}=expected
 if(!isDeepStrictEqual(world,previous)){
  const keys=Object.keys({...world,...previous}).filter(k=>!isDeepStrictEqual(world[k],previous[k]))
  assert.fail(key+' differs: '+keys.join(', '))
 }
 return actual
}

async function replay(out,dir,{start,stop,folder}){
 mkdirSync(dir,{recursive:true})
 if(start!=='start'){
  for(const suffix of ['.json','-rows.json'])copyFileSync(base(folder,start)+start+suffix,dir+start+suffix)
 }
 const env={...process.env,PASS31_DIR:out,PASS31_STOP:stop==='caught'?'':stop,
  PASS31_ALL:'1',PASS31_NEAR:'0',PASS36_PACK:'0'}
 const log=openSync(out+'/run.log','w')
 const args=['tests/through31.mjs','intro']
 if(start!=='start')args.push(start)
 const child=spawn(process.execPath,args,{env,stdio:['ignore',log,log]})
 closeSync(log)
 const code=await new Promise((resolve,reject)=>{
  child.on('exit',resolve)
  child.on('error',reject)
 })
 assert.equal(code,0,out+'/run.log')
}
async function run(root,section,verify){
 const {start,stop,folder}=section
 const out=root+'/'+stop,dir=out+'/intro/'
 if(!verify)await replay(out,dir,section)
 if(start!=='start')for(const suffix of ['.json','-rows.json']){
  const file=start+suffix
  assert.ok(readFileSync(dir+file).equals(readFileSync(base(folder,start)+file)),file)
 }
 const keys=readdirSync(dir).filter(f=>f.endsWith('-rows.json')).map(f=>f.slice(0,-10)).filter(k=>k!==start)
 assert.ok(keys.includes(stop),stop)
 let end
 for(const key of keys){
  const w=compare(dir,folder,key)
  if(key===stop)end=w
 }
 console.log('PASS',start,'→',stop,keys.length,'complete world & ledger pairs',
  Math.round(end.t*30),'ticks',end.t/86400,'d',Object.keys(end.accounts.paid).length,'contracts',end.credits,'Cr')
 return keys.length
}

for(const [i,[folder,first]] of groups.entries())if(i){
 const prev=groups[i-1]
 assert.equal(first,prev.at(-1))
 for(const suffix of ['.json','-rows.json']){
  const name=first+suffix
  assert.ok(readFileSync(input(prev[0])+name).equals(readFileSync(input(folder)+name)),name)
 }
}
assert.equal(process.argv.length,verify?4:2)
if(verify)assert.match(process.argv[3],/^logs[\\/]ryugu40-intro-[a-z0-9]+$/i)
const root=verify?process.argv[3]:mkdtempSync('logs/ryugu40-intro-')
console.log('seed 554, Intro, standard payload, PASS31_ALL=1, output',root)
const jobs=sections.slice(),n=Math.min(availableParallelism(),Number(process.env.RYUGU_JOBS||8))
assert.ok(n>=1)
let checked=0,errors=0
await Promise.all(Array.from({length:n},async()=>{
 while(jobs.length){
  const section=jobs.shift()
  try{
   const count=await run(root,section,verify)
   checked+=count
  }
  catch(e){console.error(section,e);errors++}
 }
}))
assert.equal(errors,0)
// 27 checkpoints through lifeSupport, 90 more through surfaceAgain,
// and the last 15, including the independent final orbital capture.
assert.equal(checked,132)
console.log(verify?'PASS v33 → v37':'PASS v40 reinforced replay',sections.length,'connected sections,',checked,'saved worlds and ledgers')
