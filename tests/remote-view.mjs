import assert from 'node:assert/strict'
import {controllerInput} from '../src/xr-controls.mjs'
import {triangulate,smoothPose} from '../src/remote-view.mjs'
import {preset,preferences,manualLevels} from '../src/graphics.mjs'

const vr=preset('vr')
assert.ok(manualLevels.includes('vr'))
assert.equal(vr.cap,0)
assert.equal(vr.shadow,0)
assert.deepEqual(preferences(JSON.parse(JSON.stringify(vr))),vr)

// Missing bins, row wrap and two incomplete packets cannot make terrain.
const patch=indices=>({indices,points:indices.map(i=>[i%33,Math.floor(i/33),0])})
assert.equal(triangulate([patch([0,1,33,34])]).faces.length,6)
assert.equal(triangulate([patch([0,1,33]),patch([34])]).faces.length,0)
assert.equal(triangulate([patch([32,33,65,66])]).faces.length,0)
const state=Object.freeze({x:2,a:-Math.PI+.1})
assert.ok(smoothPose({x:0,a:Math.PI-.1},state,.16).a>3)
assert.equal(state.x,2)

const pad=()=>({axes:[0,0,0,0],buttons:Array.from({length:6},()=>({pressed:false}))})
const left=pad(),right=pad(),gripSpace={}
const hand={position:{y:0},orientation:{x:0,y:0,z:0,w:1}}
const frame={session:{inputSources:[
 {handedness:'left',gamepad:left},{handedness:'right',gamepad:right,gripSpace}
 ]},getPose:()=>({transform:hand})}
const controls=controllerInput(),commands=[],modes=[]
const r={mode:'A',obs:{arm:.2,wrist:0},onInput:c=>commands.push(c),onMode:m=>{r.mode=m;modes.push(m)}}
let time=0
function sample(){controls(frame,{},r,time+=60)}
sample()
assert.equal(commands.length,0)
left.axes=[0,0,-1,-1]
sample()
assert.deepEqual(commands.at(-1),{drive:1,turn:1,tool:0,grip:false})
right.buttons[0].pressed=right.buttons[1].pressed=true
sample()
hand.position.y=-.16
sample()
assert.equal(commands.at(-1).armTarget,.36)
assert.equal(commands.at(-1).grip,true)
right.buttons[0].pressed=right.buttons[1].pressed=false
left.axes.fill(0)
sample()
assert.deepEqual(commands.at(-1),{drive:0,turn:0,tool:0,grip:false})
for(let i=0;i<3;i++){
 right.buttons[4].pressed=true;sample();sample()
 right.buttons[4].pressed=false;sample()
}
assert.deepEqual(modes,['B','C','D'])
const count=commands.length
left.buttons[4].pressed=true
sample();sample()
left.buttons[4].pressed=false
sample()
assert.equal(commands.length,count+1)
assert.equal(commands.at(-1).waypoint,4.5)
