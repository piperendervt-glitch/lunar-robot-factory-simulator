import * as T from 'three'
import {plan} from '../src/future-plan.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {airlock} from '../src/future-airlock.mjs'
import {lunarSky} from '../src/future-sky.mjs'
const L=new T.Vector3().copy(lunarSky(plan.utc))
const kit={mesh:fn=>new T.Mesh(withDetail(()=>pack(fn)),new T.MeshStandardMaterial({side:T.DoubleSide}))}
const lock=airlock(plan.airlock,kit)
lock.open(1)
lock.root.updateMatrixWorld()

import assert from 'node:assert/strict'
import {lockPipes,axis} from '../src/future-airlock-spec.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {vesselSun} from '../src/future-vessel-sun.mjs'
const hull=lock.root.children[0]
function rayHits(p){
 const r=new T.Raycaster(p,L,.00025)
 return r.intersectObject(hull)[0]?.distance
}
const polygon=(r,sides,angle)=>{
 const d=Math.PI/sides
 return r*Math.cos(d)/Math.cos(angle-d*(2*Math.floor(angle/(2*d))+1))
}
const runs=lockPipes.slice(0,2).map(({angle:a,radius:r,distance:d})=>
 [a,r,96,d*Math.cos(a),axis+d*Math.sin(a),-1.44,-.8])
runs.push([0,.052,16,3.402,1.711,-1.44,-.8],[0,.034,10,2.14,1.093,4,4.46])
let clear=0,blocked=0
for(const [phase,r,n,y,z,start,end] of runs){
 for(const shift of [-.65,-.42,0,.42,.65]){
  const a=Math.PI+shift,u=polygon(r,n,a-phase)
  const at=x=>new T.Vector3(x,y+u*Math.cos(a),z+u*Math.sin(a))
  for(const d of [0,.25,.5,.75,1]){
   const p=at(start+d*(end-start))
   const distance=rayHits(p)
   assert.equal(distance,undefined,JSON.stringify({p,distance}))
   clear++
  }
  if(r===.127){
   const future=.167-.84
   assert.ok(rayHits(at(future-.005))<.006)
   blocked++
  }
 }
}
// The glancing ray through a lining panel hits the near-facing
// polygon of the steel pressure ring at X = -2.061 m.
let error=0
for(let j=0;j<12;j++){
 const h=.014+.097*j/11
 const a=.0024/3.881,b=(Math.PI/8-2*a)/6
 function point(x){
  const r=3.881+.002*(x+3.939)/1.878
  const y=(r*Math.cos(.5*b)-h*Math.sin(a+.5*b))/Math.cos(a+.5*b)
  return new T.Vector3(x,y,2.24-h)
 }
 let low=-3.05,high=-2.51
 for(let k=0;k<25;k++){
  const x=.5*(low+high),p=point(x).addScaledVector(L,(-2.061-x)/L.x)
  const radial=Math.hypot(p.y,p.z-axis)
  if(radial<polygon(3.764,64,Math.atan2(p.z-axis,p.y)))low=x
  else high=x
 }
 assert.equal(rayHits(point(low-.0001)),undefined)
 const distance=rayHits(point(high+.0001))
 assert.ok(distance>0&&distance<1.1)
 error=Math.max(error,Math.abs(high+.0001+distance*L.x+2.061))
}
assert.ok(error<1e-5)
// At frame 345 the three diagonal shadows on the lining belong to
// different cabinet leads. Both exposed flanks miss all three.
function wallAt(z){
 const x=-1.243,h=2.24-z,a=.0024/3.881,b=(Math.PI/8-2*a)/6
 const r=3.881+.002*(x+1.939)/1.878
 const theta=a+(Math.floor((Math.asin(h/r)-a)/b)+.5)*b
 return new T.Vector3(x,(r*Math.cos(.5*b)-h*Math.sin(theta))/Math.cos(theta),z)
}
for(const [z,index] of [[1.8842,1],[1.9464,0],[2.0085,-1]]){
 const p=wallAt(z),distance=rayHits(p)
 assert.ok(distance>4.9&&distance<5.5)
 assert.ok(Math.abs(p.x+L.x*distance-(3.90+.219*index))<.0261)
}
for(const z of [1.79,2.0847])assert.equal(rayHits(wallAt(z)),undefined)
assert.ok(vesselSun.includes('loomSun(p,sun,N,receiver)'))
// Preserve the real shadow cast on the rear rail by the occupied
// cab. It clears the rail a few centimetres further forward.
const parked=car(carSpec,kit,true,true,false)
parked.root.updateMatrixWorld()
const railRay=x=>new T.Raycaster(new T.Vector3(x,2.106,1.093),L,.0001)
 .intersectObject(parked.root)[0]?.distance
