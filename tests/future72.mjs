import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {plan as p,rideAt} from '../src/future-plan.mjs'
import {rideState,rideDuration,grain,speed,traffic,yardZero,convoyStart} from '../src/future-ride.mjs'
import {MOON} from '../src/physics.mjs'
import './future72-site.mjs'
import './future-vehicle.mjs'
import './future-field.mjs'
import './future72-route.mjs'
import './future-shell.mjs'
import './future-factory.mjs'
import './future72-stones.mjs'

const dims=q=>[q.width,q.length,q.height]
const near=(a,b,d=1e-6)=>assert.ok(Math.abs(a-b)<d,a+' / '+b)
assert.deepEqual(dims(p.hall),[46,106,31])
assert.equal(p.hall.radius-p.hall.thickness,20)
assert.equal(p.hall.height-p.hall.thickness,28)
assert.deepEqual(dims(p.factory),[66,180,25])
assert.equal(p.factory.aisle,20)
assert.deepEqual([p.airlock.diameter,p.airlock.length],[8,20])
for(const [name,total] of Object.entries({cars:4,stages:6,homes:12,greenhouses:8,towers:610,pads:4,
 cranes:8,carriers:8,heads:40,excavators:6,pavers:4,shops:12,rovers:6}))assert.equal(p[name].length,total,name)
for(const q of p.homes)assert.deepEqual(dims(q),[16,46,13])
for(const q of p.greenhouses)assert.deepEqual([...dims(q),q.diameter],[16,56,13,8])
for(const q of p.rovers)assert.deepEqual(dims(q),[4.85,6.24,4.85])
assert.equal(p.homes.filter(q=>q.building).length,1)
assert.deepEqual(p.stages.map(s=>s.shops.length),[0,0,1,0,2,4])
for(const q of p.shops){
 const x=Math.abs(q.x-p.factory.x),y=Math.abs(q.y-p.factory.y)
 assert.ok(x-q.width/2>=10&&x+q.width/2<33&&y+q.length/2<90)
}
for(const name of ['shops','stages','rovers']){
 const units=p[name]
 for(const [i,q] of units.entries())for(const r of units.slice(i+1))
  assert.ok(Math.abs(q.x-r.x)>(q.width+r.width)/2||Math.abs(q.y-r.y)>(q.length+r.length)/2)
}
for(const [i,q] of p.towers.entries()){
 assert.equal(q.height,34)
 if(i%100)near(q.x,p.towers[i-1].x-60)
 if(i>=100)near(q.y,p.towers[i-100].y+400)
}
for(const [i,q] of p.pads.entries()){
 assert.equal(q.diameter,120)
 near(q.berm,2.5)
 if(i===1||i===3)near(Math.hypot(q.x-p.pads[i===3?1:0].x,q.y-p.pads[i===3?1:0].y),500)
}
assert.equal(p.driver.length,3200)
const old=JSON.stringify(p)
const ride=rideState(p.car)
ride.advance(2)
assert.equal(ride.frame.door,0)
ride.advance(6)
assert.equal(ride.frame.door,1)
assert.ok(!ride.frame.seated)
ride.sit()
assert.ok(ride.frame.seated)
const duration=rideDuration()
assert.ok(duration>290&&duration<325)
let closest=Infinity,emission=false,passing=false,x=0
for(let i=0;i<11000;i++){
 const {lead,column,car,dust,elapsed}=ride.advance(.1)
 assert.ok(car.s>=x&&car.s-x<=speed*.1+1e-5)
 x=car.s
 closest=Math.min(closest,Math.hypot(lead.x-car.x,lead.y-car.y))
 // One metre between the two bodies where the car overtakes on the ramp.
 for(const q of column)assert.ok(Math.hypot(q.x-car.x,q.y-car.y)>=(4.4+2.64)/2+1)
 if(dust.some(q=>q.source==='lead'))emission=true
 if(elapsed<duration&&column.some(q=>q.v>0&&Math.abs(q.x-car.x)<5&&Math.abs(q.y-car.y)<.3))passing=true
}
assert.ok(closest>8.5&&emission&&passing)
const ramp=p.roads[1]
assert.equal(ride.frame.column.length,3)
assert.ok(ride.frame.stopped)
// Leave the transverse fuel road free. The rear axle settles just below
// its plateau, with the leading drum one metre short of the junction.
const last=ride.frame.column.at(-1)
near(last.z,ramp.at(-1).z,.025)
near(p.hall.y-p.hall.length/2-last.y,18)
// The cross street now serves as the hall exit. Allow two metres
// level at its sill and five metres for the crown of the truck road.
assert.ok(p.hall.z>=last.z&&p.hall.z-last.z<=(18-6-5-2)*.12+.025)
for(const [i,q] of ride.frame.column.entries()){
 const stop=rideAt(ramp.at(-1).s-6-13*(2-i),ramp)
 near(q.v,0)
 for(const key of ['x','y','z','s'])near(q[key],stop[key])
}
assert.ok(traffic(yardZero).column.every(q=>q.v>0))
assert.ok(traffic(convoyStart-1).heavy.y<p.factory.y+90)
for(const mark of [2,3,4])assert.ok(rideState(p.car,mark).frame.seated)
for(const [v,t,h] of [[4,4.9,4.9],[5,6.2,7.7],[6,7.4,11.1]]){
 near(2*v/MOON.g,t,.055)
 near(grain(v,v/MOON.g),h,.055)
 near(grain(v,2*v/MOON.g),0)
}
assert.ok(old===JSON.stringify(p))
for(const part of ['ride','view','ui','traffic','tracks']){
 const code=readFileSync(new URL('../src/future-'+part+'.mjs',import.meta.url),'utf8')
 assert.doesNotMatch(code,/localStorage|indexedDB|\.save\(|\.contract\b|\.tick\(|from ['"].*\/(save|contracts|world)\.mjs/)
}
console.log('PASS 72 quantities, ride, passing, launches, unsaved preview',{duration,closest})
