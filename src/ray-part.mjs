import {TRI,triangleTree,packNormal} from './ray-bvh.mjs'
import {widen,refitWide} from './ray-wide.mjs'

// One geometry as the rays see it: triangles, tree and packed material.
// Plain arrays only, so that it can be built in a worker.
const byte=x=>Math.max(0,Math.min(255,Math.round(255*x)))
const root=x=>Math.max(0,Math.min(1023,Math.round(1023*Math.sqrt(Math.max(0,x)))))
export const packColour=(r,g,b)=>(root(r)|root(g)<<10|root(b)<<20)>>>0
export const packSurface=(metal,rough,glow)=>(byte(metal)|byte(rough)<<8|byte(glow)<<16)>>>0
const DUST=[.1375,.1345,.1295]

// a: {position, index, normal, color, surf, dust, tint, metal, rough, soil}
export function shade(a){
 if(a.soil){
  // Mean of the surface map times the tint: the measured normal albedo.
  const s=packColour(.1345,.1325,.128),q=packSurface(0,1,0)
  return ()=>[s,q]
 }
 return i=>{
  let [r,g,b]=a.tint,metal=a.metal,rough=a.rough,glow=0
  if(a.color){
   const light=a.clothLight?.[i]??1
   r*=Math.fround(a.color[3*i]*light)
   g*=Math.fround(a.color[3*i+1]*light)
   b*=Math.fround(a.color[3*i+2]*light)
  }
  if(a.surf){metal=a.surf[3*i];rough=a.surf[3*i+1];glow=a.surf[3*i+2]}
  const dust=a.dust?a.dust[i]:0
  if(dust>0){
   r+=dust*(DUST[0]-r);g+=dust*(DUST[1]-g);b+=dust*(DUST[2]-b)
   metal*=1-dust;rough+=dust*(1-rough);glow*=1-dust
  }
  return [packColour(r,g,b),packSurface(metal,rough,glow)]
 }
}
export function makePart(a){
 const tree=triangleTree(a.position,a.index,shade(a),a.normal)
 if(!tree.size)return {size:0,count:0}
 const wide=widen(tree),triangles=new Float32Array(TRI*tree.size)
 wide.order.forEach((from,to)=>triangles.set(tree.triangles.subarray(TRI*from,TRI*from+TRI),TRI*to))
 return {nodes:wide.nodes,count:wide.count,parent:wide.parent,home:wide.home,triangles,size:tree.size,lo:tree.lo,hi:tree.hi,depth:tree.depth}
}

const corner=(index,t)=>index?index[t]:t
function place(part){
 if(part.at)return
 // Where each source triangle ended up, and what uses each vertex.
 const u=new Uint32Array(part.triangles.buffer,part.triangles.byteOffset,part.triangles.length)
 part.at=new Uint32Array(part.size)
 for(let i=0;i<part.size;i++)part.at[u[TRI*i+11]]=i
}
function users(part,index,vertices){
 if(part.users)return part.users
 const start=new Uint32Array(vertices+1)
 for(const v of index)start[v+1]++
 for(let i=0;i<vertices;i++)start[i+1]+=start[i]
 const list=new Uint32Array(index.length),next=start.slice()
 for(let i=0;i<index.length;i++)list[next[index[i]]++]=i/3|0
 return part.users={start,list}
}

// Follow moved vertices without building the tree again. `old` holds the
// positions the part was last made from and is brought up to date. Returns
// ranges [from, to) of changed triangles and nodes, null for no change, or
// false if so much moved that a new tree is the better answer.
export function movePart(part,{position:p,index,normal},old){
 const vertices=p.length/3,list=[]
 for(let v=0;v<vertices;v++){
  const o=3*v
  if(p[o]!==old[o]||p[o+1]!==old[o+1]||p[o+2]!==old[o+2]){
   list.push(v)
   if(list.length>Math.max(6000,.3*vertices))return false
  }
 }
 if(!list.length)return null
 place(part)
 const moved=new Set(),use=index?users(part,index,vertices):null
 for(const v of list){
  const o=3*v
  old[o]=p[o];old[o+1]=p[o+1];old[o+2]=p[o+2]
  if(use)for(let i=use.start[v];i<use.start[v+1];i++)moved.add(use.list[i])
  else moved.add(v/3|0)
 }
 const f=part.triangles,u=new Uint32Array(f.buffer,f.byteOffset,f.length),dirty=new Set(),changed=[]
 for(const t of moved){
  const i=part.at[t],o=TRI*i,a=3*corner(index,3*t),b=3*corner(index,3*t+1),c=3*corner(index,3*t+2)
  for(let k=0;k<3;k++){f[o+k]=p[a+k];f[o+k+4]=p[b+k]-p[a+k];f[o+k+8]=p[c+k]-p[a+k]}
  if(normal){
   u[o+12]=packNormal(normal[a],normal[a+1],normal[a+2])
   u[o+13]=packNormal(normal[b],normal[b+1],normal[b+2])
   u[o+14]=packNormal(normal[c],normal[c+1],normal[c+2])
  }
  dirty.add(part.home[i]);changed.push(i)
 }
 const nodes=refitWide(part,(i,out)=>{
  const t=u[TRI*i+11],a=3*corner(index,3*t),b=3*corner(index,3*t+1),c=3*corner(index,3*t+2)
  for(let k=0;k<3;k++){out[k]=Math.min(p[a+k],p[b+k],p[c+k]);out[k+3]=Math.max(p[a+k],p[b+k],p[c+k])}
 },dirty)
 for(let k=0;k<3;k++){part.lo[k]=part.bounds[k];part.hi[k]=part.bounds[k+3]}
 return {triangles:ranges(changed),nodes:ranges(nodes)}
}
export function paintPart(part,a){
 const u=new Uint32Array(part.triangles.buffer,part.triangles.byteOffset,part.triangles.length),of=shade(a)
 for(let i=0;i<part.size;i++){
  const [tint,surface]=of(corner(a.index,3*u[TRI*i+11]))
  u[TRI*i+3]=tint;u[TRI*i+7]=surface
 }
}
// Merge neighbours, and small gaps, into few uploads.
export function ranges(list,gap=32){
 list.sort((a,b)=>a-b)
 const out=[]
 for(const i of list){
  const last=out.at(-1)
  if(last&&i<=last[1]+gap)last[1]=Math.max(last[1],i+1)
  else out.push([i,i+1])
 }
 return out
}
