import {wheel,MOON,SOIL,heater} from './physics.mjs'
import {ground} from './terrain.mjs'
import {roughSoil} from './rough.mjs'
import {radioLinks} from './radio.mjs'
import {repeaters} from './mapping-feed.mjs'
import {pillarAwake} from './pillar.mjs'
import {DISCHARGE_EFF} from './rover.mjs'
import {WORM as W,CHARGER,MAP} from './mapping-spec.mjs'
import {coverage,feel,look,knownRocks,cellAt} from './mapping-record.mjs'
import {mappedRoute,mappedClear,mappedAhead} from './mapping-route.mjs'

export function wheelSoil(soil=SOIL){
 if(soil.kc!=null)return soil
 const {f=1,phi=SOIL.phi,c=SOIL.c}=soil
 return {...SOIL,kc:SOIL.kc*f,kphi:SOIL.kphi*f,phi,c}
}

// The hose carries the difference between each axle's thrust and load.
// Solve for one slip at which the sum of these differences vanishes.
export const towForce=grade=>(W.tail+W.hose)*MOON.g*(W.friction*Math.cos(grade)+Math.sin(grade))
function traction(points,D,b){
 let drag=0
 const contacts=[]
 for(const {mass,n,grade,soil,fault} of points){
  if(fault){
   drag+=towForce(grade)
   continue
  }
  const normal=mass*MOON.g*Math.cos(grade)/n
  const sand=wheelSoil(soil)
  const q=wheel(normal,1,D,b,sand)
  drag+=n*q.Rc+mass*MOON.g*Math.sin(grade)
  contacts.push({normal,n,sand})
 }
 const pull=s=>{
  let force=0
  for(const p of contacts)force+=p.n*wheel(p.normal,s,D,b,p.sand).H
  return force
 }
 if(drag<=0)return {slip:0,drag:0}
 if(pull(1)<drag)return {slip:null,drag}
 let lo=0,hi=1
 for(let i=0;i<22;i++){
  const mid=(lo+hi)/2
  if(pull(mid)<drag)lo=mid
  else hi=mid
 }
 return {slip:hi,drag}
}
export const wormGrip=(points,D=W.D,b=W.b)=>traction(points,D,b).slip
export const wormPack=t=>W.pack+(t.cars.length-1)*W.cell
export const wormMass=n=>W.mass+(n-1)*(W.tail+W.hose)
export const hanging=n=>Math.max(0,Math.floor((n*W.spike-17.5+8.34)/(W.spike+8.34)))
const loss=temp=>Math.max(W.board,heater(temp,W.surface,W.inside))
export function wormWatts(temp,n,walk,drag,slip){
 return W.head+(n-1)*loss(temp)+(walk?W.hammer:drag*W.speed/(1-slip)/.5)
}
export function newWorm(id,x,y,a=0){
 const cars=Array.from({length:W.cars},(_,k)=>({id:id+'.'+k,fault:''}))
 return {id,x,y,a,cars,target:W.cars,home:{x,y},phase:'idle',kwh:W.pack+(W.cars-1)*W.cell,inside:W.inside,
  trail:[[x-W.gap*W.cars*Math.cos(a),y-W.gap*W.cars*Math.sin(a)],[x,y]],path:[],leg:null,area:null,lane:0,entry:true,
  used:0,metres:0,why:''}
}

// Keep a short arc-length history, including the bend before the last axle.
// The lead can be partway through either a forward or a reversing leg.
function behind(t,s){
 let {x,y,a}=t
 const trail=t.trail||[]
 for(let i=trail.length-1;i>=0;i--){
  const [u,v]=trail[i],d=Math.hypot(u-x,v-y)
  if(d<1e-9)continue
  a=Math.atan2(y-v,x-u)
  if(s<=d)return {x:x+(u-x)*s/d,y:y+(v-y)*s/d,a}
  s-=d
  x=u
  y=v
 }
 return {x:x-s*Math.cos(a),y:y-s*Math.sin(a),a}
}
export function carPoses(t){
 return t.cars.map((_,i)=>{
  const s=W.gap*i
  return {...(i?behind(t,s):{x:t.x,y:t.y,a:t.a}),s}
 })
}
function trace(t){
 const a=t.trail.slice(),b=a.at(-1)
 t.trail=a
 if(!b||Math.hypot(t.x-b[0],t.y-b[1])>1e-9)a.push([t.x,t.y])
 let d=0
 for(let i=a.length-1;i>0;i--){
  d+=Math.hypot(a[i][0]-a[i-1][0],a[i][1]-a[i-1][1])
  if(d>W.gap*t.cars.length){
   if(i>1)a.splice(0,i-1)
   break
  }
 }
}

