// Compact first flight for camera checks. All ore and blanks are actually
// collected and processed. Use the separate standard campaign for finances.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,advanceTicks,target,request,command} from '../src/sim.mjs'

const dir='logs/metal21'
mkdirSync(dir,{recursive:true})
const w=init({tier:'heavy',items:{reactor:1,battery:1,sieve:1,rover:1,starter:1,
 builder:1,rails:1,mre:1,extruder:1,ebm:1,lathe:1}})
const r=w.rovers[0]
function until(done){
 if(!done())advanceTicks(w,30*500000,undefined,()=>done()||w.tip)
 assert.ok(done(),JSON.stringify({done:done.toString(),t:w.t,tip:w.tip,r,job:w.metal.job,stock:w.metal.stock}))
}
function save(name){
 writeFileSync(dir+'/'+name+'.json',JSON.stringify(w))
 console.log(name,w.t,w.sun.vis,r.x,r.y,r.a)
}
function produce(id,name,stage,p){
 assert.equal(command(w,'metal',[id]),'',id+' '+JSON.stringify(w.metal.stock))
 if(name){
  until(()=>w.metal.job?.stage===stage&&w.metal.job.p>=p)
  save(name)
 }
 until(()=>!w.metal.job)
}
assert.equal(command(w,'metal',['hold']),'')
for(let i=0;i<4;i++){
 if(w.tailings<60){
  assert.ok(target(w,0,'rock',w.sites.find(s=>s.m>=200).id))
  until(()=>r.load>=199.99&&!r.dig)
  assert.ok(target(w,0,'dock'))
  until(()=>!r.load&&!w.raw)
 }
 if(w.metal.slag>40)produce('dump')
 while(w.metal.stock.iron<6.5)produce('melt',i===0?'furnace':null,'melt',.4)
 produce('mold')
 produce('ingot',i===0?'cast':null,'cast',.42)
 produce(i<2?'wire':'rod')
}
assert.equal(command(w,'metal',['hold']),'')
produce('wheel','print','print',.80)
produce('beam')
assert.equal(request(w,0,0,1,'',-1,'lintel',false,'beam'),'')
until(()=>!w.jobs.length)
assert.equal(w.cells[1]?.metal,'beam')
save('beam')
assert.equal(command(w,'maintain',[{action:'local',actor:'builder0',target:'rover0',part:'wheel'}]),'')
until(()=>r.metal?.wheel)
assert.ok(target(w,0,'rock',w.sites[2].id))
until(()=>w.metal.rolled&&r.x>3.2)
save('wheel')

// Reuse the machining returns, deliver an actual kiln, cable set and tank,
// then connect a paying visitor on locally drawn wire. No staged inventory.
until(()=>!r.dig&&r.load>0&&!r.goal)
assert.ok(target(w,0,'dock'))
until(()=>!r.load&&!w.raw)
assert.equal(command(w,'order',['medium',{furnace:1,cable:1,tank:1},null,null]),'')
produce('remelt')
produce('mold')
produce('ingot')
produce('rod')
produce('tie')
until(()=>w.equipment.furnace&&w.equipment.cable&&w.equipment.tank&&!r.installing)
const serve=kind=>assert.equal(command(w,'service',[kind,null]),'',kind)
serve('pave')
until(()=>w.port.ready)
serve('lay')
until(()=>!w.port.work)
serve('book')
produce('dump')
produce('deep')
produce('cable')
produce('mold')
produce('ingot')
produce('plate')
until(()=>!w.port.guest.left)
serve('steel')
until(()=>!w.port.work)
assert.equal(w.port.steel,6)
serve('localLine')
until(()=>w.port.guest.connected&&w.port.kwh>0)
serve('sell')
until(()=>w.port.sold>1)
for(const key of ['foundry','iron','lunarTie','rolling','transmit'])assert.ok(w.accounts.paid[key],key)
save('unlocks')
