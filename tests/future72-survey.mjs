import assert from 'node:assert/strict'
import {Mesh} from 'three'
import {terrainMesh} from '../src/ground-grid.mjs'
import {terrainState} from '../src/terrain.mjs'
import {distantRelief,surveySchedule,terrainSurvey} from '../src/winter-relief.mjs'
import {futureGround,plan} from '../src/future-plan.mjs'
import {rideState,rideDuration} from '../src/future-ride.mjs'
import {surveyWorker} from '../src/future-survey-worker.mjs'
import {roomInput,workLightVolume} from '../src/future-room-light.mjs'
import {lunarSky} from '../src/future-sky.mjs'

// Compare a complete grid at the bend with its incremental XR counterpart.
// The common edge of the far mesh must acquire the new normals at commit.
const world={terrain:terrainState()},x=960,y=-1810
const {mesh,xy}=terrainMesh(true)
let batches=0
function survey(headset){
 const object=new Mesh(mesh),far=distantRelief(object,futureGround)
 const draft=terrainSurvey(mesh,xy,futureGround)
 let next
 do{
  if(headset){
   assert.ok(++batches<100)
   far.prime(x,y,world)
   assert.equal(object.children.length,0)
  }
  next=draft(x,y,world,!headset,headset)
 }while(!next)
 assert.equal(next.x,x)
 assert.equal(next.y,y)
 mesh.attributes.normal.array.set(next.normal.array)
 far(true,x,y,world)
 const horizon=object.children[0].geometry.attributes
 return [next.base,next.slopes,...['position','uv','normal'].flatMap(k=>[next[k].array,horizon[k].array])]
}
const flat=survey(false),stereo=survey(true)
for(const [i,a] of flat.entries())assert.deepEqual(stereo[i],a)

// Emulate real postMessage transfer, including sender-side detachment.
// A second dispatch must still be able to use the cached survey.
let packet
const channel={postMessage(data,transfer){packet=structuredClone(data,{transfer})}}
surveyWorker(channel)
assert.equal(packet.ready,true)
// The initial room job uses the same channel, before any terrain
// changes. Transferring all three rooms must preserve every half float.
const lock={sun:lunarSky(plan.utc),apron:.003}
channel.onmessage({data:structuredClone({rooms:roomInput(lock)})})
const bake=workLightVolume(lock)
let lighting
do{lighting=bake.next()}while(!lighting.done)
assert.deepEqual(packet.rooms,lighting.value.image.data)
let spare
for(let i=0;i<3;i++){
 const transfer=spare?Object.values(spare).map(a=>a.buffer):[]
 const request=structuredClone({x,y,spare},{transfer})
 channel.onmessage({data:request})
 // Returning the same storage detaches it in both directions. The
 // worker must overwrite every element, including displaced ground.
 if(spare)for(const name in spare){
  assert.equal(spare[name].byteLength,0)
  assert.equal(request.spare[name].byteLength,0)
 }
 const arrays=[packet.base,packet.slopes,...['position','uv','normal'].flatMap(k=>[packet[k],packet.horizon[k]])]
 assert.deepEqual(arrays,flat)
 spare={}
 for(const name of ['base','slopes','position','normal','uv'])spare[name]=packet[name].fill(NaN)
}

// Replay the actual rear-seat positions. Charge the measured number of
// batches to every shift instead of recomputing millions of vertices.
const ride=rideState(plan.car,1)
ride.sit()
let ox=0,oy=0,pending,calls=0,seeks=0
const update=surveySchedule((x,y,w,instant)=>{
 if(!pending||pending.x!==x||pending.y!==y)pending={x,y,age:0}
 if(instant)seeks++
 else if(++pending.age<batches)return null
 pending=null
 return {x,y}
},{prime(){}})
for(let i=0;!ride.frame.stopped&&i<=72*(rideDuration()+10);i++){
 const [x,y]=ride.advance(1/72).rear
 const next=update(world,ox,oy,{x,y},true,true)
 if(!next)continue
 ox=next.x;oy=next.y;calls++
 assert.ok(Math.max(Math.abs(x-ox),Math.abs(y-oy))<11)
}
assert.ok(ride.frame.stopped)
assert.ok(calls>90)
assert.equal(seeks,1,'only the initial jump may require a synchronous survey')
console.log('PASS 72 XR survey, horizon and continuous 72 Hz grid changes',{batches,calls,seeks})
