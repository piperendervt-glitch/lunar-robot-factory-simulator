// One outbound stack at a time. The player chooses both epochs. Only
// reports already received at the lunar station reach UI and contracts.
import {craftLoad,craftCost} from './ryugu-craft.mjs'
import {directPlan} from './ryugu-direct.mjs'
import {recordPlan,updatePlan,migrateTrack} from './ryugu-schedule.mjs'
import {SUPPLY} from './physics.mjs'
import {rates} from './power.mjs'
import {podRadius} from './town-space.mjs'
import {dist} from './line-physics.mjs'
import {vehicle} from './rover.mjs'
import {lead} from './site-lead.mjs'
import {dock} from './realism.mjs'
import {collectorFree} from './line-build.mjs'
import {vacant} from './spaceport.mjs'
import {pickup,landingSite,inLandingField} from './supply.mjs'
import {reuseShip} from './services.mjs'
import {registerSlot,finalRisk} from './port-traffic.mjs'
import {orbitalStock,withdrawOrbital} from './orbit-market.mjs'
import {takeChip,useChip} from './chip-store.mjs'
import {draw,flightRisk} from './incidents.mjs'
import {spaceDoseRate} from './reactor.mjs'
import {solarStorm} from './radio.mjs'
import {expeditionPlan,attitude,podBudget,podDry,trim,cruiseLoad,cruisePower,returnBurns} from './ryugu-flight.mjs'
import {DAY,ryuguSky,transfer} from './ryugu-orbit.mjs'
import {advanceSurface,createSurface,surfaceCommand,validOrder,enqueue,migratePits,migrateSurface,migrateShape,equipment} from './ryugu-surface.mjs'

export function migrateExpedition(w,version){
 const active=w.ryugu
 if(version===34&&w.ryuguLog?.pits)Object.assign(w.ryuguLog,migratePits(w.ryuguLog.pits,active?.surface||{}))
 for(const m of [active,w.ryuguReport?.mission,active?.buffer?.mission,...(active?.downlink||[]).map(a=>a.mission)]){
  if(!m)continue
  if(version===34){
   m.kit??=equipment({...m,fuel:attitude})
   migrateSurface(m.surface)
  }
  migrateShape(m.surface,version)
 }
 migrateTrack(w.ryuguReport)
}

const done=m=>!m||m.phase==='lost'||m.phase==='home'
const held=(w,id)=>[w.ryuguRobot,w.driver?.robot].find(m=>m?.id===id)
const required=q=>({[q.base??'lBuilder']:1,pv:q.craft?.panels??1,reflector:q.craft?.mirrors??Number(q.mirror)})
const tick=t=>Math.ceil(t*30-1e-7)/30
export const defaultSite={x:-24,y:-38}
export function returnClear(w,site){
 // Check the chosen point again on descent. A line or a person can
 // occupy the site during the return coast. Roads are traversable.
 const eva=w.crew?.eva
 return !!site&&!!landingSite({...w,landing:site},'small',()=>true)&&
  !w.rovers.some(r=>dist(site,r)<1.5)&&!(w.order&&dist(site,w.order)<3)&&
  !(eva?.phase==='outside'&&dist(site,eva)<podRadius+.25)&&
  !w.lines.some(l=>l.kind!=='road'&&!l.options?.buried&&l.points.some(p=>dist(site,p)<podRadius+.6))
}
export function launchQuote(w,o){
 if(o?.route==='earth'){
  const q=directPlan(w,o,craftLoad(o),craftCost(w,o))
  if(!done(w.ryuguReport?.mission))q.err||='busy'
  return q
 }
 const q=expeditionPlan(w,o)
 if(q.err==='invalid'||q.err==='orbit')return q
 const need=[]
 for(const [k,n] of Object.entries(required(q))){
  if(!n)continue
  if((w.metal.stock[k]||0)-(w.metal.returns?.[k]?.length||0)<n||k===(q.base??'lBuilder')&&!held(w,k))need.push(k)
 }
 for(const k in q.parts)if(!(w.equipment[k]>=q.parts[k])||k==='processor'&&!w.chipStore.dock.some(p=>p.key===k))need.push(k)
 const p=w.port,l=reuseShip(w)
 q.need=need
 q.err||=w.tip?'down':!done(w.ryuguReport?.mission)?'busy':need.length?'stock':
  q.fuel>orbitalStock(w,'propellant')?'lox':q.upper.fee>w.credits?'fund':''
 if(q.route==='lander'){
  if(!l?.hydro||l.damage||l.exportCargo||!p.own.ready||!p.own.hydro||!vacant(w,l)||p.reuse||p.receiver||p.work||p.own.expedition||
   !(Math.min(9*p.own.hydrogen,9*p.own.oxygen/8)>=q.ascent-q.extra-1e-8))q.err||='pod'
  else if(!collectorFree(w))q.err||='rover'
  else if(Math.max(q.mass-q.reserve-(q.attitude??attitude),q.reserve+(q.attitude??attitude),q.extra)>vehicle(lead(w)).cap)q.err||='payload'
 }else if(w.driver?.shot||w.driver?.job||w.driver?.repeat)q.err||='busy'
 else if(!(w.equipment.builder>w.lost.length))q.err||='builder'
 return q
}

