// The standard manifest, with the same first collector script and lunar
// command-reception convention as tests/logistics-campaign.mjs.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {workflow} from './workflow.mjs'
import {advanceTicks,executeCommand,parking} from '../src/sim.mjs'
import {hydroPlan} from '../src/port-physics.mjs'
import {NEAR_ICE} from '../src/terrain.mjs'
import {levels} from '../src/realism.mjs'

function run(w,until){
 const preset=w.realism.preset,r=w.rovers[0],p=w.port,site={x:-8,y:-16}
 const rows=[]
 const save=stage=>{
  const row={preset,stage,t:w.t,credits:w.credits,kwh:w.kwh,propellant:p.cryo?.made||0,
   stock:w.ice,hydrogen:p.cryo?.hydrogen||0,oxygen:p.cryo?.oxygen||0,feed:w.feed,paid:w.accounts.paid}
  console.log(preset,stage,w.t,w.credits,w.kwh,w.ice,row.propellant)
  rows.push(row)
  mkdirSync('logs/port29',{recursive:true})
  writeFileSync('logs/port29/'+preset+'-port.json',JSON.stringify(rows,null,2))
  if(process.argv.includes('--shots'))writeFileSync('logs/port29/'+preset+'-port-'+stage+'.json',JSON.stringify(w))
 }
 const issue=(cmd,...args)=>assert.equal(executeCommand(w,{cmd,args}),'',JSON.stringify({cmd,args,at:w.t,cr:w.credits,inventory:w.equipment}))
 const wait=(f,limit=90000)=>{
  if(!f())advanceTicks(w,30*limit,undefined,()=>f()||r.stalled||w.tip)
  assert.ok(f()&&!r.stalled&&!w.tip,JSON.stringify({at:w.t,f:String(f),r,work:p.work?.phase,tip:w.tip,ice:w.ice,plant:p.cryo,events:w.events}))
 }
 const recharge=()=>wait(()=>!r.recharging&&!r.installing&&!r.goal&&Math.abs(r.v)<.04&&(!w.realism.battery||r.kwh===1.2))
 const service=key=>issue('service',key,null)
 const terminal=(key,o={})=>issue('spaceport',key,o)
 save('factory')
 issue('order','small',{earthCooler:1,earthCold:1,earthSeam:1,earthHydro:1,cable:1},null,site)
 issue('target',0,'point',null,parking)
 until(()=>w.delivered>=1540-1e-6&&w.rovers[1].dig&&w.rovers[1].x>3,60000)
 issue('configure','rover1',1,'off')
 wait(()=>!w.order,270000)
 wait(()=>w.equipment.earthSeam&&w.equipment.cable&&w.equipment.earthCold&&w.equipment.earthHydro)
 recharge();save('unloaded')
 service('pave');wait(()=>p.ready)
 service('lay');wait(()=>!p.work);recharge()
 terminal('seal',{pad:-1});wait(()=>!p.work);recharge()
 service('book')
 terminal('retrofit',site);wait(()=>!p.work);recharge()
 save('converted')
 for(const type of ['nearIce','ice']){
  const count=type==='nearIce'?7:3
  for(let i=0;i<count;i++){
   if(type==='nearIce'&&i>=3){
    const sign=i%2?1:-1
    terminal('survey',{x:NEAR_ICE.x+sign,y:NEAR_ICE.y+(i<5?-1.8:1.8)})
   }
   for(let j=0;j<3;j++){
    issue('target',0,type);wait(()=>r.load>0&&!r.goal&&!r.dig)
    issue('target',0,'dock');wait(()=>!r.load);recharge()
   }
   if(process.env.PORT_TRACE)save('ice-'+type+'-'+i)
  }
 }
 save('mined')
 terminal('cold',{via:{x:5.5,y:-11}})
 for(let i=0;i<5&&p.work;i++){
  if(r.stalled)issue('retry')
  advanceTicks(w,30*6000,undefined,()=>!p.work||r.stalled||w.tip)
 }
 wait(()=>!p.work);recharge()
 wait(()=>p.cleanLandings>0,270000)
 save('sealed')
 terminal('liquefy')
 const q=hydroPlan(1,w.economy)
 wait(()=>p.cryo.hydrogen>q.hydrogen*1.03&&p.cryo.oxygen>q.oxygen,2000000)
 terminal('liquefy')
 save('liquid')
 terminal('fuel',site);wait(()=>p.own.oxygen>100)
 save('transfer')
 wait(()=>p.own.ready);service('disconnect');wait(()=>!p.work)
 service('fly')
 issue('order','small',{feed:1},null,site)
 save('liftoff')
 wait(()=>!w.order,270000)
 assert.ok(p.hydroReused)
 save('reused')
}
const level=process.argv.slice(2).find(s=>!s.startsWith('--'))
for(const key of Object.keys(levels))if(!level||level===key)workflow(key,false,run)
