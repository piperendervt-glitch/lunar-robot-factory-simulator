import assert from 'node:assert/strict'
import * as T from 'three'
import {plan,futureGround} from '../src/future-plan.mjs'
import {pack} from '../src/assemblies.mjs'
import {concourse,headOptic} from '../src/future-concourse.mjs'
import {poolWeight} from '../src/future-sun-grid.mjs'
import {roomOptics,paneCd,occupiedKW} from '../src/future-task-lights.mjs'
import {occupied,lampScale,ladderBay} from '../src/future-service-detail.mjs'
import {terraceBuildings} from '../src/future-retaining.mjs'
import {hallDeliveries,deliveries} from '../src/future-ports.mjs'
import {suspension,localFrame} from '../src/future-suspension.mjs'
import {seatedEye} from '../src/future-car.mjs'
const near=(x,y,e=1e-6)=>assert.ok(Math.abs(x-y)<e,[x,y])
const {PI}=Math
// The new optical model uses the existing pools, including their
// utilisation losses. The discarded cos^12 profile sent all 4.5 Mlm
// towards the floor, which did not reproduce either pool.
const count=10000
let light=0,crossing=0,wing=0
for(let i=0;i<count;i++){
 const t=(i+.5)/count
 const strip=radius=>5000*2*PI*radius**2*t/count
 const u=1-t
 light+=strip(20)*poolWeight(20*t,false)
 crossing+=strip(13.5)*poolWeight(13.5*t,true)*(1+1.56*u*u*(3-2*u))
 const h=headOptic.sigma
 wing+=headOptic.scatter*Math.exp(-.5*(t/h)**2)*t/(h*h*count)
}
near(light,1749707,.5)
near(crossing,1577118,.5)
for(const lm of [light,crossing])assert.ok(lm+30000*150*headOptic.spill<30000*150)
assert.ok(30000*150*headOptic.spill/(PI*12.8**2)<5000/320)
near(wing,.0015,1e-9)
const kit={metal:new T.MeshStandardMaterial(),terrain:new T.MeshStandardMaterial(),ground:futureGround,
 mesh(fn){const m=new T.Mesh(pack(fn),this.metal);m.castShadow=true;return m}}
const root=concourse(plan,kit).root
assert.ok(!root.children.some(o=>o.name==='beacons'))
const lenses=root.getObjectByName('lenses')
assert.equal(lenses.count,40)
const {position:p,normal:n}=lenses.geometry.attributes
const pool=lenses.geometry.attributes.pool
near(pool.getX(0),plan.lamps[0].aimX)
near(pool.getY(0),plan.lamps[0].aimY)
near(pool.getZ(1),12.8)
assert.equal(p.count,12)
for(let i=0;i<n.count;i++)near(n.getZ(i),-Math.sin(.79),.00001)
// 1080 lines, 33 degrees, axial view at 250 m.
near(540*headOptic.width/Math.tan(16.5*PI/180)/250,1.896,.002)
near(occupiedKW(plan),12.144)
near(occupiedKW({...plan,terraces:[]}),6.072)
near(occupiedKW({homes:[plan.homes.at(-1)],terraces:plan.terraces.filter(q=>q.hangar||q.tier===1)}),0)
const W=roomOptics.window,E=roomOptics.entry
near(paneCd(W),4320/(PI*1.02*.54))
near(paneCd(E),864/(PI*.34*.12))
const panes=pack(()=>occupied(plan,true)).attributes
assert.equal(panes.position.count,22*7*6)
const structure=terraceBuildings(plan,kit).root
const obs=structure.getObjectByName('observation-slits')
const {color:c,position:v}=obs.geometry.attributes
const read=(a,i)=>new T.Vector3().fromBufferAttribute(a,i)
let flux=0,doors=0
for(let j=0;j<panes.position.count;j+=6){
 const i=c.count-panes.position.count+j
 const a=read(v,i),b=read(v,i+1),d=read(v,i+5)
 const area=a.distanceTo(b)*a.distanceTo(d),entry=area<.1
 if(entry)doors++
 near(area,entry?.0408:.5508,.0002)
 near(c.getX(i),lampScale(entry?E:W),1e-5)
 const cd=1260*(.2126*c.getX(i)+.7152*c.getY(i)+.0722*c.getZ(i))
 flux+=PI*area*cd
}
assert.equal(doors,22)
near(flux,22*(6*4320+864),55)
assert.ok(structure.getObjectByName('retaining-walls').castShadow)
const steps=pack(()=>ladderBay(2.05,5.4,true,false)).attributes.position
const rungs=[]
for(let j=0;j<steps.count;j+=36){
 const box=new T.Box3()
 for(let k=0;k<36;k++)box.expandByPoint(read(steps,j+k))
 const size=box.getSize(new T.Vector3())
 if(Math.abs(size.x-.675)<1e-5)rungs.push(box.getCenter(new T.Vector3()).z)
}
assert.equal(rungs.length,18)
for(let i=0;i<18;i++)near(rungs[i],.3*(i+1))
const loads=pack(hallDeliveries).attributes.position
const boxes=deliveries.map(()=>new T.Box3())
for(let i=0;i<loads.count;i++){
 const a=read(loads,i),k=deliveries.findIndex(([x])=>Math.abs(x-a.x)<1.18)
 assert.ok(k>=0&&a.y> -2114.5&&a.z>futureGround(a.x,a.y)-.028)
 boxes[k].expandByPoint(a)
}
const corners=boxes.flatMap(b=>[b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].map(y=>[x,y,b.max.z])))
for(let s=0;s<plan.length;s+=.5){
 const car=suspension(s,false),eye=localFrame(car)(...seatedEye(plan.car,car,2))
 for(const [x,y,z] of corners){
  const u=x-eye.x,w=y-eye.y,d=Math.hypot(u,w)
  if(u*Math.cos(car.yaw)+w*Math.sin(car.yaw)<d*Math.cos(PI/6))continue
  let screened=false
  for(let t=d-2;t>2;t-=1.5){
   const f=t/d
   if(futureGround(eye.x+u*f,eye.y+w*f)>eye.z+f*(z-eye.z)+.08){screened=true;break}
  }
  assert.ok(screened,[s,x,y,z])
 }
}
console.log('PASS directional heads, scattering integral, window and door flux, service access, screened deliveries', {light,wing,flux})
