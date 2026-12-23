// Failed runs are put right by the same crew that laid them. The site
// rover drives the builder and a spare from the store to the failure,
// and the worn part stays there as scrap. A run that broke because of
// its own design is taken up again, metre by metre, and its parts come
// back to the store.
import {capacity,vehicle} from './rover.mjs'
import {lead} from './site-lead.mjs'
import {E_SINTER} from './physics.mjs'
import {ground} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {dock} from './realism.mjs'
import {metalMass} from './metallurgy.mjs'
import {vitaminMass} from './vitamins.mjs'
import {takeCores,returnCores} from './steel.mjs'
import {returnElement} from './elements.mjs'
import {available,serviceTravel} from './reliability.mjs'
import {maintenanceState} from './maintenance.mjs'
import {landerWall} from './traverse.mjs'
import {collectorFree,crewFree,stock,driveRating} from './line-build.mjs'
import {displaced} from './line-dispatch.mjs'
import {dist,position,railClearance,railObstacles} from './line-physics.mjs'

const partMass=k=>metalMass[k]||vitaminMass[k]||1
const massOf=parts=>Object.entries(parts).reduce((kg,[k,n])=>kg+partMass(k)*n,0)
// A block under one support: 0.3 m square, fired at 2.6 t/m³, at least 3 kg.
const shimKg=dz=>dz>0?Math.max(3,.09*2600*dz):0
const shimLimit=.5
const reach=2.05

// The rope stands on the feet of its towers. Every other run rests on
// its sampled metre points.
const feet=l=>l.kind==='rope'?[l.points[0],...l.spans.map(s=>s.b)]:l.points
const cartAt=l=>position(l,l.faultAt??l.carts[0]?.s??0)
const worn=l=>l.carts.findIndex(c=>c.run>(c.drive||l.drive).hours*3600)
function along(l,step=4){
 const n=Math.max(1,Math.ceil(l.length/step))
 return Array.from({length:n},(_,i)=>position(l,(i+.5)*l.length/n))
}
const place=({x,y,z})=>({x,y,z})

// What failed, what to carry and where to stand. "units" are the usual
// arm strokes at every stop.
export function repairPlan(w,l){
 if(l.grid?.burned)return {fix:'burned',parts:{relayFe:1},stops:[l.points.at(l.grid.reverse?0:-1)],units:8}
 const at=l.faultAt??l.length/2
 switch(l.fault){
  case 'relay':return {fix:'relay',parts:{relayFe:1},stops:[l.points[0]],units:8}
  case 'motor':return {fix:'motor',parts:{motor:1},stops:[l.hopper?position(l,l.carts[Math.max(0,worn(l))].s):l.points[0]],units:12}
  case 'collision':
   // Two carts that met on a single track would only meet again.
   if(l.carts.length>1&&Math.abs(l.carts[0].s-l.carts[1].s)<2)return {err:'rebuild'}
   return {fix:'collision',parts:{wheel:1},stops:[cartAt(l)],units:12}
  // Every joint of the run was laid with the same narrow gap.
  case 'buckled':return {fix:'buckled',parts:{rail:2},stops:along(l),units:6}
  case 'short':return l.grid?{fix:'short',parts:{cable:1},stops:[position(l,at)],units:12}:
   {fix:'short',parts:{},stops:along(l),units:2}
  case 'break':return {fix:'break',parts:{cable:1},stops:[position(l,at)],units:12}
  case 'foundation':{
   const stops=[]
   let kg=0,deep=false
   const room=vehicle(lead(w)).cap-(w.metal.builders[freeBuilder(w)]?.mass||60)
   for(const p of feet(l))if(displaced(w,p)){
    const dz=p.z-ground(p.x,p.y,w),load=shimKg(dz)
    deep||=dz>shimLimit
    // Whatever does not fit on one trip is left for the next order.
    if(kg+load>room&&stops.length)break
    kg+=load
    const last=stops.at(-1)
    if(!last||dist(last,p)>1.2)stops.push(place(p))
   }
   return {fix:'foundation',parts:kg?{feed:kg}:{},stops,units:4,...(deep?{err:'rebuild'}:{})}
  }
  default:return l.fault?{err:'rebuild'}:{err:'missing'}
 }
}
const freeBuilder=w=>Array.from({length:w.equipment.builder},(_,i)=>i).find(i=>crewFree(w,i))

