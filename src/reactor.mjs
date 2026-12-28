import {parksAndTowers,parkFootprint} from './park-space.mjs'
// The Earth-built 1,500 kg set includes the radiator, eight transportable
// modules and a dedicated power reel. Its inventory is separate from the
// visitor's service hose. All quantities here use SI units except kW, Gy/h.
import {capacity,vehicle} from './rover.mjs'
import {lead,leadOnAuto,withLead} from './site-lead.mjs'
import {clamp,SIGMA,SOLAR,SOIL,SUPPLY,groundTemperature,terrainLight} from './physics.mjs'
import {ground} from './terrain.mjs'
import {towerHub} from './ridge.mjs'
import {armTime,dock} from './realism.mjs'
import {solarStorm} from './radio.mjs'
import {podBlocked} from './town-space.mjs'
import {standing,everyCell} from './yards.mjs'
import {nuclearDose} from './nuclear.mjs'

export const REACTOR={x:-300,y:-400,modules:8,kg:180,kw:10,base:.3,height:.8,loads:4}
export const CABLE={length:600,diameter:Math.sqrt(4*10/Math.PI),ohmMetres:2.82e-8,volt:2000,slack:4}
export const reelRadius=length=>Math.sqrt(.05**2+.2**2*clamp(1-length/CABLE.length))
export const separation=(a,b={x:0,y:0})=>Math.hypot(a.x-b.x,a.y-b.y)
export function wire(length,volt=CABLE.volt,mm=CABLE.diameter,kw=REACTOR.kw){
 const section=Math.PI*(mm*.0005)**2
 const ohms=2*CABLE.ohmMetres*length/section,amps=kw*1000/volt
 const loss=ohms*amps**2/1000
 return {ohms,amps,loss,net:Math.max(0,kw-loss),kg:length*(2*section*2700+.046)}
}
// Series resistance of the imported 10 mm² pair and a bare 5 mm² extension.
export function mixedWire(length,volt,kw=REACTOR.kw){
 if(length<=CABLE.length)return wire(length,volt,CABLE.diameter,kw)
 const extra=length-CABLE.length,first=wire(CABLE.length,volt,CABLE.diameter,kw)
 const second=wire(extra,volt,CABLE.diameter/Math.SQRT2,kw)
 const loss=first.loss+second.loss
 return {amps:first.amps,loss,net:Math.max(0,kw-loss),ohms:first.ohms+second.ohms,kg:first.kg+extra*.037}
}
// The shield is a compacted annulus in the folded retaining skirt.
export const thickness=kg=>Math.sqrt(REACTOR.base**2+kg/(Math.PI*REACTOR.height*SOIL.rho))-REACTOR.base
export const doseRate=(metres,soil=0,kw=REACTOR.kw)=>10*(kw/REACTOR.kw)*2**(-soil/.125)/Math.max(1,metres)**2
export const survival=(gy=0,scale=100)=>Math.exp(-gy/scale)
// Two 2 x 2 m upright east-west wings radiate from both faces. Half of
// their view is ground. Only the sun-facing side absorbs direct light.
export function radiatorKw(temp,sun){
 return Math.max(0,(16*.9*SIGMA*(450**4-.5*SOIL.emissivity*temp**4)-
  8*.1*SOLAR*sun.vis*Math.abs(sun.y||0))/1000)
}
export function reactorOutput(f,sun,temp,w){
 if(!f?.running||!f.ready)return null
 if(w&&sun.az!=null){
  temp=groundTemperature(sun,f.x,f.y,w)
  const vis=terrainLight(sun,f.x,f.y,ground(f.x,f.y,w)+2.4,w)
  sun={y:sun.y,vis}
 }
 const cooling=radiatorKw(temp,sun),kw=Math.min(REACTOR.kw,cooling/3)
 return {...mixedWire(f.length,f.volt,kw),kw,cooling,rate:doseRate(separation(f),thickness(f.shield),kw)}
}
// Silicon-equivalent absorbed dose (Gy/h). The reactor skirt shadows
// the direct source only. It cannot cover the sky over the instruments.
export const spaceDoseRate=(storm,kg=0)=>13e-6*2**(-kg/(.5*SOIL.rho))+(storm?.03*2**(-kg/(.125*SOIL.rho)):0)
export function reactorInterval(w,s){
 const small=s.rates.fission?.rate||0,direct=small+nuclearDose(w,{x:0,y:0}),space=w.realism?.radiation
 if(!direct&&!space)return
 const storm=space&&solarStorm(w.seed,w.t)
 const rate=kg=>direct+(space?spaceDoseRate(storm,kg):0)
 s.dose={rate:rate(0),coreRate:rate(w.health?.core?.shield),rackRate:rate(w.health?.rack?.shield),
  core:w.coreDose||0,rack:w.rackDose||0,optics:w.opticsDose||0}
 // Like the unshielded camera, a mounted film receives direct reactor
 // dose even if the optional wear and space-weather ledgers are off.
 if(s.rates.pv)for(const c of everyCell(w))if(c.k==='pv')(s.dose.pv??={})[c.id]=c.pvDose||0
 for(const t of parksAndTowers(w))if(t.ready){
  const pv=s.dose.pv??={}
  pv[t.id]=t.pvDose||0
  if(direct){
   let local=nuclearDose(w,t)
   if(small){
    const f=w.fission,core=ground(f.x,f.y,w)+REACTOR.height/2
    const range=Math.hypot(separation(t,f),(t.cell?t.baseZ+20:towerHub(w,t))-core)
    local+=doseRate(range,thickness(f.shield),s.rates.fission.kw)
   }
   const tower=s.dose.remoteRate??={}
   tower[t.id]=local+(space?spaceDoseRate(storm):0)
  }
 }
}
export function reactorTick(w,s,dt){
 if(w.fission?.extension&&w.fission.length>CABLE.length&&s.rates.fission?.net>0&&dt>0&&s.rates.draw*s.rates.grid>0)w.metal.transmitted=true
 if(!s.dose)return
 const {rate,coreRate,rackRate,core,rack,optics}=s.dose
 w.coreDose=core+coreRate*dt/3600
 if(w.equipment.rack)w.rackDose=rack+rackRate*dt/3600
 if(w.equipment.science)w.opticsDose=optics+rate*dt/3600
 if(s.dose.pv)for(const c of everyCell(w))if(c.k==='pv'&&s.dose.pv[c.id]!=null){
  c.pvDose=s.dose.pv[c.id]+rate*dt/3600
  const h=w.health?.['cell'+c.id]
  if(h)h.dose=c.pvDose
 }
 for(const t of parksAndTowers(w))if(t.ready&&s.dose.pv?.[t.id]!=null){
  const towerRate=s.dose.remoteRate?.[t.id]??rate
  t.pvDose=s.dose.pv[t.id]+towerRate*dt/3600
  const h=w.health?.['tower'+t.id]
  if(h)h.dose=t.pvDose
 }
}