function launch(w,o,send){
 if(!done(w.ryugu))return 'busy'
 const q=launchQuote(w,o)
 if(q.err)return q.err
 const {shot,...plan}=q
 const rail=q.route==='driver',earth=q.route==='earth',p=w.port
 if(!earth&&!rail&&!send(w,lead(w),dock))return 'site'
 const base=q.base??'lBuilder',jets=q.attitude??attitude
 const robot=earth?null:held(w,base)
 const chip=earth?{key:'processor',dose:0}:takeChip(w,'processor')
 const log=w.ryuguLog??={flights:0,fees:0,landings:[]}
 if(!earth){
  if(w.ryuguRobot===robot)delete w.ryuguRobot
  else delete w.driver.robot
  useChip(w,chip)
  for(const k in q.parts)w.equipment[k]-=q.parts[k]
  for(const [k,n] of Object.entries(required(q)))if(n)w.metal.stock[k]-=n
  withdrawOrbital(w,'propellant',q.fuel)
  if(q.leftover)log.leftover=(log.leftover||0)+q.leftover
 }
 w.credits-=q.upper.fee;log.fees+=q.upper.fee
 const m=w.ryugu={...plan,kit:q.kit??equipment({...plan,fuel:jets}),id:++log.flights,robot,chip,phase:'preparing',created:w.t,
  uplink:[],downlink:[],coolKwh:0,warm:0,back:null,surface:null}
 m.upper.arrival=earth?q.start:w.t+SUPPLY.small.flight
 if(earth){
  m.origin='earth'
 }else if(rail){
  w.driver.shot={...shot,net:q.mass,key:base,phase:'load',elapsed:0,loaded:w.t,expedition:true,fireAt:q.start}
 }else{
  const ship=reuseShip(w)
  p.own.expedition=true
  m.site={x:ship.x,y:ship.y}
  // First lift is the dry robot and all fitted parts. Carry the return
  // fuel and ascent top-up in separate sealed tanks on subsequent lifts.
  const loads=[q.reserve+jets,q.extra]
  p.work={kind:'terminal',task:'ryugu',phase:'travel',timer:0,units:12,deck:q.imports+q.fuel,
   local:0,parts:{},ship:m.site,target:pickup(ship),kg:q.mass-q.reserve-jets,loads,fuelOnDeck:q.fuel}
  lead(w).service='terminal'
 }
 w.span=null
 publish(w,m)
 return ''
}

