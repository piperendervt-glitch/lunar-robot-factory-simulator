// One builder rides on the collector. Only a load actually picked up at
// the depot leaves stock. Boxes, staged kits and installed members persist
// independently, including while the next load is still being made.
import {lead,leadIndex} from './site-lead.mjs'
import {machineSpeed} from './machine-duty.mjs'
import {crewFree,collectorFree} from './line-build.mjs'
import {available,efficiency,serviceTravel,repairPart,cleanDust} from './reliability.mjs'
import {vehicle,capacity} from './rover.mjs'
import {metalMass} from './metallurgy.mjs'
import {takeCores,returnCores} from './steel.mjs'
import {BUCKET,armTime,dock,docked} from './realism.mjs'
import {SOIL,clamp} from './physics.mjs'
import {PLANT,ROVER} from './power.mjs'
import {ground,excavate} from './terrain.mjs'
import {bladeDust} from './deposition.mjs'
import {pose} from './deck-pose.mjs'
import {parkState,parkQuote,seatPark,checkPark} from './park.mjs'
import {craneFor,craneStroke,craneTop} from './crane-help.mjs'
import {parkStages,partsMass,addParts,parkLoads,parkCut,liftTime} from './park-parts.mjs'
import {parkFootprint} from './park-space.mjs'

