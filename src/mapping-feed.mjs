// Separate 2 kV outward supply. Ordinary power lines in line-grid carry
// generation back to the base and use a different conductor.
import {MOON,SOIL} from './physics.mjs'
import {wire,CABLE} from './reactor.mjs'
import {dist} from './line-physics.mjs'
import {routeAt} from './line-chart.mjs'
import {ground,rockContact} from './terrain.mjs'
import {localLine,chordHeight} from './radio.mjs'
import {draw} from './incidents.mjs'
import {stripReport,segments} from './mapping-strip.mjs'
import {look} from './mapping-record.mjs'
import {pillarAwake} from './pillar.mjs'
import {PILLAR as P,CHARGER} from './mapping-spec.mjs'

const poleGap=40,radioRange=120,workTime=3300,heartbeat=30
const height=4
const end=f=>f.points.at(-1)
const devices=m=>[...m.worms,...m.pillars,...m.tenders||[]]
const field=m=>m.feeds||[]
const relay=p=>!p.down&&p.wh>0
const aerial=(w,p,h)=>({x:p.x,y:p.y,z:ground(p.x,p.y,w)+h})
const connected=(w,a,b)=>dist(a,b)<=radioRange&&localLine(w,a,b)
const full=(w,f)=>f.ready&&!f.open&&f.on
export const poleSag=d=>.1*MOON.g*d*d/(8*100)

export function cableFlow(length,kw,method){
 const q=wire(length,2000,CABLE.diameter,kw)
 const rise=method==='buried'?1000*q.loss/length*Math.log(.6/.004)/(2*Math.PI*.008):0
 return {...q,rise}
}
export function feedPlan(points,method){
 const path=segments(points)
 if(!path||!['surface','poles','buried'].includes(method)||path.length>1000)return null
 const route=path.legs.map(({a,s})=>({x:a.x,y:a.y,s}))
 const {length}=path
 route.push({x:points.at(-1).x,y:points.at(-1).y,s:length})
 const poles=[]
 if(method==='poles'){
  poles.push(0)
  for(const {s,d} of path.legs){
   const n=Math.ceil(d/poleGap)
   for(let i=1;i<=n;i++)poles.push(s+d*i/n)
  }
 }
 const buried=method==='buried',count=poles.length
 const parts={wireCart:1,surveyWire:Math.ceil(length/100)}
 if(count)Object.assign(parts,{poleRig:1,relayPost:count})
 if(buried)parts.ditchRig=1
 const soil=SOIL.rho*(buried?.1*.3*length:count*Math.PI*.06**2*.8)
 let refill=0
 for(let i=7;i<count-1;i+=8)refill+=2*poles[i]/.1
 return {points:route,length,method,poles,parts,soil,seconds:length/.05+count*workTime+refill+(buried?soil/.008:0)}
}

function demand(w,f){
 if(!full(w,f))return []
 return devices(w.mapping).filter(t=>dist(t,end(f))<=4&&
  field(w.mapping).find(a=>full(w,a)&&dist(t,end(a))<=4)===f)
}
const cycle=(w,f)=>w.t-Math.log1p(-draw(w.seed,'surveyCable'+f.id,f.repairs))*MOON.year/(.001*f.length)
export function faultFeed(w,f,i){
 if(!f?.ready||f.open||!Number.isInteger(i)||i<0||i>=Math.max(1,f.posts.length))return 'invalid'
 const p=f.posts[i]??routeAt(f.points,f.length/2)
 if(f.posts[i])p.down=true
 f.open=true
 f.fault={x:p.x,y:p.y,id:f.id,index:i,t:w.t}
 f.net=0
 f.sent=0
 f.loss=0
 f.next=w.t+heartbeat
 w.span=null
 return ''
}
export function mendFeed(w,f){
 if(f.posts[f.fault.index])f.posts[f.fault.index].down=false
 f.open=false
 f.fault=null
 f.call=null
 f.repairs++
 f.breakAt=cycle(w,f)
 f.next=w.t
}

