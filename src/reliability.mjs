// Measured duty, not play time, consumes mechanisms. The fleet, plant and
// exposed surfaces use their existing circuit/asset ids. See MODEL.md.
import {MOON,SUN_RADIUS,SOIL,equilibrium,insolation,groundTemperature,clamp} from './physics.mjs'
import {lockedOpen} from './switchboard.mjs'
import {sieveWork,BUCKET,armTime} from './realism.mjs'
import {draw,record} from './incidents.mjs'
import {solarStorm} from './radio.mjs'
import {paved} from './terrain.mjs'
import {shelter} from './building-space.mjs'
import {everyCell} from './yards.mjs'

const ratings={
 rover:{wheels:[70000,'m'],bearings:[52000,'m'],drive:[80000,'m'],joints:[10000,'cycles'],blade:[18000,'kg'],seals:[650,'τ']},
 builder:{wheels:[3000,'m'],rail:[5500,'m'],joints:[2400,'cycles'],grip:[1200,'cycles'],seals:[20,'τ']},
 sieve:{mesh:[35000,'kg'],bearings:[50000,'kg'],seals:[60,'τ']},
 furnace:{lining:[500,'cycles'],seals:[60,'τ']},
 solar:{tracker:[16000,'h'],seals:[8,'τ']}
}
const exposedPanel=k=>k==='solar'||k==='film'||k==='pv'||k==='reflector'
export const abrasive=tau=>1+.5*tau/(1+tau)
export const cycles=deltaK=>Math.abs(deltaK)/200
export const caseTemperature=(previous,ambient,seconds)=>ambient+(previous-ambient)*Math.exp(-seconds/600)
export const pvAmbient=(heat,area=6)=>equilibrium(heat*1000/(2*area)+SOIL.deep)
export const boardWear=(hours,limit,gy,n)=>hours/limit+gy/100+n/1000
export const hitProbability=(area,seconds,flux=1.5)=>-Math.expm1(-flux*area*seconds/MOON.year)
export const hitDamage=(damage,loss)=>1-(1-damage)*(1-loss)
export const chargedTau=(gap,seconds,scale=1)=>scale*.0006*seconds/86400*clamp(1-Math.abs(gap)/(2*SUN_RADIUS))
export const upsetProbability=gy=>-Math.expm1(-8*gy)
export const limitFor=(nominal,sample)=>nominal*(.7+.6*sample)

function component(w,id,key,nominal,unit,serial=0){
 const limit=key==='surface'||unit==='Gy'?nominal:limitFor(nominal,draw(w.seed,id+':'+key,serial))
 return {wear:0,used:0,unit,limit,nominal,serial}
}
const vehicle=(w,id)=>w.rovers?.[Number(id.slice(5))]
const array=(w,id)=>id.startsWith('cell')?everyCell(w).find(c=>c.id===Number(id.slice(4))):
 id.startsWith('towerp')?w.park?.units.find(t=>t.id===id.slice(5)):
 id.startsWith('tower')?w.winter.towers.find(t=>'tower'+t.id===id):
 ((w.arrays??={})[Number(id.slice(5))]??={})
const surfaceDamage=(w,id)=>id==='radiator'?w.radiatorDamage:
 id.startsWith('rover')?vehicle(w,id).erosion:array(w,id)?.damage
