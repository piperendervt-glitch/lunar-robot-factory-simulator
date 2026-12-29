// Both visits share the same cut. Test the actual index ranges after
// compaction, including the old caster and the neck backing triangles.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {suitFit} from '../src/suit-model.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {ownSuit} from '../src/trial-suit.mjs'

const session=new EventTarget(),suit=ownSuit(),room=ownSuit()
const [mesh]=suit.root.children,{geometry:screen,material:flat,skeleton}=mesh
const [xr]=suit.root.userData.visitGeometry(session)
assert.equal(room.root.userData.visitGeometry(session)[0],xr)
assert.equal(mesh.geometry,screen)
const [left,body,right]=xr.userData.ranges,[a,b,c]=screen.userData.ranges
const {shadowStart}=xr.userData
assert.equal(a+b+c,7130*3)
assert.equal(left,right)
assert.equal(left+right-a-c,37792*3)
assert.equal(body-b,27172*3)
assert.equal(shadowStart,left+body+right)
assert.equal(xr.index.count-shadowStart,screen.index.count)

function sameVertex(i,j){
 for(const key of ['position','skinIndex','skinWeight','lining']){
  const v=xr.attributes[key],w=screen.attributes[key]
  for(let k=0;k<v.itemSize;k++)
   assert.equal(v.array[v.itemSize*i+k],w.array[w.itemSize*j+k])
 }
}
for(let i=0;i<screen.index.count;i++)sameVertex(xr.index.array[shadowStart+i],screen.index.array[i])
for(let i=1;i<=14*3;i++)sameVertex(xr.index.array[left+body-i],screen.index.array[a+b-i])

let prepared=0
const install=o=>{
 assert.equal(o,mesh)
 assert.notEqual(o.material,flat)
 assert.equal(o.material.userData.liningOffset,flat.userData.liningOffset)
 assert.equal(o.material.transparent,false)
 assert.equal(o.material.depthWrite,true)
 prepared++
}
const pose=suitGait({},{x:0,y:0,z:0,time:0,yaw:0,ground:()=>0},suitFit)
const eye=new Vector3(0,0,1.57)
for(const grip of [[.23,.68,-.2],[.10,.3,-.05],[.11,.19,-.33],[.32,.15,-.69],null,[.1,.12,-.05]]){
 const hand=s=>grip&&eye.clone().add(new Vector3(grip[0]*s,grip[1],grip[2]))
 const frame={eye,pose,left:hand(-1),right:hand(1),headset:true}
 suit.light(true,install)
 suit.wear(frame)
 assert.equal(mesh.skeleton,skeleton)
 assert.equal(mesh.geometry,xr)
 assert.equal(frame.display,null)
 assert.equal(frame.caster,mesh)
 assert.ok(mesh.userData.palmShift.distanceTo(mesh.material.userData.liningOffset.value.clone().multiplyScalar(128/255))<1e-9)
 const centre=new Vector3().setFromMatrixPosition(suit.root.userData.links.find(l=>l.name==='helmet').matrix)
 centre.add(mesh.material.userData.liningOffset.value)
 assert.ok(mesh.material.userData.head.value.distanceTo(centre)<1e-9)
 const near=grip&&grip[1]<.13
 const expected={start:near?left:0,count:near?body:shadowStart}
 assert.deepEqual(xr.drawRange,expected)
 mesh.onBeforeShadow()
 assert.equal(xr.drawRange.start,shadowStart)
 mesh.onAfterShadow()
 assert.deepEqual(xr.drawRange,expected)
}
assert.equal(prepared,1)
session.dispatchEvent(new Event('end'))
suit.light(false,install)
suit.wear({eye,pose,headset:false})
assert.equal(mesh.geometry,screen)
assert.equal(mesh.material,flat)
assert.equal(flat.userData.room,undefined)
console.log('PASS P6 · XR glove, cuff, boot, exact coarse caster and collar, monitor restore')
