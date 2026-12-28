import {parkFootprint} from './park-space.mjs'
// Chartered crew missions use the port and the same clock, orbital transit,
// approach, surface obstacles and ascent propellant calculation as cargo.
import {FIRST_ROCKETS,SUPPLY,clamp} from './physics.mjs'
import {HAB_DAY as DAY} from './habitat-physics.mjs'
import {readiness,residential,accommodations} from './habitat.mjs'
import {metabolism,residentLoad} from './safety-physics.mjs'
import {launchCost} from './economy.mjs'
import {roundTrip,padSlope,landedGuest} from './services.mjs'
import {footprint,landingSite,pickup} from './supply.mjs'
import {townBlocked,townOccupied} from './town-space.mjs'
import {polarRoute} from './traverse.mjs'
import {record} from './incidents.mjs'
import {registerSlot} from './port-traffic.mjs'
import {standing} from './yards.mjs'
import {outside} from './home.mjs'
import {bigPads} from './supply.mjs'
import {cruiserLeg,moveCruiser,freeCruiser,CABIN} from './cruiser.mjs'

export const CREW_WINDOW=7*DAY,SHIP_LIFE=120*DAY
export const cabinKWh=seconds=>.5*seconds/3600
export const researchFee=(seconds,tariff,fatigue)=>5.4*tariff*(1-fatigue)*seconds/DAY
const initial={count:2,days:7,shift:8,backup:false,recycle:false,lock:0}
export function newCrew(){
 return {enabled:true,plan:{...initial},people:[],food:0,oxygen:0,water:0,backup:0,recycle:0,
  spares:0,suits:0,ship:null,flight:null,transfer:null,arrivals:0,trust:1,research:0,
  reports:[],warnings:[],holdUntil:0,suspended:false,withdrawn:false,quiet:0,permanent:0,
  flareSafe:false,replacements:0,eva:null,lock:0,refuge:0,sheltering:false,
  missions:0,returned:[],paid:0,nextWindow:0}
}
const room=(w,id)=>w.habitats.find(h=>h.id===id)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const tick=t=>Math.round(t*30)/30
const viable=h=>h&&!h.broken&&h.inflate===1
const inRange=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max
const valid=p=>p&&Object.keys(p).every(k=>Object.hasOwn(initial,k))&&
 inRange(p.count,2,4)&&inRange(p.days,1,120)&&inRange(p.shift,1,24)&&
 typeof p.backup==='boolean'&&typeof p.recycle==='boolean'&&inRange(p.lock,0,Number.MAX_SAFE_INTEGER)