function setSurface(w,id,loss){
 if(id==='radiator')w.radiatorDamage=loss
 else if(id.startsWith('rover'))vehicle(w,id).erosion=loss
 else array(w,id).damage=loss
}
const active=h=>!!h&&!h.stripped
export function available(w,id){
 if(id.startsWith('rover')&&vehicle(w,id)?.coldBoard)return false
 const h=w.health?.[id],job=w.maintenance?.active
 if(w.crew?.eva?.task?.target===id)return false
 if(job?.target===id&&job.phase==='work')return false
 const machine=id.startsWith('builder')?w.metal?.builders?.[Number(id.slice(7))]:
  id.startsWith('rover')?w.rovers?.[Number(id.slice(5))]?.machine:null
 if(machine&&(machine.wear>=1||lockedOpen(machine)))return false
 return !h||!h.stripped&&!h.failed&&!(h.until>w.t)
}
// Under half life the position loop takes up the slack. Beyond that
// point additional approach and settling time reduces useful duty.
const slack=(w,id)=>clamp(2*(w.health?.[id]?.worst||0)-1)
export const efficiency=(w,id)=>available(w,id)?(1-.3*slack(w,id))*(id.startsWith('rover')?1-(vehicle(w,id)?.erosion||0):1):0
export const friction=(w,id)=>1+.5*slack(w,id)
export const playMm=(w,id)=>w.health?.[id]?.parts?.board?0:2*slack(w,id)
export function lifeLeft(w,id,key){
 const h=w.health?.[id],p=h?.parts[key]
 if(!p)return 0
 return (1-p.wear)*p.limit/(key==='board'||key==='surface'||key==='seals'||key==='lining'?1:abrasive(h.dust))
}
function install(w,id,kind,area=0){
 const {wear,life,radiation,meteor,charged}=w.realism
 if(w.health[id]?.kind===kind)return
 const parts={}
 const rating=kind==='pv'||kind==='reflector'?ratings.solar:ratings[kind]
 if(wear&&rating)for(const [key,[limit,unit]] of Object.entries(rating))
  parts[key]=component(w,id,key,limit,unit)
 if((life||radiation)&&(kind==='core'||kind==='rack'))
  parts.board=component(w,id,'board',life?20000:100,life?'h':'Gy')
 if(area&&(wear||meteor))parts.surface=component(w,id,'surface',1,'fraction')
 if(!Object.keys(parts).length&&!charged&&!(kind==='pv'&&(life||radiation)))return
 const h=w.health[id]={kind,parts,area,since:w.t,failed:'',until:0,dose:0,hours:0,dust:0,cycles:0,worst:0}
 if(kind==='rover'){
  const r=vehicle(w,id)
  h.x=r.x;h.y=r.y;h.cut=r.cutKg||0
 }
 if(parts.surface)parts.surface.used=parts.surface.wear=surfaceDamage(w,id)||0
}
function sync(w){
 const e=w.equipment
 for(let i=0;i<w.rovers.length;i++)install(w,'rover'+i,'rover',w.realism.meteor?1:0)
 for(let i=0;i<e.builder;i++)install(w,'builder'+i,'builder')
 for(const id of ['sieve','furnace','rack'])if(e[id])install(w,id,id)
 install(w,'core','core')
 install(w,'radiator','radiator',22)
 for(let i=0;i<=e.solar;i++)if(i||!e.reactor||w.realism.remote)install(w,'solar'+i,'solar',i?6:2.45)
 for(const id in w.health)if(id.startsWith('cell')&&!everyCell(w).some(c=>'cell'+c.id===id&&c.k===w.health[id].kind))delete w.health[id]
 for(const c of everyCell(w))if(exposedPanel(c.k))
  install(w,'cell'+c.id,c.k,c.k==='film'?2.4:c.k==='reflector'?4:6)
 for(const t of w.winter?.towers||[])if(t.ready)install(w,'tower'+t.id,'pv',6)
 for(const t of w.park?.units||[])if(t.ready)install(w,'tower'+t.id,'pv',240)
 for(const id in w.health)if(id.startsWith('towerp')&&!array(w,id))delete w.health[id]
 w.exposure.rev=w.rev;w.exposure.count=w.rovers.length
}
export function newReliability(w){
 const f=w.realism
 if(!(f.wear||f.life||f.radiation||f.meteor||f.charged))return
 w.health={}
 w.exposure={charged:0,charging:false,storm:false}
 sync(w)
}

