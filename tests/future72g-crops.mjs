import assert from 'node:assert/strict'
import {geometry} from '../src/mesh.mjs'
import {crops,shapeLeaves,lampLines} from '../src/future-crops.mjs'
import {pack} from '../src/assemblies.mjs'
import {domeSpec as d} from '../src/future-dome-spec.mjs'
import {glazing} from '../src/future-glazing.mjs'
import {growingHouses} from '../src/future-dome.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {Mesh,MeshStandardMaterial,FrontSide,BackSide,ShaderLib} from 'three'

{
 const {points,faces,edges}=glazing()
 const use=new Map(),lengths=[]
 const key=(a,b)=>Math.min(a,b)*points.length+Math.max(a,b)
 for(const [x,y,z] of points)assert.ok(Math.abs(Math.hypot(x,y,z+d.radius-d.height)-d.radius)<1e-9)
 for(const [a,b,c] of faces){
  const [p,q,r]=[points[a],points[b],points[c]]
  assert.ok((q[0]-p[0])*(r[1]-p[1])-(r[0]-p[0])*(q[1]-p[1])>0)
  for(const [i,j] of [[a,b],[b,c],[c,a]])use.set(key(i,j),(use.get(key(i,j))||0)+1)
 }
 for(const [a,b] of edges){
  const p=points[a],q=points[b]
  assert.equal(use.get(key(a,b)),p[2]===0&&q[2]===0?1:2)
  use.delete(key(a,b))
  lengths.push(Math.hypot(...p.map((x,k)=>x-q[k])))
 }
 assert.equal(use.size,0)
 assert.equal(points.length-edges.length+faces.length,1)
 const shortest=Math.min(...lengths),longest=Math.max(...lengths)
 assert.ok(shortest>=2&&longest<=2.6)
 console.log('PASS cap struts', {count:edges.length,shortest,longest,total:lengths.reduce((a,b)=>a+b)})
}

// Integrate the actual upward tray floors and downward diffuser faces.
// Check the full profile so no pole, lamp housing or branch pierces glass.
let plants=0
for(const index of [0,1]){
 let beds=0,lamps=0,outer=0,leaves=0
 for(const lit of [false,true]){
  const mesh=geometry(()=>crops(index,lit))
  for(let p=0;p<mesh.length;p+=18){
   const x=mesh[p],y=mesh[p+1]
   const area=.5*((mesh[p+6]-x)*(mesh[p+13]-y)-(mesh[p+7]-y)*(mesh[p+12]-x))
   for(let i=p;i<p+18;i+=6){
    assert.ok(mesh[i+2]>=-1e-6)
    outer=Math.max(outer,Math.hypot(mesh[i],mesh[i+1],mesh[i+2]+d.radius-d.height))
   }
   if(lit){
    assert.ok(area<0)
    lamps-=area/Math.cos(Math.PI/6)
    continue
   }
   const rgb=[mesh[p+3],mesh[p+4],mesh[p+5]]
   const pigment=rgb.reduce((sum,v)=>256*sum+Math.round(v*255),0)
   if(pigment===0x494642&&area>0)beds+=area
   const [r,g,b]=rgb.map(v=>v**2.17)
   if(g>r*1.5&&g>b*1.5&&r<.06){
    assert.ok(r>=.04&&b>=.04&&b<=.06&&g>=.1&&g<=.15)
    leaves++
    plants++
   }else if([0x496039,0x544233,0x645337,0x624d38,0x97602d,0x56633c,0x786d41,0x977d53,0x787443,0x76683d].includes(pigment))plants++
  }
 }
 assert.ok(outer<d.radius-.25)
 assert.ok(Math.abs(beds-d.bedArea)<.001)
 assert.ok(Math.abs(lamps-d.lampArea)<.001)
 assert.ok(leaves>10000)
 const bedsMesh=pack(()=>crops(index,false))
 shapeLeaves(bedsMesh)
 const {position,bladeST,canopy,normal}=bedsMesh.attributes
 let upper=0,lower=0,shoots=0,blades=0
 for(let i=0;i<position.count;i++){
  const type=bladeST.getZ(i)
  if(!type)continue
  assert.ok(Math.abs(Math.hypot(normal.getX(i),normal.getY(i),normal.getZ(i))-1)<1e-5)
  const fraction=.5*(canopy.getX(i)+canopy.getY(i))
  if(fraction>.95)upper++
  if(fraction<.3)lower++
  if(i>0&&i%3)continue
  const s=bladeST.getX(i+1),t=bladeST.getY(i+1)
  assert.equal(bladeST.getZ(i+2),type)
  assert.equal(s,1)
  assert.equal(bladeST.getX(i+2),1-t)
  if(!t){
   shoots++
   blades+=type>.75?3:5
  }
 }
 assert.ok(upper>100&&lower>100&&2*shoots>=leaves&&blades>40000)
 console.log('PASS foliage and crop shadows',{shoots,blades,upper,lower})
 console.log('PASS terraced crops', {index,beds,lamps,outer,leaves})
}
assert.ok(plants<60000)
console.log('PASS crop triangle budget', {plants})

