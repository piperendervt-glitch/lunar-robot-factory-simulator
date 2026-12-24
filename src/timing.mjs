// World seconds. Quotes assume rated power. Active ETAs hold the current
// electrical and cooling fractions fixed until the next HUD update.
import {DT,G,ROVER,PLANT,specs,kits,count,track,route,future,distances,vertical,carrying,payload,rates,diggingRate} from './sim.mjs'
import {parkedAt} from './builder-berths.mjs'
import {machineSpeed} from './machine-duty.mjs'
import {SOIL,E_SINTER,cruise,wheel} from './physics.mjs'
import {vehicle,capacity,roverModel} from './rover.mjs'
import {dock,packPower,plugged,driveRates,railRates,sieveWork,assemblyWork,armTime} from './realism.mjs'
import {SCALE,strip} from './terrain.mjs'
import {E_ICE,E_MELT} from './industry.mjs'
import {unroll} from './power.mjs'
import {efficiency} from './reliability.mjs'

const seconds=(joules,kw)=>kw>0?joules/(1000*kw):Infinity
export const sinterSeconds=kg=>seconds(kg*E_SINTER,PLANT.print)
export const sieveSeconds=(kg,w)=>seconds(kg*sieveWork(w),w.equipment.sieve*PLANT.sieve*efficiency(w,'sieve')+count(w,'mill')*specs.mill.kw)
export const digSeconds=(kg,w,r={load:0})=>w?.realism?.excavate?(kg-(r.stroke||0))/diggingRate(r):
 kg/(vehicle(r).width*ROVER.scoop.d*ROVER.scoop.v*SOIL.rho)

// Lower bound for one planned round trip. Routes with a waypoint take
// both legs on each pass. The actual in-progress ETA uses the wheel law.
export function cargoSeconds(w,ramp){
 const via=w.freightRoute?.via
 const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
 const oneWay=via?distance(dock,via)+distance(via,ramp):distance(dock,ramp)
 return 2*oneWay/driveRates(w,ROVER).vmax+PLANT.grip*armTime(w)*(1+Number(w.realism.arm))
}

// Estimate the current route on level ground, without changing the path.
// Use full-slip thrust for acceleration and solve H = Rc for cruising slip.
function roverSeconds(w,r,powerShare){
 const spec=vehicle(r)
 if(!powerShare)return Infinity
 const g=r.grade,{wheels,D,b,scoop}=spec,mass=(r.machine?.mass||spec.mass)+r.load
 const {vmax,yaw,blade}=driveRates(w,spec)
 const load=mass*G/wheels,{H,Rc}=wheel(load,1,D,b),accel=(H-Rc)*wheels/mass
 let lo=0,hi=1
 for(let i=0;i<12;i++){
  const slip=(lo+hi)/2
  if(wheel(load,slip,D,b).H<Rc)lo=slip
  else hi=slip
 }
 const precise=g||r.goal?.id===-4||r.goal?.id===-5||w.fieldControl&&r.goal?.id===-2
 const far=r.goal&&Math.max(Math.abs(r.goal.x),Math.abs(r.goal.y))>26&&Math.hypot(r.goal.x-r.x,r.goal.y-r.y)>3
 const rim=vmax*powerShare,speed=rim*(1-hi)*(precise&&!far?.55:1)
 const turn=angle=>Math.abs(Math.atan2(Math.sin(angle),Math.cos(angle)))/yaw
 // Accelerate, cruise if there is room, then brake to rest.
 const travel=(d,v=0)=>{
  v=Math.min(v,speed)
  const peak=Math.min(speed,Math.sqrt(d*accel+v*v/2))
  if(!peak||peak<v)return v/accel
  return (2*peak-v)/accel+Math.max(0,d-(peak*peak-v*v/2)/accel)/peak
 }
 let t=0,heading=r.a
 if(r.goal){
  const goal=r.goal,radius=precise?.08:goal.id===-1?.75:.67
  let prev=r,length=0
  for(const p of [...(r.path||[]),goal]){
   const dx=p.x-prev.x,dy=p.y-prev.y,d=Math.hypot(dx,dy)
   // Skip waypoints inside the controller's capture radius.
   const capture=goal.tight?spec.D/2:.55
   if(p!==goal&&(d<capture||Math.hypot(p.x-goal.x,p.y-goal.y)<capture))continue
   if(p===goal&&d<radius)break
   const angle=Math.atan2(dy,dx)
   t+=turn(angle-heading);heading=angle;length+=d;prev=p
  }
  t+=travel(Math.max(0,length-radius),Math.abs(r.v))
 }
 if(!g)return t
 // Push north at the blade feed rate, then return directly to the start
 // of the next strip. Future cuts and possible detours are unknown.
 const feed=Math.min(blade,rim),height=(g.end-g.first)/SCALE
 t+=turn(Math.PI/2-heading)+(g.end-g.row)/SCALE/feed
 let center=g.center
 for(let pass=g.pass+1;;pass++){
  const next=strip({...g,pass},scoop)
  if(next.span<=0)break
  const dx=next.center-center
  t+=2*turn(Math.atan2(-height,dx)-Math.PI/2)+travel(Math.hypot(height,dx))+height/feed
  center=next.center
 }
 return t
}

