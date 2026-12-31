import assert from 'node:assert/strict'
import * as T from 'three'
import {plan} from '../src/future-plan.mjs'
import {rideCar,yardZero,traffic} from '../src/future-ride.mjs'
import {crew,crewAt} from '../src/future-crew.mjs'
import {pack} from '../src/assemblies.mjs'
import {spotter} from '../src/future-spotters.mjs'
import {inspectors} from '../src/future-inspectors.mjs'
import {suitModel} from '../src/suit-model.mjs'

const {abs,hypot,max,cos,sin}=Math
const fps=24
const spotters=crewAt(plan,0).filter(p=>p.task==='signal')
assert.equal(spotters.length,2)
// Check the invitation against the real suspension and convoy poses,
// independently of the spotting stations' distance cues. Cover both
// shuttles and the three excavators, including the pass after the film.
for(const p of spotters){
 const reference=spotter(p,-24)
 let prev,velocity=0,gap=0,neck=0,shift=0
 const bursts=[],heights=new Set(),kinds=new Set()
 for(let k=-Math.floor(yardZero*fps);k<=180*fps;k++){
  const t=k/fps,q=spotter(p,t)
  neck=max(neck,hypot(q.nod,q.look))
  assert.ok(abs(q.turn)<=.5&&abs(q.sway)<=.036)
  assert.ok(q.wave>=0&&q.wave<=1&&abs(q.sweep)<=.29*q.wave)
  if(prev){
   assert.ok(abs(q.wave-prev.wave)*fps<1.21)
   assert.ok(abs(q.turn-prev.turn)*fps<.4)
   assert.ok(hypot(q.look-prev.look,q.nod-prev.nod)*fps<.2)
   const v=(q.wave-prev.wave)*fps
   assert.ok(abs(v-velocity)<.21)
   velocity=v
  }
  if(q.wave>0){
   const elapsed=t+yardZero,{lead,column}=traffic(elapsed)
   const approaching=[lead,rideCar(elapsed),...column].map((v,id)=>{
    const x=p.x-v.x,y=p.y-v.y
    return {id,d:hypot(x,y),closing:v.v*(x*cos(v.yaw)+y*sin(v.yaw))}
   }).filter(a=>a.closing>0&&a.d<38)
   assert.ok(approaching.length,'unprompted signal at '+t)
   if(!prev?.wave)bursts.push({duration:0,height:0})
   const burst=bursts.at(-1)
   burst.duration+=1/fps
   burst.height=max(burst.height,q.wave)
   for(const a of approaching)kinds.add(a.id)
   gap=max(gap,Math.min(...approaching.map(a=>a.d)))
  }else shift=max(shift,abs(q.sway))
  prev=q
 }
 for(const b of bursts){
  assert.ok(b.duration>1.9&&b.duration<3.5)
  heights.add(b.height)
 }
 assert.equal(kinds.size,5)
 assert.ok(neck<=.2&&shift>.03)
 assert.ok(heights.size>=7&&bursts.length>=8&&bursts.length<15)
 assert.deepEqual(spotter(p,-24),reference)
 console.log('PASS approaching traffic',p.side,{gestures:bursts.length,gap,neck,shift})
}

// Measure the actual rig too. Both hands and the helmet must turn
// with the chest, while each foot remains on exactly the same print.
{
 const party=crew(plan,{mesh:fn=>new T.Mesh(pack(fn))}),quiet=new T.Quaternion()
 const prior=new Map(),hand=new T.Vector3(),head=new T.Vector3(),q=new T.Quaternion()
 let drift=0,angle=0,change=0,ring=0,clearance=Infinity
 for(let k=-110*fps;k<=180*fps;k++){
  party.update(spotters[0],{elapsed:yardZero+k/fps},{density:1})
  party.root.updateMatrixWorld(true)
  for(const [i,p] of spotters.entries()){
   const {skeleton}=party.root.children[2+i]
   const helmet=skeleton.getBoneByName('helmet')
   ring=max(ring,helmet.quaternion.angleTo(quiet))
   head.setFromMatrixPosition(helmet.matrixWorld)
   hand.set(-p.side*.049,0,-.104).applyMatrix4(skeleton.getBoneByName('hand'+p.side).matrixWorld)
   clearance=Math.min(clearance,head.distanceTo(hand))
   for(const bone of skeleton.bones){
    q.setFromRotationMatrix(bone.matrixWorld)
    if(!prior.has(bone))prior.set(bone,{q:q.clone(),delta:0,ref:bone.matrixWorld.clone()})
    const before=prior.get(bone)
    const delta=q.angleTo(before.q)
    angle=max(angle,delta)
    change=max(change,abs(delta-before.delta))
    before.q.copy(q)
    before.delta=delta
    if(bone.name.startsWith('boot'))for(let j=0;j<16;j++)
     drift=max(drift,abs(before.ref.elements[j]-bone.matrixWorld.elements[j]))
   }
  }
 }
 assert.ok(angle<.12&&change<.021&&drift<1e-7&&ring<=.20&&clearance>.4)
 console.log('PASS spotter joints at 24 fps',{angle,change,drift,ring,clearance})
}

