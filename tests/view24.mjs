import assert from 'node:assert/strict'
import * as T from 'three'
import {init} from '../src/sim.mjs'
import {ground,ICE_BASIN} from '../src/terrain.mjs'
import {ATLAS} from '../src/lola.mjs'
import {winterView} from '../src/winter-view.mjs'
import {distantRelief,surveyNormals} from '../src/winter-relief.mjs'
import {pack} from '../src/assemblies.mjs'
import {towerHub} from '../src/ridge.mjs'
import {reportSymbols} from '../src/remote-view.mjs'
import {locate} from '../src/dispatch-ui.mjs'
import {drawWinterMap,surveyPoint} from '../src/winter-map.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,a+' versus '+b)
const group=()=>new T.Group()
const add=(parent,o,x=0,y=0,z=0)=>{
 parent.add(o)
 o.position.set(x,y,z)
 return o
}
const metal=new T.MeshStandardMaterial()
const make=(parent,fn,...p)=>add(parent,new T.Mesh(pack(fn),metal),...p)
const group3=(parent,...p)=>add(parent,group(),...p)
const up=new T.Vector3(0,0,1)
const faceNormal=(face,n)=>face.quaternion.setFromUnitVectors(up,n)
const scene=group(),base=group3(scene),sun=new T.Vector3(.6,.8,0)
const draw=winterView({scene,base,metal,make,group3,add,faceNormal,label:group})
const visible=()=>{
 const items=[]
 scene.traverseVisible(o=>{if(o.isMesh)items.push(o)})
 return items
}
const w=init(),road=(x,y)=>ground(x,y,w)
draw(w,true,road,sun,[])
assert.equal(visible().length,0)
Object.assign(w.equipment,{rfc:1,sandBath:1,gasTank:10})
w.winter.gas=90
const before=structuredClone(w)
draw(w,true,road,sun,[])
assert.deepEqual(before,w)
const parts=visible().filter(o=>o.userData.selection)
assert.equal(parts.length,12)
for(const id of ['rfc','sandBath','gasTank']){
 const p=parts.find(o=>o.userData.selection.id===id)
 const fix=locate(w,{kind:'equipment',id})
 near(p.position.x,fix.x);near(p.position.z,fix.z)
 assert.ok(p.geometry.attributes.position.array.every(Number.isFinite))
}
for(const item of parts.filter(o=>o.userData.selection.id==='gasTank'))near(item.children.at(-1).rotation.y,0)
draw(w,false,road,sun,[],0)
assert.equal(visible().length,0)

// Hardware is absent until the rover reaches the position. The line runs
// to the vehicle through payout, then to a grounded four-legged jack.
const t={id:'t1',x:18,y:-54,metres:100,height:4,phase:'lay',progress:0,line:[]}
w.winter.towers.push(t)
draw(w,true,road,sun,[])
assert.equal(scene.children.length,1)
const r=w.rovers[0]
r.x=t.x;r.y=t.y+2
const vehicle=group3(scene,r.x,r.y,road(r.x,r.y))
vehicle.rotation.z=-Math.PI/2
const fleet=[{o:vehicle,crate:group3(vehicle,-.25,0,.7)}]
t.line=Array.from({length:265},(_,i)=>({x:t.x*i/264,y:(t.y+2)*i/264,length:i*.21}))
const pose=()=>{
 const before=structuredClone(w)
 draw(w,true,road,sun,fleet)
 scene.updateMatrixWorld(true)
 for(const m of visible())assert.ok(m.matrixWorld.elements.every(Number.isFinite))
 assert.deepEqual(w,before)
}
pose()
assert.equal(visible().filter(o=>o.isInstancedMesh).length,2)
const root=scene.children.find(o=>o.userData.selection?.kind==='tower')
for(const progress of [0,.15,.42,.64,.87,1]){
 Object.assign(t,{phase:'place',progress})
 pose()
 assert.equal(fleet[0].crate.visible,progress<=.64)
}
for(const side of root.children[0].children.slice(1)){
 const pad=side.children.at(-1),v=pad.getWorldPosition(new T.Vector3())
 near(v.z,road(v.x,v.y)-.006)
}
t.line.push({x:t.x,y:t.y,length:58})
for(const progress of [0,.25,.74,.85,1]){
 Object.assign(t,{phase:'raise',progress})
 pose()
}
t.ready=true;t.phase='complete';t.progress=0
pose()
const pane=visible().find(o=>o.material?.userData.optics)
assert.equal(pane.count,24)
near(pane.getWorldPosition(new T.Vector3()).z,towerHub(w,t))
near(pane.getWorldDirection(new T.Vector3()).dot(sun),1)
const cable=visible().filter(o=>o.isInstancedMesh&&o.count>100)
assert.equal(cable.length,2)
for(const part of cable){
 assert.equal(part.userData.selection.kind,'tower')
 assert.ok(part.count<=part.instanceMatrix.count&&part.instanceMatrix.array.every(Number.isFinite))
}
const station={...w,winter:{towers:[{...t,line:[],baseZ:2.20}]}}
Object.defineProperty(station,'terrain',{get(){throw Error('unreported terrain')}})
const symbols=reportSymbols(station)
assert.equal(symbols.filter(s=>s.type==='tower'&&s.id===t.id).length,2)
assert.equal(symbols.filter(s=>s.id==='gasTank').length,10)
near(locate(station,{kind:'tower',id:t.id}).z,2.2+2.97)
w.winter.towers=[]
pose()
assert.ok(!visible().some(o=>o.isInstancedMesh))

