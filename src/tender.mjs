import {CHARGE_EFF,DISCHARGE_EFF} from './rover.mjs'
import {ground} from './terrain.mjs'
import {roughSoil} from './rough.mjs'
import {CHARGER,PILLAR as P,TENDER as T,WORM as W} from './mapping-spec.mjs'
import {look,feel} from './mapping-record.mjs'
import {mappedClear,mappedRoute} from './mapping-route.mjs'
import {wormGrip,carPoses,wormPack} from './worm.mjs'
import {pillarRadius} from './pillar.mjs'
import {mended} from './mapping-fault.mjs'
import {mendFeed} from './mapping-feed.mjs'

const base=p=>Math.hypot(p.x,p.y)<=CHARGER.radius
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const ready=c=>!c.fault&&!c.lead
const units=m=>[...m.worms,...m.pillars,...m.tenders]
const size=c=>c.lead?W.mass:W.tail+W.hose
const slots=t=>t.rack.reduce((n,c)=>n+Math.ceil(size(c)/(W.tail+W.hose)),0)
const pack=q=>q.cars?wormPack(q):T.pack
const low=T.pack*.2
const repair=k=>k==='lead'||k==='mend'||k==='fix'||k==='line'
const tail=q=>carPoses(q).at(-1)
const extra=q=>tail({...q,cars:q.cars.concat({})})
const need=q=>Math.max(0,(q.target??W.cars)-q.cars.length)
export const tenderMass=t=>T.mass+t.parts+t.rack.reduce((kg,c)=>kg+size(c),0)+(t.fabricate?W.tail+W.hose:0)

export function newTender(id,x,y){
 return {id,x,y,a:0,home:{x,y},post:{x,y},phase:'idle',kwh:T.pack,inside:P.inside,parts:0,rack:[],
  job:null,path:[],leg:null,used:0,metres:0,why:'',fault:'',scan:true}
}

function road(w,t,p,avoid){
 // The marked charging apron can be used before the first ground survey.
 const apron=base(t)&&base(p)
 const opt={...T,unknown:apron,turn:0,avoid}
 if(!mappedClear(w,p,p,opt))return null
 // The measured access strip and the first row often meet at a right
 // angle. Split there before the bounded grid search runs out of cells.
 if(distance(t,p)>30&&!mappedClear(w,t,p,opt)){
  const bends=w.mapping.worms.map(q=>q.via).filter(Boolean)
  const cost=q=>distance(t,q)+distance(p,q)
  for(const q of bends.sort((a,b)=>cost(a)-cost(b))){
   if(distance(t,q)<3||distance(q,p)<3||!mappedClear(w,q,q,opt))continue
   const first=mappedRoute(w,t,q,opt)
   const rest=first&&mappedRoute(w,q,p,opt)
   if(rest)return first.concat(rest)
  }
 }
 const path=mappedRoute(w,t,p,opt)
 return apron&&path?.some(([x,y])=>!base({x,y}))?null:path
}

export function tenderCommand(w,t,a,avoid=[]){
 if(a.do!=='post'&&a.do!=='home')return 'invalid'
 if(t.fault||t.phase==='work')return 'busy'
 if(!t.kwh)return 'power'
 const home=a.do==='home',p=home?t.home:{x:a.x,y:a.y}
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y))return 'invalid'
 const path=road(w,t,p,avoid)
 if(!path)return 'route'
 t.post=p
 if(home||!t.job){
  t.phase=home?'home':'post'
  t.job=t.leg=null
  t.path=path
  t.why=''
  delete t.elapsed
  delete t.hold
  delete t.traffic
 }
 return ''
}

