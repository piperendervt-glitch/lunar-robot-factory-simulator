import {SUPPLY,clamp,heater} from './physics.mjs'
import {batteryKW,DISCHARGE_EFF,vehicle} from './rover.mjs'
import {parkObstacles} from './park-space.mjs'
import {footprintOf} from './heavy-spec.mjs'
import {heavyContact} from './heavy-space.mjs'
import {surveyed} from './lola.mjs'
import {townBlocked} from './town-space.mjs'
import {mappingCargo} from './town-cargo.mjs'
import {economy} from './economy.mjs'
import {WORM as W,PILLAR as P,CHARGER,TENDER as T} from './mapping-spec.mjs'
import {ensureMapping,coverage} from './mapping-record.mjs'
import {lanePlan} from './mapping-route.mjs'
import {stripPlan} from './mapping-strip.mjs'
import {feedOrder,feedLoads,feedInterval,feedStep} from './mapping-feed.mjs'
import {newWorm,startLanes,wormHome,carPoses,wormPack,wormMass,hanging,wormInterval,wormEnd,recruit,requestJoin,avoidShadow} from './worm.mjs'
import {newPillar,pillarCommand,pillarInterval,pillarEnd,pillarAwake,pillarSleep,pillarRadius,pillarSpec} from './pillar.mjs'
import {newTender,tenderCommand,tenderInterval,tenderEnd,tenderOffer,tenderStop,tenderMass} from './tender.mjs'
import {mend,mendReason,mendStep,wearInterval,wearStep,failUnit} from './mapping-fault.mjs'

export {breakCar} from './worm.mjs'
const units=m=>[...m.worms,...m.pillars,...m.tenders||[]]
const capacity=t=>t.cars?wormPack(t):P.pack
const radius=t=>t.cars?.33:t.rack?T.half:pillarRadius(t)
const near=(x,y,p,r)=>Math.abs(x-p.x)<r&&Math.abs(y-p.y)<r&&(x-p.x)**2+(y-p.y)**2<r*r

// Keep the old manifest and tariff snapshot byte-for-byte until a flight
// actually carries survey equipment. An unsuccessful quote is read-only.
export function omitMappingCargo(w){
 if(Object.keys(mappingCargo).some(k=>w.plan.items[k]>0))return
 for(const k in mappingCargo){
  delete w.equipment[k]
  delete w.plan.items[k]
  delete w.economy.prices[k]
 }
}
export function mappingQuote(w,items){
 if(!items||!Object.keys(mappingCargo).some(k=>Object.hasOwn(items,k)&&w.economy.prices[k]==null))return w
 const prices={...w.economy.prices},equipment={...w.equipment},initial={...w.plan.items}
 const defaults=economy(w.realism).prices
 for(const k in mappingCargo){
  equipment[k]??=0
  initial[k]??=0
  prices[k]??=defaults[k]
 }
 return {...w,plan:{...w.plan,items:initial},equipment,economy:{...w.economy,prices}}
}

function fleet(w){
 const m=ensureMapping(w)
 m.tenders??=[]
 m.stock??=[]
 return m
}
export function restoreMapping(w){
 if(!w.mapping)return
 const m=fleet(w)
 const items=[...units(m),...m.areas]
 for(const p of items)if(Number.isInteger(p.id))m.next=Math.max(m.next,p.id+1)
 for(const p of items)p.id??=m.next++
 for(const t of units(m)){
  const base=m.worms.includes(t)?newWorm(t.id,t.x,t.y,t.a||0):
   m.tenders.includes(t)?newTender(t.id,t.x,t.y):newPillar(t.id,t.x,t.y)
  if(t.cars)base.kwh=wormPack(t)
  for(const [k,v] of Object.entries(base))if(t[k]===undefined)t[k]=v
  if(t.cars)for(const [i,c] of t.cars.entries()){
   c.id??=t.id+'.'+i
   c.fault??=''
  }
 }
 for(const a of m.areas){
  a.known??=0
  a.t??=null
  a.lanes??=[]
 }
}
export function breakMachine(w,id,kind){
 const t=w.mapping&&units(w.mapping).find(q=>q.id===id)
 return failUnit(w,t,kind,t?obstacles(w,id):[])
}

