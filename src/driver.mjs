import {driverPrediction,driverShot,driverFlight,driverMiss,driverAim,driverCatch,driverExpansion,driverEnergy,driverMotion} from './driver-physics.mjs'
import {legFor} from './driver-load.mjs'
export {driverLoads,charger} from './driver-load.mjs'
import {buildSegment,workStep} from './driver-work.mjs'
import {driverStructure} from './driver-structure.mjs'
import {transfer} from './line-grid.mjs'
import {dock} from './realism.mjs'
import {ground} from './terrain.mjs'
import {SUPPLY} from './physics.mjs'
import {draw,record,flightRisk} from './incidents.mjs'
import {launchCost} from './economy.mjs'
import {orbitalStock,withdrawOrbital,orbitalSale,marketQuote} from './orbit-market.mjs'
import {puncture} from './habitat.mjs'

const year=365*86400,rad=Math.PI/180
export const yearlyKg=w=>(w.driver?.shipments||[]).reduce((sum,a)=>sum+(w.t-a.t<year?a.kg:0),0)
const liquid=k=>['oxygen','water','propellant'].includes(k)
export const payloadLimits={feed:300,metal:300,oxygen:300,water:300,propellant:300,motor:30,lBuilder:30,lRover:30}
function netAt(d,a,key,t){
 return [d.net,...d.depots||[]].find(n=>n&&n.arrival<=t&&driverCatch(n,a,payloadLimits[key]).caught)
}
const machine=k=>k==='lBuilder'||k==='lRover'
const stock=(w,k)=>k==='feed'?w.feed-w.packedFeed:machine(k)?w.driver?.robot?.id===k?w.driver.robot.mass:0:
 k==='motor'?6.5*w.metal.stock.motor:orbitalStock(w,k)
