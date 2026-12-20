import assert from 'node:assert/strict'
import {init,advanceTicks,step,command,rates,freight} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {metalQuote,metalMass,metalPayload,bathCapacity,METAL} from '../src/metallurgy.mjs'
import {GLASS} from '../src/glassworks.mjs'

const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const save=w=>JSON.parse(JSON.stringify(w))
const order=(w,id)=>command(w,'metal',[id])
const advance=(w,seconds)=>advanceTicks(w,Math.round(seconds*30))
function shop(){
 const w=init()
 Object.assign(w.equipment,{mre:1,extruder:1,lathe:1,glassworks:1,coater:1,dopant:1,controller:2,harness:2})
 Object.assign(w,{tailings:240,tailingsFe:14,tailingsOre:10,feed:40})
 return w
}
function balance(w){
 const m=w.metal,e=m.energy
 const stored=(m.T-300)*bathCapacity(m)+(m.bed-300)*METAL.bed+
  (m.glassT-300)*(m.job?.steps[m.job.index].capacity||0)
 close(e.electric,e.heat+e.electrolysis+e.loss,.01)
 close(e.electric,e.radiated+e.electrolysis+stored,.01)
 close(e.radiated,e.panel+e.liner+e.bed+e.glass,.01)
 const r=rates(w).metal
 assert.ok(r.panel<=r.rejection+1e-9&&r.panel>=0)
}
// Weigh everything between operations. The gas outlet is open in this
// fixture. The original nozzle and crucible remain in the machine mass,
// now replaced by the exact mass of their spares.
function mass(w){
 const m=w.metal
 assert.ok(!m.job)
 let kg=w.feed+w.tailings+m.vented+m.dumped+m.slag+m.spent+m.spentNozzles+2*m.spentCrucibles
 for(const [key,n] of Object.entries(m.stock))kg+=n*metalMass[key]
 for(const key of ['controller','harness','dopant','crucible','nozzle'])kg+=w.equipment[key]*freight[key].mass
 return kg
}
function finish(w){
 advanceTicks(w,200000*30,undefined,w=>!w.metal.job)
 assert.equal(w.metal.job,null)
 assert.equal(w.metal.glassT,300)
 balance(w)
}
function make(w,id){
 const original=mass(w)
 assert.equal(order(w,id),'',id)
 finish(w)
 assert.equal(w.metal.last,id)
 close(mass(w),original)
}
{
 const w=shop()
 assert.equal(order(w,'glass'),'metal')
 assert.equal(order(w,'silicon'),'metal')
 const initial=mass(w)
 assert.equal(order(w,'deep'),'')
 w.tailingsFe=16.5;w.tailingsOre=14
 finish(w)
 close(w.metal.alloySi,.6)
 close(w.metal.slagFe,1.26);close(w.metal.slagTi,1.65)
 const q=metalQuote(w,'glass')
 close(q.transmission,.869716384065)
 const {slag,slagFe,slagTi}=w.metal
 assert.equal(order(w,'glass'),'')
 close(metalPayload(w.metal),w.metal.stock.iron+slag)
 close(w.metal.slagFe,slagFe*(1-20/slag));close(w.metal.slagTi,slagTi*(1-20/slag))
 assert.equal(w.metal.stock.glass,0)
 assert.equal(order(w,'dump'),'busy')
 const at=w.t
 finish(w)
 close(w.t-at,q.seconds,.14)
 assert.equal(w.metal.glassMade,1)
 close(w.metal.glassStock.glass[0],q.transmission)
 make(w,'silicon')
 close(w.metal.alloySi,.15)
 assert.equal(order(w,'silicon'),'metal')
 for(const id of ['dose','fiber','cloth','cable','mold','ingot','rod'])make(w,id)
 assert.equal(w.metal.fiberMade,8)
 const remaining=.15*(1-6.5/(7.74-.45))
 close(w.metal.alloySi,remaining)
 assert.equal(order(w,'pv'),'')
 close(w.metal.job.transmission,q.transmission)
 assert.deepEqual(w.metal.glassStock.glass,[])
 assert.equal(w.metal.stock.cable,0)
 assert.equal(w.metal.stock.pv,0)
 close(metalPayload(w.metal),w.metal.stock.iron+w.metal.slag+28.05)
 finish(w)
 assert.equal(w.metal.stock.pv,1)
 close(w.metal.stock.silicon,.3);close(w.metal.stock.dose,.95)
 assert.equal(w.equipment.controller,1)
 close(w.metal.crucible,11/12)
 close(mass(w),initial)
 for(const id of ['dump','deep','darkGlass','blank','mold','ingot','rod','reflector'])make(w,id)
 assert.equal(w.metal.stock.reflector,1)
 assert.equal(w.equipment.controller+w.equipment.harness,0)
 close(w.metal.crucible,10/12)
 close(mass(w),initial)
}
{
 const w=shop()
 w.metal.slag=20;w.metal.slagFe=2;w.metal.slagTi=3
 assert.equal(order(w,'glass'),'impure')
 assert.equal(w.metal.slag,20)
 make(w,'dump')
 assert.equal(w.metal.slag+w.metal.slagFe+w.metal.slagTi,0)
 make(w,'darkGlass')
 assert.equal(w.metal.stock.glass,0)
 close(w.metal.glassStock.darkGlass[0],.071835132721)
 assert.equal(order(w,'lens'),'metal')
 w.metal.nozzle=0
 assert.equal(order(w,'glassFiber'),'nozzle')
 assert.equal(order(w,'nozzle'),'spares')
 w.equipment.nozzle=1
 make(w,'nozzle')
 assert.equal(w.metal.spentNozzles,1)
 make(w,'glassFiber')
 close(w.metal.nozzle,1-1/GLASS.nozzle)
 w.metal.crucible=0
 assert.equal(order(w,'pv'),'crucible')
 assert.equal(order(w,'crucible'),'spares')
 w.equipment.crucible=1
 make(w,'crucible')
 assert.equal(w.metal.spentCrucibles,1)
 assert.equal(w.metal.crucible,1)
 for(const part of ['controller','harness']){
  w.equipment[part]=0
  assert.equal(order(w,'pv'),'spares')
  assert.equal(order(w,'reflector'),'spares')
  w.equipment[part]=1
 }
 w.equipment.dopant=0
 assert.equal(order(w,'dose'),'spares')
 w.equipment.coater=0
 assert.equal(order(w,'pv'),'missing')
 w.equipment.glassworks=0
 assert.equal(order(w,'fiber'),'missing')
}
{
 const w=shop()
 make(w,'deep')
 make(w,'glass')
 close(metalQuote(w,'lens').transmission,.92*(.869716384065/.92)**5)
 for(const id of ['lens','glassBlock','fiber','cloth','insulation','jacket','mold','ingot','rod','brace'])make(w,id)
 assert.equal(w.metal.stock.cable,1)
 assert.equal(w.metal.stock.brace,1)
 assert.equal(w.metal.stock.insulation,1)
 assert.equal(w.metal.stock.glassBlock,1)
 assert.equal(w.metal.stock.lens,1)
 for(const id of ['cloth','deep','mold','ingot','plate','shellWrap'])make(w,id)
 assert.equal(w.metal.stock.shellWrap,1)
}
{
 // A final complete draw or coating is permitted. No partial operation
 // can silently use a fresh tool after the last usable cycle.
 const w=shop()
 w.metal.nozzle=1/8
 make(w,'fiber')
 close(w.metal.nozzle,0)
 assert.equal(order(w,'fiber'),'nozzle')
 w.metal.crucible=1/12
 Object.assign(w.metal.stock,{blank:2,aluminium:1,rod:12})
 const at=mass(w)
 assert.equal(order(w,'reflector'),'')
 advance(w,600)
 close(w.metal.crucible,1/24)
 assert.equal(w.metal.stock.reflector,0)
 const resumed=save(w)
 finish(w)
 finish(resumed)
 assert.deepEqual(w,resumed)
 close(w.metal.crucible,0)
 assert.equal(order(w,'reflector'),'crucible')
 close(mass(w),at)
}
{
 // Leave the annealer without grid power during its soak. After power
 // returns neither progress nor finished stock can jump ahead of reheat.
 const w=shop()
 const q=metalQuote(w,'darkGlass')
 assert.equal(order(w,'darkGlass'),'')
 advanceTicks(w,24000*30,undefined,w=>w.metal.job?.stage==='anneal')
 assert.equal(w.metal.job.stage,'anneal')
 close(rates(w).metal.kw,q.anneal.kw)
 advance(w,105)
 close(w.metal.job.p,1/6)
 const joules=w.metal.energy.electric
 configure(w,'metal',0,'off')
 advance(w,3600)
 close(w.metal.job.p,1/6)
 close(w.metal.energy.electric,joules)
 assert.ok(w.metal.glassT<873)
 balance(w)
 configure(w,'metal',1,'all')
 advance(w,5)
 close(w.metal.job.p,1/6)
 assert.ok(rates(w).metal.recovery>0)
 assert.equal(w.metal.glassMade,0)
 finish(w)
 assert.equal(w.metal.glassMade,1)
}
{
 // An operator pause during drawing stops wear, but hot baffles still
 // radiate. Resume and cross the reheat and draw boundaries 3 ways.
 const w=shop()
 assert.equal(order(w,'fiber'),'')
 advance(w,7800)
 assert.equal(w.metal.job.stage,'draw')
 const wear=w.metal.nozzle
 close(wear,1-w.metal.job.p/GLASS.nozzle)
 assert.equal(order(w,'pause'),'')
 advance(w,1000)
 close(w.metal.nozzle,wear)
 assert.ok(w.metal.glassT<1473)
 balance(w)
 assert.equal(order(w,'pause'),'')
 const slow=save(w),mixed=save(w)
 advance(w,180)
 for(let i=0;i<180*30;i++)step(slow)
 advanceTicks(mixed,3127)
 const resumed=save(mixed)
 advanceTicks(resumed,180*30-3127)
 assert.deepEqual(slow,w)
 assert.deepEqual(resumed,w)
 finish(w)
 close(w.metal.nozzle,7/8)
}
console.log('PASS glass materials, reserved tools, annealing, refining, lamination, mass, power, restart and tick replay')
