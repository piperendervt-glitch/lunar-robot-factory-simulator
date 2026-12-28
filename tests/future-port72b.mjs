import assert from 'node:assert/strict'
import * as T from 'three'
import {plan as p,futureGround} from '../src/future-plan.mjs'
import {rideDuration} from '../src/future-ride.mjs'
import {field} from '../src/future-field.mjs'
import {cargoPose,ENGINES} from '../src/cargo-lander.mjs'
import {haul,truckAt,headStart,truckHubs} from '../src/future-haul.mjs'
import {haulSpec} from '../src/future-machine-spec.mjs'
import {dishSites,inspectAt,platform} from '../src/future-depot.mjs'
import {inventory,descent,flight,hoist,horizon,portCycle} from '../src/future-flight.mjs'
import {MOON,ROCKET,rocketDV} from '../src/physics.mjs'
import {roundTrip} from '../src/services.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {lunarSky} from '../src/future-sky.mjs'

const {abs,min,max,cos,sin,hypot}=Math
const near=(a,b,epsilon=.00001)=>assert.ok(abs(a-b)<epsilon,`${a} vs ${b}`)
const pad=p.pads[p.lander.pad]
assert.equal(p.pads.length,4)
assert.equal(pad.lamps,12)
for(const a of p.pads){
 const d=hypot(a.x-p.hall.x,a.y-p.hall.y)
 assert.ok(d>=600)
 if(a===pad)assert.ok(d<=800)
}
near(hypot(p.lander.x-pad.x,p.lander.y-pad.y),32)
near(futureGround(p.lander.x,p.lander.y),p.lander.z)
// Clearance between the depot boundary and the nearest point of each
// outer berm toe, rather than just centre-to-centre separations.
function gap(o,w,l){
 return hypot(max(0,abs(o.x-p.tanks.x)-16-w),max(0,abs(o.y-p.tanks.y)-12-l))
}
const safety=min(...p.pads.map(a=>gap(a,0,0)-82),
 ...[...p.homes,...p.greenhouses,p.hall].map(a=>gap(a,a.width/2,a.length/2)))
assert.ok(safety>=150,safety)
for(const [site,w,l] of [[p.tanks,16,12],[p.comms,5,5]]){
 for(let x=-w;x<=w;x++)for(let y=-l;y<=l;y++)near(futureGround(site.x+x,site.y+y),site.z)
}
// Three independent hand checks, including the instant before cutoff.
for(const [t,z,v,thrust] of [[0,250,5.25,150941.25],[40,82.5,3.125,147797.36],[80,0,1,144718.96]]){
 const q=descent(t)
 near(q.height,z)
 near(q.speed,v)
 near(q.thrust,thrust,.01)
}
near(90000*MOON.g,146160)
near(flight(80).thrust,0)
near(flight(80).truckY,-65)
near(flight(118).truckY,-18)
near(flight(160).truckY,-65)
assert.ok(flight(182).height>0&&flight(182).speed<0&&flight(182).thrust>0)
for(let t=-320;t<512;t+=.25){
 const q=flight(t)
 assert.deepEqual(q,flight(t+portCycle))
 assert.ok(q.height>=0&&q.mass>=42000)
 if(q.thrust>0)near(q.truckY,-65)
 const a=hoist(t)
 assert.ok(a.z>=.014-1e-8&&a.payout>0)
 if(a.angle>0&&a.angle<Math.PI)assert.ok(a.z>1.9)
}
const load=inventory
near(load.water.kg,28800)
near(load.breathing.kg,14515.2)
near(load.breathing.volume,12.733,.001)
near(rocketDV(ROCKET.main.isp,42000+load.ascent,42000),1900)
const ship=roundTrip(0,42000,1900,ROCKET.main.isp)
near(ship.methane*2,load.fuel.kg)
near(ship.oxygen*2,load.oxidiser.kg)
for(const v of [load.water,load.breathing,load.oxidiser,load.fuel]){
 near(v.count*Math.PI*v.radius**2*v.barrel*.88,v.volume)
}
const dishes=dishSites(p.utc)
assert.equal(dishes.length,5)
assert.deepEqual(dishes[0][2],lunarSky(p.utc).earthDir)
near(horizon(40),11789.55,.01)
// Check the full reach, not just a named inspection pose.
const arm=inspectAt(24)
near(arm.y+1.75+1.45*(cos(arm.first)+cos(arm.last)),-2.96)
near(1.9+1.45*(sin(arm.first)+sin(arm.last)),1.23)
// At the zero of the yard the truck is well on its way. It took the
// street of the first factories long before the visitors get there.
const q=truckAt(p,12-headStart)
near(q.x,604)
near(q.y,-2118)
assert.ok(q.v>0&&cos(q.yaw)<0)
let quay=false,pump=false,returning=false,travel=0,previous
for(let i=0;i<=11000;i++){
 const truck=truckAt(p,i/10-headStart)
 if(previous){
  const d=hypot(truck.x-previous.x,truck.y-previous.y)
  assert.ok(d<=haulSpec.speed/10+1e-6)
  assert.ok(abs(truck.v-previous.v)<=haulSpec.acceleration/10+1e-6)
  near(d,abs(truck.metres-previous.metres),.00001)
 }
 previous=truck
 near(truck.z,futureGround(truck.x,truck.y),.002)
 if(truck.service===1){
  near(truck.v,0)
  near(truck.y,p.tanks.y)
  near(truck.x,p.transport[1][0].x)
  pump=true
 }
 if(truck.y===pad.y-80&&truck.v===0)quay=true
 if(quay&&truck.v<0)returning=true
 // The tanker never enters the excavator lane or the train envelope.
 assert.ok(p.roads[1][0].x-truck.x>p.road.width/2+4)
 assert.ok(truck.y-p.rail.points[0].y>2+4)
 for(const a of p.lamps)assert.ok(hypot(a.x-truck.x,a.y-truck.y)>4)
 for(const a of truckHubs(truck,futureGround)){
  travel=max(travel,abs(a.h-haulSpec.D/2))
  near(truck.z+a.u*sin(truck.pitch)+(a.h-haulSpec.D/2)*cos(truck.pitch),futureGround(a.x,a.y)-.005)
 }
}
assert.ok(returning&&pump&&quay&&travel<.25,[returning,pump,quay,travel])
const kit={terrain:new T.MeshStandardMaterial(),metal:new T.MeshStandardMaterial(),ground:futureGround,
 mesh(fn,fine=true){return new T.Mesh(fine?withDetail(()=>pack(fn)):pack(fn),this.metal)}}
