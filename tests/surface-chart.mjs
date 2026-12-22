import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {pack} from '../src/assemblies.mjs'
import {box,cyl,rod,group,lathe,sheet,geometry,withDetail} from '../src/mesh.mjs'
import {attachCharts,retainPose} from '../src/surface-chart.mjs'

const dark='242d38'
const make=fn=>attachCharts(withDetail(()=>pack(fn)))
const near=(actual,value,tolerance=1e-6)=>assert.ok(Math.abs(actual-value)<=tolerance,actual+' != '+value)
const block=()=>box(0,0,0,.4,.2,.1,dark)
const g=make(block),{chart,chartInfo,edgeDist}=g.attributes
const seeds=new Set(),dimensions=[]
for(let j=0;j<chart.count;j+=6){
 const seed=chartInfo.getX(j),w=chart.getZ(j),h=chart.getW(j)
 assert.ok(seed>=0&&seed<=1)
 seeds.add(seed)
 dimensions.push([w,h])
 for(let k=j;k<j+6;k++){
  assert.equal(chartInfo.getY(k),1)
  assert.equal(chartInfo.getX(k),seed)
  near(chart.getZ(k),w)
  near(chart.getW(k),h)
 }
}
assert.equal(seeds.size,6)
dimensions.sort(([a,b],[c,d])=>a-c||b-d)
for(const [j,[w,h]] of dimensions.entries()){
 near(w,j<2?.2:.4,.002)
 near(h,j<4?.1:.2,.001)
}
assert.equal(g.userData.recess.length,0)
assert.equal(attachCharts(pack(block)).attributes.chart,undefined)
const duplicate=make(block)
// A link may already have moved before the first quality switch. Preserve
// the unposed chart even when multiple updates preceded its first use.
const moved=withDetail(()=>pack(block))
retainPose(moved)
moved.scale(.6,1,1)
retainPose(moved)
attachCharts(moved)
for(const key of ['chart','chartInfo','edgeDist']){
 assert.deepEqual(duplicate.attributes[key].array,g.attributes[key].array)
 assert.equal(duplicate.attributes[key].array,g.attributes[key].array)
 assert.deepEqual(moved.attributes[key].array,g.attributes[key].array)
}
console.log('PASS 51  Six deterministic metric charts per box, cached only on detailed geometry')

// Interpolate the three true edge distances exactly as in the fragment
// stage, then complete the two missing boundaries of a rectangular face.
function distance(x,y){
 const u=x/.4,v=y/.2,first=u>=v
 const weights=first?[1-u,u-v,v]:[1-v,u,v-u],j=first?0:3
 const sample=(attr,c)=>weights.reduce((sum,b,i)=>sum+b*attr.getComponent(j+i,c),0)
 const a=sample(chart,0),b=sample(chart,1)
 near(a,x);near(b,y)
 return Math.min(a,b,sample(chart,2)-a,sample(chart,3)-b,...[0,1,2].map(k=>sample(edgeDist,k)))
}
near(distance(.2,.1),.1,.002)
for(const [x,y] of [[.005,.13],[.395,.14],[.31,.005],[.11,.195],[.005,.005],[.395,.195]])
 near(distance(x,y),.005,.00025)
for(const x of [.002,.07,.2,.398])near(distance(x,x/2-.000001),distance(x,x/2+.000001),.000003)
for(let j=0;j<3;j++){
 assert.ok(edgeDist.getY(j)>10)
 assert.ok(edgeDist.getZ(j+3)>10)
}
console.log('PASS 51  Box edge distances remain continuous across diagonals and into all corners')

