// Door sight lines and footing from both sides of the aisle.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {readRoom,roomGround} from '../src/room-view.mjs'
import {bridgeLights} from '../src/room-live.mjs'
import {bridgeExits} from '../src/trial-arrival.mjs'
import {doors} from '../src/trial-doors.mjs'
import {moonWalk} from '../src/trial-walk.mjs'
import {tube} from '../src/arrival-spec.mjs'
import {shutterTransmission} from '../src/sensor.mjs'
import {SENSOR} from '../src/exposure.mjs'

for(const [closed,open] of [[-.1,1],[0,1],[.25,.84375],[.5,.5],[.75,.15625],[1,0],[1.1,0]])
 assert.equal(shutterTransmission(closed),open)

const room=await readRoom(readFileSync(new URL('../src/rooms/bridge.bin',import.meta.url)))
const exit=bridgeExits(doors).find(d=>d.from==='tube')
assert.equal(exit.to.name[0],'Home 10')
const walk=moonWalk(roomGround(room)),u={helmet:{}}
for(const side of [-1,1]){
 const x=side*.5
 walk.put(u,{...room.door,x,z:0})
 for(let i=0;i<3000&&walk.e.y<78.15;i++){
  walk.play(u,1/30,{keys:{x:0,y:1},fast:true})
  assert.ok(!walk.e.move.blocked,'blocked at '+walk.e.y)
 }
 assert.ok(walk.e.y>=78.15)
 const [rx,ry]=exit.rails.find(([a])=>a*side>0)
 assert.ok(Math.hypot(walk.e.x-rx,walk.e.y-ry)<.65)
}

const g=new T.BufferGeometry().setIndex(new T.BufferAttribute(room.index,1))
g.setAttribute('position',new T.BufferAttribute(room.position,3,true))
const shell=new T.Mesh(g,new T.MeshBasicMaterial({side:T.DoubleSide}))
shell.scale.setScalar(room.size);shell.position.set(...room.lo);shell.updateMatrixWorld()
const lights=bridgeLights()
assert.ok(Math.abs(lights.material.color.g*136000/SENSOR-90)<1e-6)
const V=(...p)=>new T.Vector3(...p)
for(const side of [-1,1]){
 for(const y of [5,22,40,53,63,76]){
  const floor=new T.Raycaster(V(side*.77,y,.2),V(0,0,-1))
  assert.equal(floor.intersectObjects([shell,lights])[0].object,lights)
 }
 const rim=new T.Raycaster(V(side*1.49,59,tube.axis),V(0,1,0))
 assert.equal(rim.intersectObjects([shell,lights])[0].object,lights)
 for(const z of [1.24,1.65,1.85]){
  const ray=new T.Raycaster(V(side*.032,55,z),V(0,1,0))
  const hit=ray.intersectObjects([shell,lights])[0]
  assert.ok(hit.point.y>tube.y1-.5,'unobstructed to hatch')
 }
}
console.log('PASS shutter, two approaches to home 10, floor and portal lights')
