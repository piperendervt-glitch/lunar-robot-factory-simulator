import assert from 'node:assert/strict'
import * as T from 'three'
import {plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {rideDuration,rideCar,traffic,speed} from '../src/future-ride.mjs'
import {grainLight,dustOcclusion} from '../src/future-dust.mjs'
import {curtain} from '../src/future-scatter.mjs'
import {powderLight} from '../src/powder-light.mjs'

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,`${a} vs ${b}`)
const sun=new T.DirectionalLight(),far=new T.DirectionalLight()
const field=grainLight(sun,far,'',{tourFlux:{value:null},soilGrid:{value:null}})
const u=field.uniforms
field.refresh()
assert.equal(u.grainBias.value,0)
for(const source of [sun,far]){
 source.castShadow=true
 source.shadow.bias=-.004/1280
 source.shadow.map={texture:new T.Texture()}
}
field.refresh()
near(u.grainBias.value*1280,.004)
assert.equal(u.grainNear.value,sun.shadow.map.texture)
assert.equal(u.grainFar.value,far.shadow.map.texture)
for(const light of [sun,far])light.shadow.map={texture:new T.Texture()}
field.refresh()
assert.equal(u.grainNear.value,sun.shadow.map.texture)
assert.equal(u.grainFar.value,far.shadow.map.texture)
assert.equal(u.grainLocal.value,sun.shadow.matrix)
assert.equal(u.grainWide.value,far.shadow.matrix)
assert.equal(field.vertex.match(/unpackRGBAToDepth/g).length,4)
const points=powderLight(sun,far,new T.SpotLight())
const program={...T.ShaderLib.points,uniforms:{}}
points.compile(program)
points.refresh()
points.update(.016)
near(program.uniforms.powderFlux.value.y,.016)
assert.ok(program.vertexShader.includes('grainSun(packet)'))
assert.ok(program.fragmentShader.includes('beam+vPowder.y'))

// Use the actual lunar direction and the optical-depth basis shared by
// grains and ground. A sunward ray must hold both texture coordinates.
const direction=lunarSky(plan.utc)
const screen=dustOcclusion(direction),shader={uniforms:{},fragmentShader:''}
screen.bind(shader)
const {dustBasis,dustTau,dustCount}=shader.uniforms
const solar=new T.Vector3(direction.x,direction.y,direction.z).normalize()
const z=solar.clone().applyMatrix3(dustBasis.value)
near(z.x,0);near(z.y,0);near(z.z,1)
const reach=[.05,.1,.3].map(h=>h*Math.hypot(solar.x,solar.y)/solar.z)
for(const [i,m] of [1.957,3.914,11.741].entries())near(reach[i],m,.05)
const dust=curtain(direction,field,screen),t=rideDuration()-58
const frame={...traffic(t),car:rideCar(t)}
assert.equal(frame.car.wheels.length+frame.lead.wheels.length,8)
dust.update(t,3,true,frame.car,frame)
const {material,geometry}=dust.root
assert.equal(material.uniforms.dustTau,dustTau)
assert.equal(material.uniforms.dustBasis,dustBasis)
assert.equal(dustCount.value,2)
assert.ok(geometry.drawRange.count>=300000)
near(material.uniforms.viewer.value.length(),frame.car.v)
dust.root.onBeforeRender({getCurrentViewport:v=>v.set(0,0,1920,1080)})
near(material.uniforms.height.value,1080)
dust.update(0)
assert.equal(dustCount.value,0)
assert.equal(geometry.drawRange.count,0)
near(material.uniforms.viewer.value.length(),0)
near(1-Math.exp(-.1),.095,.001)
near(1-Math.exp(-.3),.259,.001)