// During construction the live upstream end powers the cart's motors.
// A round trip to the loading bay is required after every eight poles.
export function feedOrder(w,a){
 const m=w.mapping
 if(a.do==='feed'){
  const plan=feedPlan(a.points,a.method)
  if(!plan||Math.hypot(plan.points[0].x,plan.points[0].y)>CHARGER.radius)return 'invalid'
  if(field(m).some(f=>f.rig.phase!=='park'&&dist(f.points[0],plan.points[0])<1))return 'busy'
  const q=stripReport(w,plan.points,'grid')
  if(q.unknown)return 'unknown'
  if(q.grade>q.limit)return 'gradeLimit'
  if(q.obstructed)return 'rock'
  if(Object.entries(plan.parts).some(([k,n])=>!(w.equipment[k]>=n)))return 'missing'
  for(const [k,n] of Object.entries(plan.parts))w.equipment[k]-=n
  const {x,y}=plan.points[0]
  const f={...plan,id:m.next++,built:0,ready:false,open:false,on:true,auto:true,posts:[],next:w.t,
   rig:{x,y,a:0,s:0,phase:plan.poles.length?'drill':'lay',left:workTime},repairs:0,
   sent:0,loss:0,net:0,used:0,delivered:0,heat:0,dug:0,why:''}
  ;(m.feeds??=[]).push(f)
  w.fixedRev=-1
  return ''
 }
 if(a.do==='beam'){
  if(a.id===0){
   if(m.laser)Object.assign(m.laser,{on:false,input:0,net:0,why:''})
   return ''
  }
  if(!devices(m).some(t=>t.id===a.id))return 'missing'
  if(!m.laser){
   if(!(w.equipment.beamKit>=1))return 'missing'
   w.equipment.beamKit--
   m.laser={used:0,delivered:0,heat:0,dust:0}
   w.fixedRev=-1
  }
  Object.assign(m.laser,{on:true,id:a.id,input:0,net:0,why:''})
  return ''
 }
 const f=field(m).find(p=>p.id===a.id)
 if(!f)return 'missing'
 if(a.do==='switch'){
  f.on=!f.on
  if(!f.on)f.sent=f.loss=f.net=0
 }else if(a.do==='monitor'){
  f.auto=!f.auto
  f.next=w.t
  if(!f.auto)f.call=null
 }else return 'invalid'
 return ''
}

function rigStep(w,f){
 const r=f.rig
 if(!f.on||r.phase==='park'||f.open)return null
 if(r.phase==='drill')return {time:r.left,kw:.16,goal:r.s}
 const back=r.phase==='return'||r.phase==='reload'
 const next=back?0:r.phase==='out'?f.built:f.poles[f.posts.length]??f.length
 const speed=r.phase==='lay'?(f.method==='buried'?1/(20+.1*.3*SOIL.rho/.008):.05):.1
 const corner=back?f.points.findLast(p=>p.s<r.s-1e-8):f.points.find(p=>p.s>r.s+1e-8)
 const goal=back?Math.max(next,r.s-1,corner?.s??0):Math.min(next,r.s+1,corner?.s??f.length)
 const p=routeAt(f.points,goal),d=Math.abs(goal-r.s)
 const grade=d?Math.abs(ground(p.x,p.y,w)-ground(r.x,r.y,w))/d:0
 if(grade>Math.tan(Math.PI/15)||rockContact(w,r.x,r.y,p.x,p.y,.36,.4))return {why:'route'}
 if(w.rovers.some(t=>dist(t,p)<.94)||w.crew?.eva?.phase==='outside'&&dist(w.crew.eva,p)<1)return {why:'traffic'}
 return {goal,time:d/speed,kw:f.method==='buried'&&r.phase==='lay'?.3:.06}
}
function advance(w,f,s,dt,endSpan){
 const r=f.rig
 f.why=s.why||''
 if(!s.time||!s.kw)return
 const elapsed=Math.min(s.time,dt*s.fraction)
 f.used=s.used+s.kw*elapsed/3600
 if(r.phase==='drill')r.left=s.time-elapsed
 else{
  const pos=s.start+(s.goal-s.start)*elapsed/s.time
  const p=routeAt(f.points,pos)
  Object.assign(r,{s:pos,x:p.x,y:p.y,a:p.az+(s.goal<s.start?Math.PI:0)})
  if(r.phase==='lay'){
   f.built=pos
   if(f.method==='buried')f.dug=f.soil*pos/f.length
  }
 }
 if(!endSpan||elapsed<s.time-1e-8)return
 if(r.phase==='drill'){
  const k=f.posts.length
  f.posts.push({x:r.x,y:r.y,s:r.s,stayed:k%4===0||f.points.some(p=>Math.abs(p.s-r.s)<1e-6),down:false,wh:100})
  f.dug=f.soil*f.posts.length/f.poles.length
  r.phase=f.posts.length%8===0&&f.posts.length<f.poles.length?'reload':'lay'
 }else if(r.phase==='return'||r.phase==='reload'){
  if(r.s<1e-8){
   if(r.phase==='return'){
    r.phase='park'
    for(const k of ['wireCart','poleRig','ditchRig'])if(f.parts[k])w.equipment[k]=(w.equipment[k]||0)+1
    w.fixedRev=-1
   }else r.phase='out'
  }
  return
 }else if(r.phase==='out'){
  if(r.s>=f.built-1e-8)r.phase='lay'
  return
 }else if(f.poles.length&&r.s>=f.poles[f.posts.length]-1e-8){
  r.phase='drill'
  r.left=workTime
  return
 }
 if(f.built>=f.length-1e-8){
  f.ready=true
  f.built=f.length
  r.phase='return'
  f.breakAt=cycle(w,f)
  f.next=w.t
  f.scan=w.t+P.period
 }
}