export function repairQuote(w,l){
 const plan=repairPlan(w,l)
 const parts=plan.parts||{},kg=massOf(parts),who=freeBuilder(w)
 const missing=Object.entries(parts).filter(([k,n])=>!(stock(w,k)+1e-9>=n)).map(([k])=>k)
 const builderKg=w.metal.builders[who]?.mass||60
 const q={...plan,parts,kg,who,builderKg,missing,joules:(parts.feed||0)*E_SINTER}
 // The tools of a second vehicle would share the same metre of track.
 const occupied=plan.fix==='collision'&&w.rovers.some(r=>r!==lead(w)&&dist(r,plan.stops[0])<railClearance+.05)
 q.err||=l.grid&&l.grid.mode!=='open'||w.lineWork||!collectorFree(w)?'busy':
  occupied?'occupied':missing.length?'metal':
  !w.equipment.rails||who==null||builderKg+kg>vehicle(lead(w)).cap?'builder':
  q.joules&&!w.equipment.furnace?'furnace':
  q.joules&&(w.jobs.some(j=>j.p<1)||w.port.work?.phase==='print'||w.maintenance?.active?.phase==='print')?'busy':''
 return q
}
export function repairLine(w,id,send,only=''){
 const l=w.lines.find(a=>a.ready&&a.id===id)
 if(!l||!l.fault&&!l.grid?.burned||only&&repairPlan(w,l).fix!==only)return 'missing'
 const q=repairQuote(w,l)
 if(q.err)return q.err
 const r=lead(w)
 if(!send(w,r,dock))return 'route'
 const cores=q.parts.motor?takeCores(w.metal,'motor',1):null
 for(const [k,n] of Object.entries(q.parts))draw(w,k,-n)
 w.lineWork={id,who:q.who,builderKg:q.builderKg,replace:true,fix:q.fix,parts:q.parts,stops:q.stops.map(place),units:q.units,
  phase:q.joules?'print':'dock',left:q.joules,stored:q.kg,q:0,...(cores?{cores}:{})}
 r.service='line'
 w.span=null;w.fixedRev=-1
 return ''
}
function draw(w,k,n){
 if(k==='feed')w.feed+=n
 else{
  const hold=vitaminMass[k]?w.equipment:w.metal.stock
  hold[k]=Math.max(0,hold[k]+n)
 }
}
function restock(w,parts,cores){
 for(const [k,n] of Object.entries(parts))if(n>0)draw(w,k,n)
 if(cores?.length)returnCores(w.metal,parts.laminations?'laminations':'motor',cores)
}

// A cart is an obstacle to the planner, and later work may stand in the
// way of an old route. Work on it from beside the run, or from the spot
// already reached if the arm still covers the piece.
const around=[0,1,-1,2,-2,3,-3,4]
function approach(w,r,p,goal,send){
 const carts=railObstacles(w,[])
 const go=q=>{
  if(!carts.every(([c,radius])=>dist(q,c)>=radius)||!send(w,r,q))return false
  delete r.stalled
  return true
 }
 if(go(goal))return true
 if(dist(r,p)<=reach){delete r.stalled;return true}
 const angle=Math.atan2(dock.y-p.y,dock.x-p.x)
 return around.some(i=>{
  const t=angle+i*Math.PI/4,q={x:p.x+1.5*Math.cos(t),y:p.y+1.5*Math.sin(t)}
  return surveyed(q.x,q.y)&&!landerWall(q.x,q.y)&&go(q)
 })
}
const scrap=(w,p,l,kg,part)=>maintenanceState(w).scrap.push({x:p.x,y:p.y,z:ground(p.x,p.y,w),kg,target:(l.grid?'grid':'line')+l.id,part,t:w.t})

