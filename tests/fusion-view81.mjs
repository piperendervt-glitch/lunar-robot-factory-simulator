// Drawn fusion works: budgets, growth, moving parts, soil over the vault.
import assert from 'node:assert/strict'
import * as T from 'three'
import {heavyView} from '../src/heavy-view.mjs'
import {ground} from '../src/terrain.mjs'
import {init} from '../src/sim.mjs'
import {plantAt} from '../src/heavy-build.mjs'
import {initializeFusion,bermKg,BIN} from '../src/fusion.mjs'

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
for(const [kind,x,y,limits] of [['fusionLab',-45,-45,[260000,80000,20000]],['heliumMill',45,-60,[260000,90000,20000]],['fusionPlant',-120,100,[1500000,420000,120000]]]){
 const t=initializeFusion({id:id++,kind,ready:true,phase:'ready',a:0,...(kind==='fusionPlant'?plantAt(w,{kind,x,y}):{x,y})})
 let last=Infinity
 for(const [i,d] of [8,90,500].entries()){
  const list=render(t,t.x,t.y-d),n=triangles(list)
  console.log(kind,d,n,process.env.PARTS?list.map(o=>o.name.split('-').slice(2).join('-')+':'+count(o)*(o.geometry.index||o.geometry.attributes.position).count/3).join(' '):'')
  for(const o of list)for(const k of ['position','normal'])if(o.geometry.attributes[k])assert.ok(o.geometry.attributes[k].array.every(Number.isFinite),o.name)
  assert.ok(n<=limits[i],`${kind} at ${d} m: ${n}`);assert.ok(n<=last);last=n
 }
 let parts=0
 for(const progress of [.05,.3,.6,.95]){
  const n=render({...t,ready:false,phase:'build',progress},t.x,t.y-10).length
  assert.ok(n>=parts,'it grows');parts=n
 }
 const named=(q,k)=>render({...t,...q},t.x,t.y-8).find(o=>o.name.includes('-'+k))
 if(kind==='fusionPlant'){
  assert.equal(count(named({},'leaf')),143);assert.equal(count(named({},'engine')),85)
  const o=named({berm:bermKg},'cover');o.geometry.computeBoundingBox()
  assert.ok(Math.abs(o.geometry.boundingBox.max.z-BIN.height)<.5);assert.ok(!named({berm:bermKg},'vault'),'the vault is buried')
 }
 if(kind==='fusionLab'){
  assert.ok(!named({},'plasma'));w.t=100;assert.ok(named({last:{t:99.5}},'plasma'));assert.ok(!named({last:{t:98}},'plasma'),'one second of light')
 }
 if(kind==='heliumMill'){
  const m=run=>{w.t=run;const q=new T.Matrix4();named({on:true,kw:65,soil:9000},'bucket').getMatrixAt(0,q);return q.elements[14]}
  assert.notEqual(m(1),m(1.5));assert.ok(named({soil:9000},'ore'))
 }
}
console.log('PASS 81 drawn fusion works: budgets, growth, shot light, buckets, buried vault')
