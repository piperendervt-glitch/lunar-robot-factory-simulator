import assert from 'node:assert/strict'
import {BufferAttribute,BufferGeometry,DoubleSide,Group,Mesh,MeshPhysicalMaterial,PerspectiveCamera,Scene,Vector3,WebGLRenderTarget} from 'three'
import {carDepth} from '../src/future-car-depth.mjs'
import {sensor} from '../src/sensor.mjs'
import {headsetPictures} from '../src/vr-demo.mjs'
import {depthRanges,ranges} from '../src/visit-sun.mjs'
import {tourShadowMaterials} from '../src/future-shadow.mjs'
import {outsideSun,outsidePicture,roomPictures,floorScale,visitTargets,revealTime} from '../src/visit-picture.mjs'
import {plan} from '../src/future-plan.mjs'

const lock=plan.airlock,u={graphics:{aa:4},frame:{seated:false}}
function eyes(x,y=0,indoor=false){
 const eye={x:lock.x+x,y:lock.y+y},views=[{eye:0},{eye:1}]
 for(const v of views)outsidePicture(v,u,eye,lock,indoor)
 const [l,r]=views
 assert.equal(l.sceneScale,.72)
 assert.equal(l.sceneScale,r.sceneScale)
 assert.equal(l.aa,r.aa)
 return l.aa
}
assert.deepEqual([0,8,9.9,10,11.9,12,11.8,11.1,10.9,11.1,12].map(x=>eyes(x)),[0,0,0,0,0,4,4,4,0,0,4])
const sunlight=x=>outsideSun({x:lock.x+x,y:lock.y},lock)
assert.deepEqual([0,10,11,11.5,12,13,-11.5].map(sunlight),[0,0,0,.5,1,1,.5])
assert.ok(sunlight(11.01)<.001&&sunlight(11.99)>.999)
assert.equal(outsideSun({x:lock.x,y:lock.y+lock.diameter/2+1.5},lock),.5)
assert.equal(eyes(-9),0)
assert.equal(eyes(-13),4)
assert.equal(eyes(0,4),0)
assert.equal(eyes(0,6),4)
u.frame.seated=true
assert.equal(eyes(0),4)
u.frame.boarding={inSeat:false}
assert.equal(eyes(0),0)
u.frame.boarding.inSeat=true
assert.equal(eyes(0),4)
assert.equal(eyes(100,100,true),0)
for(const k of ['home','works','control']){
 assert.deepEqual(roomPictures[k],{sceneScale:1,aa:4})
 assert.equal(floorScale(roomPictures[k]),.45/.86)
}
assert.deepEqual(roomPictures.dome,{sceneScale:.72,aa:0})
const pass={t:3.1,way:{hold:3.1}}
const turn=dt=>{pass.t+=dt;return revealTime(pass,dt)}
for(const dt of [.25,.25,.054,.02])assert.ok(turn(dt)<=0)
assert.equal(turn(.01),.01)
const slow={t:3.1,way:{hold:3.1}}
for(const dt of [.224,.183,.010,.010,.010]){
 slow.t+=dt
 revealTime(slow,dt)
}
assert.equal(slow.pictureTime,.01)
const regular={t:3.1,way:{hold:3.1}}
for(let i=1;i<=72;i++){
 regular.t+=1/72
 assert.ok(Math.abs(revealTime(regular,1/72)-(i/72-.4))<1e-12)
}
const session=new EventTarget(),allocated=[],released=[]
const target=visitTargets({xr:{getSession:()=>session},capabilities:{maxSamples:4},
 initRenderTarget(t){allocated.push([t.width,t.height,t.samples])}},
 ()=>({samples:0,setSize(w,h){this.width=w;this.height=h},dispose(){released.push(this)}}))
