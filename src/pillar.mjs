import {MOON,SOIL,SOLAR,heater,terrainLight,wheel} from './physics.mjs'
import {CELL_EFF,DISCHARGE_EFF} from './rover.mjs'
import {ground} from './terrain.mjs'
import {roughSoil} from './rough.mjs'
import {chordHeight,station} from './radio.mjs'
import {CHARGER,PILLAR as P,PILLAR_SIZES,WORM} from './mapping-spec.mjs'
import {cellAt,look,reach,visibleMap} from './mapping-record.mjs'
import {mappedClear,mappedRoute,postField} from './mapping-route.mjs'
import {wormGrip,wheelSoil} from './worm.mjs'

const model=size=>PILLAR_SIZES[size]??PILLAR_SIZES[P.height]
export const pillarRadius=(p,mast=p.mast)=>mast>0?model(p.size).stance:P.half
export const pillarGrip=(grade,soil=SOIL,size=P.height)=>wormGrip([{mass:model(size).mass,n:P.n,grade,soil}],P.D,P.b)

// The standard tower's slip on a 12 degree climb defines the operating margin.
const specs=new Map()
export function pillarSpec(size=P.height){
 if(!Number.isFinite(size)||!Object.hasOwn(PILLAR_SIZES,size))size=P.height
 if(specs.has(size))return specs.get(size)
 let grade=P.grade
 if(size!==P.height){
  const limit=pillarGrip(P.grade)
  let lo=0,hi=Math.PI/4
  for(let i=0;i<22;i++){
   const mid=(lo+hi)/2,slip=pillarGrip(mid,SOIL,size)
   if(slip==null||slip>limit)hi=mid
   else lo=mid
  }
  grade=lo
 }
 const spec=Object.freeze({...P,...model(size),height:size,grade,unknown:false})
 specs.set(size,spec)
 return spec
}
const eye=({x,y,id,size=P.height})=>({x,y,height:size,detail:P.detail,rays:P.rays,by:id})
const room=(w,p,road)=>mappedClear(w,p,p,{...road,half:road.stance})

// Only surveyed obstructions can be predicted. The live radio uses localLine.
function link(w,a,b){
 const dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy),n=Math.ceil(2*d)
 for(let i=1;i<n;i++){
  const u=i/n,c=cellAt(w,a.x+u*dx,a.y+u*dy)
  if(c&&chordHeight(a.z,b.z,u,d)<=c.z+c.rock)return false
 }
 return true
}

