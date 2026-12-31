import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3,WebGLRenderTarget} from 'three'
import {sensor} from '../src/sensor.mjs'
import {glintThreshold,solarGlass,highlightGlow,printLatitude} from '../src/cinematic-optics.mjs'

// Exercise the actual camera including its temporal path. A mock renderer
// records what was submitted without linking or executing WebGL programs.
const was=globalThis.__QA__
try{
 globalThis.__QA__=false
 const camera=new PerspectiveCamera(76,16/9,.055,13000),world=new Scene(),sun=new Vector3(0,0,-1)
 Object.assign(world.userData,{lunarGround:true,lensHood:true})
 camera.userData.moving=[]
 const passes=[],session=new EventTarget()
 let target
 const renderer={
  xr:{isPresenting:false,getSession:()=>session},getDrawingBufferSize:s=>s.set(1920,1080),
  setRenderTarget(t){target=t},
  readRenderTargetPixels(t,x,y,w,h,bytes){bytes.fill(190)},
  render(mesh){if(mesh.material)passes.push({target,material:mesh.material})}
 }
 const cameraPass=sensor(renderer),profile={level:'cinematic',cinematic:true,aa:8,filmTone:true,bloom:true}
 function shot(graphics,viewport){
  passes.length=0
  cameraPass.draw(world,camera,sun,1,.02,{graphics,helmet:{}},true,viewport)
  const down=passes.find(p=>p.material.uniforms.floor)
  const blur=passes.filter(p=>p.material.uniforms.step)
  const out=passes.find(p=>p.material.uniforms.filmGain&&p.material.fragmentShader.includes('filmColour('))
  assert.ok(out)
  const first=passes.find(p=>p.material.uniforms.jitter)?.material.uniforms.first.value
  return {down,blur,out,shader:out.material.fragmentShader,u:out.material.uniforms,first}
 }
 const old=shot({...profile,cinematic:false,level:'photoreal'})
 assert.equal(old.down,undefined)
 assert.ok(!old.shader.includes(solarGlass))
 const exposure=old.u.filmGain.value
 const film=shot(profile)
 assert.equal(film.u.visor.value,0)
 assert.equal(film.first,true)
 assert.equal(film.u.filmGain.value,exposure)
 assert.ok(film.u.developed.value&&film.u.emulsion.value&&film.u.film.value)
 for(const shader of [solarGlass,highlightGlow,printLatitude])assert.ok(film.shader.includes(shader))
 assert.ok(film.shader.includes('glare*residualVeil(1.-cosine*cosine)*glass'))
 assert.ok(film.shader.includes('vec2 a=vec2(1.57,.69)'))
 assert.equal(film.down.material.uniforms.picture.value,cameraPass.hdr.texture)
 assert.equal(film.down.material.uniforms.floor.value,glintThreshold)
 assert.ok(Math.abs(glintThreshold-1029.12)<1e-6)
 assert.deepEqual([film.down.target.width,film.down.target.height],[240,135])
 assert.equal(film.blur.length,2)
 assert.notEqual(film.blur[0].target,film.down.target)
 assert.equal(film.blur[1].target.texture,film.u.glow.value)
 assert.equal(passes.at(-1).target,null)
 assert.equal(shot(profile).first,false)
 const off=shot({...profile,bloom:false})
 assert.equal(off.down,undefined)
 assert.equal(off.u.bloom.value,0)
 for(const g of [{...profile,cinematic:false,level:'high'},{...profile,tourVR:true}]){
  const other=shot(g)
  assert.equal(other.out.material,old.out.material)
  assert.equal(other.down,undefined)
 }
 assert.equal(shot(profile).first,true)
 world.userData.room={key:26,share:.35}
 const room=shot(profile)
 assert.ok(room.u.indoor.value>0)
 assert.equal(room.out.material,old.out.material)
 world.userData.room=null
 world.userData.lensHood=false
 assert.equal(shot(profile).down.material.uniforms.floor.value,glintThreshold)
 world.userData.lunarGround=false
 const flight=shot(profile)
 assert.equal(flight.out.material,film.out.material)
 assert.equal(flight.u.emulsion.value,false)
 assert.ok(flight.down)
 world.userData.lunarGround=true
 world.userData.lensHood=true
 renderer.xr.isPresenting=true
 const eye=shot({...profile,aa:0},{eye:0,x:0,y:0,width:1152,height:1080,target:new WebGLRenderTarget(2304,1080)})
 assert.equal(eye.u.visor.value,1)
 assert.equal(eye.down,undefined)
 assert.equal(eye.u.emulsion.value,false)
 assert.ok(!eye.shader.includes(solarGlass))
 session.dispatchEvent(new Event('end'))
 renderer.xr.isPresenting=false
 assert.equal(shot(profile).out.material,film.out.material)
}finally{
 if(was===undefined)delete globalThis.__QA__
 else globalThis.__QA__=was
}
console.log('PASS cinematic desktop optics, shared meter, HDR halo, temporal print, room and eye isolation')
