import {TENDER as T} from './mapping-spec.mjs'
import {wormPack} from './worm.mjs'
import {mappingPose,local} from './mapping-pose.mjs'

const {sin,cos,atan2,hypot,sqrt,PI}=Math
const clamp=x=>Math.max(0,Math.min(1,x))
function ease(u){
 const f=clamp(u)
 return f*f*(3-2*f)
}
const ramp=(t,a,b)=>ease((t-a)/(b-a))
const mix=(a,b,u)=>a+(b-a)*u
const turn=(a,b,u)=>a+atan2(sin(b-a),cos(b-a))*u
const delta=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]]
const shift=(a,b,k)=>[a[0]+k*b[0],a[1]+k*b[1],a[2]+k*b[2]]
const lerp=(a,b,f)=>[mix(a[0],b[0],f),mix(a[1],b[1],f),mix(a[2],b[2],f)]
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]]
const unit=v=>{
 const d=sqrt(dot(v,v))||1
 return [v[0]/d,v[1]/d,v[2]/d]
}
const up=[0,0,1],shoulder=[.56,0,.67],rest=[.74,0,.67]
const eye=[.62,-.36,1.2],tools=[.6,.36,.694]
const vector=(q,v)=>[dot(v,q.X),dot(v,q.Y),dot(v,q.Z)]
const inside=(q,p)=>vector(q,delta(p,q.p))
const outside=(q,v)=>[q.X[0]*v[0]+q.Y[0]*v[1]+q.Z[0]*v[2],
 q.X[1]*v[0]+q.Y[1]*v[1]+q.Z[1]*v[2],q.X[2]*v[0]+q.Y[2]*v[1]+q.Z[2]*v[2]]
const bearing=(q,v)=>atan2(dot(v,q.Y),dot(v,q.X))
const yaw=(q,a)=>outside(q,[cos(a),sin(a),0])
const flat=()=>0

// Advance around the perimeter, so the next car need only move to a neighbouring bay.
export const bays=[[.18,.225,.5],[.18,-.225,.5],[-.55,-.225,.5],[-.55,.225,.5]]
const berth=(c,i)=>c.lead?[-.55,0,.5]:bays[i]
const distance=(p,q)=>hypot(p.x-q.x,p.y-q.y)

// A live span can already be doing the next job before phase and leg are committed.
function job(w,t,h,all){
 const span=w.span,o=span?.mapping?.find(p=>p.id===t.id)
 const leg=o?.leg||t.leg
 const dt=o?.leg?(span.at-span.start)/30:t.elapsed||0
 if(leg?.from)return {leg,dt}
 if(t.fault||!leg?.kind||(o?.set?.phase??t.phase)!=='work')return {}
 const {kind,id}=leg,m=w.mapping
 const unit=kind==='line'?m.feeds?.find(f=>f.id===id)?.fault:
  kind==='fix'?t.rack.find(c=>c.id===id):kind==='pick'?m.left?.find(c=>c.id===id):
  m.worms?.find(c=>c.id===id)||m.pillars?.find(c=>c.id===id)||m.tenders.find(c=>c.id===id)
 if(!unit)return {}
 const total=kind==='jump'?(unit.cars?wormPack(unit):T.pack)*900/T.jump:
  kind==='attach'?T.attach:kind==='pick'?T.pick:T.repair
 const time=Math.max(0,Math.min(total,total-leg.seconds+dt))
 let target=unit,slot=-1,cargo,tail
 if(kind==='attach'){
  slot=t.rack.findIndex(c=>!c.fault&&!c.lead)
  if(slot<0)return {}
  cargo=t.rack[slot]
  // Reuse the train's own terrain solver, roll, socket tangent and bellows at handover.
  const train={...unit,cars:unit.cars.concat(cargo)}
  target=mappingPose({...w,mapping:{worms:[train]}},h).cars.at(-1)
  tail=all.find(p=>p.id===unit.cars.at(-1).id&&p.owner==='worm:'+id)
 }else if(kind==='pick'){
  slot=t.rack.length
  cargo=unit
  target=all.find(p=>p.owner==='left:'+id)
  if(!target||slot>=4)return {}
 }else if(kind==='fix')slot=t.rack.indexOf(unit)
 else if(unit.cars)target=all.find(p=>p.owner==='worm:'+id&&p.head)||unit
 else if(unit.mast!=null)target=all.find(p=>p.owner==='pillar:'+id)||unit
 const face=kind==='fix'?t.a:atan2(target.y-t.y,target.x-t.x)
 const active=ease(time/15)*ease((total-time)/15)
 return {kind,time,total,slot,cargo,target,unit,tail,active,face}
}

