import assert from 'node:assert/strict'
import {SOIL,wheel,blade} from '../src/physics.mjs'
import {terrainState,sweepBlade,terrainNodes,slumpHeight} from '../src/terrain.mjs'
import {bladeContact,bite,collectSweep,hardnessAt,hubGround} from '../src/collector.mjs'
import {init} from '../src/sim.mjs'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' vs '+b)
// The ramp terminates at the garage. The same easting on the far
// side of the station must follow the natural ground.
near(hubGround(-1,-2,-1),-.002)
near(hubGround(-1,-3.01,-1),-.072)
near(hubGround(-1,10,-1),-1)

// Six adjacent 10 cm teeth. Hand calculations at 1,500 kg/m³.
// 0.6 × 0.02 × 0.01 × 1500 = 0.18 kg
// 0.6 × 0.05 × 0.02 × 1500 = 0.90 kg
// 0.6 × 0.15 × 0.04 × 1500 = 5.40 kg
// Oblique and negative coordinates force sub-grid sharing.
for(const [depth,metres,hx,hy,kg] of [
 [.02,.01,1,0,.18],[.05,.02,0,-1,.90],[.15,.04,-.6,.8,5.40]
]){
 const w={terrain:terrainState()}
 const x=-.102,y=.072
 const teeth=Array.from({length:6},(_,i)=>({
  x:x-hy*(i-2.5)/10,y:y+hx*(i-2.5)/10,depth
 }))
 const edge={x,y,hx,hy,teeth,width:.6,depth}
 near(sweepBlade(w,edge,metres),kg)
 near([...terrainNodes(w)].reduce((m,[,,dz])=>m-15*dz,0),kg)
 near(sweepBlade(w,edge,0),0)
 near(sweepBlade(w,edge,-metres),0)
}

// A 35° repose angle permits a 0.07002075382 m step at 0.10 m pitch.
// Split the excess equally between the adjacent columns.
for(const [delta,shift] of [[.04,0],[.11,.0199896230895],[-.17,-.0499896230895]])
 near(slumpHeight(delta),shift)

// The horizontal run to the wrist is sqrt(0.47² + 0.02²) m. At full
// extension the cutting lip is 0.635 - sqrt(0.8² - 0.47² - 0.02²)
// - 0.125 = -0.137070320753 m below the chassis, 2 cm below hub datum.
// Use a horizontal six-wheel plane at three heights above the face.
for(const [z,depth] of [[.21,0],[.10707032075347125,.05],[0,.15]]){
 const w={terrain:{estimated:true}}
 const c=bladeContact(w,{x:50,y:50,z,a:0})
 near(c.depth,depth)
 near(c.force,blade(depth,.6))
}

// At 15/22.5/30 cm depth the assumed resistance ratios are
// 1, 1.5 and 2. With zero slip an assisting grade of rolling force
// plus the corresponding blade force allows exactly a 5 cm cut.
const rolling=6*wheel(50,0,.32,.144).Rc
for(const [top,factor] of [[.15,1],[.225,1.5],[.30,2]]){
 near(hardnessAt(top),factor)
 near(bite(50,-rolling-factor*blade(.05,.6),SOIL,.1,.1,1,factor),.05)
}
// In the near ice pit, choose x/3+seed=3π and the basalt phase at
// the centre also 3π. The six strips each contain 5.6% ice. Pairs
// either side of the centre have equal and opposite sine terms.
// 0.60 × 0.10 × 1/30 × 1500 = 3 kg, of which 0.168 kg is frozen.
// The 15 cm boundary leaves 0%, 50% and 100% of the cut in basalt.
for(const [top,ore,fe] of [[0,10,14],[.10,10.5,14.5],[.20,11,15]]){
 const w=init(),r=w.rovers[0]
 w.seed=1
 const x=25.274333882308138,y=-10.633335223470056
 const teeth=Array.from({length:6},(_,i)=>({x,y:y+(i-2.5)/10,depth:.10,top}))
 collectSweep(w,r,{x,y,hx:1,hy:0,teeth,width:.60,depth:.10},1/30)
 near(r.load,3)
 near(r.ice,.168)
 near(r.ore,ore)
 near(r.fe,fe)
}
console.log('PASS 35 · swept blade mass, arm reach, repose and hard layer')
