import assert from 'node:assert/strict'
import {grainFlight} from '../src/future-grain-flight.mjs'
import {rideCar,traffic,speed,rideDuration,reach} from '../src/future-ride.mjs'

const near=(a,b,d=1e-8)=>assert.ok(Math.abs(a-b)<d,a+' vs '+b)
for(const s of [60,161,242,395,495,613,780,1010])near(rideCar(reach(s)).s,s,1e-6)
// The escort draws ahead on a straight and closes up before a bend.
for(const s of [100,470,620]){
 const {lead}=traffic(reach(s))
 assert.ok(lead.s-s>12&&lead.s-s<27,s+' '+(lead.s-s))
}
near(18/speed,4.32)
assert.ok(rideDuration()>300&&rideDuration()<312)
// On the highest arc a backward kick can cross the following axle
// before touchdown, even though the ejection site is 4.32 s ahead.
for(const up of [.24,.6,1.04,1.85,2.45]){
 const t=(up+Math.sqrt(up**2+2*1.62*.009))/1.62
 const shot={start:[-.22,0,.009],initial:[-1.60,1.10,up]}
 const top=grainFlight({...shot,age:up/1.62})
 near(top.p[2],.009+up**2/3.24)
 near(top.p[1],1.10*up/1.62)
 const end=grainFlight({...shot,age:t-.00001})
 near(end.vel[0],-1.6)
 assert.equal(speed*t-end.p[0]>=18-3.10,up===2.45)
 assert.ok(t<18/speed)
 assert.equal(grainFlight({...shot,age:t+.00001}).state,'ground')
}
// Integrate the new phase over the unit sphere. The forward lobe must
// increase contrast at small scattering angles without adding energy.
const phase=mu=>.71+.29*.75/(1.25-mu)**1.5
let sum=0
for(let i=0;i<10000;i++)sum+=phase((i+.5)/5000-1)/10000
near(sum,1,1e-6)
assert.ok(phase(-1)<phase(0)&&phase(0)<phase(.9))
console.log('PASS separated vehicles, flight bounds and normalised phase')
