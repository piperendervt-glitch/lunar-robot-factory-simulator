import assert from 'node:assert/strict'
import {ShaderLib,Vector3} from 'three'
import {solarShader} from '../src/shadows.mjs'
import {wearerReceiver} from '../src/wearer-shadow.mjs'
import {cabLight,cabWidth,cabHeight,cabPitch} from '../src/future-cab-light.mjs'
import {plan,rideAt} from '../src/future-plan.mjs'
import {localFrame,suspension} from '../src/future-suspension.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {seenUtc,setSeen} from '../src/future-date.mjs'
import {signLayout} from '../src/future-signs.mjs'
import {roomFunctions,workshopFunctions,vesselFunctions} from '../src/future-room-light.mjs'
import {chamber} from '../src/future-print.mjs'
import {excursionDesk} from '../src/future-ui.mjs'
import {crewAt,dutyPeriod} from '../src/future-walk.mjs'
import {travel,leadPosition,rideDuration} from '../src/future-ride.mjs'

for(const code of [roomFunctions,workshopFunctions]){
 assert.ok(code.includes('float hallOpening(')&&code.includes('vec4 indoorLight('))
}
assert.ok(roomFunctions.includes('void lockPaths(')&&!workshopFunctions.includes('void lockPaths('))
assert.ok(roomFunctions.startsWith(vesselFunctions)&&!vesselFunctions.includes('vec4 indoorLight('))