function stop(w,id,h){
 if(h.kind==='rover'){
  const r=vehicle(w,id)
  r.w=r.v=r.pull=0;r.suspended=true
 }
 if(h.kind==='builder'&&'builder'+w.jobs[0]?.who===id)w.jobs[0].v=0
}
function check(w,id,h,key,p){
 if(key!=='surface')h.worst=Math.max(h.worst,p.wear)
 if(p.wear>=1){
  if(!h.failed){
   h.failed=key
   stop(w,id,h)
   record(w,'failure',id,key,p.used)
  }
 }else if(p.wear>=.8&&!p.warned){
  p.warned=true
  record(w,'wearWarning',id,key,lifeLeft(w,id,key))
 }
}
function use(w,id,h,key,amount,extra=0,origin,end=true,abrasion=1){
 const p=h.parts[key]
 if(!p||(!amount&&!extra)||(origin?.wear??p.wear)>=1)return
 p.used=(origin?.used??p.used)+amount
 const factor=key==='seals'||key==='lining'?1:abrasive(h.dust)
 p.wear=clamp((origin?.wear??p.wear)+amount*factor*abrasion/p.limit+extra)
 if(end)check(w,id,h,key,p)
}
const mean=nodes=>nodes?nodes.reduce((sum,n)=>sum+n,0)/nodes.length:0
function dust(w,id,h){
 if(h.kind==='rover'){
  const q=vehicle(w,id).dust
  return q?(q.front||0)+(q.rear||0)+(q.scoop||0):0
 }
 if(exposedPanel(h.kind))return mean(array(w,id)?.plantDust)
 if(h.kind==='sieve')return mean(w.dust.hopper)
 return h.coating||0
}
function deposit(w,id,h,tau){
 if(h.kind==='rover'){
  const q=vehicle(w,id).dust??={front:0,rear:0,scoop:0}
  q.front+=tau/3;q.rear+=tau/3;q.scoop+=tau/3
 }else if(h.kind==='sieve'||exposedPanel(h.kind)){
  const a=h.kind==='sieve'?(w.dust.hopper??=Array(8).fill(0)):(array(w,id).plantDust??=Array(8).fill(0))
  for(let i=0;i<a.length;i++)a[i]+=tau
 }else h.coating=(h.coating||0)+tau
}
function grit(w,id,h){
 if(h.kind==='furnace'||h.kind==='builder'){
  const tau=mean(w.dust.ship)
  h.coating=(h.coating||0)+Math.max(0,tau-(h.prevShip||0))
  h.prevShip=tau
 }
 const last=h.dust
 h.dust=dust(w,id,h)
 if(h.dust>last)use(w,id,h,'seals',h.dust-last)
}
function refreshed(w,id,h){
 h.worst=0
 if(h.parts[h.failed]?.wear!==1)h.failed=''
 for(const key in h.parts)check(w,id,h,key,h.parts[key])
 w.span=null
 return true
}
// The maintenance layer supplies the actor, parts, work and energy before
// calling any of these. Wiping cannot reverse erosion or ionising dose.
export function cleanDust(w,id){
 const h=w.health[id]
 if(!active(h))return false
 const wipe=a=>{if(a)for(let i=0;i<a.length;i++)a[i]*=.1}
 if(h.kind==='rover'){
  const q=vehicle(w,id).dust
  if(q){q.front*=.1;q.rear*=.1;q.scoop*=.1}
 }else if(exposedPanel(h.kind))wipe(array(w,id).plantDust)
 else if(h.kind==='sieve')wipe(w.dust.hopper)
 else h.coating=(h.coating||0)*.1
 h.dust=dust(w,id,h)
 w.span=null
 return true
}
export function replacePart(w,id,key){
 const h=w.health[id],p=h?.parts[key]
 if(!active(h)||!p)return false
 h.parts[key]=component(w,id,key,p.nominal,p.unit,p.serial+1)
 if(key==='board'){
  h.hours=h.cycles=h.dose=h.lastDose=h.until=0
  w[id+'Dose']=0
 }
 if(key==='surface')setSurface(w,id,0)
 return refreshed(w,id,h)
}
export function repairPart(w,id,key){
 const h=w.health[id],p=h?.parts[key]
 if(!active(h)||!p||key==='board')return false
 p.wear=.4*(key==='surface'?surfaceDamage(w,id)||0:p.wear)
 delete p.warned
 if(key==='surface')setSurface(w,id,p.used=p.wear)
 return refreshed(w,id,h)
}

