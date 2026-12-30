import assert from 'node:assert/strict'
import * as T from 'three'
import {beacons,beaconWing,pointSigma} from '../src/future-depot.mjs'
import {curtain} from '../src/future-scatter.mjs'
import {dustOcclusion} from '../src/future-dust.mjs'
import {rideDuration,rideCar,traffic} from '../src/future-ride.mjs'
import {SUN_RADIUS} from '../src/physics.mjs'

const near=(x,y,eps=1e-8)=>assert.ok(Math.abs(x-y)<eps,[x,y])
// Integrate the light intercepted by the square point primitive.
// A separable Gaussian needs just two identical one-dimensional sums.
function wing(half,peak){
 const dx=1/4096
 let sum=0
 for(let i=-half/dx;i<half/dx;i++)sum+=dx*Math.exp(-6*((i+.5)*dx)**2)
 return peak*sum*sum
}
near(wing(1,.035),wing(2,beaconWing),1e-10)
assert.ok(beaconWing*Math.exp(-24)<2e-12)
const root=new T.Group()
beacons(root,[[0,0,0]],0xffffff,14)
const m=root.children[0].material
assert.ok(m.fragmentShader.includes(String(beaconWing)))
assert.equal(m.depthWrite,false)
for(const isPresenting of [false,true,false]){
 m.onBeforeRender({xr:{isPresenting}})
 assert.equal(m.uniforms.eyePoint.value,isPresenting)
}
// Sweep a point diagonally across the pixel grid. Compare the sampled
// power at all phases to the continuous integral pi*d²/(4*a).
for(const [d,a] of [[2,61],[2,212],[12,212],[12,24],[32,212]]){
 const ratio=Math.min(1,d*d/(8*a*pointSigma**2))
 for(let j=0;j<=16;j++){
  let sum=0
  for(let i=-16;i<=16;i++){
   const x=i-j/16
   if(Math.abs(x)<Math.max(6,d)/2)sum+=Math.exp(-4*a*ratio*x*x/(d*d))
  }
  near(sum*sum*ratio/(Math.PI*d*d/(4*a)),1,.004)
 }
}

// In a 1,280 m depth interval the packed depth of an obstruction
// 85 m away is 0.06640625 closer. Its disc spans about 79 cm.
near(2*SUN_RADIUS,Math.PI*.5332/180)
near(2*Math.tan(SUN_RADIUS)*.06640625*1280,.791,1e-3)

// Intercept the real optical-depth pass. The occupied target, colour,
// alpha and headset state must survive the offscreen sun projection.
const src={width:960,height:540},passes=[]
const renderer={
 xr:{enabled:true},rt:src,color:new T.Color(0x464944),alpha:.42,
 getRenderTarget(){return this.rt},
 getClearColor(dst){return dst.copy(this.color)},
 getClearAlpha(){return this.alpha},
 setClearColor(rgb,a){this.color.set(rgb);this.alpha=a},
 setRenderTarget(rt){this.rt=rt},
 clear(){assert.equal(this.alpha,0);assert.equal(this.color.getHex(),0)},
 render(o){
  assert.equal(this.xr.enabled,false)
  passes.push({rt:this.rt,material:o.material,n:o.geometry.drawRange.count})
 }
}
const direction=new T.Vector3(1,0,0)
const screen=dustOcclusion(direction,renderer),spray=curtain(direction,undefined,screen)
const frame={car:rideCar(50),...traffic(50)}
spray.update(50,3,false,null,frame)
assert.equal(passes.length,1)
const [{rt,material,n}]=passes
const u=material.uniforms,visible=spray.root.material.uniforms
assert.equal(rt.texture,visible.dustTau.value)
assert.equal(rt.depthBuffer,false)
assert.equal(rt.texture.type,T.HalfFloatType)
assert.ok(!material.depthWrite&&!material.depthTest)
assert.equal(material.blendSrc,T.OneFactor)
assert.equal(material.blendDst,T.OneFactor)
assert.equal(material.blendEquation,T.AddEquation)
assert.equal(renderer.rt,src)
assert.equal(renderer.xr.enabled,true)
near(renderer.alpha,.42)
assert.equal(renderer.color.getHex(),0x464944)
for(const uniform of ['now','grainShare','grainHand','dustBasis','dustOrigin'])
 assert.equal(u[uniform],visible[uniform])
