import assert from 'node:assert/strict'
import {curtain} from '../src/future-scatter.mjs'
import {budgets,branches,drawBudget,projectedArea,looseRate,medianRadius} from '../src/future-grain-launch.mjs'
import {atMark,rideDuration,speed} from '../src/future-ride.mjs'
import {shutter} from '../src/optical-scale.mjs'

const near=(x,y,e=1e-5)=>assert.ok(Math.abs(x-y)<e,[x,y])
const ride2=2+atMark(2)/speed+41
near(ride2,189.39241)
const dust=curtain({x:1,y:0,z:0})
const {uniforms:u}=dust.root.material
// Integrate in detector coordinates. Motion at different angles
// stretches the support but the integrated optical depth of a packet
// must still represent the same projected grain area in square metres.
const vertex=dust.root.material.vertexShader
const [,a,b]=vertex.match(/major=sqrt\(r\*r\+\(([\d.]+)\/([\d.]+)\)\*extent\*extent\)/).map(Number)
assert.ok(vertex.includes('extent=.5*exposure*length(drift)*scale'))
assert.ok(vertex.includes('gl_PointSize=ceil(2.*major)'))
function integrate(rx,ry,angle){
 const c=Math.cos(angle),s=Math.sin(angle)
 const count=256,step=Math.max(rx,ry)/count
 let sum=0,along=0,across=0
 for(let i=-count;i<count;i++)for(let j=-count;j<count;j++){
  const x=(i+.5)*step,y=(j+.5)*step
  const u=x*c+y*s,v=y*c-x*s
  const weight=Math.max(0,1-(u/ry)**2-(v/rx)**2)**3
  sum+=weight
  along+=weight*u*u
  across+=weight*v*v
 }
 return {area:sum*step*step,along:along/sum,across:across/sum}
}
const packet=projectedArea(looseRate*1.85*8/budgets[3],medianRadius)
for(const depth of [8,18,32])for(const angle of [0,.715,Math.PI/2]){
 const scale=540*Math.sqrt(3)/depth
 const rx=(.01+.05*1.4)*scale
 let previous=Infinity
 for(const exposure of [0,shutter/2,shutter]){
  const extent=.5*exposure*speed*scale
  const ry=Math.sqrt(rx*rx+a/b*extent*extent)
  const {area,along,across}=integrate(rx,ry,angle)
  near(area/(Math.PI*rx*ry/4),1,1e-7)
  // The shutter is uniform on [-extent,+extent]. Only that axis
  // acquires the additional variance of the exposure interval.
  near(across/(rx*rx),.1,1e-7)
  near((along-across)/(rx*rx),extent*extent/(3*rx*rx),1e-7)
  const peak=packet*scale*scale/(Math.PI*rx*ry/4)
  assert.ok(peak>0&&peak<previous)
  previous=peak
  near(area*peak/(scale*scale*packet),1,1e-7)
 }
}
const run=t=>{
 const area=[]
 for(const k of [1,2,3]){
  dust.update(t,k,true,{v:speed,yaw:0})
  near(u.viewer.value.x,speed)
  near(u.exposure.value,shutter)
  assert.equal(u.now.value,t)
  const n=dust.root.geometry.drawRange.count
  const count=budgets[k],copies=branches[k]
  assert.equal(n,drawBudget(k))
  assert.equal(n-count,(copies-1)*count/4)
  // Children are separate launches on the high stratum. The
  // integrated area remains that of the original unsplit slots.
  area.push((.75*count+(n-.75*count)/copies)*u.grainShare.value)
 }
 for(const q of area)near(q,budgets[3])
 return area
}
const first=run(ride2)
dust.update(rideDuration()+8)
assert.equal(dust.root.geometry.drawRange.count,0)
near(u.exposure.value,0)
assert.deepEqual(first,run(ride2))
assert.ok(vertex.includes('seed=fract(seed+branch)'))
assert.ok(vertex.includes('slot=(index>>3)*32+24+(index&7)'))
assert.ok(vertex.includes('r*packetCount)'))
for(const k of [1,2,3]){
 const slots=budgets[k],span=slots/4
 const visits=new Uint8Array(slots).fill(1)
 for(let i=slots;i<drawBudget(k);i++){
  const idx=(i-slots)%span,child=1+Math.floor((i-slots)/span)
  const parent=(idx>>3)*32+24+(idx&7)
  assert.equal(parent&7,i&7)
  assert.equal(visits[parent]++,child)
 }
 for(let i=0;i<slots;i++)assert.equal(visits[i],((i>>3)&3)===3?branches[k]:1)
}
// Stochastic rounding has a bounded one-quantum residual and zero
// mean. Include a halo sample thinner than one quantum.
const fragment=dust.root.material.fragmentShader
const [,steps]=fragment.match(/tau=floor\(tau\*([\d.]+)\+noise\)\//).map(Number)
for(const tau of [0,.13/steps,.00017,.0035,.01]){
 let sum=0
 for(let i=0;i<4096;i++){
  const rounded=Math.floor(tau*steps+(i+.5)/4096)/steps
  assert.ok(Math.abs(rounded-tau)<=1/steps)
  sum+=rounded/4096
 }
 near(sum,tau,1/(4096*steps))
}
console.log('PASS integrated grain cross sections, equivalent areas and shutter clock')
