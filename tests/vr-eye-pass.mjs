import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3,WebGLRenderTarget} from 'three'
import {sensor} from '../src/sensor.mjs'
import {mapLuminance} from '../src/exposure.mjs'
import {resolve} from './vr-ridges.mjs'

// The eye can skip surround metering only for a black *resolved*
// pixel. A neighbouring saturated line can illuminate a black centre.
for(const gain of [6,24,65536])for(const local of [0,.5,20]){
 const optics={gain,knee:1e-8,eye:1}
 assert.equal(mapLuminance(0,local,optics),0)
 const spill=resolve(0,[0,1,0,0])
 assert.ok(Math.abs(spill-.094/(.78/6+1))<1e-12)
 const light=(.78/6)*spill/(1-spill)
 assert.ok(mapLuminance(light,local,optics)>0)
}

const saved=globalThis.__QA__
try{
 globalThis.__QA__=false
 const session=new EventTarget(),camera=new PerspectiveCamera(74,1,.05,2200)
 const scene=new Scene(),sun=new Vector3(0,0,-1)
 Object.assign(scene.userData,{lunarGround:true,lensHood:true})
 const passes=[],renderer={
  xr:{isPresenting:true,getSession:()=>session},capabilities:{maxSamples:4},
  getDrawingBufferSize:s=>s.set(1920,1080),setRenderTarget(){},initRenderTarget(){},readRenderTargetPixels(){},
  render(mesh){if(mesh.material)passes.push(mesh.material)}
 }
 const view=sensor(renderer),target=new WebGLRenderTarget(3302,1766)
 const graphics={level:'high',tourVR:true,exteriorScale:1,aa:4}
 for(const eye of [0,1]){
  const viewport={eye,x:1651*eye,y:0,width:1651,height:1766,sceneScale:1,aa:4,target}
  view.draw(scene,camera,sun,1,.01,{graphics},true,viewport)
  const {uniforms:u,vertexShader:vs,fragmentShader:fs}=passes.at(-1)
  assert.equal(u.projectedDisc.value,true)
  assert.equal(u.sinceReading.value,-1)
  for(const k of ['film','emulsion','developed'])assert.equal(u[k].value,false)
  assert.equal(u.grain.value,0)
  assert.deepEqual(u.pitch.value.toArray(),[1/1651,1/1766])
  assert.deepEqual(u.ridgeBand.value.toArray(),[12,26])
  assert.equal(u.nativeRidges.value,true)
  for(const code of [vs,fs])assert.ok(code.includes('flat varying vec4 eyeDisc;'))
  assert.equal(vs.split('texelFetch(discImage,ivec2(0),0)').length,2)
  assert.doesNotMatch(fs,/discImage/)
  assert.ok(fs.includes('return eyeDisc;'))
  const main=fs.slice(fs.lastIndexOf('void main()'))
  assert.doesNotMatch(main,/roadTrack|roadPrint|frameSeed|grainSample|emulsion|developed/)
  let at=-1
  for(const term of ['c=resolveRidges(','c=mix(c,reflectance','if(indoor>0.)','all(equal(c,vec3(0.)))',
    'float local=','colour+=bloom','solarImage()','colour=filmColour(','cavity(uvFrame,eyeDepth)','residualVeil(']){
   const next=main.indexOf(term,at+1)
   assert.ok(next>at,term)
   at=next
  }
  assert.equal(main.match(/sampleAt\(uvFrame[+-][hv]\)/g).length,4)
  assert.equal(main.match(/spread\(uvFrame/g).length,8)
  sun.z=1
  view.draw(scene,camera,sun,1,.01,{graphics},true,viewport)
  assert.equal(passes.at(-1).uniforms.projectedDisc.value,false)
  for(const sceneScale of [.72,.85]){
   view.draw(scene,camera,sun,1,.01,{graphics:{...graphics,exteriorScale:sceneScale}},true,{...viewport,sceneScale})
   assert.deepEqual(u.ridgeBand.value.toArray(),[21,48])
   assert.equal(u.nativeRidges.value,false)
  }
  sun.z=-1
 }
 session.dispatchEvent(new Event('end'))
 renderer.xr.isPresenting=false
 view.draw(scene,camera,sun,1,.01,{graphics},true)
 const screen=passes.at(-1)
 assert.equal(screen.uniforms.emulsion.value,true)
 assert.match(screen.fragmentShader,/if\(emulsion\)\{/)
 assert.match(screen.fragmentShader,/texelFetch\(discImage/)
 assert.match(screen.vertexShader,/sinceReading/)
}finally{
 if(saved===undefined)delete globalThis.__QA__
 else globalThis.__QA__=saved
}
console.log('PASS XR native eye, resolved spill, lighting order and desktop print')