// Return the sequence of intervening rooms, excluding the start. A closed
// hatch can only be used by dispatches which explicitly include cycling it.
export function hatchRoute(w,from,to,onlyOpen=false){
 if(!viable(room(w,from)))return null
 const queue=[{id:from,path:[]}],seen=new Set([from])
 for(const {id,path} of queue){
  if(id===to)return path
  for(const d of room(w,id).doors){
   if(seen.has(d.to)||onlyOpen&&!d.open||!viable(room(w,d.to)))continue
   seen.add(d.to)
   queue.push({id:d.to,path:[...path,d.to]})
  }
 }
 return null
}
function quarters(w,lock){
 if(!lock)return []
 return w.habitats.filter(h=>residential(h)&&hatchRoute(w,lock.id,h.id))
}
function dockingPoint(w,lock){
 const inside=room(w,lock?.doors[0]?.to)
 if(!viable(lock)||!inside)return null
 const {x,y}=outside(lock,inside)
 // Polar tracks end at the factory apron. Never append a straight
 // segment through the apron when the router clamps its destination.
 // The base's own rover may already be waiting at this door.
 const rover=w.heavy?.find(t=>t.kind==='cruiser'&&t.ready&&distance(t,{x,y})<6)
 return y> -2||townBlocked(w,x,y,.64,false,rover)?null:{x,y}
}
export function crewPayload(plan){
 const {count,days,backup,recycle}=plan
 const recovery=recycle?.9:0,extra=backup?3:0
 const need=metabolism(count,(days+extra)*DAY,recovery)
 // Leak allowance, drinking water during commissioning and an initial
 // working inventory for the recovery loop are transported too.
 const food=need.food,oxygen=need.oxygen+.05*(days+extra),water=need.water+(recycle?3*count:0)
 const stores=food+oxygen+water
 const cargo=stores*1.1+105.3+(backup?24:0)+(recycle?40:0)
 const ascent=roundTrip(0,1140+4*85)
 const kg=1140+85*count+ascent.up+cargo
 return {food,water,oxygen,cargo,kg,recycle:recovery,backup:backup?8:0,spares:backup?8:0,
  methane:ascent.methane,oxidizer:ascent.oxygen}
}
export const nextCrewWindow=(t,next=0)=>Math.max(next,Math.ceil(t/CREW_WINDOW)*CREW_WINDOW)
function site(w,lock){
 const p=w.port
 // The base has its own big pads. A crew for a home lands on the nearest
 // one that is empty.
 if(lock?.home){
  const pad=bigPads(w).filter(e=>![...w.landers,w.order,p.extra].some(l=>l&&distance(l,e)<e.width/2)).sort((a,b)=>distance(a,lock)-distance(b,lock))[0]
  if(pad)return {x:pad.x,y:pad.y,port:false,tier:'large',err:w.order?'busy':''}
 }
 // The previous crew keep their own vehicle until physical handover.
 // While they use the port the relief ship needs a second, clear site.
 if(w.crew.ship?.port){
  const point=w.landing||{x:-2,y:-32}
  const place=landingSite({...w,landing:point},'large',()=>true)
  return {...point,port:false,tier:'large',err:w.order?'busy':place?'':'site'}
 }
 const {x,y}=p
 const blocked=[...w.landers,w.order].some(l=>l&&distance(l,p)<3.1+footprint(l.tier))||
  townOccupied(w,p,1.8)||standing(w).some(a=>distance(a,p)<3.2)||w.jobs.some(a=>a.dest&&distance(a.dest,p)<3.2)||
  w.fission&&distance(w.fission,p)<4.1||parkFootprint(w,p.x,p.y,3.1)||w.winter.towers.some(a=>distance(a,p)<4.1)
 return {x,y,tier:'small',port:true,err:p.guest||p.work?'occupied':blocked?'site':padSlope(w)>.2?'steep':''}
}
export function crewQuote(w,plan=w.crew.plan){
 const c=w.crew
 if(!valid(plan))return {err:'invalid'}
 const lock=w.habitats.find(h=>h.kind==='lock'&&(!plan.lock||plan.lock===h.id))
 const pods=quarters(w,lock),place=site(w,lock),q=crewPayload(plan)
 const launch=nextCrewWindow(w.t,c.nextWindow),flight=SUPPLY.large.flight
 const cost=launchCost(FIRST_ROCKETS.heavy,w.economy)+w.economy.multipliers.price*
  (95+.04*q.cargo+8*plan.count+25*Number(plan.recycle)+18*Number(plan.backup))
 const {airDays,waterDays}=readiness(w,{...plan,...q})
 const {homes,space,escape}=accommodations(pods)
 const extra=Math.max(0,w.gen-w.draw)
 const cap={volume:Math.floor(space/3.5),air:Math.floor(airDays*plan.count/plan.days),
  water:Math.floor(waterDays*plan.count/plan.days),food:Math.floor((q.food+c.food)/(.8*plan.days)+1e-9),
  power:Math.floor(extra/(.45+residentLoad(q.recycle||c.recycle))),refuge:Math.floor(escape/1.75)}
 const capacity=Math.max(0,Math.min(4,...Object.values(cap)))
 const err=!c.enabled||c.suspended||c.withdrawn?'suspended':c.flight||c.transfer?'busy':
  !lock||!homes.length?'missing':c.ship&&lock.id!==c.lock?'state':!dockingPoint(w,lock)?'site':place.err||
  (w.rovers.some(r=>distance(place,r)<footprint(place.tier)+.8)?'clear':
   q.kg>4200?'mass':w.credits<cost?'fund':'')
 return {...place,...q,cost,capacity,cap,launch,flight,wait:launch-w.t,arrival:tick(launch+flight),
  lock:lock?.id||0,err}
}

