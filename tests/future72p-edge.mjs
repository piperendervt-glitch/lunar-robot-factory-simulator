import assert from 'node:assert/strict'
import {Vector3,Euler,Quaternion,Mesh,Ray} from 'three'
import {pack} from '../src/assemblies.mjs'
import {SUN_RADIUS} from '../src/physics.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {cabPitch} from '../src/future-cab-light.mjs'
import {chordLight,hoodLight,cabEdgeShader} from '../src/future-cab-edge.mjs'

const V=(...a)=>new Vector3(...a)
const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,`${a} vs ${b}`)
const span=Math.tan(SUN_RADIUS)
// Centre cut, tangent cut and a half-radius cut. The last leaves a
// half-disc plus one 60 degree sector and an equilateral triangle.
near(chordLight(0),.5)
near(chordLight(Math.sin(SUN_RADIUS)),1)
near(chordLight(-Math.sin(SUN_RADIUS)),0)
near(chordLight(span/Math.hypot(2,span)),2/3+Math.sqrt(3)/(4*Math.PI))
assert.ok(!cabEdgeShader(cabPitch).includes('undefined'))

// Both corners of the chamfer can define the limiting ray, from either
// side of the car. A second blocker and off-face points keep the map.
const ordinary=.137
const light=(q,l,gap)=>hoodLight(q,l,gap,cabPitch,ordinary)
for(const side of [-1,1]){
 for(const [y,edgeX,edgeY] of [[.016,1.0175,.0895],[.034,1.0435,.0635]]){
  const q=V(1.087,side*y,1.277)
  const d=V(edgeX-q.x,side*edgeY-q.y,0),gap=d.length()
  d.normalize()
  near(light(q,d,gap),.5)
  near(light(q,d,.01),ordinary)
  near(light(q,d,.46),ordinary)
  // Fully hidden, fully clear, a crossing edge and a coincident edge.
  // The second shadow must not be multiplied over the whole disc.
  const overlap=far=>hoodLight(q,d,.46,cabPitch,ordinary,far)
  near(overlap(()=>0),0)
  near(overlap(()=>1),.5)
  near(overlap((a,b)=>Number(b>0)),.25)
  near(overlap((a,b,limit)=>{
   assert.ok(limit<.46&&limit>gap)
   assert.ok(a*a+b*b<1)
   return Number(a>0)
  }),.5)
  near(light(q,d.clone().negate(),gap),ordinary)
  near(light(q,V(0,side,0),gap),ordinary)
  near(light(q.clone().add(V(.002,0,0)),d,gap),ordinary)
 }
}
const bevel=V(1.0895,.013,1.235),aim=V(1.0175,.0895,1.257).sub(bevel)
near(light(bevel,aim.clone().normalize(),aim.length()),.5)
// This ray reaches the lower hood bevel instead of a vertical edge.
near(light(bevel,V(aim.x,aim.y,0).normalize(),aim.length()),ordinary)

// Intersect the actual exported housing triangles. The point is fixed
// on the graphite brow, all inputs are in vehicle metres, not pixels.
const {root}=car(carSpec,{mesh:fn=>new Mesh(pack(fn))},false,true,false)
const body=root.children.find(o=>o.isMesh).geometry
const {position,finish}=body.attributes,triangles=[]
for(let i=0;i<position.count;i+=3){
 if((finish.getX(i)&31)!==6)continue
 const tri=[0,1,2].map(k=>V().fromBufferAttribute(position,i+k))
 if(tri.every(p=>p.x>1.017&&p.x<1.167&&p.y>.063&&p.y<.727&&p.z>1.238&&p.z<1.356))triangles.push(tri)
}
assert.ok(triangles.length>0)
// Attitude of a car half way round a left-hand bend over half a second,
// from the survey of the first course.
const bend=t=>({roll:-.106809+t*(.006168-.001316*t),pitch:.156442-.000134*t,yaw:-2.465722-t*(.020736-.002816*t)})
const q=V(1.087,.016040809,1.260895182),ray=new Ray(q),hit=V()
const sky=lunarSky(plan.utc),sun=V(sky.x,sky.y,sky.z)
const inv=p=>new Quaternion().setFromEuler(new Euler(p.roll,-p.pitch,p.yaw,'ZYX')).invert()
const L=sun.clone().applyQuaternion(inv(bend(0)))
const X=V(-L.y,L.x,0).normalize(),Y=V().crossVectors(L,X)
const samples=256
let last,maximum=0,error=0
for(let step=0;step<=48;step++){
 const d=sun.clone().applyQuaternion(inv(bend(step/96)))
 const value=light(q,d,.09)
 let open=0
 for(let i=0;i<samples;i++){
  const a=(i>>1)*Math.PI*(3-Math.sqrt(5))
  const r=span*Math.sqrt(((i>>1)+.5)/(samples/2))*(i%2?-1:1)
  ray.direction.copy(d).addScaledVector(X,r*Math.cos(a)).addScaledVector(Y,r*Math.sin(a)).normalize()
  if(!triangles.some(t=>ray.intersectTriangle(...t,false,hit)))open++
 }
 error=Math.max(error,Math.abs(value-open/samples))
 if(step)maximum=Math.max(maximum,Math.abs(value-last))
 last=value
}
assert.ok(last>.65&&last<.7)
assert.ok(error<.015&&maximum<.03)
console.log('PASS 72p hood silhouette, solar chord and occluder limits',{maximum,error})
