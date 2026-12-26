// A work stores one advancing face, never a raster. Distances u,v are
// measured from the SW corner. Successive drum swaths alternate direction.
import {SOIL} from './physics.mjs'
import {SCALE,STRIDE,changed,ground} from './terrain.mjs'

const curves=new WeakMap()
const rim=(e,u,v)=>e.shape==='circle'?e.width/2-Math.hypot(u-e.width/2,v-e.height/2):
 Math.min(u,e.width-u,v,e.height-v)
function limit(e,u,v){
 const depth=e.shape==='ramp'?e.depth*v/e.height:e.depth
 return Math.max(0,Math.min(depth,rim(e,u,v)*e.grade))
}
// A vertical section rises from its previous slope to its new one
// linearly as the cutting face passes. Accumulate the two breakpoints
// per sample into a difference array, then integrate twice. The resulting
// cumulative kg vs travel curve is regenerated identically after loading.
function curve(e){
 if(curves.has(e))return curves.get(e)
 const n=e.steps,ds=e.height/n,m=e.lanes*n
 const q=new Float64Array(m+2),k=e.grade*ds*SOIL.rho/SCALE**2
 function corner(at,rate){
  const i=Math.floor(at),f=at-i
  q[i]+=rate*(1-f);q[i+1]+=rate*f
 }
 const x=e.x-e.width/2,y=e.y-e.height/2
 for(let i=Math.ceil(x*SCALE);i<=(x+e.width)*SCALE;i++){
  const u=i/SCALE-x
  for(let j=Math.ceil(y*SCALE);j<=(y+e.height)*SCALE;j++){
   const v=j/SCALE-y,h=limit(e,u,v)/e.grade
   if(!h)continue
   for(let a=Math.max(0,Math.floor(u/e.pitch));a<e.lanes;a++){
    const low=Math.max(0,a*e.pitch-u),high=Math.min(h,(a+1)*e.pitch-u)
    if(low>=h)break
    if(high<=low)continue
    const b=a*n+(a%2?e.height-v:v)/ds
    corner(b+low/ds,k);corner(b+high/ds,-k)
   }
  }
 }
 let rate=0,total=0
 for(let i=0;i<=m;i++){
  rate+=q[i];q[i]=total
  if(rate>1e-7)total+=rate
 }
 curves.set(e,q)
 return q
}
// The surface is additive. Reserve the measured background gradient
// before assigning a bank angle. Measure both axes on a half-metre
// survey with a one-grid-step baseline. Re-use the commissioned grade
// on reload, even if the site has since been disturbed again.
function slopeBudget(w,e,drum){
 const {x,y,width,height}=e,h=drum?width/2:1/SCALE
 let steep=0
 for(let u=0;u<=width;u+=.5)for(let v=0;v<=height;v+=.5){
  if(rim(e,u,v)<-.5)continue
  const a=x-width/2+u,b=y-height/2+v
  if(drum){
   // Manual bites are supported across a whole drum. A small rock
   // or crater lip under one tooth need not stop the second rotor.
   steep=Math.max(steep,Math.hypot(ground(a+h,b,w)-ground(a-h,b,w),
    ground(a,b+h,w)-ground(a,b-h,w))/(2*h))
   continue
  }
  const z=ground(a,b,w)
  const dx=Math.max(Math.abs(ground(a+h,b,w)-z),Math.abs(ground(a-h,b,w)-z))
  const dy=Math.max(Math.abs(ground(a,b+h,w)-z),Math.abs(ground(a,b-h,w)-z))
  steep=Math.max(steep,Math.hypot(dx,dy)/h)
 }
 return Math.max(0,Math.tan(SOIL.phi)-steep)
}
export function earthwork({x,y,shape='rect',width,height,depth,rise,angle=30},fill=false,w,drum=false){
 if(shape==='circle')height=width
 depth=depth??rise
 if(!['circle','rect','ramp','berm'].includes(shape)||![x,y,width,height,depth,angle].every(Number.isFinite)||
    Math.max(Math.abs(x),Math.abs(y))>1200||Math.min(width,height)<.5||Math.max(width,height)>200||
    depth<=0||depth>20||angle<.1||angle>35)return null
 const lanes=Math.ceil(width/3.5),steps=Math.ceil(height*SCALE)
 const e={x,y,shape,width,height,depth,fill,grade:Math.tan(angle*Math.PI/180),
  lanes,steps,pitch:width/lanes,at:0,kg:0}
 if(w?.terrain&&!w.terrain.estimated){
  e.grade=Math.min(e.grade,slopeBudget(w,e,drum))
  if(!e.grade)return null
 }
 e.total=curve(e)[lanes*steps]
 return e
}
function profile(e,u,v,h,at){
 const a=Math.floor(at/e.steps)
 if(a>=e.lanes)return h
 const front=(at-a*e.steps)*e.height/e.steps
 return Math.min(h,e.grade*Math.max(0,Math.min((a+1)*e.pitch-u,
  Math.max(a*e.pitch-u,front-(a%2?e.height-v:v)))))
}
export function earthHeight(e,x,y){
 const u=x-e.x+e.width/2,v=y-e.y+e.height/2
 if(u<=0||v<=0||u>=e.width||v>=e.height||!e.at)return 0
 const h=limit(e,u,v),i=Math.floor(e.at),f=e.at-i
 const z=profile(e,u,v,h,i)
 return (e.fill?1:-1)*(f?z+f*(profile(e,u,v,h,i+1)-z):z)
}
export function worksDelta(list,x,y){
 let z=0
 for(const e of list)if(Math.abs(x-e.x)<e.width/2&&Math.abs(y-e.y)<e.height/2)z+=earthHeight(e,x,y)
 return z
}
export function face(e,at=e.at){
 const i=Math.min(e.lanes-1,Math.floor(at/e.steps)),dir=i%2?-1:1
 return {x:e.x-e.width/2+(i+.5)*e.pitch,y:e.y+dir*e.height*(at/e.steps-i-.5),dir,i}
}
// Read-only inverse of the same mass table used by moveEarth. A view
// can locate a nominal load without storing a separate history of tips.
export function faceAtMass(e,kg){
 const q=curve(e)
 let lo=0,hi=e.lanes*e.steps
 while(hi-lo>1){
  const mid=(lo+hi)>>1
  if(q[mid]<=kg)lo=mid
  else hi=mid
 }
 return face(e,lo+(q[hi]===q[lo]?0:Math.min(1,Math.max(0,(kg-q[lo])/(q[hi]-q[lo])))))
}
// No credit for cutting ahead of the drum. A swath can include empty
// travel (especially outside the circular rim) at either end.
export function moveEarth(w,e,kg,metres=Infinity){
 if(!e||!(kg>0&&metres>0)||e.at>=e.steps*e.lanes)return 0
 const q=curve(e),last=e.steps*e.lanes,max=Math.min(last,e.at+metres*e.steps/e.height)
 const i=Math.floor(max),cap=q[i]+(max-i)*(q[i+1]-q[i])
 const target=Math.min(cap,e.kg+kg),moved=Math.max(0,target-e.kg)
 const old=e.at
 if(target>=cap)e.at=max
 else{
  let a=Math.floor(e.at),b=Math.ceil(max)
  while(b-a>1){
   const c=(a+b)>>1
   if(q[c]<=target)a=c
   else b=c
  }
  e.at=a+(target-q[a])/(q[b]-q[a])
 }
 if(!moved)return 0
 e.kg=target
 const t=w.terrain
 if(!(t.works??=[]).includes(e))t.works.push(e)
 t.workRev=(t.workRev||0)+1
 const p=face(e,old),r=face(e),reach=Math.min(e.depth/e.grade,Math.max(e.width,e.height))
 const radius=p.i===r.i?Math.hypot(e.pitch/2+reach,Math.abs(r.y-p.y)/2+reach):
  Math.hypot(e.width,e.height)/2
 const x=p.i===r.i?p.x:e.x,y=p.i===r.i?(p.y+r.y)/2:e.y
 changed(t,x,y,radius)
 // Release wheel preloading where a new face has entered a 10 cm row.
 // Visit each swept row once, including both sides of a change of lane.
 for(let a=Math.floor(old);a<Math.floor(e.at);a++){
  const f=face(e,a+.5)
  const lo=Math.max(e.x-e.width/2,f.x-e.pitch/2-reach),hi=f.x+e.pitch/2
  const j=Math.round(f.y*SCALE)
  for(let i=Math.ceil(lo*SCALE);i<=hi*SCALE;i++){
   const k=i+j*STRIDE
   if(!(k in t.pressure)&&!t.road?.[k])continue
   if(!earthHeight(e,i/SCALE,j/SCALE))continue
   delete t.pressure[k]
   if(t.road)delete t.road[k]
   t.trackRev++
  }
 }
 return moved
}