function bodies(m,skip,second){
 const list=[]
 for(const t of units(m))if(t.id!==skip&&t.id!==second){
  const r=radius(t)
  for(const {x,y} of t.cars?carPoses(t):[t])list.push({x,y,r})
 }
 return list
}
export function mappingContact(w,x,y,r,from){
 if(!w.mapping)return false
 for(const p of bodies(w.mapping))if(near(x,y,p,r+p.r)&&(!from||
  (x-p.x)**2+(y-p.y)**2<(from.x-p.x)**2+(from.y-p.y)**2))return true
 return false
}

// Use the same landing legs and machine footprints for siting and travel.
// A row of overlapping discs also lets the route solver clear long decks.
function obstacles(w,skip,second){
 const list=w.mapping?bodies(w.mapping,skip,second):[]
 const add=(p,r)=>list.push({x:p.x,y:p.y,r})
 for(let x=-7;x<=-1;x+=2)add({x,y:0},2.25)
 for(const p of w.rovers)add(p,.418+vehicle(p).D/2)
 for(const p of w.landers)add(p,SUPPLY[p.tier].foot)
 for(const p of w.cells)add(p,.71)
 for(const p of [...w.buildings,...w.habitats])add(p,Math.SQRT2)
 for(const p of parkObstacles(w))add(p,p.radius)
 for(const p of w.winter.towers)add(p,.85)
 if(w.fission)add(w.fission,1)
 if(w.crew?.eva?.phase==='outside')add(w.crew.eva,.46)
 for(const t of w.heavy)if(t.ready||t.installedKg){
  const c=Math.cos(t.a||0),s=Math.sin(t.a||0)
  for(const [u,v,a,b] of footprintOf(t)){
   const count=Math.ceil(Math.max(a/b,b/a))
   for(let i=0;i<count;i++){
    const q=(2*i+1)/count-1,x=u+(a>b?q*a:0),y=v+(b>=a?q*b:0)
    add({x:t.x+x*c-y*s,y:t.y+y*c+x*s},Math.hypot(Math.min(a,b),Math.max(a,b)/count))
   }
  }
 }
 return list
}
function berth(w,worm,tender){
 const avoid=obstacles(w)
 const r=worm?W.half:tender?T.half:P.half
 for(const p of w.mapping?.left||[])avoid.push({x:p.x,y:p.y,r:.22})
 for(const a of [0,Math.PI/2,-Math.PI/2,Math.PI]){
  const c=Math.cos(a),s=Math.sin(a)
  for(let j=0;j<15;j++){
   const x=((worm?12:10)+j)%15
   for(let i=0;i<29;i++){
    const y=(i+(worm?20:18))%29-14
    const p={x:x*c-y*s,y:x*s+y*c,a}
    if(Math.hypot(p.x,p.y)>CHARGER.radius)continue
    const poses=worm?carPoses(newWorm(0,p.x,p.y,a)):[p]
    if(poses.every(q=>Math.hypot(q.x,q.y)<=CHARGER.radius&&!avoid.some(o=>near(q.x,q.y,o,r+o.r+.1))&&
     !townBlocked(w,q.x,q.y,r)))return p
   }
  }
 }
}
function cars(w){
 const m=fleet(w)
 for(let i=0;i<5;i++)m.stock.push({id:'spare'+m.next++,kwh:W.cell,fault:''})
 w.equipment.groundCars--
 w.rev++
}
function unpack(w,{kind,size=P.height}){
 const worm=kind==='worm',tender=kind==='tender'
 const item=worm?'groundWorm':tender?'serviceRobot':kind==='cars'?'groundCars':
  kind==='pillar'&&(size===1.8?'watchPillarShort':size===5?'watchPillarTall':size===3&&'watchPillar')
 if(!item)return 'invalid'
 if(!(w.equipment[item]>=1))return 'missing'
 if(kind==='cars'){
  cars(w)
  return ''
 }
 const p=berth(w,worm,tender)
 if(!p)return 'space'
 const m=fleet(w)
 if(worm)m.worms.push(newWorm(m.next++,p.x,p.y,p.a))
 else if(tender)m.tenders.push(newTender(m.next++,p.x,p.y))
 else m.pillars.push(newPillar(m.next++,p.x,p.y,size))
 w.equipment[item]--
 w.rev++
 return ''
}

