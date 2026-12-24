import {buildTree} from './ray-bvh.mjs'
import {Parts,Placement,WIDE,TRI,INSTANCE} from './ray-scene.mjs'
import {widen,refitWide} from './ray-wide.mjs'
import {traversal} from './ray-kernel.mjs'

// Room for the instance tree at the start of the node buffer, so that it
// can be rebuilt without moving the trees of the parts.
const TOP=8192

export async function rayDevice(){
 const adapter=await globalThis.navigator?.gpu?.requestAdapter()
 if(!adapter)return null
 const size=Math.min(adapter.limits.maxBufferSize,1<<30),bind=Math.min(adapter.limits.maxStorageBufferBindingSize,1<<30)
 const timed=adapter.features.has('timestamp-query')
 return adapter.requestDevice({requiredFeatures:timed?['timestamp-query']:[],
  requiredLimits:{maxBufferSize:size,maxStorageBufferBindingSize:bind}})
}

// Ranges of one growing buffer, handed out to the parts.
class Store{
 constructor(device,stride,reserve){this.device=device;this.stride=stride;this.reserve=reserve;this.end=reserve;this.free=[]}
 take(n){
  const i=this.free.findIndex(([a,b])=>b-a>=n)
  if(i>=0){const [a,b]=this.free[i];if(b-a===n)this.free.splice(i,1);else this.free[i][0]+=n;return a}
  const at=this.end;this.end+=n
  return at
 }
 give(at,n){this.free.push([at,at+n])}
 // True if the buffer was replaced. Its contents move along on the GPU.
 fit(){
  const need=this.stride*this.end
  if(this.buffer&&this.buffer.size>=need)return false
  const old=this.buffer,size=Math.min(this.device.limits.maxStorageBufferBindingSize,Math.ceil(1.25*need/256)*256)
  if(size<need)throw Error('Scene too large to trace')
  this.buffer=this.device.createBuffer({size,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST|GPUBufferUsage.COPY_SRC})
  if(old){
   const e=this.device.createCommandEncoder();e.copyBufferToBuffer(old,0,this.buffer,0,old.size);this.device.queue.submit([e.finish()])
   old.destroy()
  }
  return true
 }
 write(at,data,from=0,count=data.length/(this.stride/4)){this.device.queue.writeBuffer(this.buffer,this.stride*at,data,from*this.stride/4,count*this.stride/4)}
}

