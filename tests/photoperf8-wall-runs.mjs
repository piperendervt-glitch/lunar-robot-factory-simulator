import assert from 'node:assert/strict'
import * as T from 'three'
import {wallRuns,wallCut,wallCone} from '../src/future-wall-cut.mjs'

// Look along +X. At x=2.2 the solid core spans y,z = +/-1.8.
// At x=10 the silhouette is +/-8.18. Keep a near plate at x=1,
// an exposed plate at y=9 and a plate crossing that silhouette.
// The central rear plate and the offscreen plate may be omitted.
const m=new T.MeshStandardMaterial(),wall=new T.Mesh(new T.BoxGeometry(2,4,4),m)
wall.name='retaining-walls'
wall.position.set(3,0,0)
wall.updateMatrixWorld()
const row={tier:3,x:3,y:0,z:-2,width:2,length:4,height:4}
const prune=wallCut([row])
function view(x=0,y=0,dx=1,dy=0,dz=0){
 const c=new T.PerspectiveCamera(90,1,.05,500)
 c.position.set(x,y,0)
 c.up.set(0,0,1)
 c.lookAt(x+dx,y+dy,dz)
 c.updateMatrixWorld()
 return c
}
const stride=384*3
function stock(plates,width=.1){
 const data=[]
 for(const [x,y,n] of plates)for(let i=0;i<n;i++)data.push(x,y-width,0,x,y+width,0,x,y,.1)
 const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(data,3))
 const o=new T.Mesh(g,m)
 o.castShadow=true
 wallRuns(o)
 return o
}
const model=stock([[10,20,384],[1,0,384],[10,0,32*384],[10,9,384],[10,8.2,7]])
const back=stock([[10,0,8*384]])
const item=object=>({object,material:m,geometry:object.geometry,group:null})
function draw(camera,solid=true){
 const list=(solid?[wall,model,back]:[model,back]).map(item)
 prune(list,camera)
 assert.ok(model.castShadow&&back.castShadow&&model.visible&&back.visible)
 assert.deepEqual(model.geometry.drawRange,{start:0,count:Infinity})
 assert.equal(model.geometry.index,null)
 return list
}
const ranges=list=>list.filter(i=>i.object===model).map(i=>i.group)
const center=draw(view())
assert.deepEqual(center.map(i=>i.object.id),[wall.id,model.id,model.id])
assert.deepEqual(ranges(center),[{start:stride,count:stride},{start:34*stride,count:stride+21}])
assert.deepEqual(ranges(draw(view(),false)),[{start:stride,count:34*stride+21}])
assert.ok(draw(view(),false).some(i=>i.object===back))
assert.equal(ranges(draw(view(0,0,-1))).length,0)
assert.deepEqual(ranges(draw(view())),ranges(center))

// The tangent at x=10 shifts by 11.35 cm for each 32 mm eye
// offset, just outside the 9.09 cm combined X and Y guard.
const edge=stock([[10,10*1.8/2.2,8*384]],.004)
for(const side of [-1,1,1,-1]){
 const list=[item(wall),item(edge)]
 prune(list,view(0,.032*side))
 assert.equal(list.some(i=>i.object===edge),side>0)
}

// Unprojected corner test for the support point, including off-axis
// eyes, banked views, and boxes spanning a near or a tangent plane.
const cone=wallCone(),core=[2.2,-1.8,-1.8,3.8,1.8,1.8]
const point=new T.Vector3(),box=new T.Box3()
for(const y of [-.032,.032,3,-3])for(const dz of [-.3,.15]){
 const c=view(0,y,1,-y/3,dz)
 c.rotateZ(.2)
 c.updateMatrixWorld()
 const eye=c.matrixWorld.elements
 assert.ok(cone.project(core,eye,c))
 for(const x of [1,2.2,4,10])for(let j=-13;j<=13;j++){
  box.min.set(x-.02,j-.33,-.2)
  box.max.set(x+.25,j+.14,.4)
  let all=true
  for(let k=0;k<8;k++){
   point.set((k&1?box.min:box.max).x,(k&2?box.min:box.max).y,(k&4?box.min:box.max).z)
   all&&=cone.covers(point.x,point.y-y,point.z,0)
  }
  assert.equal(cone.coversBox(box,eye),all)
 }
}
// A changed transform or buffer must fall back to the full draw.
model.position.x=1
model.updateMatrixWorld()
assert.deepEqual(ranges(draw(view())),[null])
model.position.x=0
model.updateMatrixWorld()
model.geometry.attributes.position.needsUpdate=true
assert.deepEqual(ranges(draw(view())),[null])
console.log('P8: fixed terrace triangle spans, current eye, solid wall, unchanged shadow ranges')
