import {outside} from './home.mjs'
import {dock} from './realism.mjs'
import {vehicle} from './rover.mjs'
import {lead} from './site-lead.mjs'
import {ground,NEAR_ICE,iceGrade} from './terrain.mjs'
import {PLANT} from './power.mjs'
import {dist} from './line-physics.mjs'
import {SERVICE,padSlope} from './services.mjs'
import {apronAt,apronIndex,siteBlocked,embankment,bermSections,BERM_LOADS} from './apron.mjs'
import {townBlocked} from './town-space.mjs'
import {collectorFree} from './line-build.mjs'
import {metalMass} from './metallurgy.mjs'
import {freight,freightBatch,pickup,bigPads} from './supply.mjs'
import {crewCommand,CREW_WINDOW,nextCrewWindow} from './crew.mjs'
import {record} from './incidents.mjs'
import {hydroPlan,DAY} from './port-physics.mjs'
import {marketQuote,orbitalStock,withdrawOrbital} from './orbit-market.mjs'
import {stagePickup,linkCranes} from './port-ramp.mjs'
export {registerSlot} from './port-traffic.mjs'

export const railPickup=(w,l)=>stagePickup(w,l,freightBatch)
export const spaceportMass=w=>(w.port?.cryo?.hydrogen||0)+(w.port?.cryo?.oxygen||0)+(w.port?.work?.deck||0)+(w.ryuguLog?.leftover||0)
// Pads of the giant class are fired areas. They are named by their id.
const bigPad=(w,id)=>{
 const e=bigPads(w).find(e=>'slab-'+e.id===id)
 return e&&{x:e.x,y:e.y,paved:true}
}
export const terminalPad=(w,i)=>i===-1?w.port:typeof i==='string'?bigPad(w,i):w.aprons?.[i]
const selectShip=(w,o)=>w.landers.find(l=>l.x===o.x&&l.y===o.y&&!l.crew&&l.tier==='small')
export const vacant=(w,l)=>!l.crew&&l.tier==='small'&&!Object.values(l.items).some(Boolean)&&
 !w.rovers.some(r=>r.ramp?.index===w.landers.indexOf(l)||r.loading?.index===w.landers.indexOf(l))
const newCryo=()=>({hydrogen:0,oxygen:0,kwh:0,coldKwh:0,heat:0,ventH:0,ventO:0,made:0,shadow:false,on:false})
export function bridgePlan(w,id){
 const h=w.habitats.find(h=>h.id===id&&h.kind==='lock'&&!h.broken)
 const inner=w.habitats.find(b=>b.id===h?.doors[0]?.to)
 if(!h||!inner||w.port.bridge||!w.port.paved||w.port.damage)return null
 const a=pickup(w.port),b=outside(h,inner)
 const length=dist(a,b),z=ground(a.x,a.y,w)
 if(length>5||length<.5||Math.abs(z-h.z)>.65)return null
 for(let i=0;i<=20;i++){
  const t=i/20,x=a.x+(b.x-a.x)*t,y=a.y+(b.y-a.y)*t
  if(y> -2||townBlocked(w,x,y,.65)||dist({x,y},w.port)<2||
     Math.abs(ground(x,y,w)-(z*(1-t)+h.z*t))>.65||
     w.lines.some(l=>l.kind==='rail'&&l.points.some(p=>dist({x,y},p)<1.4)))return null
 }
 return {a,b,length,lock:id}
}

