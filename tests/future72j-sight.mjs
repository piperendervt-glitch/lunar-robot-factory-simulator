// The two tool carriers and the centre of the strip across the track
// should see the centre of the Sun 43 seconds after the shuttle stops.
import assert from 'node:assert/strict'
import * as T from 'three'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideState,rideDuration} from '../src/future-ride.mjs'
import {crew,crewAt} from '../src/future-crew.mjs'
import {screenedAlbedo} from '../src/future-sun-grid.mjs'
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
// Its stock may be drawn through instances owned by the stage, so the
// stage and the measured distance of that face identify it.
const control=obstruction(new T.Vector3(640,-2195,futureGround(640,-2195)))
assert.match(control?.name||'',/stage4/)
assert.ok(Math.abs(control.metres-73.24)<.05,'workshop face at '+control.metres)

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
// A clear line to the buildings is insufficient: the old signal
// stations faced west with the Sun directly behind both wearers.
// Start 26 mm in front of each panel datum and test the posed suit,
// its partner and the site independently. The viewer must see the
// panel too, clear of the other worker's raised arm.
const party=crew(plan,kit)
party.update(eye,frame,{density:3})
party.root.updateMatrixWorld(true)
const signals=party.root.children.slice(2)
assert.equal(signals.length,2)
const centres=[]
for(const [i,m] of signals.entries()){
 // The full walking cut and the lighter cut must have the same
 // material instance, including the installed ground return.
 assert.equal(m.material,party.root.children[i].material)
 assert.notEqual(m.geometry,party.root.children[i].geometry)
 const panel=m.getObjectByName('console').matrixWorld
 const p=new T.Vector3(0,.026,0).applyMatrix4(panel)
 const normal=new T.Vector3(0,1,0).transformDirection(panel)
 const toEye=eye.clone().sub(p).normalize()
 assert.ok(normal.dot(sun)>.45&&normal.dot(toEye)>.3)
 visible('signal '+(i+1),p)
 // A broad patch of the slope on the approach side needs direct
 // light too. At the boots its grade is -1.8% east, 8.36/52 north.
 // The ideal open-plane return to a perpendicular side is
 // 136000 * 0.06629434 * 0.151 / 2 = 680.71 lx before screening.
 for(let j=0;j<=3;j++){
  const x=m.position.x,y=m.position.y-j
  const dx=(futureGround(x-1,y)-futureGround(x+1,y))/2
  const dy=(futureGround(x,y-1)-futureGround(x,y+1))/2
  const incidence=new T.Vector3(dx,dy,1).normalize().dot(sun)
  const irradiance=136000*incidence*screenedAlbedo/2
  if(!j)assert.ok(Math.abs(irradiance-680.71)<.01)
  assert.ok(irradiance>600)
  assert.equal(obstruction(new T.Vector3(x,y,futureGround(x,y)+.01)),null)
 }
 for(const ray of [sun,toEye]){
  const hit=new T.Raycaster(p,ray,.001).intersectObjects(signals,false)
  assert.equal(hit.length,0,'obstructed panel '+i+' at '+hit[0]?.distance)
 }
 centres.push(p.project(camera).x*960)
}
assert.ok(Math.abs(centres[0]-centres[1])>20)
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
// The works is an open lattice, 110 m away. The Sun is 0.533 degrees
// wide, so its half shadow there is 110 * 0.0093 = 1.02 m wide and a
// 0.1 m post hides a tenth of it. One ray at the solar centre says
// little. Sample the whole disc over a patch of the apron. The far stock
// carries its real posts now: the mean is 0.24, with coarse stock 0.36.
const across=new T.Vector3(sun.y,-sun.x,0).normalize()
const upright=across.clone().cross(sun).normalize()
const disc=Array.from({length:19},(_,i)=>{
 const r=Math.tan(.2666*Math.PI/180)*Math.sqrt((i+.5)/19),a=i*2.399963
 return sun.clone().addScaledVector(across,r*Math.cos(a)).addScaledVector(upright,r*Math.sin(a)).normalize()
})
let open=0
for(const [i,j] of [[0,0],[-1,-1],[1,-1],[-1,1],[1,1]]){
 const x=strip.x+i*.8,y=strip.y+j*.6,p=new T.Vector3(x,y,futureGround(x,y)+.01)
 for(const d of disc)open+=!new T.Raycaster(p,d,.03).intersectObjects(blockers,false).length
}
open/=5*disc.length
assert.ok(open>.18&&open<.6,'sun reaching the crossing '+open)
console.log('PASS sun reaching the crossing through the works',open.toFixed(3))
