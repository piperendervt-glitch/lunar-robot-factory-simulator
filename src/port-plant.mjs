import {groundTemperature} from './physics.mjs'
import {cryoBatch,tankBalance,liquidEnergy} from './port-physics.mjs'
import {settleFlights} from './port-traffic.mjs'
import {checkFlight} from './incidents.mjs'
import {startPlume,supplyDust} from './deposition.mjs'

export const hydroPump=p=>p?.receiver==='own'&&p.own?.hydro
export function productFlow(c){
 return c?Math.min(c.hydrogen*8,c.oxygen):0
}
const power=(s,id)=>{
 const l=s.rates.loads.find(l=>l.id===id)
 return l?l.kw*l.fraction:0
}
const guided=w=>[w.port,...w.aprons||[]].filter(a=>a?.guide)
export function portLoads(w,sun,load){
 const p=w.port
 if(!p)return
 if(p.cryo){
  const c=p.cryo
  const shadow=!!p.cold&&groundTemperature(sun,p.cold.x,p.cold.y,w)<95&&!(w.iceBeam>0)
  const b=cryoBatch(w,shadow)
  const l=load('liquefier','liquefier',c.on&&w.equipment.earthCooler?b.kw:0)
  l.unit=b.unit;l.kg=b.kg;l.shadow=shadow
 }
 if(p.beacons)for(const a of guided(w))
  load('beacon'+a.guide.id,'beacon',a.guide.on&&!a.damage?.06:0)
}
export function portInterval(w,s,until,pump){
 const p=w.port,c=p.cryo
 if(c){
  const l=s.rates.loads.find(l=>l.id==='liquefier')
  const rate=power(s,'liquefier')/(3600*l.unit)
  if(rate)until(l.kg/rate)
  s.cryo={...c,rate,kg:l.kg,kw:power(s,'liquefier'),shadow:l.shadow}
  if(hydroPump(p)&&p.pumping){
   const rate=pump.flow*power(s,'guestPump')/pump.pump
   if(rate)until(Math.min(productFlow(c),p.own.required-p.own.oxygen)/rate)
   s.cryo.pumpRate=rate
  }
 }
 if(p.extra){
  const f=p.extra
  s.extraLeft=f.left
  if(f.trial&&!f.trial.launched)until(1/30)
  if(f.left>7)until(f.left-7)
  else until(1/30)
 }
 for(const f of p.outbound||[])until(f.arrival-w.t)
 for(const route of p.timetable||[])if(route.left&&route.next>w.t)until(route.next-w.t)
}
// Called after both original ice consumers have debited their shares.
// The electrical allocation stays spent if a competing process took the
// feed. Unused work dissipates on the skid's own radiator.
export function portTick(w,s,dt,end,event,pose){
 const p=w.port,a=s.cryo
 if(a){
  const c=p.cryo
  const kg=Math.max(0,Math.min(w.ice,a.kg,dt*a.rate)),q=tankBalance(a,kg,dt)
  w.ice-=kg
  w.oxygenMade+=kg*8/9
  c.made=a.made+kg;c.kwh=a.kwh+a.kw*dt/3600;c.heat=a.heat+a.kw*dt/3600-kg*16/3.6
  c.coldKwh=a.coldKwh+liquidEnergy(kg,a.shadow).cold
  c.ventH=a.ventH+q.ventH;c.ventO=a.ventO+q.ventO
  c.hydrogen=q.hydrogen;c.oxygen=q.oxygen;c.shadow=a.shadow
  if(a.pumpRate){
   const own=p.own,old=s.port.own.oxygen
   const moved=Math.max(0,Math.min(productFlow(c),own.required-old,dt*a.pumpRate))
   c.oxygen-=moved;c.hydrogen-=moved/8
   own.oxygen=old+moved;own.hydrogen=own.oxygen/8
   p.transferred=s.port.transferred+moved*9/8
   if(end&&(own.oxygen>=own.required-1e-9||productFlow(c)<1e-9)){
    own.ready=own.oxygen>=own.required-1e-9;p.pumping=false
    event(w,own.ready?'fuelled':'stalled')
   }
  }
  if(end&&Math.abs(c.hydrogen+c.oxygen-(c.fixed||0))>=1){
   c.fixed=c.hydrogen+c.oxygen;w.fixedRev=-1
  }
 }
 if(p.beacons)for(const a of guided(w)){
  a.lit=power(s,'beacon'+a.guide.id)>=.06&&!a.damage
 }
 if(p.extra){
  const main=w.order
  w.order=p.extra
  try{
   const f=w.order
   if(s.extraLeft>0&&s.extraLeft<3)supplyDust(w,pose(w),s.extraLeft,dt)
   f.left=Math.max(0,Math.round((s.extraLeft-dt)*30))/30
   if(end&&f.trial)checkFlight(w)
   if(w.order&&!f.left){
    startPlume(w,f);w.landers.push(f);w.order=null
    event(w,'arrival')
   }
   p.extra=w.order
  }finally{w.order=main}
 }
 if(end&&p.outbound?.length)settleFlights(w)
}