// Powered hours and process work use the same saved sample origin as
// the electrical solver, including a partial interval cut by a command.
function throughput(w,r){
 const sieve=r.loads.find(l=>l.id==='sieve')
 return sieve?sieve.kw*sieve.fraction*efficiency(w,'sieve')*1000/sieveWork(w):0
}
function serviceRate(w,s){
 const j=w.maintenance?.active
 if(!j||j.phase==='print'||!s.maintenance?.speed)return 0
 return s.maintenance.speed/(4*armTime(w))
}
export function reliabilityInterval(w,s,until){
 if(s.fast)return
 const H=w.health,r=s.rates
 function boundary(p,rate){
  if(rate>0&&p.wear<1)until(((p.wear<.8?.8:1)-p.wear)/rate)
 }
 if(r.sieve&&H.sieve?.parts.mesh){
  const kgps=throughput(w,r)*abrasive(H.sieve.dust)
  for(const p of [H.sieve.parts.mesh,H.sieve.parts.bearings])boundary(p,kgps/p.limit)
 }
 const strokes=w.realism.wear&&serviceRate(w,s)
 if(strokes){
  const h=H[w.maintenance.active.actor]
  for(const p of [h.parts.joints,h.parts.grip])if(p)boundary(p,strokes*abrasive(h.dust)/p.limit)
 }
 for(const id of ['core','rack']){
  const p=H[id]?.parts.board
  if(!p)continue
  const power=id==='core'?r.loads[0].fraction:Number(r.rackDraw>0)
  boundary(p,((s.dose?.[id+'Rate']||0)/100+(w.realism.life?power/p.limit:0))/3600)
 }
}
export function beginReliability(w,s){
 if(!w.health||!s.rates||s.duty)return
 if(w.exposure.rev!==w.rev||w.exposure.count!==w.rovers.length)sync(w)
 const r=s.rates,H=w.health
 const d=s.duty={}
 if(H.core?.parts.board){
  d.core=H.core.hours;d.power=r.loads[0].fraction
  if(H.rack)d.rack=H.rack.hours
 }
 if(!w.realism.wear)return
 const strokes=serviceRate(w,s)
 if(strokes){
  const id=w.maintenance.active.actor,{joints,grip}=H[id].parts
  d.tool={id,strokes,joints:{...joints},grip:{...grip}}
 }
 if(r.sieve&&H.sieve){
  d.sieve=throughput(w,r)
  d.mesh={...H.sieve.parts.mesh}
  d.bearings={...H.sieve.parts.bearings}
 }
 const j=w.jobs[0]
 if(j?.p>=1&&r.builder){d.builder='builder'+j.who;d.s=j.s;d.phase=j.phase}
}
function mobileWear(w,id,r,h){
 if(!active(h))return
 const distance=Math.hypot(r.x-h.x,r.y-h.y),cut=(r.cutKg||0)-h.cut
 h.x=r.x;h.y=r.y;h.cut=r.cutKg||0
 if(distance||cut)grit(w,id,h)
 if(distance){
  use(w,id,h,'wheels',distance,0,null,true,paved(w,r.x,r.y)?.35:1)
  use(w,id,h,'bearings',distance)
  use(w,id,h,'drive',distance)
 }
 if(cut){
  use(w,id,h,'blade',cut)
  use(w,id,h,'joints',cut/BUCKET)
 }
 // Jaw closures for unloading, cargo and service work count even when
 // the bin contains hardware rather than newly dug regolith.
 const handling=!!(r.unloading||r.loading||r.installing||r.service&&r.service!=='maintenance'&&!r.goal&&r.watts>60)
 if(handling&&!h.handling)use(w,id,h,'joints',1)
 h.handling=handling
}
export function serviceTravel(w,id,metres){
 const h=w.health?.[id]
 if(!w.realism.wear||!h||h.stripped||!metres)return
 use(w,id,h,'wheels',Math.abs(metres))
 use(w,id,h,'rail',Math.abs(metres))
}
function machinery(w,s,dt,end){
 const d=s.duty,H=w.health
 if(d.tool){
  const {id,strokes,joints,grip}=d.tool
  use(w,id,H[id],'joints',strokes*dt,0,joints,end)
  use(w,id,H[id],'grip',strokes*dt,0,grip,end)
 }
 if(d.sieve){
  const kg=Math.min(s.raw,d.sieve*dt)
  use(w,'sieve',H.sieve,'mesh',kg,0,d.mesh,end)
  use(w,'sieve',H.sieve,'bearings',kg,0,d.bearings,end)
 }
 if(!end)return
 const furnace=H.furnace
 if(furnace){
  if(s.rates.print&&!furnace.hot)use(w,'furnace',furnace,'lining',1)
  furnace.hot=!!s.rates.print
 }
 for(let i=0;i<w.rovers.length;i++)mobileWear(w,'rover'+i,w.rovers[i],H['rover'+i])
 if(d.builder){
  const id=d.builder,h=H[id],j=w.jobs[0]
  const current='builder'+j?.who===id?j:null
  const travel=Math.abs((current?.s||0)-d.s)
  serviceTravel(w,id,travel)
  if((d.phase==='grip'||d.phase==='lock')&&current?.phase!==d.phase){
   use(w,id,h,'joints',1)
   use(w,id,h,'grip',1)
  }
 }
}

