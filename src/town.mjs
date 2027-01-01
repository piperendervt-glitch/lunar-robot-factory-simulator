// One work order at a time on the same hoist, furnace and collector
// as the line crew. Keep the staged, on-board and installed masses separate.
import {towerStage,towerProof,clearJib} from './tower-erection.mjs'
import {liftPose,certified,rigQuote,finishRig,stationReach,packMembers,foundationTest,rigTest} from './erection.mjs'
import {craneShare} from './crane-help.mjs'
import {capacity,vehicle} from './rover.mjs'
import {lead,others} from './site-lead.mjs'
import {loadTrain} from './driver-load.mjs'
import {headKg} from './driver-profile.mjs'
import {architectureQuote,installArchitecture,shelter} from './architecture.mjs'
import {habitatQuote,finishHabitat} from './habitat.mjs'
import {crewFree,collectorFree} from './line-build.mjs'
import {armTime,dock,docked} from './realism.mjs'
import {E_SINTER,SOIL} from './physics.mjs'
import {metalMass} from './metallurgy.mjs'
import {takeCores} from './steel.mjs'
import {available,efficiency,serviceTravel} from './reliability.mjs'
import {freight,footprint} from './supply.mjs'
import {countChips,electronicKeys,takeChip} from './chip-store.mjs'
import {townBlocked} from './town-space.mjs'
import {quarter} from './building-space.mjs'
import {gunKg,siteRunning,deployTools,excavationQuote,beginSite,moveSkip} from './site-work.mjs'
import {rock} from './deep.mjs'
import {surveyed} from './lola.mjs'
import {landerWall} from './traverse.mjs'
import {yardKinds,yardStand,crewQuote,placeMember,liftMember,abandon,register} from './yard-build.mjs'
import {yardOf} from './yards.mjs'
import {issue,receive} from './sim.mjs'
import {takeSections,acceptHeavy} from './heavy-build.mjs'

export const habKinds=['pod','tunnel','lock']
export function advanceDraft(w,p){
 const a=p.kind==='blueprint'?w.blueprints[p.index]?.pieces:null
 const span=a?.length?2+Math.max(...a.map(v=>v.x))-Math.min(...a.map(v=>v.x)):2
 const [dx,dy]=quarter(span*p.nx,0,p.rot)
 p.x+=dx;p.y+=dy
}
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const townStock=(w,k)=>k==='feed'?w.feed-w.packedFeed:k==='tailings'?w.tailings:
 Object.hasOwn(w.metal.stock,k)?w.metal.stock[k]:w.equipment[k]