// Sum the incoherent reflections one interface at a time. Compare
// the recursion with the closed form used on both sides of the glass.
for(let i=0;i<=90;i++){
 const c=Math.cos(i*Math.PI/180),t=Math.sqrt(1-(1-c*c)/2.25)
 const rs=((c-1.5*t)/(c+1.5*t))**2,rp=((1.5*c-t)/(1.5*c+t))**2
 const r=(rs+rp)/2,R=6*r/(1+5*r),T=(1-R)*.95**(1/t)
 let reflected=r
 if(i<90){
  for(let k=1;k<6;k++)reflected+=r*(1-reflected)**2/(1-r*reflected)
  assert.ok(Math.abs(reflected-R)<1e-12)
 }
 if(!i)assert.ok(Math.abs(T-d.glassTransmission)<1e-12)
 assert.ok(R>=.2-1e-12&&T>=0&&T+R<=1+1e-12)
}
{
 const material=new MeshStandardMaterial()
 const root=growingHouses(plan,{ground:futureGround,mesh(fn){
  const mesh=new Mesh(pack(fn),material)
  mesh.castShadow=true
  return mesh
 }})
 let draws=0,casts=0
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  draws++
  if(o.castShadow)casts++
 })
 assert.ok(draws+2*casts<=10)
 const front=root.getObjectByName('laminated-glazing'),back=root.getObjectByName('inner-glazing')
 assert.equal(front.geometry,back.geometry)
 assert.equal(front.material.side,FrontSide)
 assert.equal(back.material.side,BackSide)
 assert.equal(front.geometry.attributes.position.count,2*360*3)
 const sh={...ShaderLib.standard,uniforms:{}}
 front.material.onBeforeCompile(sh)
 assert.ok(sh.uniforms.poles.value.length>0)
 assert.equal(sh.uniforms.rimHeight.value.length,64)
 const lights=back.material.uniforms.lines.value
 assert.deepEqual(lights.map(v=>v.toArray()),lampLines())
 assert.ok(Math.abs(4*lights.reduce((sum,v)=>sum+v.y-v.x,0)*d.lampWidth-d.lampArea)<1e-9)
 console.log('PASS greenhouse glass and two shadow maps',{draws,casts})
 const bed=root.getObjectByName('cultivation'),near=bed.geometry
 const step=(q,range)=>{
  root.userData.update({x:q.x,y:q.y-d.span-range,z:q.z})
  return bed.geometry
 }
 const [a,b]=plan.domes
 assert.equal(step(a,41),near)
 const far=step(a,43)
 assert.notEqual(far,near)
 assert.equal(step(a,41),far)
 assert.equal(step(b,40),near)
 assert.equal(step(b,44),far)
 assert.equal(step(a,12),near)
 const triangles=g=>g.attributes.position.count/3
 assert.ok(triangles(far)<.4*triangles(near))
 assert.ok(far.attributes.normal.array.every(Number.isFinite))
 assert.ok(far.attributes.canopy.array.some(k=>k<128))
 assert.ok(far.attributes.bladeST.array.some(k=>k>0))
 assert.equal(bed.castShadow,false)
 console.log('PASS two-level crops',{near:triangles(near),far:triangles(far)})
}
