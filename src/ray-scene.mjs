import {Matrix4,Color} from 'three'
import {TRI,placeBox} from './ray-bvh.mjs'
import {WIDE} from './ray-wide.mjs'
import {makePart,movePart,paintPart} from './ray-part.mjs'

export const opaque=o=>{
 const m=Array.isArray(o.material)?o.material[0]:o.material
 return !!(o.isMesh&&o.geometry.attributes.position&&m?.visible!==false&&m?.isMeshStandardMaterial&&!m.transparent&&m.colorWrite!==false)
}
// Dust as it is drawn: the weathered coverage where that exists.
const coated=a=>a.weather??a.dust
const cover=a=>a.weather?Float32Array.from({length:a.weather.count},(_,i)=>a.weather.getX(i)):flat(a.dust)
function flat(a){
 if(!a)return null
 const length=a.count*a.itemSize
 if(a.isInterleavedBufferAttribute||a.normalized||!(a.array instanceof Float32Array))
  return Float32Array.from({length},(_,i)=>a.getComponent(i/a.itemSize|0,i%a.itemSize))
 // A moving stone tile can reserve more vertices than it currently draws.
 return length<a.array.length?a.array.subarray(0,length):a.array
}
function arraysOf(g,m){
 const a=g.attributes,c=new Color().copy(m.color)
 return {position:flat(a.position),index:g.index?.array??null,normal:flat(a.normal),
  color:m.vertexColors?flat(a.color):null,surf:flat(a.surf),dust:cover(a),
  clothLight:flat(a.clothLight),
  tint:[c.r,c.g,c.b],metal:m.metalness,rough:m.roughness,soil:!!m.userData.soil}
}
// Copies, so that handing them to the worker leaves three's own in place.
const copies=a=>Object.fromEntries(Object.entries(a).map(([k,v])=>[k,ArrayBuffer.isView(v)?v.slice():v]))

// The surfaces that three draws, as parts for the rays. A tree is built once
// in the worker. Moving vertices refit it, settling dust only repaints it.
export class Parts{
 constructor(source){
  this.records=new WeakMap();this.waiting=new Map();this.next=0;this.repainted=0
  if(source&&typeof Worker!=='undefined'){
   const url=URL.createObjectURL(new Blob([source],{type:'text/javascript'}))
   const received=({data:{id,part,error}})=>{
    const job=this.waiting.get(id);this.waiting.delete(id)
    if(!job)return
    if(error){console.warn('Ray tracing part:',error);job.record.part={size:0};return}
    // Every new part rebuilds the tree over all of them: take several at once.
    job.record.next={part,busy:false,old:job.position,next:null}
   }
   // A survey can take many frames to chart. Neither that nor the
   // stream of stone tiles may block a new equipment LOD. Otherwise
   // its face temporarily receives the shadow of the ground behind it.
   this.channel=name=>{
    const worker=new Worker(url)
    worker.onmessage=received
    worker.onerror=()=>{
     this[name]=false
     for(const [id,job] of this.waiting)if(job.worker===worker){
      this.records.delete(job.geometry);this.waiting.delete(id)
     }
    }
    return worker
   }
   this.worker=this.channel('worker')
  }
 }
 build(record,g,m){
  const a=arraysOf(g,m)
  Object.assign(record,{version:g.attributes.position.version,dust:coated(g.attributes)?.version??0,coat:coated(g.attributes),material:m,painted:performance.now()})
  if(!this.worker){Object.assign(record,{part:makePart(a),old:a.position.slice()});return}
  const worker=(g.attributes.bed?(this.stones??=this.channel('stones')):
   g.attributes.disturbed?(this.terrain??=this.channel('terrain')):null)||this.worker
  const c=copies(a),id=++this.next
  record.busy=true
  this.waiting.set(id,{record,worker,geometry:g,position:c.position.slice()})
  worker.postMessage({id,arrays:c},Object.values(c).filter(ArrayBuffer.isView).map(x=>x.buffer))
 }
 get(g,m){
  let r=this.records.get(g)
  if(!r){this.records.set(g,r={});this.build(r,g,m);return r.part??null}
  if(r.next&&(this.frame??0)%8===0)Object.assign(r,r.next)
  if(!r.part||r.busy||!r.part.size)return r.part??null
  const p=g.attributes.position
  if(r.version!==p.version){
   const a=arraysOf(g,m)
   const change=a.position.length===r.old.length?movePart(r.part,a,r.old):false
   if(change===false){this.build(r,g,m);return r.part}
   r.version=p.version
   if(change)(r.part.changes??=[]).push(change)
  }
  const coat=coated(g.attributes),dust=coat?.version??0
  if(r.dust!==dust||r.coat!==coat||r.material!==m){
   // At most one part a frame, and each no more than every two seconds.
   const now=performance.now()
   if(this.repainted!==this.frame&&now-r.painted>2000||r.material!==m){
    paintPart(r.part,arraysOf(g,m))
    ;(r.part.changes??=[]).push({triangles:[[0,r.part.size]],nodes:[]})
    r.dust=dust;r.coat=coat;r.material=m;r.painted=now;this.repainted=this.frame
   }
  }
  return r.part
 }
}

