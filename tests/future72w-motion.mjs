import assert from 'node:assert/strict'
import * as T from 'three'
import {steady,offsets} from '../src/steady.mjs'
import {carSpec,tourCar} from '../src/future-car.mjs'
import {indexRiderMotion} from '../src/future-motion.mjs'
import {pack} from '../src/assemblies.mjs'

// At z=-5 in a 200 x 100 image with vertical FOV 90 degrees:
// .1 m across the film = 1 pixel, a quarter turn of the .2 m
// articulated lever moves its end 2 pixels along each axis,
// its half-weight cuff only 1. A detached wrist and attached boot
// must agree even when their parent translates in world space.
const camera=new T.PerspectiveCamera(90,2,.1,100)
const source={width:200,height:100,texture:new T.Texture(),depthTexture:new T.DepthTexture(200,100)}
const material=new T.MeshBasicMaterial()
function node(name,g=new T.BoxGeometry(.2,.2,.2)){
 const o=new T.Mesh(g,material)
 o.name=name
 return o
}
function actor(attached){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute([.2,0,0,.2,0,0,0,.1,0],3))
 g.setAttribute('skinIndex',new T.Uint8BufferAttribute([1,0,0,0,1,0,0,0,0,0,0,0],4))
 g.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,.5,.5,0,0,1,0,0,0],4))
 const mesh=new T.SkinnedMesh(g,material),bones=[new T.Bone(),new T.Bone()]
 mesh.name=attached?'boot':'glove'
 mesh.bindMode=attached?T.AttachedBindMode:T.DetachedBindMode
 mesh.position.set(0,0,-5)
 if(attached)mesh.add(...bones)
 mesh.updateMatrixWorld(true)
 mesh.bind(new T.Skeleton(bones),attached?mesh.matrixWorld:new T.Matrix4())
 mesh.boundingSphere=new T.Sphere(new T.Vector3(),1)
 return mesh
}
const boot=actor(true),glove=actor(false),bag=node('case'),wheel=node('wheel')
boot.add(bag)
const arm=new T.InstancedMesh(new T.BoxGeometry(.2,.2,.2),material,2)
const parts=[boot,glove,bag,wheel,arm]
camera.userData.moving=[boot,arm]
camera.userData.controls=[glove,wheel]
camera.userData.walkingExposure=true
camera.userData.carriage=new T.Matrix4()
const axis=new T.Matrix4(),at=()=>new T.Vector3(.2,0,0)
const project=(v,m)=>v.applyMatrix4(m).multiply(new T.Vector3(100,50,1))
const expect=(v,w)=>assert.ok(v.distanceTo(w)<1e-5,v.toArray()+' vs '+w.toArray())
const snapshots=new Map()
let current,pass,shader,frame
const renderer={
 setRenderTarget(target){current=target},
 render(object,eye){
  if(!object.isScene){
   const {uniforms:u,fragmentShader:s}=object.material
   if(s.includes('bool hidden')){
    shader=s
    assert.equal(u.walkingExposure.value,true)
    assert.equal(u.dynamicFrame.value,frame>0&&frame<3)
    if(u.dynamicFrame.value)assert.equal(u.residual.value,pass)
   }else assert.match(s,/gl_FragColor\.r=-gl_FragColor\.r/)
   return
  }
  pass=current.texture
  assert.equal(pass.type,T.HalfFloatType)
  assert.equal(pass.minFilter,T.NearestFilter)
  assert.equal(object.background.getHex(),0)
  assert.equal(object.children.length,6)
  assert.equal(eye.projectionMatrix.elements[8],2*offsets[frame][0]/source.width)
  object.updateMatrixWorld(true)
  let instance=0
  for(const proxy of object.children){
   proxy.onBeforeRender(renderer,object,eye)
   const {vertexShader:v,fragmentShader:s,uniforms:u}=proxy.material
   assert.equal(u.surface.value,source.depthTexture)
   assert.match(v,/prior\[int\(skinIndex\[i\]\)\]\*p\*skinWeight\[i\]/)
   assert.match(v,/movingPoint=then\*vec4\(old.xyz,1\.\)/)
   assert.match(s,/vec4\(delta,walking\?\.5:0\.\)/)
   const original=parts.find(o=>o.geometry===proxy.geometry)
   assert.equal(u.walking.value,original===boot||original===bag)
   const picture=snapshots.get(original)
   if(proxy.isSkinnedMesh){
    assert.equal(proxy.skeleton,original.skeleton)
    const g=original.geometry.attributes,palette=u.prior.value
    for(let i=0;i<3;i++){
     const point=new T.Vector3()
     for(let j=0;j<4;j++){
      const index=g.skinIndex.getComponent(i,j),w=g.skinWeight.getComponent(i,j)
      const v=new T.Vector3().fromBufferAttribute(g.position,i)
      point.addScaledVector(v.applyMatrix4(axis.fromArray(palette,index*16)),w)
     }
     expect(project(point,u.then.value),picture[i])
    }
   }else expect(project(at(),u.then.value),picture[original===arm?instance++:0])
  }
 }
}
const average=steady(renderer)
for(frame=0;frame<4;frame++){
 camera.userData.rideTime=(frame===3?0:frame)/96
 camera.position.x=frame/10
 camera.userData.carriage.makeTranslation(frame/10,0,0)
 camera.updateMatrixWorld()
 for(const o of [boot,glove]){
  o.position.x=frame/10
  const tip=o.skeleton.bones[1]
  tip.rotation.z=frame*Math.PI/2
  tip.updateMatrixWorld(true)
  o.updateMatrixWorld(true)
 }
 bag.position.y=.03*frame
 boot.updateMatrixWorld(true)
 wheel.rotation.y=frame/4
 wheel.position.set(frame/10,0,-5)
 wheel.updateMatrixWorld()
 for(let i=0;i<2;i++)arm.setMatrixAt(i,axis.makeRotationZ((i+1)*frame/5).setPosition(i,0,-5))
 arm.computeBoundingSphere()
 average.aim(camera,200,100)()
 average.resolve(source,camera,200,100)
 assert.equal(camera.projectionMatrix.elements[8],0)
 for(const o of parts){
  const points=[]
  for(let i=0;i<(o===arm?2:o.isSkinnedMesh?3:1);i++){
   const p=at()
   if(o.isSkinnedMesh)o.applyBoneTransform(i,p.fromBufferAttribute(o.geometry.attributes.position,i))
   if(o===arm){arm.getMatrixAt(i,axis);p.applyMatrix4(axis)}
   points.push(project(p.applyMatrix4(o.matrixWorld).applyMatrix4(camera.matrixWorldInverse),camera.projectionMatrix))
  }
  if(o.isSkinnedMesh&&frame===1){
   expect(points[0].clone().sub(snapshots.get(o)[0]),new T.Vector3(-2,2,0))
   expect(points[1].clone().sub(snapshots.get(o)[1]),new T.Vector3(-1,1,0))
  }
  snapshots.set(o,points)
 }
}
assert.match(shader,/if\(carried&&!articulated\)/)
assert.match(shader,/if\(!parallax&&articulated&&1\.-expected>/)
assert.match(shader,/textureLod\(residual,parallax\?nearest:at,0\.\)/)
assert.match(shader,/articulated!=any\(lessThan\(z,vec4\(0\.\)\)\)/)
// The ground and sole can be exactly coplanar. The two have equal
// absolute depth, so only the moving-surface tag separates them.
const sole=-.995,soil=.995
const changed=(present,z)=>present!==z.some(x=>x<0)
assert.ok(changed(false,[soil,sole,soil,soil]))
assert.ok(changed(true,[soil,soil,soil,soil]))
assert.ok(!changed(true,[soil,sole,soil,soil]))
assert.ok(!changed(false,[soil,soil,soil,soil]))
// Exposure midpoints are at -2/5, -1/5, 0, 1/5 and 2/5. A toe
// moving 2.5 pixels per step at 96 Hz spans 5 pixels in 1/48 s.
assert.match(shader,/span=stride\*shutterSteps/)
assert.match(shader,/if\(walkingExposure\)c=exposedStep\(c,delta\.xy\)/)
const stepSize=+shader.match(/span\*\(float\(i\)\/([.\d]+)\)/)[1]
assert.deepEqual([-2,-1,0,1,2].map(i=>2.5*2*i/stepSize),[-2,-1,0,1,2])
// Verify the active car sends the steering lever, all four wheels
// and both fitted gloves. Its rigid dashboard remains in cab space.
const car=tourCar(carSpec,{mesh:f=>new T.Mesh(pack(f))})
car.select({density:1},new T.Vector3())
assert.equal(car.moving.filter(o=>o.userData.rollingRadius===carSpec.radius).length,4)
assert.equal(car.moving.filter(o=>o.userData.cabSpoke).length,1)
const riders=car.moving.filter(o=>o.isGroup)
assert.equal(riders.length,2)
for(const rider of riders){
 const bones=rider.children[0].skeleton
 assert.ok(bones.getBoneByName('hand-1')&&bones.getBoneByName('hand1'))
 assert.ok(bones.bones.length<=32)
 const g=rider.children[0].geometry,cut=indexRiderMotion(g)
 assert.equal(indexRiderMotion(g),cut)
 assert.equal(g.index,null)
 assert.equal(cut.index.count,g.attributes.position.count)
 assert.equal(cut.drawRange,g.drawRange)
 const unique=new Set(cut.index.array)
 assert.ok(unique.size<cut.index.count/2)
 for(const name of ['position','skinWeight','skinIndex']){
  const {array,itemSize:n}=g.attributes[name]
  assert.equal(cut.attributes[name],g.attributes[name])
  for(const [i,j] of cut.index.array.entries())for(let a=0;a<n;a++)
   assert.equal(array[i*n+a],array[j*n+a])
 }
}
console.log('PASS 72w attached boot, cuff blend, detached glove, case, wheel, two arms and seek')
