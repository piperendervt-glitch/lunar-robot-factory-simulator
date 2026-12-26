import assert from 'node:assert/strict'
import {BufferAttribute,PerspectiveCamera} from 'three'
import {SUN_RADIUS,discFraction} from '../src/physics.mjs'
import {ground,STRIDE,terrainState} from '../src/terrain.mjs'
import {terrainMesh,N,putHeight,drawnHeight} from '../src/ground-grid.mjs'
import {shadowLength,penumbra} from '../src/shadows.mjs'
import {pressureMap} from '../src/track-surface.mjs'
import {steady} from '../src/steady.mjs'
import {SIDE,STEP,LIMIT,impacts,reliefTile,probes,ejecta,SLOPE_RMS,CLOD,FINE} from '../src/soil-relief.mjs'
import {soilTexture,horizonShader} from '../src/gravel.mjs'
import {stoneScale,stonesOf} from '../src/stones.mjs'

const rad=Math.PI/180
const near=(x,y,e)=>assert.ok(Math.abs(x-y)<=e,`${x} differs from ${y} by more than ${e}`)
// Hand calculation for an isolated vertical step. The game's solar
// semidiameter is 0.2666 degrees, slightly larger than hand.py's 0.265.
for(const [deg,ratio,begin,end] of [[.5,115,75,244],[1.5,38,32,46],[2.2,26,23,30]]){
 const el=deg*rad
 for(const [angle,expected,light] of [[el,ratio,.5],[el+SUN_RADIUS,begin,0],[el-SUN_RADIUS,end,1]]){
  const length=shadowLength(.01,angle)
  near(length/.01,expected,Math.max(.5,.009*expected))
  near(discFraction(el,Math.atan(.01/length)),light,1e-7)
  // Sweep the actual probe schedule across a 1 cm step. The first
  // sample on the plateau controls the horizon. Locate each crossing
  // without using shadowLength to choose the sample.
  const t=probes.findIndex(d=>discFraction(el,Math.atan(.01/d))>(light===1?1-1e-7:light))
  assert.ok(t>0&&probes[t-1]<=length&&length<probes[t])
  assert.ok((length-probes[t-1])/length<.21)
 }
}
const el=1.5*rad
near(shadowLength(.03,el),1.146,.002)
near(shadowLength(.03,el-SUN_RADIUS)-shadowLength(.03,el+SUN_RADIUS),.42,.004)
near(penumbra(shadowLength(.03,el)),.0106,.0002)
near(shadowLength(.1,el),3.82,.002)
console.log('PASS 71 projected solar disc, centre length, umbra and two penumbra axes')

// An independent implementation of the Gaussian Smith formula in hand.py.
// Integrate exp(-t²) by Simpson's rule. The fitted curve is for shading.
function smith(deg,sigma){
 const v=Math.tan(deg*rad)/(Math.SQRT2*sigma),dt=v/256
 let sum=1+Math.exp(-v*v)
 for(let i=1;i<256;i++)sum+=(i%2?4:2)*Math.exp(-((dt*i)**2))
 const erfc=1-2*dt*sum/(3*Math.sqrt(Math.PI))
 return 1/(1+.5*(Math.exp(-v*v)/(Math.sqrt(Math.PI)*v)-erfc))
}
const cases=[[.5,.67,.35,.20,.10],[1.5,.97,.73,.48,.28],[2.2,.99,.86,.62,.38]]
for(const [deg,...row] of cases)for(const [i,sigma] of [.02,.05,.1,.2].entries()){
 const a=Math.tan(deg*rad)/(Math.SQRT2*sigma),exact=smith(deg,sigma)
 near(exact,row[i],.006)
 near(a>=1.6?1:(3.535*a+2.181*a*a)/(1+2.276*a+2.577*a*a),exact,.004)
}

