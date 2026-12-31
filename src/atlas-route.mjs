import {parkFootprint} from './park-space.mjs'
import {ground,iceGrade,terrainDelta} from './terrain.mjs'
import {ATLAS,surveyed} from './lola.mjs'
import {groundTemperature,terrainLight} from './physics.mjs'
import {baseSight} from './radio.mjs'
import {polarIndex} from './atlas-terrain.mjs'
import {landerWall,roverSeparation,unknownMetres,routeHeight,routeKnownAt} from './traverse.mjs'
import {knownRocks} from './mapping-record.mjs'
import {vehicle} from './rover.mjs'
import {townBlocked} from './town-space.mjs'
import {railObstacles} from './line-physics.mjs'
import {footprint} from './supply.mjs'
import {landedGuest} from './services.mjs'

export function routeKnown(w,path){
 let known=0,unknown=0
 for(let i=1;i<path.length;i++){
  const a=path[i-1],b=path[i],d=unknownMetres(w,a.x,a.y,b.x,b.y)
  known+=Math.hypot(a.x-b.x,a.y-b.y)-d
  unknown+=d
 }
 return {known,unknown}
}

function height(x,y,w){
 return w.terrain?.rough?routeHeight(w,x,y):ground(x,y,w)
}
export function gradeAt(w,{x,y}){
 return Math.hypot(height(x+.3,y,w)-height(x-.3,y,w),height(x,y+.3,w)-height(x,y-.3,w))/.6
}

export function groundObservation(w,p,withRadio=false){
 const {x,y}=p
 if(!surveyed(x,y))return {outside:true}
 // Never treat a zero elevation in a downlink packet as a flat, lit
 // surface. Only designated sites have a transmitted height and grade.
 if(w.terrain.estimated||!routeKnownAt(w,x,y))return {unknown:true}
 const z=height(x,y,w)
 return {z,grade:gradeAt(w,p),kelvin:groundTemperature(w.sun,x,y,w),
  light:terrainLight(w.sun,x,y,z+.02,w),shadow:!!ATLAS.psr[polarIndex(x,y)],
  ice:iceGrade(x,y,w.seed),dz:terrainDelta(x,y,w),...(withRadio?{visible:baseSight(w,p)}:{})}
}

// Diagnose a failed route, without sending another order. Decorative
// chips in the fragment shader have no footprint in the simulation.
export function routeReason(w,r,p){
 if(!p||!Number.isFinite(p.x)||!Number.isFinite(p.y)||!surveyed(p.x,p.y))
  return ['Outside the measured terrain (25 km square).','測量範囲（一辺25 km）の外です。']
 const {x,y}=p,near=(a,d)=>a&&Math.hypot(x-a.x,y-a.y)<d
 if(landerWall(x,y))return ['The lander or garage occupies this point.','ここには着陸船か格納庫があります。']
 if(townBlocked(w,x,y,.64))return ['A wall or structure blocks the rover.','壁か設備が走路をふさいでいます。']
 if(w.rovers.some(a=>a!==r&&near(a,1.4)))return ['Another rover occupies this point.','別のローバーが停まっています。']
 if(w.landers.some(a=>near(a,footprint(a.tier)+.75))||near(landedGuest(w),2.35))
  return ['A landed spacecraft occupies this point.','ここには宇宙船が着陸しています。']
 if(near(w.fission,1.35)||parkFootprint(w,x,y,.85)||w.winter?.towers.some(a=>near(a,1.6))||railObstacles(w,[]).some(([a,d])=>near(a,d)))
  return ['The rover needs more clearance from this machine.','機械のそばにローバーが通れる幅がありません。']
 if(!r)return ['Select a rover to drive.','運転するローバーを選びます。']
 if(r.service||r.remote||r.unloading||r.aligning||r.loading||r.installing||r.ramp||r.freight)
  return ['The rover is handling another operation.','ローバーは別の作業中です。']
 if(w.terrain?.rough){
  const body=roverSeparation(r,r)/2
  if(knownRocks(w,x,y,body+1.5).some(p=>p.h>.45*vehicle(r).D&&near(p,body+p.d/2)))
   return ['A rock on the map blocks this spot. Choose a point beside it.','ここには地図に載っている岩があります。少し離れた所を選んでください。']
 }
 if(gradeAt(w,p)>.2)return ['Steep slope here. Routes avoid grades above 20%.','ここは急斜面です。勾配20%を超える進路を避けます。']
 return ['No route found around obstacles and grades over 20%. Try a closer waypoint.',
  '障害物や勾配20%を超える坂を避ける経路が見つかりません。途中の地点も指定できます。']
}
