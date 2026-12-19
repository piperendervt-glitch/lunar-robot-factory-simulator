import assert from 'node:assert/strict'
import {init,command,rates,step,advanceTicks,plan,restorePower,outlook,balance} from '../src/sim.mjs'
import {origin} from '../src/contracts.mjs'
import {firstQuote} from '../src/manifest.mjs'
import {freightBatch} from '../src/supply.mjs'
import {towerYear,towerQuote} from '../src/ridge.mjs'
import {fuelKwh,winterMass,bathTemperature} from '../src/winter-plant.mjs'
import {configure} from '../src/power.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)
const reload=w=>restorePower(JSON.parse(JSON.stringify(w)))
const world=extra=>init({tier:'heavy',items:{reactor:1,starter:1,rfc:1,gasTank:1,sandBath:1,...extra}})
const set=(w,key,value)=>assert.equal(command(w,'winter',[key,value]),'')
function replay(w,n){
 const a=reload(w),b=reload(w)
 for(let i=0;i<n;i++)step(a)
 advanceTicks(b,613)
 const c=reload(b)
 advanceTicks(c,n-613)
 advanceTicks(w,n)
 assert.deepEqual(reload(w),reload(a))
 assert.deepEqual(reload(w),reload(c))
}
{
 const q=firstQuote('heavy',{rfc:1,gasTank:1,sandBath:1},{preset:'standard'})
 assert.deepEqual(q.errors,[])
 close(q.mass,220);close(q.volume,.64);close(q.goods,185)
 assert.ok(firstQuote('heavy',{gasTank:11}).errors.includes('slots'))
 for(const id of ['rfc','gasTank','sandBath'])assert.equal(freightBatch({[id]:1}).items[id],1)
 assert.equal(command(init(),'winter',['fuel','cycle']),'missing')
 assert.equal(command(world(),'winter',['sand','forge']),'invalid')
}
{
 const w=world()
 w.ice=20;w.tailings=140
 const mass=balance(w).mass
 // Nothing uses ice or mine tailings before the operator closes the relay.
 advanceTicks(w,900)
 close(w.ice,20);close(w.tailings,140)
 set(w,'fuel','charge');set(w,'sand','charge')
 configure(w,'rfc',1,'off')
 advanceTicks(w,1800)
 close(w.ice,20);assert.ok(w.tailings<140)
 configure(w,'rfc',1,'all')
 replay(w,4311)
 const saved=reload(w)
 outlook(w)
 assert.deepEqual(reload(w),saved)
 advanceTicks(w,48*3600*30)
 const b=w.winter
 close(w.ice,2);close(w.tailings,20)
 close(b.gas,18);close(b.water,0);close(b.leaked,0)
 close(b.gas/9,2);close(8*b.gas/9,16)
 close(b.electricIn,125);close(b.rejected,20)
 close(fuelKwh(w),48);close(b.bathKg,120);close(b.bathKwh,48)
 close(b.bathIn-b.bathLoss,b.bathKwh);close(bathTemperature(w),1500)
 close(winterMass(w),138);close(balance(w).mass-mass,138)
 close(origin(w).local,120)
 assert.equal(command(w,'onboardOff',[true]),'')
 set(w,'sand','off');set(w,'fuel','discharge');set(w,'recover',true)
 const rate=rates(w)
 close(rate.draw,1);close(rate.gen,1)
 assert.ok(rate.winter.recovery>0&&rate.winter.waste>rate.winter.recovery)
 replay(w,3803)
 advanceTicks(w,48*3600*30-3803)
 close(b.electricOut,48);close(b.gas,0);close(b.water,17.91);close(b.leaked,.09)
 close(b.iceUsed,b.gas+b.water+b.leaked)
 close(b.electricIn,b.iceUsed*5/3.6+b.recovered+b.rejected+b.electricOut+b.leaked*16/3.6)
 assert.equal(w.grid,1)
 assert.ok(!w.events.includes('power'))
 set(w,'sand','discharge')
 advanceTicks(w,1800)
 assert.ok(w.grid===0&&b.bathOut>0)
 close(b.bathIn,b.bathOut+b.bathLoss+b.bathKwh)
 // Return the same water, with no fresh ice, to the gas side.
 w.ice=0
 assert.equal(command(w,'onboardOff',[false]),'')
 set(w,'fuel','cycle')
 advanceTicks(w,30*3600*30)
 close(b.gas,17.91);close(b.water,0);close(b.iceUsed,18)
}
{
 const w=world({extractor:1,tank:1})
 w.ice=4;w.tailings=5
 set(w,'fuel','charge');set(w,'sand','charge')
 assert.equal(rates(w).winter.feed,0)
 assert.equal(command(w,'ice',[true]),'')
 assert.equal(rates(w).winter.melt,0)
 advanceTicks(w,3600*30)
 close(w.winter.gas,0);close(w.winter.water,0)
 close(w.hydrogen+w.hydrogenBoiled+w.oxygen+w.boiled+w.water+w.ice,4)
 close(w.winter.bathKg,5)
}
{
 const w=init({tier:'heavy',items:{rover:1,reactor:1},realism:{wear:true,radiation:true}})
 const t={x:18,y:-54,height:6,extra:1},install=()=>command(w,'tower',[t])
 const q=towerQuote(w,t,plan)
 assert.equal(q.err,'metal')
 assert.equal(install(),'metal')
 assert.equal(towerQuote(w,{...t,y:-220,extra:0}).err,'length')
 assert.equal(towerQuote(w,{...t,height:11}).err,'site')
 assert.ok(towerYear(w,t).lit>towerYear(w,{...t,height:1}).lit)
 // Isolate the outbound job. tower24-flight.mjs also manufactures the
 // parts from mined rock and imported precision kits without stock edits.
 Object.assign(w.metal.stock,q.parts)
 const failed=reload(w)
 failed.health.rover0.failed='drive'
 assert.equal(command(failed,'tower',[t]),'rover')
 assert.equal(failed.metal.stock.pv,1)
 assert.equal(failed.winter.towers.length,0)
 assert.equal(install(),'')
 const built=w.winter.towers[0]
 for(const k of Object.keys(q.parts))assert.equal(w.metal.stock[k],0)
 advanceTicks(w,3000,undefined,()=>built.phase==='lay')
 close(w.rovers[0].load,q.kg);close(rates(w).lunar,0)
 replay(w,714)
 assert.ok(w.rovers[0].load<q.kg&&built.line.length>2)
 // Jam the reel on a parallel run. Retrace the deployed line before
 // returning the kit to inventory. No generation or sale while winding.
 const jam=reload(w),reel=jam.winter.towers[0]
 reel.metres=reel.length
 advanceTicks(jam,30,undefined,()=>!!jam.rovers[0].stalled)
 assert.ok(jam.rovers[0].stalled)
 assert.equal(command(jam,'tower',['recall']),'')
 assert.equal(reel.phase,'wind')
 close(rates(jam).lunar,0)
 assert.equal(jam.metal.stock.pv,0)
 advanceTicks(jam,12000,undefined,()=>!jam.rovers[0].service)
 assert.equal(jam.winter.towers.length,0)
 assert.equal(jam.rovers[0].load,0)
 for(const [k,n] of Object.entries(q.parts))assert.equal(jam.metal.stock[k],n)
 advanceTicks(w,12000,undefined,()=>built.phase==='raise')
 close(w.rovers[0].load,0);close(rates(w).lunar,0)
 configure(w,'rover0',1,'off')
 advanceTicks(w,3000)
 assert.ok(!built.ready)
 configure(w,'rover0',1,'all')
 const resumed=reload(w)
 for(const a of [w,resumed])advanceTicks(a,12000,undefined,()=>!a.rovers[0].service)
 assert.deepEqual(reload(w),reload(resumed))
 assert.ok(built.ready&&built.phase==='complete'&&built.length<=built.metres)
 assert.ok(built.line.every((p,i)=>!i||p.length>=built.line[i-1].length))
 assert.equal(built.line.at(-1).x,t.x);assert.equal(built.line.at(-1).y,t.y)
 assert.ok(w.health.towert1&&built.pvDose>0)
 close(origin(w).local,q.kg-3.05)
 assert.equal(install(),'site')
 assert.equal(plan(w,w.rovers[0],t),null)
 const sun={x:0,y:0,z:1,vis:1}
 assert.ok(rates(w,sun).pv.t1.net>.35)
 configure(w,'towert1',1,'off')
 close(rates(w,sun).lunar,0)
}
console.log('PASS RFC purge balance and recharge, sand loading, cold start, remote installation, replay and resume')
