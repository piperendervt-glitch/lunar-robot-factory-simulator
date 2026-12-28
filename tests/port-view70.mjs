// Drawn works of the large port: budgets, stages, seating on real ground,
// and the hoses between plant and ship.
import assert from 'node:assert/strict'
import * as T from 'three'
import {heavyView} from '../src/heavy-view.mjs'
import {giantShips,footing} from '../src/giant-ship-view.mjs'
import {initializeDepot,coupling} from '../src/depot.mjs'
import {FEET} from '../src/cargo-lander.mjs'
import {slabPlan} from '../src/slabs.mjs'
import {wayFloor} from '../src/tower.mjs'
import {ground} from '../src/terrain.mjs'
import {init} from '../src/sim.mjs'

const V=(...p)=>new T.Vector3(...p),scene=new T.Scene(),metal=new T.MeshStandardMaterial({vertexColors:true})
const draw=heavyView({scene,metal,looseSoil:new T.MeshStandardMaterial(),support:(x,y,z)=>z}),dust=new T.PointsMaterial()
const w=init();w.uid=300
const road=(x,y)=>ground(x,y,w)
const e={...slabPlan({x:0,y:-110,width:54,core:12},w),id:5,stage:'done'};e.lane=e.lanes
w.terrain.slabs=[e];w.terrain.rev=9;w.terrain.workRev=9
const pad={x:0,y:-110,r:27,id:5}
const depot=initializeDepot({id:90,kind:'depot',x:-44,y:-62,a:0,ready:true,phase:'ready',pad})
const tower={id:91,kind:'tower',x:36,y:-66,a:0,ready:true,phase:'ready',lit:true}
const way={id:93,kind:'passage',tower:91,to:1,x:28,y:-55,a:0,ready:true,phase:'ready',points:[[20,-48],[36,-48],[36,-61.7]],boxes:[[0,7,8,1.15],[8,.15,1.15,6.85]],width:18.3,depth:16,reach:12.2}
way.floor=wayFloor(w,way.points,road(20,-48)+.5,road(36,-61.7)+.4).z
const lights={id:92,kind:'lights',x:0,y:-110,a:0,ring:28.5,pad,ready:true,phase:'ready',lit:true}
function render(t,d){
 w.heavy=[t]
 const before=JSON.stringify([w.heavy,w.terrain.slabs,w.landers])
 draw(w,V(t.x+d,t.y,road(t.x,t.y)+2),road,3,1,dust)
 assert.equal(JSON.stringify([w.heavy,w.terrain.slabs,w.landers]),before,'drawing never changes the world')
 scene.updateMatrixWorld(true)
 return scene.children.filter(o=>o.visible&&o.isMesh&&o.name.startsWith('heavy-'+t.id+'-')&&(!o.isInstancedMesh||o.count))
}
const count=o=>o.isInstancedMesh?o.count:1
const triangles=list=>list.reduce((s,o)=>s+count(o)*(o.geometry.index||o.geometry.attributes.position).count/3,0)
const finite=o=>{for(const k of ['position','normal'])if(o.geometry.attributes[k])assert.ok(o.geometry.attributes[k].array.every(Number.isFinite),o.name+' '+k)}
for(const [t,limits] of [[depot,[[10,260000],[90,90000],[400,30000]]],[tower,[[10,330000],[90,190000],[400,40000]]],[way,[[10,260000],[90,110000],[400,30000]]],[lights,[[10,60000],[90,40000],[400,16000]]]]){
 let last=Infinity
 for(const [d,max] of limits){
  const list=render(t,d),n=triangles(list)
  list.forEach(finite)
  assert.ok(list.length&&n<=max,`${t.kind} at ${d} m: ${n}`)
  assert.ok(n<=last,t.kind+' gets no heavier with distance');last=n
 }
 // Parts arrive one after another while it is built.
 let parts=0
 for(const progress of [.05,.3,.6,.95]){
  const n=render({...t,ready:false,phase:'build',progress},10).length
  assert.ok(n>=parts,t.kind+' grows');parts=n
 }
}
{
 // The bed of the plant reaches below the lowest ground under it, and its
 // floor stands clear of the highest.
 const bed=render(depot,10).find(o=>o.name.includes('plinth'));bed.geometry.computeBoundingBox()
 const b=bed.geometry.boundingBox.clone().applyMatrix4(bed.isInstancedMesh?(()=>{const m=new T.Matrix4();bed.getMatrixAt(0,m);return m})():bed.matrix)
 for(let x=-12;x<=12;x+=2)for(let y=-7;y<=7;y+=2){
  const z=road(depot.x+x,depot.y+y)
  assert.ok(b.min.z<z&&b.max.z>z,'bed at '+x+','+y)
 }
}
{
 const ship={x:0,y:-110,tier:'giant',items:{}};w.landers=[ship]
 const c=coupling(depot,ship);w.rovers[0].x=c.x;w.rovers[0].y=c.y
 const t={...depot,fill:{x:0,y:-110,need:10379,kg:10,rover:0}}
 const hose=render(t,10).find(o=>o.name.includes('fuelHose'));assert.ok(hose,'hose while filling')
 finite(hose)
 const p=hose.geometry.attributes.position;let end=0
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  assert.ok(z>road(x,y)-.06,'hose stays above the ground')
  if(Math.hypot(x-4.2,y+110)<.6)end++
  // No foot of the ship stands on the hose.
  for(const [u,v] of FEET)if(z<road(x,y)+.3)assert.ok(Math.hypot(x-u,y+110-v)>.75,'hose under a foot')
 }
 assert.ok(end>8,'both ends reach the service panel')
 w.rovers[0].x+=9
 assert.ok(!render(t,10).some(o=>o.name.includes('fuelHose')),'no hose without the rover that couples it')
}
{
 // Rigid feet on a slope: all four soles touch a plane.
 const plane=(x,y)=>.03*x-.02*y,{z,turn}=footing(7,-9,plane)
 for(const [u,v] of FEET){const q=V(u,v,0).applyQuaternion(turn);assert.ok(Math.abs(q.z+z-plane(7+q.x,-9+q.y))<1e-9)}
 const ships=giantShips({scene,metal}),find=()=>scene.children.find(o=>o.name==='giant-ship')
 const at=(list,x=200)=>ships(list,w,road,V(x,-110,5),1)
 at([{x:0,y:-110,tier:'small'}]);assert.ok(!find())
 at(w.landers);const n=[];find().traverseVisible(o=>{if(o.isMesh)n.push(o)})
 assert.ok(triangles(n)<130000,'far ship '+triangles(n));n.forEach(finite)
 at([]);assert.ok(!find(),'a ship that left is not drawn')
}
console.log('PASS 70 · port works and giant ship: budgets, stages, bed on real ground, hose route and feet')
