// Regression checks for the fitted outer cover, stance and approved domes.
import assert from 'node:assert/strict'
import {statSync} from 'node:fs'
import {Vector3,Box3} from 'three'
import {charts,height,relief} from '../src/suit-folds.mjs'
import {suitModel} from '../src/suit-model.mjs'
import {helmetParts} from '../src/suit-helmet.mjs'
import {forearmParts,gloveParts} from '../src/suit-glove.mjs'
import {suitMeshes,tapes} from '../src/suit-material.mjs'

const files=['suit-cloth-data.mjs','suit-folds.mjs']
const bytes=files.reduce((n,file)=>n+statSync(new URL('../src/'+file,import.meta.url)).size,0)
assert.ok(bytes<=4_000_000,'combined embedded data '+bytes)
const size=2048
function jpeg(encoded,channels){
 const b=Buffer.from(encoded,'base64')
 assert.ok(b.toString('base64')===encoded,'invalid base64')
 assert.equal(b.readUInt16BE(0),0xffd8)
 assert.equal(b.readUInt16BE(b.length-2),0xffd9)
 // Skip tables and application markers by their lengths, stopping at
 // the frame header, before entropy-coded scan data.
 for(let i=2;i+10<b.length;i+=2+b.readUInt16BE(i+2)){
  assert.equal(b[i],255)
  if([0xc0,0xc1,0xc2].includes(b[i+1])){
   assert.equal(b[i+4],8)
   assert.equal(b.readUInt16BE(i+5),size)
   assert.equal(b.readUInt16BE(i+7),size)
   assert.equal(b[i+9],channels)
   return b.length
  }
  if(b[i+1]===0xda)break
 }
 assert.fail('missing JPEG frame')
}
console.log({bytes,relief:jpeg(relief,3),height:jpeg(height,1)})

const mapping={pelvis:'hips0',hut:'hut0'}
for(const s of [-1,1])for(const k of ['arm','forearm','elbow','thigh','knee','shin','boot']){
 mapping[k+s]=(k==='arm'?'upper':k==='forearm'?'fore':k)+s
}
assert.deepEqual(Object.keys(charts).sort(),Object.values(mapping).sort())
for(const [name,chart] of Object.entries(charts)){
 const [x,y,w,h,turn]=chart
 assert.ok(chart.every(Number.isInteger)&&[0,1].includes(turn))
 assert.ok(x>0&&y>0&&w>1&&h>1&&x+w<size&&y+h<size,name)
 for(const [other,[a,b,c,d]] of Object.entries(charts))if(other!==name)
  assert.ok(x+w<a||y+h<b||a+c<x||b+d<y,name+' overlaps '+other)
}

// Check the final packed GPU attributes. A zero UV marks untextured
// hardware and trim. A mapped triangle must stay in its own chart,
// including the bay immediately before the cut wraps around.
function checkChart(uv,first,end,name,minimum=.995){
 const [x,y,w,h]=charts[name]
 let area=0,count=0
 const u=[],v=[]
 for(let i=first;i<end;i+=3){
  if(!uv.getX(i)&&!uv.getY(i)){
   assert.ok(!uv.getX(i+1)&&!uv.getY(i+1)&&!uv.getX(i+2)&&!uv.getY(i+2),name)
   continue
  }
  for(let j=0;j<3;j++){
   u[j]=(uv.getX(i+j)*size-x-.5)/(w-1)
   v[j]=(uv.getY(i+j)*size-y-.5)/(h-1)
   assert.ok(u[j]>=-.0001&&u[j]<=1.0001&&v[j]>=-.0001&&v[j]<=1.0001,name)
   if(j)assert.ok(Math.abs(u[j]-u[0])<.1&&Math.abs(v[j]-v[0])<.1,name+' crosses UV cut')
  }
  area+=Math.abs((u[1]-u[0])*(v[2]-v[0])-(v[1]-v[0])*(u[2]-u[0]))/2
  count++
 }
 // The facing on an elbow or knee shares part of the underlying chart.
 assert.ok(area>minimum&&area<1.3&&count>500,name+' mapped area '+area)
 return count
}

