// Follow the inspection camera to the real pressure plate, then check
// its receiver against the composed material and the stored light field.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {airlock} from '../src/future-airlock.mjs'
import {axis,dryJoint,halfDoor} from '../src/future-airlock-spec.mjs'
import {bounceField} from '../src/future-bounce.mjs'
import {plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {solarShader} from '../src/shadows.mjs'
import {SENSOR} from '../src/exposure.mjs'

const beam=new T.Vector3().copy(lunarSky(plan.utc))
function setup(){
 const binary=suffix=>readFileSync(new URL('../src/tex/lock'+suffix+'.bin',import.meta.url),'base64')
 // The panel lettering needs a canvas, but this test only reads the light field.
 const paint=new Proxy({},{get:(o,k)=>k==='getImageData'?()=>({data:new Uint8Array(0)}):()=>({})})
 const bindings={document:{createElement:()=>({getContext:()=>paint})},__QA__:false,__LOCK_ESCAPE__:binary('-escape'),__LOCK_ATLAS__:binary(''),__LOCK_DIRECT__:binary('-direct')}
 const keys=Object.keys(bindings),saved=keys.filter(k=>Object.hasOwn(globalThis,k)).map(k=>[k,globalThis[k]])
 try{
  Object.assign(globalThis,bindings)
  const sun=new T.DirectionalLight(),scene=new T.Scene()
  scene.add(sun,new T.DirectionalLight(0xffffff,0))
  const field=bounceField({},scene,sun,()=>0,beam,plan)
  const shader={...T.ShaderLib.standard,uniforms:{}}
  solarShader(shader,false)
  field.tune(shader)
  const lock=airlock(plan.airlock,{mesh(f,fine=true){
   const g=fine?withDetail(()=>pack(f)):pack(f)
   const open=new T.BufferAttribute(new Uint8Array(g.attributes.position.count*2).fill(255),2,true)
   g.setAttribute('visibility',open)
   g.setAttribute('stowed',open)
   return new T.Mesh(g,new T.MeshStandardMaterial({side:T.DoubleSide}))
  }})
  return {hull:lock.root.children[0],source:shader.fragmentShader,atlas:shader.uniforms.lockAtlas.value.image}
 }finally{
  for(const k of keys)delete globalThis[k]
  Object.assign(globalThis,Object.fromEntries(saved))
 }
}
const {hull,source,atlas}=setup()
const {width,height,data}=atlas
const joint=dryJoint(plan.airlock.length)
const interior=Number(source.match(/bool inLock=lockPoint\.x>(-?[\d.]+)/)?.[1])
const aperture=Number(source.match(/if\(local\.x<9\.48&&local\.x>(-?[\d.]+)/)?.[1])
assert.equal(interior,joint)
assert.equal(aperture,joint)
assert.match(source,/if\(inLock\)\{[^}]*skyReturn=lockLight\(/)

// Linear interpolation of the +X probe in the 50 cm grid. The receiver
// offset is 14 cm along its normal. Missing a half texel here moves the
// sample a quarter metre, most apparent by the silhouette of the hatch.
function greenLux(p,stage){
 const [x,y,z]=[2*(p.x+.14+10)-.5,2*(p.y+4)-.5,2*p.z-.5]
 let sum=0
 for(let k=Math.floor(z);k<=Math.ceil(z);k++){
  for(let j=Math.floor(y);j<=Math.ceil(y);j++)for(let i=Math.floor(x);i<=Math.ceil(x);i++){
   const col=i+240*(k%2),row=j+600+16*Math.floor(k/2)
   const w=(1-Math.abs(i-x))*(1-Math.abs(j-y))*(1-Math.abs(k-z))
   sum+=w*T.DataUtils.fromHalfFloat(data[4*(col+width*(row+height*stage))+1])
  }
 }
 return sum*136000/SENSOR
}
function sample(frame,x,y){
 const t=frame/24,step=(a,b)=>T.MathUtils.smoothstep(t,a,b)
 const q=step(1.74,6.6),k=step(0,5),turn=step(4,8.5)
 const camera=new T.PerspectiveCamera(45+30*q,16/9,.055,13000)
 camera.up.set(0,0,1)
 camera.position.set(-2.52+2.76*q,-2.51,1.62)
 camera.lookAt(-4.82+1.9*k+2.47*turn,1.58-3.21*k,.91)
 camera.updateMatrixWorld()
 const ray=new T.Raycaster()
 ray.setFromCamera(new T.Vector2(x/640-1,1-y/360),camera)
 const hit=ray.intersectObject(hull)[0]
 assert.ok(hit,'missing bulkhead at frame '+frame)
 const {point:p,face:f}=hit
 assert.ok(p.x>interior&&p.x>aperture&&Math.abs(p.x-(joint+.0055))<1e-5)
 assert.ok(Math.abs(p.y)<3.91&&p.z<6.17&&p.z>axis&&f.normal.x>.999)
 for(const i of [f.a,f.b,f.c]){
  const {visibility,finish}=hull.geometry.attributes
  assert.equal(visibility.getX(i),1)
  assert.ok(finish.getX(i)>=128)
 }
 const door=p.clone().addScaledVector(beam,(9.727-p.x)/beam.x)
 const direct=Math.abs(door.y)<halfDoor&&Math.abs(door.z-axis)<2.3&&Math.abs(door.y)+Math.abs(door.z-axis)<4.31
 assert.equal(direct,frame===76)
 return [greenLux(p,0),greenLux(p,4)]
}
// The first ray sees direct sunlight. For the last three the opening is
// out of line, so the dry face relies on fixtures and bounced daylight.
for(const [frame,x,y,closed,open] of [
 [76,320,30,12.27,672.05],[112,510,20,14.96,429.63],
 [140,510,20,14.21,362.20],[167,420,30,15.08,441.68]
]){
 const [a,b]=sample(frame,x,y)
 assert.ok(Math.abs(a-closed)<.05&&Math.abs(b-open)<.2,[frame,a,b])
}