const count=visible.grainSlots.value,stride=count/n
assert.ok(Number.isInteger(stride)&&n>0&&n<=count)
assert.equal(u.dustCount.value,2)
for(const [i,p] of [frame.car,frame.lead].entries()){
 const d=new T.Vector3(p.x,p.y,p.z).sub(u.dustOrigin.value[i])
 near(d.x*Math.cos(p.yaw)+d.y*Math.sin(p.yaw),5)
 near(d.z,-.35)
}
// A square metre should cover the same number of texels on either
// axis. The two vehicles occupy independent halves of the map.
near(rt.width/32,rt.height/(2*8))
const density=rt.width/32*rt.height/(2*8)
const gain=Number(material.vertexShader.match(/opacity=layer\*\(area\*([\d.]+)\)/)[1])
near(gain,stride*density)
const project=p=>new T.Vector3(...p).applyMatrix3(u.dustBasis.value)
assert.deepEqual(project([4,2,3]).toArray(),[2,3,4])
// The tent distributes a moving sub-texel sample to neighbouring cells.
// Integrate over all affected pixels at 1024 offsets and recover area.
for(let i=0;i<32;i++)for(let j=0;j<32;j++){
 let sum=0
 for(let y=-1;y<=1;y++)for(let x=-1;x<=1;x++)
  sum+=Math.max(0,1-Math.abs(x-i/32))*Math.max(0,1-Math.abs(y-j/32))
 near(sum*gain/(density*stride),1)
}
// Independent Beer-Lambert integral over four 8 m depth intervals,
// for a receiver before, inside and beyond the shadowing dust.
const layers=[.016,.01,.024,.05]
const transmission=x=>Math.exp(-layers.reduce((sum,tau,i)=>{
 const from=8*i-16,to=from+8
 return sum+tau*Math.max(0,to-Math.max(x,from))/8
},0))
near(transmission(-24),Math.exp(-.1))
near(transmission(4),Math.exp(-.062))
near(transmission(20),1)
assert.ok(spray.root.material.vertexShader.includes('packetSun(p,fine&&grainBranches>1?radiusM:0.)*dustTransmission(p)'))
assert.ok(screen.receive.includes('exp(-dustPath(p,0)-dustPath(p,1))'))
// Nine bilinear taps reproduce a separable 5 x 5 binomial blur.
// Constant depth and the centroid of an isolated peak must be retained.
const [,pitch]=screen.receive.match(/h=([\d.]+)\/vec2\(textureSize/).map(Number)
const [,centre,side,corner,divisor]=screen.receive.match(/tau=\(([\d.]+)\*textureLod.*\+([\d.]+)\*side\+([\d.]+)\*outer\)\/([\d.]+)/).map(Number)
const kernel=[1,4,6,4,1]
let sum=0,xMean=0,yMean=0
for(let x=-2;x<=2;x++)for(let y=-2;y<=2;y++){
 let w=0
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const weight=i&&j?corner:i||j?side:centre
  w+=weight*Math.max(0,1-Math.abs(x-i*pitch))*Math.max(0,1-Math.abs(y-j*pitch))/divisor
 }
 near(w,kernel[x+2]*kernel[y+2]/256)
 sum+=w;xMean+=x*w;yMean+=y*w
}
near(sum,1);near(xMean,0);near(yMean,0)
spray.update(rideDuration()+20)
assert.equal(passes.length,1)
assert.equal(u.dustCount.value,0)
console.log('PASS beacon energy, grain shadow projection and optical-depth conservation')
