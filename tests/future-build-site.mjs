import assert from 'node:assert/strict'
import * as T from 'three'
import {buildSite} from '../src/future-build-site.mjs'
import {futureView} from '../src/future-view.mjs'
import {plan} from '../src/future-plan.mjs'
import {projectPlans,projectFrame} from '../src/future-project.mjs'
import {projectImage} from '../src/project-ui.mjs'
import {machines} from '../src/future-machines.mjs'
import {pack} from '../src/assemblies.mjs'

// Entering another quality after cancelling the loading card disposes
// the partial view before the generator has reached its final return.
for(const cinematic of [false,true]){
 let cancel
 const pending=futureView({preview:{cinematic},onCancel:f=>{cancel=f}})
 assert.equal(pending.next().done,false)
 pending.return()
 assert.doesNotThrow(()=>cancel())
}

const scene=new T.Scene(),models={}
const plates=new T.Mesh(),road=new T.Group()
models.signs=new T.Group()
models.signs.add(plates,road)
for(const key of ['fleet','excavators','field','shells','docks','factory','terraces','domes'])models[key]=new T.Group()
const marker={}
scene.userData.siteSun={surveyLight:{value:marker}}
for(const p of [plan.hall,...plan.homes,...plan.greenhouses,plan.store]){
 const g=new T.Group()
 g.position.copy(p)
 models.shells.add(g)
}
for(const _ of plan.shops){
 const o=new T.Group()
 o.name='workshop'
 models.factory.add(o)
}
const kit={install(){},mesh:fn=>new T.Mesh(pack(fn))}
const view=buildSite(scene,kit,plan,models,new T.Group())
const mesh=scene.getObjectByName('construction')
let max=0
for(const id of Object.keys(projectPlans)){
 const at=months=>projectFrame({project:{months,plan:id}})
 for(let i=0;i<=at(0).total;i+=.25){
  const p=projectImage({plan:id},i)
  view.apply(p)
  assert.equal(models.factory.children.filter(o=>o.visible).length,Math.floor(p.shop))
  assert.equal(models.shells.children.filter(o=>o.visible).length,p.home+p.farm+p.hall+p.store)
  assert.equal(models.domes.visible,p.dome===plan.domes.length)
  assert.equal(models.signs.visible,!!p.road)
  if(p.road){
   assert.equal(plates.visible,p.complete)
   assert(road.visible)
  }
  assert.equal(scene.userData.siteSun.surveyLight.value,null)
  max=Math.max(mesh.count,max)
  assert(mesh.count<=mesh.instanceMatrix.count)
  assert(mesh.instanceMatrix.array.subarray(0,16*mesh.count).every(Number.isFinite))
  view.restore()
  assert(!mesh.visible)
  assert(models.signs.visible&&plates.visible)
  assert(models.factory.children.every(o=>o.visible))
  assert(models.shells.children.every(o=>o.visible))
  assert.equal(scene.userData.siteSun.surveyLight.value,marker)
 }
}
assert(max>0)
// A seek at fixed camera must change the draw counts, even when no
// object crosses a detail boundary. Returning to the ride restores all.
const rig=machines(plan,kit)
const at=months=>projectFrame({project:{months}})
for(const p of [at(0),at(60),at(140),at(0),null]){
 kit.construction=p
 rig.update(plan.stop,{time:53},{density:3})
 for(const k of ['crane','head','carrier','paver']){
  const n=rig.root.children.reduce((n,o)=>n+(o.name===k+'s'&&o.visible?o.count:0),0)
  assert.equal(n,(p??at(999))[k])
 }
}
console.log('PASS construction visibility, parts, fleet counts and survey restoration')