const point=([x,y])=>({x,y})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const home=t=>Math.hypot(t.x,t.y)<=CHARGER.radius
const areaOf=(w,t)=>w.mapping.areas.find(a=>a.id===t.area)
function nextLane(w,t){
 const area=areaOf(w,t)
 t.lane=area?.lanes.findIndex(l=>l.worm===t.id&&!l.done)??-1
 t.entry=true
 delete t.retries
 if(t.help)t.phase='assist'
 else if(t.lane<0){
  t.area=null
  t.phase=home(t)?'charge':'home'
 }else t.phase='survey'
 t.path=[]
}
export function wormHome(t){
 trace(t)
 t.phase=home(t)?'charge':'home'
 t.path=[]
 t.leg=null
 delete t.elapsed
 delete t.scan
 t.why=''
}
export function startLanes(w,t,id){
 t.area=id
 t.why=''
 t.leg=null
 t.scan=true
 delete t.via
 nextLane(w,t)
}
function linked(w,t,p){
 const nodes=[]
 const add=({x,y},h)=>nodes.push({x,y,z:ground(x,y,w)+h})
 for(const q of w.mapping.pillars)if(pillarAwake(w,q))add(q,q.size??3)
 if(w.mapping.feeds)nodes.push(...repeaters(w))
 for(const q of w.mapping.worms)if(q.id!==t.id&&q.kwh>0&&!q.cars[0].fault)add(q,W.height)
 add(p,W.height)
 return radioLinks({...w,mapping:null},nodes).at(-1)
}
function scan(w,t,leg){
 const {x,y,id:by}=t
 look(w,{x,y,height:W.height,detail:W.detail,rays:W.rays,by})
 if(leg?.from){
  const {f}=roughSoil(w.terrain.rough,x,y)
  feel(w,x,y,{slip:leg.slip??1,firm:f,by})
 }
}
const blocked=(t,why)=>{
 t.phase='blocked'
 t.why=why
 t.path=[]
 t.leg=null
}
function slope(w,{x,y,a}){
 const dx=W.sample*Math.cos(a),dy=W.sample*Math.sin(a)
 return Math.atan2(ground(x+dx,y+dy,w)-ground(x-dx,y-dy,w),2*W.sample)
}
function couplingSlope(w,t,k,n){
 return Math.max(...carPoses(t).slice(k-1,k+n+1).map(p=>Math.abs(slope(w,p))))
}
function anchor(w,t){
 let hold=0
 for(const [i,p] of carPoses(t).entries()){
  const g=slope(w,p)
  if(t.cars[i].fault)hold-=towForce(g)
  else hold+=W.spike-(i?W.tail+W.hose:W.mass)*MOON.g*Math.sin(g)
 }
 return hold>=W.spike
}
// Move the whole string, not just the broken axle. Look no farther
// than the camera can resolve, following the bends already planned.
function towPath(w,t,k,n){
 if(!anchor(w,t))return null
 const path=[],probe={...t}
 let left=Math.sqrt(W.height*W.detail/MAP.pixel)
 for(let j=0;left>1e-8;j++){
  const [x,y]=t.path[j]??[probe.x+W.step*Math.cos(probe.a),probe.y+W.step*Math.sin(probe.a)]
  const d=distance(probe,{x,y})
  if(!d)continue
  const u=probe.x,v=probe.y
  probe.a=Math.atan2(y-v,x-u)
  const end=Math.min(left,d,W.step)
  for(let s=0;s<end;){
   s=Math.min(end,s+W.sample)
   probe.x=u+(x-u)*s/d
   probe.y=v+(y-v)*s/d
   if(!mappedClear(w,[u,v],probe,W)||Math.abs(slope(w,probe))>W.grade)return null
   if(couplingSlope(w,probe,k,n)<=W.roll)return [...path,[probe.x,probe.y]]
  }
  left-=end
  path.push([probe.x,probe.y])
  trace(probe)
 }
 return null
}
function reconnect(w,t){
 delete t.elapsed
 const k=t.cars.findIndex(c=>c.fault)
 if(k<0)return false
 if(!k){
  blocked(t,'lead')
  return true
 }
 let n=1
 while(t.cars[k+n]?.fault)n++
 const last=k+n===t.cars.length
 const grade=couplingSlope(w,t,k,n)
 const walk=grade>W.roll
 if(walk){
  const path=towPath(w,t,k,n)
  if(path){
   t.phase='tow'
   t.path=path
   t.leg=null
   return true
  }
  if(grade>W.grade||!anchor(w,t)){
   blocked(t,'slope')
   return true
  }
 }
 const seconds=last?W.detach:2*W.detach+W.bypass/(walk?W.walk:W.speed)
 t.path=[]
 t.phase='repair'
 t.leg={k,n,last,walk,seconds,x:t.x,y:t.y}
 if(walk)t.leg.watts=wormWatts(w.temp,t.cars.length,true)
 return true
}
export function resumeWorm(w,t){
 if(reconnect(w,t))return
 t.phase=t.after??(t.area?'survey':home(t)?'charge':'home')
 t.why=t.reason??''
 delete t.after
 delete t.reason
 if(!t.kwh)blocked(t,'power')
}
export function breakCar(w,id,k,why='fault'){
 const t=w.mapping?.worms.find(a=>a.id===id)
 if(!t||!Number.isInteger(k)||!t.cars[k])return 'missing'
 if(t.cars[k].fault)return 'busy'
 trace(t)
 t.cars[k].fault=why||'fault'
 if(t.phase!=='repair'&&t.phase!=='tow'){
  t.after=t.phase==='back'?'wait':t.phase
  t.reason=t.phase==='back'?'radio':t.why
 }
 t.why=''
 if(t.phase!=='repair'||!k||k===t.leg.k-1||k===t.leg.k+t.leg.n)reconnect(w,t)
 w.span=null
 return ''
}

