import assert from 'node:assert/strict'
import {DirectionalLight,PerspectiveCamera,Scene,Vector3} from 'three'
import {groundWindow,penumbra,solarMaps} from '../src/shadows.mjs'
import {futureGround,plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {pack} from '../src/assemblies.mjs'
import {storeCooling} from '../src/future-processing.mjs'

// Rays to the two solar limbs separate by 2 D tan(0.2666 degrees).
// Independently rounded to the nearest tenth of a millimetre.
for(const [d,w] of [[10,.0931],[50,.4653],[150,1.3959]])
 assert.ok(Math.abs(penumbra(d)-w)<.00005)

const camera=new PerspectiveCamera(39,16/9,.055,13000)
camera.up.set(0,0,1)
camera.position.set(655,-2213,-185)
camera.lookAt(630,-2078,-187)
camera.updateMatrixWorld()
const {x,y,z}=lunarSky(plan.utc),beam=new Vector3(x,y,z)
// At the end of the excavator shadow a line along the ground runs
// downhill into the sun. 11.2 m * 9.306 mrad / sin(3.801 deg).
const apron=(dx,dy)=>futureGround(641.4+dx,-2146.9+dy)
const slope=new Vector3(apron(-.5,0)-apron(.5,0),apron(0,-.5)-apron(0,.5),1).normalize()
const width=penumbra(11.2)/slope.dot(beam)
assert.ok(Math.abs(width-1.572)<.001)
// The uniform solar disk has 5% of its area beyond 0.80538 radii.
assert.ok(Math.abs(width*.80538-1.2656)<.001)

// Intersect the solar ray through each folded blade with the backing.
// At 1080p the 94 mm offset near the centre projects to 1.79 px.
const store=plan.store,plane=store.x+2.83+.105/2
const {position,normal}=pack(()=>storeCooling(store)).attributes
const origin=new Vector3(store.x,store.y-store.length/2,store.z)
const leaves=new Set()
let maxStep=0
for(let i=0;i<position.count;i++){
 if(Math.abs(normal.getY(i))>=.001||normal.getZ(i)<=.95||normal.getZ(i)>=.999)continue
 leaves.add(Math.round(position.getZ(i)/.314))
 const p=new Vector3().fromBufferAttribute(position,i).add(origin)
 const back=p.clone().addScaledVector(beam,(plane-p.x)/beam.x)
 maxStep=Math.max(maxStep,960*Math.abs(p.project(camera).x-back.project(camera).x))
}
assert.equal(leaves.size,7)
assert.ok(maxStep>1.79&&maxStep<2)

const scene=new Scene(),sun=new DirectionalLight()
scene.add(sun,sun.target)
const maps=solarMaps(scene,sun,8192,true)
const far=scene.children.find(o=>o.isDirectionalLight&&o!==sun)
const height=camera.position.z-futureGround(640,-2170)-2

for(const shadow of [2,3]){
 camera.getWorldDirection(sun.target.position).multiplyScalar(18).add(camera.position)
 maps(beam,true,{shadow,distance:shadow===3?800:600,solarDisc:true})
 scene.updateMatrixWorld()
 const c=sun.shadow.camera,centre=sun.target.position.clone()
 const outer=far.shadow.camera.projectionMatrix.clone()
 const view=camera.projectionMatrix.clone(),pose=camera.matrixWorld.clone()
 const first=c.projectionMatrix.clone()
 groundWindow(sun,camera,beam,futureGround,7)
 assert.ok(first.equals(c.projectionMatrix))
 const project=()=>{
  groundWindow(sun,camera,beam,futureGround,height)
  sun.shadow.updateMatrices(sun)
 }
 project()
 assert.ok(view.equals(camera.projectionMatrix)&&pose.equals(camera.matrixWorld))
 assert.ok(outer.equals(far.shadow.camera.projectionMatrix)&&centre.equals(sun.target.position))
 assert.equal(c.right-c.left,32)
 assert.equal(c.top-c.bottom,18)
 // A receiver under the chassis, the light end on the louvers and
 // both transverse limits of the shadow must see a single depth map.
 const receivers=[[641.41,-2146.88,-196.5],[625,-2148,-196],[646,-2146,-196.48],[629,-2149.4,-196.61]]
 for(const q of receivers){
  const uv=new Vector3(...q).applyMatrix4(sun.shadow.matrix)
  for(const a of uv.toArray())assert.ok(a>.08&&a<.92)
 }
 // A pan may move the crop. The same world point stays at the same
 // fractional texel coordinate, even after moving many whole columns.
 const point=new Vector3(...receivers[0])
 const before=point.clone().applyMatrix4(sun.shadow.matrix)
 camera.rotateY(.015)
 project()
 const shift=point.applyMatrix4(sun.shadow.matrix).sub(before)
 for(const a of ['x','y']){
  const pixels=shift[a]*sun.shadow.mapSize[a]
  assert.ok(Math.abs(pixels-Math.round(pixels))<1e-7)
 }
 camera.lookAt(630,-2078,-187)
}
console.log('PASS solar diameter, sloping apron, louver parallax, near ground coverage and stable texel phase')
