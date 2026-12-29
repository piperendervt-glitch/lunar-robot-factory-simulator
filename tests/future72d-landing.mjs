import assert from 'node:assert/strict'
import {atStation} from './helpers/station.mjs'
import * as T from 'three'
import {MOON} from '../src/physics.mjs'
import {filmDensity} from '../src/exposure.mjs'
import {frame as tracker} from '../src/park-view.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {flight,plumeLight} from '../src/future-flight.mjs'
import {rimLaunch} from '../src/future-field.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {sunGrid} from '../src/future-sun-grid.mjs'
import {rideDuration,yardZero,convoyStart} from '../src/future-ride.mjs'
import {trainAt} from '../src/future-rail.mjs'
import {signState} from '../src/future-sign-state.mjs'
import {setSeen} from '../src/future-date.mjs'
import {padMarkers,rimLight,taxiLight,landingFlood,luxStep} from '../src/future-lighting.mjs'

const {PI,abs,hypot}=Math
// An earlier test may have opened the ride, which has a day of its own.
setSeen(plan.utc)
const near=(a,b,t=1e-6)=>assert.ok(abs(a-b)<t,`${a} ≠ ${b}`)
const stamp=t=>new Date(Date.parse(plan.utc)+1000*t).toISOString().slice(11,16)
const at=t=>atStation().advance(t)
// 110 s convoy lead. The cargo ship passes 250 m 12 s before arrival
// at the stop. The return train heads back to the quarry after unloading.
for(const t of [-120,-88,-87,-13,-12,0,12,67.99,68,90,170,820,830,1900,2240]){
 const frame=at(t),board=signState(plan,frame),[train,road,pad]=board.rows
 const loco=trainAt(plan,t)[0],ship=flight(frame.elapsed-rideDuration()+12)
 assert.equal(board.clock,stamp(frame.elapsed))
 assert.equal(board.heavyMoving,frame.column.some(q=>q.v>0))
 assert.equal(road.status==='ON TIME',board.heavyMoving)
 assert.equal(road.time,stamp(convoyStart))
 assert.equal(train.status,loco.v?'ON TIME':'HOLD')
 if(loco.v)assert.equal(train.destination,loco.v>0?'WORKS':'QUARRY')
 assert.equal(board.landing,ship.speed>0&&ship.height<=250?3:0)
 assert.equal(pad.status==='LANDING',board.landing===3)
 if(board.landing)assert.equal(pad.time,stamp(frame.elapsed-ship.t+80))
}
const board=signState(plan,at(12))
assert.equal(board.clock,'23:47')
assert.deepEqual(board.rows.map(q=>q.time),['23:44','23:45','23:51'])
assert.equal(signState(plan,at(1900)).clock,'00:18')
assert.equal(signState(plan,at(1900)).rows[0].time,'00:18')
let watts=0
for(const p of plan.pads){
 const {rim,lane}=padMarkers(p,futureGround)
 assert.equal(rim.length,12)
 assert.equal(lane.length,20)
 for(const [x,y,z] of rim){near(hypot(x,y),75);near(z,4.3)}
 for(const [x,y,z] of lane){
  assert.ok(abs(x)-.26>plan.road.width/2&&abs(x)+.26<p.gate/2)
  near(z-.58,futureGround(x+p.x,y+p.y)-p.z)
 }
 watts+=rim.length*rimLight.watts+lane.length*taxiLight.watts
}
near(watts,9120)
near(PI*rimLight.cd*PI*.852*.49,15000)
near(PI*taxiLight.cd*PI*.28*.21,2400)