// Replace only the damaged part of the recorded line. The rear axles
// must continue around the discarded module after the couplers close.
function join(w,t,leg,avoid){
 const {k,n,last}=leg,poses=carPoses(t)
 const left=poses.slice(k,k+n).map(({x,y,a},i)=>({...t.cars[k+i],x,y,a,kwh:t.kwh*W.cell/wormPack(t)}))
 if(!last){
  const obstacles=knownRocks(w,left[0].x,left[0].y,3+n)
  for(const p of avoid)obstacles.push({x:p.x,y:p.y,d:2*p.r})
  const around=side=>left.map(({x,y,a})=>[x-side*W.offset*Math.sin(a),y+side*W.offset*Math.cos(a)])
  const good=path=>{
   let {x,y}=poses[k-1]
   for(const [u,v] of [...path,[poses[k+n].x,poses[k+n].y]]){
    const dx=u-x,dy=v-y
    for(const p of [...obstacles,...left]){
     const f=Math.min(1,Math.max(0,((p.x-x)*dx+(p.y-y)*dy)/(dx*dx+dy*dy)))
     if(Math.hypot(x+f*dx-p.x,y+f*dy-p.y)<((p.d??MAP.diameter)+MAP.diameter)/2)return false
    }
    x=u
    y=v
   }
   return true
  }
  const arc=around(1)
  const detour=good(arc)?arc:around(-1)
  if(!good(detour)){
   blocked(t,leg.walk?'slope':'route')
   return
  }
  const trail=[]
  let s=0
  for(let i=t.trail.length-1;i>=0;i--){
   const p=t.trail[i],q=t.trail[i+1]
   if(q)s+=Math.hypot(q[0]-p[0],q[1]-p[1])
   if(s<(k-1)*W.gap||s>(k+n)*W.gap)trail.push({s,p})
  }
  for(const i of [k-1,k+n])trail.push({s:i*W.gap,p:[poses[i].x,poses[i].y]})
  detour.forEach((p,i)=>trail.push({s:(k+i)*W.gap,p}))
  t.trail=trail.sort((a,b)=>b.s-a.s).map(a=>a.p)
 }
 const charge=t.kwh/wormPack(t)
 t.cars.splice(k,n)
 if(leg.lead){
  left[0].lead=true
  left[0].kwh=leg.charge
  t.kwh-=leg.charge
 }else t.kwh=charge*wormPack(t)
 w.mapping.left.push(...left)
 scan(w,t)
 if(!leg.lead)resumeWorm(w,t)
 return true
}

