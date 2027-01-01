import assert from 'node:assert/strict'
import {Scene,Box3,Raycaster,Vector3} from 'three'
import {townView} from '../src/town-view.mjs'
import {tileWork} from '../src/erection-view.mjs'
import {init} from '../src/sim.mjs'
import {architectureQuote} from '../src/architecture.mjs'
import {packMembers} from '../src/erection.mjs'
import {towerStage,towerStages} from '../src/tower-erection.mjs'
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
// The drive and boom start low. Both rise on the climbing collar while
// a loose mast section slides under it. Test at full outreach, rotated.
const p=architectureQuote(w,{kind:'crane',x:12,y:-12,rot:1}).pieces[0]
const tower={pieces:[p],x:p.x,y:p.y,z:p.z,rot:p.rot,rigged:true,progressive:true,staged:p.kg}
packMembers(tower,140,true)
assert.equal(p.stages,towerStages)
w.lineWork={town:true,plan:{kind:'crane'},bays:[tower],phase:'assemble',q:0}
m.away=true
function stage(n,u=0,h=0){
 tower.partsDone=n;tower.unitQ=u;tower.craneStage=towerStage(n,u,h)
 render()
}
stage(3)
assert.ok(part('footing')&&!part('bearing')&&!part('jib'))
stage(8)
check(box('footing').max.z,p.z+.38)
stage(12)
assert.ok(part('bearing')&&part('jib')&&!part('mast'))
stage(14)
check(box('jib').max.y,p.y+1.96)
stage(16)
check(box('jib').max.y,p.y+3.96)
assert.ok(box('jib').max.z<p.z+2)
stage(21,.06)
const oldJib=part('jib').geometry,oldMast=part('mast').geometry
const seat=box('mast').min.z
stage(21,.45)
assert.equal(part('jib').geometry,oldJib)
assert.equal(part('mast').geometry,oldMast)
check(box('infeed').max.z,box('mast').min.z)
check(part('infeed').position.x,p.x+1.25)
stage(21,.81)
check(part('infeed').position.x,p.x)
check(box('infeed').min.z,seat)
const height=box('jib').max.z
stage(22)
check(box('jib').max.z,height)
stage(28,.14)
check(box('jib').max.z,p.z+11.9215)
assert.ok(part('hook')&&!part('infeed'))
check(part('ballast').position.y,p.y+4)
const hookZ=part('hook').position.z
stage(28,.5,1.25)
check(part('hook').position.z,hookZ+1.25)
check(part('ballast').position.z,1.25+.078)
stage(28,.99)
check(part('ballast').position.y,p.y+.8)
check(part('ballast').position.z,p.z+.278)
delete tower.craneStage
tower.accepted=1;tower.partsDone=towerStages
w.buildings.push({...p,id:808})
render()
assert.ok(!part('footing')&&!part('jib')&&!part('ballast')&&!part('mast'))
draw(null)
assert.ok(!part('bench')&&!part('rails')&&!part('posts'))
console.log('PASS staged workshop, 1 m lift, proof, gantry transport, rotated tiles, self-erecting crane, LOD and reload')
