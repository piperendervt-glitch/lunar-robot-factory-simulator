import {cellAt,knownRocks} from './mapping-record.mjs'
import {WORM,PILLAR} from './mapping-spec.mjs'

export function lanePlan({x0,y0,x1,y1},n,spacing=WORM.lane){
 if(!(spacing>0)||!Number.isInteger(n)||n<1)return {count:0,work:[],metres:[]}
 const count=Math.ceil((y1-y0)/spacing)
 const top=(y0+y1-(count-1)*spacing)/2
 const work=Array.from({length:n},()=>[]),metres=Array(n).fill(0)
 for(let i=0;i<count;i++){
  const j=i%n,row=work[j],y=top+i*spacing
  const a=[x0,y],b=[x1,y]
  metres[j]+=Math.abs(x1-x0)+(row.length?n*spacing:0)
  row.push(row.length%2?{a:b,b:a}:{a,b})
 }
 return {count,work,metres}
}

const {step,grid}=WORM
const point=p=>Array.isArray(p)?{x:p[0],y:p[1]}:p
const key=(i,j)=>i+1048576*j
const rise=(a,b)=>Math.abs(a)>Math.abs(b)?a:b
const wheel=Math.tan(11*Math.PI/180)

// Keep only a search-local index. A new observation or a detached car
// must affect even a route whose endpoints have not moved.
function field(w,{half=WORM.half,rock=WORM.rock,grade=WORM.grade,unknown=true,avoid=[]}){
 const cells=new Map(),bins=new Map(),limit=Math.tan(grade)
 const worm=half<PILLAR.half
 function cell(i,j){
  const id=key(i,j)
  let p=cells.get(id)
  if(p!==undefined)return p
  const c=cellAt(w,i,j)
  if(!c)p=unknown?{unseen:true}:null
  else{
   // A central difference alone can hide both walls of a one-cell pit.
   const a=rise((cellAt(w,i+1,j)?.z??c.z)-c.z,c.z-(cellAt(w,i-1,j)?.z??c.z))
   const b=rise((cellAt(w,i,j+1)?.z??c.z)-c.z,c.z-(cellAt(w,i,j-1)?.z??c.z))
   const slope=Math.sqrt(a*a+b*b)
   p=slope<=limit+1e-9?{a,b,slope,slip:c.slip}:null
  }
  cells.set(id,p)
  return p
 }
 function near(x,y){
  const i=Math.floor(x/8),j=Math.floor(y/8),id=key(i,j)
  let list=bins.get(id)
  if(!list){
   const a=i*8+4,b=j*8+4
   // Half the bin diagonal, half a leg, then the largest rock radius.
   list=knownRocks(w,a,b,9+half).filter(r=>r.h>=rock).map(r=>({x:r.x,y:r.y,r:r.d/2}))
   for(const p of avoid)if(Math.abs(p.x-a)<=5+half+p.r&&Math.abs(p.y-b)<=5+half+p.r)list.push(p)
   bins.set(id,list)
  }
  return list
 }
 function clear(x,y,u,v,width=half){
  const dx=u-x,dy=v-y,dd=dx*dx+dy*dy
  for(const p of near((x+u)/2,(y+v)/2)){
   const a=p.x-x,b=p.y-y,r=p.r+width
   const t=dd?Math.max(0,Math.min(1,(a*dx+b*dy)/dd)):0
   if((a-dx*t)**2+(b-dy*t)**2<r*r)return false
  }
  return true
 }
 // Cross the exact half-integer cell boundaries so a short diagonal
 // through the corner of an unknown cell cannot slip between samples.
 function cost(x,y,u,v){
  if(!clear(x,y,u,v))return Infinity
  const dx=u-x,dy=v-y,d=Math.sqrt(dx*dx+dy*dy)
  const sx=Math.sign(dx),sy=Math.sign(dy)
  let i=Math.round(x),j=Math.round(y),t=0,sum=0
  const a=Math.round(u),b=Math.round(v)
  while(true){
   const p=cell(i,j)
   if(!p)return Infinity
   const tx=i===a?Infinity:(i+.5*sx-x)/dx,ty=j===b?Infinity:(j+.5*sy-y)/dy
   const end=Math.min(1,tx,ty)
   const walk=worm&&!p.unseen&&(p.slip>WORM.slip||p.a*dx+p.b*dy>d*wheel)
   const rate=p.unseen?2:walk?WORM.speed/WORM.walk:1
   sum+=d*(end-t)*rate
   if(i===a&&j===b)return sum
   if(tx===ty&&sx!==sy&&!cell(i+(sx>0?1:0),j+(sy>0?1:0)))return Infinity
   if(tx<=ty)i+=sx
   if(ty<=tx)j+=sy
   t=end
  }
 }
 return {cell,clear,cost}
}

