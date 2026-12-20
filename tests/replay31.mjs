import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower,SAVE_VERSION,step} from '../src/sim.mjs'
import {orders} from './driver31-estimate.mjs'

const read=name=>JSON.parse(readFileSync((process.env.PASS31_DIR||'logs/pass31')+'/'+name+'.json'))
const roundTrip=w=>restorePower(JSON.parse(JSON.stringify(w)))
const names=process.argv.slice(2)
for(const name of names.length?names:['intro/logistics','intro/arrival','intro/ballistic','intro/under']){
 const raw=read(name),bulk=roundTrip(raw),singles=roundTrip(raw)
 assert.equal(bulk.v,SAVE_VERSION)
 const ticks=3600
 for(let i=0;i<ticks;i++)step(singles)
 advanceTicks(bulk,ticks)
 // Fail on the first different section, without dumping an entire base.
 const compare=(a,b)=>{
  const x=JSON.parse(JSON.stringify(a)),y=JSON.parse(JSON.stringify(b))
  for(const key of new Set([...Object.keys(x),...Object.keys(y)]))assert.deepEqual(x[key],y[key],name+' '+key)
 }
 compare(bulk,singles)
 const day=86400*30
 let split=roundTrip(raw)
 advanceTicks(bulk,day-ticks)
 for(const n of [1,31,2354,130333,day-1-31-2354-130333]){
  advanceTicks(split,n)
  split=roundTrip(split)
 }
 compare(bulk,split)
 console.log('PASS 3600 single ticks, 1 day bulk vs 5 saves',name,bulk.t,bulk.credits)
 if(name.endsWith('/caught')){
  const dir=name.slice(0,-'caught'.length)
  const w=roundTrip(read(dir+'built700'))
  const issue=cmd=>assert.equal(executeCommand(w,{cmd:'driver',args:[cmd,orders.fast]}),'')
  const until=done=>{
   advanceTicks(w,6*day,undefined,()=>!!done()||!!w.tip)
   assert.ok(done()&&!w.tip,name)
  }
  issue('receiver')
  until(()=>w.driver.customers.orbit.ready<=w.t)
  issue('fire')
  until(()=>w.accounts.paid.orbital)
  compare(w,read(dir+'orbital'))
  until(()=>!w.driver.shot&&!w.driver.flying?.length)
  assert.equal(w.driver.result.caught,true)
  compare(w,raw)
  console.log('PASS 700 m restart, receiver, fire, contract, capture',name)
 }
}
