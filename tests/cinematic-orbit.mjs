import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {RepeatWrapping,ClampToEdgeWrapping,NoColorSpace} from 'three'
import {orbitUniforms} from '../src/orbit-atlas.mjs'
import {spaceSky,distantEarth} from '../src/planets.mjs'

// Pixel density, orientation and height-map linearity matter at the poles.
// A bare LFS pointer or a downscaled replacement must fail this check.
const layers=[
 ['uWeather','clouds.webp',8192],['uTerra','earth.webp',4096],['uLights','lights.webp',4096],
 ['uLroc','lroc.webp',4096],['uLola','lola.png',5760]
]
const sky=spaceSky({}),earth=distantEarth(12)
const near=sky.mesh.material,far=earth.material
const initial=[near.fragmentShader,far.fragmentShader]
const mode=on=>{sky.finish(on);earth.userData.cinematicEarth(on)}
mode(true)
const revisions=[near.version,far.version]
for(const [key,file,w] of layers){
 const data=readFileSync(new URL('../src/tex/orbit/'+file,import.meta.url))
 if(file.endsWith('.png')){
  assert.equal(data.toString('ascii',1,4),'PNG')
  assert.deepEqual([data.readUInt32BE(16),data.readUInt32BE(20),data[24],data[25]],[w,w/2,8,0])
 }else{
  assert.equal(data.toString('ascii',8,12),'WEBP')
  const kind=data.toString('ascii',12,16)
  if(kind==='VP8X'){
   assert.deepEqual([data.readUIntLE(24,3)+1,data.readUIntLE(27,3)+1],[w,w/2])
  }else{
   assert.equal(kind,'VP8 ')
   assert.deepEqual([data.readUInt16LE(26)&16383,data.readUInt16LE(28)&16383],[w,w/2])
  }
 }
 const map=orbitUniforms[key].value
 assert.equal(near.uniforms[key].value,map)
 assert.ok(near.fragmentShader.includes(key))
 assert.ok(!initial[0].includes(key)&&!initial[1].includes(key))
 if(!['uLola','uLroc'].includes(key)){
  assert.equal(far.uniforms[key].value,map)
  assert.ok(far.fragmentShader.includes(key))
 }
 assert.equal(map.flipY,false)
 assert.equal(map.colorSpace,NoColorSpace)
 assert.equal(map.wrapS,RepeatWrapping)
 assert.equal(map.wrapT,ClampToEdgeWrapping)
}
mode(true)
assert.deepEqual([near.version,far.version],revisions)
mode(false)
assert.deepEqual([near.fragmentShader,far.fragmentShader],initial)
console.log('PASS cinematic Earth and Moon atlases, shared textures and preset restoration')