// Run only the speed controller along each straight, with a stop and a
// wheel change at corners. No world mutations or speculative settlement solves.
function railSegment(w,j,back,t){
 const {rail,swap,climb}=railRates(w,PLANT)
 // Match the rated controller step on the extra carriages. A branch
 // receiving almost no power must not make the forecast loop unbounded.
 const dt=j.who>=2?DT*(w.metal?.builders?.[j.who]?.speed||1):DT
 const pts=track(w,j)
 if(back)pts.reverse()
 const at=distances(pts),mass=(w.metal?.builders?.[j.who]?.mass||PLANT.carriage)+(carrying(j)?payload(j):0)
 const accel=Math.min(PLANT.adhesion*G,PLANT.motor/mass)
 const direction=i=>pts[i].map((p,k)=>(p-pts[i-1][k])/(at[i]-at[i-1]))
 let s=back?at.at(-1)-(j.s??at.at(-1)):j.s||0,v=Math.abs(j.v||0),heading=j.a||0
 for(let i=1;i<pts.length;i++){
  if(s>=at[i]-1e-6)continue
  const d=direction(i),up=vertical(pts[i-1],pts[i])
  if(!up){
   // The carriage may travel either way on a pair of rails.
   const angle=Math.atan2(d[1],d[0])
   const turn=Math.abs(Math.asin(Math.sin(angle-heading)))
   // build() ends the jack stroke at 1e-4 rad.
   t+=j.who>=2?Math.ceil(Math.max(0,turn-1e-4)/(swap*dt))*dt:turn/swap
   heading=angle
  }
  while(i+1<pts.length){
   const n=direction(i+1)
   if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<.999)break
   i++
  }
  while(s<at[i]){
   ;[s,v]=cruise(s,v,at[i],up?climb:rail,accel,dt)
   t+=dt
  }
 }
 return {t,heading}
}

// Builders on a siding run empty to the pickup bay first. The placement
// clock ends at attachment. The return clock ends back on the siding.
const returning=j=>j.fixed||j.phase==='back'||j.phase==='park'||j.siding&&j.retreat
export function carriageSeconds(w,j,pace){
 const back=returning(j)
 if(j.stuck||!back&&j.warnings?.includes('rail'))return Infinity
 if(pace==null)pace=j.who>=2?machineSpeed(w.metal?.builders?.[j.who],w.temp)*efficiency(w,'builder'+j.who):1
 if(!pace)return Infinity
 const park=a=>railSegment(w,{...j,a,phase:'park',s:0,v:0},false,0).t
 if(j.phase==='park')return railSegment(w,j,false,0).t/pace
 if(j.siding&&j.phase==='grip'&&j.retreat)return (j.q*armTime(w)+park(j.a))/pace
 let fetch=0
 if(j.who>=2&&(!j.siding||j.phase==='fetch')){
  if(!j.siding){
   const siding=route(w,parkedAt(w,j.who)?.id,true)
   if(!siding)return Infinity
   j={...j,siding,phase:'fetch',s:undefined}
  }
  const {t,heading}=railSegment(w,j,true,0)
  if(j.retreat)return (t+park(heading))/pace
  fetch=t
  j={...j,phase:j.salvage?'out':'grip',s:0,v:0,a:heading}
 }
 const work=unroll(j)+(j.fit?.units||j.undo||0)
 if(!back&&j.phase==='lock')return (j.retreat?j.q:PLANT.place+work-j.q)*armTime(w)/pace
 const handling=back?(j.phase==='lock'?j.retreat?j.q:PLANT.release+work-j.q:0):PLANT.place+work+(j.phase==='out'?0:PLANT.grip-(j.q||0))
 const {t,heading}=railSegment(w,j,back,handling*armTime(w))
 return (fetch+t+(back&&j.siding?park(heading):0))/pace
}

