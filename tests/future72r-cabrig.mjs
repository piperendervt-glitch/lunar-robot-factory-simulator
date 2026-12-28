import assert from 'node:assert/strict'
import * as T from 'three'
import {cabLight,cabPitch} from '../src/future-cab-light.mjs'

// The millimetre map of the car must hold the crew as they sit in this
// picture. Hand checks, the bone turns about its own origin:
// 1. (0,0,.2) turned 90 degrees about X goes to (0,-.2,0).
// 2. (.1,0,0) lies on that axis and stays.
// 3. At rest every vertex keeps its place. A shift of .2 m is 160
//    texels of 1.25 mm, so the rest pose can not pass for the new one.
assert.equal(Math.round(.2/cabPitch),160)
const draws=[]
const renderer={xr:{isPresenting:false,enabled:false},autoClear:true,getRenderTarget:()=>null,setRenderTarget(){},
 render(scene){if(scene.isScene)draws.push(scene)}}
const g=new T.BufferGeometry()
g.setAttribute('position',new T.Float32BufferAttribute([0,0,.2,.1,0,0,0,.1,0],3))
g.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Array(12).fill(0),4))
g.setAttribute('skinWeight',new T.Float32BufferAttribute([1,0,0,0,1,0,0,0,1,0,0,0],4))
g.setDrawRange(0,3)
const bone=new T.Bone(),rider=new T.SkinnedMesh(g,new T.MeshStandardMaterial())
rider.bindMode=T.DetachedBindMode
rider.bind(new T.Skeleton([bone],[new T.Matrix4()]),new T.Matrix4())
rider.castShadow=true
const frame=new T.Mesh(new T.BoxGeometry(1,1,1),new T.MeshStandardMaterial())
frame.castShadow=true
const root=new T.Group()
root.add(rider,frame)
root.position.set(700,-2100,-200)
const light=cabLight(renderer,new T.Vector3(.9,.43,.02).normalize())
const update=()=>{const n=draws.length;light.update(root,true,null);return draws.length-n}
assert.equal(update(),1)
const copies=draws[0].children
assert.equal(copies.length,2)
const crew=copies.find(o=>o.isSkinnedMesh),stock=copies.find(o=>!o.isSkinnedMesh)
assert.ok(crew&&stock,'the crew is drawn with its joints')
assert.equal(crew.skeleton,rider.skeleton)
assert.notEqual(crew.material,stock.material)
assert.equal(update(),0,'nothing moved')
bone.rotation.x=Math.PI/2
bone.updateMatrixWorld(true)
assert.equal(update(),1,'a turned head draws the map again')
assert.equal(update(),0)
const at=i=>crew.applyBoneTransform(i,new T.Vector3().fromBufferAttribute(g.attributes.position,i))
for(const [i,want] of [[0,[0,-.2,0]],[1,[.1,0,0]]]){
 const p=at(i)
 console.log('vertex',i,p.toArray().map(x=>+x.toFixed(6)),'expected',want)
 assert.ok(p.distanceTo(new T.Vector3(...want))<1e-6)
}
root.position.x+=.01
assert.equal(update(),1,'the car moved')
console.log('PASS 72r the car shadow map follows the joints of the crew')
