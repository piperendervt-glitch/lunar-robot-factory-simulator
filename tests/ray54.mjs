import assert from 'node:assert/strict'
import {NODE,TRI,buildTree,intersectTriangle,packNormal,traceTree,triangleTree,placeBox,refit} from '../src/ray-bvh.mjs'
import {WIDE,widen} from '../src/ray-wide.mjs'
import {makePart,movePart,paintPart,packColour,packSurface,ranges} from '../src/ray-part.mjs'
import {FEATURES,visible,diffuse,glossy,temporal,spatial,classify,penumbra,copy} from '../src/ray-light-kernel.mjs'
import {graphicsPanel,photoOptions,preferences,preset} from '../src/graphics.mjs'
import * as H from '../src/hardware.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'

let seed=54
const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
const cloud=(n,size=.2)=>Float32Array.from({length:9*n},(_,i)=>{
 const t=i/9|0,k=i%3
 return [Math.sin(t*1.7),Math.cos(t*2.3),Math.sin(t*.61)][k]*3+(rnd()-.5)*size
})
const rays=n=>Array.from({length:n},()=>{
 const a=[0,1,2].map(()=>(rnd()-.5)*12),b=[0,1,2].map(()=>(rnd()-.5)*5),d=b.map((x,k)=>x-a[k]),l=Math.hypot(...d)
 return [a,d.map(x=>x/l)]
})
const every=(f,o,d)=>{let best=Infinity;for(let i=0;i<f.length;i+=TRI)best=Math.min(best,intersectTriangle(f,i,...o,...d,0,best));return best}

