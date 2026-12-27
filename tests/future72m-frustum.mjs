import assert from 'node:assert/strict'
import {Mesh,Vector2,Matrix4,PerspectiveCamera} from 'three'
import {surveyWindow} from '../src/future-frustum.mjs'
import {terrainMesh} from '../src/ground-grid.mjs'

const {mesh:g,xy}=terrainMesh(true),grid=new Mesh(g)
const p=g.attributes.position,all=g.index
const origin=new Vector2(630,-2120)
function survey(){
 for(let i=0;i<p.count;i++){
  const x=xy[2*i],y=xy[2*i+1]
  p.setXYZ(i,origin.x+x,origin.y+y,-195+.7*Math.sin(.31*x-.44*y)+.09*y)
 }
 p.needsUpdate=true
}
survey()
surveyWindow(grid,origin)
const c=new PerspectiveCamera(58,16/9,.055,13000)
c.up.set(0,0,1)
const code=new Uint8Array(p.count),clip=new Float64Array(p.count*6)
// Independent homogeneous clipping. An omitted triangle can cross
// the whole frame even if each individual corner falls outside it.
function intersects(a,b,d){
 let polygon=[a,b,d].map(i=>Array.from(clip.subarray(i*6,i*6+6)))
 for(let j=0;j<6;j++){
  const next=[]
  for(let k=0;k<polygon.length;k++){
   const u=polygon[k],v=polygon[(k+1)%polygon.length]
   if(u[j]>=0)next.push(u)
   if((u[j]>=0)!==(v[j]>=0))next.push(u.map((s,i)=>s+(v[i]-s)*(u[j]/(u[j]-v[j]))))
  }
  if(!next.length)return false
  polygon=next
 }
 return true
}
function draw(eye,target,fov=58,jitter=0){
 c.fov=fov;c.updateProjectionMatrix()
 c.projectionMatrix.elements[8]+=jitter
 c.position.set(...eye)
 c.lookAt(...target);c.updateMatrixWorld()
 const e=new Matrix4().multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse).elements
 grid.onBeforeRender(null,{},c)
 const count=Math.min(g.index.count,g.drawRange.count)
 const version=g.index.version
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const w=e[3]*x+e[7]*y+e[11]*z+e[15]
  let mask=0
  for(let j=0;j<3;j++){
   const q=e[j]*x+e[j+4]*y+e[j+8]*z+e[j+12]
   clip[i*6+j*2]=w-q;clip[i*6+j*2+1]=w+q
   if(q>w)mask|=1<<(j*2)
   if(q< -w)mask|=2<<(j*2)
  }
  code[i]=mask
 }
 const orig=all.array,narrow=g.index.array
 let j=0
 for(let i=0;i<orig.length;i+=3){
  const a=orig[i],b=orig[i+1],d=orig[i+2]
  if(j<count&&narrow[j]===a&&narrow[j+1]===b&&narrow[j+2]===d){j+=3;continue}
  if(!(code[a]&code[b]&code[d]))assert.ok(!intersects(a,b,d))
 }
 assert.equal(j,count)
 grid.onAfterRender()
 assert.equal(g.index,all)
 assert.equal(g.drawRange.count,Infinity)
 return {faces:count/3,version}
}
// At eye level facing +Y the view contains (0,10), misses (20,10)
// and all y<0. A 58 degree lens at 16:9 spans +/-9.854 m at 10 m.
assert.ok(Math.abs(10*16/9*Math.tan(29*Math.PI/180)-9.854)<.002)
const rear=draw([630,-2120,-193],[630,-2100,-193])
assert.ok(rear.faces<all.count/6)
assert.deepEqual(draw([630.06,-2120,-193],[630.06,-2100,-193],58,.0004),rear)
assert.deepEqual(draw([630.45,-2120,-193],[630.45,-2100,-193],58,-.0004),rear)
// Changed survey, an oblique crossing, a high view, both hemispheres
// and asymmetric stereo. Heights may change even at a fixed origin.
origin.set(600,-2150);survey()
const garden=draw([605,-2184,-193.8],[596,-2146,-194.7],31)
for(const [x,y,z,fov,k] of [[1,2,-1,110,.25],[-1,1,.67,74,-.27],[-1,-2,.1,47,0],[.01,0,-1,91,0],
 [0,-1,0,82,-.14],[1,.001,0,51,.25],[1,0,1,90,-.22]]){
 draw([597,-2151,-193],[597+x,-2151+y,-193+z],fov,k)
}
console.log('PASS conservative survey clipping, re-centring and stereo reuse',{all:all.count/3,rear,garden})
