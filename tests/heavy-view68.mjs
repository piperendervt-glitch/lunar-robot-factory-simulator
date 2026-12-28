import assert from 'node:assert/strict'
import * as T from 'three'
import {init} from '../src/sim.mjs'
import {MOON} from '../src/physics.mjs'
import {initializeChassis,rolling,heavyMass} from '../src/heavy.mjs'
import {initializeShop,SHOP} from '../src/heavy-shop.mjs'
import {heavyView} from '../src/heavy-view.mjs'
import {heavyLight} from '../src/heavy-light.mjs'
import {opaque,Parts,Placement} from '../src/ray-scene.mjs'
import {inspect} from '../src/selection.mjs'

const w=init(),scene=new T.Scene(),metal=new T.MeshStandardMaterial({vertexColors:true})
metal.heavyLight=heavyLight()
const draw=heavyView({scene,metal,looseSoil:new T.MeshStandardMaterial(),support:(x,y,z)=>z})
const V=(...p)=>new T.Vector3(...p)
const powder=new T.PointsMaterial()
const excavator=initializeChassis({id:53,kind:'excavator',x:0,y:0})
Object.assign(excavator,{hours:200,load:12000,ballast:8000,dust:.5,spin:1,kw:60,lift:0})
const shop={id:54,kind:'shop',x:0,y:0,ready:true}
initializeShop(shop)
shop.stock={iron:1540,beam:160,plate:80}
function render(machine,d,rovers){
 w.heavy=machine?[machine]:[]
 const before=JSON.stringify(w.heavy)
 draw(w,V(d,0,2),()=>0,3,1,powder,rovers)
 assert.equal(JSON.stringify(w.heavy),before)
 scene.updateMatrixWorld(true)
 return scene.children.filter(o=>o.visible&&o.isMesh)
}
const part=(list,name)=>list.find(o=>o.name.endsWith(name))
const triangles=o=>(o.isInstancedMesh?o.count:1)*(o.geometry.index||o.geometry.attributes.position).count/3
// A rotated cylinder's axis-aligned box extends well past its tread.
// Probe the actual vertices, including the replaceable cutting edges.
function bottom(o){
 const p=o.geometry.attributes.position,v=V(),m=new T.Matrix4()
 let z=Infinity
 for(let i=0;i<o.count;i++){
  o.getMatrixAt(i,m)
  for(let j=0;j<p.count;j++)z=Math.min(z,v.fromBufferAttribute(p,j).applyMatrix4(m).z)
 }
 return z
}
for(const t of [excavator,shop]){
 for(const [d,max] of t.kind==='shop'?[[8,80000],[47,15000],[130,2000]]:[[8,145000],[47,42000],[130,7000]]){
  const pieces=render(t,d)
  assert.ok(pieces.length>3&&pieces.every(o=>opaque(o)&&o.castShadow&&o.receiveShadow))
  const count=pieces.reduce((n,o)=>n+triangles(o),0)
  assert.ok(count<=max,t.kind+' '+d+'m '+count+' triangles')
 }
}
{
 const pieces=render(excavator,8),wheel=part(pieces,'wheel2'),drum=part(pieces,'drum2')
 assert.equal(wheel.count,4)
 assert.equal(drum.count,2)
 assert.ok(Math.abs(bottom(wheel)+excavator.sink)<.013)
 const near=bottom(drum)
 assert.ok(Math.abs(near)<.12)
 const hit=inspect(new T.Raycaster(V(1.65,5,1.1),V(0,-1,0)),scene)
 assert.equal(hit.kind,'heavy')
 assert.equal(hit.id,excavator.id)
 assert.equal(new Placement(0,new Parts()).update(scene).missing,0)
 const initial=wheel.instanceMatrix.version
 render(excavator,8)
 assert.equal(wheel.instanceMatrix.version,initial)
 Object.assign(excavator,{spin:0,lift:1,wheelAngle:.8,drumAngle:.8})
 render(excavator,8)
 assert.ok(bottom(drum)>near+.39)
 assert.ok(wheel.instanceMatrix.version>initial)
 const m=new T.Matrix4()
 for(const mesh of [wheel,drum])for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,m)
  assert.ok(Math.abs(m.determinant()-1)<.00001)
 }
}
{
 const melt=()=>part(render(shop,8),'melt2').material.emissive.r
 const shader={uniforms:{},fragmentShader:'#include <aomap_fragment>'}
 metal.heavyLight.compile(shader)
 const low=melt()
 assert.equal(shader.uniforms.uPorts.value,0)
 shop.T=SHOP.hot
 assert.ok(melt()>low)
 assert.equal(shader.uniforms.uPorts.value,1)
 assert.equal(shader.uniforms.uBath.value[0].x,melt())
 assert.equal(render(null,8).length,0)
 assert.equal(shader.uniforms.uPorts.value,0)
}
{
 const t=initializeChassis({id:61,kind:'excavator',x:0,y:0})
 for(const load of [0,12000]){
  t.load=load;t.sink=rolling(heavyMass(t)).z
  for(const [d,l,tolerance] of [[8,2,.0005],[47,1,.0005],[130,0,.0054]]){
   // Sample the mechanical envelope between successive grouser centres.
   for(let step=0;step<=16;step++){
    t.wheelAngle=step*Math.PI/256
    const wheel=part(render(t,d),'wheel'+l)
    assert.ok(Math.abs(bottom(wheel)+t.sink)<tolerance)
   }
  }
 }
 const wheel=part(render(t,8),'wheel2')
 const attrs=wheel.geometry.attributes
 assert.ok(!attrs.dust.array.some(Boolean))
 Object.assign(t,{phase:'dump',spin:-1,kw:6.16,metres:9500,hours:80})
 w.lights.head=true
 const pieces=render(t,8)
 assert.ok(part(pieces,'mouth2').count>0)
 assert.ok(part(pieces,'lamps2').material.emissive.r>0)
 assert.ok(attrs.dust.array.some(v=>v>.35))
 assert.ok(attrs.weather.array.some((v,i)=>i%4===2&&v>0))
 const spray=scene.children.find(o=>o.isPoints&&o.visible)
 assert.ok(spray.geometry.drawRange.count>500)
 const points=spray.geometry.attributes.position
 const frozen=points.array.slice()
 render(t,8)
 assert.deepEqual(points.array,frozen)
 const dt=.016,velocity=spray.geometry.attributes.velocity.array.slice()
 w.t+=dt;t.drumAngle+=.8*t.spin*dt
 render(t,8)
 assert.ok(points.array.some((v,i)=>v!==frozen[i]))
 for(let k=0;k<3;k++){
  const dz=k===2?-.5*MOON.g*dt*dt:0
  assert.ok(Math.abs(points.array[k]-frozen[k]-velocity[k]*dt-dz)<1e-6)
 }
 t.load=0;t.kw=0
 const empty=render(t,8)
 assert.ok(!part(empty,'mouth2')&&!part(empty,'lamps2')&&!spray.visible)
 assert.equal(render(null,8).length,0)
}
{
 const o=new T.Group(),tray=new T.Group(),crate=new T.Group()
 o.add(tray);tray.position.set(-.53,0,.6)
 const unit={id:71,x:0,y:0,kind:'excavator',progress:0}
 const job=w.lineWork={plan:{kind:'heavy',id:unit.id},phase:'unload',who:0,builderKg:60,
  bays:[{x:0,y:2.25,heavy:true,kg:87}]}
 Object.assign(w.rovers[0],{lineBuilder:0,load:147})
 let geometry
 for(const q of [0,.4,.75,1]){
  job.q=q
  const piece=part(render(unit,7,[{o,tray,crate}]),'delivery2')
  assert.equal(piece.geometry,geometry??=piece.geometry)
  assert.ok(Math.abs(piece.matrix.determinant()-1)<.00001)
  assert.equal(crate.visible,false)
 }
}
console.log('PASS 68 · heavy LOD, rigid transport and lift, contact, picking, ray geometry and bath emission')