function assign(w,{x0,y0,x1,y1,worms}){
 if(![x0,y0,x1,y1].every(Number.isFinite)||x1-x0<20||x1-x0>200||y1-y0<20||y1-y0>200||
  !surveyed(x0,y0)||!surveyed(x0,y1)||!surveyed(x1,y0)||!surveyed(x1,y1)||
  !Array.isArray(worms)||!worms.length||worms.length>Math.ceil((y1-y0)/W.lane)||new Set(worms).size!==worms.length)return 'invalid'
 const m=w.mapping,team=worms.map(id=>m?.worms.find(t=>t.id===id))
 if(team.some(t=>!t))return 'missing'
 if(team.some(t=>t.area||t.cars.some(c=>c.fault)||!['idle','charge'].includes(t.phase)))return 'busy'
 if(team.some(t=>!t.kwh))return 'power'
 const area={id:m.next++,x0,y0,x1,y1,lanes:[],known:0,t:null}
 team.sort((a,b)=>a.id-b.id)
 const {work}=lanePlan(area,team.length)
 for(const [i,row] of work.entries())for(const l of row)area.lanes.push({...l,worm:team[i].id,done:false})
 area.lanes.sort((a,b)=>a.a[1]-b.a[1])
 m.areas.push(area)
 for(const t of team)startLanes(w,t,area.id)
 return ''
}
function order(w,a){
 if(!a)return 'invalid'
 if(a.do==='unpack')return unpack(w,a)
 if(a.do==='area')return assign(w,a)
 const m=w.mapping
 if(['feed','monitor','beam','switch'].includes(a.do))return m?feedOrder(w,a):'missing'
 if(a.do==='strip'){
  const t=m?.worms.find(p=>!p.area&&['idle','charge'].includes(p.phase)&&p.kwh&&!p.cars.some(c=>c.fault))
  if(!t)return m?.worms.length?'busy':'missing'
  const area=stripPlan(a.points,t.id)
  if(!area)return 'invalid'
  area.id=m.next++
  m.areas.push(area)
  startLanes(w,t,area.id)
  return ''
 }
 if(a.do==='assemble'){
  const t=m?.tenders?.find(p=>p.phase==='idle'&&!p.fault&&!p.job&&!p.fabricate&&
   Math.hypot(p.x,p.y)<=CHARGER.radius&&p.kwh>.1)
  if(!t)return 'tender'
  if(!(w.equipment.carDrive>=1&&w.metal.stock.plate>=3))return 'missing'
  w.metal.stock.plate-=3
  w.equipment.carDrive--
  t.fabricate=1800
  w.fixedRev=-1
  return ''
 }
 if(a.do==='drop'){
  const i=m?.areas.findIndex(b=>b.id===a.id)??-1
  if(i<0)return 'missing'
  for(const t of m.worms)if(t.area===a.id){
   t.area=null
   delete t.resume
   delete t.hold
   delete t.help
   delete t.retry
   if(t.cars.some(c=>c.fault))t.after='home'
   else if(!t.cars[0].fault)wormHome(t)
  }
  m.areas.splice(i,1)
  return ''
 }
 const t=m&&units(m).find(t=>t.id===a.id)
 if(!t)return 'missing'
 if(t.fabricate&&!t.fault&&a.do!=='hold'&&a.do!=='go')return 'busy'
 if(a.do==='mend')return mend(w,t)
 if(a.do==='join'){
  const q=m.worms.find(p=>p.id===a.to)
  const [broken,helper]=q?.cars[0].fault?[q,t]:[t,q]
  if(available(w,broken))return 'busy'
  return requestJoin(w,broken,helper)
 }
 if(t.phase==='couple')return 'busy'
 if(t.mend||t.phase==='work'||tenderStop(m.tenders||[],t))return 'busy'
 if(a.do==='bypass')return t.cars?avoidShadow(w,t,obstacles(w,t.id)):'invalid'
 if(a.do==='length'){
  if(!t.cars||!Number.isInteger(a.n)||a.n<W.min||a.n>W.max)return 'invalid'
  t.target=a.n
  return ''
 }
 if(a.do==='hold'){
  if(t.phase==='hold'||t.phase==='repair'||t.phase==='tow'||t.cars?.[0].fault)return 'busy'
  t.hold=t.phase
  t.phase='hold'
  return ''
 }
 if(a.do==='go'){
  if(!t.kwh)return 'power'
  if(t.cars?.some(c=>c.fault)||t.fault)return 'busy'
  if(t.phase==='hold'){
   t.phase=t.hold
   delete t.hold
  }else if(t.phase==='blocked'&&t.cars)t.phase=t.area?'survey':'home'
  else if(t.phase==='blocked'&&t.post)t.phase=t.returning?'home':'post'
  else return 'busy'
  if(t.phase!=='wait')t.why=''
  return ''
 }
 if(t.rack)return tenderCommand(w,t,a,obstacles(w,t.id))
 if(!t.cars)return pillarCommand(w,t,a,obstacles(w,t.id))
 if(a.do!=='home')return 'invalid'
 if(t.cars.some(c=>c.fault))return 'busy'
 if(!t.kwh)return 'power'
 if(t.area&&!t.resume)t.resume={x:t.x,y:t.y,a:t.a}
 delete t.help
 wormHome(t)
 return ''
}
export function mappingCommand(w,a){
 const err=order(w,a)
 if(!err)w.span=null
 return err
}
function available(w,q){
 return w.mapping.tenders?.some(t=>t.job?.id===q.id&&t.job.kind==='lead'||
  !tenderOffer(w,{...t,job:null,parts:T.parts},q,'lead',obstacles(w,t.id)))
}

