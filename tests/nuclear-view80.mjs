// Drawn fission plants: budgets, the leaves of the study, growth while it is
// built, the bed on real ground, and cables that lie on it.
import assert from 'node:assert/strict'
import * as T from 'three'
import {heavyView} from '../src/heavy-view.mjs'
import {ground} from '../src/terrain.mjs'
import {init} from '../src/sim.mjs'
import {plantAt,lineOf} from '../src/heavy-build.mjs'
import {initializeNuclear,nuclearSpec,wingTop,NUCLEAR} from '../src/nuclear.mjs'

const V=(...p)=>new T.Vector3(...p),scene=new T.Scene(),metal=new T.MeshStandardMaterial({vertexColors:true})
const draw=heavyView({scene,metal,looseSoil:new T.MeshStandardMaterial(),support:(x,y,z)=>z}),dust=new T.PointsMaterial()
const w=init(),road=(x,y)=>ground(x,y,w);w.uid=300
function render(t,x,y,z=2){
 w.heavy=[t]
 const before=JSON.stringify(t)
 draw(w,V(x,y,road(x,y)+z),road,3,1,dust)
 assert.equal(JSON.stringify(t),before,'drawing never changes the world')
 scene.updateMatrixWorld(true)
 return scene.children.filter(o=>o.visible&&o.isMesh&&o.name.startsWith('heavy-'+t.id+'-')&&(!o.isInstancedMesh||o.count))
}
const count=o=>o.isInstancedMesh?o.count:1
const triangles=list=>list.reduce((s,o)=>s+count(o)*(o.geometry.index||o.geometry.attributes.position).count/3,0)
let id=80
for(const cycle of NUCLEAR.cycles)for(const kw of NUCLEAR.sizes){
 const t=initializeNuclear({id:id++,kind:'nuclear',ready:true,phase:'ready',...plantAt(w,{kind:'nuclear',x:-70,y:-90,kw,cycle})}),q=nuclearSpec(t)
 let last=Infinity
 for(const [d,limit] of [[10,420000],[90,110000],[500,40000]]){
  const list=render(t,t.x,t.y-d),n=triangles(list)
  for(const o of list)for(const k of ['position','normal'])if(o.geometry.attributes[k])assert.ok(o.geometry.attributes[k].array.every(Number.isFinite),o.name)
  assert.ok(n<=limit,`${cycle} ${kw} at ${d} m: ${n}`);assert.ok(n<=last);last=n
  assert.equal(count(list.find(o=>/-leaf\d$/.test(o.name))),q.panels,'one leaf for each crate')
 }
 // The top of the wings is where the collision boxes end.
 const leaf=render(t,t.x,t.y-10).find(o=>/-leaf2$/.test(o.name)),m=new T.Matrix4();let top=-Infinity
 for(let i=0;i<leaf.count;i++){leaf.getMatrixAt(i,m);top=Math.max(top,V(0,0,2).applyMatrix4(m).z)}
 assert.ok(Math.abs(top-road(t.x,t.y)-wingTop(q))<1.2,'height '+(top-road(t.x,t.y))+' '+wingTop(q))
 let parts=0
 for(const progress of [.05,.3,.6,.95]){
  const n=render({...t,ready:false,phase:'build',progress},t.x,t.y-10).length
  assert.ok(n>=parts,'it grows');parts=n
 }
}
{
 const t=w.heavy[0],[a,b]=lineOf(t),list=render(t,(a.x+b.x)/2,(a.y+b.y)/2)
 const strings=list.filter(o=>o.name.includes('string'));assert.ok(strings.length>3)
 let near=Infinity
 for(const o of strings){
  const p=o.geometry.attributes.position
  for(let i=0;i<p.count;i+=7){
   const h=p.getZ(i)-road(p.getX(i),p.getY(i))
   assert.ok(h>-.35&&h<.35,'cable on the ground: '+h);near=Math.min(near,Math.hypot(p.getX(i)-b.x,p.getY(i)-b.y))
  }
 }
 assert.ok(near<2.6,'the cable ends at the box '+near)
 assert.ok(list.some(o=>/-box\d$/.test(o.name)))
}
console.log('PASS 80 drawn fission plants: budgets, leaves, height, stages, cables')
