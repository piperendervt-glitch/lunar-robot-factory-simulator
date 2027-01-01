import assert from 'node:assert/strict'
import {Scene,Box3,Raycaster,Vector3} from 'three'
import {townView} from '../src/town-view.mjs'
import {tileWork} from '../src/erection-view.mjs'
import {init} from '../src/sim.mjs'
import {architectureQuote} from '../src/architecture.mjs'
import {packMembers} from '../src/erection.mjs'
import {identify,debugPlot} from '../src/debug-target.mjs'

const scene=new Scene(),draw=townView(scene)
const part=k=>scene.getObjectByName('workshop-'+k)
const photo={level:'photoreal',density:3},eye={x:4,y:-6,z:2}
const w=init()
const m=w.workshop={x:4,y:-10,z:.1,bench:true,mast:0}
const render=(state=w,preset=photo)=>{
 const saved=structuredClone(state)
 draw(state,null,eye,()=>0,false,null,preset,debugPlot,1)
 scene.updateMatrixWorld(true)
 scene.traverseVisible(obj=>{
  if(!obj.geometry)return
  for(const key of ['position','normal','color'])assert.ok(obj.geometry.attributes[key].array.every(Number.isFinite))
 })
 assert.deepEqual(state,saved)
}
const box=name=>new Box3().setFromObject(part(name),true)
const check=(a,b)=>assert.ok(Math.abs(a-b)<.0001,[a,b])
render()
assert.ok(part('bench')&&!part('rails'))
const simple=part('bench').geometry
render(structuredClone(w))
assert.equal(part('bench').geometry,simple)
m.rails=true
render()
assert.ok(part('rails')&&!part('jacks'))
m.hoist=true
m.mast=1
const j=w.lineWork={town:true,plan:{kind:'rig',step:'mast'},bays:[{x:4,y:-10,z:.1}],phase:'assemble',q:0}
render()
const base=box('posts').max.z
j.q=.41
render()
check(box('posts').max.z,base+1)
assert.ok(!part('course'))
j.q=.85
render()
assert.ok(part('course'))
check(box('course').max.z,base)
m.mast=3
m.gantry=true
j.plan.step='proof'
j.q=.5
render()
check(part('weight').position.z,m.z+.07575+1.25)
check(part('grip').position.z-part('weight').position.z,.242-.07575)
m.proof=true
m.mill=true
j.phase='form'
j.forming=2
j.q=.15
render()
check(box('stock').max.x-box('stock').min.x,2)
const toolStart=part('cutter').position.x
j.q=.35
render()
assert.ok(part('cutter').position.x>toolStart)
m.away=m.travelling=true
const q=architectureQuote(w,{kind:'hangar',x:8,y:-14,rot:2})
assert.equal(q.err,'')
const bay={pieces:q.pieces,x:8,y:-14,z:q.pieces[0].z,rot:2,progressive:true,staged:q.kg,partsDone:0}
j.bays=[bay]
packMembers(bay,140,false)
j.plan={kind:'hangar'}
j.phase='setRig'
render()
assert.ok(!part('jacks')&&part('bench')&&part('rails'))
m.travelling=false
bay.rigged=true
j.phase='assemble'
bay.partsDone=2
bay.unitQ=.45
render()
assert.equal(tileWork(bay).p.kind,'post')
check(part('section0').position.z,bay.z+.5)
assert.ok(part('section1')&&!part('section2'))
bay.partsDone=6
bay.unitQ=.78
render()
assert.equal(tileWork(bay).p.kind,'beam')
check(part('section0').position.z,bay.z+2.92)
const roof=bay.pieces.find(p=>p.kind==='roof')
const n=bay.pieces.indexOf(roof)
assert.equal(roof.panels,16)
bay.partsDone=n
bay.unitQ=.51
render()
assert.equal(tileWork(bay).p,roof)
assert.ok(part('load')&&!part('tiles')&&part('tracks'))
check(part('load').position.z,bay.z+3.071)
check(part('jacks').position.x,bay.x)
const detail=part('jacks').geometry
render(w,{level:'low',density:1})
assert.ok(part('jacks').geometry.attributes.position.count<detail.attributes.position.count)
bay.partsDone+=4
render()
const tiles=part('tiles').geometry
const down=(x,y)=>new Raycaster(new Vector3(x,y,bay.z+4),new Vector3(0,0,-1)).intersectObject(part('tiles')).length
assert.ok(down(bay.x+.75,bay.y-.75))
assert.equal(down(bay.x+.75,bay.y-.25),0)
bay.unitQ=.78
render(structuredClone(w))
assert.equal(part('tiles').geometry,tiles)
check(part('load').position.x,8+.75)
bay.partsDone=n+16+4
render()
assert.equal(tileWork(bay).p.kind,'wall')
assert.equal(tileWork(bay).done,4)
assert.ok(box('tiles').max.z<bay.z+.53)
assert.ok(box('tiles').min.x<bay.x-1)
bay.partsDone+=16
render()
assert.ok(box('tiles').max.z>bay.z+2.45)
bay.partsDone+=2*24+5
render()
assert.ok(!part('tiles')&&!part('load'))
check(part('grip').position.y,bay.y+1.25)
w.buildings.push(...bay.pieces)
delete w.lineWork
m.away=false
render()
assert.ok(part('jacks')&&!part('tracks'))
check(part('jacks').position.x,m.x)
let door=false
scene.traverseVisible(o=>{
 if(!o.isMesh||identify({object:o,faceIndex:0},w).kind!=='building')return
 const n=o.geometry.attributes.position.count/3
 door||=identify({object:o,faceIndex:n-1},w).part==='door'
 assert.equal(identify({object:o,faceIndex:n},w).part,'不明')
})
assert.ok(door)
draw(null)
assert.ok(!part('bench')&&!part('rails')&&!part('posts'))
console.log('PASS staged workshop, 1 m lift, proof, gantry transport, rotated tile counts, LOD and reload')
