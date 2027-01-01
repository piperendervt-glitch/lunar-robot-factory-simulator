import assert from 'node:assert/strict'
import {AmbientLight,DirectionalLight,HemisphereLight,PerspectiveCamera,PMREMGenerator,Scene,Vector3} from 'three'
import {photoSky} from '../src/photo-sky.mjs'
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
const bank=new DirectionalLight(0xffffff,0)
const apply=flightLight(sun,sky,bounce,camera,bank)
const run=(s,film=true)=>{
 const f=flightFrame(s)
 const up=new Vector3(...f.up),light=new Vector3(...f.sunlight)
 apply(film,f,up,light,f.body==='earth'?Math.exp(-f.altitude/18000):0,0)
 return f
}
run(1,false)
assert.equal(camera.userData.flightLimit,undefined)
const pad=run(1)
assert.ok(bank.visible&&bank.intensity>0)
assert.ok(Math.abs(new Vector3(...pad.up).dot(sun.position.clone().normalize())-Math.sin(Math.PI/15))<.002)
run(1,false)
assert.ok(!bank.visible&&bank.intensity===0)
for(let s=0;s<=72;s+=.125){
 run(s)
 assert.ok(sun.intensity>0&&Number.isFinite(sun.intensity))
 assert.ok(Math.abs(sun.position.distanceTo(sun.target.position)-160)<1e-5)
 assert.ok(camera.userData.flightLimit>0&&camera.userData.flightLimit<4)
 assert.equal(bounce.intensity,0)
 assert.ok(sun.shadow.camera.projectionMatrix.elements.every(Number.isFinite))
}
run(58.57)
assert.equal(bank.intensity,0)
const fairing=run(27.68)
assert.equal(bank.intensity,0)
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
// A solid background makes r180 link and dispose an extra shader on
// every probe refresh. Switching between flight and surface probes
// must reuse the opaque texture and restore the visible scene.
const visible=new Scene(),lighting=photoSky({xr:{isPresenting:false},compile(){}})
const settings={localSky:true,cinematic:true,photoFinish:true}
const captures=[],fromScene=PMREMGenerator.prototype.fromScene
try{
 PMREMGenerator.prototype.fromScene=function(probe){
  captures.push(probe.background)
  return {texture:probe.background,dispose(){}}
 }
 for(const src of [{f:pad},{site:dir,sun:dir,intensity:1},{f:departure}]){
  lighting.withMap(visible,settings,src,()=>assert.equal(visible.environment,captures[0]))
  assert.equal(visible.environment,null)
 }
 assert.equal(captures.length,3)
 assert.ok(captures[0].isDataTexture&&captures[0].version>0)
 assert.ok(captures.every(t=>t===captures[0]))
}finally{
 PMREMGenerator.prototype.fromScene=fromScene
}
console.log('PASS flight shadow range, eclipses, sunlit flight, telephoto and exposure reset')
