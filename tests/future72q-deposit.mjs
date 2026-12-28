import assert from 'node:assert/strict'
import {Mesh} from 'three'
import {pack} from '../src/assemblies.mjs'
import {car} from '../src/future-car.mjs'
import {landings,passageDeposits} from '../src/future-deposit.mjs'
import {plan} from '../src/future-plan.mjs'
import {speed,rideCar,traffic} from '../src/future-ride.mjs'

const near=(a,b,eps=1e-6)=>assert.ok(Math.abs(a-b)<eps,`${a} vs ${b}`)
const arrivals=passageDeposits(plan)
const axle=Math.abs(plan.car.wheels[0][0])
// Flat ground, release at the rear contact. The slowest lateral band
// travels .45 / 1.62 m, the widest reaches 1.1 * 3.6 / 1.62 m.
near(landings[0].spread,.45/1.62)
near(landings[1].time,2/1.62)
near(landings[2].spread,1.1*3.6/1.62)
near(landings[2].peak,1)
const fronts=()=>arrivals.value.map(v=>v.toArray())
function sample(t){
 const p=rideCar(t),{lead}=traffic(t)
 arrivals.update(p.s,p)
 arrivals.update(lead.metres,lead)
 return fronts()
}
assert.deepEqual(sample(0),[[0,0,0],[0,0,0]])
assert.deepEqual(sample(10)[1],[0,0,0])
const direct=sample(52)
for(const [i,front] of direct.entries()){
 const rear=(i?traffic(52).lead:rideCar(52)).s-axle
 assert.ok(front[0]<rear&&front[1]<front[0]&&front[2]<front[1])
 near(front[0],rear-(speed+.21)/1.62)
 near(front[2],rear-(speed+1.35)*3.6/1.62)
}
for(const fps of [30,120]){
 for(let i=0;i<=fps;i++)sample(51+i/fps)
 assert.deepEqual(fronts(),direct)
 sample(0)
}

// On the actual carriage inspect both versions of the weather record.
// Neither paint nor metal moves when changing only the odometer.
for(const fine of [false,true]){
 const vehicle=car(plan.car,{mesh:f=>new Mesh(pack(f)),terrain:{userData:{arrivals}}},true,fine,false)
 const [rack,guards]=vehicle.root.children.filter(o=>o.isMesh).map(o=>o.geometry.attributes)
 for(const a of [rack,guards]){
  const copy=()=>[a.dust,a.weather,a.color,a.position].map(b=>b.array.slice())
  const move=s=>vehicle.roll(s,0,{s,v:speed})
  move(0)
  const clean=copy()
  move(plan.road.threshold+axle)
  assert.deepEqual(copy(),clean)
  move(260)
  const partial=copy()
  move(1e4)
  const full=copy()
  assert.deepEqual(full[2],clean[2])
  assert.deepEqual(full[3],clean[3])
  let changed=0
  for(let i=0;i<a.dust.count;i++){
   const base=clean[0][i],out=full[0][i]
   if(out===base)continue
   changed++
   assert.ok(base<partial[0][i]&&partial[0][i]<out&&out<=1)
   assert.ok(a.position.getZ(i)<1)
   if(a===guards)assert.equal(a.finish.getX(i)&31,17)
   else assert.ok(a.position.getX(i)<-1.64&&Math.abs(a.position.getY(i))<=.75)
   near(a.weather.getX(i),out,1/65535)
   near((full[1][4*i+1]&1023)/1023,out,1/1023)
  }
  assert.ok(changed>100)
  const revision=a.dust.version
  move(2e4)
  assert.equal(a.dust.version,revision)
  assert.ok(a.dust.updateRanges.length<32)
  move(260)
  assert.deepEqual(copy(),partial)
  move(0)
  assert.deepEqual(copy(),clean)
 }
}
