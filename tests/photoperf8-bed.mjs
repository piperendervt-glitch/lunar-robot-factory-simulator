import assert from 'node:assert/strict'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideCar,traffic,rideDuration} from '../src/future-ride.mjs'
import {drives} from '../src/trial-path.mjs'
import {errandAt,errandPeriods} from '../src/future-stages.mjs'
import {portCycle,arrivalLead} from '../src/future-flight.mjs'
import {soilFactor,serviceWheels} from '../src/future-wheel-bed.mjs'

const near=(a,b,e=1e-7)=>assert.ok(Math.abs(a-b)<e,a+' vs '+b)
const contact=({x,y})=>soilFactor(x,y)>0?'x':'.'
const tyres=p=>p.wheels.map(contact).join('')
// Axle then side, rear right first. Sample both sides of each transition,
// including the unpaved cut across the hill and the apron outside pad 3.
for(const [leg,t,expected] of [
 [0,0,'....'],[0,4.3,'..xx'],[0,50,'xxxx'],[0,93,'xx..'],[0,95,'....'],
 [0,112.6,'....'],[0,120,'.x.x'],[0,155,'....'],[0,295,'....'],
 [1,2,'....'],[1,8,'xxxx'],[1,124,'....'],
 // Start beyond the tanker turnaround. Check the apron in both directions.
 [2,3,'xxxx'],[2,5.8,'xx..'],[2,9,'....'],[2,31,'....'],[2,34,'..xx'],
 [2,36,'xxxx'],[2,37.7,'xx..'],[2,41,'....'],[2,166.88,'....'],
 [2,315,'x.x.'],[2,328,'....'],[2,330.2,'....'],[2,334,'xxxx'],[2,337,'xx..'],
 [3,.5,'xx..'],[3,26,'.x.x'],[3,92,'....']
]){
 const p=leg?drives[leg-1].car(t):rideCar(t)
 assert.equal(tyres(p),expected,'leg '+leg+' at '+t)
}
assert.equal(tyres(traffic(89.5).lead),'....')
assert.equal(tyres(traffic(116).lead),'.x.x')
for(const line of plan.roads.slice(1)){
 for(const p of [line[0],line[Math.floor(line.length/2)],line.at(-1)])assert.equal(contact(p),'.')
}
for(const p of [plan.airlock,plan.factory,plan.hall,plan.tanks,plan.rail.gate,plan.rail.crossing,...plan.pads]){
 assert.equal(contact(p),'.')
}
const track=rideCar(50).wheels[0],pressed=soilFactor(track.x,track.y)
assert.ok(pressed>0&&pressed<soilFactor(640,-2202)&&soilFactor(640,-2202)<soilFactor(900,-1900))

function service(t,flight,age=0,arrival=false){
 const sampled=[]
 const frame={time:t+age,elapsed:flight+age+rideDuration()-arrivalLead,arrival}
 serviceWheels(frame,age,(id,x,y,z,c,s,v,slip,width)=>{
  assert.equal(sampled.length,id)
  near(z,futureGround(x,y))
  near(Math.hypot(c,s),1)
  assert.ok(v>=0&&slip>=0&&slip<1)
  assert.equal(v===0,slip===0)
  assert.equal(width,id<18?.144:.42)
  sampled.push({x,y,z,c,s,v,slip})
 })
 assert.equal(sampled.length,arrival?18:24)
 return sampled
}
const first=service(0,86),tug=list=>list.slice(18)
assert.ok(first.slice(0,18).every(q=>q.v===.5))
assert.equal(first.slice(0,18).map(contact).join(''),'xxxxxxxxxxxxx.x.x.')
assert.ok(tug(first).every(q=>q.v>0&&q.s===-1&&contact(q)==='x'))
assert.ok(tug(service(0,100)).every(q=>q.v>0&&q.s===-1&&contact(q)==='.'))
assert.ok(tug(service(0,120)).every(q=>q.v===0))
assert.ok(tug(service(0,153)).every(q=>q.v>0&&q.s===1&&contact(q)==='x'))
assert.deepEqual(service(0,86,1,true),first.slice(0,18))
// Stop, pivot in place, leave in the other direction. Rim speeds on
// opposite sides have opposite signs even when the chassis stays put.
assert.ok(service(24,0).slice(0,6).every(q=>q.v===0))
const turn=service(40,0).slice(0,6)
assert.equal(errandAt(0,40).v,0)
assert.ok(turn.every(q=>q.v>0))
near(turn[2].c,-turn[3].c)
near(turn[2].s,-turn[3].s)
assert.ok(turn[0].slip>turn[2].slip)
assert.ok(service(50,0).slice(0,6).every(q=>q.c>.999))
assert.deepEqual(service(0,86,.5),first)
for(const i of [0,1,2]){
 const repeat=service(errandPeriods[i],86+portCycle)
 for(let j=0;j<24;j++)if(Math.floor(j/6)===i||j>=18){
  for(const k in first[j])near(first[j][k],repeat[j][k])
 }
}
console.log('PASS P8 wheel contacts on four legs, three couriers, tug, arrival and rewind')
