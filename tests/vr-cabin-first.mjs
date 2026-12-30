import assert from 'node:assert/strict'
import {Object3D,Mesh,MeshBasicMaterial} from 'three'
import {cabinFirst} from '../src/future-shadow.mjs'

const bodies=[new Object3D(),new Object3D()],parent=new Object3D()
const items=[],scratch=[]
for(let i=0;i<42;i++){
 const material=new MeshBasicMaterial({depthTest:i%9!==0,depthWrite:i%4!==0})
 const object=new Mesh(undefined,material),part=new Object3D()
 const owner=bodies[i%3]??parent
 owner.add(part)
 part.add(object)
 items.push({object,material,group:i%2?{start:i,count:3}:null})
}
for(const body of [...bodies,...bodies.slice().reverse()]){
 const list=items.slice()
 const inside=i=>i.object.parent.parent===body&&i.material.depthWrite&&i.material.depthTest
 const expected=[...items.filter(inside),...items.filter(i=>!inside(i))]
 cabinFirst(list,body,scratch)
 assert.equal(list.length,items.length)
 assert.equal(scratch.length,0)
 list.forEach((entry,i)=>assert.equal(entry,expected[i]))
}
cabinFirst([],bodies[0],scratch)
assert.equal(scratch.length,0)
console.log('PASS stable order of cabin and exterior draws for both eyes and vehicles')
