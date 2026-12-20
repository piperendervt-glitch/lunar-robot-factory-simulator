import assert from 'node:assert/strict'
import {init,request,rates,dock,quote,outlook,step} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {configure} from '../src/power.mjs'
import {sky} from '../src/physics.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {batteryClock,measuredBus,shedLoads,switchState} from '../src/energy.mjs'
import {powerPanel,circuitPreview,buildPower,switchPower} from '../src/energy-ui.mjs'
import {samplePower,powerHistory} from '../src/production-ui.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {auxiliaryPower} from '../src/traverse.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' ≠ '+b)
const jp={D:(en,ja)=>ja,elapsed:String},en={D:(a,b)=>a,elapsed:String}
function check(w){
 const before=structuredClone(w)
 const m=measuredBus(w),r=rates(w)
 close(m.sources.reduce((a,b)=>a+b.kw,0),r.gen)
 close(m.used,r.draw*r.grid)
 close(m.net,r.gen-r.draw)
 for(const [i,l] of m.loads.entries()){
  assert.ok(i===0||m.loads[i-1].used>=l.used)
  const load=r.loads.find(c=>c.id===l.id)
  close(l.used,load.kw*load.fraction)
 }
 assert.deepEqual(w,before)
 return m
}

{
 const w=init()
 w.store=2.8;w.temp=293;w.feed=60
 const free=check(w)
 // At the garage the 60 W rover controller is no longer a base load.
 close(free.used,1)
 close(free.net,9)
 assert.equal(free.vehicles[0].mode,'pack')
 close(free.vehicles[0].bus,0)
 const before=structuredClone(w)
 const ghost=buildPower(w,quote(w,0,0),jp.D,1)
 assert.match(ghost,/焼結中 需要 \+8 kW .*余り 9 → 1 kW/)
 assert.match(ghost,/結合ロボット B 需要 \+0.3 kW/)
 assert.match(buildPower({...w,lost:[1]},quote(w,0,0),jp.D,1),/使用できる結合ロボット/)
 assert.deepEqual(w,before)
 assert.equal(request(w,0),'')
 w.raw=10
 configure(w,'furnace',2,'all')
 configure(w,'sieve',0,'all')
 const batch=check(w)
 close(batch.used,10.5)
 close(batch.clock.hours,5.6)
 const l=batch.loads.find(l=>l.id==='sieve')
 assert.match(circuitPreview(w,batch.r,l,jp),/需要 -1.5 kW .*余り -0.5 → 1 kW/)
 assert.deepEqual(shedLoads(w,batch.r).map(l=>l.id),['sieve'])
 assert.deepEqual(w.policy.sieve,{rank:0,when:'all'})
 w.store=0
 const empty=check(w)
 close(empty.used,10)
 close(empty.loads.find(l=>l.id==='sieve').used,1)
 assert.equal(empty.clock.state,'empty')
 const off=switchState(w,'sieve',false)
 close(check(off).net,1)
 assert.match(switchPower(off,'sieve',jp.D),/需要 \+1.5 kW .*余り 1 → -0.5 kW.*ふるい分け 66%/)
 assert.equal(off.policy.sieve.rank,0)
 assert.equal(w.policy.sieve.when,'all')
 assert.equal(batteryClock(0,0,-1).state,'absent')
 assert.equal(batteryClock(0,10,0).state,'steady')
 assert.equal(batteryClock(10,10,1).state,'full')
}
{
 const w=init({...presets.standard,realism:{preset:'intro',battery:true}})
 const rover=w.rovers[0]
 Object.assign(rover,dock,{kwh:.3})
 w.temp=293
 close(check(w).used,1.5+.032948250875)
 const plugged=check(w).vehicles[0]
 assert.equal(plugged.mode,'charge')
 close(plugged.bus,.532948250875)
 close(plugged.input,.5)
 assert.ok(plugged.solar>0)
 close(plugged.net,.45+.9*plugged.solar/1000)
 close(plugged.clock.hours,.9/plugged.net)
 const plain=init({...presets.standard,roverSpec:{mount:'none'}})
 Object.assign(plain.rovers[0],dock,{kwh:.3})
 const dockOnly=check(plain).vehicles[0]
 close(dockOnly.solar,0)
 close(dockOnly.net,.45)
 close(dockOnly.clock.hours,2)
 rover.v=.5;rover.watts=400;rover.lights={head:false,work:false}
 const moving=check(w).vehicles[0]
 assert.equal(moving.mode,'pack')
 close(moving.bus,0)
 // Panels supply the vehicle first. Discharging the pack costs 1/0.95
 // times the uncovered draw of drive, controller and local auxiliaries.
 const kw=(400+auxiliaryPower(w,rover)-moving.solar)/(1000*.95)
 close(moving.net,-kw)
 close(moving.clock.hours,.3/kw)
}
{
 const w=init(presets.power)
 w.cells[0].k='film'
 w.damage=.1
 w.winter.towers.push({x:18,y:-54,height:6,extra:1,metres:200,ready:true,k:'pv',ridge:true,id:'t1',line:[]})
 const l=lineQuote(w,'grid',[dock,{x:18,y:-52}],{ac:true})
 w.lines.push({...l,err:'',ready:true,built:l.length,commissioned:0})
 const m=check(w)
 assert.equal(m.sources.filter(v=>v.kind==='array').length,2)
 assert.equal(m.sources.filter(v=>v.kind==='tower').length,1)
 close(m.sources.find(v=>v.kind==='tower').kw,m.r.feeders[l.id].net)
 close(m.sources.find(v=>v.kind==='film').kw,m.r.film*.9)
 w.lines[0].grid.mode='open'
 assert.equal(check(w).sources.find(v=>v.kind==='tower').kw,0)
 w.lines[0].grid.mode='bypass'
 w.lunarOnly=true
 close(check(w).r.gen,rates(w).lunar)
}
{
 const series=[],w=init()
 for(let t=0;t<=90000;t+=10)samplePower(series,{...w,t})
 const daily=powerHistory(series,90000)
 assert.equal(daily[0].t,3600)
 assert.equal(daily.length,288)
 assert.ok(daily.every((p,i)=>!i||p.t-daily[i-1].t===300))
 samplePower(series,w)
 assert.deepEqual(powerHistory(series,1).map(p=>p.t),[0])
}
for(const preset of ['intro','standard','realistic']){
 const world=init({...presets.standard,realism:{preset}})
 step(world)
 const before=structuredClone(world)
 const w=earthDisplay(world),m=check(w)
 const f=outlook(w,true)
 assert.equal(f.trace.length>0,true)
 close(f.trace.at(-1).t-w.t,86400)
 assert.equal(sky(w.t+f.seconds,undefined,w).vis,0)
 assert.ok(sky(f.night.end,undefined,w).vis>0)
 assert.equal(f.night.unmet>0,preset!=='intro')
 if(preset==='intro')close(f.night.store,20)
 for(const ui of [jp,en]){
  const panel=powerPanel(w,m.r,[],ui,f)
  assert.doesNotMatch(panel,/NaN|undefined|Infinity/)
  for(const term of ui===jp?['基地の発電','基地の消費','配線図','過去 24 h','予測 24 h']:['Base generation','Base consumption','Power connections','Past 24 h','Next 24 h'])assert.ok(panel.includes(term))
  if(preset==='realistic')assert.match(panel,/車載電池|Battery/)
 }
 assert.deepEqual(world,before,'display and projection cannot start work or change the station report')
}
console.log('PASS electrical meters, source routing, collector packs, first cut, branch previews and 48-hour trace')
