import assert from 'node:assert/strict'
import {grainArc,grainFlight,grainInventory} from '../src/future-grain-flight.mjs'
import {grainRadius,projectedArea,budgets,looseRate,fineFraction,solidDensity} from '../src/future-grain-launch.mjs'

const near=(x,y,e=1e-8)=>assert.ok(Math.abs(x-y)<e,`${x} vs ${y}`)
// For a mass median of 70 micrometres, the sum of the circular
// cross sections is 50/7 square metres per kg, regardless of bundling.
near(grainRadius(.5)*2,70e-6)
near(projectedArea(1,35e-6),50/7)
near(.45*.60+.30*.85+.25*1.90,1)
// The clod radius is uniform in [.15,2.5] mm. Integrate the sphere's
// mass over that interval and weight by launches/s in each age window.
const clodMass=Math.PI*solidDensity*(.0025**4-.00015**4)/(3*(.0025-.00015))
const slots=budgets[3]/8
const clods=clodMass*(1-fineFraction)*slots*(.45/1.08+.30/1.85+.25/4)
const fraction=clods/(clods+fineFraction*looseRate)
assert.ok(fraction>.05&&fraction<.10)
near(grainArc([0,0,0],[0,0,2.45],2.45/1.62).p[2],2.45**2/3.24)
near(grainArc([0,0,0],[0,0,2.45],2*2.45/1.62).p[2],0)
const area=projectedArea(.3*1.2,35e-6)
near(area,18/7)
near(1-Math.exp(-area/3),.57562715)
for(const n of budgets){
 let rate=0,section=0
 for(let i=0;i<n/8;i++){
  const q=(i+.5)*8/n,r=grainRadius(q),period=q<.45?1.08:q<.75?1.85:4
  const m=looseRate*period*8/n
  rate+=m/period
  section+=projectedArea(m,r)/period
 }
 near(rate,looseRate)
 const cutoff=.5+Math.log2(149/35)/5
 const mean=50/7*((2**2.5-35/149)/(5*Math.log(2))+(1-cutoff)*35/149)
 near(section,looseRate*mean,1e-7)
}
// Independent hand calculations. In vacuum x(t)=vx*t and Δz=vz*t−0.81*t².
// 3 m/s at 45°, a short hop with equal 0.5 s rise and fall, and a
// horizontal release 0.81 m above the ground.
for(const [z,vx,vz,tPeak,peak,tEnd,range] of [
 [0,3/Math.SQRT2,3/Math.SQRT2,1.309457,1.388889,2.618914,5.555556],
 [0,2,.81,.5,.2025,1,2],
 [.81,4,0,0,.81,1,4]
]){
 const start=[0,0,z],initial=[vx,0,vz]
 const top=grainArc(start,initial,tPeak),end=grainArc(start,initial,tEnd)
 near(top.p[2],peak,1e-5)
 near(top.vel[2],0,1e-5)
 near(end.p[0],range,1e-5)
 near(end.p[2],0,1e-5)
 near(end.vel[0],vx)
 assert.equal(grainFlight({start,initial,age:tEnd-.001}).state,'flying')
 assert.equal(grainFlight({start,initial,age:tEnd+.001}).state,'ground')
}

// A 10% upslope subtracts 0.2 m/s from the relative vertical speed.
const slope={start:[0,0,.002],initial:[2,0,1.01],radius:.002,floor:x=>.1*x}
assert.equal(grainFlight({...slope,age:.999}).state,'flying')
assert.equal(grainFlight({...slope,age:1.001}).state,'ground')
const hop={...slope,floor:()=>0,initial:[2,0,.81],bounce:.02}
const second=grainFlight({...hop,age:1.105})
assert.equal(second.bounced,true)
near(second.p[2],.002+.2025*.21**2)
near(second.vel[0],2*.48)
assert.equal(grainFlight({...hop,age:1.211}).state,'ground')

// Launch behind the port front wheel. By t=1 the rover has driven
// past these points. An endpoint-only test would miss the collisions.
const front={hub:[0,0,0],start:[-.18,0,.01],speed:4,axle:1,side:1,radius:.001}
for(const [state,initial] of [
 ['guard',[0,.14,1.85]],['wheel',[-1,0,1]],['body',[-1,-1.1,1.6]],['flying',[-1,.9,1.6]]
]){
 assert.equal(grainFlight({...front,initial,age:1}).state,state)
 if(state!=='flying')assert.equal(grainFlight({...front,initial,age:3}).state,state)
 // The same collision after rotating the whole scene and translating
 // the wheel contact onto a high plateau.
 const [x,y,z]=initial
 const rotated={...front,axis:[0,1],hub:[900,-1800,240],start:[900,-1800.18,240.01],floor:()=>240}
 assert.equal(grainFlight({...rotated,initial:[-y,x,z],age:1}).state,state)
}
const touch={...hop,hand:[1,0,.2045,.06],age:.9}
assert.equal(grainFlight(touch).state,'hand')
assert.equal(grainFlight({...touch,hand:[1,0,.2045,0]}).state,'flying')

// Known masses are a fixture only. The same sample is counted once,
// either in flight or at its first stop, irrespective of elapsed frames.
const grains=Array.from({length:128},(_,i)=>{
 const r=.00005+.002*(i/128)**3
 return {...front,axle:i%2?1:-1,initial:[-.03*(i%51),Math.sin(i),.1+1.7*(i%29)/29],
  floor:(x,y)=>.025*Math.sin(.73*x+.32*y),radius:r,mass:4*Math.PI/3*r**3*2600,
  birth:i/128,bounce:(17*i%128)/128}
})
function snapshot(time){
 const mass=grainInventory(grains,time)
 const emitted=grains.filter(q=>q.birth<=time)
 near(Object.values(mass).reduce((s,x)=>s+x,0),emitted.reduce((s,q)=>s+q.mass,0),1e-14)
 return emitted.map(q=>{
  const f=grainFlight({...q,age:time-q.birth})
  if(f.state==='flying'){
   const [x,y,z]=f.p
   assert.ok(z>=q.floor(x,y)+q.radius)
   const offset=x+1.55*q.axle-q.speed*(time-q.birth)
   assert.ok(Math.abs(offset)>2.06||Math.abs(y+1.075)>.76||z<.382||z>1.56)
  }
  return f
 })
}
const direct=snapshot(1.5)
for(const rate of [30,120]){
 let result
 for(let frame=0;frame<=1.5*rate;frame++)result=snapshot(frame/rate)
 assert.deepEqual(result,direct)
}
assert.equal(grainInventory(grains,5).flying,0)
assert.deepEqual(snapshot(1.5),direct)
console.log('PASS vacuum arcs, terrain, moving solids, one skip, hand, grain mass and seeks')
