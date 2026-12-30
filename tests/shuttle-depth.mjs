// WebGLProgram expands #include only at the beginning of a line. The
// depth shader begins directly with #include, unlike the colour pass.
import assert from 'node:assert/strict'
import {ShaderLib,TextureLoader,Texture,Scene,Group,Mesh,BoxGeometry} from 'three'
import {touchdownDust} from '../src/arrival-site.mjs'
import {crewFinish,settleLegs,registerCrew} from '../src/shuttle-finish.mjs'

const prev=globalThis.document,load=TextureLoader.prototype.load
const noop=()=>{}
const ctx=new Proxy({measureText:()=>({width:14}),createLinearGradient:()=>({addColorStop:noop})},
 {get:(o,k)=>o[k]??noop})
try{
 globalThis.document={createElement:()=>({getContext:()=>ctx})}
 TextureLoader.prototype.load=()=>new Texture()
 const lower={material:crewFinish({})}
 settleLegs(lower,.12)
 const depth={...ShaderLib.depth,uniforms:{}},colour={...ShaderLib.standard,uniforms:{}}
 lower.customDepthMaterial.onBeforeCompile(depth)
 lower.material.onBeforeCompile(colour)
 for(const sh of [depth,colour]){
  assert.match(sh.vertexShader,/^uniform float extensionS;\n/m)
  assert.doesNotMatch(sh.vertexShader,/[^\s][ \t]*#include/)
  assert.match(sh.vertexShader,/float travel=extensionS/)
 }
 assert.equal(depth.uniforms.extensionS,colour.uniforms.extensionS)
 settleLegs(lower,.0225)
 assert.equal(depth.uniforms.extensionS.value,.0225)
 settleLegs(lower,-.03)
 assert.ok(lower.customDepthMaterial)
 assert.equal(depth.uniforms.extensionS.value,-.03)
 settleLegs(lower,0)
 assert.equal(lower.customDepthMaterial,undefined)
 // The one-pixel setup must not reflect uniforms on the same turn as
 // the outdoor links. Flush it exactly once, restoring the real target.
 for(const mode of ['xr','discard','monitor']){
  const m=crewFinish({}),scene=new Scene(),craft=new Group(),hull=new Group()
  scene.userData.staggerSun=true
  craft.name='craft';scene.add(craft);craft.add(hull)
  for(let i=0;i<3;i++)hull.add(new Mesh(new BoxGeometry(),m))
  registerCrew(hull,true)
  const calls=[],target={},xr={isPresenting:mode!=='monitor',enabled:true}
  const shadowMap={autoUpdate:true,needsUpdate:true}
  let bound=target
  const renderer={
   xr,shadowMap,getRenderTarget:()=>bound,getActiveCubeFace:()=>0,getActiveMipmapLevel:()=>0,
   setRenderTarget:t=>{bound=t},initTexture:noop,
   compile:s=>calls.push(['link',s.children.length]),
   render:s=>calls.push(['draw',s.children.length,bound.width,bound.height])
  }
  m.onBeforeCompile({...ShaderLib.standard,uniforms:{}},renderer)
  await Promise.resolve()
  const jobs=scene.userData.crewDepthJobs
  if(mode==='monitor')assert.equal(jobs,undefined)
  else{
   assert.deepEqual(calls,[['link',3]])
   if(mode==='discard')m.dispose()
   for(const draw of jobs)draw()
   assert.equal(jobs.size,0)
  }
  if(mode!=='discard'){
   assert.deepEqual(calls.at(-1),['draw',3,1,1])
   m.dispose()
  }
  assert.equal(bound,target)
  assert.ok(xr.enabled&&shadowMap.autoUpdate&&shadowMap.needsUpdate)
 }
}finally{
 TextureLoader.prototype.load=load
 if(prev===undefined)delete globalThis.document
 else globalThis.document=prev
}
console.log('PASS S04 colour and depth shader directives and shared stroke')

// A corner may already be below grade while the opposite one is above it.
// All four vertices must make their decision using only instance data.
const {o}=touchdownDust()
const shader=o.material.vertexShader
const reject=shader.slice(shader.indexOf('void main(){'),shader.indexOf('return;}')+8)
assert.doesNotMatch(reject,/\bposition\b/)
assert.match(reject,/if\(age<coast\|\|centreZ<=0\.\).*q=vec2\(0\.\);seen=vec2\(0\.\);gl_Position=/)
const halfG=Number(shader.match(/centreZ=\.05\+age\*\(ray\.z\*sin\(ray\.w\)-([\d.]+)\*age\)/)[1])
const {position,ray}=o.geometry.attributes
assert.equal(position.count,4)
const speed=ray.getZ(0),up=speed*Math.sin(ray.getW(0))
const impact=(up+Math.sqrt(up*up+.2*halfG))/(2*halfG)
for(const dt of [-.001,0,.001]){
 const age=impact+dt,r=3+age*speed*.55
 const centreZ=dt===0?0:.05+age*(up-halfG*age)
 const corners=Array.from({length:4},(_,i)=>centreZ+position.getY(i)*.009*r)
 assert.ok(Math.min(...corners)<0&&Math.max(...corners)>0)
 assert.equal(centreZ<=0,dt>=0)
}
o.geometry.dispose();o.material.dispose()
console.log('PASS dust quad rejects all corners together at ground contact')
