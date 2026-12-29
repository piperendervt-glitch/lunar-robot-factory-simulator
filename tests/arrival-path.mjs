// The shuttle's way down: worked values, no jumps, clear of the ground, and
// a seat by the window that looks at the base and the Earth.
import assert from 'node:assert/strict'
import {descentAt,clearance,berth,flightTime,overhead} from '../src/arrival-path.mjs'
import {plan} from '../src/future-plan.mjs'
import {lunarSky} from '../src/future-sky.mjs'
import {rideDay} from '../src/future-date.mjs'

const near=(a,b,e)=>assert.ok(Math.abs(a-b)<e,`${a} ≠ ${b}`)
near(descentAt(0).height,900,1e-9);near(descentAt(0).speed,33,1e-9)
near(descentAt(overhead).height,20+(900-120)/36,1e-9)
const end=descentAt(flightTime)
near(end.height,0,1e-9);near(Math.hypot(end.x-berth.x,end.y-berth.y),0,1e-9);assert.equal(end.push,0)
let last=descentAt(0)
for(let t=.1;t<=flightTime;t+=.1){
 const p=descentAt(t)
 // The place agrees with the speeds that are given.
 near(Math.hypot(p.x-last.x,p.y-last.y)/.1,(p.speed+last.speed)/2,.02)
 near((last.z-p.z)/.1,(p.fall+last.fall)/2,t>flightTime-.2?.6:.02)
 assert.ok(p.brake<=.4&&Math.abs(p.brake-last.brake)<(t<95?.02:.12),'a passenger is not thrown about')
 assert.ok(clearance(t)>=p.height*.95-.1);last=p
}
// Room on the apron: the parked cargo lander and the edge of the paving.
const pad=plan.pads[plan.lander.pad]
assert.ok(Math.hypot(berth.x-plan.lander.x,berth.y-plan.lander.y)>36)
assert.ok(Math.hypot(berth.x-pad.x,berth.y-pad.y)<pad.diameter/2-5)
// One window has the works and the Earth in it, all the way to the hover.
const sky=lunarSky(rideDay),earth=Math.atan2(sky.earthDir[0],sky.earthDir[1])
for(let t=0;t<overhead;t+=5){
 const p=descentAt(t),base=Math.atan2(plan.hall.x-p.x,plan.hall.y-p.y)
 assert.ok(Math.abs(base-earth)<1,'at '+t+' s '+(base-earth).toFixed(2))
}
console.log('PASS the shuttle comes down to its berth without a jump, with base and Earth in one window')
