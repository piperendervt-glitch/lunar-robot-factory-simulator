import assert from 'node:assert/strict'
import {DirectionalLight,Scene,Vector3} from 'three'
import {solarMaps} from '../src/shadows.mjs'
import {anchorSun} from '../src/future-shadow.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {plan} from '../src/future-plan.mjs'
import {rideCar} from '../src/future-ride.mjs'
import {convoyCrop} from '../src/future-frustum.mjs'

// Hand checks before sampling the route. Beam along -Y, hence the solar
// coordinates are (X,Z,-Y). 32/2048 = 1/64 m and 18/2048 = 9/1024 m.
// 1. Receiver (1,0,0) is 64 columns to the right of map centre.
// 2. Move 1 m right and 9/8 m up: delta = (-64,-128) whole texels.
// 3. Travel 40 m parallel to the beam: a fixed point's depth is
//    unchanged, and still 1/2 at y=0. A 5 cm slit in 20 cm covers 1/4.
const scene=new Scene(),sun=new DirectionalLight(),axis=new Vector3(0,-1,0)
scene.userData.staggerSun=true
scene.add(sun,sun.target)
const maps=solarMaps(scene,sun,8192,true)
const far=scene.children.find(o=>o.isDirectionalLight&&o!==sun)
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,`${a} vs ${b}`)
function project(p,beam=axis,g={shadow:2,distance:600},offset=0,ref=new Vector3()){
 sun.target.position.copy(p)
 maps(beam,true,g)
 if(offset)convoyCrop(sun.shadow,beam,p,offset,0,0)
 for(const o of [sun,far]){
  anchorSun(o,beam,ref)
  o.updateMatrixWorld();o.target.updateMatrixWorld();o.shadow.updateMatrices(o)
 }
}
const point=new Vector3(1,0,0)
function uv(o,p=point){
 const {mapSize,matrix}=o.shadow
 const q=p.clone().applyMatrix4(matrix)
 return [q.x*mapSize.x,q.y*mapSize.y,q.z]
}
project(new Vector3())
near(uv(sun)[0],1088)
project(new Vector3(1,0,1.125))
near(uv(sun)[0],1024);near(uv(sun)[1],896)
project(new Vector3(1,-40,1.125))
near(uv(sun)[2],.5)
const beam=new Vector3().copy(lunarSky(plan.utc))
for(const shadow of [1,2,3]){
 const g={shadow,distance:[0,240,600,800][shadow],solarDisc:true,tourVR:shadow===1}
 for(const t of [113.5,194.5,231.5,234.5]){
  const ref=new Vector3().copy(plan.hall),p=new Vector3().copy(rideCar(t))
  let before
  for(let i=0;i<=48;i++){
   const car=rideCar(t+i/96)
   project(new Vector3().copy(car),beam,g,{x:car.x,y:car.y+18},ref)
   const now=[uv(sun,p),uv(far,p)]
   if(before)for(let k=0;k<2;k++){
    for(let j=0;j<2;j++){
     const delta=now[k][j]-before[k][j]
     near(delta,Math.round(delta))
    }
    near(now[k][2],before[k][2])
   }
   before=now
  }
 }
}
console.log('PASS solar lattice and depth, 4 moving sections, 3 qualities')

// The two row phases at 20 cm pitch lie 10 cm apart. For the virtual
// cell (17,12) the physical address is ((17+25-H/2)/2,25).
// Translate the example to the map centre so both addresses are inside.
for(const shadow of [2,3]){
 project(new Vector3(),axis,{shadow,distance:shadow===2?600:800})
 const {camera:c,mapSize:{x:w,y:h}}=far.shadow
 near(c.projectionMatrix.elements[4]/c.projectionMatrix.elements[5],h/(2*w))
 const physical=new Set()
 for(let k=0;k<512;k++){
  const x=w+(k%32)-16,y=h/4+Math.floor(k/32)-8
  const j=2*y+(x&1),i=(x+j-h/2)/2
  assert.ok(Number.isInteger(i)&&Number.isInteger(j))
  physical.add(j*w+i)
  const receiver=new Vector3((x+.5-w)*c.right/w,0,(j+.5-h/2)*128/h)
  const [u,v]=uv(far,receiver)
  // The elevated crop is snapped to a pair of rows around z=-32.
  const [uc,vc]=uv(far,new Vector3())
  near(u-uc,i+.5-w/2)
  near(v-vc,j+.5-h/2)
  near((v-vc)/2,y+.5-h/4+(x%2?.25:-.25))
 }
 assert.equal(physical.size,512)
}
// Aperture centred in a cell, 5 cm wide, 20 cm receiver footprint.
const open=Array.from({length:64},(_,i)=>Math.abs((i+.5)/64-.5)*.2<.025)
assert.equal(open.filter(Boolean).length/64,.25)
console.log('PASS staggered wide-map address and receiver-plane coordinates')
