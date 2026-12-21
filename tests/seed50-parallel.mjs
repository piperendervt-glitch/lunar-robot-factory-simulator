import assert from 'node:assert/strict'
import {init,foundation,frameMass,command,advanceTicks,restorePower,rates,roverInventory,BAY} from '../src/sim.mjs'
import {configure} from '../src/power.mjs'
import {lineIds,bill} from '../src/machines.mjs'
import {METAL,bathCapacity,panelKW} from '../src/metallurgy.mjs'
import {GLASS} from '../src/glassworks.mjs'

const close=(a,b,tol=1e-8)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const main=(w,id)=>command(w,'metal',[id])
const local=(w,id)=>command(w,'factory',['order',w.factories[0].id,id])
const run=(w,s)=>advanceTicks(w,30*s)
const resume=w=>restorePower(JSON.parse(JSON.stringify(w)))
function complete(w,seconds){
 const done=()=>!w.metal.job&&!w.factories[0].metal.job
 advanceTicks(w,30*seconds,undefined,done)
 assert.ok(done(),'work did not finish in '+seconds+' s')
 assert.deepEqual(w.broken,[])
}
function pair(extraPower=false,design){
 const w=init()
 Object.assign(w.equipment,{mre:1,lathe:1,extruder:1,ebm:1,glassworks:1})
 Object.assign(w,{free:true,tailings:120,tailingsOre:10,feed:10})
 w.realism.wear=true
 // Two rows on either side of the dock. Seat each foot assembly at
 // the actual local high point, letting the solver distribute weight.
 function add(k,x,y){
  const c={id:w.uid++,x,y,k,z:1.18,h:1.18}
  c.h+=foundation(c,w).low
  c.cost=frameMass(c.h)
  w.cells.push(c)
  return c
 }
 for(const [i,k] of lineIds.entries()){
  const c=add(k,i%3,[1,-1,2,-2][Math.floor(i/3)])
  c.machine=bill(k,design)
  w.metal.proven[k]=c.machine.local
 }
 if(extraPower)add('reactor',1,0)
 w.rev++
 assert.equal(command(w,'factory',['connect',0]),'')
 return w
}

function thermal(m){
 const e=m.energy
 const stored=(m.T-METAL.room)*bathCapacity(m)+(m.bed-METAL.room)*METAL.bed
 close(e.electric,e.heat+e.electrolysis+e.loss,.01)
 close(e.electric-e.electrolysis-stored,e.radiated,.01)
 close(e.radiated,e.panel+e.liner+e.bed+e.glass,.01)
 for(const key of ['panel','liner','bed','glass'])assert.ok(e[key]>=-1e-6,key)
}
function powers(w){
 const r=rates(w),f=r.factories[0]
 const paid=l=>l.kw*l.fraction
 close(r.loads.reduce((s,l)=>s+paid(l),0),r.draw*r.grid)
 close(r.metal.kw,paid(r.loads.find(l=>l.id==='metal')))
 close(f.kw,r.loads.filter(l=>l.id.startsWith('cell')).reduce((s,l)=>s+paid(l),0))
 close(f.rejection,2*panelKW)
 for(const a of [r.metal,f])assert.ok(a.panel<=a.rejection+1e-9)
 return r
}