const {z}=reliefTile(),tex=soilTexture(),bytes=tex.image.data
assert.equal(tex.image.width,SIDE)
assert.equal(tex.image.height,SIDE)
assert.equal(horizonShader.match(/horizon=max/g).length,probes.length)
const at=(i,j)=>(i&(SIDE-1))+SIDE*(j&(SIDE-1))
let variance=0,peak=0
for(let j=0;j<SIDE;j++)for(let i=0;i<SIDE;i++){
 const k=at(i,j),h=LIMIT*(2*bytes[4*k]/255-1)
 peak=Math.max(peak,Math.abs(h))
 near(z[k],h,1e-9)
 variance+=((z[at(i+1,j)]-z[k])/STEP)**2
}
const rms=Math.sqrt(variance/z.length)
assert.ok(rms>.02&&rms<.035)
near(rms,SLOPE_RMS,.0005)
// Compare the actual sampled field, including the material's quantisation,
// with Smith. Craters violate the Gaussian assumption. Also check against
// a dense march to measure what the sparse probes miss.
const counts=cases.map(()=>[0,0])
let n=0
for(let j=0;j<SIDE;j+=3)for(let i=0;i<SIDE;i+=3){
 const h=z[at(i,j)]
 let sparse=-Infinity,dense=-Infinity
 for(const d of probes){
  const x=d/STEP,k=Math.floor(x),t=x-k
  const q=(1-t)*z[at(i+k,j)]+t*z[at(i+k+1,j)]
  sparse=Math.max(sparse,(q-h)/d)
 }
 for(let k=1;k<=probes.at(-1)/STEP;k++)
  dense=Math.max(dense,(z[at(i+k,j)]-h)/(k*STEP))
 for(const [k,[deg]] of cases.entries()){
  counts[k][0]+=discFraction(deg*rad,Math.atan(sparse))
  counts[k][1]+=discFraction(deg*rad,Math.atan(dense))
 }
 n++
}
for(const [k,[deg]] of cases.entries()){
 const [visible,dense]=counts[k].map(x=>x/n),expected=smith(deg,rms)
 console.log('Sun',deg,'RMS',rms.toFixed(5),'visible / dense / Smith',...[visible,dense,expected].map(x=>x.toFixed(4)))
 near(visible,expected,.08)
 near(visible,dense,.12)
}
console.log('PASS 71 resolved relief and Smith masking')

// Also exercise the near receiver in world coordinates, including the
// Jacobian of the warp, both finer layers and a 0.5 mm pixel. Bilinear
// sampling is relative to texel centres, with wrap on both axes.
function heightAt(u,v){
 const x=u*SIDE-.5,y=v*SIDE-.5,i=Math.floor(x),j=Math.floor(y)
 const a=x-i,b=y-j
 return (1-b)*((1-a)*z[at(i,j)]+a*z[at(i+1,j)])+
  b*((1-a)*z[at(i,j+1)]+a*z[at(i+1,j+1)])
}
const results=cases.map(()=>0),span=STEP*SIDE
const dx=.8,dy=-.6
for(let i=0;i<256;i++)for(let j=0;j<256;j++){
 const x=.097*i-10,y=.097*j-40
 const a=.061*x+.137*y,b=.107*x-.043*y
 const u=(x+1.42*Math.sin(a))/span,v=(y+1.76*Math.sin(b))/span
 const du=(dx+1.42*Math.cos(a)*(.061*dx+.137*dy))/span
 const dv=(dy+1.76*Math.cos(b)*(.107*dx-.043*dy))/span
 const X=.8*x+.6*y,Y=-.6*x+.8*y
 const h=heightAt(u,v)+CLOD*heightAt(X/2.73,Y/2.73)+FINE*heightAt((.8*X+.6*Y)/.691,(-.6*X+.8*Y)/.691)
 for(const [k,[deg]] of cases.entries()){
  const elev=deg*rad,c=Math.cos(elev),s=Math.sin(elev)
  let f=1
  for(const d of probes){
   const block=heightAt(u+du*d*c,v+dv*d*c)
   f=Math.min(f,(s*d-(block-h))/(Math.tan(SUN_RADIUS)*d+.00025*SLOPE_RMS))
  }
  f=Math.max(-1,f)
  results[k]+=(Math.acos(-f)+f*Math.sqrt(1-f*f))/Math.PI
 }
}
for(const [k,[deg]] of cases.entries()){
 const fraction=results[k]/65536
 console.log('World-space disc fraction',deg,fraction.toFixed(4))
 near(fraction,smith(deg,rms),.08)
}

