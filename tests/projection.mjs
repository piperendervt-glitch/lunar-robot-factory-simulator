// Orthographic projection and registration. No browser, generated assets or Python.
import assert from 'node:assert/strict'
import * as T from 'three'
import {cameras,directions,rasterize} from '../src/projection.mjs'
import {encodeDepth,decodeDepth,farCode} from '../src/depth.mjs'
import {measure} from '../tools/texgen/metrics.mjs'

const root=new T.Group()
root.position.set(10,-2,7)
function cube(size,rgb,x=0,y=0,z=0){
 const g=new T.BoxGeometry(size,size,size)
 const colors=new Float32Array(g.attributes.position.count*3)
 for(let i=0;i<colors.length;i+=3)colors.set(rgb,i)
 g.setAttribute('color',new T.BufferAttribute(colors,3))
 const mesh=new T.Mesh(g)
 mesh.position.set(x,y,z)
 root.add(mesh)
}
// Place the smaller red cube on the front (+X), toward port (+Y) and up (+Z).
cube(1,[1,0,0],1.5,.5,.5)
cube(2,[0,0,1])
const views=cameras(new T.Box3().setFromObject(root,true))
assert.deepEqual(views.front.center,[10.5,-2,7])
for(const dir of directions){
 const {up,right,normal,position,center,near,far}=views[dir]
 const axis=new T.Vector3(...right).cross(new T.Vector3(...up))
 assert.ok(axis.equals(new T.Vector3(...normal)),dir+' camera handedness')
 const distance=new T.Vector3(...position).sub(new T.Vector3(...center)).dot(axis)
 assert.ok(Math.abs(distance-(near+far)/2)<1e-8)
}
// A 2.16 m image at 100 px/m leaves eight pixels on each side. The front
// depth range from X=12 to X=9 is 3 m. The main cube starts 1 m behind.
const size=216,front=rasterize(root,views.front,size,true),back=rasterize(root,views.back,size,true)
const at=(x,y)=>x+y*size
assert.equal(front.depth[at(7,108)],Infinity)
assert.ok(Math.abs(front.depth[at(8,108)]-1/3)<1e-7)
assert.ok(Math.abs(front.depth[at(158,58)])<1e-7)
assert.deepEqual([...front.color.slice(3*at(158,58),3*at(158,58)+3)],[255,0,0])
assert.deepEqual([...back.color.slice(3*at(58,58),3*at(58,58)+3)],[0,0,255])
assert.deepEqual(rasterize(root,views.front,size).depth,front.depth)
console.log('PASS orthographic axes, margin, linear depth and occluded paint')

// 0 and 1 are both real surfaces. An empty pixel needs its own code.
// Crossing back from empty to zero wraps the delta to +1.
const ramp=encodeDepth([0,.5,1,Infinity,0])
assert.deepEqual([...ramp],[0,32767,32767,1,1])
assert.deepEqual([...decodeDepth(ramp)],[0,32767,65534,65535,0])
for(const {depth} of [front,back]){
 const z=decodeDepth(encodeDepth(depth))
 for(let i=0;i<z.length;i++){
  if(depth[i]===Infinity)assert.equal(z[i],farCode+1)
  else assert.ok(Math.abs(z[i]/farCode-depth[i])<=.5/farCode)
 }
}
console.log('PASS compact reference depth preserves silhouettes and bounds rounding to half a code')

const depth=Buffer.alloc(4*size*size),white=Buffer.alloc(depth.length),color=Buffer.alloc(depth.length)
for(let i=0;i<front.depth.length;i++){
 if(!Number.isFinite(front.depth[i]))continue
 const k=4*i
 depth.writeUInt16BE(Math.round(65535*front.depth[i]),k)
 white[k+3]=color[k+3]=depth[k+2]=depth[k+3]=255
 color.set(front.color.subarray(3*i,3*i+3),k)
}
const check=image=>measure({...views.front,size},white,depth,image)
const good=check(color),flat=check(white)
// The red square shares two sides with the silhouette. The remaining
// two depth discontinuities are each 100 pixels long.
assert.ok(good.pass&&good.iou===1&&good.depthEdgeRecall===1&&good.edges===200,JSON.stringify(good))
assert.ok(!flat.pass&&flat.iou===1&&flat.depthEdgeRecall===0)
const cropped=Buffer.from(color)
cropped.fill(0,0,4*size*80)
assert.ok(!check(cropped).pass&&check(cropped).iou<.94)
const noise=Buffer.from(white)
for(let k=0;k<size*size;k++)noise[k*4]=(k+Math.floor(k/size))%2*255
const busy=check(noise)
assert.ok(!busy.pass&&busy.depthEdgeRecall===1&&busy.adjusted===0)
console.log('PASS texture registration accepts a matching view and rejects missing edges, crops and dense noise')