// A late carrier still holds the kit. The original upper stage is gone.
// Keep the actual load and any rail charge while booking a new intercept.
function rebook(w,o){
 const m=w.ryugu
 if(m?.phase!=='missed')return 'state'
 const q=expeditionPlan(w,{...m,day:o?.day,days:o?.days})
 if(q.err)return q.err
 if(q.upper.fee>w.credits)return 'fund'
 w.credits-=q.upper.fee;w.ryuguLog.fees+=q.upper.fee
 m.phase='preparing';m.start=q.start;m.out=q.out;m.injection=q.injection;m.minimumWatts=q.minimumWatts
 m.upper={...q.upper,arrival:w.t+SUPPLY.small.flight}
 m.rebooks=(m.rebooks||0)+1
 if(m.route==='driver')w.driver.shot.fireAt=m.start
 publish(w,m);w.span=null
 return ''
}
const commands=['touch','slam','grip','mine','heat','hop','release','return','plan']
export function delivery(t,count=1,kit){
 const link=ryuguSky(t)
 return tick(t+link.delay+(4096+Math.max(0,count-1)*512)/(link.bps*(kit?.radio??1)))
}
export function ryuguCommand(w,action,o,send){
 if(action==='hold'){
  const id=o?.craft?.wheels?'lRover':'lBuilder'
  if(w.ryuguRobot||held(w,id))return 'busy'
  w.ryuguHold=w.ryuguHold?false:id==='lRover'?id:true
  w.span=null
  return ''
 }
 if(action==='launch')return launch(w,o,send)
 if(action==='rebook')return rebook(w,o)
 if(!commands.includes(action))return 'invalid'
 const m=w.ryugu,r=w.ryuguReport
 if(!m||r?.mission.phase!=='surface'||r.pending&&action!=='plan')return 'state'
 if(action==='plan'&&(!Array.isArray(o?.orders)||!o.orders.length||o.orders.length>64||!o.orders.every(validOrder)))return 'invalid'
 if(action==='return'&&(!Number.isInteger(o?.day)||o.day>1e6||o.day*DAY<=w.t||
   !(Number.isInteger(o.days)&&o.days>=60&&o.days<=730)||!Number.isFinite(o.kg??0)||o.kg<0||o.kg>(m.kit?.pod??5)||
   !inLandingField(o.site??defaultSite)))return 'invalid'
 if(!stationOnline(rates(w)))return 'down'
 const due=Math.max(delivery(w.t,o?.orders?.length,m.kit),m.uplink.at(-1)?.due+1/30||0)
 const site=action==='return'?{...(o.site??defaultSite)}:undefined
 if(action==='plan'){
  recordPlan(r,due,o.orders)
  const packet={action,sent:w.t,due,orders:structuredClone(o.orders.map(({target,...order})=>order))}
  m.uplink.push(packet)
  ;(r.sent??=[]).push(structuredClone(packet))
 }else m.uplink.push({action,sent:w.t,due,day:o?.day,days:o?.days,kg:o?.kg||0,site})
 r.pending={action,due,...(action==='return'?{day:o.day,days:o.days,kg:o.kg,site}:{})}
 w.span=null
 return ''
}
function snapshot(m){
 const {uplink,downlink,intercept,buffer,...state}=m
 const copy=structuredClone(state)
 if(copy.surface)delete copy.surface.seed
 return copy
}
function publish(w,m){
 w.ryuguReport={t:w.t,mission:snapshot(m)}
}
function groundLoss(w,m,reason,event){
 m.failure=reason;m.phase='lost'
 publish(w,m);event(w,'ryuguUpdate')
}
function packet(w,m,notify){
 const {delay,bps}=ryuguSky(w.t,m.surface?m.back?.start<=w.t?m.back:null:m.out)
 m.downlink.push({t:w.t,due:tick(w.t+delay+8192/(bps*(m.kit?.radio??1))),notify,mission:snapshot(m)})
 m.next=w.t+(m.surface?.phase==='fixed'&&!m.surface.raw?1800:60)
}
const stationOnline=r=>r?.loads.find(l=>l.id==='base')?.fraction===1
function receive(w,a,event){
 if(w.ryuguReport.t>a.t)return
 updatePlan(w.ryuguReport,a)
 const pending=w.ryuguReport.pending
 const sent=w.ryuguReport.sent?.filter(o=>o.due>a.t)
 if(sent?.length)a.sent=sent
 if(pending&&a.t<pending.due)a.pending=pending
 w.ryuguReport=a
 const r=a.mission,s=r.surface,l=w.ryuguLog
 if(s){
  l.ryArrival=true
  if(s.fixed||s.results?.some(o=>o.action==='grip'&&!o.reason))l.ryGrip=true
  if(s.water>0)l.ryWater=true
 }
 if(r.phase==='back'&&r.sample.cargo>0){
  l.ryReturn=true
  const landing=w.ryugu.landing={...r.back.site,tier:'small',left:r.back.end-w.t}
  registerSlot(w,landing,'sample')
 }
 if(a.notify)event(w,'ryuguUpdate')
}
export function ryuguInterval(w,until){
 const m=w.ryugu
 // Subtract integer ticks. Floating point seconds years from the epoch
 // can put an integral arrival tick just beyond the interval boundary.
 const at=t=>{if(t>w.t)until((Math.round(t*30)-Math.round(w.t*30))/30)}
 if(m.phase==='preparing'){at(m.start);at(m.out.start);at(m.upper.arrival)}
 if(m.phase==='out')at(m.out.end)
 if(m.phase==='surface'){
  at(m.back?.start);at(m.uplink[0]?.due)
  if(!['fixed','landed','hover'].includes(m.surface.phase))until(m.surface.phase==='wait'?60:1)
 }
 if(m.phase==='back')at(m.back.end)
 at(m.downlink[0]?.due)
}
function leaveMoon(w,m,event){
 if(m.route==='driver'){
  const d=w.driver,a=m.intercept
  if(!a||a.miss>200000||Math.abs(a.due-m.out.start)>180||
     Math.abs(a.arrival-m.shotSpeed)>trim){
   if(a)d.lost+=m.mass
   return groundLoss(w,m,'intercept',event)
  }
  d.received+=m.mass
 }else if(!m.lift)return groundLoss(w,m,m.route==='earth'?'launchFailed':'late',event)
 if(m.upper.failed||m.warm>48*3600)return groundLoss(w,m,m.upper.failed?'stage':'warm',event)
 m.phase='out'
 if(m.route!=='earth')w.ryuguLog.ryLaunch=true
 publish(w,m);event(w,'ryuguUpdate')
}
function lift(w,m){
 const p=w.port,ship=reuseShip(w)
 if(!ship?.packed||ship.damage||p.work||!vacant(w,ship))return
 registerSlot(w,ship,'departure')
 const index=w.landers.indexOf(ship)
 w.landers.splice(index,1)
 for(const r of w.rovers)for(const task of [r.ramp,r.loading,r.goal,r.stalled])
  if(task?.index>index)task.index--
 p.own=null
 m.lift=!w.realism.failures||draw(w.seed,'ryugu-lift',m.id)>=flightRisk('small').launch
}
function arrive(w,m){
 m.phase='surface'
 const s=m.surface=createSurface({time:w.t,mass:m.mass,fuel:m.kit?.tank??attitude,gear:m.gear,mirror:m.mirror,
  seed:w.seed,realism:w.realism,machine:m.robot,dose:m.chip.dose,assumptions:w.winter.assumptions,
  kit:m.kit,pits:w.ryuguLog.pits,pitPoints:w.ryuguLog.pitPoints,visits:w.ryuguLog.visits})
 s.pvDose=m.chip.dose
 packet(w,m,true)
}
function depart(w,m){
 const s=m.surface
 if(s.phase!=='fixed'||!s.cargo){m.reject='state';m.back=null;return}
 const cargo=m.back.kg||s.cargo
 if(cargo>s.cargo+1e-9){m.reject='state';m.back=null;return}
 const fuel=podBudget(cargo,m.back.dv,m.kit)
 if(fuel>m.reserve){m.reject='lox';m.back=null;return}
 const fraction=Math.min(1,cargo/s.cargo)
 m.sample={}
 for(const k of ['water','carbon','nitrogen','sulfur','cargo']){
  m.sample[k]=s[k]*fraction
  s[k]-=m.sample[k]
 }
 m.spent=fuel
 m.burns=returnBurns(cargo,m.back,m.kit)
 m.podFuel=m.burns.capture+m.burns.descent
 // Only load the computed charge. The rest stays in the lander's tank.
 s.mass-=(m.kit?.podDry??podDry)+cargo+fuel
 m.leftBehind=m.reserve-fuel
 m.phase='back'
}
function operate(w,m){
 const s=m.surface,before=s.phase,seq=s.sequence
 advanceSurface(s,w.t,m.back?.start<=w.t)
 w.ryuguLog.pits=s.pits
 w.ryuguLog.pitPoints=s.pitPoints
 w.ryuguLog.visits=s.visits
 let notify=before!==s.phase||seq!==s.sequence
 if(m.uplink[0]?.due<=w.t){
  const {action,day,days,kg,site,orders}=m.uplink.shift()
  m.reject=''
  if(action==='return'){
   const leg=transfer(day*DAY,days,true)
   if(!leg||leg.start<w.t)m.reject='late'
   else if(s.phase!=='fixed'||!s.cargo||kg>s.cargo+1e-9)m.reject='state'
   else if(podBudget(kg||s.cargo,leg.dv,m.kit)>m.reserve)m.reject='lox'
   else m.back={...leg,kg,site}
  }else if(action==='plan')enqueue(s,orders)
  else if(!surfaceCommand(s,action))m.reject='state'
  notify=true
 }
 if(s.phase==='failed'||s.phase==='lost'){
  m.phase='lost';m.failure=s.failure;notify=true
 }else if(m.back?.start<=w.t){depart(w,m);notify=true}
 // The last powered report stays on screen through the outage. On
 // recovery a single report contains the accumulated on-board log.
 if(s.blackout&&m.phase==='surface'){
  m.silent=true
 }else if(notify||m.silent||w.t>=m.next){
  notify||=!!m.silent
  delete m.silent
  packet(w,m,notify)
 }
}
function land(w,m,event){
 // The unopened pod remains on its own landing site. Never add elemental
 // nitrogen directly to a breathable atmosphere or pure carbon to a bin.
 const site=m.back.site
 // Patched-conic endpoint. Resolve the two impulses in order at the
 // arrival epoch, without granting free orbit insertion or descent.
 for(const burn of ['capture','descent']){
  if(m.podFuel+1e-9<m.burns[burn])return groundLoss(w,m,'lox',event)
  m.podFuel=Math.max(0,m.podFuel-m.burns[burn])
 }
 m.landing={...site,slot:m.landing?.slot}
 if(!returnClear(w,site)||
  w.realism.failures&&draw(w.seed,'ryugu-descent',m.id)<finalRisk(w,m.landing,flightRisk('small').landing))
  return groundLoss(w,m,'descent',event)
 w.ryuguLog.landings.push({...site,...m.sample,t:w.t,id:m.id,propellant:0,podDry:m.kit?.podDry??podDry,podCount:m.kit?.podCount??1})
 m.phase='home';publish(w,m);event(w,'ryuguUpdate')
}
export function ryuguStep(w,span,event,tick){
 const m=w.ryugu,t=w.t
 // Keep the origin across frames and reloads, also when an unrelated
 // lunar command cuts a thermal interval short.
 const dt=(tick-span.start)/30
 const coast=m.phase==='preparing'&&span.start>=Math.round(m.start*30)
 if(m.phase==='out'||m.phase==='back'||coast){
  const leg=m.phase==='back'?m.back:m.out
  const day=Math.floor(span.start/(DAY*30))
  if(m.sunDay!==day||m.sunLeg!==leg.start){
   m.sunDay=day
   m.sunLeg=leg.start
   m.pvWatts=cruisePower(ryuguSky((day+.5)*DAY,leg).au)
  }
  const a=span.expedition??={energy:m.cruiseKwh||0,warm:m.warm,dose:m.chip.dose}
  m.cruiseKwh=a.energy+dt*Math.min(cruiseLoad,m.pvWatts)/3.6e6
  m.warm=a.warm+dt*Math.max(0,1-m.pvWatts/cruiseLoad)
  if(m.phase==='out'&&w.realism.radiation)m.chip.dose=a.dose+spaceDoseRate(solarStorm(w.seed,span.start/30))*dt/3600
 }else if(m.phase==='preparing'||m.phase==='missed'){
  const load=span.rates?.loads.find(a=>a.id==='expedition')
  const kw=m.route==='earth'?.025:(load?.kw||0)*(load?.fraction||0)
  const a=span.expedition??={energy:m.coolKwh,warm:m.warm}
  m.coolKwh=a.energy+dt*kw/3600;m.warm=a.warm+dt*(1-kw/.025)
 }
 if(tick!==span.end)return
 // A station without power cannot acknowledge plans or award contracts.
 // Keep just the newest received measurement in the relay buffer.
 while(m.downlink[0]?.due<=t){
  const a=m.downlink.shift()
  if(m.buffer?.notify)a.notify=true
  m.buffer=a
 }
 if(m.buffer&&stationOnline(span.rates)){
  receive(w,m.buffer,event)
  delete m.buffer
 }
 if(done(m))return
 if(m.phase==='preparing'&&m.route==='driver'&&m.broken)return groundLoss(w,m,'railLoss',event)
 if(m.phase==='out'||m.phase==='back'){
  if(m.warm>48*3600){
   m.phase='lost';m.failure='warm';packet(w,m,true)
   return
  }
 }
 if(m.phase==='preparing'||m.phase==='missed'){
  if(m.phase==='missed')return
  if(t>=m.upper.arrival&&m.upper.failed==null)
   m.upper.failed=w.realism.failures&&draw(w.seed,'ryugu-stage'+(m.rebooks||''),m.id)<flightRisk(m.upper.tier==='heavy'?'large':m.upper.tier).launch
  if(Math.abs(t-m.start)<.01){
   if(m.route==='earth')m.lift=!m.upper.failed
   if(m.route==='lander')lift(w,m)
   if(m.route==='driver'){
    const a=w.driver.shot
    if(a.launch==null)delete a.fireAt
    else{
     // Reserve the arrival record before coast bookkeeping. A split tick
     // between firing and release must serialize identically.
     m.shotSpeed=a.prediction.nominal.arrival
     m.intercept=null
    }
   }
   if(m.route==='driver'?m.shotSpeed==null:m.lift==null){
    m.phase='missed';publish(w,m);event(w,'ryuguUpdate')
    return
   }
  }
  if(t>=m.out.start)leaveMoon(w,m,event)
 }else if(m.phase==='out'){
  if(t>=m.out.end)arrive(w,m)
 }else if(m.phase==='surface')operate(w,m)
 else if(m.phase==='back'&&t>=m.back.end)land(w,m,event)
}
export const returnedCarbon=w=>(w.ryuguLog?.landings||[]).reduce((n,l)=>n+l.carbon,0)
