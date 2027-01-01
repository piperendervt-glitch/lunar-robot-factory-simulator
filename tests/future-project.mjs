import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {projectReady,projectGate,startProject,advanceProject,projectFrame,projectSupplyFor} from '../src/future-project.mjs'

const fresh=init()
assert.equal(startProject(fresh),projectGate)
assert.equal(projectFrame(fresh),null)
assert.equal(advanceProject(fresh),null)
assert.ok(!fresh.project)
const w=await startWorld('advanced')
assert.equal(projectReady(w),true)
assert.equal(projectReady({...w,rovers:w.rovers.slice(0,1)}),false)
assert.equal(projectReady({...w,cells:[]}),false)
assert.equal(projectReady({...w,challenge:{}}),false)
const saved=JSON.stringify(w)
assert.equal(startProject(w),null)
const p=w.project
assert.deepEqual(p,{months:0,plan:'standard'})
p.view=2;p.rate=4
let m=projectFrame(w),supply=0
assert.equal(m.total,161)
assert.deepEqual([m.tower,m.shop,m.digger,m.head,m.carrier,m.pad],[4,1,1,1,1,0])
assert.equal(m.supply,0)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6)
near(m.power,4*14.7*.927*.8*.95)
let sites=0
for(let i=1;i<=m.total;i++){
 const prior=m
 m=advanceProject(w)
 assert.equal(m.t,i)
 assert.equal(m.months,i)
 assert.equal(m.complete,i===161)
 assert.ok(['free','metal','imports','moved'].every(k=>m[k]>=-1e-7))
 supply+=(i<=36?38:i<=72?80:120)/12
 near(m.supply,supply)
 near(m.delivered,prior.delivered+m.moved)
 near(m.generated,prior.generated+m.power*730.5/1000)
 for(const {id,progress} of m.active){
  assert.ok(Number.isInteger(m[id])&&progress>=0&&progress<=1)
  if(progress>0&&progress<1)sites++
 }
 if(i===60){
  assert.ok(m.active.some(a=>a.id==='factory'&&a.progress>0))
  const copy=JSON.parse(JSON.stringify(w))
  copy.rovers=[] // loss of equipment after the independent study began
  assert.equal(startProject(copy),null)
  assert.deepEqual(projectFrame(copy),m)
 }
}
assert.ok(sites>0)
assert.deepEqual([m.tower,m.home,m.farm,m.dome,m.active.length],[610,12,8,2,0])
near(m.supply,38*3+80*3+120*(161-72)/12)
near(m.metal,0)
assert.equal(advanceProject(w),m)
assert.equal(w.project,p)
assert.deepEqual(p,{months:161,view:2,rate:4,plan:'standard'})
const {project,...live}=w
assert.equal(JSON.stringify(live)===saved,true,'The projection should not affect the playable base')
for(const [id,total,towers,a,b,c] of [['limited',183,4,34,72,108],['priority',157,5,48,100,150]]){
 const copy=JSON.parse(saved)
 assert.equal(startProject(copy,id),null)
 assert.equal(startProject(copy,'standard'),null)
 assert.equal(copy.project.plan,id)
 assert.ok(projectSupplyFor(copy)[1].includes(String(a)+' t'))
 const opening=projectFrame(copy)
 assert.equal(opening.tower,towers)
 assert.equal(opening.total,total)
 for(let t=1;t<=total;t++){
  const frame=advanceProject(copy)
  assert.ok(frame.imports>=0&&frame.metal>=-1e-7&&frame.free>=-1e-7)
  assert.equal(frame.complete,t===total)
 }
 const finish=projectFrame(JSON.parse(JSON.stringify(copy)))
 near(finish.supply,a*3+b*3+c*(total-72)/12)
 assert.equal(finish.tower,m.tower)
 near(finish.smelted,m.smelted-(towers-4)*2.2)
}
assert.equal(projectFrame({project:{months:161}}).complete,true)
console.log('future-project ok')