const pair=(w,t)=>w.mapping.worms.find(q=>q.id===t.help)
const fits=(t,q)=>t.cars.length+q.cars.length-1<=W.max
const mobile=t=>t.kwh>0&&!t.help&&!t.cars.some(c=>c.fault)
export function requestJoin(w,q,t){
 if(!t||!q?.cars||!t.cars)return 'missing'
 if(!q.cars[0].fault||q===t||!fits(t,q))return 'invalid'
 if(!mobile(t)||t.area||!['idle','charge'].includes(t.phase)||
  w.mapping.worms.some(p=>p.help===q.id))return 'busy'
 t.help=q.id
 t.phase='assist'
 t.scan=true
 t.path=[]
 return ''
}
export function recruit(w,q){
 if(!q.area||w.mapping.worms.some(t=>t.help===q.id))return
 const helpers=w.mapping.worms.filter(t=>t.area===q.area&&mobile(t)&&fits(t,q)&&
  t.phase==='survey'&&!q.tried?.includes(t.id))
 const best=helpers.sort((a,b)=>distance(a,q)-distance(b,q)||a.id-b.id)[0]
 if(best)best.help=q.id
}
function release(w,t,q){
 if(q)q.tried=[...q.tried||[],t.id]
 delete t.help
 t.why=''
 nextLane(w,t)
}
function alongside(w,t,q,avoid){
 const opt={...W,avoid}
 const poses=carPoses(q).reverse()
 for(const side of [1,-1]){
  const line=poses.map(({x,y,a})=>[x-side*Math.sin(a),y+side*Math.cos(a)])
  const front=(d,h=0)=>[q.x+d*Math.cos(q.a)-side*h*Math.sin(q.a),q.y+d*Math.sin(q.a)+side*h*Math.cos(q.a)]
  // Keep the last axle clear of the dead nose as it comes back in line.
  line.push(front(.56,.76),front(W.gap,.2),front(W.gap))
  for(let i=1;i<t.cars.length;i++)line.push(front((i+1)*W.gap))
  if(line.some((p,i)=>i&&!mappedClear(w,line[i-1],p,opt)))continue
  const goal={...point(line[0]),a:poses[0].a}
  const path=mappedRoute(w,t,goal,opt)
  if(path)return path.concat(line.slice(1))
 }
 return null
}
function unite(w,t,q,avoid){
 if(!q?.cars[0].fault||!fits(t,q))return release(w,t,q)
 const k=t.cars.length
 const leg={k,n:1,lead:true,charge:Math.min(W.pack,q.kwh)}
 const both={...t,trail:[...q.trail,[t.x,t.y]],cars:t.cars.concat(q.cars),kwh:t.kwh+q.kwh}
 if(!join(w,both,leg,avoid))return release(w,t,q)
 Object.assign(t,both)
 t.target=Math.max(t.target,t.cars.length)
 t.area=q.area
 delete t.help
 const area=areaOf(w,t)
 if(area)for(const [i,l] of area.lanes.entries())if(l.worm===q.id&&!l.done){
  if(i===q.lane&&!q.entry)l.resume=[q.x,q.y]
  l.worm=t.id
 }
 w.mapping.worms.splice(w.mapping.worms.indexOf(q),1)
 nextLane(w,t)
 return true
}

