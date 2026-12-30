import assert from 'node:assert/strict'
import * as T from 'three'
import {wallRuns} from '../src/future-wall-cut.mjs'

const stride=384*3,n=133,count=(n-1)*stride+9
const p=new T.BufferAttribute(new Float32Array(count*3),3)
for(let i=0;i<count;i++)p.setX(i,Math.floor(i/stride))
const geometry=new T.BufferGeometry().setAttribute('position',p)
const object=new T.Mesh(geometry,new T.MeshStandardMaterial())
wallRuns(object)

function check(mask){
 // Reference: walk every box, start a new group only after 32 hidden boxes.
 const groups=[]
 for(let i=0;i<n;i++)if(mask[i]){
  const start=i*stride,end=Math.min(count,start+stride)
  const prev=groups.at(-1)
  if(prev&&start-prev.start-prev.count<32*stride)prev.count=end-prev.start
  else groups.push({start,count:end-start})
 }
 if(groups.length===1&&groups[0].count===count)groups[0]=null
 const list=[{}, {object,material:object.material,group:null}, {}]
 const seen=new Set()
 object.userData.wallRuns(list,1,box=>{
  const i=Math.round(box.min.x)
  assert.ok(!seen.has(i))
  seen.add(i)
  return mask[i]
 })
 assert.deepEqual(list.slice(1,-1).map(o=>o.group),groups)
 return seen.size
}
const mask=new Uint8Array(n)
assert.equal(check(mask),n)
assert.equal(check(mask.fill(1)),1+Math.ceil((n-1)/32))
for(let a=30;a<=34;a++)for(let b=30;b<=34;b++)for(let c=30;c<=34;c++){
 mask.fill(0)
 mask[0]=mask[a]=mask[a+b]=mask[a+b+c]=mask[n-1]=1
 check(mask)
}
let state=7623
for(let k=0;k<1000;k++){
 for(let i=0;i<n;i++){
  state=(Math.imul(1664525,state)+1013904223)>>>0
  mask[i]=state/4294967296<2**-(k%8)
 }
 check(mask)
}
console.log('Wall spans match exhaustive scan with no repeated box tests')
