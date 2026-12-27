import assert from 'node:assert/strict'
import {MOON} from '../src/physics.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {meshRelease,scattering,fineBank,singleGrain} from '../src/future-scatter.mjs'
import {rideCar,traffic,speed,emitters} from '../src/future-ride.mjs'

const near=(x,y,t=1e-7)=>assert.ok(Math.abs(x-y)<t,[x,y])
near(speed,25/6)
near(MOON.g,1.624)
// 12% diffuse reflectance gives sqrt(1-w)=.88/1.12=11/14.
near(singleGrain(.12),75/196)
for(const r of [0,.088,.116,.126,.130,.132,.172,1]){
 const s=Math.sqrt(1-singleGrain(r))
 near((1-s)/(1+s),r)
}
// Integrate the cosine-law returns on the projected disc, with unit
// sphere area element d(phi) d(z), instead of using the phase formula.
const phase=mu=>8/(3*Math.PI)*(Math.sqrt(1-mu*mu)-mu*Math.acos(mu))
near(phase(-1),8/3)
near(phase(0),8/(3*Math.PI))
near(phase(1),0)
let phaseMean=0
for(let i=0;i<4096;i++)phaseMean+=phase((i+.5)/2048-1)/4096
near(phaseMean,1)
for(const mu of [-.72,-.26,0,.26,.72]){
 let projected=0
 for(let i=0;i<512;i++){
  const z=(i+.5)/512,r=Math.sqrt((1-z*z)*(1-mu*mu))
  for(let j=0;j<512;j++)projected+=z*Math.max(0,r*Math.cos(2*Math.PI*j/512)-mu*z)
 }
 near(phase(mu),8*projected/(512*512),.00002)
}
// A 0.55 m wheel on a 19 mm impression releases at x=-.30 m,
// z=.55-.019-sqrt(.55²-.30²)=.07002278. At 15 km/h the retained
// tangent components are 1.11752054 m/s back and .72727273 up.
const tyre={x:0,y:0,z:-.019,c:1,s:0,side:1}
const q=meshRelease(tyre,speed,0,0)
near(q.x,-.30)
near(q.z,.07002278)
near(q.vx,3.04914613)
near(q.vy,.64583333)
near(q.vz,.72727273)
// 0.4 * (25/6)/12 * 8e-6 * 1500 = 1/600 kg released per tyre.
// At the origin 65% is available, with 10 m²/kg of cross section.
near(q.area,1/600*.65*10,1e-10)
// Independently calculated with the requested rounded value of g,
// then with the unrounded acceleration of the simulation.
for(const [t,behind,side,z162,z1624] of [
 [.10,.41175205,.06458333,.13465005,.13463005],
 [.45,.80288424,.29062500,.23327050,.23286550],
 [.95,1.36164451,.61354167,.02990687,.02810187]
]){
 near(speed*t-(q.x+q.vx*t),behind)
 near(q.y+q.vy*t,side)
 near(q.z+q.vz*t-1.62*t*t/2,z162)
 near(q.z+q.vz*t-MOON.g*t*t/2,z1624)
}
near((q.vz+Math.sqrt(q.vz*q.vz+2*MOON.g*q.z))/MOON.g,.98335105)
near(q.z+q.vz*q.vz/(2*MOON.g),.23287,.00001)
const opposite=meshRelease({...tyre,c:0,s:1,side:-1},speed,0,0)
near(opposite.vy,q.vx)
near(opposite.vx,q.vy)
near(opposite.y,q.x)
near(meshRelease(tyre,0,0,0).area,0)

// Collect the actual compact packets, including their three axes,
// without a GL context. Check both cars even on the two hard banks.
const spray=scattering({x:1,y:0,z:0},{uniforms:{},refresh(){}})
let submitted=[],cells
const renderer={
 getClearColor(){},getClearAlpha(){},setClearColor(){},setRenderTarget(){},clear(){},
 render({geometry:g,material}){
  const {axes,centreTau:p}=g.attributes
  if(!axes)return
  cells=material.uniforms.cells.value.image
  for(let j=0;j<g.instanceCount;j++){
   if(axes.getW(j)>=-2)continue
   submitted.push([p.getX(j),p.getY(j),p.getZ(j),p.getW(j),axes.getX(j),axes.getZ(j)])
  }
 }
}
function sample(time){
 const tick=Math.floor(24*time)
 for(let k=tick-193;k<=tick;k++){
  const t=k/24,state={car:rideCar(t),...traffic(t)}
  spray.launch(k,t,emitters(state,plan.car),state)
 }
 submitted=[]
 spray.update(time,futureGround)
 spray.draw(renderer,{near:.055,far:13000},{width:1920,height:1080})
 return submitted
}
const checkpoints=[]
for(const time of [119.3,159.3]){
 const lead=traffic(time).lead
 near(fineBank(lead.s),0)
 const drops=sample(time)
 const counts=[]
 for(const vehicle of [lead,rideCar(time)])for(const wheel of vehicle.wheels){
  const relevant=drops.filter(([x,y])=>{
   const u=wheel.x-x,v=wheel.y-y,d=u*wheel.c+v*wheel.s
   return Math.abs(u*wheel.s-v*wheel.c)<1.065&&d>.1&&d<2.5
  })
  assert.ok(relevant.length>=10)
  for(const [x,y,z,tau,a,h] of relevant){
   const behind=(wheel.x-x)*wheel.c+(wheel.y-y)*wheel.s
   assert.ok(behind-a>=.29&&behind+a<=2.01)
   assert.ok(z+h-futureGround(x,y)<.5)
   assert.ok(a>0&&h>0&&tau>0)
  }
  counts.push(relevant.length)
 }
 assert.equal(counts.reduce((a,b)=>a+b),drops.length)
 checkpoints.push({time,drops,counts})
}
assert.equal(sample(260).length,0)
assert.deepEqual(sample(119.3),checkpoints[0].drops)
// Integrate all texel centres. An offset of half a period on each
// axis exchanges the two terms. The redistribution has mean one.
const {width,height,depth,data}=cells
assert.deepEqual([width,height,depth],[64,64,64])
let sum=0,before=0,after=0
for(let i=0;i<data.length;i++){
 const j=i^(32+32*64+32*64*64)
 const old=.8*(data[i]/255-.5)
 const delta=Math.max(-1,Math.min(1,(data[i]-data[j])/(255*.17)))
 sum+=1+delta
 before+=old*old
 after+=delta*delta
}
near(sum/data.length,1,1e-10)
assert.ok(after>before)
console.log('PASS near strand mean and RMS',sum/data.length,Math.sqrt(before/data.length),Math.sqrt(after/data.length))
console.log('PASS wheel release, three hand trajectories, clearances, eight tyres, stop and rewind',
 checkpoints.map(({time,counts})=>({time,counts})))