const socket=f=>({x:f.x,y:f.y+1.5})
const spool=wire(CABLE.length).kg
const room=f=>REACTOR.loads*200-f.shield
export function reactorQuote(w,kind,p=REACTOR){
 const r=lead(w),f=w.fission
 if(w.tip)return 'down'
 if(!w.realism.remote)return 'intro'
 if(!w.equipment.reactor)return 'missing'
 if(kind==='start'||kind==='stop'){
  if(!f?.ready||f.running===(kind==='start'))return 'state'
  return w.grid>0?'':'power'
 }
 if(kind==='recall')return f?.work?.phase==='lay'&&r.stalled?'':'state'
 if(f?.work||r?.remote)return 'busy'
 if(!r||!vehicle(r).arm||kind==='deploy'&&vehicle(r).cap<REACTOR.kg||leadOnAuto(w)||r.service||r.serviced||r.load||r.hold||r.goal||r.installing||r.loading||r.ramp||r.unloading||
   r.recharging||r.dig||r.grade||Math.abs(r.v)>.04)return 'rover'
 if(kind==='shield')return !f?.ready||!room(f)?'state':w.tailings>0?'':'soil'
 if(kind==='reel'||kind==='extend'){
  if(f?.modules!==REACTOR.modules||f.ready||kind==='extend'&&f.extension)return 'state'
  return kind==='extend'&&!w.metal.stock.cable?'stock':''
 }
 if(kind!=='deploy'||f)return 'state'
 if(!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.y> -5||
    ![500,1000,2000].includes(p.volt??CABLE.volt))return 'site'
 if(p.extension&&!(p.extension===100&&w.metal.stock.cable>=1))return 'stock'
 if(separation(socket(p),dock)+CABLE.slack>CABLE.length+(p.extension||0))return 'length'
 const z=ground(p.x,p.y,w)
 for(const dx of [-.5,.5])for(const dy of [-.5,.5]){
  if(Math.abs(ground(p.x+dx,p.y+dy,w)-z)>.2*Math.hypot(dx,dy))return 'grade'
 }
 if(podBlocked(w,p.x,p.y,3)||[...standing(w),...w.jobs.map(j=>j.dest)].some(c=>c&&separation(c,p)<3.2)||
   parkFootprint(w,p.x,p.y,4)||w.winter?.towers.some(t=>separation(t,p)<5)||
   w.rovers.some(a=>separation(a,p)<1.5)||separation(p,w.port)<5||
   [...w.landers,w.order].some(l=>l&&separation(p,l)<3+SUPPLY[l.tier].foot))return 'site'
 return ''
}

