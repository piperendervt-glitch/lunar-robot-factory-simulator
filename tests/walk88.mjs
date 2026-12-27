import assert from 'node:assert/strict'
import * as T from 'three'
import {wearerMap,wearerWindow,wearerPenumbra,wearerReceiver} from '../src/wearer-shadow.mjs'
import {residentView} from '../src/resident-view.mjs'
import {suitGait} from '../src/suit-gait.mjs'
import {suitFit as fit} from '../src/suit-model.mjs'
import {headsetPictures} from '../src/vr-demo.mjs'
import {solarShader} from '../src/shadows.mjs'

const close=(a,b,tol=1e-9)=>assert.ok(Math.abs(a-b)<tol,a+' vs '+b)
const flat=()=>0
// Hand calculation: 0.265 degrees = 0.00462512 radians. Full width
// perpendicular to the ray, in millimetres, rounded to 0.01 mm.
for(const [gap,mm] of [[0,0],[.5,4.63],[2,18.50],[10,92.50],[30,277.51]])
 close(wearerPenumbra(gap)*1000,mm,.005)
const {width,height,columns,rows}=wearerWindow
assert.deepEqual([width,height,columns,rows],[1.6,2.4,512,768])
close(width/columns,.003125)
close(height/rows,.003125)

// Use the actual first-person mesh and its hidden helmet/pack. Record
// the separate depth draw and inspect the caster flags during both eyes.
{
 const scene=new T.Scene(),residents=residentView(scene)
 const e={phase:'outside',person:1,x:60,y:10,z:0,suit:{grit:0},move:{x:0,y:1}}
 const world={crew:{enabled:true,eva:e,people:[{id:1}]},habitats:[]}
 const eye=new T.Vector3(e.x,e.y,1.57)
 const pose=suitGait({},{...e,yaw:0,time:0,ground:flat},fit)
 const frame={firstPerson:true,pose,eye}
 residents(world,eye,flat,frame)
 const mesh=frame.caster,material=mesh.material,range={...mesh.geometry.drawRange}
 assert.ok(mesh.isSkinnedMesh&&mesh.castShadow&&mesh.receiveShadow)
 assert.ok(range.count<mesh.geometry.index.count)
 const shader={...T.ShaderLib.standard,uniforms:{}}
 material.onBeforeCompile(shader)
 assert.match(shader.fragmentShader,/suitEnvironment\(/)
 const terrain={...T.ShaderLib.standard,uniforms:{}}
 solarShader(terrain,true)
 wearerReceiver(terrain)
 assert.match(terrain.fragmentShader,/groundVisibility\(vWearer,size\)/)
 assert.ok(terrain.fragmentShader.includes(String(wearerPenumbra(1)/2)))
 const {wearerProjection,wearerPitch,wearerDepth}=shader.uniforms
 assert.equal(terrain.uniforms.wearerDepth,wearerDepth)
 const sun=new T.Vector3()
 const main={},clear=new T.Color(.1,.2,.3)
 let target=main,passes=0,extended=false
 const renderer={
  xr:{enabled:true},shadowMap:{enabled:true},
  getRenderTarget:()=>target,setRenderTarget:t=>{target=t},
  getClearAlpha:()=>1,getClearColor:c=>c.copy(clear),setClearColor:c=>clear.set(c),
  render(o,camera){
   passes++
   assert.equal(o,mesh)
   assert.equal(this.xr.enabled,false)
   assert.ok(o.material.isMeshDepthMaterial)
   assert.equal(o.material.depthPacking,T.RGDepthPacking)
   assert.ok(o.geometry.drawRange.count>=o.geometry.index.count)
   assert.deepEqual([target.width,target.height],[columns,rows])
   assert.ok(camera.isOrthographicCamera)
   close(camera.right-camera.left,width)
   close(camera.top-camera.bottom,height)
   if(extended)assert.ok(camera.zoom<1)
   else close(camera.zoom,1)
   const head=new T.Vector3(e.x,e.y,1.8)
   const uv=head.clone().project(camera)
   const far=head.addScaledVector(sun,-30).project(camera)
   close(uv.x,far.x);close(uv.y,far.y)
   assert.ok(far.z>1&&Math.abs(uv.y)<1)
  }
 }
 const draw=wearerMap(renderer),smooth=headsetPictures.smooth()
 function check(active){
  assert.equal(mesh.castShadow,!active)
  assert.equal(mesh.material,material)
  assert.deepEqual(mesh.geometry.drawRange,range)
  assert.equal(target,main)
  assert.equal(renderer.xr.enabled,true)
  close(clear.r,.1)
  if(active&&extended)assert.ok(wearerPitch.value>.003125)
  else close(wearerPitch.value,active?.003125:0)
  assert.equal(!!wearerDepth.value,active)
  if(active){
   // All vertices, including head and boots, must land inside the map.
   const p=new T.Vector3()
   for(let i=0;i<mesh.geometry.attributes.position.count;i++){
    mesh.getVertexPosition(i,p).applyMatrix4(mesh.matrixWorld).applyMatrix4(wearerProjection.value)
    assert.ok(Math.min(p.x,p.y,p.z)>0&&Math.max(p.x,p.y,p.z)<1)
   }
  }
 }
 for(const [degrees,picture] of [[1.9,smooth],[31,headsetPictures.fine()],[90,smooth]]){
  const angle=degrees*Math.PI/180
  sun.set(0,Math.cos(angle),Math.sin(angle))
  const before=passes
  draw(frame,sun,true,picture,()=>{check(true);check(true)})
  assert.equal(passes,before+1)
  check(false)
 }
 for(const [enabled,picture] of [[false,smooth],[true,{...smooth,shadow:0}],[true,{...smooth,rayTracing:true}]]){
  draw(frame,sun,enabled,picture,()=>check(false))
 }
 draw({...frame,firstPerson:false},sun,true,smooth,()=>check(false))
 renderer.shadowMap.enabled=false
 draw(frame,sun,true,smooth,()=>check(false))
 renderer.shadowMap.enabled=true
 assert.equal(passes,3)
 // The glove must still fit with the arm held straight to the side.
 // An interrupted eye pass must not leave a missing exterior shadow.
 extended=true
 frame.right=new T.Vector3(e.x+1,e.y,1.3)
 residents(world,eye,flat,frame)
 Object.assign(range,mesh.geometry.drawRange)
 sun.set(0,1,0)
 assert.throws(()=>draw(frame,sun,true,smooth,()=>{check(true);throw Error('session ended')}),/session ended/)
 check(false)
 const outside={firstPerson:false,pose,eye}
 residents(world,eye,flat,outside)
 assert.equal(outside.caster,undefined)
 const visible=scene.children.find(o=>o.visible&&o.name==='EVA')
 draw(outside,sun,true,smooth,()=>assert.ok(visible.children[0].castShadow))
 assert.equal(passes,4)
}

// Back and forth with lateral sway and a turning head. Test both flat
// ground and the undulating path that exhibited the original 36 mm jump.
for(const ground of [flat,(x,y)=>.08*Math.sin(.9*x)+.06*Math.cos(.7*y)]){
 for(const hz of [72,80,90,120,144]){
  const state={}
  let prev,speed=0,reach=0,contacts=0,steps=0
  for(let i=0;i<12*hz;i++){
   const time=i/hz,x=.1*Math.sin(3*time),y=.6*Math.sin(1.3*time),yaw=.4*Math.sin(time)
   const z=ground(x,y),p=suitGait(state,{time,x,y,z,yaw,ground},fit)
   if(prev)speed=Math.max(speed,Math.abs(z+p.hip-(prev.z+prev.hip))*hz)
   steps+=p.landings.length
   for(const f of p.landings)assert.ok(f.planted&&p.feet.includes(f))
   for(const [j,f] of p.feet.entries()){
    const r=f.side*fit.hipHalf*Math.cos(p.roll),c=Math.cos(p.yaw),s=Math.sin(p.yaw)
    const length=Math.hypot(x+c*r-s*fit.hipY-f.ankle.x,y+s*r+c*fit.hipY-f.ankle.y,
     z+p.hip-f.side*fit.hipHalf*Math.sin(p.roll)-f.ankle.z)
    reach=Math.max(reach,length)
    if(f.planted&&prev?.feet[j].planted){
     assert.deepEqual(f,prev.feet[j])
     contacts++
    }
   }
   prev=p
  }
  assert.ok(speed<=1.6+1e-10&&reach<=fit.thighLength+fit.shinLength+1e-10)
  assert.ok(contacts>300&&steps>=16)
  console.log(ground===flat?'flat':'rolling',hz,{speed,reach,contacts,steps})
 }
}
console.log('PASS wearer window, sun disk, shared first-person depths and pelvis speed')