const given=['凪','澪','律','紬','朔','遥','翠','湊','暁','栞','悠','藍']
const family=['有峰','水森','真砂','春浦','風谷','筒井','浦坂','相原','藤崎','石野','安西','朝倉']
const roles=['運用主任','整備技師','環境技師','研究員']
function manifest(w,plan,lock){
 const {homes}=accommodations(quarters(w,lock))
 const n=w.crew.missions
 return Array.from({length:plan.count},(_,i)=>{
  const id=4*n+i
  const name=family[id%family.length]+' '+given[(5*id+Math.floor(id/family.length))%given.length]
  // Allocate bunks by installation order. Do not optimise for shelter,
  // leakage or temperature. Keep the last pod available if possible.
  const home=homes[i%homes.length].id
  return {id:id+1,name,role:roles[i],room:0,home,health:'well',dose:0,annual:0,
   shift:plan.shift,start:Math.floor(24*i/plan.count),fatigue:0}
 })
}
export const onDuty=(w,p)=>p.health==='well'&&((w.t/3600+24-(p.start||0))%24)<p.shift
export const fatigueAfter=(fatigue,hours,working)=>clamp(fatigue+hours*(working?1/24:-1/16))

function book(w){
 const c=w.crew,q=crewQuote(w)
 if(q.err)return q.err
 const people=manifest(w,c.plan,room(w,q.lock))
 c.missions++;c.paid+=q.cost;w.credits-=q.cost
 c.nextWindow=q.launch+CREW_WINDOW
 c.flight={...q,plan:{...c.plan},people,id:c.missions,battery:3}
 const ship={tier:q.tier,x:q.x,y:q.y,crew:c.missions,items:{},left:tick(q.wait+q.flight)}
 registerSlot(w,ship,'crew')
 if(q.port)w.port.guest=ship
 else w.order=ship
 return ''
}
const vessel=(w,ship)=>ship.port?w.port.guest?.crew===ship.id?w.port.guest:null:w.landers.find(l=>l.crew===ship.id)
function depart(w,ship,people){
 const object=vessel(w,ship)
 object.departure=w.t
 registerSlot(w,object,'departure')
 const c=w.crew
 c.returned.push({id:ship.id,t:w.t,earthArrival:w.t+SUPPLY.large.flight,battery:ship.battery,people})
 record(w,'crewReturn',String(ship.id),'',people.length)
}

