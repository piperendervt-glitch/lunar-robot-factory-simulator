import assert from 'node:assert/strict'
import {Scene,PerspectiveCamera,DirectionalLight,Vector3,Mesh,Matrix4,InstancedMesh,
 MeshStandardMaterial,BoxGeometry,SkinnedMesh,Skeleton,Bone} from 'three'
import {tourShadowCache} from '../src/future-shadow.mjs'
import {solarMaps} from '../src/shadows.mjs'

// Sunlight along Y. The near window is ±16 m across X and the far
// window is ±600 m. The small object at 45 m only enters the latter.
const scene=new Scene(),sun=new DirectionalLight(),camera=new PerspectiveCamera()
scene.add(sun,sun.target)
const maps=solarMaps(scene,sun,8192,true)
maps(new Vector3(0,1,.025).normalize(),true,{distance:600,shadow:2})
const far=scene.children.find(o=>o.isDirectionalLight&&o!==sun)
tourShadowCache(scene,sun,far)
const renderer={shadowMap:{enabled:true,autoUpdate:true},xr:{isPresenting:false}}
// Integrating the width of a circular aperture in texel rows: the
// intervals must cover each chord exactly, even for a subpixel slit.
for(const f of [-.49,-.3,0,.18,.46])for(const x of [0,.1,.9,1.74,4.9,6.12]){
 let area=0
 for(let i=-Math.ceil(x);i<=Math.ceil(x);i++){
  const d=Math.abs(i-f)
  area+=Math.max(0,Math.min(x,d+.5)-Math.max(-x,d-.5))
 }
 assert.ok(Math.abs(area-2*x)<1e-9)
}
function draw(){
 scene.updateMatrixWorld()
 const previous=scene.userData.sunDepthPass
 scene.onBeforeRender(renderer,scene,camera)
 const map=renderer.shadowMap
 const refreshed=[sun,far].map(o=>{
  const shadow=o.shadow
  if(!map.enabled||(!map.autoUpdate&&!map.needsUpdate))return 0
  if(shadow.autoUpdate){
   shadow.map??={dispose(){}}
   shadow.updateMatrices(o)
  }
  return Number(shadow.autoUpdate)
 })
 scene.onAfterRender(renderer,scene,camera)
 assert.equal(scene.userData.sunDepthPass,previous+Number(refreshed.includes(1)))
 assert.ok(sun.shadow.autoUpdate&&far.shadow.autoUpdate)
 return refreshed.join('')
}
function stable(){for(let i=0;i<3;i++)draw();assert.equal(draw(),'00')}
const material=new MeshStandardMaterial()
const front=new Mesh(new BoxGeometry(),material)
const truck=new InstancedMesh(new BoxGeometry(),material,2)
truck.position.x=45
front.castShadow=truck.castShadow=true
scene.add(front,truck)
assert.equal(draw(),'11')
stable()
// Reissuing a batch with the same matrices is harmless. A 1 mm
// translation behind the viewer still invalidates the relevant map.
truck.instanceMatrix.needsUpdate=true
assert.equal(draw(),'00')
truck.setMatrixAt(1,new Matrix4().makeTranslation(.001,0,0))
truck.instanceMatrix.needsUpdate=true
assert.equal(draw(),'01')
for(let i=0;i<6;i++){
 truck.position.y+=.01
 assert.equal(draw(),'01')
}
stable()
truck.position.x=8
assert.equal(draw(),'11')
stable()
front.geometry.attributes.position.needsUpdate=true
assert.equal(draw(),'11')
stable()
front.visible=false
assert.equal(draw(),'11')
stable()
const skin=new SkinnedMesh(new BoxGeometry(),material),joint=new Bone()
skin.add(joint);skin.bind(new Skeleton([joint]))
skin.boundingSphere=front.geometry.boundingSphere.clone()
skin.castShadow=true
scene.add(skin)
assert.equal(draw(),'11')
stable()
joint.rotation.y=.001
assert.equal(draw(),'11')
stable()
sun.shadow.camera.left-=.01
sun.shadow.camera.updateProjectionMatrix()
assert.equal(draw(),'10')
stable()
far.shadow.needsUpdate=true
assert.equal(draw(),'01')
far.shadow.needsUpdate=false
stable()
renderer.xr.isPresenting=true
const pass=scene.userData.sunDepthPass
assert.equal(draw(),'11')
assert.equal(scene.userData.sunDepthPass,pass+1)
// Both eyes share the first shadow atlas. The right eye still submits
// colour, but must not invalidate the indirect gather for those depths.
renderer.shadowMap.autoUpdate=false
draw()
assert.equal(scene.userData.sunDepthPass,pass+1)
renderer.shadowMap.needsUpdate=true
draw()
assert.equal(scene.userData.sunDepthPass,pass+2)
renderer.shadowMap.enabled=false
draw()
assert.equal(scene.userData.sunDepthPass,pass+2)
renderer.shadowMap.enabled=renderer.shadowMap.autoUpdate=true
renderer.shadowMap.needsUpdate=false
renderer.xr.isPresenting=false
assert.equal(draw(),'11')
stable()

// Check the factored receiver plane against independent per-corner
// evaluation. A 2×2 tap can straddle a texture boundary.
for(const size of [[8192,2048],[8192,4096],[5120,5120]]){
 for(let i=0;i<101;i++){
  const p=[i*.01,.99-i*.0099]
  const q=p.map((x,j)=>Math.floor(x*size[j]-.5))
  const rate=[-.025,.13]
  const plane=(k,j)=>rate[j]*((q[j]+k+.5)/size[j]-p[j])
  const corner=(x,y)=>.43+rate.reduce((z,v,j)=>z+v*((q[j]+[x,y][j]+.5)/size[j]-p[j]),0)
  const a=plane(0,0),b=plane(1,0),c=plane(0,1),d=plane(1,1)
  assert.deepEqual([a+c,b+c,a+d,b+d].map(v=>.43+v),[corner(0,0),corner(1,0),corner(0,1),corner(1,1)])
 }
}
console.log('PASS independent tour solar depths, moving instances, joints, camera and XR invalidation, plane projection')