const pads=kit.terrain.userData
pads.plume={value:new T.Vector4()}
pads.pods={value:[new T.Vector3(),new T.Vector3()]}
const model=field(p,kit),hauler=haul(p,kit)
const get=n=>model.root.getObjectByName(n)
const plumes=get('engines').children.filter(q=>q.name==='exhaust')
assert.deepEqual(plumes.map(q=>q.position.toArray()),ENGINES)
for(const [eye,t] of [[p.stop,0],[p.tanks,24],[p.comms,40],[pad,80],[pad,95],[pad,118],[pad,129],[pad,150],[pad,180]]){
 const frame={elapsed:rideDuration()+t-12},g={density:2}
 model.update(eye,frame,g)
 hauler.update(eye,frame,g)
 near(get('approach').position.z,flight(t).height)
 assert.equal(get('engines').visible,!!flight(t).thrust)
 // The tug now approaches the parked L27's +Y lane. The legacy
 // single-pallet hoist above has a different clock and coordinate frame.
 const local=get('apron-tug').position
 near(pads.plume.value.z,local.y)
 near(pads.plume.value.w,t<160?flight(t).height:0)
 near(local.x,p.lander.x-pad.x)
 const transfer=(65+flight(t).truckY)/47
 near(local.y,Math.sqrt(65*65-32*32)*(1-transfer)+18*transfer)
 if(!transfer)near(hypot(local.x,local.y),65)
 if(transfer===1)near(local.y,18)
 const rig=get('unloading'),pose=cargoPose(flight(t).t)
 const parts=new Map()
 rig.traverseVisible(o=>parts.set(o.name,o))
 near(parts.get('cargo-jib').rotation.z,pose.angle)
 model.root.updateMatrixWorld(true)
 const truck=new T.Box3().setFromObject(get('apron-tug'),true)
 // All four corners, with a one-metre walking margin, must be clear
 // of even the innermost ripple of the protective berm.
 const toe=pad.bermRadius-pad.crown/2-pad.berm/pad.grade-.19-.135-.34
 for(const x of [truck.min.x,truck.max.x])for(const y of [truck.min.y,truck.max.y])
  assert.ok(hypot(x-pad.x,y-pad.y)+1<toe)
 for(const [i,box] of pose.boxes.entries()){
  const crate=parts.get('cargo-'+i)
  assert.deepEqual(pads.pods.value[i],crate.position)
  assert.ok(!truck.intersectsBox(new T.Box3().setFromObject(crate,true)))
  const position=rig.worldToLocal(crate.getWorldPosition(new T.Vector3()))
  for(const [j,d] of position.toArray().entries())near(d,box[j])
 }
 if(eye===p.tanks){
  const yard=get('depot'),assembly=yard.getObjectByName('assembly')
  assembly.geometry.computeBoundingBox()
  const {min:low,max:high}=assembly.geometry.boundingBox
  assert.ok(low.x>=-16&&high.x<=16&&low.y>=-12&&high.y<=12)
  assert.ok(high.z>platform+load.oxidiser.barrel+2&&high.z<=16)
  // Check the actual jacket finish at the central oxygen tank. Its
  // lower metre accumulates more dust than the middle of the barrel.
  const {position,finish,dust,color}=assembly.geometry.attributes
  let upper=0,lower=0,n=0,m=0
  for(let i=0;i<position.count;i++){
   if((finish.getX(i)&31)!==6)continue
   const h=position.getZ(i)-platform-1.43
   const r=hypot(position.getX(i)+3.25,position.getY(i)-3)
   if(abs(r-1.84)>.04||h<0||h>=load.oxidiser.barrel)continue
   assert.ok(color.getY(i)>.14&&color.getY(i)<.63)
   if(h<1){lower+=dust.getX(i);m++}
   if(h>3){upper+=dust.getX(i);n++}
  }
  assert.ok(n>0&&m>0&&lower/m>upper/n)
  // The elevated platform must not lift the ground-side valve or the
  // arm. Compare rendered world coordinates with its handwheel centre.
  model.root.updateMatrixWorld(true)
  const tip=yard.getObjectByName('elbow').localToWorld(new T.Vector3(0,1.45,0))
  near(tip.x,p.tanks.x+3)
  near(tip.y,p.tanks.y-2.96)
  near(tip.z,p.tanks.z+1.23)
  assert.ok(assembly.geometry.attributes.position.array.every(Number.isFinite))
 }
}
assert.equal(get('pad-'+(p.lander.pad+1)).getObjectByName('beacons').geometry.attributes.position.count,12)
console.log('PASS descent, ascent, storage, radio horizon, tanker and valve inspection',{safety,travel})
