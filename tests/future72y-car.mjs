import assert from 'node:assert/strict'
import {DoubleSide,Mesh,MeshBasicMaterial,Raycaster,ShaderLib,Vector3} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {surfaces} from '../src/surface.mjs'
import {preset} from '../src/graphics.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {skipInk,polishedEdges,slopeDensity} from '../src/future-polish.mjs'

// Use the tour's normal stock bank for the unmarked vehicle. Turning on
// the close finish must leave all positions, pigments and wear intact.
const kit={mesh(fn,fine){
 const g=fine?withDetail(()=>pack(fn)):pack(fn)
 const f=g.attributes.finish
 for(let i=0;i<f.count;i++)f.setX(i,64|(f.getX(i)&31))
 return new Mesh(g,new MeshBasicMaterial({side:DoubleSide}))
}}
const frame=lead=>car(carSpec,kit,true,true,false,lead).root.children.find(o=>o.isMesh)
const cabin=frame(false),own=cabin.geometry.attributes,lead=frame(true).geometry.attributes
for(const field of ['position','normal','color','surf','dust','weather'])
 assert.deepEqual(own[field].array,lead[field].array,field)
assert.ok(lead.finish.array.every((x,i)=>i%3!==0||(x&224)===64))
assert.ok(own.finish.array.every((x,i)=>lead.finish.array[i]===x-(i%3===0?160:0)))
// Verify the contact masks against the lid, rib and all 24 fasteners.
const top=(x,y)=>{
 const ray=new Raycaster(new Vector3(x,y,1.28),new Vector3(0,0,-1),0,.07)
 const hit=ray.intersectObject(cabin,false)[0]
 assert.ok(hit)
 return [own.finish.getX(hit.face.a)&31,Math.round(hit.point.z*1000)]
}
for(const bay of [-1,0,1])for(const side of [-1,1]){
 const x=1.656+.242*bay
 assert.deepEqual(top(x,.374*side),[6,1253])
 for(const t of [-1,1]){
  assert.deepEqual(top(x+.091*t,.375*side),[3,1262])
  for(const j of [-1,1])assert.deepEqual(top(x+.09*t,.372*side+.313*j),[2,1268])
 }
}

// A solid transfer tests the physical loss independently of the installed
// fonts. Preserve clear gutters and every channel of the shared panel mask.
const ink=Uint8Array.from({length:4*512*384},(_,i)=>i%4===3?255:i%251)
const again=ink.slice()
skipInk(ink)
skipInk(again)
assert.deepEqual(ink,again)
assert.ok(ink.every((x,i)=>i%4===3||x===i%251))
const loss=[0,0,0]
for(let j=0;j<384;j++)for(let i=0;i<512;i++){
 const delta=255-ink[(512*j+i)*4+3]
 if(j%128<16||j%128>=112)assert.equal(delta,0)
 loss[j>>7]+=delta/(512*96*255)
}
assert.ok(loss.every(x=>x>.01&&x<.03))
// The filtered lobe must keep the same integral on the broadest and
// narrowest allowed returns. Roughness controls the peak, not its area.
for(const a of [.052,.125,.38]){
 let area=0
 for(let j=-10000;j<10000;j++)area+=slopeDensity((j+.5)*.001,a)*.001
 assert.ok(Math.abs(area-10/Math.hypot(10,a))<1e-8)
}

// Compose the actual surface + scan + cabin shaders. The two endpoints
// of vFinish must agree, including when the headset skips the scans.
const globals={__QA__:false,__TEXTURES__:{}}
const restore=Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
try{
 Object.assign(globalThis,globals)
 const rig=surfaces({value:0},null),metal=rig.tourMetal(shader=>polishedEdges(shader,null))
 for(const level of ['high','photoreal','vr']){
  const g=preset(level)
  rig.detail(1,g.texture,g)
  const sh={...ShaderLib.physical,uniforms:{}}
  metal.onBeforeCompile(sh)
  for(const src of [sh.vertexShader,sh.fragmentShader])assert.match(src,/varying vec4 vFinish;/)
  assert.ok(sh.vertexShader.includes('vFinish.x-=160.*vFinish.w;'))
  assert.equal(sh.fragmentShader.includes('bool lidC='),level!=='vr')
  if(level!=='vr')assert.ok(sh.fragmentShader.includes('a=clamp(material.roughness*material.roughness'))
 }
}finally{
 for(const [name,value] of restore)if(value)Object.defineProperty(globalThis,name,value)
 else delete globalThis[name]
}
console.log('PASS 72y cab materials, lid locations and ink loss',loss)