for(const n of [8,16]){
 const {chart:u,chartInfo:i,edgeDist:d}=make(()=>cyl(0,0,0,.15,.3,dark,n)).attributes
 const first=6*(n-2),last=u.count-1
 for(let j=0;j<first;j++)assert.equal(i.getY(j),3)
 near(u.getX(first),0)
 near(u.getX(last-1),.3*Math.PI)
 for(let j=first;j<=last;j++){
  assert.equal(i.getY(j),2)
  assert.equal(i.getX(j),i.getX(first))
  near(u.getZ(j),.3*Math.PI)
  near(u.getW(j),.3)
  // Every vertical edge and diagonal is smooth. Only one transverse
  // boundary and the opposite rim can contribute to the minimum.
  const side=(j-first)%6<3
  assert.ok(d.getY(j)>10&&(side?d.getX(j):d.getZ(j))>10)
  near((side?d.getZ(j):d.getX(j))+i.getW(j),.3)
 }
}
{
 const {chart:u,chartInfo:i}=make(()=>rod([1,2,3],[1.3,2,3.4],.1,dark,8)).attributes
 near(u.getZ(36),.2*Math.PI)
 near(u.getW(36),.5)
 assert.equal(i.getY(36),2)
}
{
 const {chart:u,chartInfo:i}=make(()=>lathe([[0,.2],[.4,.1]],dark,8,0,-Math.PI)).attributes
 for(let j=0;j<u.count;j++){
  near(u.getZ(j),.15*Math.PI);near(u.getW(j),.4)
  assert.equal(i.getY(j),4)
  assert.equal(i.getX(j),i.getX(0))
 }
}
console.log('PASS 51  Eight- and sixteen-sided cylinders, rods and partial cones unfold without facet edges')

// Interpolate the same point on a fan diagonal from both triangles. The
// first vertex of a cylinder cap lies on the perimeter, unlike a lathe pole.
function continuousCap(fn){
 const {edgeDist:d,chartInfo:i}=make(fn).attributes
 const along=(a,b,t)=>Math.min(.013,...[0,1,2].map(k=>d.getComponent(a,k)*t+d.getComponent(b,k)*(1-t)))
 for(let j=3;i.getX(j)===i.getX(0);j+=3){
  for(const t of [.001,.005,.015,.1,.5,.9,.985,.995,.999])
   near(along(j-3,j-1,t),along(j,j+1,t),.0003)
 }
}
continuousCap(()=>cyl(0,0,0,.6,.33,dark,16))
continuousCap(()=>box(0,0,0,2.9,.9,.13,dark,.075,.011))
{
 const {chartInfo:i,edgeDist:d}=make(()=>box(0,0,0,.4,.2,.1,dark,.025,.011)).attributes
 // Two octagonal caps followed by three rings of bevel / wall / bevel.
 assert.notEqual(i.getX(0),i.getX(36))
 assert.notEqual(i.getX(36),i.getX(84))
 assert.notEqual(i.getX(84),i.getX(132))
 for(const j of [36,84,132]){
  assert.equal(d.getZ(j),0);assert.equal(d.getZ(j+1),0)
  assert.ok(d.getZ(j+2)>.01)
 }
 const inside=make(()=>sheet([[[0,0,0],[1,0,0]],[[0,1,0],[1,1,0]],[[0,1,1],[1,1,1]]],dark))
 assert.deepEqual(Array.from(inside.userData.recess),[3,1,8,1])
}
console.log('PASS 51  Bevels break charts, recessed edges retain separate signed-fold data')

// Pre-change byte fixture: mixed emitter order, a transformed lathe with
// a pole, low-sided cylinder, inclined rod, chamfered box and open sheet.
const sample=()=>{
 box(.1,.2,.3,.4,.2,.1,dark,.025,.011)
 cyl(.3,0,.2,.1,.7,'a3acb8',8,.01)
 rod([1,2,3],[1.5,2.1,2.8],.04,'111922',16)
 group([.2,.5,0],.11,()=>lathe([[0,0],[0,.17],[.33,.08],[.33,0]],'e4e7e9',12))
 sheet([[[0,0,0],[1,0,0]],[[0,1,0],[1,1,.2]]],'586574')
}
const reference=geometry(sample),recorded=withDetail(()=>geometry(sample,[],[]))
assert.equal(recorded.length,4140)
assert.deepEqual(recorded,reference)
assert.equal(createHash('sha256').update(recorded).digest('hex'),'1c9c4b272679e6885f2cdbf72d7848a13bf12ec23f55294582a2cf9e2710919e')
console.log('PASS 51  Recording turn ranges preserves geometry bytes, vertex count and order')
