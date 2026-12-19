import assert from 'node:assert/strict'
import * as T from 'three'
import {pack} from '../src/assemblies.mjs'
import {plant} from '../src/hardware.mjs'
import {metalWorks,bedJob} from '../src/metal-view.mjs'
import {iceLighting,opticalTracker,planarReflection} from '../src/optical-view.mjs'
import {metalState} from '../src/metallurgy.mjs'
import {metalSockets,envelope} from '../src/selection.mjs'
import {memberKey,stays} from '../src/masonry-view.mjs'

const add=(parent,o,x=0,y=0,z=0)=>{
 parent.add(o)
 o.position.set(x,y,z)
 return o
}
const near=(v,q)=>assert.ok(Math.abs(v-q)<1e-6,v+' != '+q)
const group3=(parent,...p)=>add(parent,new T.Group(),...p)
const metal=new T.MeshStandardMaterial()
const make=(parent,fn,...p)=>add(parent,new T.Mesh(pack(fn),metal),...p)
const up=new T.Vector3(0,0,1)
const faceNormal=(o,n)=>o.quaternion.setFromUnitVectors(up,n)
const base=new T.Group(),api={base,group3,add,make,faceNormal}
for(const k of ['pv','reflector','insulation']){
 const kit=pack(()=>plant(k)),box=new T.Box3().setFromBufferAttribute(kit.attributes.position)
 assert.ok(box.max.x<.5&&box.min.z>=0&&box.max.z<=.3)
 assert.equal(bedJob([{p:1},{p:1,k}]),undefined)
 const b=envelope({k,x:1,y:1,z:1,h:1})
 if(k==='insulation'){
  near(b.h,.3)
  continue
 }
 const rig=opticalTracker(base,k,api),normal=new T.Vector3(1,0,0)
 const samples=[]
 for(const f of [0,.12,.34,.5,.62,.86,.98,1]){
  rig.pose(f,normal,{})
  samples.push(rig.face.instanceMatrix.array.slice())
  assert.equal(rig.face.count,k==='pv'?24:9)
  assert.ok(samples.at(-1).every(Number.isFinite))
 }
 near(rig.hub.position.z,1.94)
 base.updateMatrixWorld()
 const extent=new T.Box3().setFromObject(rig.face).getSize(new T.Vector3())
 near(extent.x,0)
 assert.ok(extent.y>1.97&&extent.y<b.depth&&extent.z>b.width-.08&&extent.z<b.width)
 for(const [i,f] of [1,.98,.86,.62,.5,.34,.12,0].entries()){
  rig.pose(f,normal,{plantDust:[Math.log(2)]})
  assert.deepEqual(rig.face.instanceMatrix.array,samples[samples.length-1-i])
  near(rig.face.material.userData.optics.transmission22.value,.5)
 }
 base.updateMatrixWorld()
 assert.ok(new T.Box3().setFromObject(rig.face).max.z<.75)
 rig.dispose()
 assert.equal(base.children.length,0)
}
const tie={h:1,shape:'frame',faces:[1],tie:true,localTie:true}
const fibre={...tie,fiberTie:true}
assert.notEqual(memberKey(tie),memberKey(fibre))
assert.ok(pack(()=>stays(fibre,1)).attributes.position.count>pack(()=>stays(tie,1)).attributes.position.count)

const factory=metalWorks(api),m=metalState()
const w={metal:m,equipment:{glassworks:1,coater:1},rovers:[]}
const fixture=id=>base.children.find(o=>o.isGroup&&o.userData.selection?.id===id)
const visible=group=>{
 const a=[]
 group.traverseVisible(o=>a.push(o))
 return a
}
factory(w,true,0,[])
for(const id of ['glassworks','coater'])near(fixture(id).position.x,metalSockets[id][0])
m.glassT=1493
m.job={id:'glass',stage:'form',p:.25,transmission:.86}
const copy=structuredClone(w)
factory(w,true,.3,[])
assert.deepEqual(w,copy)
const pouring=visible(fixture('glassworks')).find(o=>o.geometry?.parameters?.height===1)
assert.ok(pouring&&pouring.scale.y>0)
factory(w,true,0,[])
assert.ok(!pouring.visible)
m.job={id:'fiber',stage:'draw',p:.48}
factory(w,true,1,[])
const drawn=visible(fixture('glassworks')).filter(o=>o.geometry?.parameters?.height===1)
assert.equal(drawn.length,23)
const previous=drawn.map(o=>o.position.clone())
factory(w,true,0,[])
assert.deepEqual(drawn.map(o=>o.position),previous)
m.job={id:'pv',stage:'coat',p:.5}
factory(w,true,3,[])
const face=visible(fixture('coater')).find(o=>o.material?.userData.optics)
near(face.scale.x,.5)
near(face.geometry.attributes.uv.getX(1),.5)
const hot=visible(fixture('coater')).find(o=>o.isPointLight)
assert.ok(hot.intensity>0)
factory(w,true,0,[])
near(hot.intensity,0)
near(face.scale.x,.5)
factory(w,false,0,[])
assert.equal(visible(base).length,1)

// No secondary pass at low detail. Shed trackers illuminate nothing.
planarReflection({},[])([{}],null,null,null,{density:0})
const deck=new T.Group(),light=iceLighting(deck)
light.reset()
light.render({shadow:2})
assert.equal(deck.children.length,0)
light.collect({position:new T.Vector3(3,0,1)},[28,-42,-2],.2)
light.collect({position:new T.Vector3(6,0,1)},[28,-42,-2],.4)
light.render({shadow:2})
const spot=deck.children.find(o=>o.isSpotLight)
near(spot.position.x,5)
near(spot.position.z,2.94)
assert.ok(spot.intensity>0&&spot.castShadow)
light.reset()
light.render({shadow:2})
assert.equal(spot.visible,false)
console.log('PASS  Glass casting, fibre feed, coating, deployment and ice light')
