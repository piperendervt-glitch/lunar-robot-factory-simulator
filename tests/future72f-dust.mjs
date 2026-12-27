import assert from 'node:assert/strict'
import * as T from 'three'
import {MOON,SUN_RADIUS} from '../src/physics.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {rideDuration,rideCar,emitters,traffic,speed} from '../src/future-ride.mjs'
import {grainLight,dustSheets,maxDepth,heightSpeed,grainTraces,strands,patterns} from '../src/future-dust.mjs'
import {curtain} from '../src/future-traffic.mjs'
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

const angle=lunarSky(plan.utc).el
const ray={x:Math.cos(angle),y:0,z:Math.sin(angle)}
const sheets=dustSheets(ray,()=>0),shader={uniforms:{},fragmentShader:''}
sheets.bind(shader)
const {dustCount,dustSpan,dustOrigin,dustRay}=shader.uniforms
const wheel={x:0,y:0,z:0,c:0,s:1,v:speed}
sheets.update([wheel])
const mid=dustSpan.value[0].x*.5
const drop=dustRay.value.z
const reach=[.05,.1,.3].map(h=>h/drop)
for(const [i,m] of [1.957,3.914,11.741].entries())near(reach[i],m,.05)
function smooth(lo,hi,h){
 const x=Math.max(0,Math.min(1,(h-lo)/(hi-lo)))
 return x*x*(3-2*x)
}
// Independent cross-section, halfway along a track perpendicular to
// the sun. A point in front and one beyond the penumbra stay clear.
function transmission(d){
 if(d<=0)return 1
 const arch=.022+heightSpeed**2/(2*MOON.g)
 const blur=Math.tan(SUN_RADIUS)*d,w=.186+.11+blur
 const path=smooth(0,w,d)*smooth(-.03-blur,.021+blur,d*drop)*(1-smooth(.14*arch,arch+blur,d*drop))
 const tau=dustCount.value*dustOrigin.value[0].w*path*.75*.186/w
 return Math.exp(-Math.min(maxDepth,tau))
}
near(mid,-(speed+1.04)*heightSpeed/MOON.g)
near(transmission(-4),1)
near(transmission(26),1)
const shade=reach.map(transmission)
assert.ok(shade[0]<shade[1]&&shade[1]<shade[2]&&shade[2]<1)
near(Math.exp(-maxDepth),.75)
near(1-Math.exp(-.1),.095,.001)
near(1-Math.exp(-.3),.259,.001)
sheets.update(Array(6).fill({...wheel,c:1,s:0}))
assert.ok(dustSpan.value.every(s=>s.w===0))
sheets.update([])
assert.equal(dustCount.value,0)

const direction=lunarSky(plan.utc),vehicle=dustSheets(direction,futureGround)
const dust=curtain(direction,field),t=rideDuration()-58
const wheels=emitters({...traffic(t),car:rideCar(t)},plan.car)
assert.equal(wheels.length,6)
vehicle.update(wheels)
dust.update(t)
const {launch,expiry}=dust.root.geometry.attributes
assert.equal(launch.count,117000)
assert.ok(strands>=8&&strands<=20)
// Individual traces have no outlines. Magnification resolves fine
// cross-track detail. The area across a point stays within 1% of
// the previous integrated profile in every channel and pattern.
const traces=dust.root.material.uniforms.traces.value
assert.ok(traces.isDataArrayTexture&&traces.generateMipmaps)
const {data,depth,width:W,height:H}=traces.image
assert.equal(depth,patterns)
assert.deepEqual(grainTraces().image.data,data)
let across=0,along=0
const area=Math.PI/(12*Math.sqrt(3.2))
for(let layer=0;layer<depth;layer++)for(let k=0;k<4;k++){
 let total=0
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const p=4*((layer*H+j)*W+i)+k
  total+=data[p]
  if(!i||!j||i===W-1||j===H-1)assert.equal(data[p],0)
  else if(k===3){
   across+=Math.abs(data[p]-data[p-4])
   along+=Math.abs(data[p]-data[p-4*W])
  }
 }
 near(4*total/(255*W*H),area,area*.01)
}
assert.ok(across>3*along)
let low=0,visible=0
for(let i=0;i<launch.count;i++){
 const age=t-launch.getW(i)
 const up=launch.getZ(i)
 if(age<0||age>expiry.getX(i)||up>=2.25)continue
 visible++
 if(.022+up*up/(2*MOON.g)<=.3)low++
}
assert.ok(visible>1000&&low/visible>.9)
console.log('PASS dust', {reach,shade,packets:launch.count,visible,low})
