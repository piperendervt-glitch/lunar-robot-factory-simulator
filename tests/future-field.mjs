import assert from 'node:assert/strict'
import * as T from 'three'
import {field,station} from '../src/future-field.mjs'
import {terracePower,solarJoists} from '../src/future-solar.mjs'
import {solarSteps} from '../src/future-terraces.mjs'
import {HEIGHT} from '../src/cargo-lander.mjs'
import {plan as p,futureGround as ground} from '../src/future-plan.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {launcherPayload,SUPPLY,MOON} from '../src/physics.mjs'
import {lunarSky} from '../src/future-sky.mjs'

const kit={terrain:new T.MeshStandardMaterial(),metal:new T.MeshStandardMaterial(),ground,mesh(fn,fine){
 return new T.Mesh(fine?withDetail(()=>pack(fn)):pack(fn),this.metal)
}}
const {abs,max,hypot}=Math
const near=(a,b,tol=.001)=>assert.ok(abs(a-b)<tol,`${a} ≠ ${b}`)
const {root,update}=field(p,kit)
const power=root.getObjectByName('towers'),pads=root.getObjectByName('pads')
const rail=root.getObjectByName('driver'),lander=root.getObjectByName('lander')
const rig=root.getObjectByName('unloading'),approach=root.getObjectByName('approach')
const sun=lunarSky(p.utc)
function count(group){
 let triangles=0
 group.traverseVisible(o=>{
  if(!o.isMesh)return
  triangles+=(o.geometry.index??o.geometry.attributes.position).count*(o.count??1)/3
 })
 return triangles
}
function bounds(m){
 m.geometry.computeBoundingBox()
 return m.geometry.boundingBox
}
function check(pov,density,focus=pov){
 const eye=new T.Vector3(pov.x,pov.y,pov.z+1.64)
 update(eye,{}, {density},focus)
 root.updateMatrixWorld()
 let triangles=0
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const geom=o.geometry
  triangles+=(geom.index||geom.attributes.position).count*(o.count??1)/3
  assert.ok(Number.isFinite(bounds(o).min.z))
 })
 // Verify actual panel positions and counts through both LOD changes,
 // including the curvature used by winter-relief outside the 768 m ring.
 const panels=new Set(),poles=new Set(),mat=new T.Matrix4()
 power.traverseVisible(m=>{
  const pv=m.name==='panels'||m.name==='park-pv40'
  const mast=m.name==='lattice'||m.name==='distant-mast'||m.name.startsWith('park-lattice')
  if(!pv&&!mast)return
  const box=bounds(m),seen=pv?panels:poles
  for(let i=0;i<m.count;i++){
   const id=m.userData.instances[i]
   assert.ok(!seen.has(id))
   seen.add(id)
   const t=p.towers[id-1]
   m.getMatrixAt(i,mat)
   const dx=t.x-focus.x,dy=t.y-focus.y,r=max(abs(dx),abs(dy))
   const drop=r>768?(dx*dx+dy*dy)*(1-(768/r)**2)/(2*MOON.radius):0
   near(mat.elements[12],t.x)
   near(mat.elements[13],t.y)
   near(mat.elements[14],t.baseZ-drop)
   if(mast)near(box.max.z,t.height,.01)
   if(pv){
    near(box.min.x,-t.width/2)
    near(box.max.x,t.width/2)
    near(box.min.z,t.bottom)
    near(box.max.z,t.top)
    const normal=new T.Vector3(0,-1,0).transformDirection(mat)
    assert.ok(normal.dot(sun)>.9)
   }
  }
 })
 assert.equal(panels.size,610)
 assert.equal(poles.size,610)
 assert.deepEqual(poles,panels)
 const hull=lander.children.filter(q=>q.visible)
 assert.equal(hull.length,1)
 // The ship now has absolute dimensions and the crane is articulated.
 // Include its deployed hardware when measuring the stowed height.
 const craft=new T.Box3().setFromObject(hull[0],true)
 near(hull[0].scale.z,1)
 near(craft.min.z,lander.position.z)
 rig.traverseVisible(o=>{
  if(o.isMesh)craft.union(bounds(o).clone().applyMatrix4(o.matrixWorld))
 })
 near(craft.max.z-lander.position.z,HEIGHT)
 near(craft.min.z,lander.position.z)
 near(rig.position.x,p.lander.x-p.pads[p.lander.pad].x)
 near(rig.position.y,p.lander.y-p.pads[p.lander.pad].y)
 near(lander.position.z,pads.children[p.lander.pad].position.z)
 assert.equal(pads.children.length,4)
 for(const [i,m] of pads.children.entries()){
  const q=p.pads[i]
  near(m.position.x,q.x)
  near(m.position.y,q.y)
  near(m.userData.diameter,120)
  const banks=m.children.filter(o=>o.visible&&o.name.startsWith('berm'))
  assert.equal(banks.length,1)
  const edge=bounds(banks[0])
  near(edge.max.z,q.berm)
  assert.ok(edge.min.z<0&&edge.max.x>q.bermRadius)
 }
 const spans=rail.children.filter(m=>m.visible&&m.name.startsWith('rail-'))
 spans.sort((a,b)=>a.userData.from-b.userData.from)
 let end=0
 for(const m of spans){
  assert.equal(m.userData.from,end)
  const a=station(p.driver,end,ground,p.road.width)
  end=m.userData.to
  const b=station(p.driver,end,ground,p.road.width)
  const box=bounds(m)
  // A detailed pier's 1.5 m square sole straddles the first station.
  near(box.min.y,a.y,.751)
  near(box.max.y,b.y,.4)
 }
 assert.equal(end,3200)
 return triangles
}

