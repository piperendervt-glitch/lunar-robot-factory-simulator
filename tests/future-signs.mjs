import assert from 'node:assert/strict'
import {atStation} from './helpers/station.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {rideState} from '../src/future-ride.mjs'
import {signLayout,legends,displayState,lockPressure,refreshLegends,pigmentKg,displayWatts,signBill} from '../src/future-signs.mjs'

const boards=signLayout(plan),art=legends(boards)
const near=(v,w)=>assert.ok(Math.abs(v-w)<1e-6,[v,w])
assert.equal(boards.length,boards.filter(b=>b.key.startsWith('post')).length+56,[...boards].map(b=>b.key).join())
near(pigmentKg(120),1.5)
near(displayWatts(4*1.2,5000,.3),226.194671)
near(displayWatts(1.2*.4,400),6.031858)
const bill=signBill(boards)
near(bill.enamel,6*.3*.45+14*1.8+20*1.4**2+2*4.55*.67+26*5+22*4+19*3+4*.7+.44*.18*10+2.95*.65)
near(bill.kg,bill.enamel/80)
near(bill.stripWatts,(4800*(2.88+2.6+3.2*1.4+6*3.9*.72+2.6*.8)+8400*14+8000*9.6)/90)
const opal=boards.filter(q=>q.backlit)
assert.equal(opal.length,7)
assert.ok(opal.every(q=>q.cd===4800))
const fullWhite=Math.PI*4800*(14*1.8+26*5+22*4+19*3+2.95*.65+2*4.55*.67)/100
near(bill.watts,bill.stripWatts+fullWhite+Math.PI*(1050*(2.88+2.6+3.2*1.4+6*3.9*.72+2.6*.8)*.22+1850*(1.44+14*.22+9.6*.24)+4400*2.4*.24+850*20*5.6*.022)/100)
assert.deepEqual(boards.filter(b=>b.descentCd).map(b=>b.key),['pad'+(plan.lander.pad+1)])
// The timetable faces boarding passengers without blocking the hall
// from the stopped rear seat. Check the whole plate at both ends.
const sign=boards.find(q=>q.key==='board')
for(const t of [12,43]){
 const [x,y,z]=atStation().advance(t).rear
 const c=Math.cos(sign.yaw),s=Math.sin(sign.yaw)
 assert.ok(c*(x-sign.x)+s*(y-sign.y)>0)
 assert.ok(sign.z+sign.h/2<z)
 for(const d of [-sign.w/2,sign.w/2]){
  const u=sign.x-s*d-x,v=sign.y+c*d-y
  // Rear-seat QA view at 55 degrees, turning three metres left per
  // hundred metres north and looking ten metres up at that distance.
  const tan=(u+.03*v)*Math.hypot(1,.03,.1)/(v-.03*u+.1*(sign.z-sign.h/2-z))
  const fraction=tan/(Math.tan(55*Math.PI/360)*16/9)
  assert.ok(fraction>.42&&fraction<.99)
 }
}
for(const [k,t] of art){
 const text=t.lines.map(q=>q[0]).join(' ')
 assert.match(text,/^[\x20-\x7e]*$/)
 assert.doesNotMatch(text,/Lunar Path|91-56F/i)
 if(k.startsWith('garden'))assert.match(text,/^GREENHOUSE (9|10)$/)
 else if(!/^[GH]-/.test(k))assert.doesNotMatch(text,/住居|温室|宇宙港|RESIDENCE|GREENHOUSE|SPACEPORT/i)
}
assert.equal(art.get('road70').lines[1][0],'0.4 km')
assert.equal(art.get('road690').lines[1][0],'300 m')
for(const b of boards){
 for(const foot of b.feet||[]){
  near(futureGround(foot.x,foot.y),foot.z)
  assert.ok(foot.z<b.z-b.h/2)
  if(b.key==='board'){
   assert.ok(foot.x-plan.stop.x>3)
   assert.ok(plan.factory.x-foot.x>4.9)
   assert.ok(Math.min(...plan.rail.points.map(p=>Math.hypot(p.x-foot.x,p.y-foot.y)))>5)
  }
 }
}
const start=rideState(plan.car)
assert.equal(displayState(plan,start.advance(5))[0],'vacuum')
assert.equal(displayState(plan,start.advance(2))[0],'open')
assert.equal(lockPressure(7),0)
const previous=[]
let count=0
const draw=(i,k)=>{assert.ok(art.has(k),k);count++}
for(const seconds of [0,12,67.99,68,150,820,1720,2240,86400]){
 const tick=atStation().advance(seconds)
 const keys=displayState(plan,tick)
 assert.equal(keys.length,34)
 assert.equal(keys.slice(5,10).map(x=>x[0]).join(''),new Date(Date.parse(plan.utc)+1000*tick.elapsed).toISOString().slice(11,16))
 refreshLegends(previous,keys,draw)
 const before=count
 assert.equal(refreshLegends(previous,displayState(plan,tick),draw),0)
 assert.equal(count,before)
}
console.log('PASS station displays, distance, UTC, clearance, unchanged legends, power and pigment',bill)
