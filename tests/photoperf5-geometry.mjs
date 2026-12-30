import assert from 'node:assert/strict'
import * as T from 'three'
import {field} from '../src/future-field.mjs'
import {plan,futureGround} from '../src/future-plan.mjs'
import {drives} from '../src/trial-path.mjs'
import {arrivalState} from '../src/trial-arrival.mjs'
import {rideDuration} from '../src/future-ride.mjs'
import {arrivalLead,touchdown} from '../src/future-flight.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {uploadVisit} from '../src/visit-geometry.mjs'
import {collectVisit} from '../src/visit-warm.mjs'
import {brokenBlocks} from '../src/future-blocks.mjs'
import {stoneField,xrStoneSlots} from '../src/stones.mjs'
import {distantRelief} from '../src/winter-relief.mjs'
import {heavyView} from '../src/heavy-view.mjs'
import {initializeChassis} from '../src/heavy.mjs'

// Near the eastern slope the ground's fractures cast from their
// front faces. The loose fines using the same material still cast from
// the back. Both programs must be queued while the batch is hidden.
{
 const scene=new T.Scene(),stoneMaterial=new T.MeshStandardMaterial()
 const geometry=new T.PlaneGeometry(),origin={value:new T.Vector2()}
 brokenBlocks(scene,{terrain:{geometry},origin,stoneMaterial},new T.Vector3(1,0,.02))
 const field=scene.getObjectByName('ejecta')
 field.visible=false
 const retired=new T.Group(),old=new T.Mesh()
 old.castShadow=true
 retired.userData.skipVisit=true
 retired.add(old)
 scene.add(retired)
 const job={collect(s,c,t,objects){
  assert.ok(!objects.includes(old))
  const shadows=objects.filter(o=>o.material.isMeshDepthMaterial)
  assert.equal(shadows.length,field.children.length)
  for(const o of field.children){
   const depth={side:T.BackSide}
   o.onBeforeShadow(null,o,null,null,o.geometry,depth)
   const queued=shadows.find(q=>q.geometry===o.geometry)
   assert.equal(queued.material.side,depth.side)
   assert.equal(depth.side,o.name==='ejecta-fractures'?T.FrontSide:T.BackSide)
   o.onAfterShadow(null,o,null,null,o.geometry,depth)
   assert.equal(depth.side,T.BackSide)
  }
 }}
 collectVisit(job,scene,new T.PerspectiveCamera(),{},[])
}

// Register hidden, detached and late-created cuts exactly once. A
// failed transfer must restore even an indexed cut's partial range.
for(const fail of [false,true]){
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(),session=new EventTarget()
 const hidden=new T.Mesh(new T.BoxGeometry()),late=new T.SkinnedMesh(new T.SphereGeometry())
 late.skeleton=new T.Skeleton([new T.Bone()])
 const other=new T.PlaneGeometry().toNonIndexed(),extra=new T.Mesh(new T.PlaneGeometry())
 // A sign, a shader map, and a uniform installed by onBeforeCompile.
 // Don't send depth buffers, live targets or incomplete scans as images.
 const sign=new T.CanvasTexture({}),screen=new T.CanvasTexture({}),detail=new T.DataTexture()
 const scan=new T.DataTexture(),rt=new T.WebGLRenderTarget(),images=[]
 scan.source.dataReady=false
 hidden.material.map=sign
 late.material=new T.ShaderMaterial({uniforms:{screen:{value:screen},prior:{value:rt.texture}}})
 const compiled={uniforms:{maps:{value:[detail,sign,new T.DepthTexture(),scan]}}}
 let n=0,freed=0
 other.addEventListener('dispose',()=>freed++)
 hidden.geometry.setDrawRange(3,15)
 hidden.visible=false
 const prepare=s=>{assert.equal(s,session);n++;scene.add(late);return [other,hidden.geometry]}
 hidden.userData.visitGeometry=hidden.geometry.userData.visitGeometry=prepare
 // A previous visit can leave a hidden subtree with its own uploads.
 const dormant=new T.Group(),old=new T.Mesh()
 dormant.userData.skipVisit=true
 old.userData.visitGeometry=()=>assert.fail('prepared a different visit')
 old.material.map=new T.CanvasTexture({})
 dormant.add(old)
 scene.add(hidden,dormant)
 const target={},previous={},seen=new Set()
 let current=previous
 const renderer={autoClear:true,sortObjects:true,xr:{enabled:true,getSession:()=>session},
  properties:{get:m=>m===extra.material?compiled:{}},initTexture:t=>images.push(t),
  getRenderTarget:()=>current,setRenderTarget:t=>{current=t},
  render(batch,cam){
   assert.equal(cam,camera)
   assert.equal(current,target)
   assert.equal(this.xr.enabled||this.autoClear||this.sortObjects,false)
   for(const {geometry:g,material:m,frustumCulled} of batch.children){
    assert.equal(frustumCulled,false)
    assert.ok(!seen.has(g))
    seen.add(g)
    if(g.index){
     assert.equal(g.drawRange.count,0)
     assert.equal(m.side,T.DoubleSide)
     assert.equal(m.colorWrite||m.depthWrite,false)
     assert.notEqual(m,hidden.material)
    }else assert.equal(m.visible,false)
   }
   if(fail)throw Error('interrupted')
  }}
 const run=()=>Array.from(uploadVisit(renderer,scene,camera,target,[extra,hidden]))
 if(fail)assert.throws(run,/interrupted/)
 else run()
 assert.equal(n,1)
 assert.equal(images.length,4)
 assert.deepEqual(new Set(images),new Set([sign,screen,detail,late.skeleton.boneTexture]))
 assert.deepEqual(seen,new Set([hidden.geometry,other,late.geometry,extra.geometry]))
 assert.deepEqual(hidden.geometry.drawRange,{start:3,count:15})
 assert.equal(hidden.visible,false)
 assert.equal(hidden.parent,scene)
 assert.equal(current,previous)
 assert.ok(renderer.xr.enabled&&renderer.autoClear&&renderer.sortObjects)
 session.dispatchEvent(new Event('end'))
 assert.equal(freed,1)
}