// With the annulus enabled, the first coarse ring matches the physical
// ring at each of its cardinal points, even after a pan.
const terrain=group(),wide=distantRelief(terrain)
wide(false,0,0)
assert.equal(terrain.children.length,0)
for(const [x,y] of [[0,0],[20,-50]]){
 wide(true,x,y)
 const p=terrain.children[0].geometry.attributes.position
 for(const [i,dx,dy] of [[64,0,768],[192,768,0],[320,0,-768],[448,-768,0]]){
  near(p.getX(i),x+dx);near(p.getY(i),y+dy);near(p.getZ(i),ground(x+dx,y+dy))
 }
}
wide(false,20,-50)
assert.ok(!terrain.children[0].visible)
// Identical illumination at all duplicate boundary points.
const joinedGround=new T.Mesh(new T.BufferGeometry()),row=128*4
const lightNormals=new T.Float32BufferAttribute(new Float32Array(3*(row+1)),3)
for(let i=0;i<row;i++)lightNormals.setXYZ(i+1,Math.sin(i),0,Math.cos(i))
joinedGround.geometry.setAttribute('normal',lightNormals)
distantRelief(joinedGround)(true,0,0)
assert.deepEqual(joinedGround.children[0].geometry.attributes.normal.array.slice(0,3*row),lightNormals.array.slice(3))
// Filtering the wide-angle illumination leaves relief, grading and the
// local pit intact. No raycaster or placement decision sees a new level.
const patch=new T.BufferGeometry()
patch.setAttribute('position',new T.Float32BufferAttribute([0,0,0,24,-11,-1,50,50,1,80,80,-5],3))
patch.setAttribute('normal',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],3))
patch.setAttribute('disturbed',new T.Float32BufferAttribute([0,0,1,0],1))
const priorGeometry=patch.clone()
surveyNormals(patch,(x,y)=>x-y)
assert.deepEqual(patch.attributes.position.array,priorGeometry.attributes.position.array)
assert.deepEqual(patch.attributes.normal.array.slice(0,9),priorGeometry.attributes.normal.array.slice(0,9))
near(patch.attributes.normal.getX(3),-1/Math.sqrt(3))

// The plan overlays and the station report must stay independent of
// excavations, unreceived vehicle paths and the temperature clock.
const point=surveyPoint(ICE_BASIN.x,ICE_BASIN.y)
assert.ok(point.psr&&!point.light&&point.dark>8700)
for(const [x,y,i] of [[-640,640,0],[640,-640,ATLAS.n**2-1],[170,-240,81+88*ATLAS.n]]){
 const p=surveyPoint(x,y)
 near(p.light,ATLAS.light[i]);near(p.dark,ATLAS.dark[i])
 assert.equal(p.psr,!!ATLAS.psr[i])
}
const prior=Object.getOwnPropertyDescriptor(globalThis,'document')
const noop=()=>{},colours=new Set()
const context={save:noop,restore:noop,rect:noop,clip:noop,beginPath:noop,moveTo:noop,lineTo:noop,stroke:noop,
 arc:noop,fillRect:noop,strokeRect:noop,fillText:noop,drawImage:noop,createLinearGradient:()=>({addColorStop:noop}),
 createImageData:(a,b)=>({data:new Uint8ClampedArray(a*b*4)}),putImageData:image=>colours.add(image.data.slice(0,3).join(','))}
const canvas={style:{},clientWidth:700,getContext:()=>context,setAttribute(k,v){this[k]=v}}
try{
 globalThis.document={createElement:()=>({getContext:()=>context})}
 for(const name of ['light','dark','height','psr']){
  drawWinterMap(canvas,name,true,station)
  assert.equal(canvas.width,1080)
  canvas.onkeydown({key:'ArrowRight',preventDefault:noop,stopPropagation:noop})
  assert.match(canvas['aria-label'],/10, 0 m/)
  canvas.clientWidth=350;drawWinterMap(canvas,name,false)
  assert.ok(canvas.height>canvas.width)
  canvas.clientWidth=700
 }
 assert.equal(colours.size,4)
}finally{
 if(prior)Object.defineProperty(globalThis,'document',prior)
 else delete globalThis.document
}
console.log('PASS  Winter plant, collector hoist, remote tower, survey layers and distant terrain')