export function estimates(w,q){
 const active=[]
 const add=(kind,seconds,who)=>active.push({kind,seconds,who})
 const {lineKw,sieve,input,extractor,builder,rovers,print,ai,metal,lights}=rates(w)
 if(w.metal?.job)add('metal',metal?.recovery??metal?.seconds??(metal?.dT>0?(1873-w.metal.T)/metal.dT:Infinity))
 const j=w.jobs[0],printing=w.jobs.find(b=>b.p<1)
 if(j?.p>=1)add(returning(j)?'return':'place',carriageSeconds(w,j,builder),j.who)
 if(printing)add('print',seconds(printing.cost*(1-printing.p)*E_SINTER,print),printing.who)
 if(w.progress||lineKw)add('assembly',seconds((1-w.progress)*assemblyWork(w,roverModel(w.roverSpec).kit),lineKw)||Infinity)
 const sieving=seconds(w.raw*sieveWork(w),sieve)
 if(w.raw)add('sieve',sieving)
 if(input?.kg){
  if(input.melt)add('melt',seconds(input.kg*input.energy,extractor))
  const work=input.melt?input.kg*E_ICE+w.water*(E_ICE-E_MELT):input.kg*input.energy
  add('extractor',seconds(work,extractor))
 }
 if(w.order)add('flight',w.tip?Infinity:w.order.left||Infinity)
 for(const [i,r] of w.rovers.entries()){
  const powerShare=!i&&w.aiAuto&&!ai?0:rovers[i]*(1-(r.damage||0))
  if(r.installing)add('fit',powerShare?(r.installing.length*PLANT.place-r.fitTime)*armTime(w)/powerShare:Infinity,i)
  else if(r.loading)add('loading',powerShare?(1-r.loading.p)*PLANT.grip*armTime(w)/powerShare:Infinity,i)
  else if(r.unloading)add('unload',r.unloading/powerShare,i)
  else if(r.waitDock)add('travel',Infinity,i)
  else if(r.grade||r.goal)add(r.grade?'grade':'travel',roverSeconds(w,r,powerShare),i)
  else if(r.dig){
   const kg=Math.min(vehicle(r).cap-r.load,w.sites.find(s=>s.id===r.dig)?.m||0)
   if(kg>0)add('dig',digSeconds(kg,w,r)/powerShare,i)
  }else if(w.realism?.battery&&plugged(r)&&r.kwh<capacity(r)){
   const l=lights.rovers[i]
   const kw=packPower(r,l.supply,false,false,l.charger,l.solar,l.backup)
   add('chargeRover',kw>0?(capacity(r)-r.kwh)*3600/kw:Infinity,i)
  }
 }
 const lines=Math.max(1,Math.min(...kits.map(k=>count(w,k))))
 const assembly=seconds(assemblyWork(w,roverModel(w.roverSpec).kit),lines*kits.reduce((sum,k)=>sum+specs[k].kw,0))
 return {active,assembly,flight:PLANT.flight,print:q&&q.cost?sinterSeconds(q.cost)/efficiency(w,'furnace'):q&&0,
  // A rover crew carries parts to a separate frame, not a deck carriage.
  place:q?.yard!=null?q.eta==null?undefined:Math.max(0,q.eta-(q.cost?sinterSeconds(q.cost):0)):q?.path?carriageSeconds(w.jobs.length?future(w):w,q):undefined}
}