// A metre cell can straddle both rims of a trench. Check the projected
// wheel line before the turning circle would run into the near rim.
function profile(w,t){
 let x=t.x,y=t.y,z=ground(x,y,w),ahead=0
 const steps=[],span=[],limit=hanging(t.cars.length)*W.gap
 let run=0,walk=false
 function finish(){
  if(span.length&&(!t.climb||run>=limit))steps.push(...span)
  span.length=0
  run=0
 }
 for(let j=0;j<=t.path.length;j++){
  // Include the departure from a lane entrance. Otherwise a lip just
  // beyond the last waypoint leaves no room for a turn on arrival.
  let target=t.path[j]
  if(!target){
   if(t.phase!=='survey'||!t.entry)break
   const [a,b]=t.path.at(-2)??[t.x,t.y]
   const angle=Math.atan2(y-b,x-a)
   for(const side of [-1,1]){
    const u=destination(w,t).a+side*Math.PI/12
    const dx=W.sample*Math.cos(u),dy=W.sample*Math.sin(u)
    let h=z
    for(let i=1;i<=3;i++){
     const next=ground(x+dx*i,y+dy*i,w)
     if(Math.abs(next-h)>W.sample*Math.tan(W.grade))
      steps.push({x:x+dx*(i-.5),y:y+dy*(i-.5),d:W.sample,h:1,step:true})
     h=next
    }
   }
   target=[x+W.peek*Math.cos(angle),y+W.peek*Math.sin(angle)]
  }
  const [u,v]=target
  const dx=u-x,dy=v-y,d=Math.hypot(dx,dy)
  if(!d)continue
  const n=Math.ceil(d/W.sample-1e-9),ds=d/n
  for(let i=1;i<=n;i++){
   const a=x+dx*i/n,b=y+dy*i/n,h=ground(a,b,w)
   // Turning across a steep face reduces the pitch but not the load on
   // the anchors. Include the transverse slope of the wheel track.
   const sideX=dy/d*W.sample,sideY=dx/d*W.sample
   const midX=a-dx/(2*n),midY=b-dy/(2*n)
   const cross=(ground(midX+sideX,midY-sideY,w)-ground(midX-sideX,midY+sideY,w))/(2*W.sample)
   const grade=Math.hypot((h-z)/ds,cross)
   if(grade>Math.tan(W.grade)+1e-9){
    run+=Math.hypot(ds,h-z)
    if(grade>Math.tan(W.limit)+1e-9)run=Infinity
    span.push({x:midX,y:midY,d:W.sample,h:1,step:true})
    if(!j)walk=true
   }else if(span.length)finish()
   z=h
   ahead+=ds
   if(ahead>=W.peek-1e-9&&(!span.length||!t.climb||run>=limit||ahead>=Math.sqrt(W.height*W.detail/MAP.pixel))){
    finish()
    return {steps,walk}
   }
  }
  x=u
  y=v
 }
 finish()
 return {steps,walk}
}
function mapSteps(w,t,steps){
 const tile=x=>Math.floor((x+.5)/MAP.size)
 for(const p of steps){
  // Numeric keys are rewritten by the metre-cell camera. Keep the fine
  // observations in the same spatial index for every vehicle's planner.
  const page=w.mapping.rocks[tile(p.x)+','+tile(p.y)]??={}
  const list=page.steps??=[]
  if(!list.some(q=>distance(p,q)<W.sample/2))list.push(p)
  if(!cellAt(w,p.x,p.y))feel(w,p.x,p.y,{by:t.id})
 }
}
function motion(w,t,dest,reverse=false,spikes=false){
 const a=Math.atan2(dest.y-t.y,dest.x-t.x)
 const points=carPoses(t).map(({x,y,a:heading},i)=>{
  const u=i?heading+(reverse?Math.PI:0):a,dx=.2*Math.cos(u),dy=.2*Math.sin(u)
  const grade=Math.atan2(ground(x+dx,y+dy,w)-ground(x-dx,y-dy,w),.4)
  return {mass:i?W.tail+W.hose:W.mass,n:i?2:W.n,grade,fault:t.cars[i].fault,soil:roughSoil(w.terrain.rough,x,y)}
 })
 const d=distance(t,dest)
 const {slip,drag}=traction(points,W.D,W.b)
 const walk=spikes||slip===null||slip>W.slip||points.some(p=>Math.abs(p.grade)>W.grade)
 const watts=wormWatts(w.temp,t.cars.length,walk,drag,slip)
 return {...dest,from:{x:t.x,y:t.y,a:t.a},walk,slip,watts,seconds:d/(walk?W.walk:W.speed)}
}

