// Run after ryugu-search41.mjs. No inventory fixture or time jump.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {startWorld} from '../src/starts/index.mjs'
import {advanceTicks,command,restorePower} from '../src/sim.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {launchQuote,defaultSite} from '../src/ryugu.mjs'
import {craftEstimate,referencePlan,dayCheck} from '../src/ryugu-estimate.mjs'
import {forecast} from '../src/ryugu-surface.mjs'

const run43=process.argv.includes('--run43')
const verify=process.argv.includes('--verify42')||run43
const dir=run43?'logs/driver43/':verify?'logs/controls42/':'logs/ryugu41/'
const {base,efficient}=JSON.parse(readFileSync('logs/ryugu41/search.json','utf8'))
const key=process.argv[2],row={first:efficient.top[0],upper:efficient.top[1],lower:efficient.bottom.at(-1)}[key]
assert.ok(row)
let w=run43?restorePower(JSON.parse(readFileSync(dir+'ready.json','utf8'))):await startWorld('ready')
const t0=performance.now()
const trace={key,plan:{...base,...row.config},timeline:[]}
const log=(name,details)=>{
 const r={name,day:w.t/DAY,wall:(performance.now()-t0)/1000,phase:w.ryugu?.phase,details}
 console.log(r)
 trace.timeline.push(r)
 writeFileSync(dir+key+'.json',JSON.stringify(trace,null,2))
}
const go=t=>{
 const n=Math.round((t-w.t)*30)
 assert.ok(n>=0)
 advanceTicks(w,n)
 assert.equal(Math.round(w.t*30),Math.round(t*30))
}
const send=(...args)=>assert.equal(command(w,'ryugu',args),'')
const q=launchQuote(w,trace.plan)
assert.equal(q.err,'')
trace.prediction={mass:q.mass,fee:q.upper.fee,moonFuel:q.fuel,...craftEstimate(trace.plan),day:dayCheck(q,q.out.end,w)}
send('launch',trace.plan)
log('ordered')
go(q.out.start+1)
log('departure')
assert.equal(w.ryugu.phase,'out')
for(let i=1;i<=3;i++){
 go(q.out.start+i*100*DAY)
 log('flight '+i)
}
go(q.out.end+3600)
assert.equal(w.ryuguReport.mission.surface.phase,'hover')
log('received')
const orders=referencePlan(q)
send('plan',{orders})
const preview=forecast({...w.ryuguReport,sent:[]},w.ryuguReport.pending.due,orders)
trace.expected={cargo:preview.end.cargo,battery:preview.end.battery,carbon:preview.end.carbon,seconds:preview.end.at-w.t}
go(q.out.end+3*DAY)
const s=w.ryuguReport.mission.surface
log('measured',{cargo:s.cargo,battery:s.battery,carbon:s.carbon,results:s.results})
assert.equal(s.phase,'fixed')
assert.ok(Math.abs(s.cargo-preview.end.cargo)<1e-8)
const kg=Math.floor(trace.prediction.cargo*1000)/1000
trace.orderedKg=kg
send('return',{day:1887,days:250,kg,site:defaultSite})
const copy=restorePower(JSON.parse(JSON.stringify(w)))
advanceTicks(copy,3507)
advanceTicks(w,11);advanceTicks(w,3496)
for(const k of ['ryugu','ryuguLog','ryuguReport','credits','store','temp','sun','accounts'])
 assert.deepEqual(JSON.parse(JSON.stringify(copy[k])),JSON.parse(JSON.stringify(w[k])),k)
w=copy
go(1887*DAY+3600)
log('departed',{burns:w.ryugu.burns,spent:w.ryugu.spent,remaining:w.ryugu.leftBehind})
assert.equal(w.ryugu.phase,'back')
if(verify){
 const {contracts}=await import('../src/contracts.mjs')
 assert.deepEqual(Object.keys(w.accounts.paid).sort(),contracts.map(c=>c.id).sort())
 log('all contracts',{count:contracts.length,credits:w.credits,paid:w.accounts.paid})
}
go(2137*DAY)
log('landed',w.ryuguLog.landings)
assert.equal(w.ryugu.phase,'home')
assert.equal(w.ryuguLog.landings.length,1)
assert.ok(Math.abs(w.ryuguLog.landings[0].cargo-kg)<1e-9)
assert.ok(Math.abs(w.ryuguLog.landings[0].carbon-kg*trace.prediction.carbon/trace.prediction.cargo)<1e-9)
console.log('PASS',key)
