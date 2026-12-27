import assert from 'node:assert/strict'
import {PerspectiveCamera,Raycaster,Vector2,Vector3,ShaderLib,Mesh,MeshBasicMaterial} from 'three'
import {plan} from '../src/future-plan.mjs'
import {glazing} from '../src/future-glazing.mjs'
import {glass} from '../src/future-glass.mjs'
import {vestibuleShell} from '../src/future-dome-spec.mjs'
import {box} from '../src/mesh.mjs'
import {pack} from '../src/assemblies.mjs'

const near=(a,b,tol=1e-5)=>assert.ok(Math.abs(a-b)<tol,[a,b])
const grid=glazing(),pane=glass(grid,plan,()=>0),origin=new Vector3().copy(plan.domes[0])
const sh={...ShaderLib.standard,uniforms:{}}
pane.material.onBeforeCompile(sh)
const shader=sh.fragmentShader,test=shader.slice(shader.indexOf('if(bank>0.'),shader.indexOf('outside+=bank'))
for(const {centre,size,cut} of vestibuleShell){
 const call='behindEntry(inHouse-vec3('+centre+'),ray*t,vec3('+size.map(v=>v/2)+'),'+cut+')'
 assert.ok(test.includes(call))
}
assert.ok(test.trimEnd().endsWith('continue;'))
assert.ok(shader.includes('max(0.,enter)<min(1.,leave)'))

// Reconstruct the sightline through the bright patch and apply the
// pane's installed wedge to its normal, just as in the outer coating.
const camera=new PerspectiveCamera(60,16/9,.055,13000)
camera.position.set(639.6434716116207,-2209.1022829546905,-199.22595994966275)
camera.rotation.set(Math.PI/2+.056843,0,.135,'ZXY')
camera.updateMatrixWorld()
const query=new Raycaster()
query.setFromCamera(new Vector2(380.5/960-1,1-543.5/540),camera)
const {faceIndex,face,point}=query.intersectObject(pane,false)[0]
assert.equal(faceIndex,342)
const p=point.clone().sub(origin)
const w=new Vector3().fromBufferAttribute(pane.geometry.attributes.wedge,3*faceIndex)
const n=face.normal.clone(),u=n.clone().cross(new Vector3(0,1,.014)).normalize(),v=n.clone().cross(u)
n.addScaledVector(u,w.x).addScaledVector(v,w.y).normalize()
const ray=query.ray.direction.clone().reflect(n)
const lamp=plan.lamps.find(q=>q.x===590&&q.y===-2162)
const lampN=new Vector3(.28054,-.64545,-.71035)
const centre=new Vector3(lamp.x,lamp.y,lamp.z+lamp.height-.563).sub(origin).addScaledVector(lampN,.264)
const relative=centre.clone().sub(p)
const t=relative.dot(lampN)/ray.dot(lampN)
const offset=relative.addScaledVector(ray,-t)
near(t,13.59221)
assert.ok(Math.abs(offset.dot(new Vector3(.91712,.39861,0))+1.25)<.9185)
assert.ok(Math.abs(offset.dot(new Vector3(.28315,-.65146,.70385)))<.4125)

// Compare a five-axis clip to independent intersections against the
// real triangles, including the clipped corner and a finite endpoint.
const mesh=new Mesh(pack(()=>{
 for(const {centre,size,cut} of vestibuleShell)box(...centre,...size,'858681',cut)
}),new MeshBasicMaterial())
function check(start,d,expected){
 const hits=new Raycaster(start,d.clone().normalize(),0,d.length()).intersectObject(mesh)
 assert.equal(hits.length,expected)
 const blocked=vestibuleShell.some(({centre,size,cut})=>{
  const [x,y,z]=start.clone().sub(new Vector3(...centre)).toArray()
  const [a,b,c]=size.map(v=>v/2),limit=a+b-cut
  let lo=0,hi=1
  for(const [p,v,r] of [[x,d.x,a],[y,d.y,b],[z,d.z,c],[x+y,d.x+d.y,limit],[x-y,d.x-d.y,limit]]){
   if(!v){if(Math.abs(p)>r)return false;continue}
   const first=(-r-p)/v,last=(r-p)/v
   lo=Math.max(lo,Math.min(first,last))
   hi=Math.min(hi,Math.max(first,last))
  }
  return lo<hi
 })
 assert.equal(blocked,expected>0)
 return hits
}
const hits=check(p,ray.clone().multiplyScalar(t),2)
near(hits[0].distance,.364742)
near(hits[1].distance,1.649228)
check(p,ray.clone().multiplyScalar(.25),0)
check(new Vector3(2.07,-12.015,.55),new Vector3(0,0,1),0)
check(new Vector3(3,-14.06,1),new Vector3(-5,0,0),1)
const clear=new Vector3(...grid.points.find(([x,y,z])=>x>3&&y< -10&&z>3))
const direction=centre.clone().sub(clear)
assert.ok(direction.dot(lampN)<0)
check(clear,direction,0)
console.log('PASS 72x reflected lamp, solid entrance, finite segment and clear pane')
