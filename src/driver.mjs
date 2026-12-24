import {driverPrediction,driverShot,driverFlight,driverMiss,driverAim,driverCatch,driverExpansion,driverEnergy,driverMotion} from './driver-physics.mjs'
import {legFor,charger,loadingSeconds,liftCount,parallelFeeds,cask,netFor} from './driver-load.mjs'
import {crewFree} from './line-build.mjs'
import {kilnBusy,PLANT} from './power.mjs'
import {available,efficiency,serviceTravel} from './reliability.mjs'
export {driverLoads,charger} from './driver-load.mjs'
import {buildSegment,workStep,breakSection,legacyRisk} from './driver-work.mjs'
import {driverStructure} from './driver-structure.mjs'
import {transfer} from './line-grid.mjs'
import {dock} from './realism.mjs'
import {ground} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {driverAxis} from './driver-profile.mjs'
import {SUPPLY,E_SINTER} from './physics.mjs'
import {draw,record,flightRisk} from './incidents.mjs'
import {launchCost} from './economy.mjs'
import {orbitalStock,withdrawOrbital,orbitalSale,marketQuote} from './orbit-market.mjs'
import {puncture} from './habitat.mjs'
import {receivers,room,cleared,fetchSeconds,STORE,landReceiver,lostReceiver,catchParcel,receiverInterval,receiverStep} from './driver-receiver.mjs'