// A shared indexed cut must not couple the inspector to a colleague.
// Sample the actual glove, sole and helmet at every film exposure.
const suit=suitModel({far:true,person:5})
const corners=suit.children[0].geometry.attributes.position.count
const link=name=>suit.userData.links.find(l=>l.name===name).first
const prepare=inspectors(suit),station=Array.from({length:7},(_,id)=>prepare(id))
const first=station[0],g=first.geometry
assert.ok(g.attributes.position.count<corners/2)
assert.equal(g.index.count,corners)
assert.equal(new Set(station.map(o=>o.skeleton)).size,7)
let neck=0,velocity=0,ankleError=0,smallestMove=Infinity
const origin=new T.Quaternion(),v=new T.Vector3()
for(const actor of station){
 assert.ok(actor.castShadow&&actor.receiveShadow&&actor.geometry===g)
 const bones=actor.skeleton.bones,head=actor.skeleton.getBoneByName('helmet')
 const boots=[-1,1].map(s=>g.index.getX(link('boot'+s)))
 const gloves=[-1,1].map(s=>g.index.getX(link('hand'+s)))
 const rest=boots.map(i=>new T.Vector3().fromBufferAttribute(g.attributes.position,i))
 const legs=[-1,1].map(s=>{
  const i=bones.findIndex(b=>b.name==='shin'+s)
  const fixed=new T.Vector3().setFromMatrixPosition(suit.userData.links.find(l=>l.name==='boot'+s).matrix)
  return {fixed,shin:bones[i],local:fixed.clone().applyMatrix4(actor.skeleton.boneInverses[i])}
 })
 // Both arms must take part. Check every two-second interval for
 // movement, not just the highest gesture in a five-minute take.
 const start=[new T.Vector3(),new T.Vector3()],sweep=[new T.Box3(),new T.Box3()]
 let moved=0
 assert.ok(bones.length<=16)
 const range=new T.Box3(),previous=bones.map(b=>b.quaternion.clone())
 for(let k=0;k<=322*fps;k++){
  actor.userData.inspect(k/fps)
  neck=max(neck,head.quaternion.angleTo(origin))
  for(let j=0;j<bones.length;j++){
   const q=bones[j].quaternion
   if(k)velocity=max(velocity,q.angleTo(previous[j])*fps)
   previous[j].copy(q)
  }
  for(let j=0;j<2;j++){
   assert.ok(actor.getVertexPosition(boots[j],v).distanceTo(rest[j])<1e-7)
   const {fixed,shin,local}=legs[j]
   ankleError=max(ankleError,v.copy(local).applyMatrix4(shin.matrixWorld).distanceTo(fixed))
   actor.getVertexPosition(gloves[j],v)
   range.expandByPoint(v)
   sweep[j].expandByPoint(v)
   if(k%(2*fps)===0)start[j].copy(v)
   moved=max(moved,v.distanceTo(start[j]))
  }
  if(k%(2*fps)===2*fps-1){
   smallestMove=Math.min(smallestMove,moved)
   moved=0
  }
 }
 for(const box of sweep)assert.ok(box.max.z-box.min.z>.12)
 assert.ok(range.max.z-range.min.z>.12)
 assert.ok(range.max.y<.455&&range.min.y>-.455)
 actor.userData.inspect(237)
 const pose=bones.map(b=>b.matrixWorld.clone())
 actor.userData.inspect(29)
 actor.userData.inspect(237)
 assert.deepEqual(bones.map(b=>b.matrixWorld),pose)
}
assert.ok(neck<=.20&&velocity<1.4)
assert.ok(ankleError<1e-7&&smallestMove>.025)
console.log('PASS seven inspection stations',{neck,velocity,ankleError,smallestMove,corners,vertices:g.attributes.position.count})

// First entrant on the HOME grate. Check all vertices against the
// inner edge of the 39 mm radius handrail during two outward gestures.
const entrant=station[4],rail=-.86+.039
let clearance=Infinity
for(const t of [79.375,235.25]){
 entrant.userData.inspect(t)
 for(let i=0;i<g.attributes.position.count;i++){
  entrant.getVertexPosition(i,v)
  const x=-.34+cos(-.29)*v.x-sin(-.29)*v.y
  clearance=Math.min(clearance,x-rail)
 }
}
assert.ok(clearance>.015)
console.log('PASS HOME handrail',{clearance})
