import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {indoorOnly,roomExits,rearSpawn,rearRails,passages,destinations} from '../src/trial-passages.mjs'
import {cropModel,passageModel} from '../src/room-passage.mjs'
import {readRoom,roomGround} from '../src/room-view.mjs'
import {doors} from '../src/trial-doors.mjs'
import {bridgeDoor,bridgeExits} from '../src/trial-arrival.mjs'
import {between} from '../src/trial-pass.mjs'
import {moonWalk} from '../src/trial-walk.mjs'

const rooms={}
for(const k of ['home','dome'])rooms[k]=await readRoom(readFileSync(new URL('../src/rooms/'+k+'.bin',import.meta.url)))
const crop=cropModel()
rooms.crop=crop.room
const homes=[...doors.filter(d=>d.stop),...indoorOnly]
assert.equal(homes.length,19)
assert.equal(bridgeExits(doors).find(d=>d.from==='tube').to.stop,'H10')

// Spawn at each end in turn. A test starting by the lit grips missed a
// 10 m strip of enamel across the aisle between WASH and LAUNDRY.
{
 const home=rooms.home,g=roomGround(home),walk=moonWalk(g),u={helmet:{},az:0}
 function visit(x,y){
  const e=walk.e
  u.az=Math.atan2(y-e.y,x-e.x)-Math.PI/2
  for(let i=0;i<500&&Math.hypot(x-e.x,y-e.y)>.04;i++){
   walk.play(u,1/30,{fast:true,keys:{x:0,y:1}})
   assert.ok(!e.move.blocked,'HOME blocked at '+[e.x,e.y,e.z])
  }
  assert.ok(Math.hypot(x-e.x,y-e.y)<.04)
 }
 const aisle=[[-2.3,-13],[-2.3,2.75],[0,2.75]]
 walk.put(u,{...home.door,z:0})
 for(const p of aisle)visit(...p)
 visit(0,10.5)
 for(const [x,y] of rearRails)assert.ok(Math.hypot(x-walk.e.x,y-walk.e.y)<1.7)
 walk.put(u,rearSpawn)
 for(const p of aisle.reverse())visit(...p)
 visit(home.door.x,home.door.y)
 assert.ok(g.solid(0,11.7,0,.27))
 for(const x of [-3.55,3.55])assert.ok(g.solid(x,8.1,0,.27))
}
for(const arrival of [false,true]){
 const n=passages(arrival?bridgeDoor:null)
 assert.equal(n.exits.length,arrival?22:21)
 const bridge=n.exits.find(d=>d.to.room==='bridge')
 assert.equal(bridge?.to.at,arrival?'tube':undefined)
 for(const d of homes){
  const choices=roomExits(d,rooms[d.room],arrival),hall=choices.at(-1)
  if(d.out){
   assert.equal(choices[0].to,null)
   assert.equal(choices[0].out,d.out)
  }else assert.equal(choices.length,1)
  assert.equal(hall.to.room,arrival?'arrival-passage':'passage')
  const id=hall.to.at,entry=n.door(id),back=n.exits.find(p=>p.id===id)
  assert.equal(n.ground.support(entry.x,entry.y),entry.z)
  assert.equal(back.to.out,d.out)
  assert.equal(back.to.dome,d.dome)
  assert.equal(back.to.at,'passage')
  // The two sleeves must be reachable on the actual baked floor.
  const g=d.room==='crop'?crop.network.ground:roomGround(rooms[d.room])
  if(d.room==='home'){
   assert.equal(g.solid(rearSpawn.x,rearSpawn.y,0,.27),false)
   assert.equal(g.support(rearSpawn.x,rearSpawn.y,0),0)
  }
  for(const exit of choices){
   const [x,y]=exit.rails[0],a=d.room==='dome'?x-d.out.x:x,b=d.room==='dome'?y-d.out.y-18.4:y
   const cy=b+(d.room==='home'&&exit===hall?-.55:.55)
   assert.equal(g.solid(a,cy,0,.27),false,[d.stop,a,cy])
   assert.ok(g.support(a,cy,0)!=null)
  }
 }
 // At each junction every destination is indicated exactly once.
 for(const node of n.nodes){
  const routes=node.ways.flatMap(w=>destinations(node,w))
  assert.deepEqual(routes.map(([id])=>id).sort(),n.exits.map(d=>d.id).sort())
 }
 // Walk every incline both ways, with the production gait and step
 // limits. The opposite rail must stop the walker at the wall.
 const walk=moonWalk(n.ground),u={helmet:{},az:0}
 for(const {a,b,dx,dy,length} of n.runs){
  for(const [from,to] of [[a,b],[b,a]]){
   walk.put(u,{...from,yaw:Math.atan2(to.y-from.y,to.x-from.x)})
   for(let i=0;i<Math.ceil(length*30/1.8)+10&&Math.hypot(walk.e.x-to.x,walk.e.y-to.y)>.04;i++)walk.play(u,1/30,{fast:true,keys:{x:0,y:1}})
   assert.ok(Math.hypot(walk.e.x-to.x,walk.e.y-to.y,walk.e.z-to.z)<.1,JSON.stringify([to.x,to.y,walk.e.x,walk.e.y,walk.e.z]))
  }
  assert.ok(n.ground.solid((a.x+b.x)/2+dy,(a.y+b.y)/2-dx,0,.27))
 }
}
for(const t of [0,.5,between.hold])assert.equal(between.air(t),1)
assert.deepEqual(between.cues,[[0,'hatch']])
const model=passageModel(bridgeDoor)
model.update(0)
model.lightAt([0,0,1.5],new Float32Array(12))
assert.ok(model.root.children.some(o=>!o.visible))
assert.equal(crop.network.ground.support(0,18),0)
assert.equal(crop.network.ground.solid(.9,0,0,.27),true)
for(const part of crop.root.children)assert.ok(part.geometry.attributes.position.array.every(Number.isFinite))
for(const mesh of model.root.children)assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite))
console.log('PASS pressurised passages, round trips to all homes, greenhouses and the shuttle terminal')
import {annexScene,transfer,office,deck,officeLift,liftWall} from '../src/trial-annex.mjs'
import {litDoors,nearDoor} from '../src/trial-doors.mjs'
import {trialGround,readGround} from '../src/trial-ground.mjs'
import {gunzipSync} from 'node:zlib'