const mass=parts=>Object.entries(parts).reduce((s,[k,n])=>s+n*(metalMass[k]||freight[k]?.mass||1),0)
// In the factory the room crate opens into a folded bladder and a set
// of supports. Rigid items must fit into one bin. The arm rides outside it.
function packHabitat(parts,capacity){
 const loads=[]
 function pack(kg,volume,earth){
  let load=loads.find(l=>l.kg+kg<=capacity&&l.volume+volume<=.25)
  if(!load){load={kg:0,volume:0,earth:0};loads.push(load)}
  load.kg+=kg;load.volume+=volume
  if(earth)load.earth+=kg
 }
 for(const [k,n] of Object.entries(parts)){
  if(k==='earthPod'){pack(100,.16,true);pack(50,.08,true)}
  else if(k==='feed'||metalMass[k]){
   const kg=n*(metalMass[k]||1)
   const count=Math.ceil(kg/Math.max(1,capacity))
   for(let i=0;i<count;i++)pack(kg/count,kg/count/SOIL.rho,false)
  }else pack(n*freight[k].mass,n*freight[k].volume,true)
 }
 return loads
}
function storageQuote(w,p){
 const store=w.chipStore,out=p.kind==='retrieve'
 const parts={processor:p.processor??0,precision:p.precision??0}
 const empty=!parts.processor&&!parts.precision
 const err=empty||Object.values(parts).some(n=>!Number.isInteger(n)||n<0||n>64)||
  parts.processor*freight.processor.volume+parts.precision*freight.precision.volume>.25?'range':
  !out&&!shelter(w,p)?.hangar||store.vault.length&&dist(p,store)>.01?'site':
  out&&electronicKeys.some(k=>parts[k]>countChips(store.vault,k))?'stock':''
 return {err,parts,seconds:4}
}
function patchQuote(w,p){
 const h=w.habitats.find(a=>a.x===p.x&&a.y===p.y)
 if(p.kind==='deliverSeals')return {parts:{seal:2},seconds:4,err:!h||h.broken||h.use!=='shop'?'site':h.blanks?'stock':''}
 return {parts:{earthPatch:1},seconds:4,err:!h||h.broken?'site':h.patch||h.pressing?'stock':''}
}
// Stand next to the bay, even when the centre is an uninflated envelope.
// The crew works from the perimeter. Do not drive through completed bays.
export function townStand(w,b,reachable){
 if(b.plan)return yardStand(w,b)
 const sides=b.access==null?[[0,2],[2,0],[-2,0],[0,-2]]:[quarter(0,-2,b.access)]
 for(const [dx,dy] of sides){
  const p={x:b.x+dx,y:b.y+dy}
  // A completed bay can have an open centre but no second exit.
  // Keep transfer and crane stands outside that neighbouring footprint.
  if(b.grip&&w.buildings.some(a=>a.x===p.x&&a.y===p.y&&!a.level))continue
  if((!b.grip||stationReach(w,b,p).ok)&&surveyed(p.x,p.y)&&!landerWall(p.x,p.y)&&!townBlocked(w,p.x,p.y,.7)&&!w.landers.some(l=>dist(p,l)<footprint(l.tier)+.8)&&
   !others(w).some(r=>dist(r,p)<1.42)&&(!reachable||reachable(p)))return p
 }
}
export function townQuote(w,p,delivery){
 const rig=p?.kind==='rig'
 if(rig&&w.workshop)p={...p,x:w.workshop.x,y:w.workshop.y}
 const frame=yardKinds.includes(p?.kind)
 // An order for an existing yard names its frame, not a place on the map.
 if(frame&&p.kind!=='yard'){
  const y=yardOf(w,p.id),c=y?.cells.find(c=>c.id===p.id)
  if(!c)return {err:'missing'}
  p={...p,x:y.x+c.x,y:y.y+c.y}
 }
 if(!p||![p.x,p.y].every(Number.isInteger)||!surveyed(p.x,p.y))return {err:'range'}
 const {kind,x,y}=p,hab=habKinds.includes(kind),transfer=['stow','retrieve'].includes(kind)
 const patch=kind==='resupplyPatch'||kind==='deliverSeals',probe=kind==='probe'
 const carrier=w.metal.builders[Array.from({length:w.equipment.builder},(_,i)=>i).find(i=>crewFree(w,i))]?.mass||60
 const q=delivery??(rig?rigQuote(w,p):frame?crewQuote(w,p,vehicle(lead(w)).cap-carrier):probe?{parts:{earthBorer:1},seconds:6,err:townBlocked(w,x,y,1)||dist(dock,p)>95?'site':''}:
  hab?habitatQuote(w,p):patch?patchQuote(w,p):transfer?storageQuote(w,p):architectureQuote(w,p))
 if(!q.parts)return q
 if(q.method)excavationQuote(w,q,p)
 if(q.shell==='iron'&&(!w.equipment.ebm||w.metal.job?.steps.some(s=>s.stage==='print')))q.err||='ebm'
 const assigned=delivery?.who??-1
 const who=Array.from({length:w.equipment.builder},(_,i)=>i).find(i=>(assigned===-1||i===assigned)&&crewFree(w,i))
 const builderKg=w.metal.builders[who]?.mass||60
 const kg=frame?q.kg:mass(q.parts),bays=[]
 if(rig){
  if(q.err&&!Number.isFinite(q.z))return {...q,incomplete:true}
  bays.push({x,y,z:q.z,feet:q.feet,bearing:q.bearing,kg,seconds:q.seconds,grip:q.grip,
   loads:[{kg,earth:(q.parts.jackKit||0)*freight.jackKit.mass,volume:kg/1500}]})
 }else if(frame)bays.push(...q.bays||[])
 else if(transfer){
  const door=w.buildings.find(a=>a.kind==='door'&&!a.level&&!a.broken&&a.x===x&&a.y===y)||
   w.habitats.find(a=>a.use==='store'&&a.method&&!a.broken&&a.x===x&&a.y===y)
  if(!door)q.err||='site'
  bays.push({x,y,seconds:q.seconds+(door?.method?4:0),kg,access:door?.method?undefined:door?.rot})
 }else if(delivery){
  const loads=[],crate=q.track??q.parts
  if(q.run){
   bays.push(...q.run)
   q.seconds+=q.run.reduce((s,b)=>s+b.seconds,0)
  }
  for(const [k,n] of Object.entries(crate)){
   if(Object.hasOwn(w.metal.stock,k)){
    const m=n*metalMass[k],count=Math.ceil(m/Math.max(1,vehicle(lead(w)).cap-builderKg))
    for(let i=0;i<count;i++)loads.push({kg:m/count,volume:m/count/SOIL.rho,earth:0})
   }else for(let i=0;i<n;i++)loads.push({kg:freight[k].mass,volume:freight[k].volume,earth:freight[k].mass})
  }
  bays.push({x,y,seconds:12,kg:mass(crate),loads})
 }else if(hab||patch||probe){
  const loads=packHabitat(q.parts,vehicle(lead(w)).cap-builderKg)
  if(q.shell==='iron')loads.unshift({kg:gunKg,volume:.04,earth:0,gun:true})
  bays.push({x,y,seconds:q.seconds,kg,loads})
 }
 else{
  const map=new Map()
  for(const piece of q.pieces||[]){
   const key=piece.x+','+piece.y
   if(!map.has(key)){
    const b={x:piece.x,y:piece.y,z:piece.z-3*piece.level,rot:p.rot||0,pieces:[],kg:0,seconds:0}
    map.set(key,b);bays.push(b)
   }
   const b=map.get(key)
   b.kg+=piece.kg;b.seconds+=piece.seconds;b.pieces.push(piece)
  }
 }
 const room=vehicle(lead(w)).cap-builderKg
 let trips=0,travel=0
 if(q.pieces&&!delivery&&!frame)for(const b of bays){
  b.progressive=true
  b.loads=packMembers(b,room,w.workshop?.mill)
  // Total hoist energy sums over all the pieces. Check the hook rating
  // against each individual pick, including the separate cover buckets.
  for(const part of b.pieces)if(part.crane!=null){
   const tower=w.buildings.find(c=>c.id===part.crane)
   if(!tower||Math.max(part.batch.kg,Math.min(part.batch.cover,10))>(tower.rating??24))q.err||='overload'
  }
  if(b.pieces.some(piece=>!['base','pile','floor','ramp'].includes(piece.kind)&&piece.crane==null)){
   b.requiresRig=true
   const s=w.workshop
   if(!certified(s))q.err||='rig'
   else if(s.away)q.err||='busy'
   else if(b.pieces.some(p=>p.stages)&&!s.mill)q.err||='mill'
   else if(b.pieces.some(p=>p.stages&&!clearJib(w,p)))q.err||='jib'
   else if(b.pieces.some(p=>p.stages&&!towerProof(p.kg).ok))q.err||='overload'
   else if(s.mobile>room)q.err||='builder'
   else if(b.grip>s.rating||!rigTest(s,b.grip).ok)q.err||='overload'
   else if(!foundationTest(w,b,s.mobile+b.grip).ok)q.err||='grade'
   else{
    const stop=townStand(w,s),dest=townStand(w,b)
    if(!stop||!dest)q.err||='route'
    else{
     travel+=3*dist(stop,dest)+dist(stop,dock)-dist(dest,dock)
     trips++
     q.seconds+=48
    }
   }
  }
 }
 for(const b of bays){
  const n=b.loads?.length||Math.ceil(b.kg/Math.max(1,vehicle(lead(w)).cap-builderKg))
  if(b.loads?.some(l=>l.kg+builderKg>vehicle(lead(w)).cap||l.volume>.25))q.err||='builder'
  const point=townStand(w,b)
  for(const l of b.loads||[])if(l.beams||l.pairs){
   const stop=w.workshop&&townStand(w,w.workshop)
   if(!stop||!point)q.err||='route'
   else travel+=dist(dock,stop)+dist(stop,point)-dist(dock,point)
   q.seconds+=8*((l.beams||0)+(l.pairs||0))
  }
  if(!surveyed(b.x,b.y))q.err||='range'
  if(!point)q.err||='route'
  trips+=n
  travel+=2*dist(dock,point||b)*n
  if(!transfer&&(w.order&&dist(w.order,b)<footprint(w.order.tier)+1.42||
     others(w).some(r=>Math.abs(r.x-b.x)<1.58&&Math.abs(r.y-b.y)<1.58)))q.err||='site'
 }
 const missing=Object.entries(q.parts).filter(([k,n])=>!(townStock(w,k)+1e-9>=n)).map(([k])=>k)
 if(kind==='retrieve')missing.length=0
 const joules=(q.parts.feed||0)*E_SINTER
 const hauls=q.dig&&!p.outlet?Math.ceil(q.dig.spoil/Math.max(1,Math.min(140,vehicle(lead(w)).cap-builderKg))):0
 const weld=q.shell==='iron'?(q.kind==='pod'?24:18)*q.mm*60:0
 const eta=joules/8000+(q.seconds+trips*12+hauls*4)*armTime(w)+(travel+2*hauls*dist(p,dock))/(w.realism.drive?.18:1.5)+
  (q.dig?q.dig.seconds+q.dig.fillSeconds:0)+weld+(probe?900:0)
 q.err||=!w.free?'lock':w.tip?'down':!bays.length?'site':w.lineWork||joules&&
  (w.jobs.some(j=>j.p<1)||w.port.work?.phase==='print'||w.maintenance?.active?.phase==='print')?'busy':
  !w.equipment.rails||who==null||builderKg>=vehicle(lead(w)).cap?'builder':joules&&!w.equipment.furnace?'furnace':
  !collectorFree(w)?'rover':missing.length?'stock':''
 return {...q,bays,who,builderKg,kg,trips,hauls,joules,eta,missing,...(hab?{plan:p}:{})}
}