export function mappedClear(w,from,to,opt={}){
 const {x,y}=point(from),{x:u,y:v}=point(to)
 if(![x,y,u,v].every(Number.isFinite))return false
 const {cost}=field(w,opt),n=Math.max(1,Math.ceil(Math.hypot(u-x,v-y)/step))
 let a=x,b=y
 for(let i=1;i<=n;i++){
  const c=i===n?u:x+(u-x)*i/n,d=i===n?v:y+(v-y)*i/n
  if(!Number.isFinite(cost(a,b,c,d)))return false
  a=c
  b=d
 }
 return true
}

// The first blocked leg may be too close to turn away by the time the
// lead reaches it. Recheck a few metres of the planned line after a scan.
export function mappedAhead(w,from,path,opt={}){
 const {cost}=field(w,opt)
 let {x,y}=point(from),left=5
 for(const [u,v] of path){
  const d=Math.hypot(u-x,v-y)
  if(d>left)return Number.isFinite(cost(x,y,x+(u-x)*left/d,y+(v-y)*left/d))
  if(!Number.isFinite(cost(x,y,u,v)))return false
  left-=d
  if(left<=0)break
  x=u
  y=v
 }
 return true
}

// One flood for all candidate sites, including disconnected parts of
// the measured charging zone from which a pillar can set out.
export function postField(w,starts,opt){
 const {cell,clear,cost}=field(w,{...opt,unknown:false})
 const reached=new Set(),queue=[]
 function visit(x,y,i,j){
  const id=key(i,j)
  if(reached.has(id)||!Number.isFinite(cost(x,y,i*grid,j*grid)))return
  reached.add(id)
  queue.push(i,j)
 }
 for(const {x,y} of starts)visit(x,y,Math.round(x/grid),Math.round(y/grid))
 for(let k=0;k<queue.length;k+=2){
  const i=queue[k],j=queue[k+1]
  for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++)visit(i*grid,j*grid,a,b)
 }
 return (x,y)=>{
  const i=Math.round(x/grid),j=Math.round(y/grid)
  if(!reached.has(key(i,j))||!clear(x,y,x,y,1)||!Number.isFinite(cost(x,y,i*grid,j*grid)))return Infinity
  return Math.atan(cell(Math.round(x),Math.round(y)).slope)
 }
}

const turn=Math.PI/8,full=Math.PI*2
const sweep=(a,b,s)=>{
 const t=((b-a)*s%full+full)%full
 return t<1e-8||t>full-1e-8?0:t*s
}
function line(path,x,y,u,v){
 const d=Math.hypot(u-x,v-y)
 for(let k=step;k<d-1e-8;k+=step)path.push([x+(u-x)*k/d,y+(v-y)*k/d])
 if(d>1e-8)path.push([u,v])
}
function bend(path,x,y,r,a,delta){
 const n=Math.ceil(Math.abs(delta)/turn)
 for(let i=1;i<=n;i++){
  const b=a+delta*i/n
  path.push([x+r*Math.sin(b),y-r*Math.cos(b)])
 }
}

// Connect a heading to a point with the tangent of a turning circle.
// A prescribed arrival heading needs a second circle at the far end.
function tangent(p,q,r,s){
 const x=p.x-r*Math.sin(p.a),y=p.y+r*Math.cos(p.a)
 const u=q.x-(s?s*Math.sin(q.a):0),v=q.y+(s?s*Math.cos(q.a):0)
 const d=Math.hypot(u-x,v-y)
 if(d<Math.abs(r-s)-1e-9)return null
 const a=d<1e-9?p.a:Math.atan2(v-y,u-x)+Math.asin(Math.min(1,Math.max(-1,(r-s)/d)))
 const path=[]
 bend(path,x,y,r,p.a,sweep(p.a,a,Math.sign(r)))
 line(path,x+r*Math.sin(a),y-r*Math.cos(a),u+s*Math.sin(a),v-s*Math.cos(a))
 if(s)bend(path,u,v,s,a,sweep(a,q.a,Math.sign(s)))
 if(path.length)path[path.length-1]=[q.x,q.y]
 return path
}