const rect={width:1651,height:1766}
const single=target(rect,false,0),multi=target(rect,false,4)
assert.notEqual(single,multi)
assert.deepEqual(allocated,[[1189,1272,0],[1189,1272,4]])
const room=target(rect,true,4)
assert.notEqual(room,multi)
assert.equal(target(rect,false,4),multi)
assert.equal(target(rect,false,0),single)
assert.equal(allocated.length,2)
session.dispatchEvent(new Event('end'))
assert.deepEqual(released,[single,multi,room])
// The lock, the overlap and the ride must not select new programs.
// Both range buffers belong to this session, including on a second entry.
{
 const g=headsetPictures.smooth('visit'),scene=new Scene(),map={nearMap:{},farMap:{}}
 const light=w=>({castShadow:true,shadow:{rowOffset:0,map:{width:w,height:2048,texture:{}}}})
 const a=light(2048),b=light(4096),pool=tourShadowMaterials(b)
 const receiver={isMeshStandardMaterial:true,defines:{}}
 pool.add(receiver);pool.sync(g)
 const late={...receiver,defines:{}}
 pool.add(late)
 const frames=[],created=[],freed=[]
 let current,session=new EventTarget()
 const r={xr:{enabled:true,isPresenting:true,getSession:()=>session},extensions:{has:()=>true},
  getRenderTarget:()=>current,setRenderTarget:t=>{current=t},shadowMap:{autoUpdate:true},
  initRenderTarget(t){created.push(t);t.addEventListener('dispose',()=>freed.push(t))}}
 const select=depthRanges(r,scene,a,b,{render(){frames.push(map.rangeMode.value)}},map)
 const usable=r.extensions.has
 r.extensions.has=()=>false
 select(g,{y:560,z:.0046},1)
 assert.equal(scene.userData.afterCast,null)
 assert.equal(created.length,0)
 r.extensions.has=usable
 for(const weight of [0,.5,1,.5,0]){
  receiver.needsUpdate=late.needsUpdate=false
  pool.sync(g)
  for(const m of [receiver,late]){
   assert.equal(m.defines.TOUR_SOFT_SUN,1)
   assert.equal(m.needsUpdate,false)
  }
  select(g,{y:560,z:weight?.0046:0},weight)
  assert.equal(created.length,2)
  assert.equal(!!scene.userData.afterCast,weight===1)
  scene.userData.afterCast?.()
  assert.equal(ranges.value,weight===1?created[1].texture:null)
  assert.equal(current,undefined)
  assert.ok(r.xr.enabled&&r.shadowMap.autoUpdate)
 }
 assert.deepEqual(frames,[1,2])
 session.dispatchEvent(new Event('end'))
 assert.deepEqual(freed,created)
 session=new EventTarget()
 select(g,{y:560,z:.0046},1);scene.userData.afterCast()
 assert.equal(created.length,4)
 select.dispose()
 assert.equal(scene.userData.afterCast,null)
 assert.equal(ranges.value,null)
 assert.deepEqual(freed,created)
 pool.sync({...g,tourVR:false})
 assert.equal(receiver.defines.TOUR_SOFT_SUN,undefined)
}
// The near footprint has extra solar probes at .016, .045 and .128 m.
// Check both ends of an 8-texel cell. Every addressed cell is inside
// the local guard or the .18 m search already included in areaLimit.
for(const cells of [256/32,256/18]){
 const outer=Math.floor(.18*cells)
 for(const radius of [.016,.016*2**1.5,.128]){
  for(const start of [0,1-Number.EPSILON]){
   for(const sign of [-1,1]){
    const cell=Math.abs(Math.floor(start+sign*radius*cells))
    if(radius<.128)assert.ok(cell<=1)
    else assert.ok(cell<=1||cell===outer||cell===outer+1)
   }
  }
 }
}
// Only a nearby multisampled XR panel can occlude the later shadow work.
{
 const body=new Group(),geo=new BufferGeometry(),eye=new PerspectiveCamera(),scene=new Scene()
 scene.userData.drive={root:body}
 geo.setAttribute('position',new BufferAttribute(new Float32Array(3*12000),3))
 const paint=new MeshPhysicalMaterial({side:DoubleSide}),panel=new Mesh(geo,paint)
 body.add(panel)
 carDepth(body,body,true)
 const [early]=panel.userData.depthPrograms()
 const r={xr:{isPresenting:false},info:{render:{frame:0}},getRenderTarget:()=>multi,
  renderLists:{get:()=>({opaque:[{object:panel,material:paint,geometry:geo}]})},
  renderBufferDirect(c,s,g,m,o){assert.equal(m,early.material);assert.equal(o,panel);assert.equal(m.colorWrite,false);count++}}
 let count=0
 function draw(){panel.onBeforeRender(r,scene,eye,geo,paint)}
 draw()
 r.xr.isPresenting=true;eye.position.x=6;draw()
 eye.position.x=1;r.getRenderTarget=()=>single;draw()
 assert.equal(count,0)
 r.getRenderTarget=()=>multi;draw();draw()
 assert.equal(count,1)
 r.info.render.frame++;draw()
 assert.equal(count,2)
}
// A tilted, asymmetric frustum must use both projection scales. Keep the
// print and the eye programs separate, even in the same renderer session.
const previous=globalThis.__QA__
try{
 globalThis.__QA__=false
 const draws=[],camera=new PerspectiveCamera(74,1.32,.05,2200),scene=new Scene()
 const eyeSession=new EventTarget(),target=new WebGLRenderTarget(3302,1766)
 const renderer={xr:{isPresenting:true,getSession:()=>eyeSession},capabilities:{maxSamples:4},
  getDrawingBufferSize:s=>s.set(1920,1080),setRenderTarget(){},initRenderTarget(){},readRenderTargetPixels(){},
  render(mesh){if(mesh.material)draws.push(mesh.material)}}
 const detector=sensor(renderer),graphics=headsetPictures.smooth('visit'),sun=new Vector3(0,0,-1)
 Object.assign(scene.userData,{lunarGround:true,lensHood:true})
 const m=camera.projectionMatrix.elements
 for(const eye of [0,1]){
  m[8]=eye?.2:-.2;m[9]=-.04
  detector.draw(scene,camera,sun,1,.01,{graphics,helmet:{stable:true}},true,{...rect,x:eye*rect.width,y:0,target,eye,sceneScale:.72,aa:4})
  const {uniforms:v,fragmentShader:src}=draws.at(-1)
  assert.deepEqual(v.eyeSpan.value.toArray(),[2/m[0],2/m[5]])
  assert.deepEqual(v.centre.value.toArray(),[.5-.5*m[8],.5-.5*m[9]])
  assert.equal(v.filmTone.value,1)
  assert.equal(v.emulsion.value,false)
  assert.equal(v.grain.value,0)
  assert.equal(v.visor.value,1)
  assert.equal(v.comfort.value,1)
  assert.match(src,/dot\(ray,beam\)/)
  assert.doesNotMatch(src,/float ghost=|float glint=/)
  assert.equal(src.match(/if\(visor>1\.5\)colour\*=/g)?.length,1)
  assert.match(src,/colour=filmColour\(colour\);[\s\S]*if\(visor>0\.\)\{[\s\S]*comfort\*\.45\*smoothstep\(\.52,\.99,d\)/)
  assert.match(src,/float seal=smoothstep\(1\.036,1\.048,d\);[\s\S]*d-1\.062[\s\S]*d-1\.11[\s\S]*colour=mix\(colour,rim,seal\);/)
  assert.match(src,/clearPane=1\.-seal;[\s\S]*clearPane\*solarImage\(\)\*veil/)
 }
 // The visor switch still works with grading off, and taking the helmet
 // off indoors overrides both the visor and the peripheral darkening.
 const viewport={...rect,x:0,y:0,target,eye:0,...roomPictures.dome}
 for(const off of [false,true]){
  scene.userData.room=off
  const helmet={off,visor:true,stable:false}
  detector.draw(scene,camera,sun,1,.01,{graphics:{...graphics,filmTone:off},helmet},true,viewport)
  const v=draws.at(-1).uniforms
  assert.equal(v.visor.value,off?0:2)
  assert.equal(v.comfort.value,0)
  assert.equal(v.filmTone.value,0)
  assert.deepEqual(v.pitch.value.toArray(),[1/1189,1/1272])
 }
 scene.userData.room=false
 eyeSession.dispatchEvent(new Event('end'))
 renderer.xr.isPresenting=false
 detector.draw(scene,camera,sun,1,.01,{graphics},true)
 assert.doesNotMatch(draws.at(-1).fragmentShader,/eyeSpan/)
 assert.match(draws.at(-1).fragmentShader,/float seal=/)
}finally{
 if(previous===undefined)delete globalThis.__QA__
 else globalThis.__QA__=previous
}
console.log('PASS P4 · eye projection, head-centred AA, rooms, mirrors and XR target lifetime')
