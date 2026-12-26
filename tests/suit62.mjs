import assert from 'node:assert/strict'
import * as T from 'three'
import {suitModel,soilSuit} from '../src/suit-model.mjs'
import {residentView} from '../src/resident-view.mjs'
import {tapes} from '../src/suit-material.mjs'
import {init} from '../src/sim.mjs'
import {openSuit} from '../src/eva-physics.mjs'
import {opaque} from '../src/ray-scene.mjs'
import {inspect,tag} from '../src/selection.mjs'

const V=()=>new T.Vector3()
const close=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' vs '+b)
const origin=link=>V().setFromMatrixPosition(link.matrix)
function checkMesh(mesh){
 const {position,normal}=mesh.geometry.attributes
 assert.equal(position.count%3,0)
 for(const [k,attr] of Object.entries(mesh.geometry.attributes)){
  assert.equal(attr.count,position.count,k)
  assert.ok(attr.array.every(Number.isFinite),k)
 }
 const a=V(),b=V(),c=V(),v=V()
 for(let i=0;i<position.count;i+=3){
  a.fromBufferAttribute(position,i)
  b.fromBufferAttribute(position,i+1).sub(a)
  c.fromBufferAttribute(position,i+2).sub(a)
  b.cross(c)
  assert.ok(b.lengthSq()>1e-22,'degenerate face '+i/3)
  for(let j=i;j<i+3;j++){
   v.fromBufferAttribute(normal,j)
   close(v.length(),1,1e-4)
   assert.ok(v.dot(b)>0,'winding disagrees with normal '+j)
  }
 }
 return position.count/3
}

// A shared pivot alone does not prove the surfaces meet. Intersect
// actual triangle edges with the other member, in either direction.
function crosses(a,b){
 const {position:p}=a.geometry.attributes
 const ray=new T.Raycaster(),start=V(),end=V(),box=b.geometry.boundingBox
 for(let i=0;i<p.count;i+=3)for(let j=0;j<3;j++){
  start.fromBufferAttribute(p,i+j)
  end.fromBufferAttribute(p,i+(j+1)%3)
  ray.far=start.distanceTo(end)
  ray.set(start,end.sub(start).normalize())
  if(ray.ray.intersectsBox(box)&&ray.intersectObject(b,false).length)return true
 }
 return false
}
function joints(root,fallen){
 const links=root.userData.links,parts={},frames={}
 const {position:p}=root.children[0].geometry.attributes
 for(const link of links){
  const {name,parent,first,end,offset}=link
  if(parent)close(V().fromArray(offset).applyMatrix4(frames[parent].matrix).distanceTo(origin(link)),0)
  frames[name]=link
  if(first===end)continue
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(p.array.subarray(3*first,3*end),3))
  g.computeBoundingBox()
  parts[name]=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
 }
 const contact=(a,b)=>{
  const u=parts[a],v=parts[b]
  assert.ok(crosses(u,v)||crosses(v,u),a+' disconnected from '+b)
 }
 for(const k of ['pelvis','helmet','console','hatch'])contact('hut',k)
 contact('hatch','plss')
 for(const s of [-1,1]){
  for(const [top,chain] of [['hut',['shoulder','arm','elbow','forearm','hand']],['pelvis',['thigh','knee','shin','boot']]]){
   let prev=top
   for(const part of chain){contact(prev,part+s);prev=part+s}
  }
  const box=k=>parts[k+s].geometry.boundingBox
  close(box('boot').min.z,0)
  if(fallen)close(box('knee').min.z,0,.003)
  assert.ok(box('hand').min.z>0)
  const glove=parts['hand'+s],leg=parts['thigh'+s]
  assert.ok(!crosses(glove,leg)&&!crosses(leg,glove),'hand passes through thigh')
 }
 close(origin(frames.helmet).z,fallen?.65:1.57)
 if(root.children.length===2&&!fallen){
  // The clear pressure wall is separate even with the near shade down.
  // Trace the opaque rim, stowed shade and HUT from outside the head.
  const frame=frames.helmet,eye=origin(frame)
  const free=degrees=>{
   const a=degrees*Math.PI/180
   const d=V().set(0,Math.cos(a),Math.sin(a)).transformDirection(frame.matrix)
   const hits=new T.Raycaster(eye,d,.086,.5).intersectObjects([parts.helmet,parts.hut,parts.console],false)
   return !hits.length
  }
  let up=0,down=0
  while(up<90&&free(up+1))up++
  while(down<90&&free(-down-1))down++
  console.log('clear vertical aperture',-down,up)
  assert.ok(free(0)&&up+down>=120)
  const dome=root.children[1].geometry.clone().applyMatrix4(frame.matrix.clone().invert())
  // 84d batches both transparent layers. Measure only the inner wall.
  const box=new T.Box3(),{position,surf}=dome.attributes
  for(let i=0;i<position.count;i++)if(surf.getX(i)<.95)box.expandByPoint(V().fromBufferAttribute(position,i))
  const size=box.getSize(V())
  close(size.x,.254)
  close(size.z,.330)
 }
}

