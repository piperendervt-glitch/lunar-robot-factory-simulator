import assert from 'node:assert/strict'
import * as T from 'three'
import {heavyView} from '../src/heavy-view.mjs'
import {opaque} from '../src/ray-scene.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {initializeCrane,jibTop,boomPoint} from '../src/crane-work.mjs'
import {initializeCarrier} from '../src/carrier-work.mjs'
import {initializePaver} from '../src/paver-work.mjs'
import {carrierFeet,heavyEye} from '../src/heavy-seat.mjs'
import {slabPlan,lane} from '../src/slabs.mjs'
import {init} from '../src/sim.mjs'
import {geometry} from '../src/mesh.mjs'
import {head} from '../src/rig-parts.mjs'

const V=(...p)=>new T.Vector3(...p),scene=new T.Scene(),metal=new T.MeshStandardMaterial({vertexColors:true})
const draw=heavyView({scene,metal,looseSoil:new T.MeshStandardMaterial(),support:(x,y,z)=>z}),dust=new T.PointsMaterial()
const w=init();w.uid=300
function render(d){
 const before=JSON.stringify([w.heavy,w.pallets,w.terrain.slabs])
 draw(w,V(d,0,2),()=>0,3,1,dust)
 assert.equal(JSON.stringify([w.heavy,w.pallets,w.terrain.slabs]),before,'drawing never changes the world')
 scene.updateMatrixWorld(true)
 return scene.children.filter(o=>o.visible&&o.isMesh&&(!o.isInstancedMesh||o.count))
}
const triangles=o=>(o.isInstancedMesh?o.count:1)*(o.geometry.index||o.geometry.attributes.position).count/3
const matrices=o=>Array.from({length:o.isInstancedMesh?o.count:1},(_,i)=>{const m=new T.Matrix4();if(o.isInstancedMesh)o.getMatrixAt(i,m);else m.copy(o.matrix);return m})
const near=(a,b,tol,why)=>assert.ok(Math.abs(a-b)<=tol,why+' '+a+' '+b)
const make={crane:t=>initializeCrane(t),carrier:t=>initializeCarrier(w,t),paver:t=>initializePaver(t)}
for(const kind of ['crane','carrier','paver']){
 const t=initializeChassis({id:90,kind,x:0,y:0,a:0})
 w.pallets=undefined;w.heavy=[t];make[kind](t)
 for(const [d,max] of [[8,165000],[60,53000],[190,10000]]){
  const list=render(d).filter(o=>o.name.startsWith('heavy-90-'))
  const n=list.reduce((s,o)=>s+triangles(o),0)
  assert.ok(list.length>3&&list.every(opaque),kind);assert.ok(n<=max,kind+' at '+d+' m: '+n)
  // Machine parts are rigid. Only ropes and arms of fixed section stretch.
  for(const o of list)if(!/hoistRope|luff|fall|sling|lug|liftArm/.test(o.name))
   for(const m of matrices(o))near(Math.abs(m.determinant()),1,1e-4,o.name)
 }
}
{
 const t=initializeChassis({id:91,kind:'crane',x:0,y:0,a:.4});initializeCrane(t)
 Object.assign(t,{slew:.8,reach:14,hook:5});w.heavy=[t]
 const list=render(8),fall=list.find(o=>o.name.includes('fall')),block=list.find(o=>o.name.includes('block'))
 const tip=boomPoint(t),p=V().setFromMatrixPosition(block.matrix)
 near(p.x,tip.x,1e-6,'hook x');near(p.y,tip.y,1e-6,'hook y');near(p.z,5,1e-6,'hook height')
 for(const m of matrices(fall))near(V(0,0,1).applyMatrix4(m).z,jibTop(t),.2,'rope ends at the jib')
}
{
 // Knees keep their two lengths at every height, and no foot leaves the
 // ground unless it is the one that steps.
 const t=initializeChassis({id:92,kind:'carrier',x:0,y:0,a:0});w.pallets=undefined;initializeCarrier(w,t);w.heavy=[t]
 for(const [h,walking] of [[2.5,false],[5,false],[8,false],[4,true]]){
  Object.assign(t,{height:h,walking,gait:.2})
  const list=render(8),hub=list.filter(o=>o.name.includes('wheel')).flatMap(matrices)
  const feet=carrierFeet(t)
  assert.equal(feet.filter(f=>f.lift>0).length<=1,true)
  for(const [i,f] of feet.entries())near(hub.map(m=>V().setFromMatrixPosition(m)).find(q=>Math.hypot(q.x-f.u,q.y-f.v)<.1).z,.8+f.lift-(t.sink||0),.11,'hub '+i)
  const knee=matrices(list.find(o=>o.name.includes('thigh'))).map(m=>V().setFromMatrixPosition(m))
  assert.ok(knee.every((k,i)=>k.y*feet[i].s>2.4),'knees fold away from the deck')
 }
 t.hang=null
 assert.ok(carrierFeet({...t,walking:false}).some(f=>Math.abs(f.v)<4),'an empty half stands on a triangle')
}
{
 // The driver of the crane turns with the jib, eye and gaze alike.
 for(const slew of [0,1.1,-2.4]){
  const e=heavyEye({kind:'crane',x:3,y:-2,z:0,a:.4,slew}),c=Math.cos(.4+slew),s=Math.sin(.4+slew)
  near(-Math.sin(e.az),c,1e-9,'gaze');near(Math.cos(e.az),s,1e-9,'gaze')
  near((e.x-3)*c+(e.y+2)*s,1.87,1e-9,'eye');near((e.y+2)*c-(e.x-3)*s,1.64,1e-9,'eye')
 }
}
{
 // Nothing of the camera head stands in its own picture.
 const {position:p}=geometry(()=>head(2)).attributes
 for(let i=0;i<p.count;i++)if(p.getX(i)>.12)assert.ok(Math.abs(p.getZ(i))>.1&&p.getX(i)<.14,'head '+[p.getX(i),p.getY(i),p.getZ(i)])
}
{
 // Every square metre that was fired is drawn once.
 const e=slabPlan({x:0,y:0,shape:'rect',width:8,length:12},w)
 Object.assign(e,{id:5,stage:'sinter',lane:1,s:6,shown:6,start:0});w.terrain.slabs=[e];w.heavy=[];w.pallets=undefined
 const seen=()=>render(8).filter(o=>o.name.startsWith('slab-')).reduce((s,o)=>{
  const b=o.geometry;b.computeBoundingBox();const q=b.boundingBox;return s+(q.max.x-q.min.x)*(q.max.y-q.min.y)},0)
 near(seen(),12*lane(e,0).pitch+6*lane(e,1).pitch,.4,'area')
 e.stage='grade';assert.equal(seen(),0);delete w.terrain.slabs;assert.equal(seen(),0)
}
console.log('PASS 69 · joints, ropes, feet, rigid parts, fired strips and triangle budgets')
