import assert from 'node:assert/strict'
import * as T from 'three'
import {beacons,beaconWing} from '../src/future-depot.mjs'
import {scattering} from '../src/future-scatter.mjs'
import {speed} from '../src/future-ride.mjs'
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

// In a 1,280 m depth interval the packed depth of an obstruction
// 85 m away is 0.06640625 closer. Its disc spans about 79 cm.
const origin=new T.Matrix4().makeScale(1/32,1/18,1/1280).setPosition(.5,.5,.5)
const uniforms={grainLocal:{value:origin},grainBias:{value:.004/1280}}
const spray=scattering({x:1,y:0,z:0},{uniforms,refresh(){}})
const camera={position:new T.Vector3(),near:.055,far:13000}
const src={width:960,height:540}
const wheel={x:0,y:1.075,z:0,c:1,s:0,side:1,source:'car',v:speed}
spray.launch(0,0,[wheel],{car:{s:40}})
spray.update(.25,()=>0)
const passes=[]
const renderer={
 getClearColor(){},getClearAlpha(){return 1},setClearColor(){},clear(){},
 setRenderTarget(rt){this.rt=rt},
 render(o){passes.push([this.rt,o.material.uniforms])}
}
spray.draw(renderer,camera,src)
assert.equal(passes.length,3)
const [[disc,u],[dust,cloud],[final]]=passes
assert.equal(final,src)
assert.equal(cloud.penumbra.value,disc.texture)
near(2*SUN_RADIUS,Math.PI*.5332/180)
near(2*Math.tan(SUN_RADIUS)*.06640625*u.extent.value,.791,1e-3)
near(u.pitch.value.x*32*disc.width,16)
near(u.pitch.value.y*18*disc.height,16)
assert.equal(dust.width,240)
assert.equal(dust.height,135)
assert.deepEqual(u.slice.value.toArray(),[.5,.5,.5])
// The same live volume outside the near zone skips the integration.
passes.length=0
camera.position.z=12
spray.draw(renderer,camera,src)
assert.equal(passes.length,2)
assert.equal(cloud.extent.value,0)
console.log('PASS beacon energy and airborne solar disc integration')
