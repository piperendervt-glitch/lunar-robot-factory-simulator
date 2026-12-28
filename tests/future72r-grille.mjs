import assert from 'node:assert/strict'
import * as T from 'three'
import {steady} from '../src/steady.mjs'
import {carDepth} from '../src/future-car-depth.mjs'

// Use the actual filter program, including the original four-tap
// disocclusion check. A gap may supply a depth, never permission to
// keep history through a solid, closer object.
const camera=new T.PerspectiveCamera(58,16/9,.055,13000)
Object.assign(camera.userData,{moving:[],carriage:new T.Matrix4(),rideTime:1})
let shader
const blend=steady({
 setRenderTarget(){},
 render(mesh){
  const text=mesh.material.fragmentShader
  if(text.includes('bool grille='))shader=text
 }
})
blend.aim(camera,192,108)()
blend.resolve({texture:new T.Texture(),depthTexture:new T.Texture()},camera,192,108)
assert.match(shader,/if\(coverage&&riding&&!resting&&backZ>=1\.\)/)
assert.match(shader,/if\(known&&coverage&&hidden\(p,.*\)\)known=false;/)
assert.match(shader,/if\(grille&&!carried\)rate=0\.;/)
const [,radius]=shader.match(/for\(int k=1;k<=(\d+);k\+\+\)/)
const [,turns,tolerance]=shader.match(/grille=edges>=(\d+)&&l<1\.&&r<1\.&&abs\(l-r\)<([.\d]+)\*/)
function repeated(line){
 const depth=[...line].map(k=>k==='.'?1:k==='#'?.999:.998)
 assert.equal(depth.length,2*radius+1)
 const l=Math.min(...depth.slice(0,+radius)),r=Math.min(...depth.slice(+radius+1))
 const z=Math.min(...depth.slice(radius-1,+radius+2))
 const edges=depth.slice(1).filter((v,i)=>(v===1)!==(depth[i]===1)).length
 return edges>=turns&&l<1&&r<1&&Math.abs(l-r)<tolerance*(1-Math.min(l,r))&&
  (z===1||Math.abs(z-Math.min(l,r))<tolerance*(1-z))
}
for(const line of ['.............','.....###.....','####.....####','###........##',
 '...##....XX..','...##.X..##..'])assert.equal(repeated(line),false,line)
for(const line of ['..###...###..','##...##...##.','.#....#....#.'])assert.equal(repeated(line),true,line)
const [,a,b]=shader.match(/c=([.\d]+)\*\(seen\(at-d\)\+seen\(at\+d\)\)\+([.\d]+)\*c;/)
assert.equal(2*a+Number(b),1)

// Only the rigid opaque draws of this eye may write the early depth.
const scene=new T.Scene(),root=new T.Group(),cut=new T.Group()
scene.userData.drive={root}
root.add(cut)
const g=new T.BufferGeometry()
g.setAttribute('position',new T.BufferAttribute(new Float32Array(3*12000),3))
const make=opts=>new T.Mesh(g,new T.MeshPhysicalMaterial({side:T.DoubleSide,...opts}))
const panel=make(),other=make(),glass=make({transparent:true}),mask=make({alphaTest:.5}),off=make()
cut.add(panel,other,glass,mask,off)
carDepth(root,cut)
const draws=[],opaque=[panel,other,glass,mask,make()].map(object=>({object,material:object.material,geometry:g}))
const renderer={xr:{isPresenting:false},info:{render:{frame:1}},
 renderLists:{get:()=>({opaque})},renderBufferDirect(eye,world,geometry,material,object){
  assert.equal(eye,camera)
  assert.equal(geometry,g)
  assert.ok(material.depthWrite&&!material.colorWrite&&material.side===T.DoubleSide)
  draws.push(object)
 }}
function pass(){
 for(const {object,material} of opaque)object.onBeforeRender(renderer,scene,camera,g,material,null)
 renderer.info.render.frame++
}
pass()
assert.deepEqual(draws,[panel,other])
other.material.transparent=true
pass()
assert.deepEqual(draws,[panel,other,panel])
renderer.xr.isPresenting=true
pass()
assert.equal(draws.length,3)
console.log('PASS repeated sky gaps, nearer blockers and rigid car depth')
