import assert from 'node:assert/strict'
import {init,command,advanceTicks,rates,restorePower} from '../src/sim.mjs'
import {lineIds,lineBill,bill,replication,sharedIds} from '../src/machines.mjs'
import {metalMass,metalQuote} from '../src/metallurgy.mjs'
import {freight} from '../src/supply.mjs'
const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
{
 const w=init(),before=replication(w)
 for(const [i,k] of sharedIds.entries()){
  const b=bill(k)
  near(b.mass,[184,390,78,162,128][i])
  near(b.earth,[2.65,8.65,3.65,2.65,2.65][i])
  near(b.share,1-b.earth/b.mass)
  near(b.leverage,[160,350,60,140,110][i]/b.earth)
  near(b.hours,818.10696823)
  near(Object.entries(metalQuote(w,k).input).reduce((s,[p,q])=>s+q*(metalMass[p]??freight[p]?.mass??1),0),b.mass)
  w.metal.proven[k]=b.local
 }
 assert.deepEqual(replication(w),before)
 near(lineBill(w).earth,73.8)
 for(const k of lineIds)w.metal.proven[k]=bill(k).local
 near(lineBill(w).closure,1808.2/1882)
}
console.log('PASS 50 · workshop bills, installed boundary and unchanged contract')
{
 const w=init()
 Object.assign(w.equipment,{mre:1,lathe:1})
 w.feed=140
 const edit=(...a)=>command(w,'productionPlan',a)
 const add=(id,n)=>edit('add',0,0,id,n)
 assert.equal(add('anode',1),'invalid')
 assert.equal(add('mold',Infinity),'invalid')
 assert.equal(add('mold',-1),'invalid')
 assert.equal(add('lBench',1),'')
 assert.equal(add('mold',2),'')
 assert.equal(add('insulators',1),'')
 const run=s=>advanceTicks(w,s*30)
 run(10)
 assert.equal(w.metal.job.id,'mold')
 assert.equal(edit('pause',0),'')
 run(1600)
 assert.equal(w.metal.job,null)
 assert.equal(w.metal.stock.mold,1)
 assert.equal(w.feed,138)
 assert.equal(edit('down',0,0),'')
 assert.equal(w.productionPlan.rows[0].recipe,'mold')
 assert.equal(edit('up',0,0),'invalid')
 assert.equal(edit('pause',0),'')
 run(10)
 const other=restorePower(JSON.parse(JSON.stringify(w)))
 run(1800)
 advanceTicks(other,100);advanceTicks(other,53900)
 assert.deepEqual(w,other)
 assert.equal(w.metal.stock.mold,2)
 assert.equal(w.feed,136)
 assert.equal(w.metal.job,null)
 assert.equal(w.order,null)
 assert.ok(w.waitLog.totals.earth>0)
 assert.equal(edit('remove',0,1),'')
 run(100)
 assert.ok(w.waitLog.totals.material>0)
 assert.equal(edit('edit',0,0,'mold',3),'')
 assert.equal(command(w,'configure',['metal',1,'off']),'')
 run(100)
 assert.equal(w.waitLog.totals.power,3000)
 assert.equal(w.metal.job.p,0)
 assert.equal(command(w,'configure',['metal',1,'all']),'')
 run(1600)
 assert.equal(w.metal.stock.mold,3)
 assert.equal(w.metal.job,null)
 assert.equal(edit('remove',0,1),'')
 assert.equal(edit('remove',0,0),'')
 assert.equal(command(w,'metal',['mold']),'')
 assert.equal(w.feed,132)
 assert.equal(w.order,null)
}
console.log('PASS 50 · operator plans, priority, pause, wait, targets, no imports and replay')
import {growthReport,recentWait,doubling} from '../src/growth.mjs'
import {recordWait,windowTicks,waitReason} from '../src/production-plan.mjs'
{
 const day=86400,series=[[0,1,0],[10*day,1,2],[15*day,2,3],[20*day,3,3]]
 assert.deepEqual(doubling(series,1,20*day),{value:3,measured:20,forecast:10})
 assert.deepEqual(doubling(series,2,20*day),{value:3,measured:null,forecast:20})
 series.push([25*day,4,4])
 near(doubling(series,1,25*day).measured,10)
 near(doubling(series,2,25*day).measured,15)
 const station={}
 recordWait(station,'material',0,30*1800)
 recordWait(station,'earth',30*1800,30*5400)
 recordWait(station,'earth',30*5400,30*5500)
 assert.deepEqual(recentWait(station.waitLog,windowTicks+30*900),[['earth',3700],['material',900]])
 assert.equal(waitReason({job:{stage:'wind'}},{kw:0},null,0,0),'heat')
 assert.equal(waitReason({job:null,ready:{id:'lRover'}},{}),'outlet')
 const w=init(),r=growthReport(w,rates(w))
 near(r.leverage,r.local/w.accounts.imported)
 near(r.earth,73.8)
 assert.equal(r.quantities[0].value,0)
 assert.equal(r.quantities[1].value,3)
 assert.ok(r.quantities.every(q=>q.measured==null&&q.forecast==null))
}
console.log('PASS 50 · doubling, forecast, rolling waits, installed mass and Earth freight')