export function suggestPosts(w,area,n,size=P.height){
 if(!w.mapping?.tiles||!area||!Number.isInteger(n)||n<1||!Number.isFinite(size)||!Object.hasOwn(PILLAR_SIZES,size))return []
 let {x0,y0,x1,y1}=area,signal
 if(![x0,y0,x1,y1].every(Number.isFinite)||x1<=x0||y1<=y0)return []
 if(x1-x0>200||y1-y0>200){
  // Bound the search to a 200 m square. The head backed up to
  // wait, so check the link to the point it actually lost, not its stop.
  const t=area.strip&&w.mapping.worms?.find(t=>t.area===area.id&&t.why==='radio')
  if(!t)return []
  const {x,y}=t.signal??t,c=cellAt(w,x,y)
  if(!c)return []
  signal={x,y,z:c.z+WORM.height}
  x0=Math.max(x0,t.x-100)
  x1=Math.min(x1,t.x+100)
  y0=Math.max(y0,t.y-100)
  y1=Math.min(y1,t.y+100)
 }
 const starts=[],r=CHARGER.radius
 for(let y=-r;y<=r;y++)for(let x=-r;x<=r;x++)if(x*x+y*y<=r*r&&cellAt(w,x,y))starts.push({x,y})
 if(!starts.length)return []
 const road=pillarSpec(size),gradeAt=postField(w,starts,road),sites=[]
 const step=signal?1:2
 for(let y=Math.ceil(y0);y<y1;y+=step)for(let x=Math.ceil(x0);x<x1;x+=step){
  const grade=gradeAt(x,y)
  if(!(grade<=P.level)||road.stance>1&&!room(w,{x,y},road))continue
  const p={x,y,grade,size,z:cellAt(w,x,y).z+size}
  if(signal){
   const d=Math.hypot(x-signal.x,y-signal.y)
   if(d<road.stance+WORM.half||!link(w,p,signal))continue
   p.elevation=(p.z-signal.z)/d
  }
  sites.push(p)
 }
 if(!sites.length)return []
 // A higher apparent antenna clears more of the near crater rim. Prefer
 // that for the first relay, then use ordinary additional map coverage.
 if(signal)sites.sort((a,b)=>b.elevation-a.elevation)

 const range=reach(size,P.detail),pad=Math.ceil(range),left=Math.floor(x0)-pad,bottom=Math.floor(y0)-pad
 const width=Math.ceil(x1)+pad-left,height=Math.ceil(y1)+pad-bottom
 // The tall sensor's overhang can push a 200 m site past 65536 cells.
 const Index=width*height>65536?Uint32Array:Uint16Array
 const watched=new Uint8Array(width*height),cells=new Index((2*pad+1)**2)
 const {equipment={},pitch=0,roll=0,sink=0}=w
 const links=[station({equipment,pitch,roll,sink})],out=[]
 const old=[]
 for(const p of w.mapping.pillars||[])if(p.mast>=1&&p.kwh>0&&!p.fault&&!p.sleep&&p.phase!=='fold'){
  const c=cellAt(w,p.x,p.y)
  if(!c)continue
  old.push({x:p.x,y:p.y,z:c.z+(p.size??P.height)})
  visibleMap(w,eye(p),(x,y)=>{
   if(x>=left&&x<left+width&&y>=bottom&&y<bottom+height)watched[x-left+(y-bottom)*width]=1
  })
 }
 for(const a of links)for(const p of old)if(!links.includes(p)&&link(w,a,p))links.push(p)
 const minimum=.05*Math.PI*range**2
 while(out.length<n){
  let best=null,seen=0
  for(const p of sites){
   if(!p.cells){
    if(!links.some(a=>link(w,a,p)))continue
    if(signal&&old.some(a=>Math.hypot(p.x-a.x,p.y-a.y)<2*road.stance))continue
    let count=0
    visibleMap(w,eye(p),(x,y)=>{cells[count++]=x-left+(y-bottom)*width})
    p.cells=cells.slice(0,count)
   }
   let gain=0
   for(const k of p.cells)if(!watched[k])gain++
   if(gain>seen){
    best=p
    seen=gain
    if(signal&&!out.length&&seen>=minimum)break
   }
  }
  if(!best||seen<minimum)break
  const {x,y,grade}=best
  out.push({x,y,seen,grade,link:true})
  if(!signal)links.push(best)
  for(const k of best.cells)watched[k]=1
 }
 return out
}

export const pillarSleep=temp=>P.standby+heater(temp,P.surface,P.inside)
export const pillarSolar=light=>P.panel*CELL_EFF*SOLAR*light
const light=(w,p)=>terrainLight(w.sun,p.x,p.y,ground(p.x,p.y,w)+(p.size??P.height),w)
export function pillarAwake(w,p){
 return p.mast>=1&&p.phase!=='fold'&&!p.fault&&p.kwh>0&&(p.night==='relay'||light(w,p)>0)
}

export function newPillar(id,x,y,size=P.height){
 return {id,x,y,a:0,size,phase:'idle',mast:0,kwh:P.pack,inside:P.inside,night:'sleep',sleep:false,
  home:{x,y},returning:false,post:null,path:[],leg:null,next:0,used:0,metres:0,why:'',fault:''}
}

