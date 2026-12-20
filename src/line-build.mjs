// The hold only reserves kits. Nothing leaves it until a real vehicle
// reaches the hoist. The builder rides on the deck between work sites.
import {capacity,vehicle} from './rover.mjs'
import {podBlocked} from './town-space.mjs'
import {driverFootprint} from './driver-physics.mjs'
import {E_SINTER} from './physics.mjs'
import {ground,ICE_BASIN,NEAR_ICE} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {armTime,dock} from './realism.mjs'
import {metalMass} from './metallurgy.mjs'
import {vitaminMass} from './vitamins.mjs'
import {takeCores} from './steel.mjs'
import {elementEarth,takeElement} from './elements.mjs'
import {available,serviceTravel} from './reliability.mjs'
import {maintenanceState} from './maintenance.mjs'
import {motor} from './drives.mjs'
import {gridQuote} from './line-grid.mjs'
import {gradeLimit,railJoint,tube,pipeHead,catenary,dist,position,turnRadius,constructionTime} from './line-physics.mjs'

export const kinds=['road','rail','rope','pipe','grid']
const anchor=(w,p)=>w.lines.find(l=>l.ready&&l.carts.length&&dist(p,l.points.at(-1))<.1)
const valid=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)&&surveyed(p.x,p.y)
export function crewFree(w,i){
 const job=w.maintenance?.active
 return i<w.equipment.builder&&!w.lost.includes(i)&&available(w,'builder'+i)&&
  !w.jobs.some(j=>j.who===i)&&![job?.actor,job?.target].includes('builder'+i)&&!(w.pilot?.kind==='builder'&&w.pilot.who===i)
}
export function collectorFree(w){
 const r=w.rovers[0]
 return r&&vehicle(r).arm&&!r.remote&&!r.serviced&&!r.service&&!r.load&&!r.hold&&!r.goal&&!r.ramp&&!r.loading&&!r.installing&&
  !r.unloading&&!r.waitDock&&!r.grade&&!r.dig&&!r.recharging&&!r.tools&&!w.aiAuto&&available(w,'rover0')&&Math.abs(r.v)<=.04
}
export function stock(w,k){
 return k==='feed'?w.feed-w.packedFeed:vitaminMass[k]?w.equipment[k]:w.metal.stock[k]
}
function profile(w,waypoints){
 let length=0,grade=0,radius=1e6
 const points=[],corners=[]
 function sample(x,y){
  const z=ground(x,y,w),p={x,y,z},last=points.at(-1)
  if(last){
   const run=dist(p,last)
   length+=Math.hypot(run,z-last.z)
   grade=Math.max(grade,Math.abs(z-last.z)/run)
  }
  points.push({...p,s:length})
 }
 sample(waypoints[0].x,waypoints[0].y)
 corners.push(points[0])
 for(let i=1;i<waypoints.length;i++){
  const a=waypoints[i-1],b=waypoints[i],c=waypoints[i+1],run=dist(a,b)
  if(run<.5)return null
  if(c){
   const cos=((b.x-a.x)*(c.x-b.x)+(b.y-a.y)*(c.y-b.y))/(run*dist(b,c))
   radius=Math.min(radius,turnRadius(run,dist(b,c),cos))
  }
  const n=Math.ceil(run)
  for(let j=1;j<=n;j++)sample(a.x+(b.x-a.x)*j/n,a.y+(b.y-a.y)*j/n)
  corners.push(points.at(-1))
 }
 return {points,corners,length,grade,radius}
}
function supports(l){
 const {corners,options:o,spans}=l
 for(let i=1;i<corners.length;i++){
  let a=corners[i-1]
  const b=corners[i],n=Math.ceil((b.s-a.s)/40)
  for(let j=n;j>0;j--){
   const p=j===1?b:position(l,a.s+(b.s-a.s)/j)
   const {sag,tension,length}=catenary(dist(a,p),o.tension,120)
   const rise=p.z-a.z
   spans.push({a,b:p,sag,tension:tension+o.tension*Math.abs(rise)/dist(a,p),wire:Math.hypot(length,rise)})
   for(const q of l.points)if(q.s>=a.s&&q.s<=p.s){
    const t=(q.s-a.s)/(p.s-a.s)
    if(a.z+t*rise+4-4*t*(1-t)*sag-q.z<1.4)l.warn='clearance'
   }
   a=p
  }
 }
}
export function lineQuote(w,kind,waypoints,options={}){
 const invalid={err:'range',points:[],parts:{}}
 if(!kinds.includes(kind)||!Array.isArray(waypoints)||waypoints.length<2||waypoints.length>32||
    !waypoints.every(valid)||!options||typeof options!=='object')return invalid
 const path=profile(w,waypoints)
 if(!path||path.length<2||path.length>3000)return invalid
 const o={mu:.18,gap:4,tension:1200,fluid:'water',wall:.25,pressure:.5,count:1,...options}
 for(const key of ['battery','signals','core','insulated','buried','wrap','heated']){
  if(o[key]!=null&&typeof o[key]!=='boolean')return invalid
 }
 if(kind!=='rail')o.battery=o.signals=false
 if(kind!=='pipe')o.buried=false
 const l={...path,id:w.uid,kind,options:o,spans:[],built:0,ready:false,carts:[],delivered:0,energy:0,heat:0,
  losses:0,mode:'off',fault:'',blocked:'',warn:'',err:''}
 const {length,points,grade,radius}=l,first=points[0],end=points.at(-1)
 const steps=Math.ceil(length),reels=Math.ceil(length/100)
 const carrier=kind==='rail'||kind==='rope'
 if(carrier||kind==='pipe'){
  if(dist(first,dock)>.15){
   const parent=anchor(w,first)
   if(!parent||!carrier)l.err='dock'
   else l.parent=parent.id
  }
  l.iceSite=dist(end,ICE_BASIN)<=5||dist(end,NEAR_ICE)<=3
 }
 let parts={}
 if(kind==='road'){
  parts={feed:8*length}
  if(grade>.2||radius<1.2)l.err='grade'
 }else if(kind==='grid'){
  const grid=gridQuote(w,l)
  parts=grid.parts||{}
  if(grid.err)l.err=grid.err
 }else if(kind==='pipe'){
  if(!['water','oxygen','hydrogen'].includes(o.fluid)||![o.wall,o.pressure].every(Number.isFinite)||
    o.wall<.1||o.wall>4||o.pressure<.01||o.pressure>30)return invalid
  l.tube=tube(10,o.wall,o.pressure,o.wrap?.25:0)
  l.head={out:pipeHead(l,true),in:pipeHead(l,false)}
  parts={plate:length*l.tube.kgM,motor:1,driver:1,cable:reels}
  if(o.insulated)parts.insulation=Math.ceil(length/20)
  if(o.wrap)parts.fiber=length*.025
  if(l.tube.burst)l.warn='burst'
  l.tank=0;l.transit=0;l.leaked=0;l.vented=0;l.processed=0;l.buffer=0
 }else{
  const n=kind==='rail'?o.count:1
  l.tare=kind==='rail'?15.5+(o.battery?8:0):12
  if(!Number.isInteger(n)||n<1||n>2)return invalid
  parts={motor:n,driver:n,relayFe:o.signals?2:1,cable:reels}
  if(o.core)parts.rackCore=1
  if(kind==='rail'){
   if(![o.mu,o.gap].every(Number.isFinite)||o.mu<.05||o.mu>.3||o.gap<0||o.gap>10)return invalid
   if(length<4||n===2&&length<6)l.err='range'
   parts.rail=2*steps;parts.feed=3*steps;parts.wheel=n
   if(o.battery)parts.pack=n
   l.apron=1.35
   if(grade>gradeLimit(o.mu))l.warn='slip'
   if(radius<4)l.err='curve'
   l.joint=railJoint(1,250,o.gap)
   if(l.joint.buckled)l.warn='buckled'
  }else{
   if(!Number.isFinite(o.tension)||o.tension<100||o.tension>10000)return invalid
   supports(l)
   parts.feed=12*(1+l.spans.length)
   parts.fiber=.05*l.spans.reduce((m,s)=>m+s.wire,0)
   if(l.spans.some(s=>s.tension>2200))l.warn='snap'
  }
  l.hopper={kg:0,ice:0}
 }
 if(kind==='rope'&&(podBlocked(w,first.x,first.y,.6)||l.spans.some(({b})=>podBlocked(w,b.x,b.y,.6))))l.err='site'
 if(kind!=='rope'&&points.some(p=>podBlocked(w,p.x,p.y,.6)||p.x> -8.4&&p.x<.35&&Math.abs(p.y)<1.84||
   !o.buried&&driverFootprint(w,p.x,p.y,.6,true)||w.landers.some(b=>dist(p,b)<1.6)||
   w.winter.towers.some(t=>dist(p,t)<1.25&&Math.min(dist(end,t),dist(first,t))>2)||
   w.fission&&dist(p,w.fission)<1.2&&Math.min(dist(end,w.fission),dist(first,w.fission))>2))l.err='site'
 const {metal,equipment:e}=w
 const busy=w.maintenance?.active
 const who=Array.from({length:e.builder},(_,i)=>i).find(i=>crewFree(w,i))
 const builderKg=metal.builders[who]?.mass||60
 l.parts=parts
 l.kg=0;l.local=0;l.missing=[]
 for(const [k,n] of Object.entries(parts)){
  const mass=(metalMass[k]||vitaminMass[k]||1)*n
  l.kg+=mass
  l.local+=mass-(vitaminMass[k]||elementEarth[k]||(k==='motor'?.5:0))*n
  if(!(stock(w,k)+1e-9>=n))l.missing.push(k)
 }
 l.builder=who;l.builderKg=builderKg;l.trips=Math.ceil(l.kg/(vehicle(w.rovers[0]).cap-builderKg))
 if(options.trip!=null){
  if(!Number.isInteger(options.trip)||options.trip<5||options.trip>600)return invalid
  l.trips=Math.max(l.trips,Math.ceil(l.length/options.trip))
 }
 l.joules=(parts.feed||0)*E_SINTER
 l.seconds=constructionTime(l.joules,length,l.trips,dist(first,dock),w.realism.drive?.18:1.5,armTime(w),o.buried)
 l.err||=w.tip?'down':!e.rails||who==null||builderKg>=vehicle(w.rovers[0]).cap?'builder':parts.feed&&!e.furnace?'furnace':
  !collectorFree(w)?'rover':
  w.lineWork||parts.feed&&(w.jobs.some(j=>j.p<1)||w.port.work?.phase==='print'||busy?.phase==='print')?'busy':
  l.missing.length?'metal':''
 return l
}