{
 const w=pair(true),f=w.factories[0]
 const machine=k=>w.cells.find(c=>c.id===f.cells[k]).machine
 assert.equal(command(w,'factory',['connect',0]),'missing')
 run(w,60)
 assert.equal(f.metal.job,null)
 assert.equal(f.metal.energy.electric,0)
 assert.equal(w.tailings,120)
 assert.equal(main(w,'deep'),'')
 assert.equal(w.tailings,60)
 assert.equal(local(w,'deep'),'')
 assert.equal(w.tailings,0)
 assert.equal(local(w,'mold'),'busy')
 assert.equal(command(w,'factory',['assist',f.id]),'busy')
 assert.ok(f.transfer>0)
 const transfer=f.transfer
 advanceTicks(w,11)
 assert.ok(f.transfer<transfer&&f.transfer>0&&w.metal.T>METAL.room)
 assert.equal(f.metal.T,METAL.room)
 assert.ok(f.metal.energy.electric>0)
 const other=resume(w)
 run(w,6200)
 for(const n of [119,46818,139063])advanceTicks(other,n)
 assert.deepEqual(w,other)
 const r=powers(w)
 assert.ok(r.factories[0].use>0&&r.metal.use>0&&r.grid===1)
 assert.ok(machine('lMre').wear>0&&machine('lArm').wear>0)
 assert.equal(machine('lLathe').wear,0)
 assert.ok(r.factories[0].kw<=machine('lMre').kw+machine('lMre').watts/1000+1e-10)
 for(const m of [w.metal,f.metal]){
  assert.equal(m.job.stage,'melt')
  assert.ok(m.processed>0)
  thermal(m)
 }
 const before=[w.metal.processed,f.metal.processed]
 const saved=resume(w)
 advanceTicks(w,11321)
 advanceTicks(saved,381)
 const restored=resume(saved)
 advanceTicks(restored,10940)
 assert.deepEqual(restored,w)
 assert.ok(w.metal.processed>before[0]&&f.metal.processed>before[1])
 const held=f.metal.processed,live=w.metal.processed
 assert.equal(local(w,'pause'),'')
 run(w,600)
 assert.equal(f.metal.processed,held)
 assert.ok(f.metal.T<METAL.hot&&w.metal.processed>live)
 assert.equal(w.metal.T,METAL.hot)
 assert.equal(local(w,'pause'),'')
 complete(w,160000)
 // 60 kg at 14% Fe and 5% Ti, with 85% Fe recovery plus 1% Si.
 for(const m of [w.metal,f.metal]){
  close(m.processed,60)
  close(m.stock.iron,60*(.14*.85+.01))
  close(m.anode,59/60)
  close(m.energy.electrolysis,60*9e6*.6,.01)
  thermal(m)
 }
 const s=w.metal.stock
 close(s.aluminium,2*60*.08*.8)
 close(s.titanium,2*60*.05*.45)
 close(w.oxygenMade,w.metal.oxygenMade+f.metal.oxygenMade)
 close(w.oxygenMade,w.metal.vented)
 close(s.iron+f.metal.stock.iron+s.aluminium+s.titanium+w.metal.slag+f.metal.slag+w.oxygenMade,120)
 const heating=f.metal.energy.electric,cooling=w.metal.T
 assert.equal(local(w,'hold'),'')
 assert.equal(command(w,'factory',['assist',f.id]),'busy')
 run(w,120)
 assert.equal(f.metal.T,METAL.hot)
 assert.ok(f.metal.energy.electric>heating&&w.metal.T<cooling)
 assert.equal(local(w,'hold'),'')
 thermal(f.metal)
 // Both ovens deliver to the same shelf. Each foundry withdraws from
 // that shelf but pours only its own hot iron.
 assert.equal(main(w,'mold'),'')
 assert.equal(local(w,'mold'),'')
 assert.equal(w.feed,6)
 complete(w,5000)
 assert.equal(w.metal.stock.mold,2)
 assert.equal(local(w,'ingot'),'')
 close(f.metal.stock.iron,1.24)
 close(w.metal.stock.iron,7.74)
 assert.equal(main(w,'ingot'),'')
 assert.equal(w.metal.stock.mold,0)
 complete(w,20000)
 close(w.metal.stock.ingot,12)
 close(w.metal.stock.chips,1)
 for(const m of [w.metal,f.metal]){
  close(m.stock.iron,1.24)
  close(m.spent,2)
  thermal(m)
 }
 w.equipment.anode=1
 assert.equal(local(w,'anode'),'')
 assert.equal(main(w,'anode'),'spares')
 complete(w,2000)
 close(f.metal.anode,1)
 close(w.metal.anode,59/60)
 assert.equal(f.metal.spentAnodes,1)
 assert.equal(w.metal.spentAnodes,0)
 const T=f.metal.T
 assert.equal(command(w,'factory',['assist',f.id]),'')
 run(w,600)
 assert.equal(command(w,'factory',['connect',0]),'')
 const bath=w.factories[0].metal
 assert.ok(bath.T<T)
 close(bath.stock.iron,1.24)
 thermal(bath)
}

{
 // The last joules of preheat must arrive under proportional shedding,
 // too. Once hot, both cells can cover liner losses on a 10 kW bus.
 const w=pair(),f=w.factories[0],id='cell'+f.cells.lMre
 w.store=0
 assert.equal(main(w,'deep'),'')
 assert.equal(local(w,'deep'),'')
 run(w,11800)
 const r=powers(w)
 assert.ok(r.grid<1&&r.metal.use>0&&r.factories[0].use>0)
 for(const m of [w.metal,f.metal]){
  assert.equal(m.T,METAL.hot)
  assert.ok(m.processed>0)
  thermal(m)
 }
 // 6 kW is insufficient even for the first circuit at its rating.
 w.damage=.4
 for(const first of [true,false]){
  configure(w,'metal',first?2:0,'all')
  configure(w,id,first?0:2,'all')
  const b=powers(w)
  close(b.gen,6)
  close(b.metal.kw,first?6:0)
  close(b.factories[0].kw,first?0:6)
  assert.equal(b.metal.use>0,first)
  assert.equal(b.factories[0].use>0,!first)
 }
 // The failing drive cannot run the second line even at top priority.
 // Its open circuit leaves power for the dock and the bath cools.
 const kg=f.metal.processed,dock=w.metal.processed
 w.cells.find(c=>c.id===f.cells.lMre).machine.wear=1
 assert.ok(rates(w).factories[0].failed)
 run(w,60)
 assert.equal(f.metal.processed,kg)
 assert.ok(f.metal.T<METAL.hot&&w.metal.processed>dock)
 thermal(f.metal)
}