// The tool reaches outward from the chassis. A raised pillar is serviced
// between its outriggers, while the wheels stay outside their swept disc.
function approach(w,t,q,kind,avoid){
 if(kind==='fix')return []
 const attach=kind==='attach',p=attach?extra(q):q
 if(attach&&!mappedClear(w,p,p,{...W,avoid}))return null
 const r=q.mast!=null?pillarRadius(q):q.rack?T.half:.33
 const far=Math.max(T.arm,T.half+r+.08),d=distance(t,p)
 if(d>=T.half+r&&d<=far)return []
 const start=Math.atan2(t.y-p.y,t.x-p.x)
 for(const i of [0,1,-1,2,-2,3,-3,4]){
  const a=start+i*Math.PI/4
  const path=road(w,t,{x:p.x+(far-.04)*Math.cos(a),y:p.y+(far-.04)*Math.sin(a)},avoid)
  if(path)return path
 }
 return null
}

function supply(w,t,q,kind,store=false){
 if(repair(kind)&&t.parts+(store?w.spares:0)<T.parts)return 'spares'
 if(kind==='attach'&&!t.rack.some(ready)&&!(store&&w.mapping.stock.some(ready)))return 'missing'
 if(kind==='pick'&&slots(t)+(q.lead?3:1)>T.slots)return 'space'
 if(kind==='jump'){
  const amount=.25*pack(q)-q.kwh
  if(t.kwh<low+amount*(1/CHARGE_EFF+T.awake/(1000*T.jump))/DISCHARGE_EFF)return 'power'
 }
 return ''
}

export function tenderOffer(w,t,q,kind,avoid=[]){
 if(t.id===q.id||t.fault||t.fabricate||t.phase==='hold'||t.job&&t.job.id!==q.id||q.mend||
  w.mapping.tenders.some(p=>p.id!==t.id&&p.job?.id===q.id))return 'busy'
 if(!t.kwh)return 'power'
 const why=supply(w,t,q,kind,true)
 return why||(approach(w,t,q,kind,avoid)?'':'route')
}

export function tenderStop(plans,q){
 for(const t of plans){
  if(t.job?.id!==q.id||t.fault||!t.kwh)continue
  const k=t.job.kind
  if(t.phase==='work'&&k!=='pick'&&k!=='fix')return k
  if(t.phase==='service'&&(k==='attach'||k==='mend')&&distance(t,k==='attach'?tail(q):q)<=3)return k
 }
 return ''
}

function choices(w,t,claimed){
 const m=w.mapping,list=[]
 function add(q,kind,rank){
  if((claimed.has(q.id)&&t.job?.id!==q.id)||q.mend)return
  const d=kind==='fix'?0:distance(t,kind==='attach'?tail(q):q)
  list.push({q,kind,rank,d})
 }
 for(const q of units(m))if(t.id!==q.id){
  if(q.cars?.[0].fault)add(q,'lead',1)
  else if(!q.kwh)add(q,'jump',2)
  else if(q.fault)add(q,'mend',3)
  else if(q.cars&&need(q)&&!q.cars.some(c=>c.fault))add(q,'attach',4)
 }
 for(const q of t.rack)if(q.fault)add(q,'fix',5)
 for(const q of m.left)add(q,'pick',6)
 for(const f of m.feeds||[])if(f.auto&&f.call&&f.open)add(f.call,'line',f.call.rank)
 return list.sort((a,b)=>a.rank-b.rank||a.d-b.d)
}

function stockNeed(m){
 let n=0
 for(const q of m.worms)n+=need(q)
 for(const t of m.tenders)n-=t.rack.filter(ready).length
 return n
}
function reload(w,t){
 if(t.parts<T.stock&&w.spares>0||t.rack.some(c=>c.lead&&!c.fault))return true
 const m=w.mapping,n=stockNeed(m)
 return n<0?t.rack.some(ready):n>0&&slots(t)<T.slots&&m.stock.some(ready)
}
function stores(w,t){
 const m=w.mapping
 const kg=Math.min(T.stock-t.parts,w.spares)
 if(kg>0){
  w.spares-=kg
  t.parts+=kg
  w.fixedRev=-1
 }
 let n=stockNeed(m)
 for(let i=t.rack.length-1;i>=0;i--){
  const c=t.rack[i]
  if(c.fault||!c.lead&&n>=0)continue
  m.stock.push(t.rack.splice(i,1)[0])
  if(!c.lead)n++
 }
 for(;n>0&&slots(t)<T.slots;n--){
  const i=m.stock.findIndex(ready)
  if(i<0)break
  t.rack.push(m.stock.splice(i,1)[0])
 }
}