export function saveBlueprint(w,p){
 if(!p||![p.x,p.y,p.nx,p.ny].every(Number.isInteger)||p.nx<1||p.ny<1)return 'range'
 const set=w.buildings.filter(a=>!a.broken&&a.x>=p.x&&a.x<p.x+2*p.nx&&a.y>=p.y&&a.y<p.y+2*p.ny)
 if(!set.length)return 'missing'
 const bottom=Math.min(...set.map(a=>a.level))
 const pieces=set.map(({x,y,kind,level,rot,material,sand,hole})=>
  ({x:x-p.x,y:y-p.y,kind,level:level-bottom,rot,material,sand,hole:!!hole}))
 w.blueprints.push({name:'#'+(w.blueprints.length+1),pieces})
 return ''
}
export function startTown(w,p,send,quote){
 const q=quote??townQuote(w,p)
 if(q.err)return q.err
 const r=lead(w),frame=yardKinds.includes(p.kind)
 if(!send(w,r,dock))return 'route'
 const j=w.lineWork={town:true,id:w.uid++,plan:{...p},who:q.who,builderKg:q.builderKg,bays:q.bays,
  onDeck:0,
  local:mass(Object.fromEntries(Object.entries(q.parts).filter(([k])=>Object.hasOwn(w.metal.stock,k)||k==='feed'||k==='tailings'))),
  trip:0,trips:q.trips,q:0,kg:q.kg,stored:q.kg,installed:0,phase:q.joules?'print':'dock',left:q.joules}
 if(p.kind==='rig')j.plan={kind:'rig',x:q.bays[0].x,y:q.bays[0].y,step:q.step,course:w.workshop?.mast||0}
 if(habKinds.includes(p.kind)){
  const {parts,bays,forecast,report,dig,plan,missing,...site}=q
  j.plan={...site,outlet:p.outlet||0}
  deployTools(w,j,q)
 }
 if(frame&&p.kind!=='yardStrip')register(w,j,q)
 if(q.takes){j.kit=issue(w,q);j.onDeck=q.earth}
 if(p.kind!=='retrieve')for(const [k,n] of Object.entries(q.parts)){
  if(k==='feed'||k==='tailings')w[k]=Math.max(0,w[k]-n)
  else if(Object.hasOwn(w.metal.stock,k)){
   w.metal.stock[k]=Math.max(0,w.metal.stock[k]-n)
   if(k==='glass'||k==='darkGlass')w.metal.glassStock[k].splice(0,n)
   if(k==='motor')j.motor=takeCores(w.metal,k,n)
   if(k==='rotary')j.pairs=w.metal.rotaryPairs?.splice(0,n)
  }else{
   j.onDeck+=n*freight[k].mass
   w.equipment[k]-=n
   if(electronicKeys.includes(k))for(let i=0;i<n;i++)(j.tins??=[]).push(takeChip(w,k))
  }
 }
 r.service='line'
 w.span=null;w.fixedRev=-1
 return ''
}

