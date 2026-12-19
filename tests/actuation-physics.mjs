import assert from 'node:assert/strict'
import {init} from '../src/sim.mjs'
import {actuate,cuttingEdge,impactForce,inclination,manualCut,pilotState,roverWrist,pilotObstacle,placementHeight} from '../src/actuation.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' != '+b)
const body={x:0,y:0,z:0,a:0,pitch:0,roll:0}
// A 25 cm blade and a box occupying z=.6 to 1 m overlap for blade base
// heights strictly between .35 and 1 m. Check descent, lift, an entire
// crossing between samples, and tangential retreat from both faces.
const site={cells:[{x:0,y:0,z:1,h:.4}],debris:[],landers:[],rovers:[]}
const hit=(p,q)=>pilotObstacle(site,p,q,.30,true)
for(const [start,end,result] of [[1.1,.99,true],[.3,.36,true],[1.1,.1,true],[1,1.1,false],[.35,.1,false]])
 assert.equal(hit({...body,z:start},{...body,z:end}),result)
// From x=−2 to +2 the rounded footprint intersects |x| < .5+.30
// from t=.30 to .70. Descending from 2 to 1, .5, 0 gives first
// vertical overlap at t=1, 2/3 and 1/2. Only the latter two collide.
for(const [end,result] of [[1,false],[.5,true],[0,true]])
 assert.equal(hit({x:-2,y:0,z:2},{x:2,y:0,z:end}),result)
// Drop from 1.80 to .20 m in four pose units, .40 m per unit.
// A 6 cm final lift reaches 3/4 × .06 = .045 m at q=3.
for(const [q,metres] of [[0,1.8],[1,1.4],[2,1],[4,.2],[5,.2]])near(placementHeight(1.8,.2,q),metres)
near(placementHeight(0,.06,3),.045)
// Wrist x = .67 + .09 × deployed fraction. At .025, .100 and .450 m
// the fraction is 0, 1/2 and 1. Wrist height = .575 minus extension.
for(const [extension,x,z] of [[.025,.67,.55],[.1,.715,.475],[.45,.76,.125]]){
 const p=roverWrist(extension)
 near(p[0],x);near(p[1],-.11);near(p[2],z)
}
// At full reach x offset² = .8² − .02² − (.06+s)². Last three
// depths .59, .595, .60 m give .2171, .210575, .204 square metres.
for(const [s,dx2] of [[.59,.2171],[.595,.210575],[.60,.204]])
 near((roverWrist(s)[0]-.29)**2,dx2)
// Teeth .12 m ahead and .125 below the wrist. Straight ahead .67+.12,
// a left quarter-turn moves the .12 to y. On grade .10, the final
// nose-up correction is .88 × .1 m and the side correction −.11 × .2.
for(const [extension,wrist,state,x,y,z] of [
 [.025,0,body,.79,-.11,.425],
 [.1,Math.PI/2,body,.715,.01,.35],
 [.45,0,{...body,a:Math.PI/2,pitch:Math.atan(.1),roll:Math.atan(.2)},.11,.88,.066]
]){
 const p=cuttingEdge(state,extension,wrist)
 near(p.x,x);near(p.y,y);near(p.z,z)
}
// cos(pitch) cos(roll) = 1, sqrt(3)/2 and 1/2, respectively.
for(const [pitch,roll,degrees] of [[0,0,0],[0,Math.PI/6,30],[Math.PI/4,-Math.PI/4,60]])
 near(inclination({pitch,roll}),degrees)
// One tick removes 0, 18 or 38 N s. Divide by 1/30 s.
for(const [m,v,force] of [[180,0,0],[180,.1,540],[380,-.1,1140]])near(impactForce(m,v),force)
// Full .15 m bite at .05 kg/s for 2 s gives .1 kg. Half depth .05,
// no penetration 0. More depth cannot increase the rated delivery.
for(const [depth,kg] of [[0,0],[.075,.05],[.15,.1],[.3,.1]])near(manualCut(.05,2,depth),kg)
// The 48 V branch draws 60 W idle, 60 + 100 W holding the wrist,
// 60 + 100 + 100/2 W with half yaw, and 300 W for the builder.
const w=init()
for(const [input,amps] of [[{},1.25],[{tool:1},10/3],[{tool:1,turn:-.5},4.375]]){
 actuate(w,{kind:'rover',...input})
 near(pilotState(w).current,amps)
}
actuate(w,{kind:'builder'})
near(pilotState(w,'builder').current,6.25)
console.log('PASS direct tool geometry, grade, inclination, collision impulse, cut depth and current')
