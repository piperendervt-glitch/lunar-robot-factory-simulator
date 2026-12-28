// Areas graded and fired in place by the paving machine. One record per
// job, never a raster: a lane number and the distance fired along it. The
// layers follow Metzger and Autry 2022 (arXiv 2205.00378): 21.73 kWh/m² of
// absorbed heat for 7.62 cm in 3 cm lifts, 18.45 for 2.54 cm, at half the
// efficiency of the generators.
import {changed,ground} from './terrain.mjs'

export const FIRED={swath:4,rho:2200,T:1370,cold:450,glow:800,eta:.5,step:.25,
 thick:.0762,thin:.0254,heat:t=>t>.05?21.73:18.45}
const c=1000,sigma=5.670374e-8,eps=.95
const lanesOf=width=>Math.ceil(width/FIRED.swath-1e-9)
const local=(e,x,y)=>{
 const dx=x-e.x,dy=y-e.y,C=Math.cos(e.a),S=Math.sin(e.a)
 return [dx*C+dy*S,dy*C-dx*S]
}
export const place=(e,u,v)=>({x:e.x+u*Math.cos(e.a)-v*Math.sin(e.a),y:e.y+u*Math.sin(e.a)+v*Math.cos(e.a)})
const inside=(e,u,v)=>e.shape==='circle'?u*u+v*v<e.width*e.width/4:Math.abs(u)<e.length/2&&Math.abs(v)<e.width/2
export const thickness=(e,u,v)=>e.core&&Math.hypot(u,v)>=e.core?FIRED.thin:e.thick
// Lanes run along +u. Lane 0 is on the far side from the cable, so the
// lead always lies on ground that has not been fired yet.
export function lane(e,i){
 const pitch=e.width/e.lanes,v=e.side*(e.width/2-(i+.5)*pitch)
 const near=Math.max(0,Math.abs(v)-pitch/2)
 const half=e.shape==='circle'?Math.sqrt(Math.max(0,e.width*e.width/4-near*near)):e.length/2
 return {v,half,pitch}
}
const across=8
// Bus-side kWh to fire one metre of the lane at u, and its area.
export function firing(e,i,u){
 const {v,pitch}=lane(e,i)
 let area=0,kwh=0,kg=0
 for(let k=0;k<across;k++){
  const b=v+pitch*((k+.5)/across-.5)
  if(!inside(e,u,b))continue
  const t=thickness(e,u,b),d=pitch/across
  area+=d;kg+=d*t*FIRED.rho;kwh+=d*FIRED.heat(t)/FIRED.eta
 }
 return {area,kwh,kg}
}
// Least-squares plane through a one-metre survey. Its mean residual is
// zero, so the cuts fill the hollows without a borrow pit.
function plane(e,w){
 let n=0,z=0,zu=0,zv=0,uu=0,vv=0
 const points=[],r=e.shape==='circle'?e.width/2:e.length/2
 for(let u=-r+.5;u<r;u++)for(let v=-e.width/2+.5;v<e.width/2;v++)if(inside(e,u,v)){
  const p=place(e,u,v),h=ground(p.x,p.y,w)
  points.push([u,v,h]);n++;z+=h;zu+=u*h;zv+=v*h;uu+=u*u;vv+=v*v
 }
 e.z=z/n;e.gu=zu/uu;e.gv=zv/vv
 let relief=0,cut=0
 for(const [u,v,h] of points){
  const d=h-e.z-e.gu*u-e.gv*v
  relief=Math.max(relief,Math.abs(d));cut+=Math.max(0,d)
 }
 e.relief=relief;e.cut=cut*1500
}
// side: +1 when the supply lead arrives from the -v side.
export function slabPlan({x,y,a=0,shape='circle',width,length,thick=FIRED.thick,core=0,entry},w){
 if(!['circle','rect'].includes(shape))return null
 if(shape==='circle')length=width
 if(![x,y,a,width,length,thick,core].every(Number.isFinite)||width<4||width>120||length<4||length>400||
  thick<.02||thick>.1||core<0||Math.max(Math.abs(x),Math.abs(y))>1000)return null
 const e={x,y,a,shape,width,length,thick,core,lanes:lanesOf(width),side:1,lane:0,s:0,pass:0,stage:'grade',shown:0,kg:0,area:0,kwh:0,log:[]}
 if(entry)e.side=local(e,entry.x,entry.y)[1]>0?-1:1
 if(w&&!w.terrain?.estimated)plane(e,w)
 else Object.assign(e,{z:0,gu:0,gv:0,relief:0,cut:0})
 return e
}
export function slabBill(e){
 let area=0,kwh=0,kg=0,metres=0
 for(let i=0;i<e.lanes;i++){
  const {half}=lane(e,i)
  metres+=2*half
  for(let k=0,n=Math.ceil(2*half);k<n;k++){
   const ds=2*half/n,q=firing(e,i,-half+(k+.5)*ds)
   area+=q.area*ds;kwh+=q.kwh*ds;kg+=q.kg*ds
  }
 }
 return {area,kwh,kg,metres}
}
// Which lane a point is in, and whether the blade or the shoe passed it.
function state(e,x,y){
 const r=Math.max(e.width,e.length)/2+.01
 if(Math.abs(x-e.x)>r*1.42||Math.abs(y-e.y)>r*1.42)return 0
 const [u,v]=local(e,x,y)
 if(!inside(e,u,v))return 0
 const i=Math.min(e.lanes-1,Math.max(0,Math.floor((e.side>0?e.width/2-v:e.width/2+v)/(e.width/e.lanes))))
 const along=u+lane(e,i).half
 if(e.stage==='grade')return i<e.lane||i===e.lane&&along<e.shown?1:0
 return e.stage==='done'||i<e.lane||i===e.lane&&along<e.shown?2:1
}
export function slabAt(w,x,y){
 for(const e of w?.terrain?.slabs||[])if(state(e,x,y)===2)return e
}
export const slabbed=(w,x,y)=>!!w?.terrain?.slabs&&!!slabAt(w,x,y)
// The graded surface replaces the relief: height, and how much of it
// counts. Once the whole area is level the blade also battered its rim,
// so the plane runs out into the old ground over a few metres.
export const shoulder=3
const flat=[NaN,0]
export function slabSurface(list,x,y){
 for(let k=list.length-1;k>=0;k--){
  const e=list[k],r=Math.max(e.width,e.length)/2+shoulder
  if(Math.abs(x-e.x)>r*1.42||Math.abs(y-e.y)>r*1.42)continue
  const [u,v]=local(e,x,y),h=e.z+e.gu*u+e.gv*v
  if(state(e,x,y))return [h,1]
  if(e.stage==='grade')continue
  const d=e.shape==='circle'?Math.hypot(u,v)-e.width/2:
   Math.hypot(Math.max(0,Math.abs(u)-e.length/2),Math.max(0,Math.abs(v)-e.width/2))
  if(d>=shoulder)continue
  const f=1-Math.max(0,d)/shoulder
  return [h,f*f*(3-2*f)]
 }
 return flat
}
// Radiative cooling of a layer firmly on powder: dT/dt = -εσT⁴/(ρch).
export const cooled=(age,h)=>Math.max(250,(FIRED.T**-3+3*eps*sigma*age/(FIRED.rho*c*h))**(-1/3))
export const coolTime=(T,h)=>(T**-3-FIRED.T**-3)*FIRED.rho*c*h/(3*eps*sigma)
export function slabHeat(w,x,y){
 for(const e of w?.terrain?.slabs||[]){
  if(!e.log.length||state(e,x,y)!==2)continue
  const [u,v]=local(e,x,y)
  const i=Math.floor((e.side>0?e.width/2-v:e.width/2+v)/(e.width/e.lanes))
  const s=u+lane(e,i).half
  let t
  for(const [l,at,time] of e.log)if(l===i&&at<=s+FIRED.step)t=time
  if(t!=null)return cooled(Math.max(0,w.t-t),thickness(e,u,v))
 }
 return 0
}
// Publish progress to the ground, the horizon and the track map in steps
// of a quarter of a metre, not at every tick of a month-long job.
export function show(w,e,force){
 if(!force&&Math.abs(e.s-e.shown)<FIRED.step)return
 const t=w.terrain,{v,half}=lane(e,Math.min(e.lane,e.lanes-1)),from=Math.min(e.shown,e.s)
 const p=place(e,-half+(from+e.s)/2,v)
 e.shown=e.s
 t.workRev=(t.workRev||0)+1
 changed(t,p.x,p.y,Math.hypot(FIRED.swath,(e.s-from)/2+1))
 if(e.stage!=='sinter')return
 e.log.push([e.lane,e.s,w.t])
 const cold=coolTime(FIRED.cold,FIRED.thick)
 while(e.log.length&&w.t-e.log[0][2]>cold)e.log.shift()
}