export function startLine(w,kind,waypoints,o,send){
 const l=lineQuote(w,kind,waypoints,o)
 if(l.err)return l.err
 const r=w.rovers[0]
 if(!send(w,r,dock))return 'route'
 for(const [k,n] of Object.entries(l.parts)){
  if(k==='feed')w.feed-=n
  else if(vitaminMass[k])w.equipment[k]-=n
  else w.metal.stock[k]=Math.max(0,w.metal.stock[k]-n)
  if(k==='laminations'||k==='motor')l.cores=takeCores(w.metal,k,n)
  if(k==='rackCore')l.memory=takeElement(w.metal,k,n)
 }
 if(l.parts.motor)l.drive=driveRating(l.cores[0])
 l.id=w.uid++
 w.lines.push(l)
 w.lineWork={id:l.id,who:l.builder,phase:l.joules?'print':'dock',left:l.joules,q:0,stored:l.kg,installed:0,trip:0}
 r.service='line'
 w.span=null;w.fixedRev=-1
 return ''
}

// Use the laying crew and its single dispatch slot. Only the failed
// common switch is changed. A short and the trip relay belong to the line.
export function replaceSwitch(w,id,send){
 const l=w.lines.find(a=>a.ready&&a.id===id&&a.grid)
 if(!l?.grid.burned)return 'missing'
 if(l.grid.mode!=='open'||w.lineWork||!collectorFree(w))return 'busy'
 if(!(w.metal.stock.relayFe>=1))return 'metal'
 const who=Array.from({length:w.equipment.builder},(_,i)=>i).find(i=>crewFree(w,i))
 const builderKg=w.metal.builders[who]?.mass||60
 if(!w.equipment.rails||who==null||builderKg+metalMass.relayFe>vehicle(w.rovers[0]).cap)return 'builder'
 const r=w.rovers[0]
 if(!send(w,r,dock))return 'route'
 w.metal.stock.relayFe--
 w.lineWork={id,who,builderKg,replace:true,phase:'dock',stored:metalMass.relayFe,q:0}
 r.service='line'
 w.span=null
 return ''
}