function work(t,q,kind){
 t.phase='work'
 const seconds=kind==='jump'?(.25*pack(q)-q.kwh)*3600/T.jump:
  kind==='attach'?T.attach:kind==='pick'?T.pick:T.repair
 const watts=T.awake+(kind==='jump'?1000*T.jump/CHARGE_EFF:T.work)
 return {x:t.x,y:t.y,seconds,watts,kind,id:q.id}
}

function stop(t,why){
 t.phase='blocked'
 t.why=why
 t.path=[]
 t.job=t.leg=null
 return null
}
function travel(w,t){
 const [x,y]=t.path[0],d=Math.hypot(x-t.x,y-t.y)
 const grade=Math.atan2(ground(x,y,w)-ground(t.x,t.y,w),d)
 const soil=roughSoil(w.terrain.rough,t.x,t.y)
 const slip=wormGrip([{mass:tenderMass(t),n:T.n,grade,soil}],T.D,T.b)
 if(Math.abs(grade)>T.grade||slip==null||slip>=1)return stop(t,'route')
 const watts=T.awake+4+13*Math.max(0,Math.sin(grade)/Math.sin(T.grade))
 return {x,y,seconds:d/T.speed,from:{x:t.x,y:t.y,a:t.a},watts,slip}
}
function park(w,t,avoid,home){
 t.job=null
 if(home&&base(t)){
  t.phase=t.kwh<T.pack&&!t.fault?'charge':'idle'
  t.path=[]
  return null
 }
 const goal=home?t.home:t.post
 if(distance(t,goal)<1e-8){
  t.phase='idle'
  t.path=[]
  return null
 }
 const phase=home?'home':'post'
 if(t.phase!==phase||!t.path.length||!mappedClear(w,t,t.path[0],{...T,avoid})){
  const path=road(w,t,goal,avoid)
  if(!path)return stop(t,'route')
  t.path=path
 }
 t.phase=phase
 return travel(w,t)
}

function task(w,t,avoid,claimed){
 if(t.phase==='hold'||t.mend)return null
 if(t.job?.kind==='line'&&!w.mapping.feeds?.some(f=>f.id===t.job.id&&f.open&&f.auto&&f.call)){
  t.job=t.leg=null
  t.path=[]
  t.phase='idle'
 }
 // A partial charge must not dispatch the receiver while still plugged in.
 if(w.mapping.tenders.some(p=>p.job?.id===t.id&&p.job.kind==='jump'&&p.phase==='work'))return null
 if(!t.kwh){
  stop(t,'power')
  if(base(t))t.phase='charge'
  return null
 }
 if(t.fault){
  if(t.fault==='wheel')return stop(t,t.fault)
  t.why=t.fault
  if(t.phase==='home'&&t.leg)return t.leg
  t.leg=null
  return park(w,t,avoid,true)
 }
 if(t.leg){
  if(!t.leg.from||mappedClear(w,t,t.leg,{...T,avoid}))return t.leg
  t.leg=null
  t.path=[]
 }
 if(t.scan)return {x:t.x,y:t.y,seconds:1/30,scan:true}
 if(t.fabricate){
  t.phase='work'
  return {x:t.x,y:t.y,seconds:t.fabricate,watts:T.awake+T.work,kind:'assemble'}
 }
 const m=w.mapping
 if(base(t)&&reload(w,t))return {x:t.x,y:t.y,seconds:1/30,load:true}
 if(t.phase==='charge'&&t.kwh<T.pack)return null
 t.why=''
 if(t.phase==='home'||t.kwh<=low)return park(w,t,avoid,true)
 let refill=t.parts<T.parts&&w.spares>0
 for(const {q,kind} of choices(w,t,claimed)){
  const missing=supply(w,t,q,kind)
  if(missing){
   if(missing==='spares'||missing==='power'||missing==='missing'&&m.stock.some(ready))refill=true
   if(!t.why||t.why==='missing')t.why=missing
   continue
  }
  let path
  if(t.job?.id===q.id&&t.job.kind===kind&&t.path.length&&mappedClear(w,t,t.path[0],{...T,avoid})){
   const [x,y]=t.path.at(-1)
   if(distance({x,y},kind==='attach'?extra(q):q)<3)path=t.path
  }
  path??=approach(w,t,q,kind,avoid)
  if(!path){
   if(!t.why||t.why==='missing')t.why='route'
   continue
  }
  t.why=''
  claimed.add(q.id)
  t.job={id:q.id,kind}
  t.path=path
  t.phase='service'
  return path.length?travel(w,t):work(t,q,kind)
 }
 return park(w,t,avoid,refill||t.rack.some(c=>c.lead&&!c.fault)||stockNeed(m)<0&&t.rack.some(ready))
}

