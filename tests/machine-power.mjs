import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {configure,rates} from '../src/power.mjs'
import {bill} from '../src/machines.mjs'
import {metalCommand,metalStep} from '../src/metallurgy.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
const start=(w,id)=>assert.equal(metalCommand(w,id),'')
function factory(){
 const w=init({tier:'heavy',items:{starter:1,battery:1,reactor:1,parts:1,mre:1,lathe:1,extruder:1}})
 Object.assign(w.equipment,{ebm:1,glassworks:1})
 w.tailings=60
 Object.assign(w.metal.stock,{wire:.625,mold:1,iron:6.5})
 return w
}
function add(w,k){
 const c={id:w.uid++,x:w.cells.length,y:0,z:1.18,h:1,cost:30,k}
 if(k.startsWith('l'))c.machine=bill(k)
 w.cells.push(c)
 return 'cell'+c.id
}
const load=(r,id)=>r.loads.find(l=>l.id===id)
function wind(w){
 w.feed=60.5
 Object.assign(w.metal.stock,{aluminium:1,fiber:.5})
 start(w,'winding')
 Object.assign(w.metal.job,{index:2,stage:'wind'})
}

// One imported shaft. The 1 kW comes through its own branch exactly
// once. A closed skid switch alone cannot energise an open branch.
{
 const w=factory(),id=add(w,'coil')
 const baseline=rates(w).draw
 wind(w)
 let r=rates(w)
 close(r.draw-baseline,1);close(load(r,'metal').kw,0);close(load(r,id).kw,1)
 close(r.metal.kw,1);close(r.metal.use,1);close(r.metal.seconds,1600)
 for(const key of ['base','metal',id]){
  configure(w,key,1,'off')
  r=rates(w)
  close(r.metal.use,0);close(r.metal.kw,0)
  assert.ok(r.loads.every(l=>l.kw>=0))
  configure(w,key,1,'all')
 }
 w.store=0;w.damage=.95
 configure(w,id,0,'all')
 close(rates(w).metal.use,0)
 configure(w,id,2,'all')
 close(rates(w).metal.use,.5)
}

// A second independent line can still assemble a rover. Switching off
// the first shaft assigns winding to the other enabled switch.
{
 const w=factory(),first=add(w,'coil'),second=add(w,'lCoil')
 for(let i=0;i<2;i++){add(w,'belt');add(w,'fab')}
 wind(w);w.assembly=true
 const speed=w.cells.find(c=>'cell'+c.id===second).machine.speed
 let r=rates(w)
 close(r.lineKw,3.5*speed);close(load(r,first).work,1)
 configure(w,first,1,'off')
 r=rates(w)
 close(r.lineKw,0);close(load(r,second).work,1)
 close(r.metal.use,speed);close(r.metal.kw,1.0005)
 const capacity=r.rejection
 for(const fraction of [0,.25,.75]){
  w.radiatorDamage=1-1.0005*fraction/capacity
  r=rates(w)
  close(r.cool,fraction);close(r.metal.kw,1.0005*fraction)
  close(r.metal.use,speed*fraction);close(r.metal.panel,r.metal.kw)
 }
}

// The same 6,000 J/K platen is under all guns. Over 1/30 s, its last
// 0, 0.001 and 0.005 K absorb 0, 6 and 30 J in addition to radiation.
for(const [T,extra] of [[900,0],[899.999,6],[899.995,30]]){
 const w=factory()
 add(w,'lEbm');add(w,'lEbm')
 w.metal.bed=T
 start(w,'bolt')
 const r=rates(w),a=r.metal
 close(a.platen,a.cooling+extra*.03);close(a.use,2*a.platen)
 close(a.kw,a.panel+a.platen)
 assert.ok(a.panel<=a.rejection&&a.idle>0)
 metalStep(w,{metal:w.metal,rates:r},1/30,true)
 close(w.metal.bed,900);close(w.metal.energy.bed,a.cooling*1000/30)
}

// Full power: 8 kW minus 836.87025 W liner loss, plus 58.98951 %
// of this work rate from each lunar cell. Each casting panel has
// 3.3586334 kW for electrical heat AND the 900 J/kg/K hot pour.
for(const [n,work,rejection] of [[0,7.16312975,3.3586334],[1,11.38862481,6.7172668],[2,15.61411987,10.0759002]]){
 const w=factory(),b=factory()
 w.metal.T=b.metal.T=1873
 for(let i=0;i<n;i++){add(w,'lMre');add(b,'lCast')}
 start(w,'melt');start(b,'ingot')
 const r=rates(w).metal,q=rates(b).metal
 close(r.use,work);close(r.chemical,r.use/2)
 close(q.rejection,rejection);close(q.panel,q.kw-q.body+q.use*900*1573/350000)
 assert.ok(r.panel<=r.rejection+1e-9&&q.panel<=q.rejection+1e-9)
}

// High priority assistants may be drawing power even as the hot
// charge loses heat. No chemical or mechanical progress is allowed.
for(const [k,id] of [['lCast','ingot'],['lMre','melt'],['lGlass','darkGlass']]){
 const w=factory(),helper=add(w,k)
 w.metal.T=1873
 start(w,id)
 if(k==='lGlass'){w.metal.job.p=.5;w.metal.glassT=986.5}
 configure(w,'base',1,'off')
 close(load(rates(w),helper).kw,0)
 configure(w,'base',1,'all')
 configure(w,'metal',0,'all')
 w.damage=.9;w.store=0
 const r=rates(w).metal
 assert.ok(r.kw>0&&(k==='lGlass'?r.reheat<r.glassLoss:r.body<r.loss))
 close(r.idle,r.kw);close(r.panel,r.kw);close(r.use,0);close(r.chemical,0)
}
console.log('PASS spindle circuit, shared cooling, platen headroom, hot bath and parallel workshop power')
