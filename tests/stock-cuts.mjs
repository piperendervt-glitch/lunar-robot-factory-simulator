import assert from 'node:assert/strict'
import {advanceTicks,command,init} from '../src/sim.mjs'
import {metalQuote} from '../src/metallurgy.mjs'
import {cutOrder,proofProfile,rodInventory,rodKgPerMetre} from '../src/stock-cuts.mjs'

const close=(a,b,eps=1e-8)=>assert.ok(Math.abs(a-b)<eps,a+' != '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
function shop(){
 const w=init()
 Object.assign(w.equipment,{mre:1,lathe:1,extruder:1})
 return w
}
const request=(w,id)=>assert.equal(command(w,'metal',[id]),'',id)
function finish(w){
 advanceTicks(w,30*60000,undefined,()=>!w.metal.job)
 assert.equal(w.metal.job,null)
}
{
 // Two separate 6 kg extrusions. Each 1 m blank takes 5.5 kg, leaving
 // two short stubs of 0.5 kg each, not one continuous 1 kg billet.
 const w=shop()
 w.metal.stock.ingot=12
 for(let i=0;i<2;i++){request(w,'rod');finish(w)}
 const {bins}=rodInventory(w.metal)
 assert.deepEqual(bins,[{kg:6,count:2}])
 close(bins[0].kg/rodKgPerMetre,12/11)
 const before=copy(w)
 const q=metalQuote(w,'beam')
 assert.deepEqual(copy(w),before)
 assert.deepEqual(q.cut,{blank:5.5,direct:2,recast:0})
 assert.deepEqual(q.steps.map(s=>s.stage),['extrude','extrude','cut','cut','mount','proof'])
 // 11 MJ drawing + 4.95 MJ milling + 0.5 kW × (180 + 120) s.
 const start=w.t,J=w.metal.energy.electric
 request(w,'beam')
 assert.deepEqual(w.metal.rodCuts,[{kg:.5,count:2}])
 assert.equal(w.metal.stock.rod,1)
 advanceTicks(w,30*7300,undefined,()=>w.metal.job?.stage==='proof')
 assert.equal(w.metal.job.stage,'proof')
 assert.equal(w.metal.stock.beam,0)
 const resumed=copy(w)
 finish(w);finish(resumed)
 assert.deepEqual(resumed.metal,w.metal)
 close(w.t-start,7266+2/3)
 close(w.metal.energy.electric-J,16.1e6,.01)
 assert.equal(w.metal.stock.beam,1)
 assert.equal(w.metal.stock.chips,1)
 assert.equal(w.metal.lastProof.pass,true)
 // P=1 kN, L=1 m. PL/4 / (37.5 cm³) and PL/4 / 60 mm / 80 mm².
 close(w.metal.lastProof.bending/1e6,20/3)
 close(w.metal.lastProof.shear/1e6,625/12)
 assert.equal(proofProfile(10,[1,.12,.12],1400).pass,false)
}
{
 // 5 + 5 + 1 kg is enough by mass. Both blanks must be re-formed.
 const w=shop()
 w.metal.stock.rod=11
 w.metal.rodCuts=[{kg:5,count:2},{kg:1,count:1}]
 const q=metalQuote(w,'column')
 assert.deepEqual(q.cut,{blank:5.5,direct:0,recast:11})
 assert.deepEqual(q.steps.map(s=>s.stage),['melt','cast','melt','cast','extrude','extrude','cut','cut','mount','proof'])
 close(q.steps[0].J,9.9e6)
 close(q.steps[2].J,9.9e6)
 // 11 × (1.80 + 0.35) MJ + 16.10 MJ, not including bath losses.
 close(q.steps.reduce((total,s)=>total+s.J,0),39.75e6)
 request(w,'column')
 advanceTicks(w,30*20000,undefined,()=>w.metal.job?.stage==='cast')
 assert.equal(w.metal.job.stage,'cast')
 assert.equal(w.metal.stock.iron,0)
 assert.equal(w.metal.stock.column,0)
 assert.equal(w.metal.stock.rod,0)
 request(w,'pause')
 advanceTicks(w,30*60)
 assert.equal(w.metal.job.resume,0)
 request(w,'pause')
 const resumed=copy(w)
 finish(w);finish(resumed)
 assert.deepEqual(resumed.metal,w.metal)
 assert.ok(w.metal.energy.electric>39.75e6)
 assert.equal(w.metal.stock.column,1)
 assert.equal(w.metal.stock.chips,1)
 close(w.metal.energy.electric-w.metal.energy.radiated,24000*(w.metal.T-300),.01)
}
{
 // One intact bar plus two stubs. Removing half a kilogram from a
 // legacy mass-only bin must never revive a second continuous piece.
 const w=shop(),m=w.metal
 m.stock.rod=11
 assert.equal(metalQuote(w,'beam').cut.recast,11)
 m.rodCuts=[{kg:5.5,count:1},{kg:2.75,count:2}]
 assert.equal(metalQuote(w,'beam').cut.recast,5.5)
 m.stock.rod-=.5
 assert.equal(metalQuote(w,'beam').err,'metal')
 assert.equal(rodInventory(m).bulk,10.5)
 m.stock.rod=11
 m.rodCuts=[{kg:6,count:1},{kg:5,count:1}]
 assert.deepEqual(cutOrder(m,5,false).remaining,[{kg:6,count:1}])
 const rail=metalQuote(w,'rail')
 assert.deepEqual(rail.cut.direct,2)
 assert.equal(rail.proof.load,400)
 request(w,'rail');finish(w)
 close(w.metal.stock.rod,4.4)
 close(w.metal.stock.chips,.6)
 assert.equal(w.metal.stock.rail,1)
}
console.log('PASS physical rod cuts, powered reforming, keyed members, proof before stock, saved jobs and energy')