export function mappingLoads(w,load){
 if(!w.mapping)return
 if(w.mapping.feeds||w.mapping.laser)feedLoads(w,load)
 for(const t of units(w.mapping))if((t.phase==='charge'||t.phase==='idle')&&Math.hypot(t.x,t.y)<=CHARGER.radius){
  const idle=t.cars?t.cars.length*heater(w.temp,W.surface,W.inside):t.sleep?pillarSleep(w.temp):P.awake
  load('mapCharge'+t.id,'heavyCharge',(t.kwh<capacity(t)?CHARGER.watts:idle)/1000)
 }
}

function sweep(t,leg,avoid,reserved){
 const d=Math.hypot(leg.x-t.x,leg.y-t.y)
 if(!d&&leg.mast!==1)return true
 const count=Math.max(1,Math.ceil(d/.2)),r=leg.mast===1?pillarRadius(t,1):radius(t)
 const path=[]
 for(let i=1;i<=count;i++){
  const x=t.x+(leg.x-t.x)*i/count,y=t.y+(leg.y-t.y)*i/count
  for(const p of t.cars?carPoses({...t,x,y}):[{x,y}]){
   if(avoid.some(o=>near(p.x,p.y,o,r+o.r)))return false
   path.push({x:p.x,y:p.y,r})
  }
 }
 reserved.push(...path)
 return true
}

