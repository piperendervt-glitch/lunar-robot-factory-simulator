import assert from 'node:assert/strict'
import {Group,Vector3} from 'three'
import {atlasUV,globeAtlas,mapWidth,mapHeight,rangeLongitude} from '../src/globes.mjs'
import {flightFrame} from '../src/opening.mjs'
import {splitPulse,launchLights} from '../src/launcher.mjs'
import {earthRotation,skyBracket} from '../src/flight-view.mjs'
import {sensor} from '../src/sensor.mjs'

const map=globeAtlas()
assert.deepEqual(globeAtlas(),map)
const sample=(lon,lat,layer=0)=>{
 const [u,v]=atlasUV(lon,lat)
 return map[4*(Math.floor(v*mapHeight)*mapWidth+Math.floor(u*mapWidth))+layer]
}
for(const land of [[-100,42],[23,5],[-55,-11],[91,47],[137,-27],[0,-80],[-44,75]])
 assert.equal(sample(...land),255,'continental interior '+land)
for(const sea of [[rangeLongitude,0],[-147,-42],[77,-18],[-42,34]])
 assert.equal(sample(...sea),0,'open sea '+sea)
for(const city of [[139,36],[2,49],[-74,41]])assert.ok(sample(...city,1)>220)
for(const mare of [[-16,33],[-41,12],[18,28],[56,17]])assert.equal(sample(...mare,2),255)
for(const highlands of [[155,0],[0,-63],[18,-82]])assert.equal(sample(...highlands,2),0)
for(const plan of [{tier:'medium',landed:1280},{tier:'large',landed:1689},{tier:'heavy',landed:4191}]){
 const at=t=>flightFrame(t,0,plan),pad=at(0)
 const elevation=Math.asin(new Vector3(...pad.sunlight).dot(new Vector3(...pad.up)))*180/Math.PI
 assert.ok(elevation< -65,'night pad, '+plan.tier+' '+elevation)
 for(const s of [0,1.6,3.49,3.5]){
  const frame=at(s)
  assert.ok(Math.abs(frame.theta-earthRotation(frame.time)-rangeLongitude*Math.PI/180)<1e-12,'range fixed to the ocean during countdown')
 }
 for(const [phase,speed,before,during,after] of [['firstGap',2,20.5,20.9,21.5],['upperGap',1.2,42.5,42.84,43.5]]){
  assert.equal(splitPulse(at(before)[phase],speed),false)
  assert.equal(splitPulse(at(during)[phase],speed),true)
  assert.equal(splitPulse(at(after)[phase],speed),false)
 }
}
assert.ok(skyBracket(.25,2,1,0)<skyBracket(0,2,1,0))
assert.ok(skyBracket(0,1.1,1,0)<skyBracket(0,2,1,0))
// No change of shader variants while the pad and booster leave frame.
const scene=new Group(),pad=new Group(),first=new Group()
const {lights,update}=launchLights(pad,first)
scene.add(pad,first,lights)
first.position.set(1,2,3)
for(const [onPad,engine,active] of [[true,0,2],[true,1,3],[false,1,1],[false,2,0],[true,0,2]]){
 pad.visible=onPad
 first.visible=engine!==2
 update(engine,0)
 const sources=[]
 scene.traverseVisible(o=>{if(o.isLight)sources.push(o)})
 assert.equal(sources.length,3)
 assert.equal(sources.filter(o=>o.intensity>0).length,active)
 if(engine===1)assert.deepEqual(sources.find(o=>o.isPointLight).position.toArray(),[1,2,1.7])
}
// Preparing the title should select the flight render target, avoid
// compiling hidden branches, and leave the caller's framebuffer alone.
const title={}
let output=title,calls=0
const detector=sensor({
 getRenderTarget:()=>output,setRenderTarget:t=>{output=t},
 compile(batch,cam,world){
  calls++
  assert.equal(world,scene)
  assert.notEqual(output,title)
  assert.equal(batch.children.length,pad.visible?1:0)
  if(pad.visible)assert.equal(batch.children[0].material,pad.children[0].material)
 }
})
for(const shown of [true,false]){
 pad.visible=shown
 detector.prime(scene,{})
 assert.equal(output,title)
 assert.equal(pad.children[0].parent,pad)
}
assert.equal(calls,2)
console.log('PASS  Approximate coasts, settlements and maria, night launch, separation motors, stable light count, precompilation and solar glare')