function driveRating(lot){
 const {input,output,hours}=motor('earth',1,lot)
 return {input,output,hours}
}
// A recall returns the unused part of the current load to its reserved
// pile. Nothing already fired, installed or in transit is refunded.
export function changeCrew(w,id,action,send){
 const l=w.lines.find(a=>a.id===id&&!a.ready),r=w.rovers[0]
 const job=w.lineWork
 if(action==='recall'&&job?.replace&&job.id===id){
  if(job.phase==='return')return 'busy'
  if(!send(w,r,dock))return 'route'
  job.cancel=true;job.phase='return';job.q=0
  w.span=null
  return ''
 }
 if(!l)return 'missing'
 if(action==='resume'){
  if(!l.paused||w.lineWork||!collectorFree(w)||!crewFree(w,l.builder)||
     (w.metal.builders[l.builder]?.mass||60)!==l.builderKg)return 'busy'
  if(!send(w,r,dock))return 'route'
  w.lineWork=l.paused
  delete l.paused
  r.service='line'
 }else{
  const j=w.lineWork
  if(j?.id!==id||j.phase==='print'||j.phase==='recall')return 'busy'
  if(!send(w,r,dock))return 'route'
  j.phase='recall';j.q=0
 }
 return ''
}

export function lineFurnace(w,s,until){
 if(w.lineWork?.phase!=='print')return
 s.lineJ=w.lineWork.left
 if(s.rates.print)until(s.lineJ/(1000*s.rates.print))
}
export function sinterLine(w,s,dt,end){
 if(s.lineJ==null)return
 const job=w.lineWork
 job.left=Math.max(0,s.lineJ-1000*s.rates.print*dt)
 if(end&&job.left<1e-6){
  job.phase='dock'
  if(job.town)return
  const l=w.lines.find(a=>a.id===job.id)
  l.sinterKwh=l.joules/3.6e6
 }
}
function siteGoal(w,p){
 for(const t of [...w.winter.towers,w.fission])if(t&&dist(p,t)<1.7){
  const d=dist(t,dock)
  return {x:t.x+(dock.x-t.x)*1.95/d,y:t.y+(dock.y-t.y)*1.95/d}
 }
 if(p.y> -3.45&&p.y<=-2&&Math.abs(p.x+1)<1.45)return {x:p.x,y:-3.65}
 return {x:p.x,y:p.y}
}
export function lineArm(w,r,seconds,send,event){
 const j=w.lineWork,l=w.lines.find(a=>a.id===j.id)
 if(r.stalled)return
 r.w=r.pull=r.v=0
 r.watts=60
 const goto=(phase,p)=>{
  j.phase=phase;j.q=0
  if(!send(w,r,siteGoal(w,p)))event(w,'stalled')
 }
 const work=units=>{
  r.watts=460
  j.q+=seconds/(armTime(w)*units)
  if(j.q<1-1e-10)return false
  j.q=0
  return true
 }
 if(j.phase==='print')return
 if(j.replace){
  if(j.phase==='return'){
   if(r.lineBuilder!=null&&!work(4))return
   if(j.cancel)w.metal.stock.relayFe++
   else event(w,'installed')
   delete w.lineWork;delete r.service;delete r.lineBuilder
   r.load=0;r.watts=60;w.fixedRev=-1
   return
  }
  if(!available(w,'builder'+j.who))return
  const g=l.grid,p=l.points.at(g.reverse?0:-1)
  if(j.phase==='dock'){
   if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
   j.phase='load'
  }
  if(j.phase==='load'){
   if(!work(4))return
   r.lineBuilder=j.who;r.load=j.builderKg+j.stored;j.stored=0;w.fixedRev=-1
   return goto('replace',p)
  }
  if(dist(r,p)>2.05){r.stalled=true;event(w,'stalled');return}
  if(!work(8))return
  const {x,y}=p
  maintenanceState(w).scrap.push({x,y,z:ground(x,y,w),kg:metalMass.relayFe,target:'grid'+l.id,part:'switch',t:w.t})
  if(!g.replaced){
   l.kg+=metalMass.relayFe;l.local+=metalMass.relayFe
   l.parts.relayFe=(l.parts.relayFe||0)+1
  }
  g.replaced=(g.replaced||0)+1
  g.burned=false;g.damage=0
  r.load=j.builderKg
  return goto('return',dock)
 }
 if(j.phase==='recall'){
  if(r.lineBuilder!=null){
   if(!work(4))return
   const back=Math.max(0,r.load-l.builderKg)
   if(back>1e-8){j.trip--;j.next=back}
   j.stored+=back
   delete r.lineBuilder
   r.load=0;w.fixedRev=-1
  }
  j.phase='dock';l.paused=j
  delete w.lineWork;delete r.service
  r.watts=60
  return
 }
 if(j.phase==='return'||j.phase==='dock'){
  if(r.lineBuilder!=null){
   if(!work(4))return
   delete r.lineBuilder
   r.load=0;w.fixedRev=-1
   if(l.built>=l.length){
    delete w.lineWork;delete r.service
    r.watts=60
    event(w,'installed')
    return
   }
  }
  if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
  j.phase='load'
 }
 if(!available(w,'builder'+l.builder))return
 if(j.phase==='load'){
  if(!work(4))return
  j.trip++
  const kg=j.trip===l.trips?j.stored:Math.min(j.stored,vehicle(r).cap-l.builderKg,j.next??l.kg*(l.options.trip||l.length)/l.length)
  delete j.next
  r.lineBuilder=l.builder;r.load=l.builderKg+kg;w.fixedRev=-1
  j.stored-=kg
  j.stop=j.stored<1e-8?l.length:l.length*(j.installed+kg)/l.kg
  return goto('place',position(l,l.built))
 }
 if(j.phase==='place'){
  if(dist(r,position(l,l.built))>2.05){r.stalled=true;event(w,'stalled');return}
  const next=l.kind==='rope'?l.spans.find(a=>a.b.s>l.built+1e-6)?.b.s:l.built+1
  j.to=Math.min(j.stop,next??l.length)
  return goto('seat',position(l,j.to))
 }
 if(j.phase==='seat'){
  if(dist(r,position(l,j.to))>2.05){r.stalled=true;event(w,'stalled');return}
  const d=j.to-l.built
  if(!work(d*(l.options.buried?3:1)))return
  serviceTravel(w,'builder'+l.builder,d)
  l.built=j.to
  j.installed=l.kg*l.built/l.length
  r.load=l.builderKg+Math.max(0,l.kg-j.stored-j.installed)
  if(l.built<j.stop-1e-8){j.phase='place';return}
  if(l.built>=l.length){
   l.ready=true;l.commissioned=w.t;l.probes=l.points.filter((p,i)=>!(i%10)||p===l.points.at(-1))
   l.temperatures=l.probes.map(()=>290)
   if(l.hopper){
    const apron=l.apron||0
    for(let i=0;i<l.parts.motor;i++)l.carts.push({s:i?l.length-apron:apron,dir:i?-1:1,load:0,ice:0,
     phase:i?'load':'depart',kwh:0,run:0,...(i?{drive:driveRating(l.cores[i])}:{})})
   }
   if(['snap','clearance'].includes(l.warn))l.fault=l.warn
   w.rev++
  }
  return goto('return',dock)
 }
}