export class RayScene{
 constructor(device,source){
  this.device=device;this.place=new Placement(0,new Parts(source));this.slots=new Map()
  this.nodeStore=new Store(device,4*WIDE,TOP);this.triStore=new Store(device,4*TRI,0)
  this.complete=false
 }
 get nodes(){return this.nodeStore.buffer}
 get tris(){return this.triStore.buffer}
 update(scene){
  const {device,place,slots}=this,t0=performance.now()
  const {list,added,moved,missing}=place.update(scene),frame=place.frame
  if(!missing&&list.length)this.complete=true
  if(!list.length)return
  let uploaded=0,depth=0
  if(added||!this.top){
   place.list=list
   const fresh=[]
   for(const {tree} of list){
    let slot=slots.get(tree)
    if(!slot){slots.set(tree,slot={nodes:this.nodeStore.take(tree.count),triangles:this.triStore.take(tree.size)});fresh.push(tree)}
    slot.used=frame
   }
   for(const [tree,slot] of slots)if(slot.used!==frame){
    this.nodeStore.give(slot.nodes,tree.count);this.triStore.give(slot.triangles,tree.size);slots.delete(tree)
   }
   this.nodeStore.fit();this.triStore.fit()
   for(const tree of fresh){
    const slot=slots.get(tree)
    this.nodeStore.write(slot.nodes,tree.nodes);this.triStore.write(slot.triangles,tree.triangles)
    tree.changes=null;uploaded+=tree.size
   }
   const boxes=this.boxes=new Float32Array(6*list.length)
   list.forEach((slot,i)=>Placement.bounds(slot,boxes,6*i))
   this.top=buildTree(boxes,1)
   this.f=new Float32Array(INSTANCE*list.length);this.u=new Uint32Array(this.f.buffer)
   if(!this.instances||this.instances.size<this.f.byteLength){
    this.instances?.destroy()
    this.instances=device.createBuffer({size:Math.ceil(this.f.byteLength*1.5/112)*112,usage:GPUBufferUsage.STORAGE|GPUBufferUsage.COPY_DST})
   }
   this.branch()
  }
  let reshaped=false
  for(const [tree,slot] of slots)if(tree.changes){
   for(const {triangles,nodes} of tree.changes){
    for(const [a,b] of triangles){this.triStore.write(slot.triangles+a,tree.triangles,a,b-a);uploaded+=b-a}
    for(const [a,b] of nodes)this.nodeStore.write(slot.nodes+a,tree.nodes,a,b-a)
    if(nodes.length)tree.reshaped=frame
   }
   tree.changes=null;reshaped=true
  }
  if(!added){
   const changed=[]
   for(const [i,slot] of list.entries()){
    const grown=slot.tree.reshaped===frame
    if(!slot.dirty&&!grown)continue
    if(slot.moving===slot.seen||grown){Placement.bounds(slot,this.boxes,6*i);changed.push(this.wide.home[slot.at])}
    if(slot.dirty)this.instance(slot)
    slot.dirty=false
   }
   if(changed.length)this.follow(changed)
  }
  let unique=0
  for(const tree of slots.keys()){unique+=tree.size;depth=Math.max(depth,tree.depth)}
  this.stats={instances:list.length,parts:slots.size,unique,placed:place.triangles,depth:[this.top.depth,depth],
   bytes:4*WIDE*this.nodeStore.end+4*TRI*this.triStore.end+this.f.byteLength,moved,added,missing,uploaded,ms:performance.now()-t0}
 }
 instance(slot){
  const o=INSTANCE*slot.at
  Placement.write(slot,this.f,this.u,o,this.slots.get(slot.tree),0)
  this.device.queue.writeBuffer(this.instances,4*o,this.f,o,INSTANCE)
 }
 // Eight-wide tree over the instances, and their order in its leaves.
 branch(){
  const {list}=this.place
  this.wide=widen(this.top)
  if(this.wide.count>TOP)throw Error('Too many instances')
  this.nodeStore.write(0,this.wide.nodes)
  this.wide.order.forEach((k,i)=>{
   const slot=list[this.top.order[k]]
   slot.at=i;slot.dirty=false
   Placement.write(slot,this.f,this.u,INSTANCE*i,this.slots.get(slot.tree),0)
  })
  this.device.queue.writeBuffer(this.instances,0,this.f)
 }
 // The same tree around the parts that moved, until one comes or goes.
 follow(homes){
  const {boxes,top,wide}=this
  refitWide(wide,(i,out)=>{const o=6*top.order[wide.order[i]];for(let k=0;k<6;k++)out[k]=boxes[o+k]},homes)
  this.nodeStore.write(0,wide.nodes)
 }
 entries(){return [this.nodes,this.tris,this.instances].map((buffer,binding)=>({binding,resource:{buffer}}))}
}

