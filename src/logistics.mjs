// Endpoint transfers are committed only at model boundaries. Between
// them the motor integrates from the saved interval origin, like the kiln.
import {clamp,MOON} from './physics.mjs'
import {lastEdit} from './terrain.mjs'
import {armTime,PACK} from './realism.mjs'
import {mixOre} from './geology.mjs'
import {railForce,railJoint,lineClimate,dist,position,cartPotential,railClearance} from './line-physics.mjs'
import {record} from './incidents.mjs'
import {coreControllers,relaySpec} from './elements.mjs'
import {fill,take,displaced} from './line-dispatch.mjs'
import {pipeDemand,pipeInterval,pipeStep} from './line-pipe.mjs'
import {rampJob,loadCart,unloadCart} from './port-ramp.mjs'

const optimized=l=>l.mode==='optimize'
const period=l=>l.period||300
const live=l=>l.mode!=='off'&&!l.fault
const onStand=(l,c)=>c.s===(l.apron||0)||c.s===l.length-(l.apron||0)
const clock=(w,l)=>Math.floor((w.t-l.commissioned)/period(l))
function waiting(w,l,c){
 if(c.phase==='depart')return l.mode==='timed'&&c.last===clock(w,l)
 if(c.phase!=='load')return false
 if(l.freight)return !rampJob(w,l)
 if(l.mode==='full')return l.hopper.kg<100-1e-8
 // The rack can estimate the next bin from its assigned collector.
 if(optimized(l)){
  const r=w.rovers.find(r=>r.haul===l.id)
  return !l.hopper.kg||l.hopper.kg<100&&r?.load>0&&dist(r,l.points.at(-1))<5
 }
 return !l.hopper.kg
}
export function lineLoads(w,add){
 for(const l of w.lines||[])if(l.ready&&l.drive){
  if(l.kind==='pipe'){pipeDemand(w,l,add);continue}
  let watts=l.options.core?coreControllers.core.input:1
  for(const c of l.carts){
   if(l.freight&&c.phase==='load'&&rampJob(w,l))watts+=100
   if(l.options.battery){
    if(onStand(l,c)&&c.kwh<PACK)watts+=500
   }else if(!waiting(w,l,c))watts+=(c.drive||l.drive).input
  }
  const circuit=add('line'+l.id,l.kind,live(l)?watts/1000:0)
  circuit.charging=l.options.battery?l.carts.map(c=>onStand(l,c)&&c.kwh<PACK):null
 }
}