// An interval can be discarded and recalculated at mechanical resolution.
// Plan against private state and commit its changes only at the boundary.
export function mappingInterval(w,s,until){
 const m=w.mapping,states=s.mapping=[],reserved=[]
 const extra=m.feeds||m.laser?feedInterval(w,s,until):{}
 const plans=[],tenders=m.tenders||[]
 const claimed=new Set(tenders.filter(t=>t.job).map(t=>t.job.id))
 if(w.equipment.groundCars>0)until(1/30)
 for(const unit of [...tenders,...m.worms,...m.pillars]){
  const t={...unit}
  // Another machine's command can end a saved span before its boundary.
  // Carry the elapsed time without editing the committed leg mid-span.
  if(t.elapsed){
   if(t.leg)t.leg={...t.leg,seconds:t.leg.seconds-t.elapsed}
   delete t.elapsed
  }
  if(t.phase==='wait'&&t.why==='traffic'){
   t.phase=t.traffic
   t.why=''
   delete t.traffic
  }
  const avoid=obstacles(w,t.id)
  const stop=tenderStop(plans,t)||t.rack&&tenderStop(tenders,t)
  if(t.mend)until(t.mend.seconds)
  let {leg,watts,solar}=stop||t.mend?{leg:null,watts:stop==='jump'?0:t.cars?W.head+(t.cars.length-1)*W.board:P.awake,solar:0}:
   t.rack?tenderInterval(w,t,until,avoid,claimed):
   t.cars?wormInterval(w,t,avoid):pillarInterval(w,t,until,avoid)
  if(t.rack)plans.push(t)
  if(leg&&!sweep(t,leg,avoid.concat(reserved),reserved)){
   t.traffic=t.phase
   t.phase='wait'
   t.why='traffic'
   leg=null
   watts=t.cars?W.head+(t.cars.length-1)*W.board:P.awake
  }
  if(leg)until(leg.seconds)
  const l=s.rates?.loads?.find(a=>a.id==='mapCharge'+t.id)
  const kw=stop==='jump'?T.jump:batteryKW((l?1000*l.kw*l.fraction:0)+solar+(extra[t.id]||0)-watts),cap=capacity(t)
  if(kw>0&&t.kwh<cap)until((cap-t.kwh)*3600/kw)
  if(kw<0&&t.kwh>0)until(-t.kwh*3600/kw)
  if(t.phase==='charge'&&t.kwh>=cap)until(1/30)
  const {id,x,y,kwh,metres,used}=unit
  const set={}
  for(const k in t)if(t[k]!==unit[k])set[k]=t[k]
  const remove=Object.keys(unit).filter(k=>!(k in t))
  const state={id,x,y,kwh,metres,used,mast:unit.mast||0,kw,cap,watts,leg,set,remove,elapsed:unit.elapsed||0}
  if(stop)state.stop=stop
  const wear=wearInterval(w,t,leg,until)
  if(wear)state.wear=wear
  states.push(state)
 }
 if(w.heavy?.length)s.mapHeavy=w.heavy.filter(t=>t.ready&&t.metres!=null).map(({id,x,y,a,metres})=>({id,x,y,a,metres}))
}
function protectHeavy(w,s){
 const cars=bodies(w.mapping)
 for(const q of s.mapHeavy){
  const t=w.heavy.find(p=>p.id===q.id)
  if(!t||t.x===q.x&&t.y===q.y&&t.a===q.a)continue
  if(cars.some(p=>heavyContact({heavy:[t]},p.x,p.y,p.r)))Object.assign(t,q,{v:0})
 }
}
export function protectWalker(w,s){
 const p=w.crew?.eva,q=s.crew.eva
 if(p?.phase==='outside'&&q&&mappingContact(w,p.x,p.y,.46,q)){
  Object.assign(p,{x:q.x,y:q.y,z:q.z,distance:q.distance,route:[],move:{x:0,y:0},auto:''})
  if(q.trail)p.trail=q.trail
 }
}
export function mappingStep(w,s,dt,end,event=()=>{}){
 if(s.feeds||s.beam)feedStep(w,s,dt,end)
 const all=units(w.mapping),done=[]
 for(const o of s.mapping){
  const t=all.find(p=>p.id===o.id)
  const {leg}=o
  t.kwh=clamp(o.kwh+o.kw*dt/3600,0,o.cap)
  t.used=o.used+Math.min(o.watts*dt/3.6e6/DISCHARGE_EFF,o.kwh+Math.max(0,o.kw)*dt/3600)
  const finish=leg&&dt>=leg.seconds-1e-8
  if(leg){
   if(t.leg&&!end)t.elapsed=o.elapsed+dt
   if(end)delete t.elapsed
   const u=finish?1:dt/leg.seconds,dx=leg.x-o.x,dy=leg.y-o.y
   t.x=finish?leg.x:o.x+dx*u
   t.y=finish?leg.y:o.y+dy*u
   if(dx||dy)t.a=leg.reverse?leg.a:Math.atan2(dy,dx)
   t.metres=o.metres+Math.hypot(dx,dy)*u
   if(leg.mast!=null)t.mast=finish?leg.mast:o.mast+(leg.mast-o.mast)*u
  }
  if(!end){
   wearStep(w,t,o,dt,false)
   continue
  }
  Object.assign(t,o.set)
  for(const k of o.remove)delete t[k]
  if(leg)t.leg=finish?null:{...leg,seconds:leg.seconds-dt}
  const failed=wearStep(w,t,o,dt,true)
  done.push([t,finish&&!failed?leg:null,o.stop])
 }
 if(!end)return
 while(w.equipment.groundCars>=1)cars(w)
 if(end&&s.mapHeavy)protectHeavy(w,s)
 // Every radio test sees the same end-of-interval positions.
 for(const [t,leg,stop] of done){
  if(t.mend){
   mendStep(w,t,dt)
   continue
  }
  if(stop||t.phase==='hold')continue
  if(t.rack)tenderEnd(w,t,leg,event)
  else if(t.cars)wormEnd(w,t,leg,event,leg?.k!=null||leg?.lead?obstacles(w,t.id,t.help):null)
  else pillarEnd(w,t,leg,event)
  if(!t.kwh&&t.phase!=='charge'&&t.phase!=='idle'&&t.phase!=='watch'){
   if(t.cars&&t.why!=='power'){
    t.after??=t.phase
    t.reason??=t.why
   }
   t.phase='blocked'
   t.why='power'
  }
  if(t.cars&&['idle','charge'].includes(t.phase)&&Math.hypot(t.x,t.y)<=CHARGER.radius){
   while(t.cars.length>t.target){
    const kwh=t.kwh*W.cell/wormPack(t)
    w.mapping.stock.push({...t.cars.pop(),kwh})
    t.kwh=Math.min(wormPack(t),t.kwh-kwh)
   }
  }
 }
 for(const q of w.mapping.worms)if(q.cars[0].fault&&!available(w,q))recruit(w,q)
}
export function mappingReport(w){
 const m=w.mapping
 if(!m)return {worms:[],pillars:[],areas:[],news:[],left:[]}
 const tenders=m.tenders||[]
 const offer=(q,kind)=>{
  let reason='tender'
  for(const t of tenders)if(t!==q){
   const why=tenderOffer(w,t,q,kind,obstacles(w,t.id))
   if(!why)return ''
   if(reason==='tender'||reason==='busy')reason=why
  }
  return reason
 }
 function status(t){
  const fault=t.cars?t.cars.find(c=>c.fault)?.fault||'':t.fault
  const jumpWhy=t.kwh?'busy':offer(t,'jump')
  const baseWhy=t.cars?'busy':mendReason(w,t)
  const mendWhy=!fault?'busy':!baseWhy?'':t.cars&&!t.cars[0].fault?'busy':offer(t,t.cars?'lead':'mend')
  const info={id:t.id,x:t.x,y:t.y,a:t.a,phase:t.phase,why:t.why,kwh:t.kwh,pack:capacity(t),
   fault,metres:t.metres,used:t.used,canJump:!jumpWhy,jumpWhy,canMend:!mendWhy,mendWhy,
   canBaseMend:!baseWhy,baseWhy}
  if(t.cars){
   const n=t.cars.length,attachWhy=n>=t.target||fault?'busy':offer(t,'attach')
   return {...info,cars:carPoses(t).map((p,i)=>({...p,id:t.cars[i].id,fault:t.cars[i].fault})),
    lane:t.lane,area:t.area,target:t.target,length:(n-1)*W.gap,mass:wormMass(n),hanging:hanging(n),
    canAttach:!attachWhy,attachWhy,help:t.help??null}
  }
  if(t.rack)return {...info,mass:tenderMass(t),parts:t.parts,rack:structuredClone(t.rack),
   job:structuredClone(t.job),post:{...t.post}}
  return {...info,mast:t.mast,awake:pillarAwake(w,t),night:t.night,next:t.next,size:t.size??P.height,
   mass:pillarSpec(t.size).mass,radius:radius(t)}
 }
 return {worms:m.worms.map(status),pillars:m.pillars.map(status),tenders:tenders.map(status),
  spares:w.spares,stock:structuredClone(m.stock||[]),boxes:w.equipment.groundCars||0,
  areas:m.areas.map(a=>({...a,lanes:structuredClone(a.lanes),known:a.t==null?coverage(w,a):a.known})),
  left:m.left.map(c=>{
   const pickWhy=offer(c,'pick')
   return {...c,canPick:!pickWhy,pickWhy}
  }),news:structuredClone(m.news)}
}
