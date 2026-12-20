import assert from 'node:assert/strict'
import {ShaderLib,MeshStandardMaterial} from 'three'
import {pack,updateNormals,finishes} from '../src/assemblies.mjs'
import {hardwareFinish} from '../src/finish.mjs'
import {scuff,useFinish,settledDust,microMap} from '../src/microstructure.mjs'
import {withDetail,detailed,lathe,box} from '../src/mesh.mjs'
import {stereo} from '../src/mobility.mjs'
import {loadHeap} from '../src/hardware.mjs'

assert.throws(()=>withDetail(()=>withDetail(()=>{throw Error('scope')})),/scope/)
assert.equal(detailed,false)
for(const direction of [1,-1]){
 const g=withDetail(()=>pack(()=>lathe([[0,1],[1,1]],'c3c5c1',12,0,direction*2*Math.PI)))
 const {position:p,normal:n}=g.attributes
 for(let run=0;run<2;run++){
  for(let j=0;j<p.count;j++){
   assert.ok(Math.abs(n.getX(j)-p.getX(j))<1.e-6&&Math.abs(n.getY(j)-p.getY(j))<1.e-6)
   assert.ok(n.getZ(j)===0)
  }
  updateNormals(g)
 }
}
const optics=withDetail(()=>pack(()=>stereo(.264))).attributes
let front=-Infinity
for(let i=0;i<optics.position.count;i++){
 const p=optics.position
 front=Math.max(front,p.getX(i))
 if(optics.finish.getX(i)!==9)continue
 assert.ok(Math.hypot(p.getY(i)-.264,p.getZ(i)-1.125)<=.026001)
 assert.equal(optics.surf.getX(i),0)
}
assert.ok(Math.abs(front-.379)<1e-6)
const coupon=()=>Object.keys(finishes).forEach((hex,i)=>box(i,0,0,.5,.5,.5,hex))
const low=pack(coupon),g=withDetail(()=>pack(coupon))
assert.ok(g.userData.detailed&&!low.userData.detailed)
assert.equal(scuff({wear:1,used:0}),0)
assert.equal(scuff(undefined),0)
useFinish(low,.5,1)
assert.equal(low.attributes.finish.version,0)
const f=g.attributes.finish,ids=Array.from({length:f.count},(_,i)=>f.getX(i))
assert.deepEqual(new Set(ids),new Set(Object.values(finishes).map(x=>x[3])))
useFinish(g,.5,1)
useFinish(g,.5,1)
assert.equal(f.version,1)
settledDust(g,2)
assert.ok(g.attributes.dust.array.every(x=>x>0&&x<1))
for(let j=0;j<f.count;j++)assert.deepEqual([f.getX(j),f.getY(j),f.getZ(j)],[ids[j],128,255])
settledDust(g,0)
useFinish(g,0,0)
assert.ok(g.attributes.dust.array.every(x=>x===0))
for(let i=0;i<f.count;i++)assert.deepEqual([f.getX(i),f.getY(i),f.getZ(i)],[ids[i],0,0])

const fin=hardwareFinish(),panel=fin.panel(),stone=fin.stone(new MeshStandardMaterial())
// Input markers inserted by paintMaterial before finish compilation.
const compile=()=>({...ShaderLib.physical,uniforms:{},fragmentShader:'float photoMask=1.; diffuseColor.rgb=mix(basePaint.rgb,dust,coating);'+ShaderLib.physical.fragmentShader})
let prior,disposed=0
for(const q of [0,1,2,3,0,1]){
 fin.detail(q)
 const s=compile(),m=compile()
 fin.compile(s,0)
 stone.onBeforeCompile(m)
 const micro=s.uniforms.uMicro.value
 assert.equal(m.uniforms.uMicro.value,micro)
 assert.equal(micro?.image.width||0,[0,128,256,512][q])
 assert.equal(panel.clearcoat,Number(q>0))
 assert.equal(panel.iridescence,panel.clearcoat)
 assert.equal(s.fragmentShader.includes('texture(uMicro'),!!q)
 assert.equal(m.fragmentShader.includes('dFdx(relief)'),!!q)
 assert.equal(m.fragmentShader.includes('float seam=pow'),!!q)
 if(prior)assert.equal(disposed,1)
 if(micro){
  assert.ok(s.fragmentShader.includes('float photoMask=step(31.5,vFinish.x)*.76'))
  assert.ok(s.fragmentShader.includes('material.iridescenceThickness = 315.'))
  assert.ok(s.fragmentShader.includes('material.clearcoat = (1.-coating)'))
  disposed=0
  micro.addEventListener('dispose',()=>disposed++)
  if(q===1)assert.deepEqual(micro.image.data,microMap(128).image.data)
 }
 prior=micro
}

const heap=withDetail(()=>pack(loadHeap)),p=heap.attributes.position
assert.ok(p.count>pack(loadHeap).attributes.position.count)
const section=[[0,.268],[.076,.26],[.115,.218],[.159,.154],[.201,.068],[.216,0]]
const normals=new Map()
let zMin=Infinity,zMax=-Infinity
for(let j=0;j<p.count;j++){
 const z=p.getZ(j),r=Math.hypot(p.getX(j),p.getY(j))
 const key=[p.getX(j),p.getY(j),z].join(',')
 const n=heap.attributes.normal
 const normal=[n.getX(j),n.getY(j),n.getZ(j)]
 if(normals.has(key))assert.deepEqual(normal,normals.get(key))
 assert.ok(Math.abs(Math.hypot(...normal)-1)<1e-6)
 normals.set(key,normal)
 zMin=Math.min(z,zMin)
 zMax=Math.max(z,zMax)
 let k=1
 while(k<section.length-1&&section[k][0]<z)k++
 const [z0,r0]=section[k-1],[z1,r1]=section[k]
 assert.ok(r<=(r0+(r1-r0)*(z-z0)/(z1-z0))*Math.cos(Math.PI/18)+1.e-6)
}
assert.ok(zMin===0&&Math.abs(zMax-.216)<1.e-6)
console.log('PASS  Finish IDs, replacement and cleaning, texture lifetime, smooth bands and inscribed load')
