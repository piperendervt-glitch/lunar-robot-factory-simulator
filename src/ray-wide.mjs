import {NODE} from './ray-bvh.mjs'

// Eight-wide tree with quantised boxes, 80 bytes a node, after Ylitie,
// Karras and Laine, "Efficient Incoherent Ray Traversal on GPUs Through
// Compressed Wide BVHs" (2017). Built by opening the largest child of a
// binary node until eight are found.
//
//  0..2  origin of the box grid
//  3     grid exponents (three signed bytes), mask of interior children
//  4     first child node      5  first primitive
//  6,7   one byte per child: interior 001 11sss, leaf: unary count, offset
//  8..19 planes, one byte per child: min x, y, z then max x, y, z
export const WIDE=20

// Write origin, exponents and planes of one node. slots: eight child boxes
// (six numbers from `at[s]` in `boxes`), or -1 where a slot is empty.
const lo=[0,0,0],hi=[0,0,0],exponent=[0,0,0]
function quantise(f,u,q,o,boxes,at,mask){
 lo.fill(Infinity);hi.fill(-Infinity)
 for(let s=0;s<8;s++)if(at[s]>=0)for(let k=0;k<3;k++){
  lo[k]=Math.min(lo[k],boxes[at[s]+k]);hi[k]=Math.max(hi[k],boxes[at[s]+k+3])
 }
 for(let k=0;k<3;k++){
  if(lo[k]===Infinity)lo[k]=hi[k]=0
  let e=Math.max(-126,Math.ceil(Math.log2(Math.max(1e-30,(hi[k]-lo[k])/255))))
  // The rounding of log2 must not leave the last plane short of the box.
  while(Math.ceil((hi[k]-lo[k])/2**e)>255)e++
  exponent[k]=e;f[o+k]=lo[k]
 }
 for(let s=0;s<8;s++)for(let k=0;k<3;k++){
  const a=4*(o+8)+8*k+s
  if(at[s]<0){q[a]=255;q[a+24]=0;continue}
  const step=2**exponent[k]
  q[a]=Math.max(0,Math.min(255,Math.floor((boxes[at[s]+k]-lo[k])/step)))
  q[a+24]=Math.max(0,Math.min(255,Math.ceil((boxes[at[s]+k+3]-lo[k])/step)))
 }
 u[o+3]=(exponent[0]&255|(exponent[1]&255)<<8|(exponent[2]&255)<<16|mask<<24)>>>0
}