function withdraw(w,s){
 const k=s.key,m=w.metal
 if(machine(k)){s.robot=w.driver.robot;delete w.driver.robot;m.stock[k]--}
 else if(k==='motor'){m.stock.motor--;s.core=m.steelLots?.motor?.shift()??null}
 else if(k==='feed')w.feed-=s.net
 else withdrawOrbital(w,k,s.net)
 if(liquid(k))w.equipment.flightCan--
 w.fixedRev=-1
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const flightDefaults={target:'test',key:'feed',kg:10,g:30,seconds:3600,range:10010}
export function shotPlan(w,options={}){
 const d=w.driver
 if(!d?.length||!options||typeof options!=='object')return {err:'missing'}
 const {key,target,kg,g,seconds,range}={...flightDefaults,...options}
 if(!Object.hasOwn(payloadLimits,key)||![kg,g,seconds,range].every(Number.isFinite)||kg<=0||range<100||range>20000||
  target==='test'&&key!=='feed'||target==='surface'&&range<=d.length)return {err:'range'}
 const {storage,switching,banks,pitch}=d
 const net=machine(key)?stock(w,key):key==='motor'?6.5:kg
 const speed=target==='surface'?driverAim(w,d,range,g):undefined
 const q=driverShot({target,kg:net+Number(liquid(key)),storage,switching,banks,g,seconds,pitch,built:d.length,speed})
 if(q.err==='range')return {err:machine(key)&&!net?'stock':'range'}
 const prediction=driverPrediction(w,d,q),a=prediction.nominal
 const sale=target==='orbit'?marketQuote(w,'orbit',key,net):null
 const thermal=driverExpansion(d.length,250,d.gap)
 const err=q.err||(!w.free?'lock':d.shot||d.job?'busy':stock(w,key)+1e-9<net||liquid(key)&&!w.equipment.flightCan?'stock':
  g>payloadLimits[key]?'load':'')
 const structure=driverStructure(w,d,d.sections,q)
 return {...q,key,net,range,prediction,thermal,structure,sale,err,hazards:dangerArea(w,d,q,prediction),
  catchable:target==='surface'&&!!netAt(d,a,key,w.t)}
}
export function assets(w){
 return [...w.habitats.map(a=>[a,'habitat']),...(w.aprons||[]).map(a=>[a,'pad']),
  ...w.landers.map(a=>[a,'lander']),...(w.port.paved||w.port.guest?[[w.port,'pad']]:[]),
  ...[w.order,w.port.extra].filter(Boolean).map(a=>[a,'lander'])]
}
export const dangerRadius=(p,nominal=false)=>40+(nominal?p.miss:p.failureMiss??p.miss)
export const dangerWidth=(p,along)=>4+along*p.dAz*rad
export function dangerArea(w,d,s,p){
 const a=d.az*rad,warnings=[]
 for(const [v,kind] of assets(w)){
  const dx=v.x-d.x,dy=v.y-d.y,along=dx*Math.sin(a)+dy*Math.cos(a)
  const cross=Math.abs(dx*Math.cos(a)-dy*Math.sin(a))
  if(s.target!=='test'&&(along>0&&cross<dangerWidth(p,along)||p.failure.impact&&distance(p.failure,v)<dangerRadius(p)||p.nominal.impact&&distance(p.nominal,v)<dangerRadius(p,true)))
   warnings.push({kind,x:v.x,y:v.y})
 }
 return warnings
}
function strike(w,a,s){
 for(const [v,kind] of assets(w)){
  if(v.left>7||distance(v,a)>3||a.z>ground(v.x,v.y,w)+4)continue
  if(kind==='habitat')puncture(w,v,'driver')
  else{v.damage=true;record(w,'portDamage',kind,'driver',s.kg)}
  return true
 }
 return false
}
export function receiverCost(w,target){
 return target==='surface'?launchCost(SUPPLY.small,w.economy)+18*w.economy.multipliers.price:
  (target==='orbit'?90:160)*w.economy.multipliers.price
}
export function driverCommand(w,action,p,send){
 if(action==='build')return buildSegment(w,p,send)
 const d=w.driver
 if(!d?.length)return 'missing'
 if(action==='reserve'){
  if(d.robot)return 'busy'
  d.reserve=!d.reserve
 }else if(action==='stop')delete d.repeat
 else{
  const q=shotPlan(w,p)
  if(action==='predict'){
   d.forecast={t:w.t,options:{...flightDefaults,...p},q}
  }else if(action==='receiver'){
   if(!q.prediction||q.target==='test')return 'range'
   const t=q.target,fee=receiverCost(w,t),a=q.prediction.nominal
   if(w.credits<fee)return 'fund'
   if(t==='surface'&&(!a.impact||a.err||Math.abs(a.range-q.range)>1))return 'site'
   if(t==='surface'?d.delivery:d.customers[t])return 'busy'
   w.credits-=fee;d.fees+=fee
   if(t==='surface'){
    d.delivery={x:a.x,y:a.y,z:a.z,range:a.range,arrival:w.t+SUPPLY.small.flight,kg:250}
   }else d.customers[t]={ready:w.t+SUPPLY.small.flight}
  }else if(action==='fire'||action==='repeat'){
   if(q.err)return q.err
   withdraw(w,q)
   d.blocked='';d.shot={...q,phase:'load',elapsed:0,loaded:w.t}
   if(action==='repeat')d.repeat={options:{...p},due:w.t+q.seconds}
   else delete d.repeat
  }else return 'invalid'
 }
 w.span=null
 return ''
}
export function driverInterval(w,s,until){
 const d=w.driver,a=d.shot
 const state=s.driver={hot:d.hot,energy:d.energy,loss:d.loss}
 const leg=legFor(d)
 if(leg){
  const l=s.rates?.loads.find(q=>q.id==='driver'),kw=l?l.kw*l.fraction:0
  const run=distance(d,dock)+(d.job?d.length+100:d.length)
  const parallel=a?.phase==='charge'?(d.feeds||1):1
  const net=transfer(kw/parallel,run,5000).net*parallel
  const elapsed=(d.job||a).elapsed,rate=net/leg.kw
  Object.assign(state,{elapsed,leg,kw,net,rate})
  if(rate>0)until((leg.seconds-elapsed)/rate)
 }else if(a?.phase==='hold'){
  if(a.fireAt!=null)until(a.fireAt-w.t)
 }else if(a){
  for(const t of [a.release,a.stop,a.cycle])if(a.launch+t>w.t)until(a.launch+t-w.t)
 }
 for(const f of d.flying||[])until(f.due-w.t)
 if(d.delivery)until(d.delivery.arrival-w.t)
 if(!w.tip&&!a&&d.repeat)until(d.repeat.due-w.t)
}
function launch(w,d,s){
 const rand=k=>draw(w.seed,'driver/'+k,d.shots)*2-1
 const p=s.prediction
 const gap=driverExpansion(d.length,Math.max(0,250*w.sun.vis),d.gap)
 const fault=gap.buckled||d.hot>d.length*.1||w.realism.failures&&rand('trip')< (d.switching==='local'?-.96:-.99)
 const dv=fault?-s.speed*.5:p.dv*rand('speed')
 s.dAz=p.dAz*rand('az');s.dPitch=p.dPitch*rand('pitch')
 s.actual=s.speed+dv;s.failure=fault;s.launch=w.t;s.phase='pulse'
 s.flight=driverFlight(w,d,s,dv,s.dAz,s.dPitch)
 const heat=s.heat+(s.target==='test'?0:driverEnergy(s.kg,s.speed)-driverEnergy(s.kg,s.actual))
 s.actualHeat=heat;d.heat+=heat;d.hot+=heat
 d.shots++
}
function release(w,d,s,event){
 if(s.target==='test')return
 const a=s.flight
 if(s.actual>=1680&&!s.failure)d.orbital=true
 // Check the actual height over each potential obstacle beyond release.
 for(const [v] of assets(w).sort(([a],[b])=>distance(a,d)-distance(b,d))){
  if(v.left>7)continue
  const r=distance(v,d)
  if(r<=s.length*Math.cos(d.pitch*rad)||r>=a.range)continue
  const t=(r-s.length*Math.cos(d.pitch*rad))/(s.actual*Math.cos(d.pitch*rad))
  const p=driverMotion(w,d,{...s,speed:s.actual},s.release+t).payload
  if(distance(v,p)<3&&p.z<=ground(v.x,v.y,w)+4){
   Object.assign(a,{...p,time:t,impact:true,capture:false,escape:false,err:'collision'})
   break
  }
 }
 if(a.escape&&a.capture){
  d.shipments=d.shipments.filter(x=>w.t-x.t<year)
  d.shipments.push({t:w.t,kg:s.net})
  d.best=Math.max(d.best||0,yearlyKg(w))
 }
 const due=s.launch+s.release+Math.max(0,a.time)
 if(s.expedition&&a.escape&&a.capture){
  w.ryugu.intercept={due,arrival:a.arrival,miss:driverMiss(a,s.prediction.nominal)}
  return
 }
 ;(d.flying??=[]).push({id:d.shots,key:s.key,target:s.target,net:s.net,kg:s.kg,due,
  launch:s.launch,length:s.length,speed:s.actual,release:s.release,dPitch:s.dPitch,dAz:s.dAz,
  expected:s.prediction.nominal,flight:a})
 if(s.failure)record(w,'failure','driver','pulse',s.actual)
}
function receive(w,d,f,event){
 const {flight:a,target,key,net}=f
 const surface=target==='surface'
 const guided=d.customers[target]?.ready<=f.due
 const receiver=surface&&netAt(d,a,key,f.due)
 const caught=surface?!!receiver:
  guided&&a.capture&&Math.abs(a.arrival-f.expected.arrival)<10&&driverMiss(a,f.expected)<200000
 let revenue=0
 if(caught){
  d.received+=net
  if(surface){
   receiver.cargo[key]=(receiver.cargo[key]||0)+net
   if(a.range>=10000)d.delivered=true
  }else if(target==='orbit')revenue=orbitalSale(w,'orbit',key,net).net||0
  event(w,'driverCaught')
 }else{
  if(a.returnFlight&&!a.impact){
   // A missed capture leaves the payload on its original conic.
   f.flight=a.returnFlight;f.due=f.launch+f.release+f.flight.time
   record(w,'failure','driver','miss',net)
   return
  }
  if(a.impact)strike(w,a,f)
  d.lost+=net
  record(w,'failure','driver',a.impact?'impact':'miss',net)
 }
 d.result={...f,caught:!!caught,revenue,t:w.t}
}
export function driverStep(w,s,dt,end,event){
 const d=w.driver,b=s.driver,a=d.shot
 d.hot=Math.max(0,b.hot-.01*d.length*dt/3600)
 if(b.leg){
  d.energy=b.energy+b.kw*dt/3600;d.loss=b.loss+(b.kw-b.net)*dt/3600
  if(d.job)workStep(w,d,b,dt,end,event)
  else{
   a.elapsed=Math.min(b.leg.seconds,b.elapsed+dt*b.rate)
   if(end&&a.elapsed>=b.leg.seconds-1e-9){
    a.elapsed=0
    if(a.phase==='load')a.phase='charge'
    else if(a.expedition)a.phase='hold'
    else launch(w,d,a)
   }
  }
 }else if(end&&a?.phase==='hold'){
  if(w.t>=a.fireAt)launch(w,d,a)
 }else if(end&&a){
  const t=w.t-a.launch
  if(t>=a.release&&a.phase==='pulse'){release(w,d,a,event);a.phase='brake'}
  if(t>=a.stop)a.phase='return'
  if(t>=a.cycle){
   if(a.target==='test'){
    w.feed+=a.net
    if(!a.failure&&a.total<=100)d.tested=true
   }
   d.last=a;d.shot=null;event(w,'bucketHome')
  }
 }
 if(!end)return
 if(d.delivery?.arrival<=w.t){
  const {launch,landing}=flightRisk('small'),n=(d.receivers||0)+1
  d.receivers=n
  if(w.realism.failures&&draw(w.seed,'net',n)<launch+(1-launch)*landing)record(w,'landingLost','driver','net',250)
  else{
   if(d.net)(d.depots??=[]).push(d.net)
   d.net={...d.delivery,cargo:{}};event(w,'netReady')
  }
  delete d.delivery
 }
 if(d.flying?.length){
  for(const f of d.flying)if(f.due<=w.t)receive(w,d,f,event)
  d.flying=d.flying.filter(f=>f.due>w.t)
 }
 if(!w.tip&&!d.shot&&d.repeat&&w.t>=d.repeat.due){
  const err=driverCommand(w,'repeat',d.repeat.options)
  if(err){delete d.repeat;d.blocked=err;event(w,'blocked')}
 }
}
