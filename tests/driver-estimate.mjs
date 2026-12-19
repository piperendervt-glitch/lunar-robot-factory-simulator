// Engineering estimates, never a campaign. No creation of inventory,
// money or completed construction in a saved game. Use the same work
// legs, conductor losses and charging limits as the simulation.
import assert from 'node:assert/strict'
import {driverSurvey,driverShot,driverFlight} from '../src/driver-physics.mjs'
import {segmentBill,pilot} from '../src/driver-work.mjs'
import {driverLoads,driverInterval} from '../src/driver.mjs'
import {METAL,splitCharge,recipes,linerLoss} from '../src/metallurgy.mjs'

const year=365*86400,goal=1e6,kg=100,count=goal/kg,seconds=year/count
function leg(d){
 const w={driver:d,t:0},loads=[]
 driverLoads(w,(id,kind,kw)=>loads.push({id,kw,fraction:1}))
 const s={rates:{loads}}
 let time
 driverInterval(w,s,t=>{time=t})
 const {kw,net}=s.driver
 assert.ok(time>0&&net>0)
 return {time,kw,net,kWh:kw*time/3600,loss:(kw-net)*time/3600}
}
// Only the Fe-Si and Al contents of completed pieces. Lower bound:
// no remelting, processing losses, annealing, changeovers or warmup.
function metals(parts){
 const {plate=0,cable=0,rotary=0,relayFe=0,inverter=0}=parts
 const Fe=plate+rotary*(5+2*4)+relayFe*.06+5*inverter
 const Al=cable*2.7+rotary*(2+2)+relayFe*.02+2*inverter
 const charge=splitCharge(METAL.batch,14,5,true)
 const deep=Math.ceil(Al/charge.aluminium),melt=Math.max(0,Math.ceil(Fe/charge.iron)-deep)
 const kWh=(deep*recipes.deep.steps[0].J+melt*recipes.melt.steps[0].J)/3.6e6
 const hours=kWh/(METAL.heater-linerLoss(METAL.hot))
 return {Fe,Al,deep,melt,kWh,hours,years:hours/8760,electric:METAL.heater*hours}
}
function estimate(local,feeds=1){
 const d={...pilot,az:247,feeds,g:local?300:30,banks:local?12:1,
  switching:local?'local':'silicon',storage:local?'flywheel':'capacitor',length:0}
 const shot=driverShot({...d,target:'escape',kg,seconds})
 assert.equal(shot.err,'')
 assert.ok(driverFlight(null,d,shot).capture)
 const {ok,cut,fill,pier,high,deep,segments}=driverSurvey(null,d,shot.built)
 assert.ok(ok)
 const total={kg:0,lunar:0,base:0,fillKg:0,borrow:0,spoil:0,earthwork:0,firing:0,work:0,trips:0}
 const parts={}
 let t=0,energy=0,loss=0
 for(const segment of segments){
  const seg=segmentBill(segment,d,!d.length,local)
  for(const k in total)total[k]+=seg[k]
  for(const [k,n] of Object.entries(seg.parts))parts[k]=(parts[k]||0)+n
  for(let trip=0;trip<seg.trips;trip++)for(const phase of ['out','lay','back']){
   const q=leg({...d,job:{phase,trip,trips:seg.trips,seg,elapsed:0}})
   energy+=q.kWh;loss+=q.loss;t+=q.time
  }
  d.length+=100
 }
 assert.equal(d.length,shot.built)
 const op=phase=>leg({...d,shot:{...shot,phase,elapsed:0}})
 const load=op('load'),charge=op('charge')
 const cycle=load.time+charge.time+shot.cycle
 const annualKWh=count*(charge.kWh+load.kWh)
 const cooling=.01*d.length,heatLimit=8760*cooling/shot.heat
 const heatKW=count*shot.heat/8760
 return {d,cut,fill,pier,high,deep,parts,total,
  mass:{installed:total.kg+total.base+total.fillKg,earth:total.kg-total.lunar,local:total.lunar+total.base+total.fillKg},
  process:metals(parts),construction:{energy,loss,years:t/year},shot,load,charge,
  operation:{cycle,annualKWh,averageKW:annualKWh/8760,heatKW,cooling,
   chargeKW:shot.energy*3600/(seconds-load.time-shot.cycle),
   powerLimitKg:Math.floor(year/cycle)*kg,coolingLimitKg:Math.floor(heatLimit)*kg}}
}
const plans=[estimate(false),estimate(true),estimate(false,56),estimate(true,7)]
for(const row of plans){
 assert.ok(Math.abs(row.mass.installed-row.mass.local-row.mass.earth)<1e-6)
 assert.ok(Math.abs(row.total.borrow+1500*row.cut-row.total.spoil-row.total.base-row.total.fillKg)<1e-6)
 if(row.d.feeds===1)assert.ok(row.operation.powerLimitKg<goal)
}
console.log(JSON.stringify(plans,null,2))
