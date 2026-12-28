import assert from 'node:assert/strict'
import {Mesh} from 'three'
import {elevation,regionalElevation,surveyCorner,surveyLimit,surveyRadius} from '../src/lola.mjs'
import {MOON} from '../src/physics.mjs'
import {distantRelief} from '../src/winter-relief.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {lastMoving,joinRows,regionalShell,regionalRange} from '../src/future-ridges.mjs'
import {highlandAtlas,tangents,bowlCount,bandModes} from '../src/future-highlands.mjs'

// Source registration is rotated with respect to east and north.
// Every retained regional post must survive interpolation unchanged.
let measured=0
for(let i=-12500;i<=12500;i+=200)for(let j=-12500;j<=12500;j+=200){
 const {x,y}=surveyCorner(i,j)
 assert.ok(Math.abs(regionalElevation(x,y)-elevation(x,y))<1e-8)
 measured++
}
const {xyz}=regionalShell()
let error=0
for(let k=0;k<xyz.length;k+=3){
 const x=xyz[k],y=xyz[k+1],dx=x-840,dy=y+2020
 assert.ok(surveyRadius(x,y)<surveyLimit+.001)
 const r=Math.hypot(dx,dy),s=Math.max(Math.abs(dx),Math.abs(dy))
 const curvature=r*r*(1-(768/s)**2)/(2*MOON.radius)
 const angle=Math.abs(xyz[k+2]+curvature-regionalElevation(x,y))/r
 error=Math.max(error,angle)
}
assert.ok(error<.001001)
const land=new Mesh(),show=distantRelief(land,futureGround)
show(true,690,-2170)
const g=land.children[0].geometry,p=g.attributes.position,index=g.index.array
const base=112*512*2
assert.ok(index.length/3<=base*1.15)
assert.ok(p.count<=65535)
const edges=new Map()
for(let k=0;k<index.length;k+=3){
 const [a,b,c]=index.subarray(k,k+3)
 assert.ok(Math.max(a,b,c)<p.count)
 const cross=(p.getX(b)-p.getX(a))*(p.getY(c)-p.getY(a))-(p.getY(b)-p.getY(a))*(p.getX(c)-p.getX(a))
 assert.ok(cross>0,'no reversed or degenerate terrain triangles')
 for(const [i,j] of [[a,b],[b,c],[c,a]]){
  const key=Math.min(i,j)*65536+Math.max(i,j)
  edges.set(key,1+(edges.get(key)||0))
 }
}
for(const [key,n] of edges)if(n!==2){
 assert.equal(n,1)
 const i=Math.floor(key/65536),j=key%65536
 // The only open edges must be on one of the two boundaries.
 if(i<512){assert.ok(j<512);continue}
 for(const v of [i,j]){
  const x=p.getX(v),y=p.getY(v)
  assert.ok(surveyRadius(x,y)>surveyLimit-.002||Math.hypot(x-840,y+2020)>regionalRange-.01)
 }
}
const begin=(1+32+(lastMoving-1280)/64+joinRows)*512*3
const before=p.array.slice(begin)
show(true,700,-2170)
assert.deepEqual(land.children[0].geometry.attributes.position.array.subarray(begin),before)

// Compare the tangent scan to all direct rays, with and without wrap.
const row=Float32Array.from({length:99},(_,i)=>Math.sin(i*.65)+.013*i)
const out=new Float32Array(row.length),work=new Int32Array(2*row.length)
for(const wrap of [true,false]){
 tangents(row,out,work,wrap)
 for(let i=0;i<row.length;i++){
  let angle=-Infinity
  for(let j=i+1;j<(wrap?2:1)*row.length;j++)angle=Math.max(angle,(row[j%row.length]-row[i])/(j-i))
  assert.equal(out[i],Math.fround(angle))
 }
}
for(const [step,length,amp] of [[4,108,1.68],[1,21.5,.19],[1,8.8,.021]]){
 const modes=bandModes(step,length,amp)
 assert.ok(Math.abs(modes.reduce((q,[,,a])=>q+(step*a)**2,0)-amp**2)<1e-12)
 const freq=992*step/length
 const rms=Math.sqrt(modes.reduce((s,[u,v])=>s+u*u+v*v,0)/modes.length)
 assert.ok(Math.abs(rms-freq)<.71)
 assert.ok(modes.some(([u,v])=>Math.hypot(u,v)<.8*freq))
 assert.ok(modes.some(([u,v])=>Math.hypot(u,v)>1.2*freq))
}
assert.ok(bowlCount(1,5,40)>bowlCount(4,40,200))
const sun=lunarSky(plan.utc),atlas=highlandAtlas(sun,futureGround)
const norm=Math.hypot(sun.x,sun.y)
let checks=0
// All four bilinear neighbours must exclude the protected corridor.
// Include all azimuths, not just the forward direction of travel.
for(let j=0;j<plan.route.length;j+=4)for(let i=0;i<36;i++){
 const a=i*Math.PI/18,x=plan.route[j].x+60*Math.cos(a)-840,y=plan.route[j].y+60*Math.sin(a)+2020
 const u=Math.floor(511.5+(x*sun.x+y*sun.y)/(norm*6.25))
 const v=Math.floor(511.5+(y*sun.x-x*sun.y)/(norm*6.25))
 for(const d of [0,1,2048,2049]){
  assert.equal(atlas[4*(u+2048*v+d)+3],0)
  checks++
 }
}
console.log('PASS 72y regional DEM, shell, sunlight, slope bands and protected trail',{measured,checks,triangles:index.length/3,error})
