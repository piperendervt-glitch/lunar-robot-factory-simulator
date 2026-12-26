import assert from 'node:assert/strict'
import {Scene,Raycaster,Vector3,MeshStandardMaterial} from 'three'
import {pack} from '../src/assemblies.mjs'
import {courses,buildingLevel,apronDust,dustFoot} from '../src/building-finish.mjs'
import {preset} from '../src/graphics.mjs'
import {drawMember} from '../src/town-hardware.mjs'
import {townView} from '../src/town-view.mjs'
import {STRIDE,ground} from '../src/terrain.mjs'
import {driverView} from '../src/driver-view.mjs'
import {driverScene} from './driver-scenes.mjs'

const photo=preset('photoreal')
for(const level of ['low','medium','vr'])assert.equal(buildingLevel(preset(level),1),-1)
for(const level of ['high','ultra','photoreal']){
 const g=preset(level)
 assert.deepEqual([3,22,50].map(r=>buildingLevel(g,r)),[2,1,0])
 assert.equal(buildingLevel(g,27,1),1)
 assert.equal(buildingLevel(g,27,0),0)
}
const wall={x:0,y:0,z:0,kind:'wall',material:'ceramic',rot:0}
const plates=courses(wall)
assert.deepEqual(plates,courses({...wall}))
assert.ok(plates.every(p=>Math.abs(p.angle)*180/Math.PI>=.2&&Math.abs(p.angle)*180/Math.PI<=.5))
assert.ok(new Set(plates.map(p=>p.w)).size>2&&new Set(plates.map(p=>p.tint)).size>=3)
const make=(p,level)=>pack(()=>drawMember(p,level===2,false,false,level))
const tri=(p,l)=>make(p,l).attributes.position.count/3
for(const p of [wall,{...wall,kind:'roof',sand:.125},{...wall,kind:'post'}]){
 const [a,b,c]=[0,1,2].map(l=>tri(p,l))
 assert.ok(a<b&&b<c&&c<3000)
}
const shape=make(wall,2)
const {finish,surf,position,dust}=shape.attributes
const gloss=new Set()
for(let i=0;i<finish.count;i++)if(finish.getX(i)===6)gloss.add(surf.getY(i))
assert.ok(gloss.size>=3)
assert.ok(make({...wall,material:'fiber'},2).attributes.finish.array.includes(10))
const w={terrain:{pressure:{},trackRev:0},landers:[],buildings:[wall],habitats:[]}
const apply=()=>dustFoot(shape,w,wall,-.1)
apply()
assert.ok(dust.array.every(d=>d===0))
w.terrain.pressure[13*STRIDE]=9800
w.terrain.trackRev++
apply()
const afterWheel=Math.max(...dust.array)
assert.ok(afterWheel>0)
w.landers.push({x:2,y:5,left:1})
apply()
assert.equal(Math.max(...dust.array),afterWheel)
w.landers[0].left=0
apply()
assert.ok(Math.max(...dust.array)>afterWheel)
assert.ok(apronDust(w,{...wall,shots:5})>apronDust(w,wall))
for(let i=0;i<position.count;i++)if(position.getZ(i)>.25)assert.equal(dust.getX(i),0)
const scene=new Scene(),draw=townView(scene)
const pod=kind=>({x:0,y:0,z:0,kind,rot:0,id:51,doors:[],inflate:1,feet:[-.1,-.1,-.1,-.1]})
w.buildings=[]
for(const kind of ['pod','tunnel','lock']){
 const a=pod(kind),b={...pod('tunnel'),x:2,id:52}
 w.habitats=[a,b]
 const hit=()=>{
  const saved=structuredClone(w)
  draw(w,null,new Vector3(),undefined,false,null,photo)
  assert.deepEqual(w,saved)
  scene.updateMatrixWorld(true)
  return new Raycaster(new Vector3(0,0,1.1),new Vector3(1,0,0)).intersectObject(scene,true)[0].distance
 }
 assert.ok(hit()<1)
 a.doors=[{to:b.id,open:true}]
 b.doors=[{to:a.id,open:true}]
 assert.ok(hit()>2.5)
}
draw(null)
// The head and sled are initially colocated. Only the lift foundation
// descends to the soil. A firing updates the dust field in place.
const line=driverScene(),d=line.driver
const track=new Scene(),rail=driverView(track,new MeshStandardMaterial())
const head=(dist,quality=photo)=>{
 const before=structuredClone(line)
 const goal=new Vector3(d.x,d.y,d.z0),eye=goal.clone().add(new Vector3(dist,0,1))
 rail(line,eye,(x,y)=>ground(x,y,line),goal,quality)
 assert.deepEqual(line,before)
 let bay
 track.traverseVisible(o=>{
  if(!o.isMesh||o.position.x!==d.x||o.position.y!==d.y||o.position.z!==d.z0+1)return
  o.geometry.computeBoundingBox()
  if(o.geometry.boundingBox.min.z<-.95)bay=o.geometry
 })
 assert.ok(bay)
 return bay
}
const close=head(5)
const load=()=>Math.max(...close.attributes.dust.array)
assert.equal(load(),0)
d.shots=1
assert.equal(head(5),close)
assert.ok(load()>0)
const triangles=g=>g.attributes.position.count/3
const mid=head(22),far=head(40)
assert.ok(triangles(close)>triangles(mid)&&triangles(mid)>triangles(far))
assert.equal(triangles(head(5,preset('medium'))),triangles(far))
assert.equal(triangles(head(5)),triangles(close))
rail(null,new Vector3(),ground,new Vector3())
assert.equal(track.children.length,0)
console.log('PASS  Faceted covers, graded detail, local dust and free pressure hatches')
