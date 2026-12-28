import assert from 'node:assert/strict'
import * as T from 'three'
import {plan} from '../src/future-plan.mjs'
import {offsets} from '../src/steady.mjs'
import {sashWindow,sashCoverage} from '../src/future-sash.mjs'

// Use just the stationary shed. There are no moving meshes and no motion
// texture. At 300 m one pixel is 300/(540 sqrt(3)) m on the screen wall.
const W=1920,H=1080,z=300,scale=H*Math.sqrt(3)/2
const {centre,extent,project}=sashWindow(plan.factory)
const camera=new T.PerspectiveCamera(60,W/H,.055,13000)
camera.up.set(0,0,1)
function aim(i,side=1,speed=1){
 const eye=centre.clone()
 eye.y+=(i-8)*speed*z/scale
 camera.position.copy(eye)
 camera.position.x+=side*z
 camera.lookAt(eye)
 camera.updateMatrixWorld()
}
const near=(a,b,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,[a,b])
const plate=centre.clone()
plate.y+=.5*z/scale;plate.z+=.5*z/scale
const screenPoint=p=>{
 const q=p.clone().project(camera)
 return [(1+q.x)*W/2,(1+q.y)*H/2]
}
const print={texture:new T.Texture(),width:W,height:H}
const depth=new T.DepthTexture(W,H),picture=new T.Texture(),saved=[]
let target=null,resolve,copies=0,draws=0
const renderer={autoClear:true,getRenderTarget:()=>target,setRenderTarget:t=>{target=t},
 render(mesh){
  const u=mesh.material.uniforms
  assert.equal(this.autoClear,false)
  if(!target){draws++;resolve=u;return}
  assert.equal(u.depth.value,depth)
  assert.equal(u.film.value,print.texture)
  assert.equal(target.depthBuffer,false)
  const [px,py]=screenPoint(plate)
  const [jx,jy]=u.shift.value.toArray()
  const slot=Math.floor((py+u.offset.value.y)/(target.height/8))
  saved[slot]=[px-jx,py-jy]
  copies++
  // Reconstruct the same ray as the crop's depth test. A passing
  // occluder and a surface behind the cabinet both miss the volume.
  const {x,y,z:sx,w:sy}=u.lens.value
  const ray=new T.Vector3((px+jx-x)/sx,(py+jy-y)/sy,-1).applyMatrix3(u.axes.value)
  function intersects(distance){
   const p=u.eye.value.clone().addScaledVector(ray,distance)
   return Math.abs(p.x)<extent.x&&Math.abs(p.y)<extent.y&&Math.abs(p.z)<extent.z
  }
  assert.ok(intersects(z))
  assert.ok(!intersects(z-2)&&!intersects(z+2))
 }}
const draw=sashCoverage(renderer,plan.factory)
for(let i=1;i<=9;i++){
 aim(i)
 const rect=project(camera,W,H)
 assert.ok(rect&&rect.z>500&&rect.w>50)
 draw(camera,print,depth,picture,i)
 assert.equal(target,null)
 assert.equal(renderer.autoClear,true)
}
assert.equal(copies,9)
assert.equal(draws,7)
assert.equal(resolve.count.value,8)
assert.equal(resolve.picture.value,picture)
const [px,py]=screenPoint(plate)
const point=new T.Vector4((px-W/2)/scale,(py-H/2)/scale,-1,1/z)
const taps=[]
for(let i=0;i<8;i++){
 const q=point.clone().applyMatrix4(resolve.frames.value[i])
 near(q.w,1)
 const b=resolve.bounds.value[i]
 const x=q.x/q.w-b.x,y=q.y/q.w-b.y
 assert.ok(x>=0&&x<b.z&&y>=0&&y<b.w)
 near(x-Math.floor(x),saved[i][0]%1)
 near(y-Math.floor(y),saved[i][1]%1)
 taps.push(Math.floor(x)+.5-x)
}
// The eye moved one integer pixel per view. The eight independent
// sample positions span the pixel. No expansion of the strip is needed.
const phases=offsets.slice(1,9).map(([x])=>x).sort((a,b)=>a-b)
taps.sort((a,b)=>a-b).forEach((x,i)=>near(x,phases[i]))
for(const fraction of [.25,.5,.75]){
 const count=taps.filter(x=>x>=-fraction/2-1e-6&&x<fraction/2-1e-6).length
 near(count/8,fraction)
}
// Exiting the view or seeking prevents stale taps from a previous cut.
aim(10,-1)
assert.equal(project(camera,W,H),undefined)
draw(camera,print,depth,picture,10)
assert.equal(copies,9)
aim(11)
draw(camera,print,depth,picture,11)
draw(camera,print,depth,picture,1)
assert.equal(draws,7)
assert.equal(resolve.count.value,1)

// Pan at a constant projected speed over a stationary wall, both ways.
// No jitter belongs in the speed: the optical centre moves continuously
// even though the sampled location within its photosite changes abruptly.
function blend(speed){
 const weights=[]
 for(let i=1;i<=12;i++){
  aim(i,1,speed)
  draw(camera,print,depth,picture,i)
  if(i<3)continue
  const [px,py]=screenPoint(plate)
  const p=new T.Vector4((px-W/2)/scale,(py-H/2)/scale,-1,1/z)
  const count=resolve.count.value
  let travel=0
  for(const frame of resolve.frames.value.slice(0,count)){
   const q=p.clone().applyMatrix4(frame)
   travel=Math.max(travel,Math.hypot(q.x/q.w-px,q.y/q.w-py))
  }
  const stepPixels=travel/(count-1)
  near(stepPixels,Math.abs(speed))
  weights.push(T.MathUtils.smoothstep(stepPixels,.5,1))
 }
 // No brightness jump from the projection history filling or wrapping.
 for(const w of weights)near(w,weights[0])
 return weights[0]
}
for(const [speed,w] of [[0,0],[.25,0],[.5,0],[.75,.5],[1,1],[2,1]]){
 near(blend(speed),w)
 near(blend(-speed),w)
}
// The mix and its first derivative meet the constant endpoints.
near(blend(.5001),0)
near(blend(.9999),1)
console.log('PASS static shed, occluders, aperture coverage, pan speed and cuts')
