// The desk only sees the last dated samples. In particular an unvisited
// point must not acquire a height via a construction quote.
import {cellAt,knownRocks} from './mapping-record.mjs'
import {surveyed} from './lola.mjs'
import {SOIL} from './physics.mjs'
import {gradeLimit,dist} from './line-physics.mjs'

export function segments(points){
 if(!Array.isArray(points)||points.length<2||points.length>32||
  points.some(p=>!p||![p.x,p.y].every(Number.isFinite)||!surveyed(p.x,p.y)))return null
 let length=0
 const legs=[]
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],d=dist(a,b)
  if(d<.5||length+d>3000)return null
  legs.push({a,b,d,s:length,u:(b.x-a.x)/d,v:(b.y-a.y)/d})
  length+=d
 }
 return length>=2?{legs,length}:null
}

export function stripPlan(points,id){
 const path=segments(points)
 if(!path)return
 const lanes=[]
 for(const side of [5,-5]){
  const offset=(p,u,v)=>[p.x-side*v,p.y+side*u]
  for(const {a,b,u,v} of side>0?path.legs:path.legs.slice().reverse()){
   const pair=[offset(a,u,v),offset(b,u,v)]
   if(side<0)pair.reverse()
   if(pair.some(([x,y])=>!surveyed(x,y)))return
   lanes.push({a:pair[0],b:pair[1],worm:id,done:false})
  }
 }
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 return {x0:Math.floor(Math.min(...xs)-10),x1:Math.ceil(Math.max(...xs)+10),
  y0:Math.floor(Math.min(...ys)-10),y1:Math.ceil(Math.max(...ys)+10),lanes,
  strip:points.map(({x,y})=>({x,y})),known:0,t:null}
}

export function stripReport(w,points,kind='road',mu=.18){
 const path=segments(points)
 if(!path)return null
 const width=kind==='rail'?2:kind==='grid'?1:3,half=width/2
 const limit=kind==='rail'?gradeLimit(mu):kind==='grid'?Math.tan(Math.PI/15):.2
 const stones=new Set(),work=[],samples=[]
 let known=0,grade=0,cut=0,fill=0,bed,obstructed=false
 for(const {a,b,d,s,u,v} of path.legs){
  const n=Math.ceil(d),ds=d/n
  const at=(i,h=0)=>({x:a.x+i*ds*u-v*h,y:a.y+i*ds*v+u*h})
  const cross=i=>{
   const p=at(i),l=at(i,-half),r=at(i,half),c=cellAt(w,p.x,p.y)
   if(!c||!cellAt(w,l.x,l.y)||!cellAt(w,r.x,r.y))return null
   for(let h=-half+.5;h<half;h+=.5){
    const side=at(i,h)
    if(!cellAt(w,side.x,side.y))return null
   }
   return {...p,z:c.z,s:s+i*ds}
  }
  let prev=cross(0)
  // A bend does not reset the elevation of a continuous road bed.
  if(!s||!prev||bed==null)bed=prev?.z
  if(!s&&prev)samples.push(prev)
  for(let i=1;i<=n;i++){
   const q=cross(i)
   if(prev&&q){
    known+=ds
    grade=Math.max(grade,Math.abs(q.z-prev.z)/ds)
    // One forward pass, keeping the starting elevation. Integrate the
    // two signed end depths of each prism, splitting at a zero crossing.
    const next=Math.max(bed-limit*ds,Math.min(bed+limit*ds,q.z))
    const x=prev.z-bed,y=q.z-next,k=ds*width*SOIL.rho/2
    const part=(a,b)=>a<=0?0:b<0?k*a*a/(a-b):k*a
    const dig=part(x,y)+part(y,x),add=part(-x,-y)+part(-y,-x)
    if(dig+add>1e-6)work.push({x:(q.x+prev.x)/2,y:(q.y+prev.y)/2,z:(bed+next)/2,
     width:Math.abs(u)*ds+Math.abs(v)*width,height:Math.abs(v)*ds+Math.abs(u)*width,cut:dig,fill:add})
    cut+=dig
    fill+=add
    bed=next
   }else bed=q?.z
   prev=q
   if(q)samples.push(q)
  }
  for(const p of knownRocks(w,(a.x+b.x)/2,(a.y+b.y)/2,d/2+half+1.5)){
   const t=Math.max(0,Math.min(d,(p.x-a.x)*u+(p.y-a.y)*v))
   const gap=Math.hypot(p.x-a.x-t*u,p.y-a.y-t*v)-p.d/2
   if(p.d>=.15&&gap<=half)stones.add(p.x+','+p.y)
   // Match the cable cart's .4 m wheel and .36 m clearance during travel.
   if(kind==='grid'&&p.h>.45*.4&&gap<.36)obstructed=true
  }
 }
 const unknown=Math.max(0,path.length-known),complete=unknown<1e-6
 return {length:path.length,known:complete?path.length:known,unknown:complete?0:unknown,limit,
  grade:complete?grade:null,rocks:complete?stones.size:null,cut:complete?cut:null,fill:complete?fill:null,
  obstructed:complete?obstructed:null,work:complete?work:[],samples:complete?samples:[]}
}

// Two alternatives inside the measured band. Never recommend an unknown detour.
export function alternative(w,points,kind,mu){
 const report=stripReport(w,points,kind,mu)
 if(!report||report.unknown||!report.rocks&&!report.cut&&!report.fill||points.length===32)return null
 let best
 for(const {a,b,d,u,v} of segments(points).legs){
  if(d<8)continue
  for(const side of [-5,5]){
   const alt=points.slice()
   alt.splice(points.indexOf(b),0,{x:(a.x+b.x)/2-v*side,y:(a.y+b.y)/2+u*side})
   const q=stripReport(w,alt,kind,mu)
   const old=best?.report||report
   if(q&&!q.unknown&&!q.obstructed&&q.rocks<=old.rocks&&q.cut<=old.cut&&q.fill<=old.fill&&
    (q.rocks<old.rocks||q.cut<old.cut-1e-6||q.fill<old.fill-1e-6))best={points:alt,report:q}
  }
 }
 return best
}
