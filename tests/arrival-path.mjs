// The shuttle's way down: worked values, no jumps, clear of the ground, and
// a seat by the window that looks at the base and the Earth.
import assert from 'node:assert/strict'
import {descentAt,clearance,berth,flightTime,overhead} from '../src/arrival-path.mjs'
import {MOON} from '../src/physics.mjs'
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
 near((last.z-p.z)/.1,(p.fall+last.fall)/2,.02)
 assert.ok(p.brake<=.4&&Math.abs(p.brake-last.brake)<(t<95?.02:.12),'a passenger is not thrown about')
 assert.ok(clearance(t)>=p.height*.95-.1);last=p
}
// At the midpoint of the 13 s transverse correction the quintic has
// traversed half of 8.2 m and its slope is 30/16.
const cross=descentAt(102.5)
near(Math.hypot(cross.x-berth.x,cross.y-berth.y),2.9,1e-9)
near(cross.speed,8.2*30/(16*13),1e-9)
near(descentAt(109).speed,0,1e-9)
near(descentAt(118).speed,0,1e-9)
// At peak cut: 10 + 780/144 - .75 - 3.2 m, force increment 4h(pi/d)^2.
near(descentAt(110).height,11+7/15,1e-9)
near(descentAt(110).push,MOON.g+780/7200+12.8*(Math.PI/16)**2,1e-9)
// Leg dynamics at contact: -26.45*.12+4.6*.4 = -1.334 m/s².
near(end.fall,.4,1e-9);near(end.z-berth.z,.12,1e-9)
near(end.support,MOON.g-1.334,1e-9)
const mid=descentAt(120+Math.PI/4.6),park=descentAt(122.6)
near(mid.extension,-.12*Math.exp(-Math.PI/2),1e-9)
near(mid.fall,-.4*Math.exp(-Math.PI/2),1e-9)
near(park.z,berth.z,1e-9)
assert.equal(park.extension,0)
assert.ok(Math.abs(descentAt(120+1/12).flex)>.009)
near(park.flex,0,1e-9)
near(park.support,MOON.g,1e-9)
for(let i=0;i<=2300;i++){
 const t=100+i*.01,p=descentAt(t),h=.0001
 const before=descentAt(t-h),after=descentAt(t+h)
 near((before.z-after.z)/(2*h),p.fall,t===120?.00005:1e-5)
 if(t!==120)near((before.fall-after.fall)/(2*h),p.push+p.support-MOON.g,.001)
 assert.ok(p.support>=0&&p.extension>=-.035&&p.height>=0)
 if(t<120)assert.ok(p.fall>0&&p.push>0)
 if(t>=120){near(p.z-p.extension,berth.z,1e-9);assert.equal(p.push,0)}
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