// Crossing a tile boundary must keep the same GPU geometry, attribute
// and storage identities, even after a seek. Release slack on leaving VR.
{
 const session=new EventTarget(),world={terrain:{},cleared:()=>false,buried:()=>false,wheelCover:()=>false}
 const field=stoneField(new T.Scene(),{}, {value:new T.Vector3(1,0,0)})
 const show=x=>{
  let i=0
  do{field.update(world,x,-1930,1,()=>0);assert.ok(++i<500)}while(field.busy())
 }
 show(790)
 field.group.userData.visitGeometry(session)
 const buffers=()=>field.group.children.map(({geometry:g})=>[g,g.attributes.position,g.attributes.position.array])
 const before=buffers()
 assert.equal(before.length,xrStoneSlots)
 for(const x of [799,811,1013]){
  show(x)
  for(const [i,row] of buffers().entries())row.forEach((v,j)=>assert.equal(v,before[i][j]))
  for(const {geometry:g,visible} of field.group.children)if(visible){
   assert.equal(g.drawRange.count,g.attributes.position.count)
   assert.ok(g.boundingSphere.radius>0)
  }
 }
 session.dispatchEvent(new Event('end'))
 assert.ok(field.group.children.length<xrStoneSlots)
 for(const [,,a] of buffers())assert.ok(a.length<3*32768)
}

// A staged handoff and an immediate seek must agree with the original
// survey down to the last normal, while retaining the live GPU buffers.
{
 const ref=new T.Mesh(),vr=new T.Mesh(),world={terrain:{}}
 const flat=distantRelief(ref),show=distantRelief(vr),session=new EventTarget()
 show(true,0,0,world)
 const mesh=vr.children[0],g=mesh.geometry,p=g.attributes.position
 mesh.userData.visitGeometry(session)
 for(const x of [10,80]){
  if(x===10)show.prime(x,0,world)
  flat(true,x,0,world);show(true,x,0,world)
  assert.equal(mesh.geometry,g)
  assert.equal(mesh.geometry.attributes.position,p)
  for(const [name,a] of Object.entries(ref.children[0].geometry.attributes))
   assert.deepEqual(g.attributes[name].array,a.array)
 }
 session.dispatchEvent(new Event('end'))
 show(true,90,0,world)
 assert.notEqual(mesh.geometry,g)
}

