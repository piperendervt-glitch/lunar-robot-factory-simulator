import assert from 'node:assert/strict'
import {ejectaBed,ejectaStep,ejectaStones} from '../src/future-ejecta.mjs'
import {fragmentShadows} from '../src/future-road.mjs'
import {plan,cleared} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'

const {z,hollows,pits,stones}=ejectaBed()
assert.deepEqual(z,ejectaBed().z)
assert.ok(hollows.every((a,i)=>a<=z[i]))
assert.ok(hollows.some((a,i)=>a<z[i]-.5))
// Integrate 0.0672 D^-3 and 0.0468 D^-3.6 over a 24 m square.
// One quantile at the boundary can belong to either count.
const n=384,span=24
assert.equal(ejectaStep*n,span)
for(const [set,lo,hi,c,p] of [[pits,.32,3.6,.0336,2],[stones,.1,.72,.018,2.6]]){
 for(let d=lo;d<hi;d*=2){
  const count=set.filter(a=>a.d>=d).length
  assert.ok(Math.abs(count-c*span*span*(d**-p-hi**-p))<=1)
 }
}
const blocks=Array(36).fill(0)
for(const p of stones){
 assert.ok(p.h*ejectaStep<=.145)
 blocks[Math.floor(p.x/64)+6*Math.floor(p.y/64)]++
}
assert.ok(Math.max(...blocks)>5*Math.min(...blocks))
assert.ok(stones.filter(a=>a.local).length>stones.length*.55)
assert.ok(pits.some(p=>p.fresh>.9)&&pits.some(p=>p.fresh<.1))

// A 62.5 mm step on a level bed: a 2.446 m shadow or 39.14 texels.
// Compare the unrounded horizon at both sides of the terminator.
const w=n+32,out=new Uint8Array(4*w*w),height=new Float32Array(n*n)
const at=(i,j)=>4*((j+16)*w+i+16)
const sun=lunarSky(plan.utc),rise=Math.tan(sun.el)
// The half-open 12 m squares cover the 120 m square exactly.
const coarse=stones.filter(p=>p.d>=.25)
assert.ok(Math.abs(coarse.length-.018*span**2*(.25**-2.6-.72**-2.6))<=1)
const known=new Map(coarse.map(p=>[p.d,p]))
const far=ejectaStones(sun,940,-1920),near=[]
for(let i=0;i<10;i++)for(let j=0;j<10;j++){
 const x=886+12*i,y=-1974+12*j
 for(const p of ejectaStones(sun,x,y,6)){
  assert.ok(p.x>=x-6&&p.x<x+6&&p.y>=y-6&&p.y<y+6)
  near.push(p)
 }
}
const order=(a,b)=>a.x-b.x||a.y-b.y
assert.deepEqual(far.sort(order),near.sort(order))
// Forward transform each geometry centre through the shader's shear.
// It must hit the distant height sample to substantially under 1 mm.
const length=Math.hypot(sun.x,sun.y)
function periodicGap(a,b){return Math.abs(a-b-span*Math.round((a-b)/span))}
let peak=0
for(const {x,y,d,h} of near){
 const fx=-(x*sun.x+y*sun.y)/length,fy=(x*sun.y-y*sun.x)/length
 const u=fx+1.52*Math.sin(.119*fx)+2*Math.sin(.126*fy),v=fy+2.7*Math.sin(.079*fy)
 const p=known.get(d)
 assert.ok(p&&p.h*ejectaStep===h)
 peak=Math.max(peak,periodicGap(u,(p.x+.5)*ejectaStep),periodicGap(v,(p.y+.5)*ejectaStep))
}
assert.ok(peak<1e-5)
height[n-2]=1
fragmentShadows(out,w,0,height,'ejecta')
const decode=i=>out[at(i,0)+2]*.56/255
assert.ok(Math.abs(.0625/rise-2.446)<.002)
assert.ok(decode(0)>.49)
assert.ok(decode(34)>rise&&decode(41)<rise)
for(let d=2;d<=60;d++)assert.ok(Math.abs(decode(d-2)-1/d)<=.28/255)

// Independent full-period search, across both wrapped texture borders.
fragmentShadows(out,w,0,z,'ejecta')
const h=(i,j)=>z[(i+2*n)%n+n*((j+n)%n)]
for(let j=-16;j<n+16;j+=9)for(let i=-16;i<n+16;i+=5){
 const k=at(i,j)
 let tangent=0
 for(let d=1;d<=n;d++)tangent=Math.max(tangent,(h(i-d,j)-h(i,j))/d)
 const gap=Math.round(255*Math.min(1,tangent/.56))
 const pack=d=>Math.round(128+127*Math.max(-1,Math.min(1,d/1.12)))
 assert.deepEqual([...out.slice(k,k+4)],[pack(h(i+1,j)-h(i-1,j)),Math.round(gap*gap/255),gap,pack(h(i,j+1)-h(i,j-1))])
}
// No other hardstand within the natural east ridge. The winding route
// is masked separately in chainage and signed lateral distance.
for(let y=-2176;y<-1690;y+=2)for(let x=796;x<=1220;x+=2){
 if(Math.abs(x-plan.airlock.x)<=11&&Math.abs(y-plan.airlock.y)<=5.5)continue
 assert.ok(!cleared(x,y,true),`cleared at ${x}, ${y}`)
}
console.log('PASS impact field, ejecta, horizon moments, clearance, tiled stones',
 {pits:pits.length,rocks:stones.length,near:stones.filter(p=>p.local).length,shadow:.0625/rise,coarse:coarse.length,peak,blocks})
