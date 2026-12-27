import assert from 'node:assert/strict'
import {Group,Mesh,Vector3,DoubleSide,MeshBasicMaterial,HalfFloatType,RGFormat} from 'three'
import {pack} from '../src/assemblies.mjs'
import {attachCharts} from '../src/surface-chart.mjs'
import {withDetail} from '../src/mesh.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {cabLight,cabPitch,cabPenumbra} from '../src/future-cab-light.mjs'
import {signFont,panelWords} from '../src/future-polish.mjs'

const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
assert.equal(signFont(44),'bold 44px "Helvetica Neue", Arial, sans-serif')
assert.deepEqual(panelWords,['DC','AUX','PULL'])
const {root}=car(carSpec,{mesh:fn=>new Mesh(withDetail(()=>pack(fn)),new MeshBasicMaterial({side:DoubleSide}))},false,true)
const {position,edgeDist,finish}=attachCharts(root.children.find(o=>o.isMesh).geometry).attributes
const widths=[.0774,.1214,.061198],heights=[.042,.042,.01554]
const seen=[0,0,0]
for(let i=0;i<position.count;i++){
 if(edgeDist.getZ(i)!==2048)continue
 const row=2-Math.floor(3*(edgeDist.getY(i)-1))
 seen[row]++
 const y=position.getY(i),z=position.getZ(i)
 // Screen right is -Y. Rows never touch the atlas boundary, so mip
 // reduction can use the unprinted gutter above and below each word.
 const u=edgeDist.getX(i)-1,v=3*(edgeDist.getY(i)-1)-(2-row)
 const cy=row===0?.306:row===1?-.379:y<0?-.485+.103:y<.62?.485+.103:.548+.103
 const cz=row===2?(z>1.9?2.017:1.817):1.102
 near(Math.abs(u-.5),.5)
 near(Math.abs(v-.5),.375)
 near(cy-y,(u-.5)*widths[row])
 near(z-cz,(v-.5)*heights[row]/.75)
 assert.equal(finish.getX(i)&31,row===2?7:6)
}
assert.deepEqual(seen,[6,6,18])

// A kilometre-scale translation must leave even a sub-cell eye
// offset intact. One Float32 ULP at 2072 m is 0.244140625 mm.
near(cabPitch,.00125)
near(cabPenumbra(.677),.00630,.00001)
near(cabPenumbra(.469),.00436,.00001)
const frame=new Group(),part=root.children.find(o=>o.isMesh)
part.castShadow=true
frame.add(part)
const sun=new Vector3(1,0,0),shader={uniforms:{},fragmentShader:'float solarVisibility(){return 1.;}'}
let calls=0
const renderer={xr:{},getRenderTarget(){},setRenderTarget(){},render(){calls++}}
const lamp=cabLight(renderer,sun)
lamp.bind(shader)
const ground={uniforms:{},fragmentShader:'float solarVisibility(){return 1.;}'}
lamp.bind(ground,true)
assert.notEqual(ground.uniforms.cabDepth,shader.uniforms.cabDepth)
const film=shader.uniforms.cabDepth.value.image
near(film.width*cabPitch,5.12)
near(film.height*cabPitch,3.84)
assert.ok(ground.fragmentShader.includes('lit=clear/64.'))
const {cabEye,cabAxes,cabCentre}=shader.uniforms
for(let i=0;i<48;i++){
 frame.position.set(938+i*15/3.6/96,-2072,-221)
 frame.rotation.x=.1
 const position=new Vector3(.06,0,1.45).applyQuaternion(frame.quaternion).add(frame.position)
 position.y+=.0001
 lamp.update(frame,true,{position})
 near(cabEye.value.y,.0001,1e-11)
 near(cabEye.value.w,1)
 const up=new Vector3(0,0,1).applyQuaternion(frame.quaternion).applyMatrix3(cabAxes.value)
 near(up.y,1)
 near(sun.clone().applyMatrix3(cabAxes.value).z,1)
}
assert.equal(calls,48)
renderer.xr.isPresenting=true
lamp.update(frame,true,{position:cabCentre.value})
assert.equal(cabEye.value.w,0)
assert.equal(calls,48)
// Hold the chassis and the eye still. Rolling or steering a nested
// wheel must invalidate the same depth texture used for the roadway.
const fork=new Group(),wheel=part.clone()
frame.add(fork)
fork.add(wheel)
for(let i=0;i<48;i++){
 wheel.rotation.y=(15/3.6)*i/96/carSpec.radius
 lamp.update(frame,true)
 assert.equal(calls,49+i)
}
fork.rotation.z=.015
lamp.update(frame,true)
assert.equal(calls,97)
lamp.update(frame,true)
assert.equal(calls,97)
wheel.visible=false
lamp.update(frame,true)
assert.equal(calls,98)
// A moving wheel changes the light-space visibility, but a second
// eye or an extra subpixel at the same instant must not advance it.
const history=[]
renderer.render=m=>{
 const u=m.material?.uniforms
 if(u?.film)history.push({keep:u.keep.value,previous:u.previous.value})
}
renderer.xr.isPresenting=false
const view={position:new Vector3(),userData:{moving:[],rideTime:5}}
wheel.visible=true
lamp.update(frame,true,view)
const first=ground.uniforms.cabDepth.value
assert.equal(first.image.width,film.width/2)
assert.equal(first.image.height,film.height/2)
assert.equal(first.type,HalfFloatType)
assert.equal(first.format,RGFormat)
assert.equal(history[0].keep,0)
lamp.update(frame,true,view)
assert.equal(history.length,1)
view.userData.rideTime+=1/96
wheel.rotation.y+=.05
lamp.update(frame,true,view)
assert.equal(history[1].previous,first)
assert.notEqual(ground.uniforms.cabDepth.value,first)
near(history[1].keep,Math.exp(-.5))
view.userData.rideTime=4
wheel.rotation.y-=.05
lamp.update(frame,true,view)
assert.equal(history[2].keep,0)
console.log('PASS 72p printed faces, camera-relative cabin shadow coordinates',seen)