for(const far of [false,true])for(const fallen of [false,true])for(const visor of [false,true]){
 const root=suitModel({far,fallen,visor,tape:tapes[0]})
 const [body,glass]=root.children
 assert.ok(opaque(body)&&body.castShadow&&body.receiveShadow)
 assert.equal(root.children.length,far&&visor?1:2)
 if(glass)assert.ok(glass.material.transparent&&!glass.castShadow&&!opaque(glass))
 const count=root.children.map(checkMesh).reduce((a,b)=>a+b)
 console.log({far,fallen,visor,count})
 // 82 adds the solved outer cover, optical shell and finger caps. These
 // budgets include the stowed shade and the transparent pressure wall.
 assert.ok(count<=(far?12000:250000))
 close(new T.Box3().setFromObject(root,true).min.z,0)
 joints(root,fallen)
 const {dust,weather,surf,position:p}=body.geometry.attributes
 soilSuit(root,1)
 const full=dust.array.slice()
 const coated=weather.array.slice()
 assert.ok(full.some(x=>x>.55))
 soilSuit(root,.25)
 for(let i=0;i<full.length;i++){
  close(dust.getX(i),.25*full[i])
 }
 // The amount deposited is proportional to grit, while overlapping
 // grains obscure a decreasing fraction of the remaining clean cloth.
 soilSuit(root,.35)
 const mean={}
 for(const {name,first,end,matrix} of root.userData.links){
  const inverse=matrix.clone().invert(),point=V()
  // In 83 the old white boundary at the knee, wrist and pack bottom
  // has moved up the suit. Check the untouched ends in joint space,
  // even with the chest bent down towards the ground.
  const part=name.replace(/-?1$/,'')
  const limit={plss:.08,hut:.21,console:.04,forearm:-.012}[part]
  const lower=['boot','shin','knee'].includes(part)
  const exposed=['thigh','pelvis','hand'].includes(part)
  let sum=0
  for(let i=first;i<end;i++){
   const c=weather.getX(i)
   assert.ok(c>=0&&weather.array[i]<=coated[i])
   if(limit!==undefined){
    point.fromBufferAttribute(p,i).applyMatrix4(inverse)
    if(point.z>=limit){
     assert.equal(full[i],0)
     assert.equal(c,0)
    }
   }else if(lower){
    if(!fallen&&p.getZ(i)>.64)close(full[i],0)
   }else if(!exposed){
    assert.equal(full[i],0)
    assert.equal(c,0)
   }
   close(c,1-Math.exp(-4.7*.35*full[i]),.000009)
   sum+=c
   if(!far&&name.startsWith('thigh')&&surf.getY(i)>.9){
    point.fromBufferAttribute(p,i).applyMatrix4(inverse)
    // The race is now under the garment. Check every point along
    // the entire thigh against the new pattern allowance, including
    // its seam, and require actual clearance between the inner legs.
    const side=name==='thigh1'?1:-1
    // The 208 mm centres leave a few millimetres per inner panel.
    assert.ok(side*p.getX(i)>.001,'thigh crosses midline '+i)
    assert.ok(-side*point.x<.103&&Math.hypot(point.x,point.y)<.134,
      'thigh exceeds allowance '+name+' '+point.toArray())
   }
  }
  mean[name]=sum/(end-first)
 }
 for(const s of [-1,1]){
  const boot=mean['boot'+s],shin=mean['shin'+s],knee=mean['knee'+s]
  assert.ok(boot>.5&&boot>shin&&shin>knee&&knee>.1)
  assert.ok(mean['hand'+s]>.04&&mean['hand'+s]<.5)
 }
 assert.ok(mean.plss>.002&&mean.plss<.35)
 soilSuit(root,0)
 assert.ok(dust.array.every(x=>x===0))
 assert.ok(weather.array.every(x=>x===0))
}

// Render-state changes and the LOD cache never enter the save.
const w=init(),scene=new T.Scene(),render=residentView(scene,new T.MeshStandardMaterial())
const e={person:1,phase:'outside',suit:openSuit(),x:1,y:2,z:3,move:{x:0,y:1}}
Object.assign(w.crew,{enabled:true,people:[{id:1,health:'well'}],eva:e})
for(const [distance,visor,fallen,first] of [[2,true,false,false],[2,false,false,false],[23,true,true,false],[2,true,false,true],[2,true,false,false]]){
 Object.assign(e,{visor,fallen})
 e.suit.grit+=.1
 const save=JSON.stringify(w)
 render(w,{x:1,y:distance+2,z:4},()=>3,first)
 scene.updateMatrixWorld()
 assert.equal(JSON.stringify(w),save)
 const visible=scene.children.filter(o=>o.visible)
 assert.equal(visible.length,first?0:1)
 if(!first){
  const solid=visible[0].children[0]
  assert.ok(solid.castShadow&&solid.receiveShadow)
  assert.equal(solid.geometry.attributes.position.count/3<=12000,distance>10)
 }
}
const instrument=tag(new T.Mesh(new T.BoxGeometry(.5,.2,.5),new T.MeshStandardMaterial()),'equipment','test')
instrument.position.set(1,1,4.2)
scene.add(instrument)
scene.updateMatrixWorld()
const ray=new T.Raycaster(V().set(1,4,4.2),V().set(0,-1,0))
assert.equal(inspect(ray,scene).id,'test')
console.log('PASS EVA surfaces, centres, contacts, dust, shadow flags, LOD and save invariance')