export function terminalQuote(w,task,o={}){
 const p=w.port,a=terminalPad(w,o.pad),ship=selectShip(w,o)
 const job={kind:'terminal',task,pad:o.pad??null,phase:'travel',timer:0,units:12,deck:0,local:0,kg:0,parts:{}}
 if(p.work||p.pumping||p.receiver)return {err:'busy'}
 if(!collectorFree(w))return {err:'rover'}
 if(['seal','guide','wall'].includes(task)){
  if(!Number.isInteger(o.pad)||!a?.paved||a.damage)return {err:'unpaved'}
  if(a===p?p.guest:w.landers.some(l=>dist(l,a)<3))return {err:'occupied'}
  job.target={x:a.x,y:a.y}
 }
 switch(task){
  case 'seal':
   if(a.sealed)return {err:'state'}
   job.parts={earthSeam:1}
   break
  case 'guide':{
   if(a.guide)return {err:'state'}
   const target={x:a.x+2.4,y:a.y}
   const reels=Math.ceil((dist(dock,target)+10)/100)
   job.parts={earthBeacon:1,plate:2,cable:reels};job.reel=reels*100
   job.target=target
   break
  }
  case 'wall':{
   if(a.wall||bermSections(a)!==BERM_LOADS)return {err:'missing'}
   const d=Math.hypot(a.x,a.y),u=-a.x/d,v=-a.y/d
   job.parts={beam:2,plate:12,bolt:4}
   job.wall={x:a.x+u*7.2,y:a.y+v*7.2,u,v}
   job.target=embankment(a,1).to
   break
  }
  case 'cold':
   if(p.cold)return {err:'state'}
   job.parts={earthCold:1};job.reel=60
   job.target={x:NEAR_ICE.x,y:NEAR_ICE.y+1};job.units=24
   if(o.via){
    if(!Number.isFinite(o.via.x)||!Number.isFinite(o.via.y)||Math.abs(o.via.x)>620||o.via.y< -620||o.via.y> -2)return {err:'invalid'}
    job.via={x:o.via.x,y:o.via.y}
   }
   break
  case 'bridge':{
   const bridge=bridgePlan(w,o.lock)
   if(!bridge)return {err:'site'}
   job.parts={earthCollar:1,earthDock:1}
   job.target=bridge.a;job.bridge=bridge;job.units=28
   break
  }
  case 'retrofit':case 'export':{
   if(!ship||!vacant(w,ship)||p.own)return {err:'pod'}
   job.ship={x:ship.x,y:ship.y};job.target=pickup(ship)
   if(task==='retrofit'){
    if(ship.hydro)return {err:'state'}
    job.parts={earthHydro:1};job.units=36
   }else{
    if(!ship.hydro||ship.exportCargo)return {err:'state'}
    const {key,dest,kg}=o
    if(!Number.isInteger(kg)||kg<1||kg>100||marketQuote(w,dest,key,kg).err)return {err:'invalid'}
    if(orbitalStock(w,key)<kg)return {err:'stock'}
    job.cargo={kg,key,dest};job.kg=kg;job.deck=key==='metal'?0:kg
   }
   break
  }
  default:return {err:'invalid'}
 }
 for(const [k,n] of Object.entries(job.parts)){
  const earth=!Object.hasOwn(w.metal.stock,k),hold=earth?w.equipment:w.metal.stock
  if(!(hold[k]>=n))return {err:'stock',missing:k}
  const kg=n*(earth?freight[k].mass:metalMass[k])
  job.kg+=kg;job[earth?'deck':'local']+=kg
 }
 // The terminal crew transports the whole installation in one trip.
 if(job.kg>vehicle(lead(w)).cap)return {err:'payload'}
 return job
}
function build(w,task,o,send){
 const j=terminalQuote(w,task,o)
 if(j.err)return j.err
 const r=lead(w)
 if(!send(w,r,dock))return 'site'
 if(j.cargo)withdrawOrbital(w,j.cargo.key,j.cargo.kg)
 for(const [k,n] of Object.entries(j.parts)){
  const hold=Object.hasOwn(w.metal.stock,k)?w.metal.stock:w.equipment
  hold[k]-=n
 }
 r.service='terminal';w.port.work=j;w.fixedRev=-1
 return ''
}
function connect(w,o,send){
 const p=w.port,l=selectShip(w,o)
 if(!l?.hydro||!vacant(w,l))return 'pod'
 if(p.own||p.work||p.receiver||p.pumping)return 'busy'
 if(!w.equipment.cable||dist(dock,pickup(l))>SERVICE.length-3)return 'cable'
 if(!collectorFree(w))return 'rover'
 const q=hydroPlan(0,w.economy,l.exportCargo?.kg||0)
 if((p.cryo?.hydrogen||0)<q.hydrogen||p.cryo.oxygen<q.oxygen)return 'lox'
 const r=lead(w)
 if(!send(w,r,dock))return 'site'
 p.own={x:l.x,y:l.y,tier:l.tier,hydro:true,oxygen:0,hydrogen:0,required:q.oxygen,exportCargo:l.exportCargo||null}
 p.work={kind:'reuse',phase:'travel',timer:0}
 r.service='reuse'
 return ''
}
function steelDeck(w,o){
 const s=o.pad===-1?w.port:o.site
 if(!s)return 'site'
 const a=o.pad===-1?w.port:apronAt(w,s)
 if(a?.ready||a?.paved&&!a.damage||w.port.work)return 'busy'
 if(a===w.port?w.port.guest||w.landers.some(l=>dist(l,s)<5):siteBlocked(w,s))return 'site'
 if(padSlope(w,s)>.2)return 'steep'
 if(w.metal.stock.plate<SERVICE.paving)return 'steel'
 let target=a
 if(!target){
  const landing=w.landing
  w.landing={x:s.x,y:s.y}
  const index=apronIndex(w)
  w.landing=landing
  target=w.aprons[index]
 }
 w.metal.stock.plate-=SERVICE.paving
 Object.assign(target,{ready:true,local:SERVICE.paving,steelDeck:true})
 return ''
}

