// A positive-displacement pump reserves one charge at its own inlet.
// The last drop must clear the whole line before any charge is released.
import {pipeTemperature,pipeCrossing,pipeCapacity,pipeArea,flowRate,boilingPoint,vaporHeat,jointLoss,dist} from './line-physics.mjs'
import {E_MELT,oxygenCapacity,TANK_H2} from './industry.mjs'
import {RFC} from './winter-plant.mjs'

function inlet(w,l){
 const end=l.points.at(-1)
 return w.lines.find(a=>a.hopper&&a.ready&&dist(a.points.at(-1),end)<=2)?.hopper
}
const water=l=>l.options.fluid==='water'
const density=l=>water(l)?1000:(l.options.fluid==='oxygen'?12.8:.8)*l.options.pressure
const source=(w,l)=>l.mode==='out'?w[l.options.fluid]:l.tank
function needsHeat(l){
 return l.options.heated&&l.heater!==false&&Math.min(...l.temperatures)<(l.tracing?293:283)
}
function melt(w,l){
 return water(l)&&['in','rfc'].includes(l.mode)&&l.tank<1&&inlet(w,l)?.ice>0
}
export function pipeDemand(w,l,add){
 const on=!l.fault&&l.mode!=='off',pump=on&&l.mode!=='heat'
 const trace=on&&needsHeat(l)?l.length*.018:0
 const retort=pump&&melt(w,l)?1:0
 const q=add('line'+l.id,'pipe',trace+retort+(pump?l.drive.input/1000:0))
 q.trace=trace;q.retort=retort
}
// Each thermal probe owns the half intervals on either side.
function capacity(l,i){
 const left=i?l.probes[i-1].s:0,right=l.probes[i+1]?.s??l.length
 return pipeCapacity*(right-left)/2
}
function nextProbe(l){
 return l.direction==='out'?l.passed:l.probes.length-1-l.passed
}
export function pipeInterval(w,l,a,until){
 const o=l.options
 a.temp=l.temperatures;a.s=l.distance||0;a.stroke=l.stroke||0
 a.trace=a.branch.trace;a.melt=a.branch.retort
 a.wall=a.trace*a.f*1000/l.length
 a.traceKwh=l.traceKwh||0;a.exchange=l.exchange||0;a.buffer=l.buffer||0
 a.run=!!a.f&&l.mode!=='heat'
 if(a.run&&w.realism.wear&&Number.isFinite(l.drive.hours)){
  a.runTime=l.runTime||0
  until((l.drive.hours*3600-a.runTime)/a.f)
 }
 if(!a.f&&(l.mode==='off'||!o.heated||l.heater===false))return
 const coldest=Math.min(...a.temp)
 for(let i=0;i<a.temp.length;i++){
  function check(K){
   const time=pipeCrossing(a.temp[i],l.ambient[i],a.wall,K,o)
   if(time<60)until(time)
  }
  if(o.heated&&l.heater!==false)check(a.trace?293:283)
  if(a.run&&water(l))check(273.15)
 }
 if(!a.f)return
 if(a.melt)until((Math.min(1-l.tank,inlet(w,l).ice)*E_MELT-a.buffer)/(1000*a.f))
 if(water(l)&&coldest<273.15)a.run=false
 if(!a.run)return
 const rho=density(l)
 a.kgM=rho*pipeArea
 a.speed=a.f*flowRate(o.pressure,rho)/a.kgM
 if(!l.transit){
  // While melting, wait for a measured batch or the last bit of ice.
  a.charge=Math.min(1,l.length*a.kgM)
  if(a.melt){
   const remaining=a.charge-l.tank
   if(remaining>0){
    until((remaining*E_MELT-a.buffer)/(1000*a.f))
    a.charge=0
   }
  }
  if(a.charge&&source(w,l)>0)until(1/30)
  else a.charge=0
 }else if(a.s<l.length){
  let next=l.length
  if(water(l)&&l.passed<l.probes.length){
   const p=l.probes[nextProbe(l)]
   next=l.direction==='out'?p.s:l.length-p.s
  }
  until((a.stroke+next-a.s)/a.speed)
 }
}
const room=(w,k)=>k==='oxygen'?oxygenCapacity(w)-w.oxygen:k==='hydrogen'?
 (w.equipment.tank?TANK_H2:0)-w.hydrogen:20-w.water