function motorState(w,l,c){
 const p=position(l,c.s),q=position(l,clamp(c.s+c.dir*.5,0,l.length))
 const grade=(q.z-p.z)/(dist(p,q)||1)
 if(l.kind==='rail'&&railForce(l.tare+c.load,grade,l.options.mu).slip)return {speed:0,blocked:'slip'}
 const force=(l.tare+c.load)*MOON.g*(Math.max(0,grade)+.008)
 return {speed:Math.min(l.kind==='rail'?1.2:.65,(c.drive||l.drive).output/force)}
}
function circuit(w,s,l){
 const q=s.rates.loads.find(b=>b.id==='line'+l.id)
 const lost=optimized(l)&&(!s.rates.link||!s.rates.ai||w.radio&&(!w.radio.power||!w.radio.mbps))
 const f=q?.kw&&!lost?q.fraction:0
 return {kw:q?q.kw*q.fraction:0,f,lost:!!lost,charging:q?.charging,branch:q}
}
export function lineInterval(w,s,until){
 // A failed pump stops the motor, but a stranded charge still cools.
 for(const l of w.lines)if(l.ready&&l.kind!=='grid'&&(!l.fault||l.kind==='pipe'&&l.transit)){
  const minute=Math.floor(w.t/60),changed=l.minute!==minute
  const thermal=l.kind==='rail'||l.kind==='pipe'
  if(!l.drive)continue
  const a=(s.routes??={})[l.id]={energy:l.energy,heat:l.heat,failed:!!l.fault,...circuit(w,s,l)}
  if(thermal&&changed){
   l.ambient=lineClimate(w,l,minute)
   l.minute=minute
  }
  if(l.kind==='pipe'){pipeInterval(w,l,a,until);continue}
  a.dust=l.dust||0
  a.lift=l.lift||0
  if(!live(l)||!a.f)continue
  a.carts=l.carts.map((c,i)=>{
   const wait=waiting(w,l,c),m=motorState(w,l,c)
   const charge=a.charging?.[i]
   const stop=wait||charge||l.options.battery&&!c.kwh
   if(charge)until((PACK-c.kwh)*3600/(.45*a.f))
   const eva=w.crew?.eva
   if(l.kind==='rail'&&c.phase==='run'&&(l.carts.length>1||w.lines.some(other=>other!==l&&other.kind==='rail')||
      eva?.phase==='outside'&&dist(position(l,c.s),eva)<2||
      w.rovers.some(r=>dist(position(l,c.s),r)<2)))until(1/30)
   if(wait&&c.phase==='depart')until(l.commissioned+(clock(w,l)+1)*period(l)-w.t)
   const handling=(l.freight&&c.phase==='load'&&rampJob(w,l)?.seconds)||armTime(w)
   if(!stop)until(c.phase==='run'?.25:Math.max(1/30,(handling-(c.q||0))/a.f))
   return {...m,handling,wait,stop,charge,s:c.s,q:c.q||0,kwh:c.kwh,run:c.run}
  })
 }
}
function arrive(w,l,c){
 const parent=l.parent&&w.lines.find(a=>a.id===l.parent)
 if(c.freight){
  const err=unloadCart(w,l,c)
  if(err)return err
 }else if(parent){
  if(parent.fault||l.disconnected||parent.hopper.kg+c.load>400)return 'switch'
  fill(parent.hopper,c.load,c.ice,c.ore,c.fe)
 }else if(c.load){
  const dry=c.load-c.ice
  w.rawOre=mixOre(w.raw,w.rawOre,dry,c.ore)
  w.rawFe=mixOre(w.raw,w.rawFe,dry,c.fe)
  w.raw+=dry;w.ice+=c.ice;w.delivered+=dry;w.autoSieve=true
  w.haulDay=w.haulDay.filter(h=>w.t-h.t<=86400)
  if(dry)w.haulDay.push({t:w.t,kg:dry,line:l.id})
 }
 l.delivered+=c.load
 c.load=c.ice=0;c.phase='depart';c.dir=1
}
function switchPhase(w,l,c){
 if(c.phase==='depart'){
  c.last=clock(w,l);c.phase='run'
 }else if(c.phase==='load'){
  if(l.freight){
   const err=loadCart(w,l,c)
   if(err)return err
  }else Object.assign(c,take(l.hopper,Math.min(100,l.hopper.kg)))
  c.dir=-1;c.phase='run'
 }else if(c.phase==='unload'){
  const error=arrive(w,l,c)
  if(error)return error
 }
 c.q=0
 const spec=relaySpec('relayFe',l.id^w.seed)
 l.pulses=(l.pulses||0)+1
 if(w.realism.wear&&l.pulses>=Math.min(spec.life,spec.jamAt))l.fault='relay'
}
const protectedLine=l=>l.options.signals&&!l.bypass
function block(w,l,c,next){
 // One 10 m block on either side of a switch is reserved by occupancy.
 // For a crossing of two routes test the actual prospective separation.
 const p=position(l,next),priorPoint=position(l,c.s)
 const eva=w.crew?.eva
 if(eva?.phase==='outside'&&Math.abs(eva.z-p.z)<1.4&&dist(p,eva)<.85&&dist(p,eva)<dist(priorPoint,eva)){
  if(eva.unlimited)return 'block'
  eva.collision=w.t
  l.fault='collision';l.faultAt=c.s
  return l.fault
 }
 for(const r of w.rovers){
  if(dist(p,r)<railClearance&&dist(p,r)<dist(priorPoint,r)){
   r.damage=1
   l.fault='collision';l.faultAt=c.s
   return l.fault
  }
 }
 for(const other of w.lines){
  if(other.kind!=='rail'||!other.ready)continue
  for(const b of other.carts){
   if(b===c)continue
   const same=l===other
   const gap=same?Math.abs(b.s-next):dist(p,position(other,b.s))
   if(gap>=10)continue
   const prior=same?Math.abs(b.s-c.s):dist(position(l,c.s),position(other,b.s))
   if(gap>=prior&&prior>0)continue
   if(protectedLine(l)&&gap<(same?10:2))return 'block'
   if(gap<1){
    l.fault=other.fault='collision'
    other.faultAt=b.s;l.faultAt=c.s
    return 'collision'
   }
  }
 }
}
function runCart(w,l,c,m,a,dt,end){
 if(l.fault)return l.fault
 if(m.stop)return m.wait?(c.phase==='depart'?'clock':'hopper'):m.charge?'charge':'emptyPack'
 const drive=c.drive||l.drive
 const active=Math.min(dt*a.f,l.options.battery?m.kwh*3.6e6/drive.input:Infinity)
 if(l.options.battery)c.kwh=Math.max(0,m.kwh-active*drive.input/3.6e6)
 c.run=m.run+active
 if(w.realism.wear&&c.run>drive.hours*3600&&end)l.fault='motor'
 if(c.phase!=='run'){
  c.q=m.q+active
  if(end&&c.q>=(m.handling||armTime(w))-1e-8){
   const error=switchPhase(w,l,c)
   if(error&&l.freight)c.q=0
   return error
  }
  return
 }
 if(!m.speed)return m.blocked
 const pad=l.apron||0
 const next=clamp(m.s+c.dir*active*m.speed,pad,l.length-pad)
 if(l.kind==='rail'){
  const result=block(w,l,c,next)
  if(result)return result
 }
 c.s=next
 if(end&&onStand(l,c))c.phase=c.dir===1?'load':'unload'
}
function inspect(w,l){
 if(l.checkedRev!==w.terrain.rev){
  const supports=l.kind==='rope'?[l.points[0],...l.spans.map(s=>s.b)]:l.points
  // Every support was checked at checkedRev. Only an overlapping
  // terrain edit can now have changed its height.
  const edit=l.checkedRev==null?null:lastEdit(w.terrain,l.checkedRev)
  for(const p of supports){
   if(edit&&(Math.abs(p.x-edit.x)>edit.radius||Math.abs(p.y-edit.y)>edit.radius))continue
   if(displaced(w,p)){l.fault='foundation';l.faultAt=p.s;break}
  }
  l.checkedRev=w.terrain.rev
 }
 if(l.kind==='rail'){
  l.expansion=railJoint(1,Math.max(...l.ambient)-100,l.options.gap)
  if(l.expansion.buckled)l.fault='buckled'
  if(!l.options.battery&&l.dust>=.004)l.fault='short'
 }
}
export function lineStep(w,s,dt,end){
 if(!s.routes)return
 for(const l of w.lines){
  const a=s.routes[l.id]
  if(!a)continue
  l.energy=a.energy+dt*a.kw/3600
  if(l.kind==='pipe')pipeStep(w,l,a,dt,end)
  else{
   let stored=0,lift=0
   l.blocked=a.lost?'link':live(l)&&!a.f?'power':''
   if(w.realism.charged&&!l.options.battery&&l.kind==='rail')
    l.dust=a.dust+.0006*dt/86400*clamp(1-Math.abs(w.sun.el-w.sun.horizon)/.01)
   if(a.carts)for(const [i,c] of l.carts.entries()){
    const m=a.carts[i]
    if(m.charge)c.kwh=Math.min(PACK,m.kwh+dt*.45*a.f/3600)
    l.blocked=runCart(w,l,c,m,a,dt,end)||l.blocked
    if(c.s!==m.s)lift+=cartPotential(l,m.s,c.s,c.load)
    stored+=c.kwh-m.kwh
   }
   // All rolling, reduction, coil and brake work ends as local heat.
   l.lift=a.lift+lift
   l.heat=a.heat+dt*a.kw/3600-stored-lift
  }
  if(end&&!a.failed){
   inspect(w,l)
   if(l.fault)record(w,'failure','line'+l.id,l.fault)
  }
 }
}