const year=365*86400,rad=Math.PI/180
export const yearlyKg=w=>(w.driver?.shipments||[]).reduce((sum,a)=>sum+(w.t-a.t<year?a.kg:0),0)
// Old heads included exactly one 10 kg bucket. Keep the thermal interval,
// terrain and paid work untouched, including a train already in transit.
export function migrateDriver(w){
 const d=w.driver
 if(!d)return
 d.bucket??=10
 for(const a of d.sections){
  a.banks??=d.banks;a.supports??=1
 }
 if(d.length&&!w.terrain?.estimated)d.legacyRisk=legacyRisk(w,d)
}
// Loose cargo used to fly without the mass of its shell. A saved series
// keeps the packed mass its receivers and cart were chosen for.
export function migrateShells(w){
 const d=w.driver,o=d?.repeat?.options
 if(!d||d.casks)return
 d.casks=[]
 if(o&&['feed','metal'].includes(o.key??'feed')&&o.kg>0)o.kg=netFor(o.kg)
}
const liquid=k=>['oxygen','water','propellant'].includes(k)
// A shell that came back from a captive test fits only the same load again.
const kept=(d,kg)=>(d.casks||[]).findIndex(m=>Math.abs(m-kg)<1e-6)
export const payloadLimits={feed:300,metal:300,oxygen:300,water:300,propellant:300,motor:30,lBuilder:30,lRover:30}
function netAt(d,a,rating,t){
 return [d.net,...d.depots||[]].find(n=>n&&n.arrival<=t&&driverCatch(n,a,rating).caught)
}
const ratedKg=n=>n?300*(n.units??1):0
function shipKg(c,t){
 return (c?.ready<=t?ratedKg(c):0)+(c?.incoming?.ready<=t?ratedKg(c.incoming):0)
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
 if(s.braces)w.equipment.launchBrace-=s.braces
 if(s.cask){
  const d=w.driver,i=kept(d,s.cask)
  if(i>=0){d.casks.splice(i,1);s.fired=true}
  else w.feed-=s.cask
 }
 w.fixedRev=-1
}
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const flightDefaults={target:'test',key:'feed',kg:10,g:30,seconds:3600,range:10010,receiverUnits:1,braces:0}
export function driverRate(w,d,q,kw=w.gen){
 kw=Math.max(0,kw||0)
 const n=parallelFeeds(d)||1,run=distance(d,dock)+d.length
 const netKW=n*transfer(Math.min(kw,charger(d))/n,run,5000).net
 const loadKW=transfer(Math.min(kw,.5),run,5000).net
 const charge=netKW?3600*q.energy/netKW:Infinity
 const load=loadKW ? .5*loadingSeconds(d,q.kg)/loadKW : Infinity
 // A captive test keeps its shell, so only shells that fly are fired anew.
 const firing=q.cask&&q.target!=='test'?q.cask*E_SINTER/(1000*PLANT.print):0
 // The next parcel needs an empty net, so the robot there sets a limit too.
 const fetch=q.target==='surface'?fetchSeconds(STORE):0
 const cycle=Math.max(fetch,firing+load+charge+q.cycle),kg=q.net??q.kg
 return {kw,netKW,charge,load,firing,fetch,cycle,perDay:kg*86400/cycle,energyDay:kg*24*kw/(q.energy+firing*PLANT.print/3600)}
}
export function shotPlan(w,options={}){
 const d=w.driver
 if(!d?.length||!options||typeof options!=='object')return {err:'missing'}
 const {key,target,kg,g,seconds,range,braces,receiverUnits}={...flightDefaults,...options}
 if(!Object.hasOwn(payloadLimits,key)||![kg,g,seconds,range].every(Number.isFinite)||kg<=0||range<100||
  !Number.isSafeInteger(braces)||braces<0||!Number.isSafeInteger(receiverUnits)||receiverUnits<1||
  target==='test'&&key!=='feed'||target==='surface'&&range<=d.length)return {err:'range'}
 const {storage,switching,banks,pitch}=d
 const net=machine(key)?stock(w,key):key==='motor'?6.5:kg
 if(machine(key)&&!net)return {err:'stock'}
 if(target==='surface'&&!surveyed(d.x+range*Math.sin(d.az*rad),d.y+range*Math.cos(d.az*rad)))return {err:'survey'}
 const speed=target==='surface'?driverAim(w,d,range,g):options.speed
 const shell=liquid(key)?0:cask(net)
 const q=driverShot({target,kg:net+Number(liquid(key))+shell+12*braces,storage,switching,banks,g,seconds,pitch,built:d.length,speed,line:d})
 if(q.err==='model')return q
 if(q.err==='range')return {err:machine(key)&&!net?'stock':target==='surface'&&g>0&&!Number.isFinite(speed)?'model':'range'}
 const prediction=driverPrediction(w,d,q),a=prediction.nominal
 const sale=target==='orbit'?marketQuote(w,'orbit',key,net):null
 const thermal=driverExpansion(d.length,250,d.gap)
 const structure=driverStructure(w,d,d.sections,q)
 const rating=payloadLimits[key]+90*braces
 const clay=shell&&kept(d,shell)<0?shell:0
 const err=q.err||(!w.free?'lock':d.shot||d.job?'busy':stock(w,key)+1e-9<net+(key==='feed'?clay:0)||
  clay&&stock(w,'feed')+1e-9<clay||liquid(key)&&!w.equipment.flightCan||braces>w.equipment.launchBrace?'stock':
  clay&&!w.equipment.furnace?'furnace':q.payloadG>rating?'load':!w.equipment.builder||w.lost.length>=w.equipment.builder?'builder':'')
 const site=target==='surface'&&netAt(d,a,rating,w.t)
 const receiverKg=target==='test'?q.kg:target==='surface'?room(site):shipKg(d.customers[target],w.t)
 const overload=q.kg>receiverKg
 const sent=site?(d.flying||[]).reduce((n,f)=>n+(f.target==='surface'?f.kg:0),0):0
 const clearing=!!site&&cleared(site)>=q.kg&&sent+q.kg>receiverKg
 return {...q,key,net,cask:shell,range,braces,rating,receiverKg,overload,clearing,receiverUnits,lifts:liftCount(q.kg),
  prediction,thermal,structure,sale,err,hazards:dangerArea(w,d,q,prediction),catchable:target==='surface'&&!overload}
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
export function receiverCost(w,target,units=1){
 return units*(target==='surface'?launchCost(SUPPLY.small,w.economy)+18*w.economy.multipliers.price:
  (target==='orbit'?90:160)*w.economy.multipliers.price)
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
   const t=q.target,units=q.receiverUnits,fee=receiverCost(w,t,units),a=q.prediction.nominal,c=d.customers[t]
   if(w.credits<fee)return 'fund'
   if(t==='surface'&&(!a.impact||a.err||Math.abs(a.range-q.range)>1))return 'site'
   if(t==='surface'?d.delivery:c&&(c.incoming||c).ready>w.t)return 'busy'
   w.credits-=fee;d.fees+=fee
   if(t==='surface'){
    d.delivery={x:a.x,y:a.y,z:a.z,range:a.range,arrival:w.t+SUPPLY.small.flight,kg:250*units,units}
   }else{
    const order={ready:w.t+SUPPLY.small.flight,units}
    if(!c)d.customers[t]=order
    else{c.units=shipKg(c,w.t)/300;c.incoming=order}
   }
  }else if(action==='fire'||action==='repeat'){
   if(q.err)return q.err
   withdraw(w,q)
   d.blocked='';d.shot={...q,phase:q.cask&&!q.fired?'cask':'load',elapsed:0,loaded:w.t}
   crew(w,d.shot)
   if(action==='repeat')d.repeat={options:{...p},due:w.t+q.seconds}
   else delete d.repeat
  }else return 'invalid'
 }
 w.span=null
 return ''
}
// One of the two builders at the deck lifts each pack from the stores and
// sets it on the conveyor. It takes no other job until the last pack is on.
const fits=(w,i)=>i<w.equipment.builder&&!w.lost.includes(i)&&available(w,'builder'+i)
function crew(w,a){
 if(a?.phase!=='load'||a.who!=null&&fits(w,a.who))return
 delete a.who
 const i=[0,1].find(i=>crewFree(w,i)&&w.lineWork?.who!==i)
 if(i!=null)a.who=i
}
export function driverInterval(w,s,until){
 const d=w.driver,a=d.shot
 const state=s.driver={hot:d.hot,energy:d.energy,loss:d.loss}
 const leg=legFor(d)
 if(leg){
  const l=s.rates?.loads.find(q=>q.id==='driver'),kw=l?l.kw*l.fraction:0
  const run=distance(d,dock)+(d.job?(d.job.at??d.length)+(d.job.work==='bucket'?0:100):d.length)
  const parallel=a?.phase==='charge'?parallelFeeds(d)||1:1
  const net=transfer(kw/parallel,run,5000).net*parallel
  const elapsed=(d.job||a).elapsed
  let rate=net/leg.kw
  if(!d.job&&a.phase==='cask')rate=kilnBusy(w)?0:(s.rates?.print||0)/PLANT.print
  else if(!d.job&&a.phase==='load'){
   // The conveyor waits for the arm, and the arm for the conveyor.
   const id='builder'+a.who,b=a.who==null?null:s.rates?.loads.find(q=>q.id===id)
   rate=Math.min(rate,b?b.fraction*efficiency(w,id):0)
   if(a.who==null)until(60)
  }
  Object.assign(state,{elapsed,leg,kw,net,rate})
  if(rate>0)until((leg.seconds-elapsed)/rate)
 }else if(a?.phase==='hold'){
  if(a.fireAt!=null)until(a.fireAt-w.t)
 }else if(a){
  for(const t of [a.breakTime,a.release,a.stop,a.cycle])if(a.launch+t>w.t)until(a.launch+t-w.t)
 }
 for(const f of d.flying||[])until(f.due-w.t)
 if(d.delivery)until(d.delivery.arrival-w.t)
 if(receivers(d).some(n=>n.robot))state.receivers=receiverInterval(w,until)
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
 for(const stage of s.stages||[])stage.charged=0
 // Erection temperatures persist. Re-evaluate at the actual pulse,
 // including a charged spacecraft that waited for its departure date.
 s.structure=driverStructure(w,d,d.sections,s)
 const f=s.structure?.first
 if(f){
  s.breakTime=f.phase==='dead'?0:f.phase==='pulse'?s.release*Math.sqrt(f.at/s.length):
   s.stop-(s.stop-s.release)*Math.sqrt(Math.min(1,(s.total-f.at)/s.brake))
 }
 s.flight=driverFlight(w,d,s,dv,s.dAz,s.dPitch)
 const heat=f?s.energy:s.heat+(s.target==='test'?0:driverEnergy(s.kg,s.speed)-driverEnergy(s.kg,s.actual))
 s.actualHeat=heat;d.heat+=heat;d.hot+=heat
 d.shots++
 if(f&&!s.breakTime)breakSection(w,d,f,s)
}
function release(w,d,s,event){
 if(s.target==='test')return
 const a=s.flight
 const exit=driverAxis(d,s.length)
 if(s.actual>=1680&&!s.failure)d.orbital=true
 // Check the actual height over each potential obstacle beyond release.
 for(const [v] of assets(w).sort(([a],[b])=>distance(a,d)-distance(b,d))){
  if(v.left>7)continue
  const r=distance(v,d)
  if(r<=exit.d||r>=a.range)continue
  const t=(r-exit.d)/(s.actual*Math.cos(exit.beta*rad))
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
 ;(d.flying??=[]).push({id:d.shots,key:s.key,target:s.target,net:s.net,kg:s.kg,rating:s.rating,due,
  launch:s.launch,length:s.length,speed:s.actual,release:s.release,dPitch:s.dPitch,dAz:s.dAz,
  expected:s.prediction.nominal,flight:a})
 if(s.failure)record(w,'failure','driver','pulse',s.actual)
}
function receive(w,d,f,event){
 const {flight:a,target,key,net}=f
 const surface=target==='surface'
 const receiver=surface&&netAt(d,a,f.rating??payloadLimits[key],f.due)
 const limit=surface?room(receiver):shipKg(d.customers[target],f.due)
 const caught=limit>=f.kg&&(surface||a.capture&&Math.abs(a.arrival-f.expected.arrival)<10&&driverMiss(a,f.expected)<200000)
 if(limit&&limit<f.kg&&!f.overload){
  f.overload=true
  record(w,'failure','driver','receiver',f.kg).limit=limit
 }
 let revenue=0
 if(caught){
  d.received+=net
  if(surface){
   catchParcel(receiver,f,d.az)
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
   if(a.phase==='charge')for(const stage of a.stages||[])stage.charged=stage.energy*(a.elapsed/b.leg.seconds)
   if(a.phase==='load'){
    const trip=80+distance(d,dock)/.25
    const count=Math.max(0,1+Math.floor((a.elapsed-trip)/(2*trip-80)))
    a.onBucket=Math.min(a.kg,100*count)
   }
   if(end&&a.elapsed>=b.leg.seconds-1e-9){
    a.elapsed=0
    if(a.phase==='cask'){a.phase='load';a.loaded=w.t}
    else if(a.phase==='load'){
     // Each pack is picked from the stores and carried to the hatch.
     if(a.who!=null)serviceTravel(w,'builder'+a.who,2*liftCount(a.kg))
     delete a.who
     a.onBucket=a.kg;a.phase='charge'
    }
    else if(a.expedition)a.phase='hold'
    else launch(w,d,a)
   }
  }
 }else if(end&&a?.phase==='hold'){
  if(w.t>=a.fireAt)launch(w,d,a)
 }else if(end&&a){
  const t=w.t-a.launch
  if(t>=a.breakTime)breakSection(w,d,a.structure.first,a)
  else if(t>=a.release&&a.phase==='pulse'){
   if(a.breakTime==null)release(w,d,a,event)
   a.phase='brake'
  }
  if(t>=a.stop)a.phase='return'
  if(d.shot&&t>=a.cycle){
   if(a.target==='test'){
    w.feed+=a.net
    if(a.cask)(d.casks??=[]).push(a.cask)
    if(a.braces)w.equipment.launchBrace+=a.braces
    if(!a.failure&&a.total<=100)d.tested=true
   }
   d.last=a;d.shot=null;event(w,a.target==='test'?'testHome':'bucketHome')
  }
 }
 if(b.receivers)receiverStep(w,b.receivers,dt,end,event)
 if(!end)return
 crew(w,d.shot)
 if(d.delivery?.arrival<=w.t){
  const {launch,landing}=flightRisk('small'),n=(d.receivers||0)+1
  d.receivers=n
  if(w.realism.failures&&draw(w.seed,'net',n)<launch+(1-launch)*landing)lostReceiver(w,d.delivery.kg)
  else landReceiver(w,d,d.delivery,event)
  delete d.delivery
 }
 if(d.flying?.length){
  for(const f of d.flying)if(f.due<=w.t)receive(w,d,f,event)
  d.flying=d.flying.filter(f=>f.due>w.t)
 }
 if(!w.tip&&!d.shot&&d.repeat&&w.t>=d.repeat.due){
  // A series does not throw cargo at a net which its robot is still emptying.
  const wait=shotPlan(w,d.repeat.options).clearing
  const err=wait?'':driverCommand(w,'repeat',d.repeat.options)
  if(wait){d.repeat.wait=true;d.repeat.due=w.t+60}
  if(err){delete d.repeat;d.blocked=err;event(w,'blocked')}
 }
}