function push(heap,p){
 let i=heap.length
 while(i){
  const j=(i-1)>>1
  if(heap[j].f<=p.f)break
  heap[i]=heap[j]
  i=j
 }
 heap[i]=p
}
function pop(heap){
 const top=heap[0],tail=heap.pop()
 if(heap.length){
  let i=0
  while(i*2+1<heap.length){
   let j=i*2+1
   if(heap[j+1]?.f<heap[j].f)j++
   if(tail.f<=heap[j].f)break
   heap[i]=heap[j]
   i=j
  }
  heap[i]=tail
 }
 return top
}

export function mappedRoute(w,from,to,opt={}){
 const start=point(from),goal=point(to)
 const {x:u,y:v}=goal
 if(![start.x,start.y,u,v].every(Number.isFinite))return null
 const {cell,cost}=field(w,opt)
 if(!Number.isFinite(cost(start.x,start.y,start.x,start.y))||!Number.isFinite(cost(u,v,u,v)))return null
 if(Math.hypot(u-start.x,v-start.y)<1e-8)return []
 const radius=opt.turn??((opt.half??WORM.half)<PILLAR.half?WORM.turn:0)
 // Allow for the slightly shorter chords of the polygonal turns.
 const r=radius*turn/(2*Math.sin(turn/2))
 const finish=Number.isFinite(goal.a)?[r,-r]:[0]
 // A small bias toward the goal bounds the detour search along long,
 // almost straight lanes. The cost of actually moving stays unchanged.
 const weight=cell(Math.round(u),Math.round(v)).unseen?2:1.12
 let best=Infinity,tail=null,last=null
 function offer(p,path){
  if(!path)return
  let {x,y,g}=p
  for(const [a,b] of path){
   g+=cost(x,y,a,b)
   if(g>=best)return
   x=a
   y=b
  }
  best=g
  tail=path
  last=p
 }
 function connect(p){
  if(!r){
   const path=[]
   line(path,p.x,p.y,u,v)
   offer(p,path)
  }else for(const i of [r,-r])for(const j of finish)offer(p,tangent(p,goal,i,j))
 }
 // Hybrid A*: keep the actual pose as well as the nearest half-metre
 // bin. Snapping the lead car to that bin would violate its turn radius.
 const heap=[],states=new Map()
 function put(prev,x,y,a){
  const g=prev?prev.g+cost(prev.x,prev.y,x,y):0
  if(g>=best)return
  const id=key(Math.round(x/grid),Math.round(y/grid))*16+(Math.round(a/turn)&15)
  const d=Math.hypot(x-u,y-v)
  const f=g+weight*d
  if(f>=best||states.get(id)?.g<=g)return
  const p={x,y,a,g,d,f,id,prev}
  states.set(id,p)
  push(heap,p)
 }
 put(null,start.x,start.y,start.a??Math.atan2(v-start.y,u-start.x))
 let expanded=0
 while(heap.length&&expanded<4000){
  const p=pop(heap)
  if(p.f>=best)break
  if(states.get(p.id)!==p)continue
  if(expanded++%8===0||p.d<3)connect(p)
  if(best<=p.f+.05)break
  if(r){
   const c=Math.cos(p.a),s=Math.sin(p.a),d=grid/Math.max(Math.abs(c),Math.abs(s))
   put(p,p.x+d*c,p.y+d*s,p.a)
   for(const side of [1,-1]){
    const a=p.a+side*turn
    put(p,p.x+side*r*(Math.sin(a)-Math.sin(p.a)),p.y+side*r*(Math.cos(p.a)-Math.cos(a)),a)
   }
  }else{
   const x=Math.round(p.x/grid)*grid,y=Math.round(p.y/grid)*grid
   for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)if(i||j)put(p,x+i*grid,y+j*grid,0)
  }
 }
 if(!tail)return null
 const path=[]
 // Only bends require short legs. Merge collinear search edges to
 // avoid taking a full scan every half metre on the approach.
 for(let p=last;p.prev;p=p.prev){
  const {x,y}=p.prev
  const next=path.at(-1)
  if(!next||Math.hypot(next[0]-x,next[1]-y)>step||
    Math.abs((next[0]-x)*(p.y-y)-(next[1]-y)*(p.x-x))>1e-10)path.push([p.x,p.y])
 }
 return path.reverse().concat(tail)
}
