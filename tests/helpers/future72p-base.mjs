import * as T from 'three'
import {plan as site,futureGround} from '../../src/future-plan.mjs'
import {lightingLayout} from '../../src/future-network.mjs'
import {rideState} from '../../src/future-ride.mjs'
import {lunarSky} from '../../src/future-sky.mjs'
import {factories} from '../../src/future-factory.mjs'
import {machines} from '../../src/future-machines.mjs'
import {ports} from '../../src/future-ports.mjs'
import {concourse} from '../../src/future-concourse.mjs'
import {shells} from '../../src/future-shell.mjs'
import {terraceBuildings} from '../../src/future-retaining.mjs'
import {growingHouses} from '../../src/future-dome.mjs'
import {stationSigns} from '../../src/future-signs.mjs'
import {railway} from '../../src/future-rail.mjs'
import {haul} from '../../src/future-haul.mjs'
import {field} from '../../src/future-field.mjs'
import {airlock} from '../../src/future-airlock.mjs'
import {convoy} from '../../src/future-traffic.mjs'
import {tourCar} from '../../src/future-car.mjs'
import {crew} from '../../src/future-crew.mjs'
import {withDetail} from '../../src/mesh.mjs'
import {pack} from '../../src/assemblies.mjs'

// Use the production meshes and instance matrices, without a GPU. Only
// the texture paint on the canvases is irrelevant to a plane survey.
export function baseAt(seconds){
 const root=new T.Scene(),plan=lightingLayout(site,futureGround)
 const ride=rideState(plan.car)
 ride.advance(4.5)
 ride.sit()
 const frame=ride.advance(seconds-4.5),eye=new T.Vector3(...frame.rear),g={density:3}
 const metal=new T.MeshStandardMaterial({side:T.DoubleSide})
 const kit={metal,ground:futureGround,terrain:new T.MeshStandardMaterial({map:new T.Texture()}),
  grains:{uniforms:{}},sheets:{prepare(){},update(){}},slabs:[],
  mesh(draw,fine=true){
   const o=new T.Mesh(fine?withDetail(()=>pack(draw)):pack(draw),metal)
   o.castShadow=o.receiveShadow=true
   return o
  }}
 function place(o,p){
  o.position.copy(p)
  o.rotation.set(p.roll||0,-(p.pitch||0),p.yaw||0,'ZYX')
  return o
 }
 function add(name,o){
  o.name=name
  root.add(o)
 }
 const old=globalThis.document
 const paint=new Proxy({getImageData:()=>({data:new Uint8Array(0)})},{get:(o,k)=>o[k]??(()=>{})})
 globalThis.document={createElement:()=>({getContext:()=>paint})}
 try{
  const unit=stationSigns(plan,kit,{capabilities:{getMaxAnisotropy:()=>1}})
  unit.update(eye,frame,g)
  add('signs',unit.root)
  add('terraces',terraceBuildings(plan,kit).root)
 }finally{
  if(old===undefined)delete globalThis.document
  else globalThis.document=old
 }
 {
  const lock=airlock(plan.airlock,kit)
  kit.lock=place(lock.root,plan.airlock)
  lock.open(frame.door,frame.car.s)
  add('airlock',kit.lock)
  const domes=growingHouses(plan,kit)
  domes.userData.update(eye)
  add('domes',domes)
  const car=tourCar(plan.car,kit)
  add('car',place(car.root,frame.car))
  car.select(g,eye,1)
  car.roll(frame.car.s,frame.car.steer,frame.car)
  for(const build of [factories,shells,machines,concourse,ports,field,railway,haul,crew]){
   const unit=build(plan,kit)
   unit.update?.(eye,frame,g)
   add(build.name,unit.root)
  }
  // Prepare the shop's vehicle visibility bake before moving traffic,
  // in the same order as the excursion's first layout.
  const traffic=convoy(root,{sun:lunarSky(plan.utc)},kit,place)
  traffic.fleet.name='fleet'
  traffic.dig.name='diggers'
  traffic.update(eye,frame,g)
 }
 return root
}
