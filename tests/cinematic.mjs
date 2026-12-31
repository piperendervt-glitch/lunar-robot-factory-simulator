import assert from 'node:assert/strict'
import {preset,manualLevels,profiles,preferences,chooseProfile,graphicsPanel,startPicture} from '../src/graphics.mjs'
import {departure} from '../src/departure.mjs'
import {cinematicDay,cinematicFov,lookoutStart} from '../src/cinematic.mjs'
import {cinematicHeight} from '../src/cinematic-soil.mjs'
import {lunarRoofGlint} from '../src/cinematic-metal-roof.mjs'
import {seenUtc,rideDay,daylightAt} from '../src/future-date.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {sunSurvey} from '../src/future-ground-sun.mjs'
import {trialGround} from '../src/trial-ground.mjs'
import {trialState} from '../src/trial.mjs'
import {moonWalk} from '../src/trial-walk.mjs'
import {tourMotion} from '../src/future-motion.mjs'
import * as T from 'three'

const visit=preset('cinematic')
assert.ok(visit.cinematic&&visit.filmTone&&visit.bloom&&!visit.rayTracing)
assert.equal(visit.scale,100)
for(const level of manualLevels)assert.ok(!preset(level).cinematic)
assert.ok(profiles.includes('cinematic'))
assert.deepEqual(preferences(JSON.parse(JSON.stringify(visit))),visit)
for(const filmTone of [true,false]){
 const g=chooseProfile({...preset('medium'),filmTone},visit)
 assert.equal(g.filmTone,true)
 const edited=preferences({...g,preset:'custom',scale:89,filmTone:false,bloom:false})
 assert.ok(edited.cinematic&&!edited.filmTone&&!edited.bloom&&edited.scale===89)
 assert.equal(chooseProfile(edited,preset('medium')).filmTone,filmTone)
}
assert.equal(preferences({...visit,preset:'auto'}).cinematic,undefined)
assert.equal(preferences({...visit,preset:'photoreal'}).cinematic,undefined)
assert.ok(!preset('cinematic',true).cinematic)
for(const jp of [false,true]){
 const kit={D:(a,b)=>jp?b:a,button:(k,v)=>k+' '+v,ico:()=>''}
 const title=departure(false,kit)
 assert.ok(title.includes('liftoff')&&title.includes('homeQuality')&&title.includes(jp?'はじめから':'New game'))
 for(const page of ['visit','more']){
  const picture=startPicture(visit,kit.D)
  const screen=departure(false,{...kit,picture},[],[],page)
  assert.ok(screen.includes(picture)&&picture.includes(jp?'PC の画質':'PC graphics'))
  assert.match(picture,/<option value="cinematic" selected>/)
  assert.equal(picture.match(/ selected/g).length,1)
  for(const preset of ['auto',...profiles])assert.ok(picture.includes('value="'+preset+'"'))
 }
 assert.match(startPicture({...visit,preset:'custom'},kit.D),/value="custom" selected disabled/)
 const menu=graphicsPanel(visit,kit)
 assert.ok(menu.includes('gPreset:cinematic')&&menu.includes(jp?'シネマティック':'Cinematic'))
 const html=departure(false,{D:(a,b)=>jp?b:a,button:(k,v)=>k+' '+v,ico:()=>''},[],[],'visit')
 assert.ok(html.includes(jp?'シネマティック':'Cinematic')&&html.includes('WASD'))
 for(const key of ['cinematic','trial','arrival','future'])assert.ok(html.includes(key+' '))
}
const before=seenUtc(),old=daylightAt(rideDay)
const day=cinematicDay(),{sky,direction}=day
assert.equal(seenUtc(),before)
assert.deepEqual(old,daylightAt(rideDay))
assert.deepEqual(direction,sky.earthSun)
assert.ok(Math.abs(Math.hypot(...direction)-1)<1e-9)
const {light,stop}=sunSurvey(day)
stop()
const deg=a=>a*180/Math.PI
assert.ok(Math.abs(deg(Math.atan2(light.u,light.v))-131)<1e-8)
assert.ok(Math.abs(deg(light.el)-20.5)<1e-8)
for(const aspect of [4/3,16/9,21/9])
 assert.ok(Math.abs(deg(Math.atan(Math.tan(cinematicFov(aspect)*Math.PI/360)*aspect))*2-125)<1e-7)
assert.ok(cinematicFov(.6)<112)
const state=trialState({lookout:true})
assert.equal(state.stage,'foot')
assert.ok(state.frame.stopped&&state.frame.door===1)
assert.deepEqual(state.take(),[])
assert.equal(trialState().stage,'lock')
const ground=trialGround(new Map()),support=(x,y,z)=>ground.support(x,y,z,cinematicHeight)
const walk=moonWalk({support,solid:()=>false,movers:()=>[]}),u={helmet:{}}
walk.put(u,lookoutStart)
const {x,y}=lookoutStart
assert.equal(walk.e.z,cinematicHeight(x,y,futureGround(x,y)))
for(let i=0;i<120;i++)walk.play(u,1/60,{keys:{x:0,y:-1}})
assert.ok(Math.hypot(walk.e.x-x,walk.e.y-y)>1)
assert.ok(state.board())
state.advance(5)
assert.equal(state.frame.leg,1)
assert.equal(state.stage,'seat')

const {mesh,near,far,update}=lunarRoofGlint(plan.hall)
assert.ok(far.index.count<near.index.count*.3)
for(const [distance,cut] of [[0,near],[410,near],[430,far],[400,far],[380,near]]){
 update(distance)
 assert.equal(mesh.geometry,cut)
}
mesh.geometry.dispose()
mesh.material.dispose()
// Sorting an uncullable motion proxy still needs a centre. Reusing the
// posed character's local sphere avoids a synchronous CPU skinning pass.
const cam=new T.PerspectiveCamera(75,1,.05,100),rig=new T.SkinnedMesh(new T.BoxGeometry(),new T.MeshBasicMaterial())
cam.userData.cinematic=true
rig.position.z=-3
rig.updateMatrixWorld()
rig.bind(new T.Skeleton([new T.Bone()]),new T.Matrix4())
rig.boundingSphere=new T.Sphere(new T.Vector3(),1.2)
let called=0
const velocity=tourMotion({setRenderTarget(){},render(scene){
 called++
 assert.equal(scene.children[0].boundingSphere,rig.boundingSphere)
}})
for(let frame=0;frame<2;frame++)velocity([rig],cam,{width:16,height:16},cam.projectionMatrix,[0,0])
assert.equal(called,1)
console.log('Cinematic desktop entry, Sun, lookout walk, transfer and roof detail OK')