// At the centre all twelve groups have the same slant range.
// The middle and outer beams miss it by 12.13 and 44.22 degrees.
const p=plan.pads[plan.lander.pad],bank=landingFlood(p)
assert.equal(bank.poles.length,12)
assert.equal(bank.watts,384000)
assert.equal(watts+bank.watts,393120)
const d=hypot(63,13.5),axis=Math.atan(13.5/63)
const mid=Math.cos(Math.atan(13.5/30)-axis)**32
const outer=Math.cos(Math.atan(13.5/9)-axis)**32
const I=300000*(4*129+6*33*mid+6*33*outer)/(2*PI)
const centre=12*I*13.5/d**3
near(centre,17701.566,.01)
near(bank.lux(0,0),centre)
near(bank.lux(22,26),4299.73,.01)
near(bank.sample(22,-26)*luxStep,bank.lux(22,-26),luxStep/2)
// The six outer lenses form a compact pool 9 m inboard of each pole.
const direct=6*300000*33/(2*PI)*13.5/hypot(13.5,9)**3
for(const {a} of bank.poles){
 const edge=bank.lux(54*Math.cos(a),54*Math.sin(a))
 near(edge,30182.598,.01)
 assert.ok(edge>direct&&edge<1.1*direct)
}
const E=bank.sample(0,0)*luxStep
near(E,17664)
assert.equal(bank.sample(70,0),0)
// Integrate 1 m² cells on the baked disc. Off-apron spill and rays
// above the horizon must not be counted as light on the pavement.
let flux=0,cells=0
for(let x=-60;x<=60;x++)for(let y=-60;y<=60;y++){
 if(x*x+y*y>=60*60)continue
 const lux=bank.sample(x,y)*luxStep
 near(lux,bank.lux(x,y),luxStep/2)
 assert.ok(lux<=31744)
 flux+=lux;cells++
}
near(flux/(bank.watts*150),.948,.001)
near(flux/cells,4841,1)
const sky=lunarSky(plan.utc),map=sunGrid(()=>0,sky,plan)
const {data,width}=map.image
// The nearest of the three nozzles lies 1.34 m from the centre.
// At (0,-2) the southern nozzle is only .66 m away. The core ends
// at r=12 m. Check both reflected beams independently of the shader.
for(const [y,d] of [[0,1.34],[-2,.66],[12,null]]){
 const u=(d-.55)/1.95
 const rho=d==null?.124:.026+(.061-.026)*u*u*(3-2*u)
 const i=4*((p.x-120)/2+(p.y+y+2480)/2*width)
 near(data[i+1],rho*sky.z,1e-8)
 near(data[i+2],rho*bank.sample(0,y)*luxStep/136000,1e-8)
}
map.dispose()
// Linear print of a 0.12 reflecting plate at gain 52, before
// vignetting, dust shadows and optical spill. Separate plume term.
const print=lux=>((filmDensity(52*.12*lux/(PI*136000))+.055)/1.055)**2.4
const far=plumeLight(flight(58)),close=plumeLight(flight(66))
near(far.lux,5819.07,.01)
near(close.lux,10877.89,.01)
near(plumeLight(flight(80)).lux,0)
// A single 2 kW head per pole aimed at the centre is insufficient.
// Keep the 2:3:3 split between the spot, middle and outer reflectors.
const twelve=12*300000*129/(2*PI)*13.5/d**3
near(twelve,3730.59,.01)
near(print(twelve),.00394,.00001)
assert.ok(print(16705)<.05&&print(16706)>=.05)
assert.ok(print(centre/2)<.05&&print(centre)>=.05)
near(print(E),.05458,.00001)
near(print(E+far.lux),.08430,.00001)
near(print(E+close.lux),.11187,.00001)
for(let i=0;i<4096;i++){
 const [horizontal,vertical]=rimLaunch(i)
 const angle=180/PI*Math.atan2(vertical,horizontal)
 assert.ok(angle>=1-1e-8&&angle<=3)
 assert.ok(2*vertical*horizontal/MOON.g<8)
 assert.ok(vertical**2/(2*MOON.g)<.103)
}
// Test the actual mirror ray on the third visible tower. The new
// azimuth sends its specular ray east, clear of the approach.
const eye=new T.Vector3(249,-1506,-61),tower=plan.towers[113]
const {rotor}=tracker(tower,sky.az)
const N=new T.Vector3(0,-1,0).transformDirection(rotor)
const R=new T.Vector3(-sky.x,-sky.y,-sky.z).reflect(N)
const toEye=eye.clone().sub(new T.Vector3(0,-1.2,20).applyMatrix4(rotor))
const hit=eye.clone().addScaledVector(R,-N.dot(toEye)/N.dot(R)).applyMatrix4(rotor.clone().invert())
near(R.angleTo(toEye)*180/PI,36.251608,.001)
near(hit.x,-189.566694,.001)
near(hit.z,26.635,.001)
assert.ok(abs(hit.x)>tower.width/2)
// A vertical tracker reverses the horizontal component of the incident
// ray and preserves its vertical component. Check a real in-bounds hit.
const ray=new T.Vector3(sky.x,sky.y,-sky.z)
const glint=new T.Vector3(2,-1.2,24).applyMatrix4(rotor).addScaledVector(ray,120)
const point=glint.addScaledVector(R,-120).applyMatrix4(rotor.invert())
near(point.x,2,.001);near(point.y,-1.2,.001);near(point.z,24,.001)
assert.ok(abs(point.x)<tower.width/2&&point.z>tower.bottom&&point.z<tower.top)
console.log('PASS dispatch board, apron illumination, radial dust and panel reflection',
 {watts:watts+bank.watts,centre,linear:print(E)})