function drive(p){
 p.phase=p.returning?'home':'post'
 if(!p.path.length){
  p.phase=p.returning?'charge':'raise'
  if(p.returning&&p.fault){
   p.phase='idle'
   p.why=p.fault
   p.returning=false
  }
 }
}
function start(p,path,returning){
 delete p.hold
 delete p.traffic
 delete p.elapsed
 p.returning=returning
 p.path=path
 p.leg=null
 p.why=''
 p.next=0
 p.sleep=false
 if(p.mast>0)p.phase='fold'
 else drive(p)
}
function home(w,p,avoid){
 const r=CHARGER.radius
 if(Math.hypot(p.x,p.y)<=r)return []
 const opt={...pillarSpec(p.size),avoid}
 if(p.home&&Math.hypot(p.home.x,p.home.y)<=r){
  const path=mappedRoute(w,p,p.home,opt)
  if(path)return path
 }
 // Another vehicle may have occupied the original charging place.
 const a=Math.atan2(p.y,p.x)
 for(let i=0;i<32;i++){
  const b=a+Math.ceil(i/2)*(i%2?1:-1)*Math.PI/16
  const x=(r-.5)*Math.cos(b),y=(r-.5)*Math.sin(b)
  if(!cellAt(w,x,y))continue
  const path=mappedRoute(w,p,{x,y},opt)
  if(path)return path
 }
 return null
}
function postRoute(w,p,goal,avoid=[]){
 const road=pillarSpec(p.size)
 if(!room(w,goal,road))return null
 if(avoid.length){
  const path=mappedRoute(w,p,goal,{...road,avoid})
  if(path)return path
 }
 return mappedRoute(w,p,goal,road)
}
export function pillarCommand(w,p,a,avoid=[]){
 if(a.do==='night'){
  if(a.mode!=='sleep'&&a.mode!=='relay')return 'invalid'
  p.night=a.mode
  p.sleep=a.mode==='sleep'&&!p.leg&&!light(w,p)
  return ''
 }
 if(a.do!=='post'&&a.do!=='home')return 'invalid'
 if(!p.kwh)return 'power'
 if(p.fault)return 'busy'
 const returning=a.do==='home'
 let path
 if(returning)path=home(w,p,avoid)
 else{
  if(!['idle','charge','watch','blocked'].includes(p.phase))return 'busy'
  if(!Number.isFinite(a.x)||!Number.isFinite(a.y))return 'invalid'
  path=postRoute(w,p,a,avoid)
 }
 if(!path)return 'route'
 p.post=returning?null:{x:a.x,y:a.y}
 start(p,path,returning)
 return ''
}

function blocked(p,why){
 p.phase='blocked'
 p.why=why
 return null
}

// A failed sensor does not erase the surveyed route or the assigned post.
export function pillarFailed(w,p,avoid=[]){
 p.broken=p.fault
 p.leg=null
 p.path=[]
 delete p.elapsed
 delete p.hold
 delete p.traffic
 if(p.fault==='wheel')return blocked(p,p.fault)
 p.returning=true
 if(!p.kwh)return blocked(p,'power')
 const path=home(w,p,avoid)??(avoid.length?home(w,p,[]):null)
 if(!path)return blocked(p,'route')
 start(p,path,true)
 p.why=p.fault
}

export function pillarMended(w,p,avoid=[]){
 delete p.broken
 p.why=''
 p.leg=null
 p.path=[]
 delete p.elapsed
 if(!p.kwh)return blocked(p,'power')
 if(p.post&&p.x===p.post.x&&p.y===p.post.y){
  p.returning=false
  p.phase=p.mast>=1?'watch':'raise'
  p.next=w.t
  return
 }
 if(!p.post||p.kwh<P.pack*.2){
  p.returning=true
  const path=home(w,p,avoid)??(avoid.length?home(w,p,[]):null)
  if(path)start(p,path,true)
  else blocked(p,'route')
  return
 }
 p.returning=false
 const path=postRoute(w,p,p.post,avoid)
 if(path)start(p,path,false)
 else blocked(p,'route')
}

function travel(w,p,avoid){
 const road=pillarSpec(p.size)
 if(!p.path.length){
  const path=p.returning?home(w,p,avoid):p.post&&postRoute(w,p,p.post,avoid)
  if(!path)return blocked(p,'route')
  p.path=path
  drive(p)
  if(!path.length)return null
 }
 if(!mappedClear(w,p,p.path[0],{...road,avoid})){
  const path=mappedRoute(w,p,p.path.at(-1),{...road,avoid})
  if(path?.length)p.path=path
  else{
   if(!mappedClear(w,p,p.path[0],road))return blocked(p,'route')
   p.traffic=p.phase
   p.phase='wait'
   p.why='traffic'
   return null
  }
 }
 const [x,y]=p.path[0],d=Math.hypot(x-p.x,y-p.y)
 const grade=Math.atan2(ground(x,y,w)-ground(p.x,p.y,w),d)
 const soil=roughSoil(w.terrain.rough,p.x,p.y),slip=pillarGrip(grade,soil,p.size)
 if(Math.abs(grade)>road.grade||slip==null||slip>=1)return blocked(p,'grade')
 const weight=road.mass*MOON.g,load=weight*Math.cos(grade)/P.n
 const resistance=P.n*wheel(load,slip,P.D,P.b,wheelSoil(soil)).Rc
 const force=Math.max(0,resistance+weight*Math.sin(grade))
 const watts=P.awake+force*P.speed/(.5*(1-slip))
 return {x,y,from:{x:p.x,y:p.y,a:p.a},seconds:d/P.speed,slip,watts}
}

