import assert from 'node:assert/strict'
import {init,command,rates,advanceTicks,step,dock,outlook} from '../src/sim.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {coreBlank} from '../src/steel.mjs'
import {gridOverview,gridInfo,gridOptions} from '../src/line-grid-ui.mjs'

const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
const tower=()=>({x:18,y:-54,height:6,extra:1,metres:200,ready:true,k:'pv',ridge:true,id:'t1',line:[]})
const route=[dock,{x:18,y:-52}]
function setup(options={},realism={}){
 const w=init({tier:'heavy',items:{reactor:1,battery:1},realism})
 w.winter.towers.push(tower())
 const l=lineQuote(w,'grid',route,options)
 w.lines.push({...l,err:'',ready:true,built:l.length,commissioned:0})
 return w
}
const feeder=w=>rates(w).feeders[w.lines[0].id]
const issue=(w,action)=>command(w,'grid',[w.lines[0].id,action])
{
 const w=init(),opt={ac:true,overhead:true,protect:true}
 assert.equal(lineQuote(w,'grid',route,opt).err,'site')
 w.winter.towers.push(tower())
 const l=lineQuote(w,'grid',route,opt)
 assert.equal(l.err,'metal')
 assert.deepEqual(l.parts,{cable:1,column:9,relayFe:1,inverter:2,laminations:2,winding:8})
 close(l.kg,137.81);close(l.kg-l.local,4)
 assert.match(gridOptions(opt,true),/継電器/)
 assert.match(gridInfo(w,l,true),/鉄心/)
 assert.equal(lineQuote(w,'grid',route,{ac:true,volt:777}).err,'invalid')
 Object.assign(w.metal.stock,l.parts)
 const cores=[coreBlank('rollCore',3.2),coreBlank('laminations',6)]
 w.metal.steelLots.laminations=cores
 const original=rates(w).lunar
 assert.equal(command(w,'line',['grid',route,opt]),'')
 assert.equal(w.metal.steelLots.laminations.length,0)
 for(const part in l.parts)assert.equal(w.metal.stock[part],0)
 const installed=w.lines[0]
 assert.deepEqual(installed.cores,cores)
 assert.equal(issue(w,'open'),'missing')
 advanceTicks(w,9000,undefined,()=>installed.built>2)
 assert.ok(installed.built>2&&!installed.ready&&w.rovers[0].load>0)
 close(rates(w).lunar,original)
 assert.equal(feeder(w),undefined)
 advanceTicks(w,30000,undefined,()=>!w.lineWork)
 assert.ok(!w.lineWork&&installed.ready&&installed.delivered>0)
 close(installed.grid.input,installed.delivered+installed.grid.heat)
 const q=feeder(w)
 close(q.net,rates(w).lunar)
 assert.ok(q.core>.048&&q.net<original)
 assert.match(gridOverview(w,rates(w),true),/母線/)
}
{
 const w=setup(),l=w.lines[0],base=rates({...w,lines:[]}).lunar
 const q=feeder(w)
 assert.ok(q.net>base)
 close(rates(w).gen,10+q.net)
 // The dedicated pair did not vanish. Selecting it explicitly must
 // disconnect the new line rather than count both as generation.
 assert.equal(issue(w,'bypass'),'')
 close(feeder(w).sent,0);close(rates(w).lunar,base)
 assert.equal(issue(w,'open'),'')
 close(rates(w).lunar,0)
 assert.equal(issue(w,'connect'),'')
 assert.equal(issue(w,'arm'),'missing')
 assert.equal(command(w,'configure',['grid'+l.id,2,'night']),'')
 close(rates(w).lunar,0)
 assert.equal(feeder(w).coil.rank,2)
 command(w,'configure',['grid'+l.id,0,'all'])
 close(feeder(w).net,q.net)
 const slow=copy(w),fast=copy(w)
 let saved=copy(w)
 for(let i=0;i<1801;i++)step(slow)
 advanceTicks(fast,1801)
 for(const n of [12,567,978,244]){advanceTicks(saved,n);saved=copy(saved)}
 assert.deepEqual(copy(fast),copy(slow));assert.deepEqual(copy(fast),saved)
 close(fast.lines[0].grid.input,fast.lines[0].delivered+fast.lines[0].grid.heat)
}
{
 // Keep sky sampling real. Set the accumulated damage at either side
 // of a known threshold to test the modeled event, not a UI flag.
 const cut=setup({},{meteor:true}),l=cut.lines[0]
 l.grid.age=l.grid.breakAge-.5
 advanceTicks(cut,30)
 assert.equal(l.fault,'break')
 assert.equal(feeder(cut).net,0)
 assert.ok(l.delivered>0&&l.faultAt<=l.length)
}
for(const protect of [false,true]){
 const w=setup({protect},{charged:true}),l=w.lines[0],g=l.grid
 g.dust=g.dustLimit
 advanceTicks(w,1800)
 assert.equal(l.fault,'short')
 assert.equal(feeder(w).net,0)
 const before=JSON.stringify(w)
 outlook(w)
 assert.equal(JSON.stringify(w),before)
 step(w)
 const resume=copy(w)
 advanceTicks(w,240);advanceTicks(resume,240)
 assert.deepEqual(copy(w),copy(resume))
 assert.equal(g.burned,!protect)
 if(protect){
  assert.equal(g.relay.closed,false)
  assert.equal(g.relay.count,1)
  assert.ok(g.relay.J>0&&g.damage>0)
 }else assert.ok(g.damage>=2000)
 assert.equal(issue(w,'bypass'),'')
 assert.equal(rates(w).lunar>0,protect)
}
{
 // The Earth desk cannot know the minute of the next meteor or the
 // breakdown threshold. Its projection must nevertheless remain finite.
 const w=setup({overhead:true},{meteor:true,charged:true}),l=w.lines[0]
 delete l.grid.breakAge;delete l.grid.dustLimit
 l.spans=[]
 assert.ok(Number.isFinite(outlook(w).generation))
 assert.doesNotMatch(gridOverview(w,rates(w),true),/NaN|Infinity/)
}
{
 // Nominal breaker current is exceeded on a long 500 V feed. Opening
 // the circuit does not switch off the nuclear heat source or its dose.
 const w=init({tier:'heavy',items:{reactor:1,battery:1},realism:{remote:true}})
 w.fission={ready:true,running:true,x:-300,y:-400,length:520,volt:500,shield:0}
 const l=lineQuote(w,'grid',[dock,{x:-300,y:-398}],{protect:true})
 w.lines.push({...l,err:'',ready:true,built:l.length})
 const initial=rates(w)
 close(initial.fission.amps,20)
 assert.ok(feeder(w).overload)
 advanceTicks(w,60)
 const after=rates(w)
 close(after.fission.net,0);close(after.fission.kw,10)
 close(initial.fission.rate,after.fission.rate)
 assert.ok(w.coreDose>0)
}
console.log('PASS feeder installation, FIFO cores, transfer, schedules, meteor break, dust short, relay trip and replay')
