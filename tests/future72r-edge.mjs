import assert from 'node:assert/strict'
import {Vector3,Mesh,Ray,Euler,Quaternion,Matrix3} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {cabSpread} from '../src/future-cab-light.mjs'
import {chordLight,projectSpoke} from '../src/future-cab-edge.mjs'

// Compare the four edges against independent ray intersections with
// the actual exported triangles. Use a uniformly sampled solar disc
// and arbitrary receiver points in the frame of the car.
const V=(...a)=>new Vector3(...a)
const kit={mesh:fn=>new Mesh(withDetail(()=>pack(fn)))}
const {root}=car(carSpec,kit,false,true,false)
const p=root.children.find(o=>o.isMesh).geometry.attributes.position
const seat=[],joint=[],rib=[],hex=[]
for(let i=0;i<p.count;i+=3){
 const t=[0,1,2].map(j=>V().fromBufferAttribute(p,i+j))
 if(t.every(q=>Math.hypot(q.x+.328,q.z-1.864)<.02801&&Math.abs(q.y-.548)<.22001))seat.push(t)
 if(t.every(q=>Math.hypot(q.y-.355,q.z-1.384)<.02401&&q.x>.77799&&q.x<.81701))joint.push(t)
 if(t.every(q=>Math.abs(q.x-1.747)<.01051&&Math.abs(q.y-.375)<.35051&&Math.abs(q.z-1.256)<.00601))rib.push(t)
 if(t.every(q=>Math.abs(q.x-1.746)<.01101&&Math.abs(q.y-.685)<.01101&&Math.abs(q.z-1.264)<.00401))hex.push(t)
}
for(const t of [seat,joint,rib,hex])assert.ok(t.length>=8)
const ray=new Ray(),hit=V(),N=2048
let error=0
function sample(part,point,light,distance,lit=chordLight(distance)){
 const x=V(-light.y,light.x,0).normalize(),y=V().crossVectors(light,x)
 ray.origin.copy(point)
 let clear=0
 for(let i=0;i<N;i++){
  const a=i*Math.PI*(3-Math.sqrt(5)),r=cabSpread*Math.sqrt((i+.5)/N)
  ray.direction.copy(light).addScaledVector(x,r*Math.cos(a)).addScaledVector(y,r*Math.sin(a))
  if(!part.some(t=>ray.intersectTriangle(...t,false,hit)))clear++
 }
 error=Math.max(error,Math.abs(lit-clear/N))
 return lit
}
// Two slopes at the seat's top ridge and one on the central battery
// cover. At the centre of a straight edge the disc is half lit.
for(const k of [-1,-.5,0,.5,1]){
 for(const light of [V(-.955,.279,.1).normalize(),V(-.905,.399,.147).normalize()]){
  const dx=.258,z=dx*light.z/-light.x+k*cabSpread*dx
  const lit=sample(seat,V(-.07,.535,1.892-z),light,(dx*light.z+z*light.x)/Math.hypot(dx,z))
  if(!k)assert.ok(Math.abs(lit-.5)<1e-6)
 }
 const q=V(1.683,.204,1.253)
 const dx=1.7365-q.x,dz=1.262-q.z
 const light=V(.135,.99,.135*dz/dx+k*cabSpread).normalize()
 const lit=sample(rib,q,light,(dx*light.z-dz*light.x)/Math.hypot(dx,dz))
 if(!k)assert.ok(Math.abs(lit-.5)<1e-6)
}
// The former 160F worst point, sampled at 96 Hz. The end bevel of the
// steering clevis spans the disc at this point on the bend.
const q=V(1.017500043,.091352793,1.287283134),sun=V().copy(lunarSky(plan.utc))
// Attitudes from the survey of the first course: half way round a bend,
// and coming out of the last one, both functions of seconds.
const bend=t=>({roll:-.106809+t*(.006168-.001316*t),pitch:.156442-.000134*t,yaw:-2.465722-t*(.020736-.002816*t)})
const straighten=t=>({roll:.000501-.001695*t,pitch:.001421-.0083*t,yaw:-1.605999+.1195*t-.0918*t*t})
// Both silhouettes cross the Sun over the central lid on the way out.
// Integrate the open vertical strip between the head and rib end
// across the upper chord. Compare to the two sets of triangles.
function combined(p,{x:u,y:v,z:w}){
 const offset=x=>Math.max(-1,Math.min(1,x/(cabSpread*Math.sqrt(1-x*x))))
 const clear=(x,y)=>offset(((x-p.x)*v-(y-p.y)*u)/Math.hypot(x-p.x,y-p.y))
 const h=clear(1.735,.685),l=Math.min(h,clear(1.7365,.7205))
 const dx=1.7365-p.x,dz=1.262-p.z,len=Math.hypot(dx,dz)
 const d=(dx*w-dz*u)/len,b=offset(d)
 const rho=-dz*v/(len*Math.hypot(u,v)*Math.sqrt(1-d*d)),s=Math.sqrt(1-rho*rho)
 const bound=x=>Math.max(l,Math.min(h,-b*rho+x*s*Math.sqrt(1-b*b)))
 const a=bound(-1),c=bound(1)
 const F=x=>.5+(Math.asin(x)+x*Math.sqrt(1-x*x))/Math.PI
 return F(l)+(b>=rho?F(a)-F(l):0)+(b>=-rho?F(h)-F(c):0)
   +.5*(F(c)-F(a))+(c-a)*(b+.5*rho*(a+c))/(Math.PI*s)
}
for(const [x,y,steps] of [[1.68867,.2901,[1,2,3,4]],[1.682469,.288303,[15,16,17,18,19]]]){
 const p=V(x,y,1.253)
 for(const i of steps){
  const body=straighten(i/96)
  const rot=new Quaternion().setFromEuler(new Euler(body.roll,-body.pitch,body.yaw,'ZYX')).invert()
  const l=sun.clone().applyQuaternion(rot)
  assert.ok(l.y>.9&&l.z>.02)
  const open=combined(p,l)
  assert.ok(open>0&&open<1)
  sample([...rib,...hex],p,l,null,open)
 }
}
const a=Math.PI/12,x=-Math.sin(a),y=-Math.cos(a)
const dx=q.x-.778,w=(q.y-.355)*x+(q.z-1.384)*y+.024*y
let last,maximum=0
for(let step=0;step<=48;step++){
 const pose=bend(step/96)
 const rot=new Quaternion().setFromEuler(new Euler(pose.roll,-pose.pitch,pose.yaw,'ZYX')).invert()
 const l=sun.clone().applyQuaternion(rot)
 const d=(dx*(x*l.y+y*l.z)-w*l.x)/Math.hypot(dx,w)
 const open=sample(joint,q,l,d)
 if(step)maximum=Math.max(maximum,Math.abs(open-last))
 last=open
}
// The spoke is articulated. Independently derive rays through its
// two projected edges and intersect the transformed lever triangles.
const vehicle=car(carSpec,kit,true,true,false)
const stick=vehicle.root.getObjectByName('steering lever')
const v=stick.geometry.attributes.position,edge=new Matrix3()
for(const step of [0,12,24,36,48]){
 const pose=bend(step/96)
 vehicle.roll(pose.s,0,pose)
 vehicle.root.updateMatrixWorld()
 const rot=new Quaternion().setFromEuler(new Euler(pose.roll,-pose.pitch,pose.yaw,'ZYX')).invert()
 const l=sun.clone().applyQuaternion(rot)
 const right=V(-l.y,l.x,0).normalize(),up=V().crossVectors(l,right)
 const inv=new Matrix3().set(...right.toArray(),...up.toArray(),...l.toArray()).transpose()
 projectSpoke(edge,stick,inv)
 const P=V().fromArray(edge.elements),D=V().fromArray(edge.elements,3),R=V().fromArray(edge.elements,6)
 const axis=V(-D.y,D.x,0).normalize()
 const part=[]
 for(let i=0;i<v.count;i+=3){
  part.push([0,1,2].map(k=>V().fromBufferAttribute(v,i+k).applyMatrix4(stick.matrixWorld)))
 }
 for(const side of [-1,1])for(const f of [-.5,0,.5]){
  const depth=.47,across=f*cabSpread*depth,span=Math.hypot(D.x,D.y)
  const point=P.clone().addScaledVector(D,.34).addScaledVector(R,side)
    .addScaledVector(axis,side*across).add(V(0,0,-depth)).applyMatrix3(inv).add(V(.06,0,1.45))
  const d=across*span/Math.hypot(across*D.length(),depth*span)
  sample(part,point,l,d)
 }
}
assert.ok(maximum<.02&&error<.01,JSON.stringify({maximum,error}))
console.log('PASS 72r solar chords against seat, clevis, spoke and battery triangles',{maximum,error})
