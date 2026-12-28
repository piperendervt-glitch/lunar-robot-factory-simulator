// Indoors the visitor's helmet is off. It leaves the head only in air, hangs
// on the pack where it touches nothing but the pack, and is on again before
// the lock is emptied.
import assert from 'node:assert/strict'
import {readFileSync,existsSync} from 'node:fs'
import * as T from 'three'
import {passage} from '../src/trial-pass.mjs'
import {vrOptions,loadWalk,chooseWalk} from '../src/vr-options.mjs'
import {suitModel,suitFit} from '../src/suit-model.mjs'
import {suitRig} from '../src/suit-rig.mjs'
import {suitGait} from '../src/suit-gait.mjs'
// Off to begin with: the visitor keeps the helmet on.
const kept={}
loadWalk(()=>({}),(k,v)=>{kept[k]=v})
assert.equal(vrOptions.bare,false)
chooseWalk('vrWalk:bare');assert.equal(kept.vrWalk.bare,true)
loadWalk(()=>kept.vrWalk,()=>{});assert.equal(vrOptions.bare,true)
for(const out of [false,true])assert.ok(!passage(out,false).cues.some(c=>c[1].startsWith('helmet')))
const way={in:passage(false,true),out:passage(true,true)},at=(k,type)=>way[k].cues.find(c=>c[1]===type)[0]
assert.equal(way.in.air(at('in','helmet-off')),1,'the lock is full when the helmet comes off')
assert.ok(way.in.air(at('in','helmet-off')-.1)<1,'and not long before')
// The ring snaps shut 1.8 s into the recording.
assert.equal(way.out.air(at('out','helmet-on')+1.8),1,'no air leaves until the ring is locked')
for(const out of [false,true])for(const helmet of [false,true]){
 const {hold,cues,air}=passage(out,helmet)
 assert.equal(air(hold-.4),out?0:1,'the hatch opens on '+(out?'a vacuum':'air'))
 assert.deepEqual(cues.map(c=>c[0]),cues.map(c=>c[0]).toSorted((a,b)=>a-b))
 for(const [t,type] of cues){assert.ok(t<hold-.4);assert.ok(existsSync(new URL('../src/audio/trial/'+type+'.ogg',import.meta.url)),type)}
}
function pose(bare){
 const root=suitModel({far:true,firstPerson:true,person:1,head:true}),rig=suitRig(root,{firstPerson:true})
 rig.pose(suitGait({},{x:0,y:0,z:0,time:0,yaw:0,ground:()=>0,reset:true},suitFit),{eye:new T.Vector3(0,.13,1.6),bare})
 root.updateMatrixWorld(true)
 const mesh=root.children[0],v=new T.Vector3(),box={}
 mesh.skeleton.update()
 for(const l of root.userData.links){
  const b=box[l.name]=new T.Box3()
  for(let i=l.first;i<l.end;i++)b.expandByPoint(mesh.getVertexPosition(i,v))
 }
 return {box,index:mesh.geometry.index.array,links:root.userData.links}
}
const on=pose(false),off=pose(true)
assert.ok(on.box.helmet.containsBox(on.box.head),'the head is inside the helmet')
assert.ok(off.box.head.min.distanceTo(on.box.head.min)<1e-6,'the head stays where it was')
// Forward is +y. The ring meets the pack, the rest is behind it.
const {helmet,plss,head}=off.box
assert.ok(Math.abs(helmet.max.y-plss.min.y)<.12&&helmet.max.y>plss.min.y-.01,'the helmet touches the pack')
assert.ok(helmet.min.y<plss.min.y-.35&&helmet.max.y<head.min.y-.2,'and hangs behind it')
assert.ok(helmet.min.z>.95&&helmet.max.z<head.max.z,'below the top of the head')
assert.ok(Math.abs(helmet.min.x+helmet.max.x)<.03,'in the middle')
// Neither the head nor the pack is drawn before the wearer's own eyes, they
// only cast a shadow. Their triangles are the last of the index.
const rank=new Map(Array.from(off.index,(v,i)=>[v,i])),first=n=>{const l=off.links.find(l=>l.name===n);return rank.get(l.first)}
for(const n of ['head','helmet','plss'])assert.ok(first(n)>first('hand1')&&first(n)>first('hut'),n)
const sensor=readFileSync(new URL('../src/sensor.mjs',import.meta.url),'utf8')
assert.match(sensor,/visor\.value=helmet&&!helmet\.off\?/)
