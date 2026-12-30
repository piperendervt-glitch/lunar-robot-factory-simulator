import {TENDER as T,WORM as W} from './mapping-spec.mjs'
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
const origin=[0,0,0],up=[0,0,1],shoulder=[.56,0,.67],rest=[.74,0,.67]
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
 const unit=kind==='fix'?t.rack.find(c=>c.id===id):kind==='pick'?m.left?.find(c=>c.id===id):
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
