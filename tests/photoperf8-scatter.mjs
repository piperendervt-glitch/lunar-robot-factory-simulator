import assert from 'node:assert/strict'
import {wheelSurvey} from '../tools/wheel-survey.mjs'
import {wheelTable} from '../src/future-wheel-table.mjs'
import {opticalRadius,meanInverse,fineFraction,grainRadius,drawBudget,budgets} from '../src/future-grain-launch.mjs'
import {dustPhase,curtain,forwardMoment} from '../src/future-scatter.mjs'
import {trialState} from '../src/trial.mjs'
import {drives} from '../src/trial-path.mjs'
import {rideCar} from '../src/future-ride.mjs'
import {grainArc} from '../src/future-grain-flight.mjs'

function near(a,b,e=1e-6){assert.ok(Math.abs(a-b)<=e,a+' vs '+b)}
// Secondary stream, flat bed, 6% slip and the midpoint of each
// launch interval. Heights are above the surface, excluding radius.
for(const [speed,peak,range,landing] of [
 [.5,.00985104,.01375882,.17923237],
 [1.5,.04065935,.09923494,.43090205],
 [4,.25246648,.68161715,1.10990480]
]){
 const rim=speed/.94,start=[0,0,.006]
 const v=[-rim*(.04+.13*.5+.32*.06),rim*(.014+.119*.5),Math.min(1.16,rim*(.07+.28*.5))]
 const top=grainArc(start,v,v[2]/1.62),end=grainArc(start,v,landing)
 near(top.vel[2],0);near(top.p[2],peak)
 near(Math.hypot(end.p[0],end.p[1]),range);near(end.p[2],0)
}
// Integrate the angular and optical weighting independently, including
// the upper cap in the tail of the distribution.
let power=0,moment=0,weighted=0,inverse=0
const n=100000
for(let i=0;i<n;i++){
 const q=(i+.5)/n,mu=2*q-1
 const p=dustPhase(mu)/n
 power+=p
 moment+=mu*p
 inverse+=1/grainRadius(fineFraction*q)/n
 weighted+=opticalRadius(q)*meanInverse/n
}
near(power,1)
near(moment,forwardMoment)
near(dustPhase(1)/dustPhase(-1),64)
near(weighted,1)
near(inverse/meanInverse,1)
assert.equal(budgets[1],196608)
assert.ok(drawBudget(1)<drawBudget(2)&&drawBudget(2)<drawBudget(3))
const survey=wheelSurvey(),table=wheelTable(survey),u=table.uniforms
assert.deepEqual([...new Set(survey.runs.map(r=>r.id))],[0,1,2,3,4,5,6,7,8])
const texture=u.wheelTable.value
const version=texture.version
const data=texture.image.data
for(const r of survey.runs){
 const end=r.offset+Math.round((r.end-r.start)*r.hz)*r.n*3
 assert.ok(4*end<=data.length)
 for(let i=4*r.offset;i<4*end;i+=12){
  if(data[i+3]===0){assert.equal(data[i+11],0);continue}
  near(Math.hypot(data[i+4],data[i+5]),1)
  assert.ok(data[i+6]>0&&data[i+6]<1)
  assert.ok(data[i+10]>0&&data[i+10]<=1)
  assert.ok(data[i+11]>=1&&data[i+11]<=7)
 }
}
function sample(leg,t,tier=1){
 const car=leg?drives[leg-1].car(t):rideCar(t)
 const count=table.select({leg,run:t,time:t,elapsed:t},car,tier)
 assert.ok(count<=drawBudget(tier))
 return Array.from(u.wheelRuns.value.slice(0,8*u.wheelCount.value))
}
const at=(a,id)=>a.some((v,i)=>i%8===5&&v===id)
// On leg 2 sample both sides of the pad turn and both runs through loose soil near the stop.
for(const [leg,t,id] of [[0,123,0],[0,123,1],[1,8,2],[2,3,3],[2,36,3],[2,317,3],[2,336,3],[3,1,4],[3,26,4]]){
 const first=sample(leg,t)
 assert.ok(at(first,id),[leg,t,id])
 sample(leg,t+20,3)
 assert.deepEqual(sample(leg,t),first)
}
for(const [leg,t] of [[0,155],[0,295],[1,124],[2,172],[3,92]]){
 assert.ok(!sample(leg,t).some((v,i)=>i%8===5&&v<5))
}
const pad={x:224,y:-1348},tug={elapsed:survey.origin+86,time:12,leg:1,run:124}
assert.equal(table.select(tug,pad,1),6144)
assert.equal(table.select({...tug,arrival:true},pad,1),0)
const errand={time:0,elapsed:0,arrival:true}
assert.ok(table.select(errand,{x:394,y:-2112},1)>0)
assert.equal(table.select(errand,pad,1),0)
assert.equal(table.select(null,pad,1),0)
assert.equal(texture.version,version)

