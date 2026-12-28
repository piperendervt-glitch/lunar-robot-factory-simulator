// The printed shell of the crewed base while it grows and when it is shut.
// Inner skin and webs, loose fill, hexagonal tiles, the stone frame of each
// way in, the soil heap and the hoist that feeds the wall. SI, local origin
// in the middle of the row on the ground. The drawing follows the courses
// that the cranes have really laid.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,loft,sheet,tilt} from './mesh.mjs'
import {both,beam,cable,steel,rim,alloy,dark,seal,foil,safety,white,edge} from './heavy-geometry.mjs'
import {SHELL,HOME,stretch,place,portion} from './shelter.mjs'
import {tiling,mouths,MOUTH} from './shell-tiles.mjs'
import {SOIL,clamp} from './physics.mjs'

const {PI,sin,cos,sqrt,max,min,ceil,floor,abs,round,hypot}=Math
const M=()=>new T.Matrix4(),{outer,inner,wall,skin,course:STEP,courses}=SHELL
const BACK=outer-SHELL.tile-.03,BAND=4
const reach=(r,z)=>z<wall?r:sqrt(max(0,r*r-(z-wall)**2))
const hash=(a,b=0)=>abs(sin(a*127.1+b*311.7)*43758.5453)%1
// Fired soil differs a little from batch to batch.
const fired=['aaa9a7','b3b2af','a2a1a0','bab8b5','aeacaa'],raw='8a8987',web='b0afac'

