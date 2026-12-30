// Lunar side of the instrument. Only the packet returned by capture crosses
// the radio. Calibration, ray tracing and noise are independent of rendering.
import {roverSpec} from './rover.mjs'
import {ground,rocksAt} from './terrain.mjs'
import {draw} from './incidents.mjs'
import {cameraPose,defaultCamera} from './predict.mjs'
import {pose,carrying,carriedCentre,traveller} from './sim.mjs'
import {footprint} from './supply.mjs'
import {bodies as rigid} from './yards.mjs'

export const columns=33,rows=17
const range=12
export const quantize=(value,unit,noise=0)=>Math.round(value/unit+noise)*unit||0
const round=v=>quantize(v,.001)

function bodies(w,kind){
 const deck=pose(w)
 const result=[]
 const box=(type,p,h,width,depth=width,velocity)=>{
  result.push({type,...p,h,width,depth,...velocity})
 }
 box('base',deck.point(-4,0,.18),1.55,7.3,2.96)
 const j=w.jobs[0]
 if(j?.p>=1&&carrying(j)){
  const [x,y,z]=carriedCentre(w,j,traveller(w,j)),h=j.k?.74:j.h||.75
  box('payload',deck.point(x,y,z-h/2),h,1)
 }
 for(const {cells,body:at} of rigid(w,deck))for(const c of cells)box('cell',at.point(c.x,c.y,c.z-c.h),c.h+(c.k?.75:0),1)
 for(const l of w.landers)box('lander',{x:l.x,y:l.y,z:ground(l.x,l.y,w)},1.5,2*footprint(l.tier))
 for(const [i,r] of w.rovers.entries())if(i||kind!=='rover')
  box('rover',{x:r.x,y:r.y,z:ground(r.x,r.y,w)},1.125,1.15)
 if(w.fission?.ready){
  const {x,y}=w.fission
  box('reactor',{x,y,z:ground(x,y,w)},1.6,1.3)
 }
 for(const {x,y,z,h,landed,vx,vy,vz} of w.debris)
  box(landed?'debris':'fall',{x,y,z:z-h},h||.75,1,1,{vx,vy,vz})
 return result
}
function ray(camera,i,j){
 const {width,height,fov}=defaultCamera
 const scale=2*Math.tan(fov*Math.PI/360)/height
 const u=(Math.floor((i+.5)*width/columns)+.5-width/2)*scale
 const v=(height/2-Math.floor((j+.5)*height/rows)-.5)*scale
 const n=Math.hypot(1,u,v)
 return camera.forward.map((value,k)=>(value+camera.right[k]*u+camera.up[k]*v)/n)
}
function boxDepth(o,[x,y,z],[dx,dy,dz]){
 let a=0,b=range
 for(const [near,far,d] of [[o.x-x-o.width/2,o.x-x+o.width/2,dx],
   [o.y-y-o.depth/2,o.y-y+o.depth/2,dy],[o.z-z,o.z-z+o.h,dz]]){
  if(Math.abs(d)<1e-9){if(near>0||far<0)return Infinity;continue}
  a=Math.max(a,(d>0?near:far)/d);b=Math.min(b,(d>0?far:near)/d)
  if(a>b)return Infinity
 }
 return a>0?a:Infinity
}
function rocks(w,{eye,forward,right,up},targets){
 const {width,height,fov}=defaultCamera
 const sy=Math.tan(fov*Math.PI/360),sx=sy*width/height
 const mx=Math.hypot(1,sx),my=Math.hypot(1,sy)
 for(const {x,y,d,h,a} of rocksAt(w,eye[0],eye[1],range+1.5)){
  const z=ground(x,y,w),u=x-eye[0],v=y-eye[1],t=z-eye[2]
  // Keep a full bounding radius at each edge, including behind the eye.
  const dot=p=>u*p[0]+v*p[1]+t*p[2],f=dot(forward)
  if(f< -h||Math.abs(dot(right))>sx*f+mx*h||Math.abs(dot(up))>sy*f+my*h)continue
  // Transform the buried ellipsoid to a sphere once for all rays. Boxes
  // would hide the ground through all four empty corners.
  const r=d/2,k=r/h
  targets.push({type:'rock',x,y,z,r,h,a,u,v,t:t*k*k,k,q:u*u+v*v+(t*k)**2-r*r})
 }
}
function rockDepth(o,d){
 const b=o.u*d[0]+o.v*d[1]+o.t*d[2],a=1+(o.k*o.k-1)*d[2]*d[2]
 const disc=b*b-a*o.q
 if(b<=0||disc<0)return Infinity
 const depth=(b-Math.sqrt(disc))/a
 return depth>0?depth:Infinity
}
// First visible surface, including intervening terrain. Refine the bracket
// locally rather than sampling the hidden ground at a projected footprint.
export function terrainDepth(w,[x,y,z],[dx,dy,dz],limit=range){
 const above=t=>z+dz*t-ground(x+dx*t,y+dy*t,w)
 let a=0
 while(a<limit){
  let b=Math.min(limit,a+.12+.035*a)
  if(above(b)<=0){
   for(let i=0;i<7;i++){
    const m=(a+b)/2
    if(above(m)>0)a=m
    else b=m
   }
   return b
  }
  a=b
 }
 return Infinity
}
export function capture(w,body,fps){
 const tick=Math.round(body.t*30)
 const sample=(k,v,unit)=>quantize(v,unit,2*draw(w.seed,'sensor/'+k,tick)-1)
 // Whitelist even the nested fields. Do not export controller references,
 // soil parameters, hidden contacts, PRNG state or path-planner waypoints.
 const {t,kind,phase,grip,stopped,reflexes}=body
 const obs={t,kind,phase,grip,stopped,reflexes:{force:!!reflexes.force,tilt:!!reflexes.tilt,loss:!!reflexes.loss},fps,camera:{...defaultCamera},
  points:[],indices:[],objects:[]}
 if(kind==='rover'&&body.spec)obs.spec=roverSpec(body.spec)
 if(kind==='builder')Object.assign(obs.camera,{forward:-.48,left:.24,up:.86,pitch:-23*Math.PI/180})
 for(const [names,unit] of [['x y z arm',.002],['v w',.001],['a pitch roll wrist',.001],
   ['current',.1],['load',.01],['force',1],['sink',.001],['slip',.005]]){
  for(const key of names.split(' '))obs[key]=sample(key,body[key]||0,unit)
 }
 obs.force=Math.max(0,obs.force)
 obs.load=Math.max(0,obs.load)
 for(const key of ['drive','turn','tool','remaining','armTarget','wristTarget','contactTime'])
  if(Number.isFinite(body[key]))obs[key]=body[key]
 if(!fps)return obs
 const camera=cameraPose({...body,camera:obs.camera}),measured=cameraPose(obs)
 const targets=bodies(w,kind).filter(o=>Math.hypot(o.x-body.x,o.y-body.y)<range+o.width)
 if(w.terrain?.rough)rocks(w,camera,targets)
 const seen=new Set()
 for(let j=0;j<rows;j++)for(let i=0;i<columns;i++){
  const d=ray(camera,i,j),index=j*columns+i
  let closest=range,hit
  for(const o of targets){
   const depth=o.type==='rock'?rockDepth(o,d):boxDepth(o,camera.eye,d)
   if(depth<closest){closest=depth;hit=o}
  }
  const depth=terrainDepth(w,camera.eye,d,closest)
  if(!Number.isFinite(depth)){
   if(hit)seen.add(hit)
   continue
  }
  const distance=sample('range'+index,depth,.005),direction=ray(measured,i,j)
  obs.points.push(measured.eye.map((x,k)=>round(x+distance*direction[k])))
  obs.indices.push(index)
 }
 for(const o of seen){
  const b={type:o.type}
  if(o.type!=='base')b.r=quantize(o.r??o.width/2,.005)
  for(const key of ['x','y','z','width','depth','h','vx','vy','vz','a'])
   if(Number.isFinite(o[key]))b[key]=sample('object'+obs.objects.length+key,o[key],.005)
  obs.objects.push(b)
 }
 return obs
}