// The last launches at stop 2 have to land even when the path itself
// has stopped advancing. Rewinding to the same birth restores the draw.
const trip=trialState()
trip.skip('lock')
for(let leg=0;leg<=2;leg++){
 if(leg){assert.ok(trip.leave());trip.advance(5)}
 assert.ok(trip.board())
 trip.advance(5)
 trip.skip('drive')
 assert.equal(trip.frame.leg,leg)
 trip.advance(.51)
}
const stopped=trip.frame.run
assert.ok(table.select(trip.frame,trip.frame.car,1)>0)
trip.advance(2.1)
assert.equal(trip.frame.run,stopped)
assert.ok(trip.frame.wheelTime>=stopped+2.1)
assert.equal(table.select(trip.frame,trip.frame.car,1),0)
const dust=curtain({x:1,y:0,z:.1},null,{receive:'',prepare(){},update(){}})
const root=dust.root,shader=root.material.vertexShader
assert.ok(shader.includes('distanceToHead<1.12')&&shader.includes('length(eye.xyz)<1.'))
assert.ok(shader.includes('dot(delta.xy,heading)')&&shader.includes('delta.z>.61'))
assert.ok(shader.includes('siteDisc(p)')&&shader.includes('grainReturn(p)'))
const car=rideCar(50),pose={x:car.x,y:car.y,z:car.z+1.5}
const f={car,lead:rideCar(54),elapsed:49.9,run:50,leg:0}
dust.update(f.elapsed,1,false,car,f,true,pose)
const uniforms=root.material.uniforms
assert.equal(uniforms.discAboveHorizon.value,1)
assert.match(shader,/beam\*=discAboveHorizon;/)
assert.match(shader,/float sunlit=beam\+back\+earth;/)
for(const lit of [0,.5,1]){
 const {material}=curtain({x:1,y:0,z:0,lit},null,{receive:'',prepare(){}},{},lit===0?table:undefined).root
 assert.equal(material.uniforms.discAboveHorizon.value,lit)
 let released=0
 if(lit===0){
  assert.equal(material.uniforms.wheelTable.value,texture)
  texture.addEventListener('dispose',()=>released++)
 }
 material.dispose()
 assert.equal(released,lit===0?1:0)
}
near(uniforms.tenderTime.value,50)
near(uniforms.now.value,49.9)
for(const k of ['x','y','z'])near(uniforms.headCentre.value[k],pose[k])
const waiting=trialState()
waiting.skip('lock')
waiting.advance(50-waiting.frame.elapsed)
assert.equal(waiting.frame.car.v,0)
dust.update(50,1,false,null,waiting.frame,true,pose)
near(uniforms.tenderTime.value,0)
near(uniforms.now.value,50)
// At 3 s the first car has travelled only 4.69 m. At 5 s it
// crosses soil but the escort is still parked. The last possible
// escort birth predates 92 s, so its four-second tail is gone at 97.
for(const [time,fraction,mask] of [[3,0,null],[5,.5,0],[25,.5,0],[26,1,-1],[50,1,-1],[97,.5,0]]){
 const frame={...f,run:time,elapsed:time}
 dust.update(time,1,false,car,frame,true,pose)
 root.onBeforeRender({getCurrentViewport:v=>v.set(0,0,1651,1766)},null,null)
 assert.equal(root.geometry.drawRange.count,drawBudget(1)*fraction)
 if(mask!==null)assert.equal(uniforms.carOnly.value,mask)
}
dust.update(50,1,false,null,{car,lead:f.lead},false,pose)
near(uniforms.tenderTime.value,50)
console.log('PASS P8 ballistic wheel streams, angular scattering, landing, seek and shared eye selection')