// Check the composed shaders. Each receiver may need both ordinary
// windows, but each window must only be expanded once. The road also
// installs the wearable shadow and the vehicle mask around the filter.
const beam=new Vector3().copy(lunarSky(plan.utc)),cab=cabLight({},beam)
for(const mode of ['road','cab','suit','wall']){
 const sh={...ShaderLib.standard,uniforms:{}}
 solarShader(sh,mode==='road')
 if(mode==='road'||mode==='suit')wearerReceiver(sh,mode==='suit')
 if(mode==='cab'||mode==='road')cab.bind(sh,mode==='road')
 const src=sh.fragmentShader
 assert.equal((src.match(/solarWindow\(directionalShadowMap/g)||[]).length,2)
 assert.equal((src.match(/solarDisc\(tex,p,size,radius\)/g)||[]).length,1)
 if(mode==='road'||mode==='suit'){
  assert.equal((src.match(/worldVisibility\(\)/g)||[]).length,3) // declaration, call, definition
 }
 if(mode==='cab'){
  assert.equal((src.match(/cabDisc\(p,face\)/g)||[]).length,1)
  assert.equal((src.match(/cabEdge\(r,gap,/g)||[]).length,1)
 }
 const [contact,cubic,disc,pairs]=sh.uniforms.sunSamples.value
 assert.deepEqual([3*contact,4*cubic,disc,2*4*pairs],[9,16,6,64])
 assert.deepEqual([3*pairs,2*4*pairs],[24,64]) // passenger return and road aperture
}

// SIGN_BACK belongs only to the stationary timetable. Check the whole
// route including the extra 18 m of the leading car. The cabinet,
// light hood, posts and shoes fit inside +/-0.36 m by +/-2.06 m.
const board=signLayout(plan).find(b=>b.key==='board')
const pad=plan.pads[plan.lander.pad]
assert.ok(Math.hypot(board.x-pad.x,board.y-pad.y)>63)
assert.ok(Math.abs(board.y-plan.airlock.y)>7)
assert.ok(Math.abs(board.y-plan.factory.y)>101)
assert.ok(Math.abs(board.y-plan.hall.y)>56)
const across=Math.hypot(cabWidth*cabPitch/2-.05,cabHeight*cabPitch/2-.05)
const reachX=3*Math.abs(beam.x)+across*Math.hypot(beam.y,beam.z)
const half=.36*Math.abs(Math.cos(board.yaw))+(.06+board.w/2)*Math.abs(Math.sin(board.yaw))
let gap=Infinity
for(let s=0;s<=plan.route.at(-1).s+18;s+=.1){
 const p=rideAt(s)
 if(Math.hypot(p.x-board.x,p.y-board.y)>10&&s<plan.route.at(-1).s)continue
 const centre=localFrame(suspension(s,false))(.06,0,1.45)
 if(Math.abs(centre.y-board.y)<7)gap=Math.min(gap,Math.abs(board.x-centre.x)-half-reachX)
}
assert.ok(Number.isFinite(gap)&&gap>.2)

// Neither the cab nor the pressure vessel can illuminate the fired
// floors and printed shells. Bound the entire line between route knots
// by its axis-aligned rectangle, not just the two sampled end points.
const blocks=[plan.hall,plan.factory,plan.store,...plan.homes,...plan.greenhouses,
 ...plan.hubs.map(p=>({...p,...chamber}))]
let clearance=Infinity
for(const p of blocks){
 const x=(p.width??2*p.radius)/2,y=p.length/2
 const lock=plan.airlock
 assert.ok(Math.abs(p.x-lock.x)>x+12||Math.abs(p.y-lock.y)>y+6)
 for(let i=1;i<plan.route.length;i++){
  const a=plan.route[i-1],b=plan.route[i]
  const dx=Math.max(0,Math.min(a.x,b.x)-p.x-x,p.x-x-Math.max(a.x,b.x))
  const dy=Math.max(0,Math.min(a.y,b.y)-p.y-y,p.y-y-Math.max(a.y,b.y))
  clearance=Math.min(clearance,Math.hypot(dx,dy))
 }
}
assert.ok(clearance>Math.hypot(3,across)+4)
// The riders can only see these lights from outside. Bound the hall
// apron and the works' widest volume, allowing 4 m for the occupants.
for(const p of [plan.airlock,...plan.route]){
 assert.ok(Math.abs(p.x-plan.factory.x)>39||Math.abs(p.y-plan.factory.y)>102)
 assert.ok(Math.abs(p.x-plan.hall.x)>25||Math.abs(p.y-plan.hall.y)>57)
}
const road={...ShaderLib.standard,uniforms:{},defines:{TOUR_POINT_SUN:1}}
solarShader(road,true)
cab.bind(road,true)
assert.ok(!road.fragmentShader.includes('vec3 roadMask(')&&road.uniforms.cabDepth)
console.log('PASS solar filters, timetable and workshop clearance (m)',gap,clearance)

// The footpath crosses the road in plan, but the occupants never meet
// a pedestrian in the moving cab volume. Include the entire roster once
// the convoy is parked. Even with a 2 m suit envelope and 1 m between
// samples the closest approach is well clear of the projection.
let passing=Infinity
for(let t=0;t<rideDuration()+dutyPeriod;t+=.1){
 const crew=crewAt(plan,t-rideDuration())
 for(const p of crew)assert.ok(Math.abs(p.y-plan.airlock.y)>8)
 for(const s of [travel(t),leadPosition(t)]){
  const q=localFrame(suspension(s,false))(.06,0,1.45)
  for(const p of crew)passing=Math.min(passing,Math.hypot(p.x-q.x,p.y-q.y))
 }
}
assert.ok(passing>Math.hypot(3,across)+3)
console.log('PASS clearance between suited pedestrians and both cabs (m)',passing)

// Exercise the real card's generator, replacing the browser and the
// renderer only. A cold screen entry must never compile the entire
// headset scene too. A ready cabin and actual XR retain their paths.
const output={style:{},remove(){this.shown=false}}
const globals={__QA__:false,window:{addEventListener(){}},document:{getElementById:()=>({}),
 createElement:()=>output,body:{append(o){o.shown=true}}},
 requestAnimationFrame:callback=>queueMicrotask(()=>callback(0))}
const saved=Object.keys(globals).map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
// Opening the card also selects the ride day for the tracking arrays.
const previousDay=seenUtc()
try{
 Object.assign(globalThis,globals)
 for(const path of ['cold','ready','vr']){
  const calls=[]
  const view={
   preload(){},
   *prepare(u,g,entry){
    calls.push(u.graphics.tourVR?'cab':'screen')
    entry?.()
    yield
    if(u.cabinPreview)yield
   },
   *screenPrograms(){calls.push('link');yield},
   draw(u){calls.push(u.graphics.tourVR?'preview':u.graphics.level)}
  }
  const stage={excursion:()=>view}
  const enter=({prepare})=>{stage.xr=true;return prepare(()=>true)}
  const desk=excursionDesk({D:s=>s},stage,{},()=>{},()=>{},()=>({density:3,level:'photoreal',scale:100}),null,enter)
  await desk.action()
  if(path==='ready')for(let i=0;i<3;i++)desk.tick(.016)
  await desk.action(path==='vr'?'vr':'flat')
  assert.ok(desk.entered)
  if(path==='cold'){
   assert.ok(output.shown&&output.textContent.includes('Preparing'))
   const start=desk.state.time
   desk.key({code:'ArrowRight',preventDefault(){}})
   desk.tick(.016)
   assert.equal(desk.state.time,start)
   desk.tick(.016)
   assert.ok(!output.shown&&desk.state.time>start)
  }else desk.tick(.016)
  assert.deepEqual(calls,path==='cold'?['screen','photoreal','photoreal','photoreal']:
   path==='ready'?['cab','link','preview','photoreal']:['preview'])
  desk.stop()
 }
}finally{
 setSeen(previousDay)
 for(const [key,d] of saved)if(d)Object.defineProperty(globalThis,key,d)
 else delete globalThis[key]
}
console.log('PASS cold screen, ready cabin and headset preparation')
