import assert from 'node:assert/strict'
import {futureGround as floor,plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'

const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,`${x} vs ${y}`)
// The station is 105 m up the haul ramp, 11 m into a 14 m climb
// of 1.726 m. The first metre of each shoulder has half the rise.
const h=-201.836+11*1.726/14
for(const [x,rise] of [[635,.069],[643,.021],[646.5,.00075],[647,0],[652,0],
 [657,0],[657.5,.00275],[660,.055],[664,.143]])near(floor(x,-2175),h+rise)
// Halfway through the transition to the yard, +2.2% and -1.8%
// average to +0.2%, giving 13 mm in 6.5 effective metres.
near(floor(664,-2167)-floor(652,-2167),.013)

const sun=lunarSky(plan.utc),rad=Math.PI/180
const east=Math.sin(sun.az),north=Math.cos(sun.az)
const lower=Math.tan(sun.el-.2666*rad)
const rise=(x,y,d)=>(floor(x+d*east,y+d*north)-floor(x,y))/d
// Check the terrain across the turn off the haul road independently
// of shadow mapping, exposure and the camera.
let steepest=-Infinity
for(let y=-2180;y<=-2164;y+=.5)for(let x=630;x<=690;x+=.5)
 steepest=Math.max(steepest,rise(x,y,.25))
assert.ok(steepest<Math.tan(rad)&&steepest<lower)
// Trace the whole near horizon from the foot of each original ledge.
for(const [x,y] of [[635.35,-2178.46],[643.29,-2174.19],[660.50,-2173.07]]){
 for(let i=1;i<=800;i++)assert.ok(rise(x,y,i/10)<lower)
}

// On the haul road the shoulder keeps the height of the centre line. A
// half-width down its 5 m west shoulder the apron is still flat, so half
// of the drop of the centre remains there.
const ramp=s=>plan.roads[1].reduce((a,b)=>Math.abs(b.s-s)<Math.abs(a.s-s)?b:a).z
near(floor(647,-2230),ramp(50))
near(floor(644.5,-2238),(plan.stop.z+ramp(42))/2)
let lip=0
for(let y=-2246;y<=-2214;y+=.25){
 for(const side of [-1,1]){
  const x=652+5*side
  const step=Math.abs(floor(x,y)-floor(x+.3*side,y))
  // Within the final 6 m the east apron resumes its 2% fall.
  if(y<=-2220)lip=Math.max(lip,step)
  else assert.ok(step<=.3*.02+1e-7)
 }
}
assert.ok(lip<.003)
console.log('PASS graded shoulders and approach, terrain below solar limb',{steepest,lower,lip})
