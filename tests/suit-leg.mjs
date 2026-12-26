// In the standing pose three local frames and UV islands share the
// same outer trouser surface. Test the delivered vertex stream after
// articulation, rather than the untransformed cutting patterns.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {cloth} from '../src/suit-cloth-data.mjs'
import {suitModel,soilSuit} from '../src/suit-model.mjs'

const a=new Vector3(),b=new Vector3(),c=new Vector3(),out=new Vector3()
const delta=(attr,i,j)=>a.fromBufferAttribute(attr,i).distanceTo(b.fromBufferAttribute(attr,j))
let gap=0,angle=0,coat=0,checked=0,clearance=0
function checkFacing(root,far,fallen){
 const {position,surf,clothUV,color,weather}=root.children[0].geometry.attributes
 soilSuit(root,.35)
 for(const {first,end,name} of root.userData.links)if(name.startsWith('knee')){
  let lowest=Infinity,count=0,rub=0
  for(let i=first;i<end;i++){
   if(surf.getY(i)>.9)continue
   lowest=Math.min(lowest,position.getZ(i))
   rub=Math.max(rub,weather.getX(i)*(.1345-color.getY(i)))
   assert.equal(color.getX(i),color.getY(i),name+' facing tint')
   assert.equal(color.getX(i),color.getZ(i),name+' facing tint')
   if(!far)assert.ok(clothUV.getX(i)>0&&clothUV.getY(i)>0,name+' facing weave')
   count++
  }
  assert.ok(count>0,name+' missing facing')
  assert.ok(rub>.025,name+' regolith invisible against knee canvas')
  if(fallen){
   assert.ok(lowest>=-1e-6&&lowest<.0006,name+' bearing height '+lowest)
   clearance=Math.max(clearance,lowest)
  }
 }
}
for(const far of [false,true]){
 const root=suitModel({far})
 checkFacing(root,far,false)
 checkFacing(suitModel({far,fallen:true}),far,true)
 const links=Object.fromEntries(root.userData.links.map(link=>[link.name,link]))
 const {position,normal,color,dust,weather}=root.children[0].geometry.attributes
 const n=far?12:48
 function checkCut(name){
  const {first,end,matrix}=links[name],inv=matrix.clone().invert()
  const [,m]=cloth[name+'0']
  const rows=far?Math.ceil(m/5):m
  const after=first+6*n*rows
  assert.ok(after<=end,name)
  for(let i=first;i<after;i+=3){
   const col=Math.floor((i-first)/6)%n,u=2*Math.PI*(col+.5)/n
   out.set(Math.cos(u),Math.sin(u),0)
   a.fromBufferAttribute(position,i).applyMatrix4(inv)
   b.fromBufferAttribute(position,i+1).applyMatrix4(inv).sub(a)
   c.fromBufferAttribute(position,i+2).applyMatrix4(inv).sub(a)
   assert.ok(b.cross(c).dot(out)>0,name+' folded inside out '+i)
   checked++
  }
  // Every column is emitted as SW, SE, NE, SW, NE, NW.
  return {bottom:first,top:after-6*n+5}
 }
 for(const side of [-1,1]){
  const thigh=checkCut('thigh'+side),knee=checkCut('knee'+side),shin=checkCut('shin'+side)
  for(const grit of [0,.35,1]){
   soilSuit(root,grit)
   for(const [lo,hi] of [[shin,knee],[knee,thigh]])for(let k=0;k<n;k++){
    const i=lo.top+6*k,j=hi.bottom+6*k
    gap=Math.max(gap,delta(position,i,j))
    angle=Math.max(angle,a.fromBufferAttribute(normal,i).angleTo(b.fromBufferAttribute(normal,j)))
    coat=Math.max(coat,Math.abs(weather.getX(i)-weather.getX(j)))
    assert.ok(delta(color,i,j)<1e-6,'discontinuous leg colour')
    assert.ok(Math.abs(dust.getX(i)-dust.getX(j))<1e-6,'dust step at leg cut')
   }
  }
 }
}
assert.ok(gap<2e-7,'leg gap '+gap)
assert.ok(angle<2e-6,'leg normal discontinuity '+angle)
assert.ok(coat<=2/65535,'leg coverage discontinuity '+coat)
console.log('PASS continuous trousers',{faces:checked,gap,angle,coat,clearance})
