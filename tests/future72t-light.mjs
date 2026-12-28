import assert from 'node:assert/strict'
import {Matrix3,Matrix4,PerspectiveCamera,Vector3,Vector4} from 'three'
import {cabAperture,cabPenumbra,projectCab} from '../src/future-cab-light.mjs'
import {steady} from '../src/steady.mjs'

// The ordinary film covers 32 x 18 m, with 1680 m of depth.
// 1. A point 8 m right and 4.5 down has UV (.75,.25).
// 2. At +90 degrees of film roll, a 1 m step to the right in
//    the cab film goes down by 1/18 in the ordinary film.
// 3. A depth difference of 1/20 spans 84 m and the projected
//    radius of the Sun there is about 391 mm.
const near=(a,b,eps=1e-10)=>assert.ok(Math.abs(a-b)<eps,[a,b])
const origin=new Vector3(640,-2200,-200)
const shadow={matrix:new Matrix4().makeScale(1/32,1/18,-1/1680)
 .multiply(new Matrix4().makeTranslation(...origin.clone().negate()))
 .premultiply(new Matrix4().makeTranslation(.5,.5,.5)),camera:{near:1,far:1681}}
const centre=new Vector4(),uv=new Matrix3(),axes=new Matrix3().setFromMatrix4(new Matrix4().makeRotationZ(Math.PI/2))
const saved=axes.clone()
projectCab(centre,uv,shadow,origin.clone().add(new Vector3(8,-4.5,0)),axes)
near(centre.x,.75)
near(centre.y,.25)
const step=new Vector3(1,0,0).applyMatrix3(uv)
near(step.x,0)
near(step.y,-1/18)
near(centre.w*(centre.z-.45),84)
near(cabPenumbra(84)/2,.391,.001)
assert.ok(axes.equals(saved))
for(const delta of [[14,0,0],[0,7,0],[0,0,880]]){
 projectCab(centre,uv,shadow,origin.clone().add(new Vector3(...delta)),axes)
 assert.equal(centre.w,0,'do not reuse a solar window after a seek')
}

// Constant-depth screens must not flash as the car crosses a band.
// Evaluate the partition of unity with the actual shader breakpoints.
const pairs=Array.from(cabAperture.matchAll(/\b[a-d]=vec2\(([\d.]+),([\d.]+)\)/g),m=>m.slice(1).map(Number))
assert.equal(pairs.length,4)
for(let d=0;d<300;d+=.1){
 const w=pairs.map(([lo,hi])=>{
  const t=Math.min(1,Math.max(0,(d-lo)/(hi-lo)))
  return t*t*(3-2*t)
 })
 const covered=w.reduce((a,v,i)=>a+v*(1-(w[i+1]??0)),0)
 if(d<=3)near(covered,0)
 if(d>=3.5)near(covered,1)
}
// A 1/48 s exposure covers two film substeps, one step at 48 Hz,
// and no displacement when waiting for terrain at the same timestamp.
let uniforms
const filter=steady({setRenderTarget(){},render(mesh){uniforms=mesh.material.uniforms}})
const camera=new PerspectiveCamera()
camera.userData.carriage=new Matrix4()
camera.userData.moving=[]
for(const [time,steps,first] of [[0,0,true],[1/96,2,false],[1/96,0,false],[3/96,1,false],[0,0,true]]){
 camera.userData.rideTime=time
 filter.aim(camera,1920,1080)()
 filter.resolve({},camera,1920,1080)
 near(uniforms.shutterSteps.value,steps)
 assert.equal(uniforms.first.value,first)
}
console.log('PASS 72t projected solar window, depth guards, external occlusion and shutter timing')
