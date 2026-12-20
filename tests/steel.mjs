import assert from 'node:assert/strict'
import {advanceTicks,command,init,restorePower,step} from '../src/sim.mjs'
import {metalQuote,metalMass,bathCapacity,METAL} from '../src/metallurgy.mjs'
import {testCoupon,coreBlank,fitCores,takeCores,returnCores} from '../src/steel.mjs'
import {steelPanel} from '../src/steel-ui.mjs'
import {motor} from '../src/drives.mjs'
import {bill} from '../src/machines.mjs'
import {configure} from '../src/power.mjs'

const near=(a,b,t=1e-7)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const shop=()=>{
 const w=init({tier:'heavy',items:{starter:1,rails:1,builder:1,reactor:1,battery:1,furnace:1}})
 Object.assign(w.equipment,{mre:1,extruder:1,lathe:1,tester:1,bearing:1,glassworks:1,chip:2})
 w.tailings=480;w.tailingsFe=14;w.tailingsOre=10;w.feed=80
 w.cells.push({...w.cells[0],id:98,x:1,k:'coil'})
 return w
}
const kg=bag=>Object.entries(bag).reduce((s,[k,n])=>s+n*(metalMass[k]??1),0)
const start=(w,id)=>assert.equal(command(w,'metal',[id]),'',id)
function finish(w){
 advanceTicks(w,30*200000,undefined,()=>!w.metal.job)
 assert.ok(!w.metal.job)
 const m=w.metal,e=m.energy
 near(e.electric,e.heat+e.electrolysis+e.loss,.02)
 near(e.electric,e.radiated+e.electrolysis+(m.T-METAL.room)*bathCapacity(m),.02)
}
function make(w,id){
 const q=metalQuote(w,id)
 if(id!=='dump')near(kg(q.input),kg(q.output))
 start(w,id);finish(w)
}

const fresh=shop()
start(fresh,'lowSi')
assert.equal(fresh.tailings,420)
advanceTicks(fresh,30*6000)
assert.ok(fresh.metal.stock.lowSi>0)
const slow=copy(fresh),fast=copy(fresh)
for(let i=0;i<2000;i++)step(slow)
advanceTicks(fast,2000)
assert.deepEqual(fast,slow)
finish(fresh)
near(fresh.metal.stock.lowSi,5.97)
near(fresh.metal.steelSi.lowSi,100*.09/5.97)
near(fresh.metal.alloySi,0);near(fresh.metal.stock.iron,0)
near(fresh.metal.stock.lowSi+fresh.metal.oxygenMade+fresh.metal.slag,60)
make(fresh,'dump');make(fresh,'melt')
for(const [route,grade] of [['rollCore','pulse'],['blendCore','integral'],['chillCore','fail'],['laminations','fail']]){
 const w=copy(fresh)
 if(route==='laminations'){
  make(w,'mold');make(w,'ingot');make(w,'plate')
  near(w.metal.steelSi.plate,100*.6/7.74)
 }else if(route!=='rollCore')make(w,'mold')
 make(w,route)
 const first=w.metal.steelLots.laminations[0]
 assert.equal(first.route,route)
 const oldChips=w.metal.stock.chips,oldSi=oldChips*w.metal.steelSi.chips/100
 assert.equal(w.metal.steelTest,null)
 assert.equal(first.hc,undefined)
 const display=()=>steelPanel(w,(en,ja)=>ja)
 assert.match(display(),/未測定/)
 assert.doesNotMatch(display(),/保磁力/)
 assert.equal(metalQuote(w,'rackCoreFe').err,'impure')
 w.equipment.tester=0
 assert.equal(metalQuote(w,'steelTest').err,'missing')
 w.equipment.tester=1
 start(w,'steelTest')
 assert.equal(w.metal.stock.laminations,0)
 assert.equal(w.metal.steelLots.laminations.length,0)
 configure(w,'metal',1,'off');advanceTicks(w,30*60)
 assert.equal(w.metal.job.p,0)
 assert.equal(w.metal.steelTest,null)
 configure(w,'metal',1,'all')
 advanceTicks(w,30*1240)
 assert.equal(w.metal.job.stage,'service')
 assert.equal(w.metal.steelTest,null)
 const resumed=copy(w)
 finish(resumed);finish(w)
 assert.deepEqual(resumed.metal,w.metal)
 assert.match(display(),/保磁力/)
 assert.equal(w.metal.steelTest.grade,grade)
 const strip=grade==='fail'?0:.024
 near(w.metal.stock.coreStrip,strip)
 near(w.metal.stock.chips,oldChips+4-strip)
 near(w.metal.steelSi.chips*w.metal.stock.chips/100,oldSi+first.si*(4-strip)/100)
 if(strip){
  assert.equal(metalQuote(w,'steelTest').err,'slots')
  Object.assign(w.metal.stock,{motor:1,plate:1,aluminium:1,fiber:1})
  start(w,'rackCoreFe')
  near(w.metal.stock.coreStrip,0)
  finish(w)
  assert.equal(w.metal.coreRacks.coreFe[0].grade,grade)
  assert.ok(w.metal.coreAligned)
 }else{
  assert.equal(metalQuote(w,'rackCoreFe').err,'impure')
  const expected=w.metal.alloySi+Math.min(6,w.metal.stock.chips)*w.metal.steelSi.chips/100
  make(w,'remelt')
  near(w.metal.alloySi,expected)
 }
}
// Same mill, different deposits. A route cannot guarantee a readout.
for(const [fe,blend,chill] of [[12.5,'pulse','fail'],[14,'integral','fail'],[16.5,'integral','integral']]){
 const lo=15/(.70*fe+.15),hi=100/(.85*fe+1)
 assert.equal(testCoupon(coreBlank('blendCore',.8*lo+.2*hi)).grade,blend)
 assert.equal(testCoupon(coreBlank('chillCore',hi)).grade,chill)
}
{
 const w=copy(fresh)
 make(w,'rollCore');make(w,'mold');make(w,'chillCore')
 const [a,b]=w.metal.steelLots.laminations
 w.metal.stock.winding=2;w.equipment.bearing=2
 for(const blank of [a,b]){
  near(metalQuote(w,'motor').steps.at(-1).J,60*motor('earth',1,blank).input)
  start(w,'motor');finish(w)
 }
 const m=w.metal
 assert.deepEqual(m.steelLots.motor,[a,b])
 const assembly=metalQuote(w,'lRover').machine
 assert.deepEqual(assembly.motorCores,[a,b])
 const [ma,mb]=[a,b].map(c=>motor('earth',1,c))
 near(assembly.motorHours,Math.min(ma.hours,mb.hours))
 near(assembly.efficiency,(ma.output+mb.output)/(ma.input+mb.input)*.952576)
 const pair=takeCores(m,'motor',2)
 assert.deepEqual(m.steelLots.motor,[])
 returnCores(m,'motor',pair)
 assert.deepEqual(m.steelLots.motor,[a,b])
 const machine=fitCores(bill('lBelt'),[a])
 const previous=machine.speed
 fitCores(machine,[b])
 assert.ok(machine.speed<previous)
 near(machine.motorHours,mb.hours)
}
console.log('PASS powered material tests, three readout grades, FIFO motor characteristics, stock, heat and deterministic resume')
