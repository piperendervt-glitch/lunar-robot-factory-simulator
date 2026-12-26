import assert from 'node:assert/strict'
import {init,command,advanceTicks,restorePower} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {freight,freightBatch} from '../src/supply.mjs'
import {heavyImports,heavyQuote} from '../src/heavy-build.mjs'
import {SHOP,shopLoss,shopKit,shopRejection,kitKg,initializeShop,shopReceive} from '../src/heavy-shop.mjs'
import {splitCharge} from '../src/metallurgy.mjs'

const close=(a,b,tol=1e-7)=>assert.ok(Math.abs(a-b)<tol,a+' != '+b)
const reload=w=>restorePower(JSON.parse(JSON.stringify(w)))
const order=(w,p)=>command(w,'heavy',[p])
{
 const w=init({...presets.standard,realism:{preset:'standard',remote:false}})
 const p={work:'build',kind:'shop',x:-30,y:8},q=heavyQuote(w,p)
 const r=heavyQuote(w,{...p,kind:'excavator'})
 for(const [kind,a,metal,kg,cr] of [['shop',q,9000,1420,2140],['excavator',r,8400,1602,2148]]){
  assert.equal(a.err,'')
  assert.equal(a.kg-a.imported,metal);assert.equal(a.imported,kg);assert.equal(a.cr,cr)
  assert.equal(kitKg(shopKit(kind)),metal)
  assert.ok(a.trips>0&&a.kwh>0&&a.eta>0)
  for(const key in a.parts)if(freight[key]){
   assert.ok(freight[key].mass<=300)
   const parcel=freightBatch({[key]:1},100)
   assert.ok(parcel.mass<=100&&parcel.mass>0&&parcel.volume<=.25)
  }
 }
 assert.equal(order(w,p),'')
 assert.equal(order(w,p),'site')
 assert.equal(order(w,{...p,x:33,kind:'excavator'}),'')
 assert.equal(w.heavy[0].wait,'stock')
 const a={...w,order:{items:{heavySeals:1}},unpacked:{earthLiner:.5},landers:[{items:{earthLiner:1}}]}
 const b=heavyImports(a)
 assert.equal(b.ordered,true)
 assert.deepEqual(b.rows.heavySeals,{need:2,stock:0,transit:1,short:1})
 assert.deepEqual(b.rows.earthLiner,{need:2,stock:0,transit:1.5,short:.5})
 assert.equal(b.rows.pack.need,84)
}
{
 const w=init(),t={id:99,kind:'shop',ready:true,x:25,y:7}
 initializeShop(t);w.heavy.push(t)
 // Supply the 200 kW circuit from already stored energy in this test.
 w.equipment.battery=200;w.store=4000
 const q=splitCharge(60,14,0)
 assert.equal(SHOP.life,180000)
 assert.ok(shopRejection>=100)
 close(86400*200000*q.iron/(60*SHOP.meltJ),412.8)
 close(shopLoss(SHOP.hot),7.16,.08)
 shopReceive(t,30,13);shopReceive(t,30,15)
 assert.equal(t.soilFe,14)
 const action=work=>order(w,{work,id:99,kg:60,kind:'excavator'})
 assert.equal(action('roll'),'metal')
 assert.equal(action('smelt'),'')
 assert.equal(action('smelt'),'busy')
 advanceTicks(w,30*5400+11)
 assert.ok(t.job.p>0&&t.job.p<1)
 const copy=reload(w)
 advanceTicks(w,30*60)
 for(const n of [1,47,399,1353])advanceTicks(copy,n)
 assert.deepEqual(w.heavy,copy.heavy)
 close(t.processed,t.stock.iron+t.slag+t.oxygen)
 const before=t.job.p
 assert.equal(action('pause'),'')
 advanceTicks(w,30*3600)
 assert.ok(t.T<SHOP.hot&&t.T>SHOP.room)
 assert.equal(t.job.p,before)
 assert.equal(action('pause'),'')
 advanceTicks(w,30*5000)
 assert.equal(t.job,null)
 close(t.anode,1-60/SHOP.life)
 close(t.oxygen,q.oxygen);close(t.slag,q.slag);close(t.stock.iron,q.iron)
 close(w.metal.vented,q.oxygen);close(w.oxygenMade,q.oxygen)
 const a=t.energy
 close(a.electrolysis,SHOP.meltJ*60*.5,.001)
 close(a.electric,a.cable+a.panel+a.electrolysis+a.liner+SHOP.capacity*(t.T-SHOP.room),.01)
 t.stock.iron=8400
 assert.equal(action('roll'),'')
 assert.equal(t.stock.iron,0)
 advanceTicks(w,30*260000)
 assert.equal(t.job,null)
 assert.deepEqual(t.stock,{iron:0,...shopKit('excavator')})
}
{
 // A stock reservation must not move any lunar sections. The first
 // seven girders have to make the trip via the north loading bay.
 const w=init(),t={id:99,kind:'shop',ready:true,x:-23,y:7}
 initializeShop(t);Object.assign(t.stock,shopKit('excavator'));w.heavy.push(t)
 const p={work:'build',kind:'excavator',x:12,y:10,source:t.id}
 const q=heavyQuote(w,p)
 for(const key of q.missing)w.equipment[key]=q.parts[key]
 assert.equal(order(w,p),'')
 const run=phase=>advanceTicks(w,30*180,undefined,()=>w.lineWork?.phase===phase)
 run('shop')
 assert.equal(t.stock.beam,140)
 assert.equal(w.rovers[0].load,w.lineWork.builderKg)
 assert.equal(heavyImports(w).rows.pack.short,0)
 run('unload')
 const r=w.rovers[0],load=7*SHOP.unit
 assert.ok(Math.hypot(r.x-t.x,r.y-t.y-8)<.16)
 assert.equal(t.stock.beam,133)
 assert.equal(r.load,w.lineWork.builderKg+load)
 assert.equal(w.heavy[1].installedKg,0)
 const copy=reload(w)
 const ticks=run('return')
 advanceTicks(copy,ticks)
 assert.deepEqual(w.heavy,copy.heavy)
 assert.equal(w.heavy[1].installedKg,load)
 assert.equal(w.heavy[1].installed.unit_beam,7)
 assert.equal(r.load,w.lineWork.builderKg)
}
console.log('PASS 68 heavy manifests, in-transit stock, electrolysis heat, gas, interruption, saves and section rolling')
