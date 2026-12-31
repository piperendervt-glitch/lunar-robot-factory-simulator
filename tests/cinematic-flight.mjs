import assert from 'node:assert/strict'
import {AmbientLight,DirectionalLight,HemisphereLight,PerspectiveCamera,Vector3} from 'three'
import {skyBracket} from '../src/flight-view.mjs'
import {flightFrame} from '../src/opening.mjs'
import {flightLight,lensScale,sunFraction} from '../src/cinematic-flight.mjs'

const dir=new Vector3(1,0,0)
assert.equal(sunFraction([2,0,0],1,dir),0)
assert.equal(sunFraction([-2,0,0],1,dir),1)
// A unit disc at two radii subtends 30 degrees. Half at the limb.
assert.ok(Math.abs(sunFraction([Math.sqrt(3),1,0],1,dir)-.5)<1e-10)
assert.equal(skyBracket(0,0,1,0,1),1)
assert.equal(skyBracket(0,2,1,0),2**15)
assert.ok(skyBracket(0,2,1,0,1)>skyBracket(0,2,1,0))
assert.equal(lensScale(37),1)
assert.equal(lensScale(55),1)
assert.ok(100*lensScale(5)<15)

const sun=new DirectionalLight(0xfff3e4),sky=new HemisphereLight(0xb8dfff,0xc9deff)
const bounce=new AmbientLight(),camera=new PerspectiveCamera()
const apply=flightLight(sun,sky,bounce,camera)
const run=(s,film=true)=>{
 const f=flightFrame(s)
 const up=new Vector3(...f.up),light=new Vector3(...f.sunlight)
 apply(film,f,up,light,f.body==='earth'?Math.exp(-f.altitude/18000):0,0)
 return f
}
run(1,false)
assert.equal(camera.userData.flightLimit,undefined)
for(let s=0;s<=72;s+=.125){
 run(s)
 assert.ok(sun.intensity>0&&Number.isFinite(sun.intensity))
 assert.ok(Math.abs(sun.position.distanceTo(sun.target.position)-160)<1e-5)
 assert.ok(camera.userData.flightLimit>0&&camera.userData.flightLimit<4)
 assert.equal(bounce.intensity,0)
 assert.ok(sun.shadow.camera.projectionMatrix.elements.every(Number.isFinite))
}
const fairing=run(27.68)
assert.ok(sun.position.angleTo(new Vector3(...fairing.moon))<1e-6)
assert.equal(sun.shadow.camera.right,33)
const departure=run(47.9153)
assert.ok(sun.position.angleTo(new Vector3(...departure.sunlight))<1e-6)
const backlit=camera.userData.flightLimit
run(52.3)
assert.ok(camera.userData.flightLimit<backlit)
assert.equal(sun.shadow.camera.right,12)
run(52.3,false)
assert.equal(camera.userData.flightLimit,undefined)
assert.equal(sun.shadow.camera.right,64)
assert.equal(sun.shadow.normalBias,.032)
assert.equal(sun.shadow.bias,-.00016)
assert.equal(sun.color.getHex(),0xfff3e4)
assert.equal(sky.groundColor.getHex(),0xc9deff)
console.log('PASS flight shadow range, eclipses, sunlit flight, telephoto and exposure reset')
