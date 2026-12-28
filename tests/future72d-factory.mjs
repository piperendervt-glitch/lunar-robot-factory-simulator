import assert from 'node:assert/strict'
import * as T from 'three'
import {factories} from '../src/future-factory.mjs'
import {plan} from '../src/future-plan.mjs'
import {traffic,rideDuration} from '../src/future-ride.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {workKW,hallKW} from '../src/future-task-lights.mjs'
import {SENSOR} from '../src/exposure.mjs'
import {worksLamps,hallLamps,hallSignLamps,hallEnd,eaves,bayRows,serviceRows,
 arcOutput,shutter,weldPoint,workLightVolume,visor} from '../src/future-room-light.mjs'

const near=(a,b,t=.0001)=>assert.ok(Math.abs(a-b)<t,a+' / '+b)
const sum=items=>items.reduce((v,a)=>v+a[6],0)
const both=[-1,1]
const row=list=>{
 for(let j=1;j<list.length;j++)near(list[j]-list[j-1],7)
}
row(bayRows)
row([...eaves.map(v=>-v).reverse(),...eaves])
row(serviceRows)
assert.equal(serviceRows.at(-1),45)
for(const s of both){
 const lamps=worksLamps.filter(p=>p[0]===s*21&&p[2]===20.12)
 assert.deepEqual(lamps.map(p=>p[1]),bayRows)
 for(const x of eaves){
  const heads=worksLamps.filter(p=>p[0]===s*x&&p[1]===93.5)
  assert.ok(heads.some(p=>p[5]>0)&&heads.some(p=>p[5]<0))
  assert.deepEqual(heads.find(p=>p[2]===16.68).slice(3),[-s*2,-17,-15,.12,4])
 }
}
for(const [i,a] of hallEnd.entries()){
 near(Math.hypot(a.x,a.y-30),12.8)
 if(i){
  const b=hallEnd[i-1]
  near(12.8*Math.acos(a.u*b.u+a.v*b.v),6.912)
 }
}
// Two sides. Four heads per station, a second pair on alternate
// brackets and four jig lights. Ten triples on the front eaves.
near(sum(worksLamps),2*(25*640+13*280+4*95+5*370+150+120)/1000)
near(sum(hallLamps),(2*(14*160+11*144+5*960+420+120)+6*(240+420))/1000)
near(workKW,sum(worksLamps)+2*(.06+.11+30)+3.5)
near(hallKW,sum(hallLamps)+2*(.16+.12)+.6)
near(workKW+hallKW,131.568)
near(sum(hallSignLamps),4.48)
// Centre of the 14 m sign. I(0) = 6 * 640 * 150 / (2 pi).
// Each 45-degree beam starts 1.16 m in front of the enamel and
// 1.31 m below its centre. Include incidence and off-axis falloff.
let illuminance=0
for(const [x,y,z,u,v,w,k,n] of hallSignLamps){
 const direction=new T.Vector3(-x,-2.94-y,14.51-z)
 const d2=direction.lengthSq()
 const cos=direction.normalize().dot(new T.Vector3(u,v,w).normalize())
 illuminance+=k*150000*(n+1)/(2*Math.PI)*cos**n*direction.y/(d2+.016)
}
near(illuminance,20980,1)

const volume=workLightVolume()
let r
do{r=volume.next()}while(!r.done)
const {width,height,data}=r.value.image
const lux=(x,y,z,c,hall=false)=>{
 const i=19+x/2+width*((hall?129:47)+y/2+height*z/2)
 return T.DataUtils.fromHalfFloat(data[4*i+c])*136000/SENSOR
}
// The end prisms now take one cell out of each linear diffuser.
// No upward beam aims straight down the aisle. At the end wall
// and its crown even a surface facing down sees the lit floor.
near(lux(0,48,16,2*width+1,true),153.31,.1)
near(lux(0,42,24,2*width+2,true),476.95,.1)
near(lux(0,24,18,1),281.53,.5)
near(lux(10,60,12,1),102.03,.2)
// Vertical front faces and columns. At (10,88) the portal hides
// about 196 of the 313 incident lux at floor level.
near(lux(10,88,4,1),102.12,.2)
near(lux(10,88,10,1),494.93,.5)
near(lux(10,88,0,2),313,1)
near(lux(10,88,0,3),196,1)
// Two metres out on the inspection deck. The image source is twice
// the visor height above the port. Check the ray fits inside the sheet.
const z=1.865,virtual=z+2*visor.rise
assert.ok(2*visor.rise/virtual<.75*visor.reach)
const reflected=visor.reflectance*virtual/z*((4.16+z*z)/(4.16+virtual*virtual))**2
assert.ok(reflected>.30&&reflected<.60)
r.value.dispose()

