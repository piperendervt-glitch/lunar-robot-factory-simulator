import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {bays,terraceBuildings} from '../src/future-retaining.mjs'
import {servicePools} from '../src/future-sun-grid.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {suspension,localFrame} from '../src/future-suspension.mjs'
import {seatedEye} from '../src/future-car.mjs'

const kit={ground:futureGround,metal:new T.MeshStandardMaterial(),mesh(draw){return new T.Mesh(pack(draw),this.metal)}}
const rows=bays(plan),first=rows.filter(b=>b.q.tier===1)
assert.deepEqual(rows,bays(plan))
assert.equal(rows.length*6,plan.terraces.reduce((n,q)=>n+q.width,0))
assert.ok(first.length<=40)
assert.ok(first.some(q=>q.available)&&first.some(q=>q.lift===5&&!q.available))
assert.ok(first.some(q=>q.lift===5)&&first.some(q=>!q.lift)&&first.some(q=>q.lift>0&&q.lift<5))
for(const {x,y,z,h} of first){
 assert.ok(Math.abs(futureGround(x,y)-z)<.1)
 assert.ok(h>=6&&h<=8)
}
const {root}=terraceBuildings(plan,kit)
// Check the actual hoists, pipe trays and roof equipment above the
// box outlines. A single upright can mask the lower half of the lander.
const stopped=suspension(plan.length,false)
const eyePoint=localFrame(stopped)(...seatedEye(plan.car,stopped,2))
const rear=new T.Vector3().copy(eyePoint)
for(const aim of [plan.pads[plan.lander.pad],plan.lander]){
 for(const rise of [0,1,2.5,5,8,10,13]){
  const direction=new T.Vector3(aim.x,aim.y,aim.z+rise).sub(rear)
  const ray=new T.Raycaster(rear,direction.clone().normalize(),0,direction.length())
  assert.equal(ray.intersectObject(root).length,0,`landing approach at ${aim.x}, ${rise} m`)
 }
}
// Include all the projections in front of the surveyed footprints,
// in particular the two service rings that hug the south cap.
const columns=new Map(),pt=new T.Vector3(),instance=new T.Matrix4()
// The remote cameras and the low road studs are not part of the frontage.
const remote=[...plan.watchPoles,...plan.laneLights].map(p=>({p,bounds:new T.Box3()}))
const shutter=new T.Box3(),front=plan.store.y-plan.store.length/2
root.traverse(m=>{
 if(!m.isMesh)return
 const p=m.geometry.attributes.position
 for(let j=0;j<(m.isInstancedMesh?m.count:1);j++){
  if(m.isInstancedMesh)m.getMatrixAt(j,instance)
  for(let i=0;i<p.count;i++){
   pt.fromBufferAttribute(p,i)
   if(m.isInstancedMesh)pt.applyMatrix4(instance)
   pt.applyMatrix4(m.matrixWorld)
   if(Math.abs(pt.x-plan.store.x)<2&&Math.abs(pt.y-front)<1){
    shutter.expandByPoint(pt)
    continue
   }
   const pole=remote.find(({p})=>Math.abs(pt.x-p.x)<2&&Math.hypot(pt.x-p.x,pt.y-p.y)<(p.height?2:.15))
   if(pole){
    pole.bounds.expandByPoint(pt)
    continue
   }
   const id=Math.floor(pt.x)*10000+Math.floor(pt.y/5)
   if(!columns.has(id))columns.set(id,new T.Box2())
   columns.get(id).expandByPoint(pt)
  }
 }
})
let closest=Infinity
assert.ok(shutter.min.x<=plan.store.x-1.1&&shutter.max.x>=plan.store.x+1.1)
assert.ok(shutter.min.y>front-.6&&shutter.max.y<front+.6)
assert.ok(shutter.min.z>=plan.store.z-.021&&shutter.max.z<plan.store.z+plan.store.wall)
for(const {bounds} of remote)assert.ok(!bounds.isEmpty())
// Nothing on the frontage may come near the shuttle on its way past.
const reach=Math.max(...plan.car.seats.map(([,y])=>Math.abs(y)))+1.2
for(const p of plan.route)for(const {min,max} of columns.values()){
 const dx=Math.max(min.x-p.x,0,p.x-max.x),dy=Math.max(min.y-p.y,0,p.y-max.y)
 closest=Math.min(closest,Math.hypot(dx,dy)-reach)
}
assert.ok(closest>0,closest)
console.log('Completed terrace mesh clearance from the course',closest)
for(const id of ['retaining-walls','handling-decks','service-shops','inspection-lighting','pipe-gallery','roof-panels','loading-stage']){
 const m=root.getObjectByName(id)
 assert.ok(m?.isMesh,id)
 if(id==='pipe-gallery'||id==='loading-stage')assert.ok(m.isInstancedMesh)
 for(const a of Object.values(m.geometry.attributes))assert.ok(a.array.every(Number.isFinite),id)
}
const grid=new Uint16Array(420*100)
servicePools(plan,400,-2140,420,100,1,(i,v)=>{grid[i]+=v})
for(const {x,y} of first){
 const i=x-400+(y+2140)*420+1
 assert.ok(grid[i-420]>0&&grid[i-420]>grid[i-420*9])
}
console.log('Retaining structures, garage apron beams and shared fittings',first.length,'bays')