const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const active=w=>w.park.units.find(t=>t.id===w.park.job.id)
const bin=(w,k)=>metalMass[k]?w.metal.stock:w.equipment
const absent=(w,parts)=>Object.keys(parts).filter(k=>!(bin(w,k)[k]>=parts[k]))
const blank=()=>({parts:{},kg:0,volume:0})
const count=t=>t.cell==='earth'?20:16
const indices=t=>t.phase==='mast'?t.stages:t.phase==='panel'?t.panels:0
// Mast members go up three at a time while a crane holds them. Above its
// reach the tower's own winch takes over again.
function armWork(w,t){
 const i=indices(t),own=liftTime(w,t,t.phase,i)
 if(t.phase!=='mast'||t.cell==='earth'||2*(i+1)>craneTop||!craneFor(w,'park',t.id))return own
 return Math.min(own,craneStroke(2*(i+1),armTime(w)))
}
const phase=(t,p)=>{t.phase=p;t.progress=0}
const cableEnd=t=>({x:t.x,y:t.y+1.06})
function queue(f,t,work){
 ;(f.queue??=[]).push({id:t.id,work})
}
function target(w,t){
 if(!t.fallen)return t.approach
 // Service a wreck from outside its collapsed footprint.
 for(const [x,y] of [[0,7],[7,0],[-7,0],[0,-7]]){
  if(!parkFootprint(w,t.x+x,t.y+y,.75))return {x:t.x+x,y:t.y+y}
 }
 return t.approach
}
export function startPark(w,p,plan,send){
 if(!p||typeof p!=='object')return 'invalid'
 const f=w.park??=parkState()
 if(p.work==='remove'||p.work==='repair'){
  const t=f.units.find(t=>t.id===p.id)
  if(!t||p.work==='repair'&&!t.ready)return 'missing'
  if(w.maintenance?.active?.target==='tower'+p.id)return 'busy'
  if(f.job?.id===p.id&&w.lineWork?.park){
   if(p.work!=='remove'||f.job.work==='remove')return 'busy'
   // A part already hanging from the crane cannot be credited back to
   // stock. Finish this stroke or delivery, then take down what is there.
   f.job.withdraw=true
   return ''
  }
  if(f.job?.id===t.id)f.job=null
  f.queue=f.queue?.filter(j=>j.id!==p.id)||[]
  if(p.work==='remove'&&!t.installedKg&&!partsMass(t.staged||{})){
   f.units.splice(f.units.indexOf(t),1);w.rev++
  }else queue(f,t,p.work)
 }else{
  if(p.work&&p.work!=='build')return 'invalid'
  const q=parkQuote(w,p,plan)
  if(q.err)return q.err
  for(const unit of q.units){
   const t={...unit,ready:false,phase:'queued',soil:0,panels:0,stages:0,progress:0,builtHeight:0,
    installedKg:0,staged:{},installed:{},line:[],length:0,runs:0,siteKWh:0,missing:[],ordered:w.t}
   f.units.push(t);f.next++;queue(f,t,'build')
  }
 }
 w.span=null
 dispatchPark(w,send)
 return ''
}
function nextLoad(w,t,room){
 const j=w.park.job
 if(j.work==='remove')return blank()
 if(j.work==='repair')return t.staged.plate?blank():parkLoads({plate:1},room)[0]
 const parts=parkStages(t)[t.phase]
 if(!parts)return blank()
 const need={...parts}
 if(t.phase==='mast')need[t.cell==='earth'?'earthMast':'column']-=t.stages*(t.cell==='earth'?1:4)
 if(t.phase==='panel')need[t.cell==='earth'?'earthArray':'sailPV']-=t.panels
 // Only the current stage has an uninstalled stockpile.
 addParts(need,t.staged,-1)
 return parkLoads(need,room)[0]||blank()
}
function release(w,r){
 delete r.lineBuilder;delete r.service;delete w.lineWork
 r.load=0;r.watts=60;w.fixedRev=-1
}
export function dispatchPark(w,send){
 const f=w.park
 if(!f||w.tip||w.lineWork?.park)return
 if(!f.job)f.job=f.queue?.shift()||null
 if(!f.job)return
 const t=active(w),r=lead(w)
 if(!t){f.job=null;return}
 if(f.job.work==='build'&&t.phase==='queued')phase(t,'base')
 if(w.lineWork){t.wait='busy';return}
 if(!collectorFree(w)||f.job.work==='build'&&t.targetSoil>t.soil&&!vehicle(r).scoop.w){t.wait='rover';return}
 const who=Array.from({length:w.equipment.builder},(_,i)=>i).find(i=>crewFree(w,i))
 const builderKg=w.metal.builders[who]?.mass||60,room=vehicle(r).cap-builderKg
 if(!w.equipment.rails||who==null||room<=0){t.wait='builder';return}
 const load=nextLoad(w,t,room)
 if(load.kg>room+1e-9||load.volume>.25+1e-9){t.wait='builder';return}
 if((t.missing=absent(w,load.parts)).length){t.wait='stock';return}
 if(!send(w,r,dock)){t.wait='route';return}
 t.wait=''
 w.lineWork={park:true,id:t.id,who,builderKg,phase:'dock',q:0}
 r.service='line'
 t.started??=w.t
}
function place(w,load){
 const m=w.metal
 for(const [k,n] of Object.entries(load.parts)){
  bin(w,k)[k]-=n
  if(k==='motor')load.cores=takeCores(m,k,n)
  if((k==='sailPV'||k==='earthArray')&&m.returns?.[k]?.length)load.conditions=m.returns[k].splice(-n)
 }
}
function receive(w,load){
 for(const [k,n] of Object.entries(load.parts))bin(w,k)[k]=(bin(w,k)[k]||0)+n
 if(load.cores)returnCores(w.metal,'motor',load.cores)
 if(load.conditions?.length){
  const records=w.metal.returns??={},k=load.parts.sailPV?'sailPV':'earthArray'
  ;(records[k]??=[]).push(...load.conditions)
 }
}
function go(w,r,p,send,event){
 const j=w.lineWork
 j.phase=p?'deliver':'return';j.q=0;r.watts=60
 delete r.parkSocket
 if(!send(w,r,p||dock)){active(w).wait='route';event(w,'stalled')}
}
// The survey prices the route. The reels are actually paid out along
// the wheel track, including deviations from the original waypoints.
function pay(w,t,p,limit=t.metres){
 const last=t.line.at(-1)
 const d=last?Math.hypot(dist(last,p),ground(last.x,last.y,w)-ground(p.x,p.y,w)):0
 if(last&&(!d||t.length>=limit))return
 const f=d?Math.min(1,(limit-t.length)/d):1
 t.length=Math.min(limit,t.length+d)
 t.line.push({x:f===1?p.x:last.x+(p.x-last.x)*f,y:f===1?p.y:last.y+(p.y-last.y)*f,length:t.length})
}
export function parkCable(w,r){
 if(!r.parkCargo?.parts?.cable)return
 const t=active(w),j=w.lineWork
 if(j.phase==='return'){
  // Wind only the length lifted from the ground. The rest bears its
  // own weight until the vehicle reaches that part of the cable.
  const left=Math.max(j.lineEnd,Math.min(t.length,dist(r,dock)))
  while(t.line.length&&t.line.at(-1).length>left)t.line.pop()
  t.length=left
  r.load=j.builderKg+r.parkCargo.kg-(left-j.lineEnd)*.037
  return
 }
 if(j.phase!=='deliver')return
 if(t.length>=j.lineEnd||t.line.length&&dist(t.line.at(-1),r)<.35)return
 // Splice at the end of the last delivered reel for multi-load runs.
 if(j.splice&&dist(t.line.at(-1),r)>1)return
 delete j.splice
 pay(w,t,r,j.lineEnd)
 r.load=j.builderKg+r.parkCargo.kg-Math.min(r.parkCargo.parts.cable*3.7,(t.length-j.lineStart)*.037)
}
function handle(w,j,seconds){
 j.q+=seconds*(j.failed?1:efficiency(w,'builder'+j.who))/(4*armTime(w))
 if(j.q<1-1e-10)return false
 j.q=0;return true
}
function finish(w,r,t,event){
 const f=w.park
 if(f.job.withdraw){
  if(t.installedKg||partsMass(t.staged))f.queue.unshift({id:t.id,work:'remove'})
  else t.removed=true
 }
 if(t.removed){
  f.units.splice(f.units.indexOf(t),1)
  if(w.health)delete w.health['tower'+t.id]
  w.rev++
 }
 release(w,r);f.job=null
 if(!f.queue?.some(a=>a.id===t.id))event(w,'installed')
}
const failedBuilder=(w,j)=>w.health?.['builder'+j.who]?.failed||w.metal.builders[j.who]?.wear>=1
export function parkArm(w,r,seconds,send,event){
 const f=w.park,t=active(w),j=w.lineWork
 if(j.phase==='assemble'||r.stalled)return
 r.w=r.v=r.pull=0;r.watts=60;t.wait=''
 if(failedBuilder(w,j))j.failed=true
 if(!j.failed&&!available(w,'builder'+j.who)){t.wait='builder';return}
 if(j.phase==='dock'||j.phase==='return'){
  if(!docked(r))return go(w,r,null,send,event)
  if(r.lineBuilder!=null){
   r.watts=460
   if(!handle(w,j,seconds))return
   if(r.parkCargo){receive(w,r.parkCargo);delete r.parkCargo}
   delete r.lineBuilder
   r.load=0;r.watts=60;w.fixedRev=-1
   if(j.done||t.fallen&&f.job.work!=='remove')return finish(w,r,t,event)
  }
  if(f.job.withdraw)return finish(w,r,t,event)
  if(j.failed){release(w,r);t.wait='builder';return}
  if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
  j.phase='load'
 }
 if(j.phase==='load'){
  if(f.job.withdraw)return finish(w,r,t,event)
  if(j.failed){release(w,r);t.wait='builder';return}
  r.watts=460
  if(!handle(w,j,seconds))return
  const load=nextLoad(w,t,vehicle(r).cap-j.builderKg)
  if(load.kg+j.builderKg>vehicle(r).cap+1e-9||(t.missing=absent(w,load.parts)).length){
   release(w,r);t.wait=t.missing.length?'stock':'builder';return
  }
  place(w,load)
  r.lineBuilder=j.who;r.load=j.builderKg+load.kg
  r.parkCargo=load;t.runs++;w.fixedRev=-1
  if(load.parts.cable){
   j.lineStart=t.length
   j.lineEnd=100*(load.parts.cable+(t.staged.cable||0))
   if(t.line.length)j.splice=true
   else pay(w,t,dock)
  }
  return go(w,r,target(w,t),send,event)
 }
 if(j.phase==='deliver'){
  if(t.fallen&&f.job.work!=='remove')return go(w,r,null,send,event)
  // If the return route changed, detour to the last reel end before
  // unloading. The last metres may be travelled in one simulation tick.
  if(j.splice){
   const end=t.line.at(-1)
   if(dist(r,end)>1)return go(w,r,end,send,event)
   delete j.splice
   pay(w,t,r,j.lineEnd)
  }
  if(dist(r,target(w,t))>.16)return go(w,r,target(w,t),send,event)
  r.watts=460
  if(!handle(w,j,seconds))return
  const load=r.parkCargo
  if(load.parts.cable&&j.lineEnd===t.metres){
   const end=cableEnd(t)
   if(t.length<j.lineEnd){
    const a=t.line.at(-1),n=Math.ceil(dist(a,end)/.35)
    for(let i=1;i<=n;i++)pay(w,t,{x:a.x+(end.x-a.x)*i/n,y:a.y+(end.y-a.y)*i/n},j.lineEnd)
   }
   if(dist(t.line.at(-1),end)>1e-6){
    t.parts.cable++;t.metres+=100;t.kg+=3.7
   }
  }
  if(load.cores)t.cores=(t.cores||[]).concat(load.cores)
  if(load.conditions)(t.conditions??=[]).push(...load.conditions)
  addParts(t.staged,load.parts)
  delete r.parkCargo;r.load=j.builderKg;r.watts=60
  if(f.job.withdraw||j.failed)return go(w,r,null,send,event)
  if(f.job.work==='build'&&nextLoad(w,t,vehicle(r).cap-j.builderKg).kg)return go(w,r,null,send,event)
  if(f.job.work!=='build'){
   t.ready=false;w.rev++
   phase(t,f.job.work)
  }
  if(t.phase==='base')t.foundation=true
  j.phase='assemble';j.q=0;r.parkSocket=!!t.line.length
 }
}
export function parkInterval(w,s,until){
 const j=w.lineWork
 if(!j?.park||j.phase!=='assemble')return
 const t=active(w),r=lead(w),bus=s.rates
 const c=bus.loads.find(l=>l.id==='parkBuild')
 const power=c?.kw?c.fraction:0
 const builder=t.phase==='fill'?1:machineSpeed(w.metal.builders[j.who],w.temp)
 const speed=Math.min(power,bus.rovers[leadIndex(w)]||0)*(1-(r.damage||0))*efficiency(w,'builder'+j.who)*builder
 const a=s.parkWork={kw:(c?.kw||0)*power,start:t.progress,kWh:t.siteKWh,speed}
 if(failedBuilder(w,j)){a.failed=true;until(1/30);return}
 if(!speed)return
 if(t.phase==='fill'){
  a.bucket=Math.min(BUCKET,t.targetSoil-t.soil)
  a.start=j.stroke||0
  a.rate=parkCut(w,j.builderKg).rate*speed
  if(a.rate)until((a.bucket-a.start)/a.rate)
 }else{
  const duration=t.phase==='remove'?stripTime(w,t):armWork(w,t)
  a.rate=speed/duration
  until((1-a.start)/a.rate)
 }
}
function dig(w,r,j,t,a){
 const area=PLANT.site/(SOIL.rho*ROVER.scoop.d)
 const radius=Math.sqrt(area/(Math.PI/2-2/Math.PI))
 t.pits??=[-1,1].map(sign=>({x:t.x+2.25*sign,y:t.y+6.75,radius,kg:0}))
 const pit=t.pits[t.pits[0].kg>t.pits[1].kg?1:0]
 excavate(w,pit,a.bucket,radius);pit.kg+=a.bucket
 bladeDust(w,r,pose(w),a.bucket,pit.x,pit.y)
 t.soil=Math.min(t.targetSoil,t.soil+a.bucket)
 j.stroke=0;t.progress=t.soil/t.targetSoil
}
function install(t,parts){
 addParts(t.installed,parts)
 addParts(t.staged,parts,-1)
 t.installedKg=partsMass(t.installed)
}
// Recovered sheets keep their dose, cycle count and coating. The
// exposed 240 m² receiver uses the area-weighted mean of its tiles.
function fitSheet(t){
 const old=t.conditions?.pop(),n=t.panels
 if(!old&&!t.pvDose&&!t.pvCycles&&!t.damage&&!t.plantDust)return
 for(const k of ['damage','pvDose','pvCycles'])t[k]=((t[k]||0)*n+(old?.[k]||0))/(n+1)
 const a=t.plantDust||[],b=old?.plantDust||[]
 if(a.length||b.length)t.plantDust=Array.from({length:Math.max(a.length,b.length)},(_,i)=>((a[i]||0)*n+(b[i]||0))/(n+1))
}
function finishStroke(w,t){
 const earth=t.cell==='earth'
 switch(t.phase){
  case 'base':
   install(t,t.staged)
   seatPark(w,t)
   t.foundation=t.footing=true;t.builtHeight=1.4
   phase(t,t.targetSoil?'fill':'mast')
   break
  case 'fill':
   phase(t,'mast')
   break
  case 'mast':
   install(t,earth?{earthMast:1}:{column:4})
   t.stages++
   t.builtHeight=1.4+(earth?1.6:2)*t.stages
   if(t.stages===count(t)){t.builtHeight=34;phase(t,'upper')}
   break
  case 'upper':case 'lower':
   install(t,t.staged)
   t[t.phase]=true
   phase(t,t.lower?'panel':'lower')
   break
  case 'panel':
   install(t,earth?{earthArray:1}:{sailPV:1})
   fitSheet(t)
   if(++t.panels===40)phase(t,'connect')
   break
  case 'repair':{
   const id='tower'+t.id
   const h=w.health?.[id]
   if(h){
    cleanDust(w,id)
    for(const k of Object.keys(h.parts))repairPart(w,id,k)
   }else{
    if(t.plantDust)t.plantDust=t.plantDust.map(v=>v*.1)
    t.damage=(t.damage||0)*.4
   }
   install(t,{plate:1})
   t.kg++
   phase(t,'complete');t.ready=true
   break
  }
  case 'connect':
   phase(t,'complete');t.ready=true;t.commissioned=w.t
 }
 t.progress=t.ready?1:0
 w.rev++
}
function stripTime(w,t){
 if(t.dismantled)return 4*armTime(w)
 if(t.fallen)return 8*armTime(w)
 if(t.panels)return liftTime(w,t,'panel',t.panels-1)
 if(t.lower||t.upper)return liftTime(w,t,t.lower?'lower':'upper',0)
 if(t.stages)return liftTime(w,t,'mast',t.stages-1)
 if(t.soil)return 4*armTime(w)
 return liftTime(w,t,'base',0)
}
function dismount(w,t){
 // Reverse the lifts. Unlock each light part before releasing any
 // ballast. Even a wreck is taken apart one member at a time.
 const earth=t.cell==='earth'
 let parts
 if(t.panels){
  const {damage,pvDose,pvCycles,plantDust}=t
  if(damage||pvDose||pvCycles||plantDust)(t.conditions??=[]).push({damage,pvDose,pvCycles,plantDust})
  t.panels--;parts=earth?{earthArray:1}:{sailPV:1}
 }else if(t.upper||t.lower){
  if(t.lower)t.lower=false
  else t.upper=false
  parts=earth?{earthWing:1}:{beam:12}
 }else if(t.stages){
  parts=earth?{earthMast:1}:{column:4}
  t.stages--
  t.builtHeight=1.4+(earth?1.6:2)*t.stages
 }else if(t.soil){
  // Use the lifting skip to return soil to its original cut. No credit
  // to the depot; the regolith never left the work site.
  const p=t.pits.find(p=>p.kg>0),kg=Math.min(BUCKET,p.kg)
  excavate(w,p,-kg,p.radius)
  p.kg-=kg;t.soil=Math.max(0,t.soil-kg)
  if(t.soil<1e-8)t.soil=0
  return
 }else{
  parts=t.installed;t.dismantled=true;t.builtHeight=0
  t.foundation=t.footing=false
 }
 addParts(t.staged,parts)
 addParts(t.installed,parts,-1)
 t.installedKg=partsMass(t.installed)
 w.rev++
}
function salvage(w,r,j,t){
 if(!t.dismantled)dismount(w,t)
 if(!t.dismantled){t.progress=0;return false}
 // The construction feeder is the last item recovered.
 const {cable,...parts}=t.staged
 if(cable)parts.cable=cable
 const load=parkLoads(parts,vehicle(r).cap-j.builderKg)[0]||blank()
 if(load.parts.cable)j.lineEnd=Math.max(0,t.length-load.parts.cable*100)
 const panels=load.parts.sailPV||load.parts.earthArray
 if(panels&&t.conditions?.length)load.conditions=t.conditions.splice(-panels)
 if(load.parts.motor)load.cores=t.cores?.splice(0,load.parts.motor)
 addParts(t.staged,load.parts,-1)
 r.parkCargo=load;r.load+=load.kg
 t.removed=j.done=!partsMass(t.staged)
 return true
}
export function parkWorkStep(w,s,dt,end,send,event){
 const a=s.parkWork
 if(!a)return
 const r=lead(w),t=active(w),j=w.lineWork
 t.siteKWh=a.kWh+dt*a.kw/3600
 if(a.failed&&end){j.failed=true;return go(w,r,null,send,event)}
 if(!a.rate){t.wait='power';return}
 t.wait=''
 if(t.phase==='fill'){
  j.stroke=Math.min(a.bucket,a.start+dt*a.rate)
  t.progress=clamp((t.soil+j.stroke)/t.targetSoil)
  if(!end||j.stroke<a.bucket-1e-9)return
  dig(w,r,j,t,a)
  if(w.park.job.withdraw)return go(w,r,null,send,event)
  if(t.soil<t.targetSoil-1e-9)return
 }else{
  t.progress=Math.min(1,a.start+dt*a.rate)
  if(!end||t.progress<1-1e-9)return
 }
 if(t.phase==='remove'){
  if(!salvage(w,r,j,t))return
  return go(w,r,null,send,event)
 }
 if(!t.fallen){
  const prev=t.phase
  finishStroke(w,t)
  serviceTravel(w,'builder'+j.who,prev==='mast'?2:prev==='connect'?34:0)
  if(!checkPark(w,t)){
   if(w.park.job.withdraw)return go(w,r,null,send,event)
   if(t.phase==='fill'||t.phase==='connect'||prev===t.phase)return
   if(t.ready)j.done=true
  }
 }
 go(w,r,null,send,event)
}