function destination(w,t){
 if(t.phase==='home')return t.home
 if(t.phase==='resume')return t.resume
 const lane=areaOf(w,t)?.lanes[t.lane]
 if(!lane)return null
 if(!t.entry)return point(lane.b)
 return {...point(lane.resume??lane.a),a:Math.atan2(lane.b[1]-lane.a[1],lane.b[0]-lane.a[0])}
}
function road(t,avoid){
 return {...W,unknown:t.phase!=='home',avoid,grade:t.climb?W.limit:W.grade}
}

// On request, retrace one recorded step to make room for a turn. Keep a
// two-metre buffer beyond the last failed contact for this search only.
// A new radio shadow still triggers the normal reverse and wait.
export function avoidShadow(w,t,avoid){
 if(t.phase!=='wait'||t.why!=='radio'||!t.signal||t.task!=='survey'||!areaOf(w,t)?.strip||
  !t.kwh||t.cars.some(c=>c.fault)||t.leg)return 'busy'
 const prev=t.trail.at(-2),prior=t.trail.at(-3)
 if(!prev||!prior)return 'route'
 const back=point(prev),d=distance(t,t.signal),travel=distance(t,back)
 if(!d||travel<1e-6||travel>W.step||!mappedClear(w,t,back,{...W,avoid,unknown:false,grade:W.limit}))return 'route'
 const a=Math.atan2(prev[1]-prior[1],prev[0]-prior[0])
 const r=2,signal={x:t.signal.x+r*(t.signal.x-t.x)/d,y:t.signal.y+r*(t.signal.y-t.y)/d,r}
 const lead={...t,...back,phase:'survey',a,trail:t.trail.slice(0,-1)}
 const goal=destination(w,lead)
 if(!goal)return 'route'
 for(const grade of hanging(t.cars.length)?[W.grade,W.limit]:[W.grade]){
  for(const turn of [0,1,-1]){
   const path=mappedRoute(w,{...lead,a:a+turn*Math.PI/4},goal,{...W,grade,avoid:[...avoid,signal]})
   if(!path?.length)continue
   const climb=grade===W.limit
   if(profile(w,{...lead,path,climb}).steps.length)continue
   t.leg={...motion(w,t,back,true),reverse:true,a,detour:true}
   Object.assign(t,{phase:'survey',why:'',path,climb,trail:lead.trail})
   delete t.task
   delete t.signal
   return ''
  }
 }
 return 'route'
}
function ahead(w,t,avoid){
 const opt=road(t,avoid)
 if(mappedAhead(w,t,t.path,opt))return true
 if(t.climb||!hanging(t.cars.length)||!mappedAhead(w,t,t.path,{...opt,grade:W.limit}))return false
 if(profile(w,{...t,climb:true}).steps.length)return false
 t.climb=true
 return true
}
function route(w,t,goal,avoid){
 const opt=road(t,avoid)
 let path=mappedRoute(w,t,goal,opt)
 // The four independently steered front wheels can leave a tight
 // turnaround at an angle while the next axle holds its spikes down.
 if(!path&&mappedClear(w,goal,goal,opt)){
  for(const side of [1,-1]){
   path=mappedRoute(w,{...t,a:t.a+side*Math.PI/4},goal,opt)
   if(path)break
  }
 }
 // A narrow surveyed approach may lead away from the direct bearing
 // for an entire lane. Split the bounded search at its measured mouth.
 if(!path&&t.phase==='home'&&t.via){
  const {x,y}=t.via,first=mappedRoute(w,t,t.via,opt)
  if(first?.length){
   const [u,v]=first.at(-2)??[t.x,t.y]
   const rest=mappedRoute(w,{x,y,a:Math.atan2(y-v,x-u)},goal,opt)
   if(rest)return first.concat(rest)
  }
 }
 if(!path&&t.phase==='home'){
  const a=Math.atan2(t.y,t.x),r=CHARGER.radius-.25
  for(let j=0;j<24;j++){
   const b=a+(j%2?1:-1)*Math.ceil(j/2)*Math.PI/12
   const p={x:r*Math.cos(b),y:r*Math.sin(b)}
   if(!cellAt(w,p.x,p.y))continue
   path=mappedRoute(w,t,p,opt)
   if(path)return path
  }
 }
 // A lane end is a surveying target, not a docking fixture. A rock at
 // that precise point can still be observed from the nearest clear spot.
 if(!path&&t.phase==='survey'&&!mappedClear(w,goal,goal,W)){
  for(let r=.5;r<=3;r+=.5)for(let i=0;i<8;i++){
   const a=i*Math.PI/4
   const p={x:goal.x+r*Math.cos(a),y:goal.y+r*Math.sin(a)}
   if(!t.entry&&!mappedClear(w,p,p,{...W,half:W.half+.15}))continue
   path=mappedRoute(w,t,p,opt)
   if(path)return path
  }
 }
 if(!path&&!t.climb&&hanging(t.cars.length)){
  path=mappedRoute(w,t,goal,{...opt,grade:W.limit})
  if(path)t.climb=true
 }
 return path
}