export function startReactor(w,kind,p=REACTOR,send,event){
 const err=reactorQuote(w,kind,p)
 if(err)return err
 const r=lead(w)
 const f=w.fission||{x:p.x,y:p.y,volt:p.volt??CABLE.volt,modules:0,moved:0,wings:0,
  ready:false,running:false,shield:0,length:0,line:[]}
 if(kind==='start'||kind==='stop'){
  f.running=kind==='start';w.span=null
  return ''
 }
 if(kind==='recall'){
  // Keep the end on the vehicle and retrace the deployed wire to the dock.
  if(!send(w,r,dock))return 'route'
  r.path=f.line.slice().reverse()
  f.work.phase='wind'
  return ''
 }
 if(kind==='deploy'){
  // A dry path check prevents stranding a module at the dock when the
  // destination is physically inside a crater wall or blocked by a pod.
  const probe={...r,...dock}
  const trial={...w,fission:f,rovers:withLead(w,probe)}
  if(!send(trial,probe,socket(f)))return 'route'
 }
 if(!send(w,r,dock))return 'route'
 if(kind==='extend'||kind==='deploy'&&p.extension){f.extension=100;w.metal.stock.cable--}
 w.fission=f
 r.service='reactor'
 f.work={phase:'dock',soil:kind==='shield',progress:0}
 return ''
}

// Every actual detour costs cable. Length includes both service loops.
const reelKg=f=>spool+(f.extension||0)*.037
export function payCable(w,r){
 const f=w.fission,j=f.work
 if(j.phase==='wind'){
  while(f.line.length>1&&separation(f.line.at(-2),r)<separation(f.line.at(-1),r))f.line.pop()
  f.length=f.line.at(-1).length
  r.load=Math.max(0,reelKg(f)-mixedWire(f.length,f.volt).kg)
 }else if(j.phase==='lay'){
  const last=f.line.at(-1),d=separation(last,r)
  if(d<.2&&r.goal)return
  const length=f.length+Math.hypot(d,ground(last.x,last.y,w)-ground(r.x,r.y,w))
  if(length>CABLE.length+(f.extension||0))return false
  f.length=length
  f.line.push({x:r.x,y:r.y,length})
  r.load=Math.max(0,reelKg(f)-mixedWire(length,f.volt).kg)
 }
}

export function reactorArm(w,r,seconds,send,event){
 const f=w.fission,j=f.work
 if(r.stalled)return
 const go=(phase,goal)=>{
  j.phase=phase;j.progress=0
  delete r.fissionArm
  r.watts=60
  if(!send(w,r,goal))event(w,'stalled')
 }
 const finish=()=>{
  delete r.service;delete r.fissionArm
  r.watts=60;f.work=null
  event(w,'installed')
 }
 r.pull=r.v=r.w=0
 if(j.phase==='return')return finish()
 if(j.phase==='wind'){
  f.moved-=spool;w.fixedRev=-1
  f.line=[];f.length=0;r.load=0
  return finish()
 }
 if(j.phase==='dock'){
  if(w.realism.battery&&r.kwh<capacity(r)){
   r.recharging=true
   return
  }
  r.fissionArm=true;j.phase='load'
 }
 if(j.phase==='lay'){
  if(payCable(w,r)===false){
   r.stalled=true;event(w,'stalled')
   return
  }
  j.phase='plug'
 }
 if(j.phase==='place'||j.phase==='plug'||j.phase==='grade'){
  const delta=Math.atan2(Math.sin(-Math.PI/2-r.a),Math.cos(-Math.PI/2-r.a))
  const turn=seconds*(w.realism.drive?.3:1.8)
  r.a+=clamp(delta,-turn,turn)
  if(Math.abs(delta)>turn)return
 }
 // Powered gripping, seating, unfolding and connection use the same
 // collector wrist as the pad. The blade spreads loose soil in the skirt.
 r.watts=560
 const scrape=j.phase==='grade'?r.load/(SOIL.rho*.6*.15*(w.realism.drive?.03:.15)):0
 j.progress=Math.min(1,j.progress+seconds/(4*armTime(w)+scrape))
 if(j.progress<1-1e-10)return
 j.progress=0
 if(j.phase==='load'){
  if(j.soil){
   r.load=Math.min(room(f),w.tailings,vehicle(r).cap)
   if(!r.load)return finish()
   w.tailings-=r.load
   return go('grade',socket(f))
  }
  const reel=f.modules===REACTOR.modules
  r.load=reel?reelKg(f):REACTOR.kg
  f.moved+=reel?spool:r.load;w.fixedRev=-1
  if(reel){
   f.length=CABLE.slack
   f.line=[{x:r.x,y:r.y,length:f.length}]
   r.load-=wire(f.length).kg
  }
  go(reel?'lay':'place',socket(f))
 }else if(j.phase==='place'){
  f.modules++;r.load=0
  if(f.modules===REACTOR.modules)j.phase='wings'
  else go('dock',dock)
 }else if(j.phase==='wings'){
  if(++f.wings===2)go('dock',dock)
 }else if(j.phase==='plug'){
  f.ready=true;f.reserve=r.load;r.load=0
  go('return',dock)
 }else if(j.phase==='grade'){
  f.shield+=r.load;r.load=0
  go('return',dock)
 }
}