// Columns round a stretch, in the order in which the head travels.
const plans=new Map()
function columns(units,i){
 const id=units+'/'+i
 if(plans.has(id))return plans.get(id)
 const t={units},l=stretch(t),mid=place(t,i),first=i===0,last=i===units-1
 const a=first?mid-l/2+outer:mid-l/2,b=last?mid+l/2-outer:mid+l/2,legs=[],list=[]
 const doors=mouths(units),bend=Math.asin(MOUTH.half/outer)
 function split(from,to,n,extra){
  const q=Array.from({length:n+1},(_,k)=>from+(to-from)*k/n).filter(v=>!extra.some(e=>abs(e-v)<.24*abs(to-from)/n))
  return [...q,...extra.filter(e=>e>min(from,to)&&e<max(from,to))].sort((u,v)=>(u-v)*(from<to?1:-1))
 }
 if(b>a)legs.push(()=>split(a,b,ceil((b-a)/.75),[]).map(x=>[x,0,1]))
 if(last)legs.push(()=>split(0,PI,34,[PI-bend]).map(f=>[b,sin(f),cos(f)]))
 if(b>a)legs.push(()=>split(b,a,ceil((b-a)/.75),doors.flatMap(x=>[x-MOUTH.half,x+MOUTH.half])).map(x=>[x,0,-1]))
 if(first)legs.push(()=>split(0,PI,34,[bend]).map(f=>[a,-sin(f),-cos(f)]))
 if(first&&!last)legs.push(legs.shift())
 for(const leg of legs)for(const c of leg())if(!list.length||hypot(c[0]-list.at(-1)[0],outer*(c[1]-list.at(-1)[1]),outer*(c[2]-list.at(-1)[2]))>.01)list.push(c)
 const cells=list.slice(1).map((c,k)=>{
  const d=list[k],x=(c[0]+d[0])/2+outer*(c[1]+d[1])/2,y=c[2]+d[2]
  return {a:d,b:c,door:y<0&&doors.some(m=>abs(m-x)<MOUTH.half-.01),x}
 })
 const plan={cells,loop:units===1}
 plans.set(id,plan)
 return plan
}
const P=([c,nx,ny],r,z)=>[c+nx*r,ny*r,z]
const open=(cell,z)=>cell.door&&z<MOUTH.top
// Finished courses from c0 to c1. The inside shows the beads of the head.
function body(plan,c0,c1,l,ends){
 const {cells,loop}=plan
 for(const [k,s] of cells.entries())for(let c=c0;c<c1;c++){
  const z=c*STEP,Z=z+STEP,shut=!open(s,z+.1)
  if(shut){
   const row=l===2?[[z,.012],[z+.1,-.02],[z+.4,-.02],[Z,.012]]:[[z,0],[Z,0]]
   if(z<wall+inner)sheet(row.map(([h,d])=>[s.a,s.b].map(q=>P(q,reach(inner,min(h,wall+inner))+d,h))),fired[floor(hash(c,k>>2)*5)])
   sheet([z,Z].map(h=>[s.b,s.a].map(q=>P(q,reach(BACK,h),h))),raw)
  }else{
   const [u,v]=[cells[(k||cells.length)-1],cells[(k+1)%cells.length]]
   if(!u.door)sheet([z,Z].map(h=>[inner,BACK].map(r=>P(s.a,r,h))),fired[c%5])
   if(!v.door)sheet([z,Z].map(h=>[BACK,inner].map(r=>P(s.b,r,h))),fired[c%5])
   if(Z>MOUTH.top-.01)sheet([inner,BACK].map(r=>[s.a,s.b].map(q=>P(q,r,Z))),raw)
  }
  if(ends&&!loop)for(const [on,q] of [[k===0,s.a],[k===cells.length-1,s.b]])
   if(on)sheet([z,Z].map(h=>[reach(inner,min(h,wall+inner)),reach(BACK,h)].map(r=>P(q,r,h))),c%2?raw:web)
 }
}
// The course in work: standing walls on the cells the head has passed.
function crown(plan,c,raised,l){
 const z=c*STEP,{cells}=plan
 for(const [k,s] of cells.entries()){
  if(open(s,z+.1))continue
  const up=k<raised?STEP:.006,a=reach(inner,min(z,wall+inner)),A=reach(inner,min(z+up,wall+inner)),b=reach(BACK,z),e=reach(BACK,z+up)
  const slab=(r,R,q,Q,tint)=>loft([[P(s.a,r,z),P(s.b,r,z),P(s.b,R,z),P(s.a,R,z)],[P(s.a,q,z+up),P(s.b,q,z+up),P(s.b,Q,z+up),P(s.a,Q,z+up)]],tint)
  slab(a,min(b,a+skin),A,min(e,A+skin),fired[k%5])
  slab(max(a,b-.12),b,max(A,e-.12),e,web)
  if(b-a>1.7)slab((a+b)/2-.05,(a+b)/2+.05,(A+e)/2-.05,(A+e)/2+.05,web)
  if(k%2===0&&l){
   // A radial web, 10 cm thick, across the whole wall.
   const g=.05/max(1,b),side=v=>{const [x,nx,ny]=s.a,t=v*g;return [x+(ny?0:0),nx+ny*t,ny-nx*t]}
   const flat=s.a[1]===0&&s.b[1]===0,q=v=>flat?[s.a[0]+v*.05,0,s.a[2]]:side(v)
   loft([[P(q(-1),a,z),P(q(1),a,z),P(q(1),b,z),P(q(-1),b,z)],[P(q(-1),A,z+up),P(q(1),A,z+up),P(q(1),e,z+up),P(q(-1),e,z+up)]],web)
  }
 }
}
function loose(plan,c,filled){
 const z=c*STEP
 for(const [k,s] of plan.cells.entries()){
  if(open(s,z+.1))continue
  const h=z+(k<filled?STEP-.05:-.03),a=reach(inner,min(h,wall+inner)),b=reach(BACK,h)
  if(b-a<.1)continue
  const bump=(q,r)=>.045*sin(9*q[0]+31*q[1]+3*r)*sin(5*r+23*q[2])
  sheet([0,.25,.5,.75,1].map(f=>{const r=a+(b-a)*f;return [s.a,s.b].map(q=>P(q,r,h+(f%1?bump(q,r):-.03)))}),steel)
 }
}
// One tile: a chamfered plate cast with a low crown, and three pockets for
// the grabs of the head.
function tile(t,l){
 const {poly,n,mid,id}=t,tint=fired[floor(hash(id,3)*5)],thick=SHELL.tile
 const at=(s,d)=>poly.map(p=>p.map((v,j)=>mid[j]+(v-mid[j])*s+n[j]*(d-thick-.01)))
 const size=poly.reduce((m,p)=>min(m,hypot(...p.map((v,j)=>v-mid[j]))),9),g=1-.018/max(.25,size),f=1-.062/max(.25,size)
 if(!l){loft([at(1,0),at(.99,thick)],tint);return}
 if(size<.32){loft([at(g,0),at(g,thick-.02),at(f,thick)],tint);return}
 loft([at(g,0),at(g,thick-.035),at(f,thick),at(.5,thick+.022)],tint)
 if(l<2||poly.length!==6||hash(id,7)<.04)return
 for(let i=0;i<3;i++){
  const p=poly[2*i],q=p.map((v,j)=>mid[j]+(v-mid[j])*.72+n[j]*.002)
  R(q.map((v,j)=>v-n[j]*.02),q.map((v,j)=>v+n[j]*.0045),.036,'35332f',8)
 }
}
const ranks=new Map()
// Tiles of a stretch, sorted by course and by the way of the head.
function order(units,i){
 const id=units+'/'+i
 if(ranks.has(id))return ranks.get(id)
 const t={units},l=stretch(t),lo=i?place(t,i)-l/2:-Infinity,hi=i<units-1?place(t,i)+l/2:Infinity,{cells}=columns(units,i)
 const list=tiling(units).filter(a=>a.mid[0]>=lo&&a.mid[0]<hi).map(a=>{
  let best=0,d=Infinity
  cells.forEach((c,k)=>{const e=(c.a[1]+c.b[1])/2-a.n[0],f=(c.a[2]+c.b[2])/2-a.n[1],q=e*e+f*f+((c.x-a.mid[0])/outer)**2;if(q<d){d=q;best=k}})
  return {a,best}
 }).sort((p,q)=>p.a.course-q.a.course||p.best-q.best).map(p=>p.a)
 const counts=Array(courses+1).fill(0)
 for(const a of list)counts[a.course+1]++
 for(let k=1;k<=courses;k++)counts[k]+=counts[k-1]
 const r={list,counts};ranks.set(id,r)
 return r
}
export function shown(t,i){
 const s=t.stretches[i],{counts}=order(t.units,i),c=min(courses,s.course),base=counts[c],full=portion(t,i)
 if(c===courses||s.part==='print')return base
 return s.part==='fill'?counts[c+1]:base+floor((counts[c+1]-base)*clamp(s.q/(full||1)))
}
// The foot reaches the ground on the low side.
function footing(units,low,l){
 for(let i=0;i<units;i++)for(const [k,s] of columns(units,i).cells.entries()){
  if(s.door)continue
  const d=low[i][k],D=low[i][k+1]??d,h=q=>max(q,-1.5)-.25
  loft([[P(s.a,BACK,h(d)),P(s.b,BACK,h(D)),P(s.b,outer+.16,h(D)),P(s.a,outer+.16,h(d))],[P(s.a,BACK,.02),P(s.b,BACK,.02),P(s.b,outer+.12,.02),P(s.a,outer+.12,.02)]],l&&k%2?raw:web)
 }
}
// Stones round the way in stand proud of the tiles and carry two lamps.
const face=-8.62,rear=-7.05,spring=1.32
function frame(l){
 const n=l?11:7,rim1=a=>min(2.22/max(.01,abs(cos(a))),2.12/max(.01,sin(a)),2.72)
 const ring=(a,r,y)=>[r*cos(a),y,spring+r*sin(a)]
 for(let i=0;i<n;i++){
  const g=l?.007:0,a=PI*i/n+g,b=PI*(i+1)/n-g,m=(a+b)/2,k=i===(n-1)/2
  const y=face-(k?.09:0),cut=(d,y)=>[ring(a,1.3+d,y),ring(b,1.3+d,y),ring(b,rim1(b)-d,y),ring(m,rim1(m)-d,y),ring(a,rim1(a)-d,y)]
  loft(l===2?[cut(0,rear),cut(0,y+.05),cut(.05,y)]:[cut(0,rear),cut(0,y)],fired[(i*3+1)%5])
 }
 for(const s of both){
  for(let j=0;j<2;j++)B(s*1.76,(face+rear)/2-(j?0:.05),j?.96:.12,.92,rear-face+(j?0:.1),j?.7:.98,fired[j*2+1],l===2?.04:0,l===2?.03:0)
  if(l){
   // Lamps with their shades, wired along the joint of the stones.
   B(s*1.55,face-.12,2.98,.34,.2,.16,dark,.03,.02);B(s*1.55,face-.15,3.075,.42,.32,.03,edge,.02)
   cable([[s*1.55,face-.03,3.0],[s*1.95,face-.02,2.95],[s*2.06,face-.02,2.3],[s*2.06,face-.02,.2]],.014,seal)
  }
 }
 if(l)for(let i=0;i<24;i++){const a=PI*i/23;if(l===2)R(ring(a,1.27,face+.02),ring(a,1.27,face-.035),.014,rim,6)}
}
const collar=l=>()=>{
 const ring=(a,r,y)=>[r*cos(a),y,spring+r*sin(a)],n=l?28:12
 const row=(r,y)=>[[r,y,.0],...Array.from({length:n+1},(_,i)=>ring(PI*i/n,r,y)),[-r,y,.0]]
 sheet([row(1.3,rear),row(1.225,rear),row(1.225,face-.02),row(1.3,face-.02),row(1.3,rear)],steel)
}
const lenses=()=>{for(const s of both)B(s*1.55,face-.226,2.98,.28,.012,.1,'f2f2ea',.01)}
// Three small steps of paving in front of the door.
function walk(l){
 for(let i=0;i<(l?5:1);i++)for(const s of l?both:[0])
  B(s*.62,face-.5-(l?i*.62:1.2),-.02+.006*((i*3+s)%3),l?1.2:2.4,l?.59:3,.12,fired[(i*2+s+1)%5],l===2?.03:0,l===2?.015:0)
}

