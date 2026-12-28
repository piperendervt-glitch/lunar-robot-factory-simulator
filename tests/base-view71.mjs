// Drawn parts of the crewed base: budgets, growth and seating.
import assert from 'node:assert/strict'
import * as T from 'three'
import {heavyView} from '../src/heavy-view.mjs'
import {tiling,area,mouths,MOUTH} from '../src/shell-tiles.mjs'
import {shown,heapSize} from '../src/shell-view.mjs'
import {shellBill,share,SHELL,HEAP} from '../src/shelter.mjs'
import {SOIL} from '../src/physics.mjs'
import {ground} from '../src/terrain.mjs'
import {world,home,shell,add} from './base71-site.mjs'

const V=(...p)=>new T.Vector3(...p),scene=new T.Scene(),metal=new T.MeshStandardMaterial({vertexColors:true})
const draw=heavyView({scene,metal,looseSoil:new T.MeshStandardMaterial(),support:(x,y,z)=>z}),dust=new T.PointsMaterial()
for(const n of [1,2,4]){
 const list=tiling(n),bill=shellBill(n),kg=list.reduce((s,t)=>s+t.kg,0)
 assert.ok(Math.abs(kg/(bill.tiles*SHELL.tileKg)-1)<.03,'tiles weigh what the bill says '+kg)
 assert.ok(new Set(list.map(t=>t.id)).size/bill.tiles-1<.05)
 for(const t of list){
  assert.ok(t.poly.every(p=>p.every(Number.isFinite)&&p[2]>-1e-9&&p[2]<13.2))
  // Outside face: at 8 m from the core line, within the drop of a flat tile.
  for(const [x,y,z] of t.poly){
   const L=5*(n-1),d=Math.hypot(Math.max(0,Math.abs(x)-L),y,Math.max(0,z-5))
   assert.ok(d>7.99&&d<8.3,'on the skin '+d)
   if(y<0)for(const m of mouths(n))assert.ok(!(Math.abs(x-m)<MOUTH.half-.01&&z<MOUTH.top-.01),'the way in is free')
  }
 }
}
{const {a,b,h}=heapSize(HEAP);assert.ok(Math.abs(Math.PI*a*b*h/3*SOIL.rho-HEAP)<HEAP*.001);assert.ok(h/a<Math.tan(41*Math.PI/180),'slope of the heap '+h/a)}
const w=world(),t=home(w,60,-60),e=shell(w,{x:60,y:-60}),c=add(w,'crane',60,-45.5,{head:2275,ballast:7500}),r=add(w,'cruiser',60,-74.3,{a:Math.PI/2})
const road=(x,y)=>ground(x,y,w),all=w.heavy
function render(t,d){
 w.heavy=all.includes(t)?[t,...all.filter(a=>a!==t)]:[t]
 const before=JSON.stringify(w.heavy)
 draw(w,V(t.x+d,t.y,road(t.x,t.y)+2),road,3,1,dust)
 assert.equal(JSON.stringify(w.heavy),before,'drawing never changes the world')
 return scene.children.filter(o=>o.visible&&o.isMesh&&o.name.startsWith('heavy-'+t.id+'-')&&(!o.isInstancedMesh||o.count))
}
const count=o=>o.isInstancedMesh?o.count:1,triangles=list=>list.reduce((s,o)=>s+count(o)*o.geometry.attributes.position.count/3,0)
const check=list=>{for(const o of list)for(const k of ['position','normal','uv'])if(o.geometry.attributes[k])assert.ok(o.geometry.attributes[k].array.every(Number.isFinite),o.name+' '+k)}
e.soil=HEAP
for(const [name,set] of [['empty',{course:0,part:'print',q:0}],['wall',{course:9,part:'print',q:9000}],['tiles',{course:14,part:'tile',q:8}],['dome',{course:22,part:'fill',q:9000}],['last',{course:25,part:'print',q:4000}]]){
 Object.assign(e.stretches[0],set);const l=render(e,20);check(l);
}
e.stretches[0].course=26;Object.assign(e.stretches[0],{part:'print',q:0});e.closed=true
for(const [t2,limits] of [[e,[[20,150000],[90,60000],[400,16000]]],[t,[[10,170000],[90,40000],[400,6000]]],[r,[[10,220000],[90,60000],[400,16000]]]]){
 let last=Infinity
 for(const [d,m] of limits){const l=render(t2,d),n=triangles(l);check(l);assert.ok(n<=m&&n<=last,`${t2.kind} at ${d} m: ${n}`);last=n}
}