function outlet(w,l){
 if(l.direction==='out')return .020*density(l)-l.tank
 if(l.direction==='rfc')return RFC.kg*w.equipment.gasTank-w.winter.gas-w.winter.water
 return room(w,l.options.fluid)
}
function flash(l){
 const boil=boilingPoint(l.options.pressure)
 while(l.transit&&l.passed<l.probes.length){
  const i=nextProbe(l),p=l.probes[i]
  if(l.distance+1e-9<(l.direction==='out'?p.s:l.length-p.s))break
  l.passed++
  const C=capacity(l,i),excess=Math.max(0,l.temperatures[i]-boil)*C
  const kg=Math.min(l.transit,excess/vaporHeat)
  l.temperatures[i]-=kg*vaporHeat/C
  l.vented+=kg;l.transit-=kg
 }
}
export function pipeStep(w,l,a,dt,end){
 const seconds=dt*a.f,trace=seconds*a.trace/3600
 l.temperatures=a.temp.map((T,i)=>pipeTemperature(T,l.ambient[i],a.wall,dt,l.options))
 l.tracing=!!a.trace
 l.traceKwh=a.traceKwh+trace
 const stored=l.temperatures.reduce((J,T,i)=>J+(T-a.temp[i])*capacity(l,i),0)
 l.exchange=a.exchange+stored/3.6e6-trace
 l.heat=a.heat+dt*a.kw/3600-trace
 if(a.runTime!=null){
  l.runTime=a.runTime+seconds
  if(end&&l.runTime>=l.drive.hours*3600)l.fault='motor'
 }
 const cold=water(l)&&Math.min(...l.temperatures)<273.15
 const hot=water(l)&&Math.max(...l.temperatures)>boilingPoint(l.options.pressure)
 l.blocked=cold?'frozen':hot?'boiling':!a.f&&l.mode!=='off'&&l.mode!=='heat'?'power':''
 if(a.run&&!a.charge&&!l.transit&&!a.melt)l.blocked='empty'
 if(a.run&&l.transit&&a.s===l.length&&outlet(w,l)<=0)l.blocked='full'
 if(a.run&&l.transit){
  l.stroke=Math.max(0,a.stroke-dt*a.speed)
  l.distance=Math.min(l.length,a.s+Math.max(0,dt*a.speed-a.stroke))
  if(l.stroke<1e-9)l.stroke=0
  if(l.length-l.distance<1e-9)l.distance=l.length
 }
 // A partial frame can be saved, or interrupted by a command. Reserve
 // its joules until the competing hopper and tank users have settled.
 if(a.melt&&seconds){
  const J=seconds*1000
  l.buffer=a.buffer+J;l.heat-=J/3.6e6
  if(end){
   const h=inlet(w,l)
   const kg=Math.min(h.ice,h.kg,l.buffer/E_MELT,20-l.tank)
   h.ice-=kg;h.kg-=kg;l.tank+=kg;l.processed+=kg
   l.heat+=(l.buffer-kg*E_MELT)/3.6e6;l.buffer=0
  }
 }
 if(!end||!a.run)return
 const k=l.options.fluid
 if(!l.transit){
  const kg=Math.min(source(w,l),a.charge)
  if(!(kg>0)){if(!a.melt)l.blocked='empty';return}
  if(l.mode==='out')w[k]-=kg
  else l.tank-=kg
  l.direction=l.mode;l.transit=kg;l.distance=0;l.passed=0;l.stroke=kg/a.kgM
  if(l.tube.burst){l.leaked+=kg;l.transit=0;l.fault='burst'}
  return
 }
 if(water(l)&&!l.stroke)flash(l)
 if(!l.transit||l.distance<l.length)return
 const fraction=jointLoss(1,Math.ceil(l.length/5))
 const kg=Math.min(Math.max(0,outlet(w,l))/(1-fraction),l.transit)
 if(!kg){l.blocked='full';return}
 const loss=kg*fraction,net=kg-loss
 l.leaked+=loss;l.transit-=kg;l.delivered+=net
 if(l.direction==='out')l.tank+=net
 else if(l.direction==='rfc')w.winter.water+=net
 else w[k]+=net
}
