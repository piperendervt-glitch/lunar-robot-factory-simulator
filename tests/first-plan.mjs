import assert from 'node:assert/strict'
import {BASE,TANK,presets,firstQuote,outcomes} from '../src/manifest.mjs'
import {init,advanceTicks,quote,request,deposit,order,balance,rates,step,target,restorePower,ROVER} from '../src/sim.mjs'
import {sky} from '../src/physics.mjs'

// Independent manifest totals. 10 M USD plus 350 USD/kg for the booster.
assert.equal(BASE.mass,550+360+210+160)
const realism={preset:'standard'}
for(const [key,kg,goods,booster,wet] of [
 ['minimum',1280,0,150000,3001.912],
 ['standard',1280+1500+100+180+120+30+60+36+350+160+145+230,877,446500,9828.893],
 ['power',1280+110+300+180+60+30+60+36+9+350+160+145+230,827,320000,6918.456]
]){
 const {tier,items}=presets[key],q=firstQuote(tier,items,realism),w=init({tier,items,realism})
 assert.deepEqual(q.errors,[])
 assert.equal(q.goods,goods)
 assert.equal(q.total,180+goods+(10000000+350*booster)/700000)
 assert.equal(w.credits,1350-q.total)
 assert.equal(w.plan.landed,kg)
 assert.equal(balance(w).mass+w.rovers.length*ROVER.mass,kg)
 assert.ok(Math.abs(w.plan.wet-wet)<.001&&Math.abs(q.prop-(wet-kg))<.001)
 assert.ok(Math.abs(q.trim+q.axial+q.belly-q.prop)<1e-8)
 assert.deepEqual(restorePower(JSON.parse(JSON.stringify(w))),w)
}
const standard=init()
assert.deepEqual(standard,init(presets.standard))
assert.equal(standard.v,13)
assert.equal(standard.free,false)
assert.deepEqual(standard.cargo,{film:3,mirror:0})
assert.equal(standard.equipment.builder,2)
assert.equal(standard.store,20)
assert.equal(standard.gen,10)
assert.equal(firstQuote('heavy',{...presets.standard.items,mirror:1}).prop,TANK)
assert.deepEqual(outcomes(presets.power.items,true).map(o=>o.ok),[true,true,true,false])
assert.ok(outcomes({},false).every(o=>!o.ok))
console.log('PASS preset inventory, burn totals, budget carryover and JSON round trip')

for(const [tier,items,errors] of [
 ['small',{},['mass']],['large',presets.standard.items,['mass']],
 ['medium',{feed:131},['mass']],['heavy',{...presets.standard.items,feed:10},['mass','tank']],
 ['heavy',{rover:6},['volume']],['heavy',{mirror:34},['fund']],
 ['heavy',{builder:3},['slots']],['heavy',{solar:3},['slots']],
 ['medium',{feed:-1},['invalid']],['medium',{core:.5},['invalid']],
 ['medium',{gear:0},['invalid']],['medium',{core:Infinity},['invalid']],
 ['medium',{film:'3'},['invalid']],['toString',{},['invalid']],['large',null,['invalid']]
]){
 assert.deepEqual(firstQuote(tier,items).errors,errors)
 assert.throws(()=>init({tier,items}),RangeError)
}
assert.deepEqual(firstQuote('medium',{feed:130}).errors,[])
console.log('PASS capacity, tank, cost, mount and malformed input refusals at both quote and launch')

const bare=init(presets.minimum)
assert.equal(bare.free,true)
assert.ok(!bare.cells.length&&!bare.rovers.length&&!bare.cores&&!bare.cap&&!bare.store)
assert.ok(!target(bare,0)&&!deposit(bare,0))
assert.equal(bare.gen,1)
assert.equal(rates(bare,sky(0,Math.PI)).gen,0)
advanceTicks(bare,30*1300000)
assert.ok(!bare.gen&&!bare.grid&&!bare.tip&&Number.isFinite(bare.temp))
advanceTicks(bare,30*1300000)
assert.ok(bare.gen===1&&bare.grid===1&&!bare.made&&!bare.tip)
const idle=init({tier:'heavy',items:{...presets.standard.items,rover:0,builder:0,feed:300}})
assert.equal(request(idle,0),'builder')
advanceTicks(idle,30*300)
assert.ok(!idle.jobs.length&&!idle.made&&idle.feed===300)
assert.equal(order(idle,'small',{builder:1}),'')
console.log('PASS no-robot world, supply access and day/night recovery with no battery')

const missing=k=>init({tier:'heavy',items:{...presets.standard.items,[k]:0}})
for(const key of ['starter','rails','builder','furnace'])assert.equal(quote(missing(key),0,0).err,key)
const noFurnace=missing('furnace')
assert.equal(request(noFurnace,0,0,1,'film'),'')
advanceTicks(noFurnace,30*60)
assert.equal(noFurnace.cells[0].k,'film')
const noSieve=missing('sieve')
noSieve.raw=100
advanceTicks(noSieve,30*4000)
assert.ok(noSieve.raw===100&&!noSieve.feed)
const one=init({tier:'large',items:presets.power.items})
assert.equal(one.cap,60)
assert.ok(Math.abs(one.gen-5.8996)<1e-9)
one.feed=90
assert.equal(request(one,0,0,1,'',1),'blocked')
assert.equal(request(one,0),'')
assert.equal(request(one,0,2),'busy')
step(one)
assert.equal(one.jobs[0].who,0)
console.log('PASS missing plant circuits, one builder reservation and PV deployment without a furnace')

// 30 kg of frame and 30 kg of housing, 70 kg spares and a 60 kg core transfer from
// the hold to the lattice, with no second copy left on the lander.
const payload={feed:60,core:1,spares:1,builder:1,starter:1,rails:1,furnace:1,reactor:1}
const remote=init({tier:'heavy',items:payload})
const total=remote.plan.landed
for(const key of ['','battery']){
 assert.equal(request(remote,remote.cells.at(-1).id,0,1,key),'')
 assert.equal(balance(remote).mass,total)
 advanceTicks(remote,30*11000)
 assert.ok(!remote.jobs.length)
 assert.equal(balance(remote).mass,total)
}
assert.ok(!remote.packedFeed&&!remote.feed&&!remote.cores&&!remote.rovers.length)
assert.equal(remote.cells[1].k,'battery')
assert.equal(remote.spares,50)
assert.equal(outcomes({...payload,builder:0},true)[1].ok,false)
console.log('PASS imported feed and core move off the deck once even without a collector')
