import assert from 'node:assert/strict'
import {PerspectiveCamera,Scene,Vector3} from 'three'
import {sensor,tourPrint,photosite,scatterKnee} from '../src/sensor.mjs'

const was=globalThis.__QA__
globalThis.__QA__=false
try{
 const camera=new PerspectiveCamera(60,16/9,.05,2000)
 const world=new Scene(),sun=new Vector3(0,0,-1)
 const shaders=[]
 const detector=sensor({
  xr:{isPresenting:false},getDrawingBufferSize:s=>s.set(1920,1080),
  setRenderTarget(){},readRenderTargetPixels(){},
  render(mesh){if(mesh.material)shaders.push(mesh.material)}
 })
 Object.assign(world.userData,{lunarGround:true,lensHood:true})
 detector.draw(world,camera,sun,1,1/24,{graphics:{level:'high',aa:0}},true)
 const last=shaders.at(-1),source=last.fragmentShader
 assert.equal(last.uniforms.projectedDisc.value,true)
 const aperture=shaders.find(s=>s.uniforms.lastDisc)
 assert.ok(aperture.fragmentShader.includes('mix(reference,prior.a,memory)'))
 assert.ok(source.includes('if(!projectedDisc)return 1.'))
 assert.ok(source.includes('glare*residualVeil(1.-cosine*cosine)'))
 const k=scatterKnee*scatterKnee
 assert.ok(source.includes(`mix(1.,${k}/(${k}+sin2),correction)`))
 const transfer=d=>k/(k+Math.sin(d*Math.PI/180)**2)
 assert.ok(transfer(.5)>.98)
 assert.equal(transfer(4),.5)
 // Full disc on the brightest iris spike. No silhouette keeps the
 // uncorrected path, with a reference the far sky stays under five.
 assert.ok(255*tourPrint(1.065/900)>5)
 assert.ok(255*tourPrint(1.065*transfer(30)/900)<5)
 const {centre,side,corner}=photosite
 assert.equal(centre+4*side+4*corner,1)
 assert.ok(source.includes('if(diffuser)'))
 assert.ok(source.includes('print=printFilm(integral*scale+light)'))
}finally{
 if(was===undefined)delete globalThis.__QA__
 else globalThis.__QA__=was
}
console.log('PASS solar halo, wide scatter and normalized emitter filter')
