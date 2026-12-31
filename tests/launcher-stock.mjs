import assert from 'node:assert/strict'
import {launcher,shellRadius} from '../src/launcher.mjs'

const saved=new Map(['document','Path2D'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]))
try{
 globalThis.document={createElement:()=>({getContext:()=>new Proxy({},{get:()=>()=>{}})})}
 globalThis.Path2D=class {}
 const v=launcher(),parts=[v.first,v.upper.children[0],...v.halves,v.pad]
 const stock=parts.map(o=>o.geometry)
 const finishSize=()=>{
  const sh={uniforms:{},vertexShader:'',fragmentShader:''}
  v.first.material.onBeforeCompile(sh)
  return sh.uniforms.uFinish.value.image.width
 }
 assert.equal(finishSize(),128)
 v.finish(true)
 const film=parts.map(o=>o.geometry)
 for(const [i,o] of parts.entries()){
  assert.equal(o.material,v.first.material)
  assert.ok(film[i].attributes.position.count>stock[i].attributes.position.count)
  const p=film[i].attributes.position
  const ref=stock[i].attributes.position
  let rMax=0,zTop=-Infinity,zBottom=Infinity
  for(let j=0;j<ref.count;j++){
   rMax=Math.max(rMax,Math.hypot(ref.getX(j),ref.getY(j)))
   zTop=Math.max(zTop,ref.getZ(j))
   zBottom=Math.min(zBottom,ref.getZ(j))
  }
  let lining=0
  for(let j=0;j<p.count;j++){
   const x=p.getX(j),y=p.getY(j),z=p.getZ(j),r=Math.hypot(x,y)
   assert.ok(r<=rMax+.00001&&z>=zBottom&&z<=zTop)
   if(i===2||i===3){
    // Each half can separate independently. This is the same radial
    // allowance used by the payload clearance check in run.mjs.
    assert.ok((i===2?-x:x)>-.00001)
    assert.ok(r>=shellRadius(z)-.22)
    if(z>54.4&&z<62.8&&Math.abs(shellRadius(z)-r-.132)<.00001)lining++
   }
  }
  if(i===2||i===3)assert.ok(lining>0)
 }
 v.resize(.77,false)
 for(const active of [false,true,false]){
  v.finish(active)
  assert.equal(finishSize(),active?512:128)
  for(const [i,o] of parts.entries())assert.equal(o.geometry,(active?film:stock)[i])
  assert.equal(v.first.scale.x,.77)
  assert.equal(v.upper.children[0].scale.z,.77)
 }
}finally{
 for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d)
 else delete globalThis[k]
}
console.log('PASS launcher detail, split clearances, stock envelopes, shared paint and geometry restoration')