function chassis(t,h,j){
 let {x,y,a}=t,roll=(t.metres||0)/.2,steer=0,spin=0
 if(j.leg){
  const {leg,dt}=j,b=leg.from,len=distance(b,leg)
  const heading=atan2(leg.y-b.y,leg.x-b.x)
  const done=distance(t,b)
  // Some callers supply the unadvanced position with the elapsed part of the leg.
  const d=done||Math.min(len,dt*T.speed)
  if(len>0){
   x=mix(b.x,leg.x,d/len)
   y=mix(b.y,leg.y,d/len)
   if(!done||!t.metres)roll+=d/.2
   const u=d/Math.min(.5,len/2)
   a=turn(b.a??a,heading,ease(u))
   steer=turn(0,heading-a,ease(u*4))
  }
 }else if(j.active){
  const d=turn(a,j.face,1)-a
  a+=d*j.active
  spin=d*j.active
  const sec=Math.min(j.time,j.total-j.time)
  steer=ease(sec/2)*ease((15-sec)/2)
 }
 const c=cos(a),s=sin(a),wheels=[]
 let z=0,grade=0,bank=0
 for(const u of [-.5,.5])for(const v of [-.54,.54]){
  const r=h(x+c*u-s*v,y+s*u+c*v)
  z+=r*.25
  grade+=u*r
  bank+=v*r/(1.08**2)
  wheels.push({u,v})
 }
 const X=unit([c,s,grade]),Z=unit([s*bank-c*grade,-c*bank-s*grade,1])
 const q={id:t.id,owner:'tender:'+t.id,x,y,z,a,p:[x,y,z],X,Y:cross(Z,X),Z,wheels,roll}
 let high=0
 for(const w of wheels){
  const {u,v}=w,side=Math.sign(v)
  const point=local(q,u,v,0)
  let dz=0
  for(let i=0;i<2;i++){
   const b=shift(point,Z,dz)
   dz+=(h(b[0],b[1])-b[2])*Z[2]
  }
  w.side=side
  w.p=shift(point,Z,dz+.2)
  w.steer=j.active?atan2(-u/v,1)*steer:steer
  w.roll=roll-side*spin*hypot(u,v)/.2
  w.tilt=u>0&&v<0&&t.fault==='wheel'?.23:0
  high=Math.max(high,dz)
 }
 // Leave the wheel's swept circle below the truss on twisted ground.
 q.p=shift(q.p,Z,Math.max(0,high-.01))
 return q
}

// Use a resting chassis as a rigid jig. Spikes, suspension pivots and hubs
// then follow changes to the worm model without another copy of its geometry.
let jig
function onBoard(q,c,p,a=0,ground,land=0,plug=0){
 jig??=mappingPose({mapping:{worms:[{x:.8,y:0,a:0,cars:[{},{}]}]}},flat).cars
 const head=!!c.lead,model=jig[head?0:1]
 const Z=land?unit(lerp(q.Z,ground.Z,land)):q.Z
 const Y=unit(cross(Z,yaw(q,a))),X=cross(Y,Z)
 const car={id:c.id,owner:q.owner,head,p:local(q,...p),X,Y,Z,open:0,lit:false,
  a:atan2(X[1],X[0]),roll:land?ground.roll*land:0,fault:c.fault}
 const pos=(v,end)=>{
  const start=local(car,v[0]-model.p[0],v[1],v[2])
  return land&&end?lerp(start,shift(end,delta(car.p,ground.p),1),land):start
 }
 car.x=car.p[0]
 car.y=car.p[1]
 car.z=car.p[2]
 car.tip=local(car,.125,0,.175)
 car.socket=local(car,-.185,0,.175)
 car.wheels=model.wheels.map((w,i)=>{
  const end=ground?.wheels[i]
  return {...w,p:pos(w.p,end?.p),pin:pos(w.pin,end?.pin),swing:land&&end?mix(w.swing,end.swing,land):w.swing}
 })
 car.spikes=model.spikes.map((v,i)=>pos(v,ground?.spikes[i]))
 if(head)return car
 car.cone=plug?unit(lerp(X,ground.cone,plug)):X
 car.hose=[]
 for(let i=0;i<=22;i++){
  const u=i/22
  const r=local(car,.125+.32*u,0,.175-.017*16*u*u*(1-u)*(1-u))
  car.hose.push(plug?lerp(r,ground.hose[i],plug):r)
 }
 return car
}