// Integrate the optical depth over elliptical rings. Read the shader's
// normalizer and selection probabilities so changing the coverage kernel
// or dropping its reciprocal probability correction breaks this check.
const numbers=(pattern,text)=>text.match(pattern).slice(1).map(Number)
const f=material.fragmentShader,v=material.vertexShader
assert.ok(f.includes('h=max(0.,1.-dot(q,q))')&&f.includes('tau=streak.w*h*h*h'))
assert.ok(f.includes('1.-exp(-tau)')&&v.includes('1./major,1./r,peak*sqrt(sunlit)'))
assert.ok(v.includes('peak=footprint*scale*scale/(r*major)')&&v.includes('peak/=keep'))
const [factor,divisor]=numbers(/footprint=([\d.]+)\*area\/([\d.]+)/,v)
const [cap]=numbers(/sqrt\(footprint\*packetCount\/([\d.]+)\)/,v)
const [cutoff]=numbers(/if\(fine&&r>([\d.]+)\)/,v)
const [small,large,start,end]=numbers(/limit=mix\(([\d.]+),([\d.]+),smoothstep\(([\d.]+),([\d.]+),r\/height\)\)/,v)
const [minKeep]=numbers(/keep=clamp\(peak\*packetCount\/limit,([\d.]+),1\.\)/,v)
assert.ok(large>0&&large<small&&small<cap&&start>0&&end>start)
// Camera fade affects the eye only, after reciprocal sampling weights.
assert.ok(v.includes('fade=smoothstep(0.,2.,length(eye.xyz))'))
assert.ok(v.indexOf('peak*=fade*fade*fade')>v.indexOf('peak/=keep'))
const fadeAt=d=>{const t=Math.min(1,d/2);return (t*t*(3-2*t))**3}
assert.deepEqual([0,1,2,5].map(fadeAt),[0,.125,1,1])
let worst=0,maxTau=0,thinned=0
for(const threshold of [small,(small+large)/2,large])
for(const branches of [1,2,4])
for(const scale of [12,96,340])for(const area of [1e-8,3e-6,1.6e-5,4e-4]){
 const footprint=factor*area/(divisor*branches)
 const r=Math.max(2.1,.01*scale,Math.sqrt(footprint*branches/cap)*scale)
 for(const major of [r,1.2*r,4*r]){
  const peak=footprint*scale*scale/(r*major)
  const keep=r>cutoff?Math.min(1,Math.max(minKeep,peak*branches/threshold)):1
  const central=peak/keep
  assert.ok(central<=cap/branches+1e-8)
  if(keep<1)thinned++
  maxTau=Math.max(maxTau,central)
  let total=0
  for(let i=0;i<4096;i++){
   const x=(i+.5)/4096
   total+=central*(1-x*x)**3*2*Math.PI*r*major*x/4096
  }
  // A kept packet has a larger area. Its ensemble mean must be exact.
  worst=Math.max(worst,Math.abs(total*keep*branches/(area*scale*scale)-1))
 }
}
assert.ok(thinned>0&&worst<1e-6,worst)
assert.ok(maxTau>=.02&&maxTau<=.06,maxTau)

// Stratified launch speeds on level ground. Sample low and high arcs
// across all mesh phases at cruise speed with zero axle transfer.
// The geometric envelope here is measured before impact or rebound.
const [lo,a,b,mid,c,d,e,h]=numbers(/float lift=group<([\d.]+)\?([\d.]+)\+([\d.]+)\*seed:\(group<([\d.]+)\?([\d.]+)\+([\d.]+)\*seed:([\d.]+)\+([\d.]+)\*seed\)/,v)
const [base,mod]=numbers(/float upward=.*?\*\(([\d.]+)\+([\d.]+)\*tooth\)/,v)
const [slip]=numbers(/float slip=clamp\(([\d.]+)\+/,v)
const [lip,travel,peak]=numbers(/float aft=([\d.]+)\+([\d.]+)\*lift\/([\d.]+)/,v)
const rim=speed/(1-slip)
const [slope]=numbers(/seed=1\.-\(1\.-([\d.]+)\*seed\)\*sqrt\(1\.-seed\)/,v)
const tapered=u=>1-(1-slope*u)*Math.sqrt(1-u)
near(tapered(0),0);near(tapered(1),1)
// A uniform upper cut would place 1% of high launches in the top
// percentile. The smooth tail places fewer than 1 in 2,000 there.
assert.ok(tapered(.9995)<.99)
let low=0,high=0,n=0,maxTop=0
for(let i=0;i<100;i++)for(let j=0;j<100;j++)for(let k=0;k<16;k++){
 const group=(i+.5)/100,seed=(j+.5)/100,tooth=.5+.5*Math.cos(Math.PI*k/8)
 const lift=group<lo?a+b*seed:group<mid?c+d*seed:e+h*tapered(seed)
 const arm=lip+travel*lift/peak
 const up=Math.min(lift,rim*arm/plan.car.radius*(group<mid?1:1.4))*(base+mod*tooth)
 const top=.009+up*up/(2*1.62)
 maxTop=Math.max(maxTop,top)
 if(top<=.3)low++
 if(top>=.6)high++
 n++
}
// 45% use the shortest period. Most of the middle 30% also stay
// under 30 cm. Only the fastest quarter can reach 60 cm.
assert.ok(maxTop>1.7&&maxTop<=1.87)
assert.deepEqual({low,high,n},{low:117120,high:38825,n:160000})
console.log('PASS wheel grain light, projected area and low launch population',{reach,worst,maxTau,thinned,low,high,n})