// ---- soil heap, hoist and belt --------------------------------------------
export function heapSize(soil){
 // Loose soil at the slope it keeps, on an oval of 4:5.
 const v=soil/SOIL.rho,b=Math.cbrt(v*3/(PI*.8*.58)),a=.8*b
 return {a,b,h:3*v/(PI*a*b)}
}
const heap=(soil,l)=>()=>{
 const {a,b,h}=heapSize(soil),n=l?56:20,m=l?14:5
 sheet(Array.from({length:m+1},(_,j)=>Array.from({length:n+1},(_,i)=>{
  const f=1-j/m,t=2*PI*(i%n)/n,wave=1+.05*sin(3*t+1)+.03*sin(7*t)*f+.012*sin(17*t+5*f),z=h*min(.95,(1-f)*(1+.03*sin(5*t+.7*j))+.012*sin(11*t+3*j)*f)-.06
  return [a*f*wave*cos(t),b*f*wave*sin(t),j===m?h*.95-.06:z]
 })),steel)
}
function mast(h,l){
 // Square lattice tower with a bucket chain inside.
 const n=max(2,round(h/1.1)),q=.42
 B(0,0,.08,1.7,1.7,.16,steel,l?.05:0);B(.72,0,.55,.7,1.5,.7,edge,l?.05:0,l?.02:0)
 loft([[[.2,-.5,.9],[1.2,-.5,.9],[1.2,.5,.9],[.2,.5,.9]],[[.05,-.95,1.55],[1.75,-.95,1.55],[1.75,.95,1.55],[.05,.95,1.55]]],white)
 for(const a of both)for(const b of both)R([a*q,b*q,.1],[a*q,b*q,h],.045,white,l?10:5)
 for(let i=0;i<n;i++)for(let k=0;k<4;k++){
  const c=[[-1,-1],[1,-1],[1,1],[-1,1]],[u,v]=c[k],[U,V]=c[(k+1)%4],z=.2+i*(h-.3)/n,Z=z+(h-.3)/n
  R(i%2?[u*q,v*q,z]:[U*q,V*q,z],i%2?[U*q,V*q,Z]:[u*q,v*q,Z],.024,alloy,l?7:4)
  if(l)R([u*q,v*q,Z],[U*q,V*q,Z],.026,edge,7)
 }
 if(l){
  for(const s of both)R([s*.2,0,.6],[s*.2,0,h-.3],.02,dark,6)
  for(let z=.8;z<h-.5;z+=.42)for(const s of both)B(s*.24,0,z+(s>0?.2:0),.14,.34,.13,s>0?steel:edge,.02)
  R([0,-.36,h-.25],[0,.36,h-.25],.2,dark,16);B(0,.5,h-.25,.34,.24,.34,white,.04)
 }
}
// Belt from the head of the mast to the wall, hung from a stay.
function boom(L,l){
 for(const s of both){beam([0,s*.24,0],[-L,s*.24,-.12],.05,.14,white);if(l)for(let x=.4;x<L;x+=.8)R([-x,-.24,-.03],[-x,.24,-.03],.035,alloy,8)}
 B(-L/2,0,.03,L,.38,.025,seal);R([0,0,1.1],[-L*.86,0,.02],.018,dark,6);R([0,0,-.2],[0,0,1.15],.05,white,8)
}
// The belt on the wall, from the hoist to where the head is.
function runner(plan,c,from,to){
 const list=[],z=c*STEP+STEP+.42,n=plan.cells.length,step=to>=from?1:-1
 for(let k=from;k!==to+step;k+=step)list.push(plan.cells[(k+n)%n])
 const mid=(reach(inner,min(z,wall+inner))+reach(BACK,z))/2,row=[]
 for(const s of list){const q=[(s.a[0]+s.b[0])/2,(s.a[1]+s.b[1])/2,(s.a[2]+s.b[2])/2];row.push(q);for(const o of both)R(P(q,mid+o*.17,z-.42),P(q,mid+o*.17,z),.018,alloy,5)}
 if(row.length>1)for(const [a,b,h,k] of [[-.17,.17,0,seal],[-.2,-.17,.05,white],[.17,.2,.05,white]])
  sheet([row.map(q=>P(q,mid+a,z+h)),row.map(q=>P(q,mid+b,z+h))],k)
}
export function shelter(api,w,t,p){
 const {piece,l,road,metal,soil,fused}=api,L=HOME.pitch*(t.units-1)/2,z=road(t.x,t.y),f=M().makeTranslation(t.x,t.y,z)
 const key=[t.units,w.terrain?.rev].join()
 if(p>.1)piece('footing',f,()=>footing(t.units,Array.from({length:t.units},(_,i)=>{
  const {cells}=columns(t.units,i);return [...cells.map(c=>c.a),cells.at(-1).b].map(q=>{const [x,y]=P(q,outer+.14,0);return road(t.x+x,t.y+y)-z})}),l),fused,1,key)
 if(p>.5)mouths(t.units).forEach((x,i)=>{
  if(p<.5+.4*i/t.units)return
  const g=M().makeTranslation(t.x+x,t.y,z)
  piece('collar',g,collar(l),metal,4)
  if(!t.ready)return
  if(t.stretches[min(t.units-1,floor(i))].course>=6){piece('frame',g,()=>frame(l),fused,4);if(l)piece('walk',M().makeTranslation(t.x+x,t.y,road(t.x+x,t.y-9.6)+.02),()=>walk(l),fused,4)
   if(t.closed)api.lamp(1,.93,.82,.2)
   piece('lens',g,lenses,t.closed?api.lamps:metal,4)}
 })
 if(!t.ready){if(p>.75)piece('mast',shift(f,L+8.95,0,road(t.x+L+8.95,t.y)-z),()=>mast(3,l));return}
 if(t.closed){
  // One mesh for the whole skin. Nothing changes on it any more.
  piece('tiles',f,()=>{for(const a of tiling(t.units))tile(a,l)},fused,1,t.units)
  piece('body',f,()=>{for(let i=0;i<t.units;i++)body(columns(t.units,i),0,courses,l,false)},fused,1,t.units)
 }else for(const [i,s] of t.stretches.entries()){
  const plan=columns(t.units,i),n=shown(t,i),{list,counts}=order(t.units,i),name=k=>i+'-'+k
  for(let b=0;b*BAND<courses;b++){
   const c0=b*BAND,c1=min(courses,c0+BAND),done=min(c1,s.course),from=counts[c0],to=min(counts[c1],n)
   if(done>c0)piece('body'+name(b),f,()=>body(plan,c0,done,l,true),fused,1,done)
   if(to>from)piece('tiles'+name(b),f,()=>{for(let k=from;k<to;k++)tile(list[k],l)},fused,1,to)
  }
  if(s.course>=courses)continue
  const N=plan.cells.length,q=clamp(s.q/(portion(t,i)||1)),raised=s.part==='print'?floor(q*N):N,filled=s.part==='fill'?floor(q*N):0
  piece('crown'+i,f,()=>crown(plan,s.course,raised,l),fused,1,[s.course,raised].join())
  piece('loose'+i,f,()=>loose(plan,s.course,filled),soil,1,[s.course,filled].join())
  if(l&&s.by!=null){
   // East end of the stretch, where the hoist or the next belt hands over.
   let from=0;plan.cells.forEach((c,k)=>{if(c.x>plan.cells[from].x)from=k})
   const to=min(N-1,floor(q*N))
   piece('runner'+i,f,()=>runner(plan,s.course,from,to),metal,1,[s.course,to].join())
  }
 }
 const e=t.stretches[t.units-1].course*STEP,h=t.closed?2.6:max(3,e+1.75),x=L+8.95
 const foot=road(t.x+x,t.y)-z
 piece('mast',shift(f,x,0,foot),()=>mast(h-foot,l),metal,1,h.toFixed(1))
 if(!t.closed)piece('boom',shift(f,x,0,h-.3),()=>boom(max(.6,x-L-(reach(inner,min(e,10))+reach(BACK,min(e,12.7)))/2),l),metal,1,e)
 const kg=ceil(t.soil/2000)*2000
 if(kg>0){const X=x+.9+heapSize(kg).a;piece('heap',M().makeTranslation(t.x+X,t.y,road(t.x+X,t.y)),heap(kg,l),soil,1,kg)}
}
const shift=(m,...a)=>m.clone().multiply(M().makeTranslation(...a))
