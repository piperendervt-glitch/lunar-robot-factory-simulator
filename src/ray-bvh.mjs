// Two-level bounding volume hierarchy for the compute ray tracer. A tree
// per geometry (object space, built once) and a small tree over the placed
// instances (world space, rebuilt whenever something moves).
//
// Both use one 64-byte node with the boxes of its two children:
//  0..2 left min    3  left reference
//  4..6 left max    7  right reference
//  8..10 right min 11  left count
// 12..14 right max 15  right count
// A count of zero means that the reference is an interior node. Otherwise
// it is the first triangle (or instance) and the number of them.
export const NODE=16,TRI=16,MAX_LEAF=3,BINS=16
const COST_NODE=1,COST_TRI=1.15

const area=(b,o)=>{
 const x=b[o+3]-b[o],y=b[o+4]-b[o+1],z=b[o+5]-b[o+2]
 return x<0?0:x*y+y*z+z*x
}
const empty=(b,o)=>{b[o]=b[o+1]=b[o+2]=Infinity;b[o+3]=b[o+4]=b[o+5]=-Infinity}
const join=(b,o,s,q)=>{
 for(let k=0;k<3;k++){
  if(s[q+k]<b[o+k])b[o+k]=s[q+k]
  if(s[q+k+3]>b[o+k+3])b[o+k+3]=s[q+k+3]
 }
}

// boxes: six floats per primitive (min, max). Returns the packed nodes, the
// primitive order, and the SAH cost relative to testing one box.
export function buildTree(boxes,maxLeaf=MAX_LEAF){
 const n=boxes.length/6
 const order=new Uint32Array(n)
 for(let i=0;i<n;i++)order[i]=i
 const capacity=Math.max(1,n)
 const f=new Float32Array(NODE*capacity),u=new Uint32Array(f.buffer)
 let used=0,cost=0,depth=0
 const root=new Float64Array(6);empty(root,0)
 for(let i=0;i<n;i++)join(root,0,boxes,6*i)
 const total=Math.max(1e-30,area(root,0))
 const bin=new Float64Array(6*BINS),count=new Uint32Array(BINS)
 const sweep=new Float64Array(BINS),running=new Float64Array(6)
 const bounds=(from,to,out)=>{empty(out,0);for(let i=from;i<to;i++)join(out,0,boxes,6*order[i])}
 // Returns the split position, or -1 for a leaf.
 function split(from,to,box){
  const size=to-from
  if(size<=1)return -1
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
  for(let i=from;i<to;i++){
   const q=6*order[i]
   for(let k=0;k<3;k++){
    const c=boxes[q+k]+boxes[q+k+3]
    if(c<lo[k])lo[k]=c
    if(c>hi[k])hi[k]=c
   }
  }
  let best=size<=maxLeaf?COST_TRI*size:Infinity,axis=-1,edge=0
  const outer=Math.max(1e-30,area(box,0))
  for(let k=0;k<3;k++){
   const extent=hi[k]-lo[k]
   if(!(extent>0))continue
   const scale=BINS/extent*(1-1e-6)
   for(let j=0;j<BINS;j++){empty(bin,6*j);count[j]=0}
   for(let i=from;i<to;i++){
    const q=6*order[i],j=Math.min(BINS-1,Math.max(0,(boxes[q+k]+boxes[q+k+3]-lo[k])*scale|0))
    count[j]++;join(bin,6*j,boxes,q)
   }
   empty(running,0)
   let above=0
   for(let j=BINS-1;j>0;j--){
    join(running,0,bin,6*j);above+=count[j]
    sweep[j]=above*area(running,0)
   }
   empty(running,0)
   let below=0
   for(let j=0;j<BINS-1;j++){
    join(running,0,bin,6*j);below+=count[j]
    if(!below||below===size)continue
    const c=COST_NODE+COST_TRI*(below*area(running,0)+sweep[j+1])/outer
    if(c<best){best=c;axis=k;edge=j}
   }
  }
  if(axis<0){
   // Coincident centroids: halve the list, they cannot be separated.
   return size<=maxLeaf?-1:from+to>>1
  }
  const scale=BINS/(hi[axis]-lo[axis])*(1-1e-6)
  let a=from,b=to-1
  while(a<=b){
   const q=6*order[a],j=Math.min(BINS-1,Math.max(0,(boxes[q+axis]+boxes[q+axis+3]-lo[axis])*scale|0))
   if(j<=edge)a++
   else{const t=order[a];order[a]=order[b];order[b--]=t}
  }
  return a===from||a===to?from+to>>1:a
 }
 // A point no ray reaches. The slab test sorts its bounds, so an inverted
 // box would be taken for a real one.
 const absent=o=>{for(const k of [0,1,2,4,5,6])f[o+k]=1e37}
 const write=(node,side,box,ref,leaf)=>{
  const o=NODE*node+8*side
  // Every bound is one of the single-precision inputs, so this is exact.
  for(let k=0;k<3;k++){f[o+k]=box[k];f[o+k+4]=box[k+3]}
  u[NODE*node+3+4*side]=ref
  u[NODE*node+11+4*side]=leaf
 }
 // Explicit stack: [from, to, parent, side, level], depth first so that a
 // left child directly follows its parent in memory.
 const box=new Float64Array(6)
 if(!n){absent(0);absent(8);return {nodes:f,order,cost:0,depth:0,count:1}}
 const work=[[0,n,-1,0,1]]
 while(work.length){
  const [from,to,parent,side,level]=work.pop()
  bounds(from,to,box)
  const at=split(from,to,box)
  if(at<0&&parent>=0){
   cost+=COST_TRI*(to-from)*area(box,0)/total
   write(parent,side,box,from,to-from)
   continue
  }
  const node=used++
  depth=Math.max(depth,level)
  cost+=COST_NODE*area(box,0)/total
  if(parent>=0)write(parent,side,box,node,0)
  if(at<0){
   // The whole tree is one leaf.
   write(node,0,box,from,to-from)
   absent(NODE*node+8)
   u[NODE*node+15]=1
   continue
  }
  work.push([at,to,node,1,level+1],[from,at,node,0,level+1])
 }
 return {nodes:f.slice(0,NODE*used),order,cost,depth,count:used}
}