export function tenderInterval(w,t,until,avoid=[],claimed=new Set(w.mapping.tenders.map(p=>p.job?.id))){
 const old=t.job?.id
 const leg=task(w,t,avoid,claimed)
 if(old!=null&&t.job?.id!==old)claimed.delete(old)
 const watts=leg?.watts??T.awake
 if(!base(t)&&t.kwh>low&&t.phase!=='home')until((t.kwh-low)*3.6e6*DISCHARGE_EFF/watts)
 return {leg,watts,solar:0}
}
function scan(w,t,leg){
 const {id:by,x,y}=t
 look(w,{x,y,by,height:W.height,detail:W.detail,rays:W.rays})
 if(leg.from)feel(w,x,y,{by,slip:leg.slip,firm:roughSoil(w.terrain.rough,x,y).f})
}
export function tenderEnd(w,t,leg){
 if(t.phase==='charge'&&t.kwh>=T.pack)t.phase='idle'
 if(!leg)return
 if(leg.scan||leg.from){
  if(t.fault!=='eye')scan(w,t,leg)
  t.scan=false
  if(leg.from)t.path=t.path.slice(1)
  if(leg.scan&&base(t))stores(w,t)
  return
 }
 if(leg.load)return stores(w,t)
 const m=w.mapping,{kind,id}=leg
 t.phase=distance(t,t.post)<1e-8?'idle':'post'
 t.job=null
 if(kind==='assemble'){
  delete t.fabricate
  m.stock.push({id:'local'+m.next++,fault:'',kwh:0,local:3})
  w.fixedRev=-1
  return
 }
 const q=units(m).find(p=>p.id===id)
 if(kind==='line'){
  const f=m.feeds.find(p=>p.id===id)
  if(f?.open&&f.auto&&f.call&&t.parts>=T.parts&&distance(t,f.fault)<=T.arm+.001){
   t.parts-=T.parts
   mendFeed(w,f)
  }
  return
 }
 if(kind==='pick'){
  const i=m.left.findIndex(p=>p.id===id)
  if(i<0)return
  const c=m.left.splice(i,1)[0]
  t.rack.push({id,fault:c.fault||'fault',serial:c.serial??0,kwh:c.kwh??0,...(c.lead?{lead:true}:{})})
  scan(w,t,leg)
 }else if(kind==='fix'){
  const c=t.rack.find(p=>p.id===id)
  if(!c?.fault)return
  c.fault=''
  c.serial=(c.serial??0)+1
  c.metres=0
  t.parts-=T.parts
 }else if(q){
  if(kind==='attach'){
   const i=t.rack.findIndex(ready)
   if(i<0||!need(q)||q.cars.some(c=>c.fault))return
   const {kwh,...car}=t.rack.splice(i,1)[0]
   q.cars.push(car)
   q.kwh=Math.min(wormPack(q),q.kwh+(kwh??0))
  }else if(kind==='jump'||q.fault||q.cars?.[0].fault){
   if(repair(kind))t.parts-=T.parts
   mended(w,q,kind)
  }
 }
}
