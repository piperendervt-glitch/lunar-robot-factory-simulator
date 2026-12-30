// Inspect the actual packed payload used by both the desktop and VR.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Ray,Vector3} from 'three'
import {readRoom,roomGround} from '../src/room-view.mjs'
import {cabinMount} from '../src/room-live.mjs'
import {pictureList} from '../src/room-pictures.mjs'
import {shuttleSpec} from '../src/shuttle-spec.mjs'
import {seat} from '../src/trial-arrival.mjs'

const room=await readRoom(readFileSync(new URL('../src/rooms/cabin.bin',import.meta.url)))
const {index,position,finish,finishes,size,lo}=room
const {PI,cos,sin}=Math
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,[a,b])
const point=(a,r,u,z)=>new Vector3(r*cos(a)-u*sin(a),r*sin(a)+u*cos(a),z)
const corners=Array.from({length:room.vertices},(_,i)=>new Vector3(
 ...lo.map((v,k)=>v+position[3*i+k]*size/65535)))
const hit=new Vector3()
function cast(from,to){
 const ray=new Ray(from,to.sub(from).normalize())
 let distance=Infinity,material
 for(let k=0;k<index.length;k+=3){
  const i=index[k]
  if(ray.intersectTriangle(corners[i],corners[index[k+1]],corners[index[k+2]],k<room.pane,hit)){
   const d=hit.distanceTo(from)
   if(d<distance){distance=d;material=finishes[finish[i]]}
  }
 }
 return {distance,material}
}
near(seat.yaw,-PI/4)
near(seat.r,3.36)
near(seat.z,1.24)
assert.equal(room.pictures.filter(p=>p.name==='DESCENT').length,4)
const ground=roomGround(room)
for(let i=1;i<=7;i++){
 const a=i*PI/4
 const placard=room.pictures.find(p=>p.name==='ROW'+i)
 assert.ok(placard&&placard.h>.04)
 near(placard.yaw,a-PI/2)
 // The glass must still be the first surface from either eye. The
 // continuous blind must hide it on the three shuttered bays.
 for(const eye of [-.032,.032]){
  const glass=cast(point(a,seat.r,eye,seat.z),point(a,4.7,eye,seat.z))
  assert.equal(glass.material?.name,shuttleSpec.shut.includes(i)?'oat':'glassClear')
  assert.ok(glass.distance>1.1&&glass.distance<1.45)
 }
 const base=cast(point(a,3.387,.035,.76),point(a,3.387,.035,.1))
 assert.equal(base.material?.name,'navy')
 // A reversed face used to leave the back shell completely black.
 const back=cast(point(a,2.21,.059,.855),point(a,3.24,.059,.855))
 assert.equal(back.material?.name,'enamelGrey')
 assert.ok(back.distance>.55&&back.distance<.68)
 const lamp=cast(point(a,3.38,.302,1.7),point(a,3.38,.302,2.37))
 assert.ok(lamp.material?.glow)
}
for(let i=0;i<5;i++){
 const a=(2*i+1)*PI/5
 const cushion=cast(point(a,1.15,.048,.69),point(a,1.15,.048,.10))
 assert.equal(cushion.material?.name,'navy')
}
for(let k=0;k<180;k++){
 const p=point(k*PI/90,2.10,0,0)
 assert.ok(ground.support(p.x,p.y,0)!==null&&!ground.solid(p.x,p.y,0,.27),'ring aisle')
}
for(const p of room.pictures){
 assert.equal(typeof pictureList[p.name],'function',p.name)
 if(p.name==='DESCENT')assert.ok(cabinMount(p)>.98)
 if(p.name.startsWith('ROW'))assert.ok(cabinMount(p)>0&&cabinMount(p)<.1)
}
near(cabinMount({x:4.3,y:0,z:1}),.5)
near(cabinMount({x:0,y:4.6,z:1}),1)
near(cabinMount({x:4.6,y:0,z:2.35}),0)
near(cabinMount({x:0,y:.8,z:1}),0)
console.log('PASS cabin seats, window apertures, blinds, seat backs, lamps, circular aisle and mounted signs')