{
 // One charge cannot be reserved twice. With raw material at the
 // hopper, both screens draw from the same 30 kJ/kg sand stream.
 const w=pair(),f=w.factories[0]
 w.tailings=60
 w.raw=100
 assert.equal(local(w,'melt'),'')
 assert.equal(main(w,'melt'),'feed')
 const b=rates(w)
 assert.ok(b.factories[0].sieve>0)
 close(b.sieve,1.5+b.factories[0].sieve)
 run(w,2)
 close(w.raw,100-b.sieve*2/30)
 close(w.raw+w.tailings+w.feed-10,100)
 assert.equal(local(w,'pause'),'')
 close(rates(w).sieve,1.5)
 assert.ok(f.transfer>0)
}

{
 // A cold idle dock must retain shared outputs across partial steps.
 const w=pair(),f=w.factories[0]
 assert.equal(local(w,'fiber'),'')
 run(w,3401)
 const frozen=resume(w)
 complete(w,70000)
 complete(frozen,70000)
 assert.deepEqual(frozen,w)
 assert.equal(f.metal.nozzle,1-1/GLASS.nozzle)
 assert.equal(w.metal.nozzle,1)
 assert.equal(w.metal.stock.fiber,8)
 thermal(f.metal)
 assert.equal(command(w,'factory',['assist',f.id]),'')
 assert.equal(command(w,'factory',['connect',0]),'')
 assert.equal(w.factories[0].metal.nozzle,f.metal.nozzle)
}
{
 // Cold start of three controllers in parallel. At 30 Hz their
 // heaters finish on tick 896. No transfer or bath heat before that.
 const w=pair(true,{control:'coreFeTube',sensor:'lvdtTube'}),f=w.factories[0]
 const machine=k=>w.cells.find(c=>c.id===f.cells[k]).machine
 const bath=machine('lMre'),belt=machine('lBelt'),arm=machine('lArm')
 const controllers=(bath.watts+belt.watts+arm.watts)/1000
 assert.equal(local(w,'hold'),'')
 close(rates(w).factories[0].kw,bath.watts/1000)
 assert.equal(local(w,'mold'),'')
 const transfer=f.transfer,cold=rates(w).factories[0]
 close(cold.kw,controllers)
 close(cold.panel,controllers)
 close(cold.rejection,4*panelKW)
 assert.ok(cold.panel<cold.rejection)
 assert.equal(cold.body,0)
 assert.equal(cold.transfer,0)
 const ticks=Math.ceil(30*bath.warmJ/bath.watts)
 assert.equal(ticks,896)
 advanceTicks(w,ticks-1)
 assert.ok(bath.warm<bath.warmJ&&bath.controlWear>0)
 assert.equal(rates(w).factories[0].body,0)
 advanceTicks(w,1)
 assert.equal(f.metal.T,METAL.room)
 assert.equal(f.transfer,transfer)
 close(f.metal.energy.electric,1000*controllers*ticks/30)
 for(const m of [bath,belt,arm]){
  assert.equal(m.used,0)
  assert.equal(m.warm,m.warmJ)
 }
 const hot=rates(w).factories[0]
 close(hot.kw,controllers+bath.kw+belt.kw+arm.kw)
 close(hot.body,bath.kw)
 close(hot.panel,controllers+belt.kw+arm.kw)
 assert.ok(hot.panel<hot.rejection)
 run(w,3)
 assert.ok(f.transfer<transfer&&f.metal.T>METAL.room)
 thermal(f.metal)
}
{
 // Two plans can build the same mobile design concurrently. The first
 // machine occupies the hoist. The second waits on its own bench.
 const w=pair(true),f=w.factories[0]
 w.fieldControl=true
 const product=bill('lRover')
 for(const [k,n] of Object.entries(product.input)){
  const stock=k==='feed'?w:k in w.metal.stock?w.metal.stock:w.equipment
  stock[k]=2*n
 }
 Object.assign(w.rovers[0],{x:-4,y:-5})
 for(const id of [0,f.id])assert.equal(command(w,'productionPlan',['add',id,0,'lRover',3]),'')
 run(w,60)
 assert.ok(w.metal.job&&f.metal.job)
 assert.equal(roverInventory(w).assembling,2)
 complete(w,800000)
 assert.equal(w.rovers.length,2)
 assert.equal(w.metal.stock.lRover,1)
 assert.equal(f.metal.ready?.id,'lRover')
 run(w,90)
 assert.ok(f.waitLog.totals.outlet>=90*30)
 const restored=resume(w)
 for(const a of [w,restored]){
  assert.equal(command(a,'target',[1,'point',null,{x:BAY.x,y:BAY.y-7}],1),'')
  advanceTicks(a,30*120,undefined,()=>a.rovers.length===3)
  assert.equal(a.rovers.length,3)
  assert.equal(a.metal.stock.lRover,0)
  assert.equal(roverInventory(a).assembling,0)
  assert.equal(a.order,null)
 }
 assert.deepEqual(w,restored)
}
console.log('PASS seed factory · independent charges, transport, priority, energy, heat, shared stock, tool wear and save replay')