const metal=new T.MeshStandardMaterial()
const {root,update}=factories(plan,{metal,terrain:{map:new T.Texture()},mesh(draw,fine){
 return new T.Mesh(fine?withDetail(()=>pack(draw)):pack(draw),metal)
}})
const find=name=>root.getObjectByName(name)
const eye=new T.Vector3().copy(plan.stop),load=find('assemblyLoad')
const trolley=find('assemblyTrolley'),bridge=find('assemblyBridge')
const frame=traffic(rideDuration())
const moving=find('dispatchGo'),hold=find('dispatchHold')
const at=t=>{
 update(eye,{time:t,column:frame.column},{density:2})
 near(load.position.x,trolley.position.x)
 near(load.position.y,bridge.position.y)
 load.updateMatrix()
 const b=new T.Box3().setFromBufferAttribute(load.geometry.attributes.position).applyMatrix4(load.matrix)
 // The complete load clears the tops of both service gantries.
 assert.ok(b.min.z>7.55&&Math.max(-b.min.x,b.max.x)<9.3)
 return b.getCenter(new T.Vector3()).x
}
for(let t=0;t<=60;t+=.5)at(t)
assert.ok(Math.abs(at(9)-at(11))>1)
assert.ok(Math.abs(at(21)-at(23))>1.8)
assert.ok(arcOutput(21)-arcOutput(23)>.6)
assert.ok(shutter(21)-shutter(23)>.3)
assert.ok(moving.material.color.g>100*hold.material.color.g)
const watts=m=>{
 const {r,g,b}=m.material.color
 return 2*Math.PI**2*.297**2*136000*(r*.2126+g*.7152+b*.0722)/(SENSOR*100)
}
near(watts(moving),151.05,.01)
update(eye,{time:0,column:traffic(0).column},{density:2})
near(watts(hold),90.13,.01)
assert.ok(hold.material.color.r>100*moving.material.color.r)

// Measure the physical arc gap against the installed arm, including
// the dispatch jig's yaw. Sparking in empty space fails this check.
const machine=find('excavatorStep4'),torch=new T.Vector3(...weldPoint)
machine.updateMatrix()
const vertices=machine.geometry.attributes.position
const vertex=i=>new T.Vector3().fromBufferAttribute(vertices,i).applyMatrix4(machine.matrix)
const hit=new T.Vector3()
let gap=Infinity
for(let i=0;i<vertices.count;i+=3){
 new T.Triangle(vertex(i),vertex(i+1),vertex(i+2)).closestPointToPoint(torch,hit)
 gap=Math.min(gap,torch.distanceTo(hit))
}
near(gap,.0045,.0001)

// Batching shares the portal pattern across one stretch of the row.
// Count the visible copies in world space, also when the observer
// crosses a detail boundary and only some workshops use the batch.
const hall=find('factory')
const mouth=hall.getObjectByName('workshop').children[2].geometry
const point=(x,y,z)=>[x,y,z].map(n=>n.toFixed(3)).join('/')
const expected=plan.shops.map(p=>point(p.x+4.6,p.y,p.z+.17)).sort()
for(const site of [plan.stop,plan.shops[3],plan.airlock,plan.factory]){
 eye.copy(site)
 update(eye,{time:12,column:frame.column},{density:2})
 root.updateMatrixWorld(true)
 const actual=[]
 hall.traverseVisible(o=>{
  if(o.geometry!==mouth)return
  for(let k=0;k<(o.count??1);k++){
   const m=new T.Matrix4()
   if(o.isInstancedMesh)o.getMatrixAt(k,m)
   actual.push(point(...new T.Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld)).toArray()))
  }
 })
 assert.deepEqual(actual.sort(),expected)
}
// Bridge positions remain independent inside a row. Compare the
// displayed matrices with the original local arms at different phases.
const bridges=hall.children.filter(q=>q.name==='workshop').map(q=>q.children[1])
for(const t of [9,23,43]){
 eye.copy(plan.stop)
 update(eye,{time:t,column:frame.column},{density:3})
 root.updateMatrixWorld(true)
 const all=bridges.map(q=>point(...new T.Vector3().setFromMatrixPosition(q.matrixWorld).toArray()))
 const levels=new Set(bridges.map(q=>q.geometry))
 const drawn=[]
 let calls=0
 hall.traverseVisible(o=>{
  if(!levels.has(o.geometry))return
  calls++
  for(let k=0;k<(o.count??1);k++){
   const m=new T.Matrix4()
   if(o.isInstancedMesh)o.getMatrixAt(k,m)
   drawn.push(point(...new T.Vector3().setFromMatrixPosition(m.premultiply(o.matrixWorld)).toArray()))
  }
 })
 assert.deepEqual(drawn.sort(),all.sort())
 assert.ok(calls<bridges.length)
}
// A narrow shadow camera misses the roof. Moving the same camera onto
// the building must restore all triangles, including both long edges.
const roof=find('shed'),depth=new T.OrthographicCamera(-16,16,9,-9,1,300)
for(const delta of [70,0,70]){
 depth.position.copy(plan.factory)
 depth.position.x+=delta
 depth.position.z+=100
 depth.updateMatrixWorld(true)
 roof.onBeforeShadow(null,roof,null,depth,roof.geometry)
 assert.equal(roof.geometry.drawRange.count,delta?0:Infinity)
 roof.onAfterShadow(null,roof,null,depth,roof.geometry)
 assert.equal(roof.geometry.drawRange.count,Infinity)
}
console.log('PASS factory and hall lighting, moving load, arc gap, furnace and signals')
