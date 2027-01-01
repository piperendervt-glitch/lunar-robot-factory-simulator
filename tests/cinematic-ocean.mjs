// Check the frame conversions and shader selection without a renderer.
import assert from 'node:assert/strict'
import * as T from 'three'
import {spaceSky} from '../src/planets.mjs'
import {EARTH} from '../src/physics.mjs'
import {earthRotation} from '../src/flight-view.mjs'
import {cinematicHardware} from '../src/cinematic-hardware.mjs'

const sky=spaceSky({}),material=sky.mesh.material,plain=material.fragmentShader
const camera=new T.PerspectiveCamera(37),moon=new T.Vector3(384400000,0,0)
const sun=new T.Vector3(-1,0,0),axis=new T.Vector3(0,0,1)
const u=material.uniforms
const quality={cinematic:true,photoFinish:true}
assert.ok(!plain.includes('vec3 rangeSea'))
assert.equal(u.uCoast.value,null)
sky.finish(cinematicHardware(quality))
// The terrain is generated once in the rotating frame, only on demand.
// The red/green pair stores rise/run with an offset. Both the open bay
// and the ridges behind it have to survive the two-byte encoding.
const coast=u.uCoast.value
const {width,height,data}=coast.image
assert.equal(coast.magFilter,T.LinearFilter)
assert.equal(coast.minFilter,T.LinearFilter)
assert.equal(coast.colorSpace,T.NoColorSpace)
const slope=(i,j)=>{
 const k=4*(j*width+i)
 return (256*data[k]+data[k+1])/131070-.125
}
const profiles=[]
for(let i=width/4;i<3*width/4;i+=8){
 assert.ok(slope(i,0)<0,'Water at the front of the bay')
 const peak=Math.max(...Array.from({length:height},(_,j)=>slope(i,j)))
 assert.ok(peak>0&&peak<.25,'Unclipped coastal ridge')
 profiles.push(peak)
}
assert.ok(Math.max(...profiles)-Math.min(...profiles)>.02,'Distinct ridges and passes')
const prepared=material.version
assert.ok(material.fragmentShader.includes('vec3 rangeSea'))
// Follow the launch meridian through ignition, holding an offset of
// 12.375 m east and 137.125 m south. This must keep sub-metre precision
// despite the radius of the Earth and time advancing between frames.
for(const [time,h] of [[-3.5,14.625],[0,39],[8,200],[73,105000],[13000,4425000]]){
 const x=Math.sqrt((EARTH.radius+h)**2-12.375**2-137.125**2)
 const earth=new T.Vector3(x,12.375,-137.125).applyAxisAngle(axis,EARTH.spin*Math.max(time,0)).negate()
 sky.update(camera,earth,moon,sun,earthRotation(time),false,axis,12,true,time)
 assert.equal(material.version,prepared)
 assert.ok(Math.abs(u.uAltitude.value-h)<1e-7)
 assert.ok(Math.abs(u.uRangeEye.value.x-12.375)<1e-7)
 assert.ok(Math.abs(u.uRangeEye.value.y+137.125)<1e-7)
 assert.equal(u.uWaveTime.value,time)
 assert.equal(u.uFieldGain.value,12)
 assert.deepEqual(u.uSun.value,sun)
}
for(const patch of [{level:'vr'},{headset:true},{tourVR:true},{cinematic:false}]){
 sky.finish(true)
 sky.finish(cinematicHardware({...quality,...patch}))
 assert.equal(material.fragmentShader,plain)
}
sky.finish(true)
assert.equal(u.uCoast.value,coast)
sky.update(camera,new T.Vector3(-EARTH.radius,0,0),moon,sun,earthRotation(0),false,axis)
assert.equal(material.fragmentShader,plain)
console.log('PASS  Cinematic range, clock, orbit, shader priming and VR restoration')
