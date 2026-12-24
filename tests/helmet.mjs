// Exercise helmetView's camera and controller paths without a GL context.
// Synthetic poses cannot verify tracking comfort or a physical headset.
import assert from 'node:assert/strict'
import * as T from 'three'
import {helmetView} from '../src/helmet.mjs'

const close=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,a+' ≠ '+b)
const camera=new T.PerspectiveCamera(70,1279/720,.047,13000)
camera.position.set(4,-12,2)
const pad=()=>({axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false}))})
const left=pad(),right=pad(),states=[],actions=[]
const session={
 inputSources:[{handedness:'right',gamepad:right},{handedness:'left',gamepad:left}],
 updateRenderState:settings=>states.push(settings)
}
const reference={},origin=new T.Vector3(.45,1.05,-.3)
const angle=Math.PI/6
const orientation=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),angle)
const offsets=[-.034,.034]
const views=offsets.map((offset,i)=>{
 const eye=new T.Vector3(offset,0,0).applyQuaternion(orientation).add(origin)
 const matrix=new T.Matrix4().makeRotationFromQuaternion(orientation).setPosition(eye)
 const projection=new T.Matrix4().makePerspective(i?-.065:-.035,i?.035:.065,.05,-.05,.047,13000)
 return {eye:i?'right':'left',transform:{matrix:Float32Array.from(matrix.elements)},
  projectionMatrix:Float32Array.from(projection.elements)}
})
const pose={views,transform:{position:origin,orientation}}
let viewer=pose
const frame={session,getViewerPose(space){assert.equal(space,reference);return viewer}}
const viewports=[[8,14,1130,1112],[1149,13,1129,1114]]
const xr={enabled:true,isPresenting:false,getFrame:()=>frame,getReferenceSpace:()=>reference,
 getCamera:()=>({cameras:viewports.map(p=>({viewport:new T.Vector4(...p)}))})}
const framebuffer={}
let target=framebuffer
const renderer={xr,domElement:{width:1279,height:720},getRenderTarget:()=>target,
 setRenderTarget:value=>{target=value}}
const headset=helmetView(new T.Scene(),renderer)
const u={az:0,helmet:{action:k=>actions.push(k)}}
function draw(){
 const calls=[]
 headset.draw(u,camera,(eye,viewport)=>{
  assert.ok(eye.isPerspectiveCamera)
  if(xr.isPresenting){
   assert.equal(xr.enabled,false)
   assert.equal(viewport.target,framebuffer)
   renderer.setRenderTarget({}) // model an intermediate depth or exposure pass
  }
  // The view reuses its eye camera. Snapshot the data during each pass.
  eye.updateMatrixWorld()
  const identity=eye.projectionMatrix.clone().multiply(eye.projectionMatrixInverse)
  identity.elements.forEach((v,i)=>close(v,i%5===0?1:0))
  calls.push({viewport,eye:eye.clone()})
 })
 assert.equal(xr.enabled,true)
 assert.equal(target,framebuffer)
 return calls
}

// Flat display plus the side-by-side preview. An odd final column must
// be rendered exactly once. Disparity changes sign across the focus plane.
const mono=draw()
assert.equal(mono.length,1)
assert.equal(mono[0].viewport,undefined)
u.helmet.stereo=true
const preview=draw()
assert.deepEqual(preview.map(c=>c.viewport),[
 {x:0,y:0,width:639,height:720,target:null,eye:0},
 {x:639,y:0,width:640,height:720,target:null,eye:1}
])
close(preview[1].eye.position.x-preview[0].eye.position.x,.064)
const disparity=d=>{
 const xs=preview.map(({eye})=>camera.position.clone().add(new T.Vector3(0,0,-d)).project(eye).x)
 return xs[0]-xs[1]
}
close(disparity(2.5),0)
assert.ok(disparity(.5)>0&&disparity(5)<0)
assert.equal(states.length,0)

// The headset's two off-axis projections and physical 68 mm baseline
// must win over the preview settings. Seated tracking removes only the
// viewer origin. Head rotation and both per-eye offsets are preserved.
xr.isPresenting=true
viewer=null
assert.equal(draw().length,0)
viewer=pose
left.axes=[0,0,.56,-1]
const eyes=draw()
assert.equal(eyes.length,2)
assert.deepEqual(states,[{depthNear:.047,depthFar:13000}])
close(u.helmet.across,.5)
close(u.helmet.forward,1)
close(u.helmet.yaw,angle)
for(const [i,{eye,viewport}] of eyes.entries()){
 const [x,y,width,height]=viewports[i]
 assert.deepEqual(viewport,{x,y,width,height,target:framebuffer,eye:i})
 assert.deepEqual(eye.projectionMatrix.elements,Array.from(views[i].projectionMatrix))
 close(eye.near,.047)
 close(eye.far/13000,1,.02) // Float32 depth coefficient near −1
 close(eye.fov,2*Math.atan(.05/.047)*180/Math.PI,.00001)
 close(eye.position.x,camera.position.x+offsets[i]*Math.cos(angle))
 close(eye.position.y,camera.position.y+offsets[i]*Math.sin(angle))
 close(eye.position.z,camera.position.z)
 const direction=eye.getWorldDirection(new T.Vector3())
 close(direction.x,-Math.sin(angle));close(direction.y,Math.cos(angle));close(direction.z,0)
}
close(eyes[0].eye.position.distanceTo(eyes[1].eye.position),.068)

// A held stick turns once. Releasing and turning the opposite way
// restores the heading. Buttons likewise act on the rising edge only.
right.axes[2]=1
draw();draw();close(u.az,-Math.PI/6)
right.axes[2]=0;draw()
right.axes[2]=-1;draw();close(u.az,0)
right.axes[2]=0
for(const [controller,index,name] of [
 [right,4,'visor'],[right,5,'return'],[right,0,'inspect'],[right,1,'part'],
 [left,4,'rise'],[left,5,'sample'],[left,1,'patch'],[left,0,'calibrate']
]){
 controller.buttons[index].pressed=true
 draw();draw()
 controller.buttons[index].pressed=false
 draw()
 assert.deepEqual(actions.splice(0),[name])
}
assert.equal(states.length,1)
frame.session={...session,inputSources:[]}
draw()
assert.equal(states.length,2)
close(u.helmet.across,0);close(u.helmet.forward,0)
let passes=0
assert.throws(()=>headset.draw(u,camera,()=>{
 assert.equal(xr.enabled,false)
 renderer.setRenderTarget({})
 if(++passes===2)throw new Error('interrupted eye pass')
}),/interrupted eye pass/)
assert.equal(xr.enabled,true)
assert.equal(target,framebuffer)
assert.equal(draw().length,2)
console.log('PASS helmet preview and simulated WebXR projections, seated pose, controls and framebuffer recovery')
