import assert from 'node:assert/strict'
import {init,plan,command,advanceTicks} from '../src/sim.mjs'
import {fieldLaunch} from '../src/field.mjs'
import {ATLAS,surveyed} from '../src/lola.mjs'
import {atlasPlaces,chartFrame,polarIndex,relief} from '../src/atlas-terrain.mjs'
import {atlasSymbols} from '../src/atlas.mjs'
import {routeReason,groundObservation} from '../src/atlas-route.mjs'
import {inspector} from '../src/dispatch-ui.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {presets} from '../src/manifest.mjs'
import {landerWall} from '../src/traverse.mjs'
import {townQuote} from '../src/town.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {ground,terrainNodes,ICE_BASIN} from '../src/terrain.mjs'
import {groundTemperature,terrainLight} from '../src/physics.mjs'

const en=(a,b)=>a
const w=fieldLaunch(init()),r=w.rovers[0]
const places=atlasPlaces(w,en)
const ridge=places.find(p=>p.icon==='sun')
assert.equal(ATLAS.light[polarIndex(ridge.x,ridge.y)],Math.max(...ATLAS.light))
assert.equal(ATLAS.psr[polarIndex(ICE_BASIN.x,ICE_BASIN.y)],1)
const inlet={id:'hopper',name:'Hopper',x:-2.7,y:-1.54}
const symbols=atlasSymbols(w,[inlet],en)
const pad=symbols.find(s=>s.obj?.id==='port')
const vehicle=symbols.find(s=>s.icon==='rover')
const funnel=symbols.find(s=>s.icon==='hopper')
for(const [width,height,span,angle] of [[216,150,16,r.a-Math.PI/2],[1180,500,1440,0]]){
 const chart=chartFrame({x:r.x,y:r.y,angle,span},width,height)
 for(const [symbol,p] of [[vehicle,r],[funnel,inlet],[pad,w.port],[symbols.find(s=>s.x===ICE_BASIN.x),ICE_BASIN]]){
  const {x,y}=chart.metres(...chart.pixel(symbol))
  assert.ok(Math.hypot(x-p.x,y-p.y)<1e-8)
 }
}
assert.equal(vehicle.angle,r.a)
assert.deepEqual(funnel.obj,{kind:'equipment',id:'hopper'})
const far={x:0,y:-12500},near={x:0,y:-5}
const radioPoint=groundObservation(w,near,true)
assert.equal(radioPoint.visible,true)
assert.equal(groundObservation(w,far,true).visible,false)
assert.deepEqual(groundObservation(w,{x:20000,y:0},true),{outside:true})
const cold=groundObservation(w,ICE_BASIN,true)
assert.equal(cold.light,0)
assert.ok(cold.ice>0&&cold.kelvin<80&&cold.shadow)
assert.equal(cold.z,ground(ICE_BASIN.x,ICE_BASIN.y,w))
const report=earthDisplay(init({...presets.standard,realism:{preset:'realistic'}}))
assert.deepEqual(groundObservation(report,ICE_BASIN,true),{unknown:true})
for(const ja of [false,true]){
 const D=(a,b)=>ja?b:a
 const inspect=(world,p)=>inspector(world,{kind:'ground',...p},{ja,D,button:()=>''})
 const data=inspect(w,far),blocked=inspect(report,far)
 assert.ok(data.includes(D('Surface temperature','地表温度')))
 assert.ok(data.includes(D('Terrain blocks signal','地形が遮ります')))
 assert.ok(inspect(w,near).includes(D('Clear','通ります')))
 assert.ok(blocked.includes(D('No local surface readings','詳しい観測値は届いていません')))
 assert.doesNotMatch(blocked,/ K|%|Terrain blocks|地形が遮ります/)
}
const color=sun=>{
 const pixels=new Uint8ClampedArray(4*32*32)
 for(const _ of relief({...w,sun},{x:0,y:0,n:32,span:28},pixels)){}
 return pixels
}
const day=color({vis:1}),dark=color({vis:0})
assert.notDeepEqual(day,dark)
assert.ok(new Set(day).size>50)
const hull={x:-4,y:0},edge={x:12500,y:12500}
for(const [p,text] of [[hull,/lander/],[edge,/Outside/]]){
 assert.equal(plan(w,r,p),null)
 assert.match(routeReason(w,r,p)[0],text)
 assert.equal(command(w,'target',[0,'point',null,p],0),'blocked')
 assert.equal(r.goal,null)
}
for(const p of [{x:12500,y:0},{x:0,y:-12500},{x:0,y:5000}]){
 const path=plan(w,r,p)
 assert.deepEqual(path.at(-1),p)
 for(const a of path)assert.ok(surveyed(a.x,a.y)&&!landerWall(a.x,a.y))
}
// Installation uses the existing bill of materials, not a southern
// coordinate cut-off. Nothing is built for free.
assert.equal(townQuote(w,{kind:'base',x:-1,y:650}).err,'stock')
assert.equal(lineQuote(w,'road',[{x:-1,y:650},{x:1,y:650}]).err,'metal')
for(const p of [{x:-3,y:12},{x:-1,y:650},ICE_BASIN]){
 const base=fieldLaunch(init()),rover=base.rovers[0]
 assert.equal(command(base,'target',[0,'point',null,{x:p.x,y:p.y}],0),'')
 assert.ok(rover.path.length>0)
 advanceTicks(base,30000,undefined,()=>{
  assert.ok(!landerWall(rover.x,rover.y))
  return !rover.goal
 })
 assert.ok(!rover.stalled&&Math.hypot(rover.x-p.x,rover.y-p.y)<.08)
 if(p===ICE_BASIN){
  assert.equal(terrainLight(base.sun,p.x,p.y,ground(p.x,p.y,base),base),0)
  assert.ok(groundTemperature(base.sun,p.x,p.y,base)<80)
  assert.equal(command(base,'operate',[0,'cut'],0),'')
  advanceTicks(base,300,undefined,()=>rover.load>=25)
  assert.ok(rover.ice>0&&rover.load>=25)
  assert.ok([...terrainNodes(base)].some(([x,y,z])=>Math.hypot(x-p.x,y-p.y)<3&&z<0))
 }
}
console.log('PASS map positions, relief, measured limits, hull detour, northern travel, remote construction and in-shadow ice excavation')