// The lander carries a battery-operated pressurised transfer cabin.
// Follow the obstacle/grade checked half-metre route from the ramp to
// the outer face of the chosen lock. The collar mates to the closed
// hatch before opening it inside a sealed envelope.
function surfaceLeg(w,ship,lock,returning){
 const h=room(w,lock),stop=dockingPoint(w,h)
 if(!stop||returning&&(h.outer||h.motor))return null
 const ramp=pickup(ship),a=returning?stop:ramp,b=returning?ramp:stop
 const lift=h.method?(h.surface-h.z)/.15:0
 const link=w.port.bridge
 if(ship.port&&link?.armed&&link.lock===lock){
  if(!h.on||h.pressure<30||h.outer||h.motor||w.port.damage)return null
  const left=tick(40+link.length/.5+lift)
  if(cabinKWh(left)>ship.battery)return null
  return {path:[a,b],bridge:true,length:link.length,left,duration:left,x:a.x,y:a.y}
 }
 const ride=cruiserLeg(w,ship,h,returning)
 if(ride)return ride
 const route=polarRoute(w,a,b,{v:0},footprint,landedGuest(w))
 if(!route)return null
 const path=[a,...route,b]
 let length=0
 for(let i=1;i<path.length;i++)length+=distance(path[i-1],path[i])
 const left=tick(120+length/.25+lift)
 if(cabinKWh(left)>ship.battery)return null
 return {path,length,left,duration:left-(returning?lift:0),x:a.x,y:a.y}
}
function cabinPosition(job,left){
 let metres=Math.max(0,(job.duration-left-(job.bridge?20:60))*(job.bridge?.5:.25))
 for(let i=1;i<job.path.length;i++){
  const a=job.path[i-1],b=job.path[i],d=distance(a,b)
  if(d&&metres<d)return {x:a.x+(b.x-a.x)*metres/d,y:a.y+(b.y-a.y)*metres/d}
  metres-=d
 }
 return job.path.at(-1)
}
function advanceCabin(w,j,dt,end){
 const c=w.crew
 const ship=j.kind==='arrival'?c.flight:j.kind==='retire'?c.previous.ship:c.ship
 const left=Math.max(0,tick(j.left-dt))
 if(j.cruiser){
  const why=moveCruiser(w,j,left)
  if(!why){j.waited=0;j.left=left;const t=w.heavy.find(t=>t.id===j.cruiser);j.x=t.x;j.y=t.y}
  else if(why!=='wait'||(j.waited=(j.waited||0)+dt)>CABIN.wait){
   if(end){j.blocked=true;record(w,'crewBlocked',String(ship.id),'route')}
  }
  return
 }
 const point=cabinPosition(j,left)
 const h=j.bridge&&room(w,w.port.bridge.lock)
 if(j.bridge&&(!viable(h)||!h.on||h.pressure<30||h.outer||h.motor||w.port.damage)||
    townBlocked(w,point.x,point.y,.45,true)||w.rovers.some(r=>distance(point,r)<1.05)||
    w.landers.some(l=>distance(point,l)<footprint(l.tier)+.45)){
  if(end){j.blocked=true;record(w,'crewBlocked',String(ship.id),'route')}
  return
 }
 ship.battery=Math.max(0,ship.battery-cabinKWh(j.left-left))
 if(j.bridge)w.port.bridge.extension=clamp(Math.min(j.duration-left,left)/20)
 Object.assign(j,point,{left})
}
function startCabin(w,kind,ship,lock){
 const c=w.crew,leg=surfaceLeg(w,ship,lock,kind!=='arrival')
 c.transfer={kind,left:0,blocked:!leg,...leg}
 if(leg?.bridge)Object.assign(w.port.bridge,{open:true,extension:0})
 if(leg&&kind==='return')for(const p of c.people)p.room=0
 if(!leg)record(w,'crewBlocked',String(lock),'route')
}
function admit(w){
 const c=w.crew,f=c.flight
 if(c.people.length){
  c.previous={ship:c.ship,people:c.people}
  for(const p of c.previous.people)p.room=0
 }
 c.people=f.people
 for(const p of c.people){p.room=f.lock;p.since=w.t}
 c.ship={id:f.id,x:f.x,y:f.y,tier:f.tier,port:f.port,arrived:f.arrival,available:true,
  due:f.arrival+SHIP_LIFE,until:f.arrival+f.plan.days*DAY,kits:2,battery:f.battery,methane:f.methane,oxidizer:f.oxidizer}
 c.lock=f.lock;c.sheltering=false
 for(const key of ['oxygen','water','food','spares','backup'])c[key]+=f[key]
 c.suits++
 c.recycle=Math.max(c.recycle,f.recycle)
 w.accounts.imported+=f.cargo
 c.arrivals++
 c.flight=null
 record(w,'crewArrived',String(f.id),'',c.people.length)
}
function movingParty(w,kind,target,only){
 const c=w.crew
 const destinations={}
 for(const p of c.people)if(p.health!=='dead'&&p.id!==c.eva?.person){
  if(only&&p!==only)continue
  destinations[p.id]=target||p.home
  if(!hatchRoute(w,p.room,destinations[p.id]))return false
 }
 c.transfer={kind,destinations,left:0}
 nextHatch(w)
 return true
}
function finishWalk(w,job){
 const c=w.crew
 c.transfer=null
 if(job.kind==='shelter')c.sheltering=true
 if(job.kind==='resume')c.sheltering=false
 if(job.kind==='boarding')startCabin(w,'return',c.ship,c.lock)
 if(job.kind==='swap'){
  admit(w)
  movingParty(w,'settle')
 }
 if(job.kind==='settle'&&c.previous)startCabin(w,'retire',c.previous.ship,c.lock)
}
const latch=(a,b,open)=>{
 a.doors.find(d=>d.to===b.id).open=b.doors.find(d=>d.to===a.id).open=open
}
// Only the crew's explicit travel order authorises cycling the hatches
// on this route. Keep previously open hatches open. While unlocked, both
// rooms really exchange gas in habitatStep, including during a breach.
function nextHatch(w){
 const c=w.crew,j=c.transfer
 const group=c.people.filter(p=>p.health!=='dead'&&j.destinations[p.id]&&p.room!==j.destinations[p.id])
 if(!group.length)return finishWalk(w,j)
 const p=group[0],a=room(w,p.room)
 const next=q=>hatchRoute(w,q.room,j.destinations[q.id])?.[0]
 const b=room(w,next(p))
 if(!b||a.motor||b.motor){
  j.blocked=true
  record(w,'crewBlocked',String(a.id),'hatch')
  return
 }
 const party=group.filter(q=>q.room===a.id&&next(q)===b.id)
 const open=a.doors.find(d=>d.to===b.id).open
 a.hand=b.hand=true
 Object.assign(j,{from:a.id,to:b.id,ids:party.map(q=>q.id),open,phase:open?'walk':'open',left:open?2*party.length:3})
}
function crossHatch(w,j){
 const c=w.crew,a=room(w,j.from),b=room(w,j.to)
 if(j.phase==='open'){latch(a,b,true);j.phase='walk';j.left=2*j.ids.length;return}
 if(j.phase==='walk'&&viable(a)&&viable(b)){
  for(const p of c.people)if(p.health!=='dead'&&j.ids.includes(p.id))p.room=b.id
  if(!j.open){j.phase='close';j.left=3;return}
 }
 if(!j.open)latch(a,b,false)
 delete a.hand;delete b.hand
 nextHatch(w)
}
function finishCabin(w,j){
 const c=w.crew
 if(j.cruiser)freeCruiser(w,j.cruiser)
 if(j.bridge&&w.port.bridge.open){
  w.port.bridge.open=false;w.port.bridge.cycles++
 }
 if(j.kind==='arrival'){
  const h=room(w,c.flight.lock)
  if(!viable(h)||h.outer||h.motor||c.eva){
   j.blocked=true;record(w,'crewBlocked',String(c.flight.lock),'dock');return
  }
  if(c.people.length){
   if(!movingParty(w,'swap',c.lock))j.blocked=true
  }else{
   admit(w)
   if(!movingParty(w,'settle'))c.transfer=null
  }
 }else{
  const leaving=j.kind==='retire'?c.previous:c
  if(!leaving.ship.available||!vessel(w,leaving.ship)){
   j.blocked=true;record(w,'crewBlocked',String(leaving.ship.id),'ship');return
  }
  depart(w,leaving.ship,leaving.people)
  if(leaving===c){c.people=[];c.ship=null;c.sheltering=false}
  else delete c.previous
  c.transfer=null
 }
}
export function crewCommand(w,action,value){
 const c=w.crew
 if(!c?.enabled||w.tip&&action==='book')return 'down'
 if(action==='plan'){
  const p={...c.plan,...value}
  if(!value||typeof value!=='object'||Array.isArray(value)||!valid(p))return 'invalid'
  c.plan=p;c.planSaved=true
 }else if(action==='book'){
  const err=book(w)
  if(err)return err
 }else if(action==='shift'){
  if(!inRange(value,1,24))return 'invalid'
  c.plan.shift=value
  for(const p of c.people)p.shift=value
 }else if(action==='abort'){
  // Only the new crew still aboard the landed ship can fly back.
  // The old crew retain their ship and all previously delivered stores.
  const j=c.transfer,f=c.flight
  if(j?.kind!=='arrival'||!j.blocked||j.path||!f||!vessel(w,f)||f.port&&w.port.damage)return 'state'
  depart(w,f,f.people)
  c.returned.at(-1).undelivered={kg:f.cargo,x:f.x,y:f.y}
  c.flight=null;c.transfer=null
 }else if(action==='retry'){
  const j=c.transfer
  if(!j?.blocked)return 'state'
  if(j.destinations){j.blocked=false;nextHatch(w)}
  else if(j.path){j.blocked=false;if(!j.left)finishCabin(w,j)}
  else{
   const ship=j.kind==='arrival'?c.flight:j.kind==='retire'?c.previous.ship:c.ship
   startCabin(w,j.kind,ship,ship.lock||c.lock)
  }
 }else if(action==='serviceShip'){
  const ship=c.previous?.ship.available===false?c.previous.ship:c.ship
  if(!ship?.kits||ship.servicing||!c.people.some(p=>onDuty(w,p)))return 'state'
  ship.kits--;ship.servicing=900
 }else{
  if(c.transfer||!c.people.length)return 'busy'
  if(c.eva&&(c.eva.phase!=='outside'||!['shelter','resume'].includes(action)||
    !c.people.some(p=>p.room&&p.health!=='dead'&&p.id!==c.eva.person)))return 'busy'
  if(action==='shelter'){
   if(!residential(room(w,value)))return 'invalid'
   if(!movingParty(w,'shelter',value))return 'blocked'
   c.refuge=value
  }else if(action==='watch'){
   // One person climbs the tower. 'resume' brings them down again.
   const cab=w.habitats.find(h=>h.home===value&&h.room==='cab'),who=c.people.find(p=>onDuty(w,p)&&p.room)||c.people.find(p=>p.health==='well'&&p.room)
   if(!cab||!who||c.sheltering)return 'state'
   if([cab,...hatchRoute(w,who.room,cab.id)?.map(id=>room(w,id))||[]].some(h=>!h.tested||h.hole||h.pressure<30))return 'cold'
   if(!movingParty(w,'watch',cab.id,who))return 'blocked'
  }else if(action==='resume'){
   if(!movingParty(w,'resume'))return 'blocked'
  }else if(action==='return'){
   if(!c.ship?.available)return 'state'
   if(!movingParty(w,'boarding',c.lock))return 'blocked'
  }else return 'invalid'
 }
 w.span=null
 return ''
}

