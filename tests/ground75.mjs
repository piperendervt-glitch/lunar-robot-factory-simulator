import assert from 'node:assert/strict'
import {chipsOf,stoneCount,stoneMesh,stoneScale} from '../src/stones.mjs'
import {markLimit,soleHeight} from '../src/track-surface.mjs'

// The new real fragments bridge the upper end of the fine relief
// (20.5 mm) and the previous 30 mm population. Keep them local.
let chips=0,large=0
for(let i=0;i<65;i++)for(let j=0;j<65;j++)for(const s of chipsOf(i,j)){
 assert.ok(s.d>=.014&&s.d<=.03&&s.x>=i&&s.x<i+1&&s.y>=j&&s.y<j+1)
 chips++
 if(s.d>=.02)large++
}
assert.deepEqual(chipsOf(12,-44),chipsOf(12,-44))
assert.ok(Math.abs(chips/4225/(stoneCount(14)-stoneCount(30))-1)<.1)
assert.ok(Math.abs(large/chips-(stoneCount(20)-stoneCount(30))/(stoneCount(14)-stoneCount(30)))<.015)
assert.equal(stoneScale(1,.02,3),0)
assert.equal(stoneScale(1,.02,3,true),1)
assert.equal(stoneScale(7,.0299,3,true),0)
console.log('PASS 75 local 14–30 mm splinters and size distribution')

// 10 cm specimen, half buried, no lean. Check all 24 variants for
// finite normals, positive top winding, broad break and fewer faces
// as the projected diameter shrinks.
const specimen={x:0,y:0,z:0,d:.1,turn:0,long:1,flat:.8,sunk:.5,tone:.5,lean:0}
for(let shape=0;shape<24;shape++){
 let budget=72
 for(const near of [1,6,10,30]){
  const {position:p,normal:n}=stoneMesh([{...specimen,shape,near}])
  assert.ok(p.length%9===0&&p.length/9<=budget)
  budget=p.length/9
  let top=0
  for(let i=0;i<p.length;i+=3){
   assert.ok(Math.abs(Math.hypot(n[i],n[i+1],n[i+2])-1)<1e-5)
   assert.ok(Math.hypot(p[i],p[i+1])<.05001)
   if(i%9||Math.min(n[i+2],n[i+5],n[i+8])<.95)continue
   const area=.5*((p[i+3]-p[i])*(p[i+7]-p[i+1])-(p[i+6]-p[i])*(p[i+4]-p[i+1]))
   assert.ok(area>0)
   top+=area
  }
  assert.ok(top>.0009,'at least 9 cm² of upward fracture')
 }
}
console.log('PASS 75 planar upper fractures and distance budget')

// The bed and the local horizon move together on a slope. Vertices
// near the top rise on the uphill side and settle on the other side.
{
 const block={...specimen,shape:6,near:30}
 const level=stoneMesh([block],()=>0),hill=stoneMesh([block],(x,y)=>.09*x-.04*y)
 assert.equal(hill.position.length,level.position.length)
 for(let i=0;i<hill.position.length;i+=3){
  const x=hill.position[i],y=hill.position[i+1],z=hill.position[i+2]
  const bed=.09*x-.04*y
  assert.ok(Math.abs(z-level.position[i+2]-.72*bed)<1e-7)
  assert.ok(Math.abs(hill.bed[i+2]/32767-Math.max(0,z-bed))<1/32767+.000001)
 }
}
console.log('PASS 75 settled slab and height above sloping bed')

// The displaced lip varies from step to step. Check peak spacings
// using the actual 5 mm optical grid. The grooves are tested in tracks74.
const gaps=new Set()
for(let step=1;step<=20;step++){
 const rows=[]
 for(let i=-21;i<=21;i++){
  let peak=0
  for(let j=14;j<=22;j++){
   const h=soleHeight(i*.005,j*.005,step)
   assert.ok(Math.abs(h)<=markLimit)
   peak=Math.max(peak,h)
  }
  rows.push(peak)
 }
 let last
 for(let i=1;i<rows.length-1;i++){
  if(rows[i]<.0006||rows[i]<=Math.max(rows[i-1],rows[i+1]))continue
  if(last)gaps.add(i-last)
  last=i
 }
}
assert.ok(gaps.size>=8)
console.log('PASS 75 irregular shoulders on the signed boot-height grid')