const small=SUPPLY.small,tli=launcherPayload(p.lander.booster)
near(tli*small.landed/small.tli-60-.2*tli,p.lander.cargo)
near(Math.cbrt(p.lander.booster/small.booster),p.lander.scale)
assert.ok(p.lander.height>10)
assert.equal(p.towers.length,610)
for(const [i,t] of p.towers.entries()){
 assert.equal(t.row,Math.floor(i/100))
 if(i%100)near(t.x,p.towers[i-1].x-60)
 if(i>=100)near(t.y,p.towers[i-100].y+400)
 assert.equal(t.height,34)
 assert.equal(t.width*(t.top-t.bottom),240)
 for(const a of t.feet)near(a.z,ground(a.x,a.y))
}
let skipped=0
for(let s=0;s<p.driver.length;s+=10){
 const q=station(p.driver,s,ground,p.road.width)
 assert.ok(q.z-q.ground>1.05)
 if(!q.pier)skipped++
 else for(const y of p.driver.crossings)assert.ok(abs(y-q.y)>p.road.width/2+.75)
}
assert.equal(skipped,p.driver.crossings.length)
const far=check(p.stop,2)
assert.ok(far<100000)
// The former 100k limit included two shiplets (8,964 and 8,912
// triangles). Preserve the rest of the field's allowance separately
// and charge both visible cargo landers against their new limits.
const parked=count(lander)+count(rig),inbound=count(approach)-count(approach.getObjectByName('engines'))
assert.ok(parked>0&&parked<=25000,parked)
assert.ok(inbound>0&&inbound<=25000,inbound)
assert.ok(far-parked-inbound<100000-8964-8912)
const close=check(p.towers[0],3)
const feet=power.getObjectByName('park-foot2'),matrix=new T.Matrix4()
assert.equal(feet.count,4)
for(let i=0;i<4;i++){
 feet.getMatrixAt(i,matrix)
 const [x,y,z]=matrix.elements.slice(12,15)
 near(z,ground(x,y))
}
check(p.towers[417],1)
check(p.airlock,1)
check(p.pads[2],3)
check(p.driver,3)
check(p.stop,1)
// Both eyes see the same 3200 m guideway down to each corrected vertex.
// Move the curvature origin, approach the track, and then return.
function railVertices(eye,stopped,tourVR=true){
 update(eye,{stopped},{tourVR,density:tourVR?1:3})
 const spans=rail.children.filter(m=>m.visible&&m.name.startsWith('rail-'))
 spans.sort((a,b)=>a.userData.from-b.userData.from)
 const xyz=[]
 let at=0
 for(const m of spans){
  assert.equal(m.userData.from,at)
  at=m.userData.to
  const q=m.geometry.attributes.position
  for(let i=0;i<q.count;i++)xyz.push(q.getX(i),q.getY(i),Math.fround(q.getZ(i)+m.position.z))
 }
 assert.equal(at,3200)
 return {count:spans.length,xyz}
}
for(const site of [p.stop,p.airlock,p.driver,p.stop]){
 const separate=railVertices(site,false),joined=railVertices(site,true)
 assert.equal(joined.xyz.length,separate.xyz.length)
 assert.ok(joined.xyz.every((v,i)=>v===separate.xyz[i]))
 if(site===p.stop){
  assert.equal(separate.count,32);assert.equal(joined.count,4)
  const desktop=railVertices(site,true,false)
  assert.equal(desktop.count,4)
  assert.deepEqual(desktop.xyz,separate.xyz)
 }
 if(site===p.driver)assert.ok(joined.count>10)
}
check(p.stop,1)
// All 120 roof sheets face east. Check actual front vertices and the
// rack's full geometry against the reserved roof and sight-line envelope.
const bank=terracePower(p,kit),roof=p.terraceSolar
const sheets=bank.getObjectByName('roof-panels'),braces=bank.getObjectByName('roof-braces')
assert.equal(bank.children.length,2)
assert.equal(sheets.count,120)
assert.equal(braces.count,sheets.count)
const envelope=new T.Box3().setFromObject(bank)
near(envelope.min.z,roof.z)
assert.ok(envelope.max.z<=roof.z+roof.height)
for(const axis of ['x','y']){
 const span=axis==='x'?roof.width:roof.length
 assert.ok(envelope.min[axis]>=roof[axis]-span/2&&envelope.max[axis]<=roof[axis]+span/2)
}
const rows=new Set(),columns=new Set()
// Check every vertex against the stepped volume used in the approach
// horizon test, including the fixed joists packed with the retaining wall.
const steps=solarSteps(roof)
const checkStep=({x,y,z})=>assert.ok(steps.some(q=>
 abs(x-q.x)<=q.width/2+.001&&abs(y-q.y)<=q.length/2+.001&&
 z>=q.z-.001&&z<=q.z+q.height+.001),[x,y,z])