// New boxes for the same primitives. Children always follow their parent,
// so one backward pass is enough.
export function refit(tree,boxes){
 const {nodes:f,order}=tree,u=new Uint32Array(f.buffer,f.byteOffset,f.length)
 for(let node=tree.count-1;node>=0;node--)for(let side=0;side<2;side++){
  const o=NODE*node+8*side,ref=u[NODE*node+3+4*side],n=u[NODE*node+11+4*side]
  if(f[o]===Math.fround(1e37))continue
  for(let k=0;k<3;k++){
   let a=Infinity,b=-Infinity
   if(n)for(let i=ref;i<ref+n;i++){a=Math.min(a,boxes[6*order[i]+k]);b=Math.max(b,boxes[6*order[i]+k+3])}
   else for(const c of [0,8])if(f[NODE*ref+c]!==Math.fround(1e37)){a=Math.min(a,f[NODE*ref+c+k]);b=Math.max(b,f[NODE*ref+c+k+4])}
   f[o+k]=a;f[o+k+4]=b
  }
 }
}

// Sixteen floats per triangle: a corner and two edges, with the packed
// material in the spare lanes, then the three corner normals.
//  3  colour, three linear 10-bit channels
//  7  metalness, roughness, emission in 8 bits each, flags above
// 11  source triangle, for picking and for the tests
// 12..14 octahedral normals, two signed 16-bit numbers each
const snorm=x=>Math.round(32767*Math.max(-1,Math.min(1,x)))&0xffff
export function packNormal(x,y,z){
 const l=Math.abs(x)+Math.abs(y)+Math.abs(z)||1
 let a=x/l,b=y/l
 if(z<0){const t=a;a=(1-Math.abs(b))*(t<0?-1:1);b=(1-Math.abs(t))*(b<0?-1:1)}
 return (snorm(a)|snorm(b)<<16)>>>0
}
export function triangleTree(position,index,material,normal){
 const n=(index?index.length:position.length/3)/3|0
 const boxes=new Float32Array(6*n)
 const at=i=>3*(index?index[i]:i)
 for(let i=0;i<n;i++)for(let k=0;k<3;k++){
  const a=position[at(3*i)+k],b=position[at(3*i+1)+k],c=position[at(3*i+2)+k]
  boxes[6*i+k]=Math.min(a,b,c);boxes[6*i+k+3]=Math.max(a,b,c)
 }
 const tree=buildTree(boxes)
 const f=new Float32Array(TRI*n),u=new Uint32Array(f.buffer)
 for(let i=0;i<n;i++){
  const t=tree.order[i],o=TRI*i,a=at(3*t),b=at(3*t+1),c=at(3*t+2)
  for(let k=0;k<3;k++){
   f[o+k]=position[a+k]
   f[o+k+4]=position[b+k]-position[a+k]
   f[o+k+8]=position[c+k]-position[a+k]
  }
  const [tint,surface]=material?material(index?index[3*t]:3*t):[0x3fffffff,0xff00]
  u[o+3]=tint;u[o+7]=surface;u[o+11]=t
  if(normal)[a,b,c].forEach((q,k)=>{u[o+12+k]=packNormal(normal[q],normal[q+1],normal[q+2])})
  else{
   const [x,y,z]=[f[o+5]*f[o+10]-f[o+6]*f[o+9],f[o+6]*f[o+8]-f[o+4]*f[o+10],f[o+4]*f[o+9]-f[o+5]*f[o+8]]
   u[o+12]=u[o+13]=u[o+14]=packNormal(x,y,z)
  }
 }
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity]
 for(let i=0;i<n;i++)for(let k=0;k<3;k++){
  if(boxes[6*i+k]<lo[k])lo[k]=boxes[6*i+k]
  if(boxes[6*i+k+3]>hi[k])hi[k]=boxes[6*i+k+3]
 }
 return {...tree,triangles:f,size:n,lo,hi}
}

