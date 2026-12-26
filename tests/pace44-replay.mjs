// Reference digests are from the stage 0 tree, before any speed changes.
// --before replays the same commands with that archived source tree.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {advanced33} from './advanced33.mjs'
import {before61} from './additions61.mjs'
import {before67} from './additions67.mjs'

const before=process.argv.includes('--before')
const src=new URL(before?'../logs/pace44/before/src/':'../src/',import.meta.url)
const {advanceTicks,command,init,restorePower}=await import(new URL('sim.mjs',src))
const {fieldLaunch}=await import(new URL('field.mjs',src))
const {collectorFree}=await import(new URL('line-build.mjs',src))
const day=86400
const expected={
 cut:[246,'73b633a0eebc24dd8764a4891514284d83e7161244eae8fac392f6646c6448e8'],
 unload:[937,'13d5d4944d0d2fa7caa50cae49a459d3b765b01261864d92df7f75452a380a4d'],
 frame:[207010,'e77ea6ce2f5c77b59fa7e64ade2587dde1a817d2a78f8c5940ae8717e4ce6630'],
 pickup:[8170502,'ccc525c37544289f559527f070e468a9f52e253b1c76951b6d193bac05044700'],
 intro:[12960000,'f43c60fa3193a5020849682b0bfa72ffb1c3838ed4d22d9d37d3ffc62fc0987a'],
 cargo:[2240902393,'865168cde09ccd9696991a35d18272a42090e9d3b746b952f5f951d10c5c8c32'],
 warehouse:[2240920491,'1d69e0ce1d680db3cff4db6024f44d28146c069c6af8f4363c3b021cf2fb59ae'],
 carry:[2240922062,'0855b1e9bc51b9215ff086ca6c28516b91f708d06f688ce71e8f405b63a857bf'],
 erector:[2241007375,'637f9748eec0dfac49941cc892dd09ea13459eabd2e5693908275179d2ce20bc'],
 repair:[2266318916,'de6b0537473e8b45da424fa609e2f595553903ee54b1f0ffdd875facd692e141']
}
// Request 61: the first shot now fires a shell and waits for a builder, so
// everything after it runs 7,892 ticks later with 1.39 kg less feed. The run
// without a shot still gives the older digests above.
if(!before)Object.assign(expected,{
 cargo:[2240910285,'3c801435dd60cd737765bdafe7dd7786249679383c02a87f53b52fe40d911055'],
 warehouse:[2240928383,'57d46a24c0a12af0a7a7ddf6e6fc4ebd80d05fbcee22c5e033e7c676e1a74fa3'],
 carry:[2240929954,'8b555327254d1e1a1ffce6cd6252daa72355660330bc0e2311621311df3d516d'],
 erector:[2241015269,'5932332db095d66402d7579ca56575d7bfbf0da1e9d6909598d4f34182b66263'],
 repair:[2266326810,'35e8f3b9dc2194c315b4513000e76e84d1908c7390e757c7fe068dd748e96d31']
})
const unchanged={cut:1,unload:1,frame:1,pickup:1,intro:1}
const digest=w=>createHash('sha256').update(JSON.stringify(w)).digest('hex')
let count=0
function check(w,key){
 // The tick is a diagnostic alongside the hash. The actual save (including
 // fractional w.t, all work in progress and the ledger) is never rounded.
 // The workshop has no orders throughout either run. Check both v40
 // meters in full, then compare every existing field with its v38 SHA.
 assert.equal(w.v,before?38:40)
 const {growth,waitLog,...previous}=w
 const [tick]=expected[key]
 if(!before){
  const intro=tick<=expected.intro[0],start=intro?0:2232932048
  const pv=4*1361*6*.045/1000 // Three installed panels plus one tower.
  // A frame adds 30 kg. The damaged section is removed from installed
  // mass on the failed shot, and counted again after its repair.
  const samples=intro?[[0,0,3,0,0],[207010,0,3,0,30]]:[
   [start,1,7,pv,185799.24931952637],[2232946158,1,7,pv,146727.79728823935],
   [expected.repair[0],1,7,pv,186099.24931952637]]
  assert.deepEqual(growth,{samples:samples.filter(([t])=>t<=tick).map(([t,...q])=>[t/30,...q])},key+' installed quantities')
  assert.deepEqual(waitLog,{runs:[[start,tick,'idle']],totals:{idle:tick-start}},key+' workshop wait')
 }
 const compare=key in unchanged?before61:before67
 const actual=[Math.round(w.t*30),digest(before?w:compare({...previous,v:38}))]
 if(before)console.log(key,JSON.stringify(actual))
 assert.deepEqual(actual,expected[key],key+' entire save')
 count++
}
function send(w,cmd,args){
 assert.equal(command(w,cmd,args,0),'',JSON.stringify([cmd,args]))
}
function until(w,seconds,done){
 if(!done())advanceTicks(w,30*seconds,undefined,()=>done()||!!w.tip||!!w.rovers[0].stalled)
 assert.ok(done()&&!w.tip&&!w.rovers[0].stalled,String(done))
}
function branch(w,ticks){
 const saved=()=>restorePower(JSON.parse(JSON.stringify(w)))
 const copy=saved()
 advanceTicks(w,ticks)
 advanceTicks(copy,1)
 advanceTicks(copy,ticks-1)
 assert.deepEqual(restorePower(JSON.parse(JSON.stringify(copy))),saved(),'mid-trip save and resume')
}
{
 const w=fieldLaunch(init()),r=w.rovers[0]
 send(w,'target',[0,'point',null,{x:-1,y:-5}])
 until(w,120,()=>!r.goal)
 send(w,'operate',[0,'cut'])
 until(w,120,()=>r.load>50)
 check(w,'cut')
 branch(w,60)
 until(w,120,()=>!r.operation)
 assert.equal(r.load,200)
 send(w,'operate',[0,'unload'])
 until(w,120,()=>w.delivered===200)
 check(w,'unload')
 send(w,'configure',['sieve',1,'all'])
 until(w,3600,()=>w.feed>=30)
 send(w,'request',[0,0,1,'',0,'frame',false,''])
 until(w,12000,()=>w.cells.length>1)
 check(w,'frame')
 send(w,'haul',['repeat'])
 send(w,'order',['small',{feed:120}])
 until(w,4*day,()=>!!r.freight)
 check(w,'pickup')
 until(w,day,()=>w.packedFeed===120)
 advanceTicks(w,5*day*30-Math.round(w.t*30))
 check(w,'intro')
}
{
 const w=advanced33(restorePower),r=w.rovers[0],d=w.driver
 const kit={coilKit:10,pulser:1,rotorBank:1,driverHead:1}
 send(w,'driver',['fire',{}])
 until(w,day,()=>!d.shot)
 assert.equal(d.sections[0].broken.mode,'slide')
 send(w,'order',['large',kit])
 until(w,4*day,()=>!!r.freight)
 check(w,'cargo')
 until(w,day,()=>Object.entries(kit).every(([k,n])=>w.equipment[k]===n)&&collectorFree(w))
 check(w,'warehouse')
 send(w,'driver',['build',{work:'repair',at:0,supports:2}])
 until(w,day,()=>w.lineWork.phase==='unload'&&r.y<-16)
 assert.equal(r.load,99+w.lineWork.builderKg)
 check(w,'carry')
 branch(w,30*30)
 until(w,day,()=>!w.lineWork&&collectorFree(w))
 check(w,'erector')
 until(w,15*day,()=>!d.job)
 assert.ok(!d.sections[0].broken&&d.sections[0].supports===2)
 check(w,'repair')
}
assert.equal(count,10)
console.log('PASS 44 intro and advanced,',count,'complete saved worlds, mid-cut and mid-haul reloads')