// Environmental samples at integer minutes, independent of frame cuts,
// acceleration, command history and unrelated random streams.
function weather(w,minute,rates){
 const x=w.exposure,f=w.realism
 const storm=f.radiation&&solarStorm(w.seed,w.t)
 if(storm&&!x.storm)record(w,'particles','core','solar',.03)
 x.storm=!!storm
 const tau=f.charged?chargedTau(w.sun.el-w.sun.horizon,60):0
 if(tau&&!x.charging)record(w,'chargedDust','base','terminator',tau)
 x.charging=tau>0;x.charged+=tau
 const skin=equilibrium((1-SOIL.albedo)*insolation(w.sun)+SOIL.deep)
 for(const id in w.health){
  const h=w.health[id]
  if(h.stripped)continue
  const seconds=Math.min(60,w.t-h.since)
  if(seconds<=0)continue
  const r=h.kind==='rover'?vehicle(w,id):null
  // A metal housing does not jump to instantaneous skin temperature
  // whenever a collector crosses the edge of a rock shadow.
  const panel=h.kind==='pv'?array(w,id):null
  const pv=panel&&rates.pv?.[panel.id]
  const point=w.buildings?.length&&(r||(id.startsWith('cell')?array(w,id):
   h.kind==='builder'?w.rovers.find(a=>'builder'+a.lineBuilder===id):null))
  const cover=point?shelter(w,point):null
  // Two radiating faces. The minute sample is a thermal fatigue
  // proxy, not a source of additional electricity or stored heat.
  const ambient=pv?pvAmbient(pv.heat,h.area):
   r?groundTemperature(w.sun,r.x,r.y,w):skin
  const T=caseTemperature(h.kelvin??ambient,ambient,seconds*(cover?.thermal??1))
  const n=cycles(T-(h.kelvin??T))
  h.kelvin=T;h.cycles+=n
  if(panel&&(f.wear||f.life))panel.pvCycles=(panel.pvCycles||0)+n
  if(tau)deposit(w,id,h,tau*(seconds/60)*(cover?.dust??1))
  grit(w,id,h)
  if(f.wear&&n)for(const key in h.parts)if(key!=='board'&&key!=='surface')use(w,id,h,key,0,n/500)
  const duty=h.kind==='reflector'?rates.tracking[Number(id.slice(4))]||0:
   h.kind==='pv'?Number(!!pv?.drive):Number(!!w.sun.vis)
  if(h.parts.tracker&&available(w,id)&&duty)use(w,id,h,'tracker',duty*seconds/3600)
  if(h.parts.surface){
   const p=h.parts.surface
   let damage=surfaceDamage(w,id)||0
   if(f.meteor&&draw(w.seed,'micrometeoroid:'+id,minute)<hitProbability(h.area*(cover?.meteor??1),seconds)){
    const major=draw(w.seed,'puncture:'+id,minute)<.01
    const loss=(major?.1:.001)*(h.kind==='film'?2:1)
    damage=hitDamage(damage,loss)
    setSurface(w,id,damage)
    record(w,'meteor',id,major?'large':'small',loss)
   }
   p.used=p.wear=damage
   check(w,id,h,'surface',p)
  }
  if(h.parts.board){
   const q=h.dose-(h.lastDose||0)
   h.lastDose=h.dose
   if(h.until&&h.until<=w.t){
    h.until=0
    record(w,'recovered',id,'board')
   }
   if(f.radiation&&available(w,id)&&h.powered&&draw(w.seed,'upset:'+id,minute)<upsetProbability(q)){
    h.until=w.t+120
    record(w,'upset',id,'board',q)
   }
  }
 }
}
export function finishReliability(w,s){
 if(!w.health||!s.duty)return
 const tick=Math.round(w.t*30),end=tick===s.end,dt=(tick-s.start)/30
 const x=w.exposure,d=s.duty
 if(x.count!==w.rovers.length||x.rev!==w.rev)sync(w)
 if(w.realism.wear)machinery(w,s,dt,end)
 if(d.core!=null)for(const id of ['core','rack']){
  if(d[id]==null)continue
  const h=w.health[id]
  const power=id==='core'?d.power:Number(s.rates.rackDraw>0)
  h.powered=power>0
  h.hours=d[id]+power*dt/3600
  h.dose=w[id+'Dose']||0
 }
 if(end&&tick%1800===0)weather(w,tick/1800,s.rates)
 if(d.core!=null)for(const id of ['core','rack']){
  if(d[id]==null)continue
  const h=w.health[id],p=h.parts.board
  p.used=w.realism.life?h.hours:h.dose
  p.wear=clamp(w.realism.life?boardWear(h.hours,p.limit,h.dose,h.cycles):h.dose/100)
  if(end)check(w,id,h,'board',p)
 }
}