let ratio=1
function checkHand(color,first,end){
 assert.ok(end>first)
 for(let i=first;i<end;i++){
  const r=color.getX(i),g=color.getY(i),b=color.getZ(i)
  ratio=Math.max(ratio,Math.max(r,g,b)/Math.min(r,g,b))
 }
 assert.ok(ratio<=1.10,'linear glove RGB ratio '+ratio)
}
for(const s of [-1,1]){
 const hand=suitMeshes(gloveParts(false,s,s===1)).children[0].geometry.attributes.color
 checkHand(hand,0,hand.count)
 const parts=forearmParts(false,s,tapes[0],true)
 const [fore,upper,cuff]=parts.map(([,g])=>g.attributes.clothUV).filter(Boolean)
 checkChart(fore,0,fore.count,'fore'+s)
 checkChart(upper,0,upper.count,'upper'+s)
 // The gathered facing covers a fraction of the forearm's chart.
 checkChart(cuff,0,cuff.count,'fore'+s,.15)
}

for(const far of [false,true])for(const fallen of [false,true]){
 const model=suitModel({far,fallen})
 const links=Object.fromEntries(model.userData.links.map(l=>[l.name,l]))
 const {position:p,clothUV:uv,color}=model.children[0].geometry.attributes
 const origin=name=>new Vector3().setFromMatrixPosition(links[name].matrix)
 const axis=name=>new Vector3(0,1,0).transformDirection(links[name].matrix)
 assert.equal(uv.count,p.count)
 let mapped=0
 if(far)assert.ok(uv.array.every(v=>v===0))
 else for(const [link,name] of Object.entries(mapping)){
  // A compressed knee has its own bearing surface where it touches down.
  if(fallen&&link.startsWith('knee'))continue
  const {first,end}=links[link]
  mapped+=checkChart(uv,first,end,name)
 }
 for(const s of [-1,1]){
  const {first,end}=links['boot'+s],hand=links['hand'+s]
  let floor=Infinity
  for(let i=first;i<end;i++)floor=Math.min(floor,p.getZ(i))
  assert.ok(Math.abs(floor)<1e-6,'sole '+s)
  checkHand(color,hand.first,hand.end)
 }
 if(!fallen){
  assert.ok(Math.abs(origin('knee1').y-origin('knee-1').y)>.04,'bent knee')
  assert.ok(Math.abs(origin('thigh1').z-origin('thigh-1').z)>.005,'pelvic tilt')
  assert.ok(Math.abs(origin('boot1').x+origin('boot-1').x)>.03,'weight shift')
  assert.ok(Math.abs(axis('boot1').x+axis('boot-1').x)>.08,'toe angles')
  assert.ok(Math.abs(axis('arm1').z-axis('arm-1').z)>.04,'arm swing')
 }
 console.log({far,fallen,mapped})
}

// 84 cuts the outer cover away at the pivots and stops it above the
// bearing. Test every vertex on BOTH ellipsoids before their rolled
// edges. The aperture now extends to the axis instead of stopping short.
for(const far of [false,true])for(const visor of [true,false]){
 const parts=Object.fromEntries(helmetParts(far,visor))
 const wall=parts.shell.attributes.position,v=new Vector3()
 const m=far?16:48,inside=3*(2*m-2)*(far?7:13)
 const start=inside+3*4*m*(far?3:7)
 for(const [i0,count,r] of [[0,inside,.007],[start,6*m*(far?8:27),0]]){
  const box=new Box3()
  for(let i=i0;i<i0+count;i++){
   box.expandByPoint(v.fromBufferAttribute(wall,i))
   const radius=Math.hypot(v.x/(.181-r),(v.y+.094)/(.206-r),(v.z-.007)/(.201-r))
   assert.ok(Math.abs(radius-1)<1e-6,'shell ellipsoid '+r)
  }
  if(r)assert.ok(Math.abs(box.max.x-box.min.x-.348)<.0003)
  else{
   assert.ok(box.max.x>.175&&box.min.x<-.175)
   const b=visor?.706:1.020
   const steps=far?8:27
   const pitch=(Math.PI-.155-b)/steps
   const high=b+pitch*Math.round((Math.PI/2-b)/pitch)
   assert.ok(Math.abs(box.max.z-(.007+.201*Math.sin(high)))<.0004)
  }
 }
 const filter=visor?parts.gold:parts.glass
 filter.computeBoundingBox()
 const d=filter.boundingBox.getSize(v)
 assert.ok(Math.abs(d.x-(visor?.346:.254))<.00001)
 assert.ok(Math.abs(d.z-(visor?.193*(Math.sin(.703)+Math.sin(.667)):.330))<.00001)
}
console.log('PASS suit82b',Object.keys(charts).length,'charts, max linear glove ratio',ratio)
