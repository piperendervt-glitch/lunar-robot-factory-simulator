import assert from 'node:assert/strict'
import {init,command,rates,advanceTicks,step,dock} from '../src/sim.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {metalMass} from '../src/metallurgy.mjs'
import {lineStatus} from '../src/line-ui.mjs'
import {gridInfo} from '../src/line-grid-ui.mjs'
import {pipeCapacity,sublimationHeat,pipeHead} from '../src/line-physics.mjs'
import {origin} from '../src/contracts.mjs'

const close=(a,b,tol=1e-10)=>assert.ok(Math.abs(a-b)<tol,a+' ≠ '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
const mode=(w,m)=>command(w,'dispatchLine',[w.lines[0].id,'mode',m])
const ja={ja:true,D:(en,jp)=>jp}
function pipe(options={}){
 const w=init()
 const l=lineQuote(w,'pipe',[dock,{x:dock.x,y:dock.y-10}],options)
 w.uid++;w.lines.push(l)
 Object.assign(l,{ready:true,built:l.length,err:'',commissioned:0,drive:{input:650,output:450},
  probes:[l.points[0],l.points.at(-1)],temperatures:[290,290],ambient:[290,290],minute:0})
 return {w,l}
}

{
 const {w,l}=pipe({pressure:.01})
 // Synthetic crest: the two ends are at almost the same elevation.
 l.points[5].z=l.points[0].z+8
 delete l.head
 l.checkedRev=w.terrain.rev
 w.water=.1
 assert.equal(mode(w,'out'),'')
 advanceTicks(w,100)
 assert.equal(l.blocked,'head')
 assert.equal(w.water,.1);assert.ok(l.energy>0&&!l.transit)
 assert.match(lineStatus(w,l,ja),/最高点で圧力不足/)
}
{
 // At exactly the nominal wall rating the return trip to the lower
 // end fails. No failure is applied until the pump charges the line.
 const {w,l}=pipe({pressure:4})
 assert.equal(l.tube.burst,false)
 const downhill=l.points.at(-1).z>l.points[0].z?'in':'out'
 l.tank=w.water=.1
 assert.ok(pipeHead(l,downhill==='out').max>4)
 assert.equal(mode(w,downhill),'')
 assert.equal(l.fault,'')
 advanceTicks(w,5)
 assert.equal(l.fault,'burst');close(l.leaked,.1)
 close(l.tank+w.water,.1)
}
for(const failure of ['', 'motor']){
 const {w,l}=pipe()
 w.water=.2
 assert.equal(mode(w,'out'),'')
 advanceTicks(w,1)
 assert.equal(l.transit,.2)
 assert.equal(mode(w,'off'),'')
 const energy=l.energy
 l.temperatures=[250,260];l.ambient=[250,260];l.fault=failure
 const slow=copy(w)
 advanceTicks(w,17)
 assert.ok(l.sublimed>0)
 const resumed=copy(w)
 advanceTicks(w,883)
 for(const n of [1,333,549])advanceTicks(resumed,n)
 for(let i=0;i<900;i++)step(slow)
 assert.deepEqual(copy(w),copy(resumed));assert.deepEqual(copy(w),copy(slow))
 close(l.energy,energy)
 close(l.transit+l.sublimed,.2);close(l.leaked+l.vented+l.tank+w.water,0)
 const stored=pipeCapacity*l.length/2*(l.temperatures[0]-250)
 close(l.exchange*3.6e6,stored+l.sublimed*sublimationHeat)
 close(l.temperatures[1],260)
 assert.match(lineStatus(w,l,ja),/凍結後の昇華/)
 if(!failure){
  assert.equal(mode(w,'in'),'busy')
  l.temperatures=[290,290];l.ambient=[290,290]
  assert.equal(mode(w,'out'),'')
  advanceTicks(w,900)
  assert.ok(l.delivered>0);close(l.tank+l.leaked+l.sublimed,.2)
 }
}
{
 const {w,l}=pipe({fluid:'oxygen'})
 w.oxygen=.01
 assert.equal(mode(w,'out'),'')
 step(w)
 assert.equal(mode(w,'off'),'')
 l.temperatures=[250,250]
 advanceTicks(w,10)
 assert.ok(l.transit>0&&!l.sublimed)
}
for(const reverse of [false,true]){
 const w=init()
 const tower={x:18,y:-54,height:6,extra:1,metres:200,ready:true,k:'pv',ridge:true,id:'t1',line:[],kg:78}
 w.winter.towers.push(tower)
 const site={x:18,y:-52}
 const l=lineQuote(w,'grid',reverse?[site,dock]:[dock,site])
 w.uid++;w.lines.push(l)
 Object.assign(l,{ready:true,err:'',built:l.length,commissioned:0,fault:'short'})
 const g=l.grid,r=w.rovers[0],kg=metalMass.relayFe,initial=origin(w).local
 const issue=action=>command(w,'grid',[l.id,action])
 assert.equal(issue('replace'),'missing')
 advanceTicks(w,600)
 assert.ok(g.burned&&g.damage>=2000)
 assert.equal(issue('replace'),'busy')
 assert.equal(issue('open'),'')
 assert.equal(issue('replace'),'metal')
 assert.match(gridInfo(w,l,true),/開閉器を交換/)
 w.metal.stock.relayFe=1
 assert.equal(issue('replace'),'')
 assert.equal(w.metal.stock.relayFe,0)
 assert.equal(issue('replace'),'busy')
 assert.equal(issue('bypass'),'busy')
 assert.ok(!r.load&&g.burned&&w.lineWork.stored===kg)
 advanceTicks(w,12000,undefined,()=>r.lineBuilder!=null)
 close(r.load,w.lineWork.builderKg+kg)
 assert.ok(g.burned&&w.lineWork.stored===0)
 if(reverse){
  advanceTicks(w,120)
  assert.equal(command(w,'dispatchLine',[l.id,'recall']),'')
  assert.equal(w.metal.stock.relayFe,0)
  advanceTicks(w,12000,undefined,()=>!w.lineWork)
  assert.equal(w.metal.stock.relayFe,1)
  assert.ok(g.burned&&!r.load&&!r.service&&!w.lineWork)
  assert.equal(issue('replace'),'')
 }
 const resumed=copy(w),kwh=w.kwh
 advanceTicks(w,24000)
 for(const n of [100,1,2367,21532])advanceTicks(resumed,n)
 assert.deepEqual(copy(w),copy(resumed))
 assert.ok(w.kwh>kwh&&!g.burned&&!g.damage&&!r.service&&!r.load&&!w.lineWork)
 assert.equal(w.metal.stock.relayFe,0)
 assert.equal(g.mode,'open')
 assert.equal(l.fault,'short')
 assert.equal(rates(w).lunar,0)
 close(origin(w).local-initial,kg)
 assert.equal(w.maintenance.scrap.length,1)
 const waste=w.maintenance.scrap[0]
 close(waste.kg,kg);close(waste.x,site.x);close(waste.y,site.y)
 assert.equal(issue('bypass'),'')
 assert.ok(rates(w).lunar>0)
 assert.equal(issue('connect'),'')
 advanceTicks(w,600)
 assert.ok(g.burned&&g.damage>=2000)
}
console.log('PASS pressure loss, downhill rupture, frozen charge, manual switch replacement, recall, scrap and replay')