// Timing and correctness probe, for the QA page only.
export async function probe(device,rays,{camera,sun,width,height,kind,stats=false,repeat=8}){
 const names={primary:0,shadow:1,diffuse:2,mirror:3,colour:4}
 const code=traversal(0,stats)+`
struct View{eye:vec4f,right:vec4f,up:vec4f,ahead:vec4f,sun:vec4f,size:vec4u}
@group(1) @binding(0) var<uniform> view:View;
@group(1) @binding(1) var<storage,read_write> out:array<vec4f>;
fn hash(p:vec3u)->vec2f{
 var v=p*1664525u+1013904223u;
 v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 v^=v>>vec3u(16u);
 v.x+=v.y*v.z;v.y+=v.z*v.x;
 return vec2f(v.xy>>vec2u(8u))/16777216.;
}
fn around(n:vec3f,r:vec2f)->vec3f{
 // Cosine distribution: the unit sphere resting on the surface.
 let z=2.*r.x-1.;let a=6.2831853*r.y;let k=sqrt(max(0.,1.-z*z));
 return normalize(n+.9999*vec3f(k*cos(a),k*sin(a),z));
}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) g:vec3u){
 let size=view.size.xy;
 if(any(g.xy>=size)){return;}
 let q=2.*(vec2f(g.xy)+.5)/vec2f(size)-1.;
 let dir=normalize(view.ahead.xyz+q.x*view.right.xyz-q.y*view.up.xyz);
 let i=g.y*size.x+g.x;
 let kind=${names[kind]}u;
 var h=trace(view.eye.xyz,dir,.047,1e6,0u);
 if(kind==0u||h.inst==NONE){out[i]=vec4f(select(h.t,-1.,h.inst==NONE),bitcast<f32>(h.steps),bitcast<f32>(h.tri),bitcast<f32>(h.inst));return;}
 let s=surfaceAt(h,dir);
 let p=view.eye.xyz+h.t*dir+s.normal*(.0005+2e-6*h.t);
 let r=hash(vec3u(g.xy,view.size.z));
 var second=view.sun.xyz;
 if(kind==2u){second=around(s.normal,r);}
 if(kind==3u){second=reflect(dir,s.normal);}
 var k=Hit(-1.,0.,0.,NONE,NONE,0u);
 if(kind==1u||kind==4u){if(blocked(p,second)){k.t=1.;k.inst=0u;}}
 else{k=trace(p,second,0.,1e6,0u);}
 if(kind==4u){out[i]=vec4f(s.colour*(select(0.,max(0.,dot(s.normal,second)),k.inst==NONE)+.05),1.);return;}
 out[i]=vec4f(select(k.t,-1.,k.inst==NONE),bitcast<f32>(k.steps),bitcast<f32>(k.tri),bitcast<f32>(k.inst));
}`
 const module=device.createShaderModule({code})
 const info=await module.getCompilationInfo()
 if(info.messages.some(m=>m.type==='error'))throw Error(info.messages.map(m=>m.lineNum+': '+m.message).join('\n'))
 const pipeline=await device.createComputePipelineAsync({layout:'auto',compute:{module,entryPoint:'main'}})
 const e=camera.matrixWorld.elements,tan=Math.tan(camera.fov*Math.PI/360),view=new Float32Array(24)
 view.set([e[12],e[13],e[14],0],0)
 view.set([e[0],e[1],e[2]].map(x=>x*tan*camera.aspect),4)
 view.set([e[4],e[5],e[6]].map(x=>x*tan),8)
 view.set([-e[8],-e[9],-e[10]],12);view.set(sun,16)
 new Uint32Array(view.buffer).set([width,height,1],20)
 const {STORAGE,COPY_SRC,COPY_DST,UNIFORM,MAP_READ,QUERY_RESOLVE}=GPUBufferUsage
 const uniform=device.createBuffer({size:96,usage:UNIFORM|COPY_DST});device.queue.writeBuffer(uniform,0,view)
 const out=device.createBuffer({size:16*width*height,usage:STORAGE|COPY_SRC})
 const read=device.createBuffer({size:16*width*height,usage:MAP_READ|COPY_DST})
 const set=device.createQuerySet({type:'timestamp',count:2*repeat}),resolved=device.createBuffer({size:16*repeat,usage:QUERY_RESOLVE|COPY_SRC})
 const times=device.createBuffer({size:16*repeat,usage:MAP_READ|COPY_DST})
 const a=device.createBindGroup({layout:pipeline.getBindGroupLayout(0),entries:rays.entries().slice(0,3)})
 const b=device.createBindGroup({layout:pipeline.getBindGroupLayout(1),entries:[{binding:0,resource:{buffer:uniform}},{binding:1,resource:{buffer:out}}]})
 for(let i=0;i<repeat;i++){
  const encoder=device.createCommandEncoder()
  const pass=encoder.beginComputePass({timestampWrites:{querySet:set,beginningOfPassWriteIndex:2*i,endOfPassWriteIndex:2*i+1}})
  pass.setPipeline(pipeline);pass.setBindGroup(0,a);pass.setBindGroup(1,b)
  pass.dispatchWorkgroups(Math.ceil(width/8),Math.ceil(height/8));pass.end()
  if(i===repeat-1){encoder.resolveQuerySet(set,0,2*repeat,resolved,0);encoder.copyBufferToBuffer(resolved,0,times,0,16*repeat);encoder.copyBufferToBuffer(out,0,read,0,out.size)}
  device.queue.submit([encoder.finish()])
 }
 await Promise.all([read.mapAsync(GPUMapMode.READ),times.mapAsync(GPUMapMode.READ)])
 const data=new Float32Array(read.getMappedRange().slice(0)),stamp=new BigUint64Array(times.getMappedRange().slice(0))
 const ms=Array.from({length:repeat},(_,i)=>Number(stamp[2*i+1]-stamp[2*i])/1e6)
 for(const x of [uniform,out,read,resolved,times,set])x.destroy()
 return {data,ms}
}
