// Exercise helmetView's camera and controller paths without a GL context.
// Synthetic poses cannot verify tracking comfort or a physical headset.
import assert from 'node:assert/strict'
import * as T from 'three'
import {helmetView,lean,bodyYaw,LEAN} from '../src/helmet.mjs'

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
const pose={views,transform:{position:origin,orientation,matrix:new T.Matrix4().makeRotationFromQuaternion(orientation).elements}}
let viewer=pose
const frame={session,getViewerPose(space){assert.equal(space,reference);return viewer}}
const viewports=[[8,14,1130,1112],[1149,13,1129,1114]]
const xr={enabled:true,isPresenting:false,getFrame:()=>frame,getReferenceSpace:()=>reference,
 getCamera:()=>({cameras:viewports.map(p=>({viewport:new T.Vector4(...p)}))})}
const framebuffer={}
let target=framebuffer
const shadowMap={autoUpdate:true}
const renderer={xr,shadowMap,domElement:{width:1279,height:720},getRenderTarget:()=>target,
 setRenderTarget:value=>{target=value}}
const headset=helmetView(new T.Scene(),renderer)
const u={az:0,helmet:{action:k=>actions.push(k)}}
function draw(){
 const calls=[]
 headset.draw(u,camera,(eye,viewport)=>{
  assert.ok(eye.isPerspectiveCamera)
  if(xr.isPresenting){
   assert.equal(xr.enabled,false)
   assert.equal(shadowMap.autoUpdate,viewport.eye===0,'one set of shadow maps for both eyes')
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
 assert.equal(shadowMap.autoUpdate,true)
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
// must win over the preview settings. The first pose is the walking position
// and faces the view that was on the monitor, whichever way the wearer faces
// in the room. Both per-eye offsets are preserved.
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
close(u.az,-angle)
for(const [i,{eye,viewport}] of eyes.entries()){
 const [x,y,width,height]=viewports[i]
 close(viewport.pupil,offsets[i])
 assert.deepEqual(viewport,{x,y,width,height,target:framebuffer,eye:i,pupil:viewport.pupil})
 assert.deepEqual(eye.projectionMatrix.elements,Array.from(views[i].projectionMatrix))
 close(eye.near,.047)
 close(eye.far/13000,1,.02) // Float32 depth coefficient near −1
 close(eye.fov,2*Math.atan(.05/.047)*180/Math.PI,.00001)
 close(eye.position.x,camera.position.x+offsets[i])
 close(eye.position.y,camera.position.y)
 close(eye.position.z,camera.position.z)
 const direction=eye.getWorldDirection(new T.Vector3())
 close(direction.x,0);close(direction.y,1);close(direction.z,0)
}
close(eyes[0].eye.position.distanceTo(eyes[1].eye.position),.068)

// Leaning moves the eyes by the same distance, up to a limit. Stepping
// further in the room does not carry the wearer through a wall.
const middle=()=>{const [a,b]=draw();return a.eye.position.clone().add(b.eye.position).multiplyScalar(.5).sub(camera.position)}
const shift=(x,y,z)=>{for(const v of views){v.transform.matrix[12]+=x;v.transform.matrix[13]+=y;v.transform.matrix[14]+=z}origin.x+=x;origin.y+=y;origin.z+=z}
shift(0,.1,0);close(middle().z,.1)
shift(0,-.1,0)
const ahead=[-.2*Math.sin(angle),-.2*Math.cos(angle)]
shift(ahead[0],0,ahead[1])
const leaned=middle();close(leaned.x,0);close(leaned.y,.2);close(leaned.z,0)
shift(ahead[0]*10,0,ahead[1]*10);close(middle().y,LEAN.side)
shift(-ahead[0],0,-ahead[1]);close(middle().y,LEAN.side-.2)
shift(-ahead[0]*10,0,-ahead[1]*10);middle()
{
 const anchor={x:0,y:1,z:0}
 close(lean(anchor,{x:0,y:-1,z:0}).y,-LEAN.down)
 close(lean(anchor,{x:0,y:3,z:0}).y,LEAN.up)
}
// The arms stay with the body until the head turns far, also past 180°.
assert.equal(bodyYaw(0,.9),0)
close(bodyYaw(0,2,1),1)
close(bodyYaw(3,-2.5,.5),-3)

// A held stick turns once. Releasing and turning the opposite way
// restores the heading. Buttons likewise act on the rising edge only.
right.axes[2]=1
draw();draw();close(u.az,-angle-Math.PI/6)
right.axes[2]=0;draw()
right.axes[2]=-1;draw();close(u.az,-angle)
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
assert.equal(shadowMap.autoUpdate,true)
assert.equal(target,framebuffer)
assert.equal(draw().length,2)
console.log('PASS helmet preview and simulated WebXR projections, seated pose, controls and framebuffer recovery')