// Returns nodes and the order of primitives, relative to the binary tree's
// own (already permuted) order. Leaves must hold at most three.
export function widen(tree){
 const {nodes:b,count}=tree,bu=new Uint32Array(b.buffer,b.byteOffset,b.length),far=Math.fround(1e37)
 const f=new Float32Array(WIDE*Math.max(1,count)),u=new Uint32Array(f.buffer),q=new Uint8Array(f.buffer)
 const order=[],parent=[-1],home=[],local=new Float64Array(48),at=new Int32Array(8)
 let used=1
 const kids=n=>{
  const list=[]
  for(let side=0;side<2;side++){
   const o=NODE*n+8*side
   if(b[o]===far)continue
   list.push({box:[b[o],b[o+1],b[o+2],b[o+4],b[o+5],b[o+6]],ref:bu[NODE*n+3+4*side],n:bu[NODE*n+11+4*side]})
  }
  return list
 }
 const half=c=>{const x=c.box[3]-c.box[0],y=c.box[4]-c.box[1],z=c.box[5]-c.box[2];return x*y+y*z+z*x}
 const queue=[[0,0]]
 for(let head=0;head<queue.length;head++){
  const [node,index]=queue[head],list=kids(node)
  while(list.length<8){
   let best=-1,size=-1
   list.forEach((c,i)=>{if(!c.n){const a=half(c);if(a>size){size=a;best=i}}})
   if(best<0)break
   const opened=kids(list[best].ref)
   if(list.length+opened.length-1>8)break
   list.splice(best,1,...opened)
  }
  const o=WIDE*index,centre=[0,1,2].map(k=>{
   let a=Infinity,z=-Infinity
   for(const c of list){a=Math.min(a,c.box[k]);z=Math.max(z,c.box[k+3])}
   return .5*(a+z)
  })
  // Put each child where the traversal order of the eight octants meets it
  // from front to back.
  const slots=Array(8).fill(null)
  const cost=list.map(c=>Array.from({length:8},(_,s)=>[4,2,1].reduce((a,bit,k)=>a+(s&bit?-1:1)*(.5*(c.box[k]+c.box[k+3])-centre[k]),0)))
  const free=new Set(list.keys())
  while(free.size){
   let c0=-1,s0=-1,least=Infinity
   for(const c of free)for(let s=0;s<8;s++)if(!slots[s]&&cost[c][s]<least){least=cost[c][s];c0=c;s0=s}
   slots[s0]=list[c0];free.delete(c0)
  }
  let mask=0,offset=0
  u[o+4]=used;u[o+5]=order.length
  slots.forEach((c,s)=>{
   const info=4*(o+6)+s
   at[s]=c?6*s:-1
   if(!c){q[info]=0;return}
   local.set(c.box,6*s)
   if(c.n){
    if(c.n>3)throw Error('Leaf of '+c.n)
    q[info]=((1<<c.n)-1)<<5|offset
    for(let i=0;i<c.n;i++){order.push(c.ref+i);home.push(index)}
    offset+=c.n
   }else{
    mask|=1<<s
    q[info]=1<<5|24+s
    parent[used]=index
    queue.push([c.ref,used++])
   }
  })
  quantise(f,u,q,o,local,at,mask)
 }
 return {nodes:f.slice(0,WIDE*used),count:used,order:Uint32Array.from(order),parent:Int32Array.from(parent),home:Int32Array.from(home)}
}

// Boxes for the same tree after its primitives moved. `box(i,out,o)` gives
// the box of primitive i. dirty: nodes whose own primitives moved, or null
// for all of them. Children follow their parents, so one backward pass is
// enough. Returns the changed nodes.
export function refitWide(tree,box,dirty=null){
 const {nodes:f,count,parent}=tree,u=new Uint32Array(f.buffer,f.byteOffset,f.length),q=new Uint8Array(f.buffer,f.byteOffset,f.byteLength)
 const first=!tree.bounds
 if(first)tree.bounds=new Float64Array(6*count)
 const flags=new Uint8Array(count),local=new Float64Array(48),at=new Int32Array(8),one=new Float64Array(6),changed=[]
 if(dirty&&!first)for(const n of dirty)flags[n]=1
 else flags.fill(1)
 for(let n=count-1;n>=0;n--){
  if(!flags[n])continue
  const o=WIDE*n,mask=u[o+3]>>>24
  let child=u[o+4]
  for(let s=0;s<8;s++){
   const info=q[4*(o+6)+s]
   at[s]=info?6*s:-1
   if(!info)continue
   if(mask>>s&1){for(let k=0;k<6;k++)local[6*s+k]=tree.bounds[6*child+k];child++;continue}
   for(let k=0;k<3;k++){local[6*s+k]=Infinity;local[6*s+k+3]=-Infinity}
   const start=u[o+5]+(info&31),size=info>>5===7?3:info>>5===3?2:1
   for(let i=start;i<start+size;i++){
    box(i,one)
    for(let k=0;k<3;k++){local[6*s+k]=Math.min(local[6*s+k],one[k]);local[6*s+k+3]=Math.max(local[6*s+k+3],one[k+3])}
   }
  }
  quantise(f,u,q,o,local,at,mask)
  for(let k=0;k<3;k++){tree.bounds[6*n+k]=lo[k];tree.bounds[6*n+k+3]=hi[k]}
  changed.push(n)
  if(parent[n]>=0)flags[parent[n]]=1
 }
 return changed
}