const joists=pack(()=>solarJoists(roof)).attributes.position
for(let j=0;j<joists.count;j++)checkStep(new T.Vector3().fromBufferAttribute(joists,j))
for(let i=0;i<sheets.count;i++){
 for(const item of [braces,sheets]){
  item.getMatrixAt(i,matrix)
  const pos=item.geometry.attributes.position
  for(let j=0;j<pos.count;j++)checkStep(new T.Vector3().fromBufferAttribute(pos,j).applyMatrix4(matrix))
 }
 sheets.getMatrixAt(i,matrix)
 const {position}=sheets.geometry.attributes
 const [a,b,c]=[0,1,2].map(j=>new T.Vector3().fromBufferAttribute(position,j).applyMatrix4(matrix))
 const n=new T.Triangle(a,b,c).getNormal(new T.Vector3())
 near(Math.atan2(n.x,n.y),sun.az,.00001)
 near(Math.acos(n.z)*180/Math.PI,29)
 near(n.dot(sun),Math.sin(sun.el+29*Math.PI/180),.00001)
 near(a.distanceTo(b),2);near(b.distanceTo(c),2)
 rows.add(a.y);columns.add(a.x)
}
assert.equal(rows.size,6)
assert.equal(columns.size,20)
assert.equal(sheets.material.customProgramCacheKey(),power.getObjectByName('panels').material.customProgramCacheKey())
assert.equal(power.getObjectByName('panels').material,power.getObjectByName('park-pv40').material)
console.log('PASS future field',JSON.stringify({far,close,skipped,height:HEIGHT,parked,inbound}))
