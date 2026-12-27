import assert from 'node:assert/strict'
import {Group,Mesh,BoxGeometry,Vector3,Matrix4,MaxEquation} from 'three'
import {cabLight} from '../src/future-cab-light.mjs'
import {phaseTurn} from '../src/future-wheel-light.mjs'

// 15 km/h, a 550 mm wheel, a 1/48 s shutter. The total sweep is
// (25/6)/48/.55 = 0.15782828 radians. The eight midpoint offsets
// are the odd sixteenths of this sweep, with both signs.
const speed=15/3.6,r=.55
const near=(a,b,eps=1e-7)=>assert.ok(Math.abs(a-b)<eps,a+' vs '+b)
near(phaseTurn(0,speed,r),-.069050821,1e-6)
near(phaseTurn(7,speed,r),.069050821,1e-6)
near(phaseTurn(2,0,r),0)
for(let j=0;j<4;j++)near(phaseTurn(j,-speed,r),phaseTurn(7-j,speed,r))

const rig=new Group(),wheel=new Mesh(new BoxGeometry(.1,.1,.05))
rig.position.set(640,-2178,-201)
wheel.castShadow=true
wheel.userData.rollingRadius=r
wheel.rotation.order='YXZ'
wheel.rotation.set(Math.PI/2,3.25,0)
const forks=[]
for(const x of [-1.55,1.55])for(const y of [-1.075,1.075]){
 const f=new Group()
 f.position.set(x,y,r)
 f.rotation.z=.17*Math.sign(x)
 f.add(wheel.clone())
 rig.add(f)
 forks.push(f)
}
rig.updateMatrixWorld(true)
const pose=forks.map(o=>o.children[0].matrixWorld.clone())
let framebuffer=null,renders=0,rolling
const renderer={
 xr:{enabled:true,isPresenting:false},autoClear:true,
 getRenderTarget:()=>framebuffer,setRenderTarget:t=>framebuffer=t,
 getClearAlpha:()=>1,getClearColor(){},setClearColor(){},
 render(o){
  renders++
  if(o.material?.uniforms?.rolling)rolling=o.material.uniforms.rolling.value
  const batch=o.children?.[0]
  if(!batch?.isInstancedMesh)return
  assert.equal(batch.count,32)
  assert.equal(batch.material.blendEquation,MaxEquation)
  assert.equal(framebuffer.textures.length,2)
  const m=new Matrix4()
  for(let k=0;k<32;k++){
   batch.getMatrixAt(k,m)
   const f=forks[k>>3]
   const q=f.children[0].clone()
   q.rotation.y+=phaseTurn(k%8,speed,r)
   q.updateMatrix()
   const expected=q.matrix.premultiply(f.matrix)
   expected.elements[12]-=.06
   expected.elements[14]-=1.45
   for(let i=0;i<16;i++)near(m.elements[i],expected.elements[i],2e-7)
  }
 }
}
const lamp=cabLight(renderer,new Vector3(1,0,0))
const camera={position:new Vector3(),userData:{moving:[],rideTime:1}}
lamp.update(rig,true,camera,speed)
assert.equal(rolling,true)
assert.equal(renders,4)
assert.equal(framebuffer,null)
assert.ok(renderer.autoClear&&renderer.xr.enabled)
forks.forEach((o,i)=>assert.ok(o.children[0].matrixWorld.equals(pose[i])))
lamp.update(rig,true,camera,0)
assert.equal(rolling,false)
assert.equal(renders,6)
console.log('PASS eight shutter phases, four steering forks, unchanged visible wheel poses')
