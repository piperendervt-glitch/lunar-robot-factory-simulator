import assert from 'node:assert/strict'
import {chartFrame,polarIndex} from '../src/atlas-terrain.mjs'
import {regionalSlope} from '../src/physics.mjs'
import {surveyed,surveyCorner,surveyRadius} from '../src/lola.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b)
// 300 × 200 px, 20 m across the short side -> 10 px/m. Relative
// (3,4) m maps to (30,-40), (40,30) and (-30,40) around (150,100).
for(const [angle,u,v] of [[0,180,60],[Math.PI/2,190,130],[Math.PI,120,140]]){
 const frame=chartFrame({x:-10,y:14,span:20,angle},300,200)
 const [a,b]=frame.pixel({x:-7,y:18}),p=frame.metres(u,v)
 close(a,u);close(b,v);close(p.x,-7);close(p.y,18)
}
// The screen centre is the measured atlas cell (64,64). 10 m/cell.
assert.equal(polarIndex(0,0),64+64*129)
assert.equal(polarIndex(10,-20),65+66*129)
assert.equal(polarIndex(-30,40),61+60*129)
assert.equal(polarIndex(660,0),-1)
for(const [a,b] of [[0,0],[-640,1020],[12499,100],[12501,300]]){
 const {x,y}=surveyCorner(a,b)
 close(surveyRadius(x,y),Math.max(Math.abs(a),Math.abs(b)))
 assert.equal(surveyed(x,y),Math.max(Math.abs(a),Math.abs(b))<=12500)
}
// A flat zero-elevation test plane. The first point at 2000 m maximizes
// h/d - d/(2R) for h >= 0. The curvature term is 1000 / 1737400.
for(const [height,slope] of [[0,-.0005755726948313572],[20,.009424427305168643],[100,.04942442730516865]])
 close(regionalSlope({terrain:{estimated:true}},1600,0,-height,0,1),slope)
console.log('PASS survey axes, screen coordinates, inverse picking, light atlas and regional horizon')