// Price the measured return, including walking sections. The estimate
// uses observations in the direction of travel, never the terrain seed.
function reserve(w,t,avoid){
 if(!t.kwh||t.cars.some(c=>c.fault)||home(t))return
 const d=distance(t,t.home),n=t.cars.length
 const flat=wormWatts(w.temp,n,false,8,.15)/W.speed
 const walking=wormWatts(w.temp,n,true)/W.walk
 const joules=t.kwh*3.6e6*DISCHARGE_EFF/W.reserve
 if(joules>(d+2*W.turn)*walking&&joules>t.metres*flat)return
 if(t.budget?.x===t.x&&t.budget.y===t.y&&joules>t.budget.need)return
 const path=route(w,{...t,phase:'home'},t.home,avoid)
 let need=0,p=t
 if(path)for(const pair of path){
  const q=point(pair),ds=distance(p,q),a=cellAt(w,p.x,p.y),b=cellAt(w,q.x,q.y)
  const steep=a&&b&&b.z-a.z>ds*Math.tan(11*Math.PI/180)
  need+=ds*(steep||b?.slip>W.slip?walking:flat)
  p=q
 }
 if(!path)need=d*flat
 if(joules>need){
  if(t.phase!=='survey')t.budget={x:t.x,y:t.y,need}
  return
 }
 if(t.area&&!t.resume)t.resume={x:t.x,y:t.y,a:t.a}
 if(t.phase==='hold')t.park=true
 delete t.budget
 delete t.signal
 delete t.task
 delete t.traffic
 delete t.hold
 wormHome(t)
 if(path&&t.phase==='home')t.path=path
}