// World box of an object-space box under a column-major 4x4 matrix.
export function placeBox(m,lo,hi,out,o){
 for(let k=0;k<3;k++){
  let a=m[12+k],b=a
  for(let j=0;j<3;j++){
   const p=m[4*j+k]*lo[j],q=m[4*j+k]*hi[j]
   if(p<q){a+=p;b+=q}else{a+=q;b+=p}
  }
  out[o+k]=a;out[o+k+3]=b
 }
}

// Reference traversal. The tests compare it with every triangle, and the
// shader with it, so all three must agree on hits and misses.
export function intersectTriangle(f,o,ox,oy,oz,dx,dy,dz,tMin,tMax){
 const ax=f[o+4],ay=f[o+5],az=f[o+6],bx=f[o+8],by=f[o+9],bz=f[o+10]
 const px=dy*bz-dz*by,py=dz*bx-dx*bz,pz=dx*by-dy*bx
 const det=ax*px+ay*py+az*pz
 if(det===0)return Infinity
 const inv=1/det,sx=ox-f[o],sy=oy-f[o+1],sz=oz-f[o+2]
 const u=(sx*px+sy*py+sz*pz)*inv
 if(u<0||u>1)return Infinity
 const qx=sy*az-sz*ay,qy=sz*ax-sx*az,qz=sx*ay-sy*ax
 const v=(dx*qx+dy*qy+dz*qz)*inv
 if(v<0||u+v>1)return Infinity
 const t=(bx*qx+by*qy+bz*qz)*inv
 return t>tMin&&t<tMax?t:Infinity
}
export function traceTree(tree,origin,dir,tMax=Infinity,tMin=0){
 const {nodes:f,triangles}=tree,u=new Uint32Array(f.buffer,f.byteOffset,f.length)
 const [ox,oy,oz]=origin,[dx,dy,dz]=dir,inv=[1/dx,1/dy,1/dz]
 let best=tMax,hit=-1,steps=0
 const slab=o=>{
  let near=tMin,far=best
  for(let k=0;k<3;k++){
   const a=(f[o+k]-origin[k])*inv[k],b=(f[o+k+4]-origin[k])*inv[k]
   near=Math.max(near,Math.min(a,b));far=Math.min(far,Math.max(a,b))
  }
  return near<=far*(1+4e-7)?near:Infinity
 }
 const stack=[0]
 while(stack.length){
  const o=NODE*stack.pop();steps++
  const next=[]
  for(const side of [0,1]){
   const t=slab(o+8*side)
   if(t===Infinity)continue
   const ref=u[o+3+4*side],n=u[o+11+4*side]
   if(n)for(let i=ref;i<ref+n;i++){
    const d=intersectTriangle(triangles,TRI*i,ox,oy,oz,dx,dy,dz,tMin,best)
    if(d<best){best=d;hit=i}
   }else next.push([t,ref])
  }
  next.sort((a,b)=>b[0]-a[0])
  for(const [,ref] of next)stack.push(ref)
 }
 return {t:hit<0?Infinity:best,hit,steps}
}