export function pillarInterval(w,p,until,avoid=[]){
 if(p.fault&&p.fault!==p.broken)pillarFailed(w,p,avoid)
 else if(!p.fault&&p.broken)pillarMended(w,p,avoid)
 const sun=light(w,p),low=P.pack*.2
 if(!sun&&p.kwh>0&&p.kwh<low&&!p.leg&&['watch','raise','post'].includes(p.phase)){
  const path=home(w,p,avoid)
  if(path)start(p,path,true)
  else p.why='route'
 }else if(p.phase==='watch')p.why=''
 let leg=p.phase==='hold'||p.phase==='blocked'||!p.kwh?null:p.leg
 if(!leg&&p.kwh>0){
  if(p.phase==='post'||p.phase==='home')leg=travel(w,p,avoid)
  if(p.phase==='fold'||p.phase==='raise'){
   const mast=Number(p.phase==='raise')
   if(mast&&!room(w,p,pillarSpec(p.size)))blocked(p,'route')
   else leg={x:p.x,y:p.y,mast,seconds:P.raise*Math.abs(mast-p.mast)}
  }
 }
 p.sleep=!sun&&p.night==='sleep'&&!leg
 const watts=leg?.watts??(p.sleep?pillarSleep(w.temp):P.awake)
 // The vertical cells are stowed inside the collapsed column.
 const solar=p.mast>=1&&p.phase!=='fold'?pillarSolar(sun):0
 if(p.phase==='watch'){
  if(!p.sleep&&p.kwh>0&&!p.fault)until(Math.max(0,p.next-w.t))
  if(!sun&&p.kwh>=low)until((p.kwh-low)*3.6e6*DISCHARGE_EFF/watts)
 }
 return {leg,watts,solar}
}

function scan(w,p){
 const {changed}=look(w,eye(p))
 p.next=w.t+P.period
 if(!changed.length)return
 // One report per connected patch keeps distant changes distinct.
 const news=w.mapping.news,key=(x,y)=>x+65536*y
 const cells=new Map(changed.map(c=>[key(c.x,c.y),c]))
 for(const [k,c] of cells){
  cells.delete(k)
  const group=[c]
  for(const {x,y} of group)for(let i=x-1;i<=x+1;i++)for(let j=y-1;j<=y+1;j++){
   const id=key(i,j),next=cells.get(id)
   if(cells.delete(id))group.push(next)
  }
  let max=0
  for(const {was,now} of group)for(const delta of [now.z-was.z,now.rock-was.rock])
   if(Math.abs(delta)>Math.abs(max))max=delta
  news.unshift({t:w.t,x:c.x,y:c.y,n:group.length,by:p.id,cells:group.map(q=>[q.x,q.y]),max})
 }
 if(news.length>20)news.length=20
}

export function pillarEnd(w,p,leg){
 if(leg){
  if(leg.mast===1){
   p.phase='watch'
   p.next=w.t
  }else{
   if(leg.mast==null)p.path=p.path.slice(1)
   if(p.returning&&Math.hypot(p.x,p.y)<=CHARGER.radius)p.path=[]
   drive(p)
  }
 }
 if(p.phase==='watch'||p.phase==='idle'||p.phase==='charge')p.sleep=p.night==='sleep'&&!light(w,p)
 if(p.phase==='watch'&&w.t+1e-8>=p.next&&pillarAwake(w,p))scan(w,p)
 if(p.phase==='charge'&&p.kwh>=P.pack){
  p.returning=false
  if(!p.post)p.phase='idle'
  else{
   const path=postRoute(w,p,p.post)
   if(path)start(p,path,false)
   else blocked(p,'route')
  }
 }
}