// The boxes a wide node stores, and what each child refers to.
function read(part,n){
 const f=part.nodes,u=new Uint32Array(f.buffer,f.byteOffset,f.length),q=new Uint8Array(f.buffer,f.byteOffset,f.byteLength),o=WIDE*n,out=[]
 const e=[0,8,16].map(s=>u[o+3]<<24-s>>24),mask=u[o+3]>>>24
 let child=u[o+4]
 for(let s=0;s<8;s++){
  const info=q[4*(o+6)+s]
  if(!info)continue
  const plane=k=>f[o+k%3]+q[4*(o+8)+8*k+s]*2**e[k%3]
  const c={lo:[0,1,2].map(plane),hi:[3,4,5].map(plane)}
  if(mask>>s&1){assert.equal(info,1<<5|24+s);c.node=child++}
  else c.triangles=Array.from({length:{1:1,3:2,7:3}[info>>5]},(_,i)=>u[o+5]+(info&31)+i)
  out.push(c)
 }
 return out
}
// Every triangle is reached once, and lies inside every box on the way.
function sound(part,epsilon=1e-6){
 const seen=new Uint8Array(part.size)
 const visit=(n,limits)=>{for(const c of read(part,n)){
  const all=[...limits,c]
  if(c.node!=null)visit(c.node,all)
  else for(const t of c.triangles){
   seen[t]++
   const f=part.triangles,o=TRI*t
   for(const add of [[0,0],[1,0],[0,1]])for(let k=0;k<3;k++){
    const x=f[o+k]+add[0]*f[o+4+k]+add[1]*f[o+8+k]
    for(const b of all)assert.ok(x>=b.lo[k]-epsilon&&x<=b.hi[k]+epsilon,'outside '+x)
   }
  }
 }}
 visit(0,[])
 assert.ok(seen.every(x=>x===1),'each triangle once')
}
{
 const position=cloud(3000),tree=triangleTree(position)
 assert.equal(tree.size,3000)
 let hits=0
 for(const [o,d] of rays(1500)){
  const a=traceTree(tree,o,d).t,b=every(tree.triangles,o,d)
  assert.equal(a,b);hits+=b<Infinity
 }
 assert.ok(hits>40&&hits<1500)
 console.log('PASS 54 · tree and exhaustive search agree on '+hits+' hits and '+(1500-hits)+' misses')
}
{
 const a={position:cloud(2500),index:null,normal:null,tint:[1,1,1],metal:0,rough:1}
 const part=makePart(a);sound(part)
 assert.ok(part.count<2500/3)
 const real=withDetail(()=>pack(()=>H.roverBody())),p=real.attributes
 const rover=makePart({position:p.position.array,index:null,normal:p.normal.array,color:p.color.array,surf:p.surf.array,tint:[1,1,1],metal:0,rough:1})
 sound(rover)
 const flat=makePart({...a,position:new Float32Array(9*7)});sound(flat)
 console.log('PASS 54 · eight-wide boxes contain all '+rover.size+' rover triangles, coincident ones included')
}
{
 // Move a tenth of the vertices, repeatedly, without building again.
 const a={position:cloud(2000),index:Uint32Array.from({length:6000},(_,i)=>i),normal:null,tint:[1,1,1],metal:0,rough:1}
 const part=makePart(a),old=a.position.slice()
 assert.equal(movePart(part,a,old),null)
 for(let pass=0;pass<4;pass++){
  for(let k=0;k<600;k++)a.position[rnd()*a.position.length|0]+=(rnd()-.5)*.4
  const change=movePart(part,a,old)
  assert.ok(change.triangles.length&&change.nodes.length)
  assert.deepEqual(old,a.position);sound(part)
  for(const [o,d] of rays(120)){
   const u=new Uint32Array(part.triangles.buffer),t=every(part.triangles,o,d)
   assert.ok(t===Infinity||t>0);assert.ok(u.length)
  }
 }
 const all=a.position.map(x=>x+1),big={...a,position:new Float32Array(9*9000),index:null},whole=makePart(big)
 assert.equal(all.length,a.position.length)
 assert.equal(movePart(whole,{...big,position:big.position.map(()=>1)},big.position),false)
 const before=part.triangles.slice();paintPart(part,{...a,tint:[.25,.5,1],metal:1})
 const u=new Uint32Array(part.triangles.buffer)
 assert.equal(u[3],packColour(.25,.5,1));assert.equal(u[7],packSurface(1,1,0));assert.equal(before[0],part.triangles[0])
 assert.deepEqual(ranges([90,1,2,3,40],8),[[1,4],[40,41],[90,91]])
 console.log('PASS 54 · moved vertices refit in place, large changes ask for a new tree, repainting keeps the shape')
}
{
 const n=60,boxes=new Float32Array(6*n)
 const set=()=>{for(let i=0;i<n;i++)for(let k=0;k<3;k++){const c=rnd()*20;boxes[6*i+k]=c;boxes[6*i+k+3]=c+rnd()}}
 set();const tree=buildTree(boxes,1);set();refit(tree,boxes)
 const wide=widen(tree),ids=new Set(Array.from(wide.order,k=>tree.order[k]))
 assert.equal(ids.size,n)
 const out=new Float64Array(6)
 placeBox([0,2,0,0,-2,0,0,0,0,0,1,0,5,6,7,1],[0,0,0],[1,2,3],out,0)
 assert.deepEqual([...out],[1,6,7,5,8,10])
 for(let i=0;i<200;i++){
  const v=[rnd()-.5,rnd()-.5,rnd()-.5],l=Math.hypot(...v),w=v.map(x=>x/l),k=packNormal(...w)
  const s=x=>(x<<16>>16)/32767,a=s(k),b=s(k>>>16),z=1-Math.abs(a)-Math.abs(b),t=Math.max(-z,0)
  const q=[a+(a>=0?-t:t),b+(b>=0?-t:t),z],m=Math.hypot(...q)
  assert.ok(q.reduce((x,y,j)=>x+y/m*w[j],0)>1-1e-7)
 }
 console.log('PASS 54 · instance tree, rotated boxes and packed normals')
}
{
 for(const level of ['low','medium','high','ultra','vr'])assert.equal(preset(level).rayTracing,false)
 assert.equal(preset('photoreal').rayTracing,true)
 assert.equal(photoOptions.at(-1),'rayTracing')
 // Every switch has its own row on the settings screen, in both languages.
 // Later tests of the same run must not find this stand-in.
 const page=globalThis.document
 globalThis.document??={}
 for(const D of [en=>en,(en,ja)=>ja]){
  const html=graphicsPanel(preset('photoreal'),{D,button:(...a)=>a.join(' '),measuring:false,reason:'',fullscreen:false})
  for(const k of photoOptions)assert.ok(html.includes(k),k)
 }
 if(!page)delete globalThis.document
 // A profile saved before the option existed starts from its level.
 const saved={...preset('photoreal'),preset:'custom'};delete saved.rayTracing
 assert.equal(preferences(saved).rayTracing,true)
 assert.equal(preferences({...saved,rayTracing:false}).rayTracing,false)
 const code={visible,diffuse,glossy,temporal,spatial,classify,penumbra,copy}
 for(const [name,text] of Object.entries(code)){
  // Portable limit: eight storage buffers in one stage.
  const n=(text.match(/var<storage/g)||[]).length
  assert.ok(n<=8,name+' '+n);assert.ok(!text.includes('undefined'),name)
 }
 assert.equal(new Set(Object.values(FEATURES)).size,Object.keys(FEATURES).length)
 console.log('PASS 54 · option ladder, saved profiles and storage limits of eight kernels')
}
