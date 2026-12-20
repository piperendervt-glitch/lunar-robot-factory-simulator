import assert from 'node:assert/strict'
import {daylightStats,arrivalSun} from '../src/ryugu-estimate.mjs'
import {craftLoad,craftDraft} from '../src/ryugu-craft.mjs'
import {WORLD} from '../src/ryugu-world.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {planeView} from '../src/ryugu-controls.mjs'

// Each row is a 240 s turn. A null sample is night. A zero is
// daylight with no net output (shade or the tracker load).
for(const [readings,peak,mean,night] of [
 [[null,100,300,null],300,200,120], // (100+300)/2, 2×60
 [[20,0,70,null],70,30,60],        // (20+0+70)/3, 1×60
 [[0,30,60,90],90,45,0],           // 180/4, 0×60
 [[null,null,null],0,0,240]         // 0, 3×80
]){
 const samples=readings.map(v=>({elevation:v===null?-1:1,solar:v??0}))
 assert.deepEqual(daylightStats(samples,240),{peak,mean,night})
}
const options={route:'earth',...craftDraft()}
const kit=craftLoad(options).kit,at=1863*DAY
const p=arrivalSun(at,kit)
assert.equal(p.watts,0)
assert.equal(p.period,WORLD.period)
assert.ok(Math.abs(p.night-WORLD.period/2)<=60)
assert.ok(p.peak>p.mean&&p.mean>0)
// Four identical branches feed four times the net generation.
const four=arrivalSun(at,craftLoad({...options,craft:{...options.craft,panels:4}}).kit)
assert.equal(four.peak,4*p.peak)
assert.equal(four.mean,4*p.mean)
assert.equal(four.night,p.night)

// Screen rotation about the plot centre, then vertical foreshortening.
// sin(90°)=1, cos(60°)=1/2, cos(180°)=-1.
for(const [angle,tilt,x,y] of [[0,0,3,4],[90,0,-4,3],[90,60,-4,1.5],[180,60,-3,-2]]){
 const v=planeView({angle:angle*Math.PI/180,tilt:tilt*Math.PI/180})
 const [i,j]=v.forward(3,4),[a,b]=v.inverse(x,y)
 assert.ok(Math.hypot(i-x,j-y)<1e-12&&Math.hypot(a-3,b-4)<1e-12)
}
console.log('PASS 42 Ryugu daylight peak, mean, night, solar branches and map projection')