// Outside the lift use the actual baked floor of the open hall.
const floor=trialGround(readGround(gunzipSync(readFileSync(new URL('../src/tex/trial-ground.bin',import.meta.url)))))
const out=officeLift.out
assert.ok(!liftWall(out.x,out.y,.27)&&!floor.solid(out.x,out.y,out.z,.27))
assert.ok(Math.abs(floor.support(out.x,out.y)-out.z)<.05)
assert.equal(nearDoor(out.x,out.y,out.z,[officeLift]),officeLift)
assert.ok(liftWall(621,office.y+2.23,.27))
const lit=litDoors()
lit.update(1,true)
lit.root.traverse(m=>{if(m.isMesh)assert.ok(m.geometry.attributes.position.array.every(Number.isFinite))})
for(const arrival of [false,true]){
 const n=passages(arrival?bridgeDoor:null)
 for(const [id,a,kind] of [['B1',office,'office'],['B2',deck,'kiln']]){
  const target=n.exits.find(e=>e.id===id).to,scene=annexScene(kind,arrival)
  assert.equal(target.room,kind)
  assert.equal(scene.exits[0].to.at,id)
  assert.equal(scene.exits[0].to.room,arrival?'arrival-passage':'passage')
  const u={helmet:{},az:0},walk=moonWalk(scene.ground)
  const entering=transfer({scene:{}},target,true,true)
  const leaving=transfer({scene},scene.exits[0].to,false,true)
  if(kind==='office'){
   assert.equal(entering,between)
   assert.equal(leaving,between)
   assert.equal(scene.exits[1].out,out)
   assert.equal(transfer({scene},null,true,true).air(4),0)
  }else{
   assert.equal(entering.air(4),0)
   assert.equal(leaving.air(4),1)
   assert.ok(entering.cues.some(q=>q[1]==='helmet-on'))
   assert.ok(leaving.cues.some(q=>q[1]==='helmet-off'))
  }
  for(const origin of ['lock','passage']){
   const entry=scene.door(origin)
   walk.put(u,entry)
   assert.ok(walk.free(entry.x,entry.y,entry.z))
   for(let i=0;i<220;i++)walk.play(u,1/30,{fast:true,keys:{x:0,y:1}})
   assert.ok(walk.e.move.blocked)
   assert.ok(Math.abs(walk.e.y-entry.y)>(scene.vacuum?9:4.5))
   assert.ok(walk.e.z===a.z)
  }
 }
}
console.log('PASS Hall 1 office, pressure cycles, lift return and upper kiln deck')
