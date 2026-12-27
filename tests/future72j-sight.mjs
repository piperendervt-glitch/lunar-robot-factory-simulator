// The two tool carriers and the centre of the strip across the track
// should see the centre of the Sun 43 seconds after the shuttle stops.
import assert from 'node:assert/strict'
import * as T from 'three'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideState,rideDuration} from '../src/future-ride.mjs'
import {crewAt} from '../src/future-crew.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {factories} from '../src/future-factory.mjs'
import {railway} from '../src/future-rail.mjs'
import {concourse} from '../src/future-concourse.mjs'
import {skyline} from '../src/future-skyline.mjs'
import {terracePower} from '../src/future-solar.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'

const frame=rideState(plan.car,4).advance(43),eye=new T.Vector3(...frame.rear)
const sun=new T.Vector3().copy(lunarSky(plan.utc))
const lock=new T.Group(),metal=new T.MeshStandardMaterial({side:T.DoubleSide})
lock.position.copy(plan.airlock)
for(let i=0;i<3;i++)lock.add(new T.SpotLight())
const kit={lock,metal,ground:futureGround,sheets:{update(){}},terrain:{map:new T.Texture()},mesh(draw,fine=true){
 const m=new T.Mesh(fine?withDetail(()=>pack(draw)):pack(draw),metal)
 m.castShadow=m.receiveShadow=true
 return m
}}
// Include the actual furnace shades, track, insulated lines, pipe
// bridges and all four steps of the east array in their survey frames.
const blockers=[]
function add(root,name){
 root.name=name
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{
  if(o.isMesh&&o.castShadow){
   o.material.side=T.DoubleSide
   blockers.push(o)
  }
 })
}
for(const [make,name] of [[factories,'factories'],[railway,'railway'],[concourse,'concourse']]){
 const model=make(plan,kit)
 model.update(eye,frame,{density:3})
 add(model.root,name)
}
add(skyline(plan,kit),'pipe bridges')
add(terracePower(plan,kit),'roof array')
function obstruction(p){
 const hit=new T.Raycaster(p,sun,.03).intersectObjects(blockers,false)[0]
 if(!hit)return null
 const names=[]
 for(let o=hit.object;o;o=o.parent)if(o.name)names.unshift(o.name)
 return {name:names.join('/'),metres:hit.distance,point:hit.point.toArray()}
}
// Positive control. The workshop is still opaque immediately south
// of the crossing. An empty or incorrectly transformed scene must fail.
assert.match(obstruction(new T.Vector3(640,-2195,futureGround(640,-2195)))?.name||'',/stage4\/workshop/)

function visible(label,p){
 const hit=obstruction(p)
 assert.equal(hit,null,label+' '+JSON.stringify(hit))
 for(let t=.05;t<10000;t+=t<300?.1:t<1000?1:5){
  const z=futureGround(p.x+sun.x*t,p.y+sun.y*t)
  assert.ok(p.z+sun.z*t>z,label+' terrain at '+t+' m')
 }
 console.log('PASS solar centre visible',label,p.toArray())
}
const walkers=crewAt(plan,frame.elapsed-rideDuration()).filter(p=>!p.pair)
assert.equal(walkers.length,2)
for(const [i,{x,y,z,yaw}] of walkers.entries()){
 // Centre of the front of the pressure garment, in the direction of travel.
 visible('chest '+(i+1),new T.Vector3(x+.122*Math.cos(yaw),y+.122*Math.sin(yaw),z+1.30))
}
// Unproject (960,750) on the 1920 x 1080 stop view onto the apron.
const camera=new T.PerspectiveCamera(55,16/9,.055,13000)
camera.up.set(0,0,1)
camera.position.copy(eye)
camera.lookAt(eye.x-3,eye.y+100,eye.z+10)
camera.updateMatrixWorld()
const direction=new T.Vector3(0,1-750/540,.5).unproject(camera).sub(eye).normalize()
let near=0,far=40
const strip=new T.Vector3()
for(let i=0;i<32;i++){
 const d=(near+far)/2
 strip.copy(eye).addScaledVector(direction,d)
 if(strip.z>futureGround(strip.x,strip.y))near=d
 else far=d
}
assert.ok(Math.abs(strip.x-638.91)<.03&&Math.abs(strip.y+2184.74)<.04)
visible('crossing',strip)