export function crewInterval(w,s,until){
 const c=w.crew
 if(!c?.enabled)return
 if(c.flight?.launch>w.t)until(c.flight.launch-w.t)
 if(c.flight?.arrival>w.t)until(c.flight.arrival-w.t)
 for(const ship of [c.ship,c.previous?.ship]){
  if(ship?.available&&ship.due>w.t)until(ship.due-w.t)
  if(ship?.servicing)until(ship.servicing)
 }
 if(c.transfer?.left&&!c.transfer.blocked)until(c.transfer.left)
 if(c.transfer?.path&&!c.transfer.blocked)until(.5)
 if(c.people.length)until(3600-w.t%3600)
 for(const l of w.landers)if(l.crew&&l.departure)until(7+l.departure-w.t)
}
function removeAscent(w){
 const index=w.landers.findIndex(l=>l.crew&&l.departure&&tick(w.t-l.departure)>=7)
 if(index<0)return
 w.landers.splice(index,1)
 for(const r of w.rovers)for(const j of [r.ramp,r.loading,r.goal,r.stalled,r.waitDock])
  if(j?.index>index)j.index--
}
function crewWork(w,s,dt){
 const c=w.crew
 const present={t:s.start/30}
 for(const p of c.people){
  if(c.eva?.unlimited&&c.eva.person===p.id)continue
  if(p.health!=='well')continue
  const busy=onDuty(present,p)
  p.fatigue=fatigueAfter(p.fatigue,dt/3600,busy||c.eva?.person===p.id)
  if(!busy||!p.room||c.transfer||c.sheltering||c.eva?.person===p.id||c.holdUntil>present.t||
    !room(w,p.room)?.kw||!w.habLink)continue
  // Store completed experiments during a blackout. Credit is earned
  // when the report can be transmitted and reflects trust at delivery.
  c.unreported=(c.unreported||0)+researchFee(dt,w.economy.service.perDay,p.fatigue)
 }
 if(c.unreported&&w.habLink&&(!w.radio||w.radio.mbps>0)){
  const fee=c.unreported*c.trust
  c.research+=fee;w.credits+=fee;c.unreported=0
 }
}
export function crewStep(w,s,dt,end){
 const c=w.crew
 if(!c?.enabled)return
 const j=c.transfer
 if(c.people.length)crewWork(w,s,dt)
 if(j&&!j.blocked){
  if(j.path)advanceCabin(w,j,dt,end)
  else j.left=Math.max(0,j.left-dt)
 }
 for(const ship of [c.ship,c.previous?.ship])if(ship){
  if(ship.servicing){
   ship.servicing=Math.max(0,ship.servicing-dt)
   if(end&&!ship.servicing)ship.due=w.t+SHIP_LIFE
  }
  if(end)ship.available=ship.due>w.t&&!!vessel(w,ship)&&!(ship.port&&w.port.damage)
 }
 if(!end)return
 removeAscent(w)
 if(j&&!j.blocked&&j.left<1e-7){
  if(j.destinations)crossHatch(w,j)
  else finishCabin(w,j)
 }
 if(c.flight&&w.t>=c.flight.arrival&&!c.transfer&&!c.eva&&vessel(w,c.flight))
  startCabin(w,'arrival',c.flight,c.flight.lock)
}
