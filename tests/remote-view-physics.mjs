import assert from 'node:assert/strict'
import {handTargets,stick,yaw} from '../src/xr-controls.mjs'
import {smoothPose} from '../src/remote-view.mjs'

// Controller dead zone .12, active range .88. 0.56 => +.44/.88 = .50,
// −.34 => −.22/.88 = −.25, +.1 is still inside the dead zone.
assert.deepEqual([.56,-.34,.1].map(stick),[.5,-.25,0])

// Rotation about Y through theta has quaternion (0,sin(theta/2),0,cos(theta/2)).
// At 0, +90 and -90 degrees the XZ heading is 0, pi/2 and -pi/2.
const identity={x:0,y:0,z:0,w:1}
assert.equal(yaw(identity),0)
for(const sign of [-1,1]){
 const orientation={x:0,y:sign*Math.SQRT1_2,z:0,w:Math.SQRT1_2}
 assert.ok(Math.abs(yaw(orientation)-sign*Math.PI/2)<1e-10)
}

// Neutral hand height 0.4 m, displayed travel 0.2 m. Lower by 0.1 m
// to 0.3 m, lower by 0.5 m to hit the .6 m limit, raise by .3 to zero.
const start={y:.4,yaw:0,arm:.2,wrist:0}
assert.deepEqual([.3,-.1,.7].map(y=>handTargets(start,{position:{y},orientation:identity}).armTarget),[.3,.6,0])

// A 0.16 s time constant gives gain 0 at t=0, 1/2 at .16 ln 2,
// and 3/4 at .16 ln 4. A 4 m jump from 1 m gives 1, 3 and 4 m.
for(const [ratio,x] of [[1,1],[2,3],[4,4]])
 assert.equal(smoothPose({x:1},{x:5},.16*Math.log(ratio)).x,x)
