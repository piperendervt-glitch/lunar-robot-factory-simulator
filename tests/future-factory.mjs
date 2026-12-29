import assert from 'node:assert/strict'
import * as T from 'three'
import {factories} from '../src/future-factory.mjs'
import {ports} from '../src/future-ports.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {withDetail} from '../src/mesh.mjs'
import {pack} from '../src/assemblies.mjs'

const near=(a,b,e=.0001)=>assert.ok(Math.abs(a-b)<e,a+' / '+b)
const lock=new T.Group(),metal=new T.MeshStandardMaterial()
lock.position.copy(plan.airlock)
for(let i=0;i<3;i++)lock.add(new T.SpotLight())
const kit={lock,metal,terrain:{map:new T.Texture()},mesh(draw,fine=true){
 return new T.Mesh(fine?withDetail(()=>pack(draw)):pack(draw),metal)
}}
const factory=factories(plan,kit),base=ports(plan,kit)
const shed=factory.root.getObjectByName('factory'),hall=base.root.getObjectByName('hallFittings')
const bounds=m=>new T.Box3().setFromBufferAttribute(m.geometry.attributes.position)
 .applyMatrix4(new T.Matrix4().compose(m.position,m.quaternion,m.scale))
const faces=m=>m.geometry.attributes.position.count/3
const eye=new T.Vector3()
function view(site,time=0,density=2){
 eye.copy(site)
 factory.update(eye,{time},{density})
 base.update(eye,{time},{density})
}
view(plan.factory)
const frame=shed.getObjectByName('shed')
const box=bounds(frame)
near(box.max.x-box.min.x,plan.factory.width)
near(box.max.y-box.min.y,plan.factory.length)
near(box.max.z,plan.factory.height)
assert.ok(box.min.z<0)
for(const p of [...plan.stages,plan.factory]){
 const group=p===plan.factory?shed:factory.root.getObjectByName('stage'+p.stage)
 view(p)
 const built=new T.Box3().setFromObject(group,true)
 assert.ok(built.min.z<=p.z)
 for(const x of [built.min.x,built.max.x])for(const y of [built.min.y,built.max.y]){
  assert.ok(Math.abs(x-p.x)<=p.width/2+.001,[p.stage,'x',x-p.x,p.width/2])
  assert.ok(Math.abs(y-p.y)<=p.length/2+.001,[p.stage,'y',y-p.y,p.length/2])
  near(futureGround(x,y),p.z,.015)
 }
 const slots=group.children.filter(o=>o.name==='workshop')
 const planned=p===plan.factory?plan.shops:p.shops
 const occupied=[]
 assert.equal(slots.length,planned.length)
 for(const [i,m] of slots.entries()){
  const b=planned[i]
  const at=m.position.clone().applyMatrix4(group.matrix)
  near(at.x,b.x)
  near(at.y,b.y)
  near(at.z,b.z+.17)
  const stock=bounds(m.children[0])
  // Full-size bay on screw jacks. The three feeder sockets protrude
  // beyond the working rectangle. Their open end is at Y + 6.247 m.
  near(stock.min.x,-b.length/2,.26)
  near(stock.max.x,b.length/2,.26)
  near(stock.min.y,-b.width/2,.26)
  near(stock.max.y,b.width/2,.26)
  stock.translate(m.position)
  if(group===shed)assert.ok(stock.min.x>=p.aisle/2||stock.max.x<=-p.aisle/2)
  for(const prior of occupied)assert.ok(!stock.intersectsBox(prior))
  occupied.push(stock)
 }
}
const bed=bounds(shed.getObjectByName('firedFloor'))
const line=Array.from({length:4},(_,i)=>shed.getObjectByName('excavatorStep'+(i+1)))
const stock=line.map(bounds)
for(const [i,b] of stock.entries()){
 assert.ok(b.min.z<=bed.max.z&&b.min.z>=bed.max.z-.012)
 assert.ok(b.min.x>=-6.36&&b.max.x<=6.36)
 if(i>0){
  assert.ok(stock[i-1].max.y<b.min.y)
  assert.ok(faces(line[i-1])<faces(line[i]))
 }
}
const lift=shed.getObjectByName('assemblyLoad'),bridge=shed.getObjectByName('assemblyBridge')
const sweep=[]
for(let t=0;t<=56;t+=.5){
 view(plan.factory,t)
 near(lift.position.y,bridge.position.y)
 assert.ok(bounds(lift).min.z>stock[2].max.z)
 sweep.push(bridge.position.y)
}
near(Math.max(...sweep)-Math.min(...sweep),7.2,.01)
for(const [p,g] of [[plan.factory,shed],[plan.hall,hall]]){
 view(p)
 const floor=g.getObjectByName('firedFloor')
 assert.ok(floor.visible)
 const sh={uniforms:{},fragmentShader:T.ShaderLib.standard.fragmentShader,vertexShader:T.ShaderLib.standard.vertexShader}
 floor.material.onBeforeCompile(sh)
 assert.ok(sh.uniforms.uFeet.value.image.data.some(v=>v>0))
 assert.ok(sh.uniforms.heel.value.image.data.some(v=>v>0))
}
for(const site of [plan.homes.find(p=>p.building),plan.hall,plan.factory,plan.airlock]){
 view(site)
 for(const m of lock.children){
  if(site===plan.airlock)assert.equal(m.intensity,1)
  else assert.ok(m.position.clone().add(lock.position).distanceTo(eye)<60)
 }
}
function distant(density){
 view(plan.airlock,0,density)
 const totals={meshes:0,triangles:0}
 factory.root.traverseVisible(o=>{
  if(!o.isMesh)return
  totals.meshes++
  totals.triangles+=faces(o)
 })
 return totals
}
const ordinary=distant(2),smooth=distant(1)
assert.ok(smooth.meshes<ordinary.meshes&&smooth.triangles<ordinary.triangles)
assert.deepEqual(distant(2),ordinary)
assert.deepEqual(distant(1),smooth)
view(plan.factory,0,1)
assert.ok(frame.visible)
console.log('future factory',faces(frame),'frame triangles, assembly stations',line.map(faces))