export function spaceportCommand(w,action,o={},send,event){
 if(w.tip)return 'down'
 if(!w.free)return 'lock'
 if(!o||typeof o!=='object')return 'invalid'
 const p=w.port,a=terminalPad(w,o.pad)
 let err=''
 if(action==='survey'){
  const {x,y}=o
  if(!Number.isFinite(x)||!Number.isFinite(y))return 'invalid'
  const ice=iceGrade(x,y,w.seed)
  if(!ice||[...w.terrain.spent,...w.sites,...w.landers,...w.buildings,...w.habitats].some(p=>dist(p,o)<1.75)||
    w.lines.some(l=>l.points.some(p=>dist(p,o)<1.75)))return 'site'
  w.sites.push({x,y,id:w.uid++,ice,m:PLANT.site})
 }else if(action==='liquefy'){
  if(!w.equipment.earthCooler)return 'missing'
  const c=p.cryo??=newCryo()
  c.on=!c.on
 }else if(action==='beacon'){
  if(!a?.guide)return 'missing'
  a.guide.on=!a.guide.on
 }else if(action==='arm'){
  if(!p.bridge||p.bridge.open||w.crew.transfer)return 'busy'
  p.bridge.armed=!p.bridge.armed
 }else if(action==='crane'){
  if(!a||a===p)return 'invalid'
  if(a.crane){
   const l=w.lines.find(l=>l.id===a.crane.line)
   if(l?.carts.some(c=>c.freight||c.phase==='load'&&c.q>0))return 'busy'
   if(l)delete l.freight
   for(const f of w.landers)if(!dist(f,a))delete f.staged
   delete a.crane
  }else{
   const ref=linkCranes(w,a).find(c=>c.id===o.crane&&c.line===o.line)
   if(!ref)return 'site'
   const l=w.lines.find(l=>l.id===o.line)
   if(l.freight||l.hopper.kg||l.carts.some(c=>c.load)||w.aprons.some(pad=>pad.crane?.id===o.crane))return 'busy'
   l.freight={crane:o.crane,x:a.x,y:a.y}
   a.crane=ref
  }
 }else if(action==='cancel'){
  const j=p.work,r=lead(w)
  if(j?.kind!=='terminal'||j.phase==='return'||j.cargo||j.task==='ryugu')return 'state'
  if(!send(w,r,dock))return 'site'
  j.phase='return';j.cancelled=true
 }else if(action==='schedule')err=schedule(w,o)
 else if(action==='drop'){
  const route=p.timetable?.find(t=>t.id===o.id)
  if(!route)return 'missing'
  route.left=0
 }else if(action==='steel')err=steelDeck(w,o)
 else if(action==='fuel')err=connect(w,o,send)
 else err=build(w,action,o,send)
 if(!err)w.span=null
 return err
}

function schedule(w,o){
 const p=w.port,crew=o.kind==='crew',a=terminalPad(w,o.pad)
 if(!['crew','cargo'].includes(o.kind)||!Number.isInteger(o.count)||o.count<1||o.count>12||
    ![7,14,28].includes(o.days)||!Number.isInteger(o.delay)||o.delay<0||o.delay>40320)return 'invalid'
 if(!crew&&(!p.lastFlight||!a||a===p||!a.paved))return 'missing'
 if(crew&&!w.crew.enabled)return 'missing'
 const next=w.t+o.delay*60
 const plan=crew?{plan:{...w.crew.plan}}:
  {tier:p.lastFlight.tier,items:{...p.lastFlight.items},x:a.x,y:a.y}
 const t={id:w.uid++,kind:o.kind,next:crew?nextCrewWindow(next,w.crew.nextWindow):next,
  period:crew?o.days/7*CREW_WINDOW:o.days*DAY,left:o.count,missed:0,launched:0,...plan}
 p.timetable=(p.timetable||[]).filter(a=>a.left).concat(t)
 return ''
}
// A missed window is recorded and lost. Never silently move the ship,
// change its payload, pay on credit or send the crew home to free a berth.
export function dispatchFlights(w,order){
 const p=w.port
 for(const t of p.timetable)if(t.left&&w.t>=t.next-1e-8){
  const old=w.landing
  let err=''
  if(t.kind==='crew'){
   const plan=w.crew.plan
   w.crew.plan=t.plan
   err=w.crew.nextWindow>w.t?'busy':crewCommand(w,'book')
   w.crew.plan=plan
  }else if(p.extra&&w.order||p.reuse&&p.own&&(p.own.x!==t.x||p.own.y!==t.y))err='busy'
  else{
   const main=w.order
   if(main){w.order=null;p.extra=main}
   w.landing={x:t.x,y:t.y}
   try{err=order(w,t.tier,t.items)}
   finally{
    if(main){p.extra=w.order;w.order=main}
    w.landing=old
   }
  }
  t.last=err;t.left--;t.next+=t.period
  if(err){t.missed++;record(w,'commandFailed','spaceport',err)}
  else t.launched++
  w.span=null
 }
}