// Acceptance changes collision, structural loads and shadows immediately.
// Keep indices and the sub-panel fraction in the same save as the load.
function installProgress(w,j,b,done,event){
 const t=done?b.seconds:b.seconds*j.q
 b.accepted??=0;b.elapsed??=0;b.fixedUnits??=0
 while(b.accepted<b.pieces.length){
  const part=b.pieces[b.accepted],n=part.stages||part.panels||1
  const units=n*Math.min(1,Math.max(0,(t-b.elapsed)/part.seconds))
  const placed=done?n:Math.floor(units)
  b.partsDone=b.fixedUnits+placed
  b.unitQ=done?0:units-placed
  if(part.stages){
   b.craneStage=towerStage(placed,b.unitQ,liftPose('proof',b.unitQ,0).height)
   if(placed===n){
    part.test=towerProof(part.kg)
    part.rating=part.test.ok?part.test.kg/1.25:0
    delete b.craneStage
   }
  }
  if(placed<n)return
  installArchitecture(w,[part],event)
  b.fixedUnits+=n;b.elapsed+=part.seconds;b.accepted++
  j.installed+=part.kg
 }
}
export function townArm(w,r,seconds,send,event){
 const j=w.lineWork,b=j.bays[0],p=j.plan
 if(r.stalled)return
 r.w=r.pull=r.v=0;r.watts=60
 const go=(phase,point)=>{
  j.phase=phase;j.q=0
  if(!point||!send(w,r,point)){r.stalled||=point||true;event(w,'stalled')}
 }
 const arm=units=>{
  r.watts=460
  j.q+=seconds*efficiency(w,'builder'+j.who)/(armTime(w)*units)
  if(j.q<1-1e-10)return false
  j.q=0
  return true
 }
 if(!available(w,'builder'+j.who)||j.phase==='print'||siteRunning(j))return
 // A retry clears a missing stand, without moving the vehicle. Verify
 // both ends before transferring material or operating a tool again.
 if(['muck','return','dock','load'].includes(j.phase)&&!docked(r))return go(j.phase,dock)
 // Leave the erected gantry on its feet. Return only the carrier and
 // its builder to the powered dock. Never interrupt a lift in mid-air.
 if(j.phase==='chargeSite'){
  if(!docked(r))return go('chargeSite',dock)
  if(r.kwh<capacity(r)){r.recharging=true;return}
  return go('resumeSite',townStand(w,b))
 }
 if(j.phase==='muck')return moveSkip(w,j,r,arm,go,townStand,dock)
 const s=w.chipStore
 if(j.phase==='return'||j.phase==='dock'){
  if(r.lineBuilder!=null){
   if(!arm(4))return
   if(j.returnGun){delete j.gunAway;delete j.returnGun}
   if(j.returnProbe){w.equipment.earthBorer++;delete j.returnProbe}
   if(p.kind==='retrieve')for(const tin of j.tins){
    w.equipment[tin.key]++;s.dock.push(tin)
   }
   if(j.taken){receive(w,j.taken);delete j.taken}
   delete r.lineBuilder
   r.load=0;r.watts=60;w.fixedRev=-1
   if(!b){
    delete r.service;delete w.lineWork
    r.watts=60
    if(w.realism.battery&&r.kwh<capacity(r))r.recharging=true
    event(w,'installed')
    return
   }
  }
  if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
  j.phase='load'
 }
 if(j.phase==='load'){
  if(!arm(4))return
  j.trip++
  if(b.heavy&&b.source){
   r.lineBuilder=j.who;r.load=j.builderKg;w.fixedRev=-1
   return go('shop',b.source)
  }
  const load=b.loads?.shift()
  const kg=load?.kg??Math.min(vehicle(r).cap-j.builderKg,b.kg-(b.staged||0))
  const earthKg=b.pieces?(!b.staged&&b.pieces.some(a=>a.kind==='crane')?freight.driver.mass:0):kg
  j.onDeck=Math.max(0,j.onDeck-(load?.earth??earthKg))
  r.lineBuilder=j.who;r.load=j.builderKg+(p.kind==='retrieve'?0:kg);w.fixedRev=-1
  if(load?.gun){j.gunAway=true;j.carryGun=true}
  else j.stored-=kg
  if(load?.beams||load?.pairs){
   j.forming=(load.beams||0)+(load.pairs||0)
   if(load.pairs)j.matching=load.pairs
   return go('form',townStand(w,w.workshop))
  }
  return go('unload',townStand(w,b))
 }
 // Join two short profiles on the powered bed before travelling with
 // a full span. The stock remains part of the carrier load throughout.
 if(j.phase==='form'){
  const mill=w.workshop
  if(!mill?.mill){r.stalled=true;event(w,'stalled');return}
  if(dist(r,mill)>2.15)return go('form',townStand(w,mill))
  if(!arm(8*j.forming))return
  if(j.matching)mill.matched=(mill.matched||0)+j.matching
  if(j.forming>(j.matching||0))mill.spans=(mill.spans||0)+j.forming-(j.matching||0)
  delete j.matching
  delete j.forming
  return go('unload',townStand(w,b))
 }
 // After staging materials, pick up the tested modular crane. The truck
 // has to fit the complete folded load on both legs of this journey.
 if(j.phase==='pickupRig'||j.phase==='storeRig'){
  const s=w.workshop,stop=townStand(w,s)
  if(!stop||dist(r,s)>2.15)return go(j.phase,stop)
  if(!arm(12))return
  if(j.phase==='storeRig'){
   s.away=s.travelling=false;r.load=j.builderKg
   j.bays.shift()
   return go('return',dock)
  }
  s.away=s.travelling=true
  r.load+=s.mobile
  return go('setRig',townStand(w,b))
 }
 if(j.phase==='shop'){
  if(dist(r,b.source)>.16)return go('shop',b.source)
  if(!arm(4))return
  if(!takeSections(w,j,b)){r.stalled=true;event(w,'stalled');return}
  j.stored-=b.kg;r.load+=b.kg
  return go('unload',townStand(w,b))
 }
 if(dist(r,b)>(b.reach||2.12))return go(j.phase,townStand(w,b))
 if(others(w).some(a=>Math.abs(a.x-b.x)<1.58&&Math.abs(a.y-b.y)<1.58)){
  r.stalled=true;event(w,'stalled');return
 }
 if(j.phase==='fillSkip'||j.phase==='resumeDig')return moveSkip(w,j,r,arm,go,townStand,dock)
 if(j.phase==='resumeSite'){
  j.phase='assemble';j.q=b.pausedQ
  delete b.pausedQ
 }
 if(j.phase==='unload'){
  if(!arm(4))return
  if(p.kind==='retrieve'){
   j.tins=[]
   for(const key of electronicKeys)for(let i=0;i<p[key];i++){
    const k=s.vault.findIndex(t=>t.key===key)
    if(k<0)break
    j.tins.push(...s.vault.splice(k,1))
    r.load+=freight[key].mass
   }
   j.bays.shift()
   return go('return',dock)
  }
  b.staged=(b.staged||0)+(j.carryGun?0:r.load-j.builderKg)
  delete j.carryGun
  r.load=j.builderKg
  if(b.staged<b.kg-1e-8)return go('return',dock)
  if(b.requiresRig){
   j.trip++
   return go('pickupRig',townStand(w,w.workshop))
  }
  if(j.dig)return beginSite(j,r,'excavate')
  if(p.kind==='probe')return beginSite(j,r,'sample')
  j.phase='assemble'
 }
 if(j.phase==='setRig'){
  const s=w.workshop
  if(!certified(s)||!foundationTest(w,b,s.mobile+b.grip).ok||!rigTest(s,b.grip).ok){
   r.stalled=true;event(w,'stalled');return
  }
  if(!arm(24))return
  r.load=j.builderKg;b.rigged=true;s.travelling=false
  j.phase='assemble'
 }
 if(j.phase==='assemble'){
  // A crane that stands by holds the joints together for this crew.
  const was=b.partsDone||0
  const done=arm(b.seconds*(b.heavy?craneShare(w,p.id):1))
  if(p.kind==='rig'&&['mast','proof'].includes(p.step)){
   const q=done?1:j.q
   j.lift={...liftPose(p.step,q,w.workshop.mast),
    kg:p.step==='proof'?b.kg:w.workshop.mobile}
  }
  if(b.progressive)installProgress(w,j,b,done,event)
  if(!done&&b.progressive&&w.realism.battery&&b.partsDone>was&&r.kwh<.4*capacity(r)){
   b.pausedQ=j.q
   b.charges=(b.charges||0)+1
   r.watts=60
   return go('chargeSite',dock)
  }
  if(!done)return
  if(j.gun)return beginSite(j,r,'weld')
  if(j.dig?.back)return beginSite(j,r,'backfill')
  j.phase='handover'
 }
 if(j.phase==='handover'){
  if(p.kind==='rig')finishRig(w,j,b)
  else if(b.heavy)acceptHeavy(w,j,b)
  else if(b.member){
   // Something hit the frame while the part was on its way.
   if(!placeMember(w,j,b))r.load+=abandon(w,j,b)
  }else if(b.back){
   if(!liftMember(w,j,b)){j.bays.shift();return go('return',dock)}
   r.load+=b.back
  }else if(p.kind==='probe'){
   const {bearing,hard}=rock(w,{x:p.x,y:p.y,depth:2,support:false})
   ;(w.bores??=[]).push({x:p.x,y:p.y,bearing,hard,t:w.t})
   j.returnProbe=true;r.load+=freight.earthBorer.mass
  }else if(b.feeder){
   w.driver.feeder++
   w.rev++
  }else if(p.kind==='driver'){
   const job=w.driver.job
   job.installed=w.driver.length?0:headKg(w.driver)
   job.stored=b.kg-job.installed
   loadTrain(w.driver)
   if(j.pairs)job.pairs=j.pairs
  }else if(p.kind==='deliverSeals'){
   const h=w.habitats.find(a=>a.x===p.x&&a.y===p.y)
   h.blanks=1
  }else if(p.kind==='resupplyPatch'){
   const h=w.habitats.find(a=>a.x===p.x&&a.y===p.y)
   h.patch=true
  }else if(p.kind==='stow'){
   s.x=b.x;s.y=b.y;s.vault.push(...j.tins)
   delete j.tins
  }else if(b.pieces){
   if(!b.progressive)installArchitecture(w,b.pieces,event)
  }
  else{
   const h=finishHabitat(w,p)
   h.local=j.local
   if(j.gun){r.load+=j.gun;j.returnGun=true}
   if(h.shell)h.siteKWh=j.siteKWh||0
   if(j.dig){
    h.borerWear=j.wear;h.excavated=j.excavated;h.muck=j.sent;h.replaced=j.dig.back
    h.hauls=j.hauls||0;h.outlet=j.outlet
   }
  }
  serviceTravel(w,'builder'+j.who,2)
  if(!b.progressive)j.installed+=b.kg
  if(b.rigged){
   b.rigged=false;w.workshop.travelling=true
   r.load+=w.workshop.mobile
   return go('storeRig',townStand(w,w.workshop))
  }
  j.bays.shift()
  go('return',dock)
 }
}