// The survey cuts of a parked excavator overlap between 88 and 95 m.
// Building its other cut must preserve the current side of that overlap.
{
 const scene=new T.Group(),metal=new T.MeshStandardMaterial()
 const draw=heavyView({scene,metal,looseSoil:metal.clone(),support:(x,y,z)=>z,fixedDisplay:()=>true})
 const world={heavy:[initializeChassis({kind:'excavator',id:1,x:0,y:0,a:0})],sun:{vis:1}}
 const show=d=>draw(world,new T.Vector3(d,0,1.7),()=>0,1,0,null,[])
 show(86);show(92)
 const visible=()=>scene.children.filter(o=>o.visible).map(o=>o.name)
 const names=visible()
 assert.ok(names.includes('heavy-1-chassis1'))
 draw.prepareVisit(world)
 assert.deepEqual(visible(),names)
 const count=scene.children.length
 show(92)
 assert.deepEqual(visible(),names)
 show(100)
 assert.ok(visible().includes('heavy-1-chassis0'))
 assert.equal(scene.children.length,count)
}
// Every leg, including the first climb and the full loop. Align the
// cargo ship with touchdown so both L27 cuts can be seen at the pad.
{
 const session=new EventTarget(),kit={
  terrain:new T.MeshStandardMaterial(),metal:new T.MeshStandardMaterial(),ground:futureGround,
  mesh(fn,fine){return new T.Mesh(fine?withDetail(()=>pack(fn)):pack(fn),this.metal)}
 }
 const {root,update,prepareVisit}=field(plan,kit)
 const elapsed=rideDuration()-arrivalLead+touchdown
 const show=(p,arrival)=>update(new T.Vector3(p.x,p.y,futureGround(p.x,p.y)+1.65),{elapsed,arrival},{density:1,tourVR:true})
 // The shuttle reserves the pad. Keep the parked L27, but reserve no
 // detailed incoming hull until switching to the guided visit.
 show(plan.route[0],arrivalState().frame.arrival)
 root.getObjectByName('lander').userData.visitGeometry(session)
 assert.ok(root.getObjectByName('supply-detail'))
 assert.equal(root.getObjectByName('approach-detail'),undefined)
 show(plan.route[0])
 prepareVisit(true)
 // The first completed berm survives interruption. Retrying the job
 // must return the same geometry once, without revealing a hidden cut.
 const pads=root.getObjectByName('pads'),partial=pads.userData.visitGeometry(session)
 const firstBerm=partial.next().value
 partial.return()
 const detail=pads.children[0].getObjectByName('berm-detail')
 assert.equal(firstBerm,detail.geometry)
 const wasVisible=detail.visible
 const berms=[...pads.userData.visitGeometry(session)]
 assert.equal(berms.length,plan.pads.length)
 assert.equal(berms[0],firstBerm)
 assert.equal(detail.visible,wasVisible)
 assert.deepEqual(berms,pads.children.map(p=>p.getObjectByName('berm-detail').geometry))
 const ready=new Set(),work=new Set()
 root.traverse(o=>{if(o.userData.visitGeometry)work.add(o.userData.visitGeometry)})
 for(const make of work)for(const g of make(session)||[])ready.add(g)
 root.traverse(o=>{if(o.geometry)ready.add(o.geometry)})
 const used=new Set()
 const check=p=>{
  show(p)
  root.traverseVisible(o=>{
   if(o.geometry)assert.ok(ready.has(o.geometry),o.name)
   used.add(o.name)
  })
 }
 for(const {line} of [{line:plan.route},...drives]){
  for(let i=0;i<line.length;i+=30)check(line[i])
  check(line.at(-1))
 }
 for(const name of ['supply-detail','approach-detail','berm-detail','park-base1','rail-0-1','assembly','cargo-0'])
  assert.ok(used.has(name),name)
 // A pedestrian can switch between towers and follow the guideway
 // past the end of the driving route, all with the uploaded geometry.
 const leads=root.getObjectByName('tower-leads').geometry
 for(const tower of plan.towers.slice(0,2)){
  check(tower)
  const mesh=root.getObjectByName('tower-leads')
  assert.ok(mesh.visible)
  assert.equal(mesh.geometry,leads)
  assert.ok(Math.abs(leads.attributes.position.getX(0)-tower.x)<1)
 }
 check(plan.driver.track.at(-30))
 assert.ok(used.has('rail-'+(plan.driver.length-100)+'-1'))
 session.dispatchEvent(new Event('end'))
}

console.log('PASS headset geometry preparation, reuse, handoff and release')
