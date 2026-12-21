// Engineering lower bounds only. No campaign state, injected inventory or clock.
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {init,restorePower} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {crewQuote,researchFee} from '../src/crew.mjs'
import {packing,flights} from '../src/supply.mjs'
import {launchCost} from '../src/economy.mjs'
import {driverSurvey,driverShot,driverFlight,driverAim,driverCatch} from '../src/driver-physics.mjs'
import {driverInterval,driverLoads,receiverCost} from '../src/driver.mjs'
import {segmentBill,pilot} from '../src/driver-work.mjs'

const days=86400,year=days*365
export const combined={...pilot,x:-5,y:-27,az:176,pitch:2.5,supports:2}
export const orders={
 trial:{target:'test'},surface:{target:'surface',range:10010},
 fast:{target:'orbit',kg:5,g:260},orbit:{target:'orbit',kg:10,g:30}
}
// Full rated allocation at the sending bus. Use the simulation's three work
// legs and actual conversion from available to received power, per trip.
function leg(driver){
 const loads=[],s={rates:{loads}},base={driver,t:0}
 driverLoads(base,(id,kind,kw)=>loads.push({id,kw,fraction:1}))
 let seconds
 driverInterval(base,s,t=>{seconds=t})
 assert.ok(seconds>0&&s.driver.net>0)
 return {seconds,kWh:seconds*s.driver.kw/3600}
}
export function expansion(w,line=combined,metres=5000){
 const survey=driverSurvey(w,line,metres),stages=[]
 const {economy:e}=w
 let seconds=0,kWh=0,freight=0,earth=0,sinter=0
 for(const [i,segment] of survey.segments.entries()){
  const seg=segmentBill(segment,line,!i),crate=packing(seg.parts,e)
  assert.ok(crate.valid&&crate.mass<=flights.large.cargo&&crate.volume<=flights.large.volume)
  freight+=crate.goods+launchCost(flights.large,e)
  earth+=crate.mass
  sinter+=seg.base
  for(let trip=0;trip<seg.trips;trip++)for(const phase of ['out','lay','back']){
   const work=leg({...line,length:i*100,job:{seg,trips:seg.trips,trip,phase,elapsed:0}})
   seconds+=work.seconds;kWh+=work.kWh
  }
  stages.push({length:(i+1)*100,days:seconds/days,years:seconds/year,kWh,freight,earth,sinter})
 }
 return stages
}

// Financial scenario only. Initial worlds supply the tariffs, not a claim
// that a habitation facility or operating reserve exists at touchdown.
function funding(w,from=100,opening=0,live=false){
 const stages=expansion(w)
 const freight=stages.at(-1).freight-stages[from/100-1].freight
 const catcher=w.driver?.customers?.orbit?0:receiverCost(w,'orbit')
 const gap=Math.max(0,freight+catcher-opening)
 const plan={...w.crew.plan,count:4,days:110,shift:8,backup:true,recycle:true}
 const q=crewQuote(w,plan)
 if(live){
  assert.equal(q.err,'')
  assert.equal(q.capacity,4)
  assert.equal(w.crew.trust,1)
 }
 // 18 weekly windows per tour. 80% of fatigue-free income allows for
 // fatigue during shifts, transfer delays and missed experiments.
 const gross=researchFee(plan.count*plan.days*plan.shift*3600,w.economy.service.perDay,.2)
 const net=gross-q.cost,tours=Math.ceil(gap/net)
 const weeks=18*tours
 return {level:w.realism.preset,from,opening,freight,catcher,gap,cost:q.cost,gross,net,tours,years:weeks*7/365}
}
if(process.argv[1]?.endsWith('driver31-estimate.mjs')){
 const d=combined,rows=[],finance=[]
 const surface=driverShot({...d,...orders.surface,built:100,speed:driverAim(null,d,orders.surface.range)})
 const hit=driverFlight(null,d,surface)
 assert.ok(!surface.err&&driverCatch(hit,hit).caught&&Math.abs(hit.range-orders.surface.range)<1)
 assert.equal(driverSurvey(null,pilot,5000).length,3900)
 for(const [built,key] of [[700,'fast'],[5000,'orbit']]){
  const shot=driverShot({...d,...orders[key],built})
  assert.ok(!shot.err&&driverFlight(null,d,shot).capture)
  console.log({built,key,speed:shot.speed,required:shot.total,stage:shot.stage,energy:shot.energy})
 }
 for(const preset of ['intro','standard','realistic']){
  const w=init({...presets.standard,realism:{preset}})
  const stages=expansion(w)
  assert.equal(stages.length,50)
  finance.push(funding(w))
  const net=receiverCost(w,'surface'),catcher=receiverCost(w,'orbit')
  const {driverTest,ballistic}=w.economy.contracts
  for(const i of [0,1,2,3,4,5,6,49]){
   const stage=stages[i]
   const gap=stage.freight+net+(i?catcher:0)-driverTest-ballistic
   rows.push({preset,...stage,net,catcher,gap})
  }
 }
 for(const branch of ['intro','standard','realistic','near/realistic','all/intro','all/standard','all/realistic'])for(const [name,from] of [['ballistic',100],['short/caught',700],['caught',700]]){
  if(branch.includes('/')&&name!=='caught')continue
  const path='logs/pass31/'+branch+'/'+name+'.json'
  if(!existsSync(path))continue
  const w=restorePower(JSON.parse(readFileSync(path)))
  assert.equal(w.driver.length,from)
  finance.push({...funding(w,from,w.credits,true),branch})
 }
 for(const table of [rows,finance])console.table(table.map(a=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,typeof v==='number'?+v.toFixed(3):v]))))
}
