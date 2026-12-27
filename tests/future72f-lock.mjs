import assert from 'node:assert/strict'
import {plan,futureGround} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {sunGrid,apronFlux} from '../src/future-sun-grid.mjs'
import {lockVolume,lockRows,lockLampFlux,lockReturns,lockSources} from '../src/future-lock-light.mjs'
import {lockPipes,axis} from '../src/future-airlock-spec.mjs'
import {carSpec} from '../src/future-car.mjs'

const sun=lunarSky(plan.utc),map=sunGrid(futureGround,sun,plan)
const apron=apronFlux(map,plan.airlock)
map.dispose()
const row=76,height=lockRows
function bake(apron){
 const data=new Float32Array(4*row*height*16)
 for(const _ of lockVolume(data,row,height,0,{sun,apron})){}
 return (x,y,z,channel,band,upper=0)=>
  data[4*(10+x+row*(4+y+9*band+height*(z+8*upper)))+channel]
}
const grid=bake(apron),dry=bake(0)
const control=band=>grid(4,-3,2,1,band)
const noGround=dry(4,-3,2,1,4)
const sources=[control(0)+136000*lockLampFlux([4,-3,2,0,1,0]),noGround-control(0),control(4)-noGround]
for(const [i,lux] of [627,1879,72].entries())assert.ok(Math.abs(sources[i]/lux-1)<.10)
// Address the positive and negative faces separately, including the
// lower and upper packed apron bands. No dimmer may remove more than
// the corresponding source actually contributed.
for(let stage=1;stage<=4;stage++)for(let x=-9;x<=9;x+=3)for(let z=0;z<7;z++){
 for(const c of [0,1,2,152,153,154]){
  const read=(k,upper)=>grid(x,-2,z,c,k,upper)
  const direct=read(stage,1)+read(5+(stage-1)%2,Number(stage>2))+read(0,1)
  assert.ok(read(stage)>=direct)
 }
}
// Cross-section of the source cone after projecting the chassis onto
// the floor at the centre of the stationary vehicle. Neither a ceiling
// strip nor a focused work lamp clears the underside at this point.
const smooth=t=>(t=Math.max(0,Math.min(1,.5*t+.5)),t*t*(3-2*t))
function plate(x,y,z,r){
 const t=(.388-.006)/(z-.006),spread=.006+t*r
 const overlap=(u,w)=>smooth((w-u*t)/spread)-smooth((-w-u*t)/spread)
 return 1-overlap(x,1.985)*overlap(y,.706)
}
assert.equal(plate(0,0,5.36,1.99),0)
assert.equal(plate(0,0,5.5,3.8),0)
const [cx,cy,cz,radius]=lockReturns(sun)[3]
const cells=lockSources({sun,apron},1)
assert.equal(cells.filter(p=>p[3]===1).length,84)
assert.deepEqual([cx,cy,cz,radius].map(v=>Math.round(v*100)),[-705,252,189,329])
const under=grid(0,0,0,2,4,1)*plate(cx,cy,cz,radius)+grid(0,0,0,2,6,1)*plate(9.727,0,1.135,2.35)
// Independent solid angle sum with each individual wall and aperture
// patch clipped at the two sides of the plate. Compare the single disc
// approximation with the full 216-patch result on the centreline.
let integral=0
for(const [x,y,z,a,b,c,A,flux] of cells){
 const r2=x*x+y*y+z*z
 integral+=136000*flux*Math.max(0,z)*Math.max(0,-x*a-y*b-z*c)/(r2*(Math.PI*r2+A))*plate(x,y,z,Math.sqrt(A/Math.PI))
}
assert.ok(Math.abs(under/integral-1)<.01)
const aisle=grid(0,2,0,2,4)+136000*lockLampFlux([0,2,0,0,0,1])
assert.ok(under/aisle>=.05&&under/aisle<=.25,under/aisle)
// Immediately outside a tyre the floor still sees only a sliver of
// the diffuser. A receiver a metre farther out must clear the wheel.
function tyre(x,y){
 const [axle,track]=carSpec.wheels[0]
 let pass=1
 for(const h of [.024,.159,carSpec.radius]){
  const t=(h-.006)/(5.36-.006),r=.006+1.99*t
  function blocked(p,c,w){
   const offset=Math.abs(p*(1-t)-c)
   return smooth((w-offset)/r)-smooth((-w-offset)/r)
  }
  const cord=Math.sqrt(h*(2*carSpec.radius-h))
  pass=Math.min(pass,1-blocked(x,axle,cord)*blocked(y,track,carSpec.tread/2))
 }
 return pass
}
const [axle,track]=carSpec.wheels[0]
assert.equal(tyre(axle,track),0)
assert.ok(tyre(axle-.20,track)<.15)
assert.equal(tyre(axle-1.20,track),1)
// Check both edges of a thin tube against an area light. A finite
// emitter partly visible past the pipe must give a soft penumbra.
function tubeLux(distance){
 const pipe=lockPipes.at(-1)
 const a=pipe.angle+distance/3.88
 const y=-3.874*Math.cos(a),z=axis+3.874*Math.sin(a)
 function visibility(Y,Z,extent){
  const b=Y-y,c=Z-z
  let pass=1
  for(const {angle,distance:r,radius} of lockPipes){
   const dy=-r*Math.cos(angle)-y,dz=axis+r*Math.sin(angle)-z
   const t=(dy*b+dz*c)/(b*b+c*c)
   if(t<=0||t>=1)continue
   const gap=Math.hypot(dy-t*b,dz-t*c),spread=.004+extent*t
   pass*=1-smooth((radius-gap)/spread)+smooth((-radius-gap)/spread)
  }
  return pass
 }
 // Bilinear sample along the lining at x=5. The two nonzero normal
 // components receive the +Y and -Z faces of the irradiance cube.
 const Y=-3.88*Math.cos(a),Z=axis+3.88*Math.sin(a),ny=Math.cos(a),nz=-Math.sin(a)
 function face(k,u){
  let sum=0
  for(const j of [Math.floor(Y),Math.ceil(Y)])for(const l of [Math.floor(Z),Math.ceil(Z)]){
   const c=id=>grid(5,j,l,id,k,u)
   sum+=(1-Math.abs(j-Y))*(1-Math.abs(l-Z))*(ny*ny*c(1)+nz*nz*c(154))
  }
  return sum
 }
 const wall=face(4,1),sky=face(6,1),lamp=face(0,1)
 const rest=face(4,0)-wall-sky-lamp
 return wall*visibility(cy,cz,radius)+sky*visibility(0,1.135,2.35)+
  lamp*visibility(0,5.36,1.99)+rest*visibility(0,.03,3.8)
}
const edge=-lockPipes.at(-1).radius
const behind=tubeLux(edge),clear=tubeLux(edge+.5)
assert.ok(behind/clear>=.35&&behind/clear<=.7,behind/clear)
console.log('PASS cargo lock lux',sources.map(Math.round),'floor lux',Math.round(under),Math.round(aisle),
 'floor ratio',under/aisle,'pipe lux',Math.round(behind),Math.round(clear),'pipe ratio',behind/clear)