function arrive(w,t,event,missed=false){
 if(t.phase==='assist'){
  t.phase='couple'
  t.leg={x:t.x,y:t.y,lead:true,seconds:2*W.detach+W.bypass/W.speed}
 }else if(t.phase==='home'){
  t.phase='charge'
  t.path=[]
 }else if(t.phase==='resume'){
  t.phase='survey'
  delete t.resume
 }else if(t.phase==='survey'){
  if(t.entry&&!missed){
   t.via??={x:t.x,y:t.y}
   t.entry=false
   return
  }
  const area=areaOf(w,t)
  area.lanes[t.lane].done=true
  if(missed){
   const l=area.lanes[t.lane]
   l.missed=t.entry?l.a.slice():[t.x,t.y]
   area.missed=(area.missed||0)+1
  }
  if(area.lanes.every(l=>l.done)){
   area.known=coverage(w,area)
   area.t=w.t
   event(w,area.missed?'unmeasured':'mapped')
  }
  nextLane(w,t)
 }
}
function legFor(w,t,avoid){
 if(t.retry){
  t.phase=t.retry
  delete t.retry
  t.why=''
  if(t.retries>=10&&t.phase==='survey')return {x:t.x,y:t.y,seconds:1/30,missed:true}
 }
 if(['survey','wait','blocked','hold','resume'].includes(t.phase))reserve(w,t,avoid)
 if(t.phase==='hold'||!t.kwh)return null
 if(t.phase==='wait'&&t.why==='radio'){
  if(!linked(w,t,t.signal))return null
  t.phase=t.task
  t.why=''
  delete t.signal
  delete t.task
 }
 if(t.leg)return t.leg
 if(t.scan)return {x:t.x,y:t.y,seconds:1/30,scan:true}
 if(t.phase==='tow'){
  if(!anchor(w,t)||!mappedClear(w,t,t.path[0],{...W,avoid})){
   blocked(t,'slope')
   return null
  }
  return {...motion(w,t,point(t.path[0])),tow:true}
 }
 if(t.phase==='assist'){
  const q=pair(w,t)
  if(!q?.cars[0].fault||!fits(t,q))return {x:t.x,y:t.y,seconds:1/30,cancel:true}
  if(!t.path.length||!mappedAhead(w,t,t.path,{...W,avoid}))t.path=alongside(w,t,q,avoid)||[]
  if(!t.path.length)return {x:t.x,y:t.y,seconds:1/30,cancel:true}
  const {steps}=profile(w,t)
  if(steps.length)return {x:t.x,y:t.y,seconds:1/30,steps}
  return motion(w,t,point(t.path[0]))
 }
 if(!['home','survey','resume'].includes(t.phase))return null
 const goal=destination(w,t)
 if(!goal)return null
 if(!t.path.length||!ahead(w,t,avoid)){
  delete t.climb
  const path=route(w,t,goal,avoid)
  if(!path){
   if(avoid.length&&route(w,t,goal,[])){
    t.traffic=t.phase
    t.phase='wait'
    t.why='traffic'
   }else if(t.phase==='survey')return {x:t.x,y:t.y,seconds:1/30,steps:[]}
   else blocked(t,'route')
   return null
  }
  t.path=path
 }
 if(!t.path.length)return {x:t.x,y:t.y,seconds:1/30}
 const {steps,walk}=profile(w,t)
 if(steps.length)return {x:t.x,y:t.y,seconds:1/30,steps}
 return motion(w,t,point(t.path[0]),false,walk)
}
export function wormInterval(w,t,avoid){
 const leg=legFor(w,t,avoid)
 const idle=['idle','charge','hold'].includes(t.phase)
 const watts=leg?.watts??(idle?t.cars.length*heater(w.temp,W.surface,W.inside):
  W.head+(t.cars.length-1)*loss(w.temp))
 return {leg,watts,solar:0}
}
export function wormEnd(w,t,leg,event=()=>{},avoid=[]){
 if(t.phase==='charge'&&t.kwh>=wormPack(t)){
  t.phase=t.resume?'resume':t.area?'survey':'idle'
  if(t.park){
   delete t.park
   t.hold=t.phase
   t.phase='hold'
  }
  return
 }
 if(!leg)return
 if(leg.cancel)return release(w,t,pair(w,t))
 if(leg.lead){
  if(unite(w,t,pair(w,t),avoid))event(w,'rejoined')
  return
 }
 if(leg.steps){
  mapSteps(w,t,leg.steps)
  t.retries=(t.retries||0)+1
  if(t.phase==='survey'||t.retries<10)t.retry=t.phase
  blocked(t,leg.steps.length?'step':'route')
  return
 }
 if(leg.missed)return arrive(w,t,event,true)
 if(leg.scan){
  scan(w,t)
  delete t.scan
  return
 }
 if(leg.k!=null){
  if(join(w,t,leg,avoid))event(w,'rejoined')
  return
 }
 if(leg.reverse){
  scan(w,t,leg)
  t.a=leg.a
  if(leg.detour)return
  t.phase='wait'
  t.why='radio'
  return
 }
 if(leg.from){
  scan(w,t,leg)
  if(leg.tow){
   trace(t)
   t.path.shift()
   if(!t.path.length)reconnect(w,t)
   return
  }
  if(t.phase!=='home'&&!linked(w,t,t)){
   t.signal={x:t.x,y:t.y}
   t.task=t.phase
   t.phase='back'
   const back=motion(w,t,leg.from,true)
   t.leg={...back,reverse:true}
   t.path=[]
   return
  }
  trace(t)
  delete t.retries
  t.path.shift()
 }
 if(!t.path.length||t.phase==='home'&&home(t))arrive(w,t,event)
}
