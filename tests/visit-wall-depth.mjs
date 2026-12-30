import assert from 'node:assert/strict'
import * as T from 'three'
import {wallRuns} from '../src/future-wall-cut.mjs'

const stride=384*3,count=80*stride+9
const pos=new T.BufferAttribute(new Float32Array(count*3),3)
for(let i=0;i<count;i++)pos.setX(i,Math.floor(i/stride))
const geometry=new T.BufferGeometry().setAttribute('position',pos)
const material=new T.MeshStandardMaterial()
Object.assign(material.defines,{SERVICE_COURTS:1,PLANE_RECEIVER:1,TOUR_SOFT_SUN:1})
const wall=new T.Mesh(geometry,material)
wall.name='retaining-walls'
wall.castShadow=true
wallRuns(wall)
const [queued]=wall.userData.depthPrograms()
assert.equal(queued.geometry,geometry)
const depth=queued.material
assert.ok(depth.isMeshBasicMaterial&&!depth.colorWrite&&depth.depthWrite&&depth.depthTest)
assert.equal(depth.side,material.side)

const rings=new T.Mesh()
rings.name='pressure-rings'
const frame={object:rings},tail={}
function submit(visible){
 const list=[frame,{object:wall,geometry,material,group:null},tail]
 wall.userData.wallRuns(list,1,box=>visible(Math.round(box.min.x)))
 assert.equal(list.shift(),frame)
 assert.equal(list.pop(),tail)
 for(const item of list){
  assert.equal(item.geometry,geometry)
  assert.equal(item.object,wall)
 }
 assert.equal(wall.material,material)
 assert.ok(wall.castShadow&&wall.visible)
 assert.deepEqual(geometry.drawRange,{start:0,count:Infinity})
 return list
}
function compare(visible,groups){
 const submitted=submit(visible),n=groups.length
 assert.deepEqual(submitted.map(x=>x.group),groups.concat(groups))
 for(let i=0;i<n;i++){
  assert.equal(submitted[i].material,depth)
  assert.equal(submitted[n+i].material,material)
 }
 rings.renderOrder=-1
 const shared=submit(visible)
 assert.deepEqual(shared.map(x=>x.group),groups)
 assert.ok(shared.every(x=>x.material===material))
 rings.renderOrder=0
}
compare(i=>i===0||i>=33&&i<=37||i===80,[
 {start:0,count:stride},{start:33*stride,count:5*stride},{start:80*stride,count:9}
])
compare(i=>i>=3,[{start:3*stride,count:count-3*stride}])
compare(()=>true,[null])
compare(()=>false,[])
for(const [key,value] of Object.entries({side:T.DoubleSide,depthWrite:false,alphaTest:.3,
 depthFunc:T.LessDepth,transparent:true,polygonOffset:true})){
 const old=material[key]
 material[key]=value
 assert.equal(submit(()=>true).length,1)
 material[key]=old
}
delete material.defines.TOUR_SOFT_SUN
assert.equal(submit(()=>true).length,1)
console.log('Visit walls: one depth pass for the current eye, shared greenhouse pass, unchanged shadows')