const CASTS=1,SOIL=2
export const INSTANCE=28
let stamp=0
const ids=new WeakMap()
// A number that stays with an object for as long as it exists.
const identity=o=>{if(!ids.has(o))ids.set(o,++stamp);return ids.get(o)}
// Keeps one slot per placed part between frames. Only what moved is
// transformed again, and only a new or departed part rebuilds the tree.
export class Placement{
 constructor(offset,parts){this.offset=offset;this.parts=parts;this.slots=new Map();this.frame=0;this.order=[];this.list=[]}
 update(scene){
  const now=++this.frame,m=new Matrix4(),local=new Matrix4()
  let added=false,moved=0,triangles=0,missing=0
  this.parts.frame=now
  const seen=[]
  scene.traverseVisible(o=>{
   if(!opaque(o))return
   const material=Array.isArray(o.material)?o.material[0]:o.material
   const tree=this.parts.get(o.geometry,material)
   if(!tree){missing++;return}
   if(!tree.size)return
   const count=o.isInstancedMesh?o.count:1,key=identity(o)
   const flags=(o.castShadow?CASTS:0)|(material.userData.soil?SOIL:0)
   let slots=this.slots.get(key)
   if(!slots)this.slots.set(key,slots=[])
   const still=o.isInstancedMesh&&slots.length===count&&slots.moves===o.instanceMatrix.version&&slots[0]&&slots[0].parent.equals(o.matrixWorld)
   slots.moves=o.isInstancedMesh?o.instanceMatrix.version:0
   for(let i=0;i<count;i++){
    let slot=slots[i]
    if(!slot){
     slot=slots[i]={id:(key*4096+i)%4294967291,matrix:new Matrix4(),parent:new Matrix4(),old:new Matrix4(),inverse:new Matrix4(),box:new Float64Array(6),seen:0,moving:0}
     slot.fresh=true
    }
    if(slot.seen!==now-1)added=true
    slot.seen=now
    if(slot.tree!==tree||slot.flags!==flags){slot.tree=tree;slot.flags=flags;slot.dirty=true;added=true}
    if(!still){
     if(o.isInstancedMesh){o.getMatrixAt(i,local);m.multiplyMatrices(o.matrixWorld,local)}
     else m.copy(o.matrixWorld)
    }
    if(slot.fresh||!still&&!m.equals(slot.matrix)){
     slot.old.copy(slot.fresh?m:slot.matrix)
     slot.matrix.copy(m);slot.parent.copy(o.matrixWorld)
     slot.solid=Math.abs(m.determinant())>1e-18
     if(slot.solid)slot.inverse.copy(m).invert()
     slot.dirty=true;slot.moving=now;moved++
     slot.fresh=false
    }else if(slot.moving===now-1){slot.old.copy(slot.matrix);slot.dirty=true}
    if(slot.solid===false)continue
    triangles+=tree.size
    seen.push(slot)
   }
  })
  if(seen.length!==this.list.length||added)added=true
  this.triangles=triangles
  return {list:seen,added,moved,missing}
 }
 // Boxes padded for the rounding of the matrix product and the store.
 static bounds(slot,out,o){
  const b=slot.box
  placeBox(slot.matrix.elements,slot.tree.lo,slot.tree.hi,b,0)
  for(let k=0;k<3;k++){
   const e=1e-5+2e-7*Math.max(Math.abs(b[k]),Math.abs(b[k+3]))
   out[o+k]=b[k]-e;out[o+k+3]=b[k+3]+e
  }
 }
 static write(slot,f,u,o,at,offset){
  const e=slot.inverse.elements,delta=scratch
  if(slot.moving===slot.seen)delta.multiplyMatrices(slot.old,slot.inverse)
  else delta.identity()
  const d=delta.elements
  for(let r=0;r<3;r++)for(let c=0;c<4;c++){f[o+4*r+c]=e[4*c+r];f[o+12+4*r+c]=d[4*c+r]}
  u[o+24]=offset+at.nodes;u[o+25]=at.triangles;u[o+26]=slot.flags;u[o+27]=slot.id
 }
}
const scratch=new Matrix4()
export {TRI,WIDE}
