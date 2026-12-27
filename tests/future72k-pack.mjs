import assert from 'node:assert/strict'
import {BufferGeometry,BufferAttribute} from 'three'
import {geometry,box,sheet} from '../src/mesh.mjs'
import {pack} from '../src/assemblies.mjs'

// A 3:4 slope. First triangle runs from the origin to (2,0,0)
// and (2,4,3), so the unit normal is (0,-3/5,4/5).
function sample(){
 sheet([[[0,0,0],[2,0,0]],[[0,4,3],[2,4,3]]],'586574')
 sheet([[[0,0,0],[1,0,0]],[[1,0,0],[1,0,0]]],'ffa128')
 box(.08,-.96,.23,1.84,2.052,3.141,'e4e7e9',.02,.019)
}
const original=geometry(sample),saved=original.slice()
const a=pack(sample).attributes
const other=pack(()=>box(1,2,3,2,3,4,'000000')).attributes
assert.deepEqual(original,saved)
assert.equal(a.position.count,original.length/6)
assert.ok(other.color.array.every(v=>v===0))
const decode=x=>Math.fround(Math.fround(x/255)**2.17)
assert.deepEqual([...a.color.array.slice(0,3)],[88,101,116].map(decode))
assert.equal(a.finish.getX(0),2)
for(let i=0;i<a.position.count;i++)for(let k=0;k<3;k++){
 const j=6*i+k
 assert.equal(a.position.array[3*i+k],original[j])
 assert.equal(a.color.array[3*i+k],Math.fround(original[j+3]**2.17))
}
const normal=a.normal.array
assert.deepEqual([...normal.slice(0,3)],[0,-.6,.8].map(Math.fround))
assert.ok(normal.slice(18,36).every(x=>x===0))
const control=new BufferGeometry()
control.setAttribute('position',new BufferAttribute(a.position.array,3))
control.computeVertexNormals()
assert.deepEqual(normal,control.attributes.normal.array)
console.log('PASS packed stock pigments, normals, degenerate faces and buffer ownership')