export function repeaters(w){
 return field(w.mapping||{}).flatMap(f=>f.posts.filter(relay).map(p=>aerial(w,p,height)))
}
// Flood acknowledgements only across short, clear links. A single lost
// heartbeat is confirmed by a surviving neighbour before dispatch.
export function monitor(w,f){
 const root=aerial(w,f.points[0],height)
 const poles=repeaters(w),towers=w.mapping.pillars.filter(t=>pillarAwake(w,t)).map(t=>aerial(w,t,t.size||3))
 const live=[...poles,...towers]
 const reached=new Set([root])
 for(const a of reached)for(const b of live)if(!reached.has(b)&&connected(w,a,b))reached.add(b)
 const tipPoint=aerial(w,end(f),height)
 const through=[...reached].some(p=>connected(w,p,tipPoint))
 let margin=0,call=null
 if(f.open&&f.auto){
  const site=aerial(w,f.fault,height)
  margin=[...reached].filter(p=>connected(w,p,site)).length
  if(margin)call={...f.fault,rank:through&&margin>1?4:1}
 }
 return {through,margin,call}
}

// One optical channel, installed and enabled by the operator. Losses at
// the receiver are heat there, not power available to the battery.
export function laserFlow(w,t,dust=0){
 const source=aerial(w,{x:0,y:0},4),dest=aerial(w,t,t.mast>=1?t.size||3:1.2)
 const d=dist(source,dest)
 const stop=why=>({input:0,net:0,heat:0,why})
 if(!d||!localLine(w,source,dest))return stop('shadow')
 const blocked=(p,h,r)=>{
  if(!p||p===t)return false
  const u=(p.x*t.x+p.y*t.y)/(d*d)
  return u>0&&u<1&&Math.hypot(p.x-u*t.x,p.y-u*t.y)<=r&&
   ground(p.x,p.y,w)+h>=chordHeight(source.z,dest.z,u,d)-.12
 }
 if(w.crew?.eva?.phase==='outside'&&blocked(w.crew.eva,2,.6)||
  w.rovers.some(p=>blocked(p,1.6,1))||w.heavy.some(p=>blocked(p,8,5))||
  field(w.mapping).some(f=>f.rig.phase!=='park'&&blocked(f.rig,1.35,.7)||f.posts.some(p=>!p.down&&blocked(p,height,.15)))||
  devices(w.mapping).some(p=>blocked(p,p.mast?p.size||3:1.5,.85)))return stop('traffic')
 const diameter=2.44*1.07e-6*d/.1
 const optical=.2*.5*Math.exp(-dust)*Math.min(1,(.1/diameter)**2)
 return {input:.2,net:optical*.25,heat:optical*.75,why:''}
}
function beam(w){
 const m=w.mapping,l=m.laser,t=l?.on&&devices(m).find(t=>t.id===l.id)
 if(!t||field(m).some(f=>full(w,f)&&dist(t,end(f))<=4))return null
 return laserFlow(w,t,l.dust)
}
const recharge=p=>p.wh<100-1e-8?.012:0
export function feedLoads(w,load){
 for(const f of field(w.mapping)){
  const work=rigStep(w,f)
  if(work?.kw)load('lay'+f.id,'heavyCharge',work.kw)
  if(full(w,f)){
   const kw=demand(w,f).length*.2+f.posts.reduce((k,p)=>k+.024+recharge(p),.024)
   // The source supplies the line losses as well as the rated loads.
   const r=wire(f.length,2000,CABLE.diameter,1).loss
   load('feed'+f.id,'heavyCharge',2*kw/(1+Math.sqrt(1-4*r*kw)))
  }
 }
 const b=beam(w)
 if(b?.input)load('beam','heavyCharge',b.input)
}
export function feedInterval(w,s,until){
 const m=w.mapping,extra={}
 const supply=id=>s.rates?.loads?.find(l=>l.id===id)
 const fraction=id=>supply(id)?.fraction||0
 if(field(m).length)s.feeds=field(m).map(f=>{
  const task=rigStep(w,f)
  if(task){
   task.start=f.rig.s
   task.used=f.used
   task.fraction=fraction('lay'+f.id)
   if(task.fraction)until(task.time/task.fraction)
   else task.why||='power'
  }
  if(f.ready){
   until(Math.max(1/30,f.next-w.t))
   if(w.realism.meteor&&!f.open)until(Math.max(1/30,f.breakAt-w.t))
  }
  const l=supply('feed'+f.id),sent=l?l.kw*l.fraction:0
  const {loss,net,rise}=cableFlow(f.length,sent,f.method)
  const targets=demand(w,f)
  const need=targets.length*.2+f.posts.reduce((k,p)=>k+.024+recharge(p),.024)
  const ratio=Math.min(1,net/need)
  for(const t of targets)extra[t.id]=200*ratio
  const wh=f.posts.map(p=>{
   const rate=p.down?0:ratio*(24+1000*recharge(p))-24
   if(rate<0&&p.wh>0)until(-3600*p.wh/rate)
   if(rate>0&&p.wh<100)until(3600*(100-p.wh)/rate)
   return {wh:p.wh,rate}
  })
  return {task,sent,loss,net,rise,wh,delivered:f.delivered,heat:f.heat}
 })
 if(m.laser){
  const b=beam(w),k=fraction('beam')
  if(b?.input)until(1)
  const net=(b?.net||0)*k
  s.beam={...m.laser,input:(b?.input||0)*k,net,waste:(b?.heat||0)*k,why:b?.why||(b&&!k?'power':'')}
  if(net)extra[m.laser.id]=net*1000
 }
 return extra
}
export function feedStep(w,s,dt,endSpan){
 const m=w.mapping
 for(const [i,q] of (s.feeds||[]).entries()){
  const f=m.feeds[i]
  if(q.task)advance(w,f,q.task,dt,endSpan)
  f.sent=q.sent
  f.net=q.net
  f.loss=q.loss
  f.rise=q.rise
  f.delivered=q.delivered+q.net*dt/3600
  f.heat=q.heat+q.loss*dt/3600
  for(const [j,p] of q.wh.entries())f.posts[j].wh=Math.min(100,Math.max(0,p.wh+p.rate*dt/3600))
  if(!endSpan||!f.ready)continue
  if(!f.open&&w.realism.meteor&&w.t>=f.breakAt)faultFeed(w,f,Math.floor(draw(w.seed,'pole'+f.id,f.repairs)*Math.max(1,f.posts.length)))
  if(w.t>=f.next-1e-8){
   Object.assign(f,monitor(w,f))
   f.next=w.t+heartbeat
  }
  if(w.t>=f.scan-1e-8){
   for(const p of f.posts)if(relay(p)){
    const {changed}=look(w,{x:p.x,y:p.y,height,detail:P.detail,rays:P.rays,by:f.id})
    if(changed.length){
     const {x,y}=changed[0]
     m.news.unshift({x,y,t:w.t,n:changed.length,by:f.id})
     m.news.length=Math.min(20,m.news.length)
    }
   }
   f.scan=w.t+P.period
  }
 }
 const b=s.beam
 if(b)Object.assign(m.laser,{input:b.input,net:b.net,why:b.why,used:b.used+b.input*dt/3600,
  delivered:b.delivered+b.net*dt/3600,heat:b.heat+b.waste*dt/3600,dust:b.dust+(b.on?dt/1e7:0)})
}