// The hand is 8 cm beyond the wrist. Both 60 cm lengths include a
// bearing at the elbow, so the elbow lies in the perpendicular bisector.
function solve(q,goal){
 const v=delta(goal,shoulder),d=hypot(...v),axis=d>1e-7?unit(v):[1,0,0]
 const r=Math.min(T.arm,d),tip=shift(shoulder,axis,r)
 const side=unit(cross(up,axis))
 const normal=dot(side,side)>.5?cross(axis,side):[0,1,0]
 const elbow=shift(lerp(shoulder,tip,.5),normal,sqrt(Math.max(0,.36-r*r/4)))
 const wrist=lerp(elbow,tip,.52/.60)
 q.arm=[shoulder,elbow,wrist,tip].map(p=>local(q,...p))
 q.reach=d
}

// Rise above the other sockets before slewing. Only the active bay
// moves to the world, where the train's ground frame takes over.
function transfer(q,j,h){
 const {slot,cargo,target,time:t,kind,tail}=j
 const pick=kind==='pick'
 const a=berth(cargo,slot),b=inside(q,target.p)
 const fly=pick?1-ramp(t,120,180):ramp(t,60,90)
 const land=pick?1-ramp(t,60,120):ramp(t,90,120)
 const plug=pick?1-ramp(t,25,60):ramp(t,120,150)
 const lift=pick?1-ramp(t,180,240):ramp(t,30,60)
 const p=lerp(a,b,fly)
 // Keep clear of the upright shoulder and the camera at the two
 // front corners. The arc is flattened at the rear of the bed.
 const height=Math.max(.96,b[2]+.36)
 p[1]+=.32*16*fly**2*(1-fly)**2
 p[2]=mix(mix(a[2],height,lift),b[2],land)
 const car=onBoard(q,cargo,p,bearing(q,target.X)*fly,target,land,plug)
 if(tail)tail.open=ramp(t,85,115)
 if(pick)target.picked=true
 car.number=target.number??slot+1
 q.load.push(car)
 q.locks[slot]=pick?ramp(t,240,260):1-ramp(t,16,30)
 const hook=inside(q,local(car,0,0,.30))
 const engaged=pick?ramp(t,15,30)*(1-ramp(t,255,285)):ramp(t,15,30)*(1-ramp(t,150,165))
 const goal=lerp(rest,hook,engaged)
 goal[2]+=.28*4*engaged*(1-engaged)
 return goal
}
function service(q,j,h){
 const {kind,target,slot,active,time:t}=j
 if(!kind)return rest
 if(j.cargo)return transfer(q,j,h)
 let point
 if(kind==='fix'){
  const bay=berth(target,slot)
  point=[bay[0]+(target.lead?.021:-.038),bay[1],bay[2]+.265]
  q.load[slot].hatch=active*1.76
 }else{
  // Service the waist cabinet on its near side, never the mast head.
  const z=h(target.x,target.y),tower=target.eye!=null
  const start=[target.x,target.y,z+(tower?.38:target.rack?.48:kind==='line'?.085:.3)]
  const d=distance(q,target)||1,offset=tower?.17:target.rack?.51:.08
  point=inside(q,shift(start,[(q.x-target.x)/d,(q.y-target.y)/d,0],offset))
 }
 const u=kind==='jump'?1:.5-.5*cos(8*PI*t/T.repair)
 const goal=lerp(tools,point,u)
 goal[2]+=.24*4*u*(1-u)
 q.jump=kind==='jump'&&active>0
 return lerp(rest,goal,active)
}
export function tenderPose(w,h,all){
 return (w.mapping.tenders||[]).map(t=>{
  const j=job(w,t,h,all),q=chassis(t,h,j)
  q.load=[]
  q.locks=[0,0,0,0]
  q.empty=!t.parts
  q.lit=!t.fault&&t.kwh>0
  q.kind=j.kind
  for(const [i,c] of t.rack.entries()){
   if(j.kind==='attach'&&i===j.slot)continue
   const u=j.kind==='attach'&&i>j.slot?ramp(j.time,140,175):0
   const p=lerp(berth(c,i),berth(c,u?i-1:i),u)
   const car=onBoard(q,c,p)
   car.number=i+1
   car.bay=i
   q.load.push(car)
   q.locks[i]+=1-u
   if(u)q.locks[i-1]+=u
  }
  const goal=service(q,j,h)
  solve(q,goal)
  const diff=delta(goal,eye)
  q.pan=(j.active||0)*atan2(diff[1],diff[0])
  q.tilt=t.fault==='eye'?PI/3:(j.active||0)*atan2(-diff[2],hypot(diff[0],diff[1]))
  return q
 })
}