assert.ok(Math.abs(railRay(-7.35)-7.4343)<.001)
assert.equal(railRay(-7),undefined)
assert.ok(vesselSun.includes('3.764,0.,64.')&&vesselSun.includes('run.z+.004,phase,100.'))
console.log('PASS chamber solar clearance, ties and actual stiffener silhouette', {clear,blocked,error})

import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
const encoded=readFileSync(new URL('../src/tex/lock-escape.bin',import.meta.url))
const codes=inflateSync(encoded)
const oldValue=globalThis.__LOCK_ESCAPE__
let before,after
function buildBank(fine){
 const maker={mesh(fn){
  const g=fine?withDetail(()=>pack(fn)):pack(fn)
  const open=new T.BufferAttribute(new Uint8Array(g.attributes.position.count*2).fill(255),2,true)
  g.setAttribute('visibility',open);g.setAttribute('stowed',open)
  return new T.Mesh(g)
 }}
 return airlock(plan.airlock,maker).root.children[0].geometry
}
try{
 globalThis.__LOCK_ESCAPE__=encoded.toString('base64')
 before=buildBank(false)
 after=buildBank(true)
}finally{
 if(oldValue===undefined)delete globalThis.__LOCK_ESCAPE__
 else globalThis.__LOCK_ESCAPE__=oldValue
}
const turns=after.userData.turns.filter(q=>q.caps&&q.n>=96)
const A=before.attributes.position,B=after.attributes.position,mask=after.attributes.visibility
let src=0,dst=0,matched=0
function compare(i,j){
 assert.equal(A.getX(i),B.getX(j))
 assert.equal(A.getY(i),B.getY(j))
 assert.equal(A.getZ(i),B.getZ(j))
 assert.equal(mask.array[j*2],codes[i])
 matched++
}
for(const {start,n,profile} of turns){
 while(dst<start)compare(src++,dst++)
 const length=Math.abs(profile[1][0]-profile[0][0])
 const m=n===100?(Math.abs(profile[0][1]-.131)<1e-7?20:10):
    Math.abs(length-18.72)<1e-6?24:Math.abs(length-.041)<1e-6?12:16
 const ratio=n/m
 for(let side=0;side<2;side++){
  const at=k=>k===0?0:k===1?1+side:3*(k-2)+2-side
  for(let j=0;j<m;j++)compare(src+at(j),dst+at(j*ratio))
  src+=3*(m-2);dst+=3*(n-2)
 }
 for(let j=0;j<m;j++){
  const a=src+j*6,b=dst+j*ratio*6
  compare(a,b);compare(a+5,b+5)
  for(let f=1;f<ratio;f++){
   const diff=mask.array[2*(b+6*f)]-codes[a]-(codes[a+1]-codes[a])*f/ratio
   assert.ok(Math.abs(diff)<=.501)
  }
 }
 src+=6*m;dst+=6*n
}
while(src<A.count)compare(src++,dst++)
assert.equal(dst,B.count)
assert.equal(turns.length,149)
console.log('PASS pressure vessel bake and projected angular samples',matched,A.count,B.count)