// The optical displacement is relative to the survey. Verify heights on
// the 10 cm working lattice with both a cut and deposited soil.
const w={terrain:terrainState()}
w.terrain.dz[4-7*STRIDE]=-.09
w.terrain.dz[-5+8*STRIDE]=.07
const {mesh,xy}=terrainMesh(),pos=mesh.attributes.position,mid=(N-1)/2
const changed=new BufferAttribute(new Float32Array(pos.count),1)
const original=new Float64Array(pos.count)
const worst=peak*(1+CLOD+FINE)
for(let i=0;i<N*N;i++){
 const x=xy[2*i],y=xy[2*i+1]
 original[i]=ground(x,y)
 putHeight(pos,changed,original,i,ground(x,y,w)-original[i])
}
near(changed.getX(mid+4+(mid+7)*N),-.09,1e-6)
near(changed.getX(mid-5+(mid-8)*N),.07,1e-6)
for(let i=-130;i<=130;i++)for(let j=-130;j<=130;j++){
 const height=drawnHeight(pos,i/10,j/10)
 // Worst sign of the bounded optical offset (independent of warp).
 assert.ok(Math.abs(height-ground(i/10,j/10,w))+worst<.02)
}
mesh.dispose()
assert.ok(peak>.01&&peak<.02)
const pits=impacts(),bins=[.125,.25,.5,1].map(d=>pits.filter(p=>p.diameter>=d).length)
for(let i=1;i<bins.length;i++){
 const exponent=Math.log2(bins[i-1]/bins[i])
 assert.ok(exponent>=2&&exponent<=3)
}
assert.ok(pits.filter(p=>p.fresh>.5).length<pits.length*.2)
console.log('PASS 71 relief above survey, bound mm',worst*1000,'cumulative counts',bins)

const map=pressureMap(),t=w.terrain,mark=64*10
const sample=(x,y)=>map.texture.image.data[mark+x+(mark+y)*map.texture.image.width]
t.pressure[-25*STRIDE-173]=8000
map.update(t,0,0)
assert.equal(sample(-173,-25),204)
map.update(t,-10,10)
assert.equal(sample(-73,-125),204)
const key=-25*STRIDE-173
delete t.pressure[key];t.trackRev++
map.update(t,0,0,{from:0,to:1,deletes:[key],writes:{}})
assert.equal(sample(-173,-25),0)

let rich=0,bare=0,richStones=0,bareStones=0
for(let i=-24;i<24;i++)for(let j=-24;j<24;j++){
 for(const stone of stonesOf(i,j)){
  const f=ejecta(stone.x,stone.y)
  if(f>.5)richStones++
  if(f<.05)bareStones++
  assert.ok(stone.d<.3)
 }
 for(let a=0;a<8;a++)for(let b=0;b<8;b++){
  const f=ejecta(i+a/8,j+b/8)
  if(f>.5)rich++
  if(f<.05)bare++
 }
}
assert.ok(rich>100&&bare>100&&richStones/rich>3*bareStones/bare)
assert.ok(stoneScale(46,.14,3)>0&&stoneScale(60,.14,3)>0)
for(let i=1;i<=700;i++){
 const scale=stoneScale(i/10,.14,3)
 assert.ok(scale>=0&&scale<=stoneScale((i-1)/10,.14,3))
}
const camera=new PerspectiveCamera(),taa=steady({setRenderTarget(){},render(){}})
for(const x of [0,.2,310]){
 camera.position.x=x;camera.updateMatrixWorld()
 taa.aim(camera,100,100)()
 assert.equal(taa.index,x===.2?1:0)
 taa.resolve({},camera,100,100)
}
console.log('PASS 71 pressure across grid shifts, stone concentration and fade, camera cut history')