function mended(w,l,j,p){
 const fix=j.fix||'burned',g=l.grid
 if(fix==='burned'){
  if(!g.replaced){
   l.kg+=metalMass.relayFe;l.local+=metalMass.relayFe
   l.parts.relayFe=(l.parts.relayFe||0)+1
  }
  g.replaced=(g.replaced||0)+1
  g.burned=false;g.damage=0
  return scrap(w,p,l,metalMass.relayFe,'switch')
 }
 if(fix==='foundation'){
  // New arrays, so that the display receives the altered supports.
  const block=p=>displaced(w,p)&&j.stops0.some(s=>dist(s,p)<=1.2)?{...p,shim:p.z-ground(p.x,p.y,w)}:p
  if(l.kind==='rope'){
   const spans=l.spans.map(s=>({...s,b:block(s.b)}))
   l.spans=spans.map((s,i)=>i?{...s,a:spans[i-1].b}:{...s,a:block(s.a)})
   l.points=[block(l.points[0]),...l.points.slice(1)]
  }else l.points=l.points.map(block)
  const feed=j.parts.feed||0
  l.kg+=feed;l.local+=feed;l.parts.feed=(l.parts.feed||0)+feed
  l.checkedRev=w.terrain.rev
  if(feet(l).some(p=>displaced(w,p)))return
 }else{
  if(fix==='relay')l.pulses=0
  else if(fix==='motor'){
   const drive=driveRating(j.cores[0]),i=worn(l)
   if(l.hopper){
    const c=l.carts[Math.max(0,i)]
    c.drive=drive;c.run=0
    l.cores=(l.cores||[]).map((a,k)=>k===Math.max(0,i)?j.cores[0]:a)
   }else{l.drive=drive;l.runTime=0;l.cores=j.cores}
  }else if(fix==='buckled')l.options={...l.options,gap:4}
  else if(fix==='short'&&!g)l.dust=0
  else if(fix==='short')g.dust=0
  else if(fix==='break')g.age=0
  const kg=massOf(j.parts)
  if(kg)scrap(w,p,l,kg,fix)
 }
 l.fault='';l.blocked='';l.repairs=(l.repairs||0)+1
 delete l.faultAt
 l.checkedRev=null
}

export function repairArm(w,r,j,l,{goto,work,send,event}){
 if(j.phase==='return'){
  if(r.lineBuilder!=null&&!work(4))return
  if(j.cancel)restock(w,j.parts||{relayFe:1},j.cores)
  else event(w,'installed')
  delete w.lineWork;delete r.service;delete r.lineBuilder
  r.load=0;r.watts=60;w.fixedRev=-1
  return
 }
 if(!available(w,'builder'+j.who))return
 // Saves made before other repairs existed only hold a switch job.
 const stops=j.stops||[l.points.at(l.grid.reverse?0:-1)]
 const p=stops[0]
 if(j.phase==='dock'){
  if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
  j.phase='load'
 }
 const next=()=>goto('replace',stops[0],goal=>approach(w,r,stops[0],goal,send))
 if(j.phase==='load'){
  if(!work(4))return
  r.lineBuilder=j.who;r.load=j.builderKg+j.stored;j.stored=0;w.fixedRev=-1
  if(j.fix==='foundation')j.stops0=stops.slice()
  return next()
 }
 if(dist(r,p)>reach){r.stalled=true;event(w,'stalled');return}
 if(!work(j.units||8))return
 if(stops.length>1){stops.shift();return next()}
 mended(w,l,j,p)
 r.load=j.builderKg
 return goto('return',dock)
}

// Taking a run up. Nothing is refunded at the desk: the crew walks the
// builder back from the far end and returns each tray load to the dock.
const wrecked={relay:'relayFe',motor:'motor',collision:'wheel',break:'cable'}
export function stripQuote(w,l){
 const who=freeBuilder(w),builderKg=w.metal.builders[who]?.mass||60
 const room=vehicle(lead(w)).cap-builderKg
 const loaded=l.hopper?.kg>1e-6||l.carts.some(c=>c.load>1e-6)||l.transit>1e-9||l.tank>1e-9
 const q={who,builderKg,kg:l.kg,trips:Math.ceil(l.kg/Math.max(1,room)-1e-9),lost:loaded}
 q.err=w.lines.some(a=>a.parent===l.id)?'dependent':
  !l.fault&&(l.drive&&l.mode!=='off'||l.grid?.mode==='connect')?'running':
  !l.fault&&loaded?'loaded':
  l.freight||w.rovers.some(r=>r.haul===l.id)?'assigned':
  w.lineWork?'busy':!collectorFree(w)?'rover':!w.equipment.rails||who==null||room<=0?'builder':''
 return q
}
export function stripLine(w,id,send){
 const l=w.lines.find(a=>a.ready&&a.id===id)
 if(!l)return 'missing'
 const q=stripQuote(w,l)
 if(q.err)return q.err
 const r=lead(w)
 if(!send(w,r,dock))return 'route'
 l.ready=false;l.mode='off';l.strip=l.fault||'whole';l.fault='';l.blocked=''
 l.builder=q.who;l.builderKg=q.builderKg
 // Loose soil and residual water of a dead run stay where they are.
 if(l.hopper)l.hopper={kg:0,ice:0}
 for(const c of l.carts)c.load=c.ice=0
 if(l.tube)l.tank=l.transit=0
 for(const s of w.sites)if(s.line===id)delete s.line
 w.lineWork={id,who:q.who,strip:true,phase:'dock',stored:0,q:0,trip:0}
 r.service='line'
 w.span=null;w.fixedRev=-1;w.rev++
 return ''
}
function recovered(w,l){
 const parts={...l.parts},gone=wrecked[l.strip]
 if(gone&&parts[gone])parts[gone]--
 if(l.strip==='snap')parts.fiber=0
 if(l.strip==='burst')parts.plate=Math.max(0,parts.plate-10*l.tube.kgM)
 restock(w,parts,(l.cores||[]).slice(l.strip==='motor'?1:0))
 if(l.memory)returnElement(w.metal,'rackCore',l.memory)
 w.lines=w.lines.filter(a=>a!==l)
 w.rev++
}
export function stripArm(w,r,j,l,{goto,work,send,event}){
 const perMetre=l.kg/l.length
 const lift=()=>{
  const p=position(l,l.built)
  goto('lift',p,goal=>approach(w,r,p,goal,send))
 }
 if(j.phase==='recall'||j.phase==='return'||j.phase==='dock'){
  if(r.lineBuilder!=null){
   if(!work(4))return
   j.stored+=Math.max(0,r.load-l.builderKg)
   delete r.lineBuilder
   r.load=0;w.fixedRev=-1
  }
  if(l.built<1e-6||j.phase==='recall'){
   if(l.built<1e-6)recovered(w,l)
   else{j.phase='dock';l.paused=j}
   delete w.lineWork;delete r.service
   r.watts=60
   if(l.built<1e-6)event(w,'reclaim')
   return
  }
  if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
  j.phase='load'
 }
 if(!available(w,'builder'+l.builder))return
 if(j.phase==='load'){
  if(!work(4))return
  j.trip++
  r.lineBuilder=l.builder;r.load=l.builderKg;w.fixedRev=-1
  return lift()
 }
 if(dist(r,position(l,l.built))>reach){r.stalled=true;event(w,'stalled');return}
 const room=vehicle(r).cap-r.load
 const span=l.kind==='rope'&&l.spans.findLast(s=>s.a.s<l.built-1e-6)
 const d=Math.min(span?l.built-span.a.s:1,l.built,room/perMetre)
 if(!work(d*(l.options.buried?3:1)))return
 serviceTravel(w,'builder'+l.builder,d)
 l.built=Math.max(0,l.built-d)
 if(l.built<1e-6)l.built=0
 l.carts=l.carts.filter(c=>c.s<=l.built)
 r.load=Math.min(vehicle(r).cap,r.load+d*perMetre);w.fixedRev=-1
 if(l.built&&room-d*perMetre>1e-6)return lift()
 return goto('return',dock)
}
