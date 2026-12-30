// Simulate both entry routes with a link in flight. Neither a texture
// upload nor the first index draw should hold up the outdoor CPU work.
import assert from 'node:assert/strict'
import {Mesh,MeshStandardMaterial,PerspectiveCamera,PlaneGeometry,Scene,Texture,Vector3} from 'three'
import {machines} from '../src/future-machines.mjs'
import {heavyView} from '../src/heavy-view.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {shells} from '../src/future-shell.mjs'
import {uploadVisit} from '../src/visit-geometry.mjs'
import {prepareRooms} from '../src/room-view.mjs'
import {doors} from '../src/trial-doors.mjs'
import {prepareVisit,collectVisit} from '../src/visit-warm.mjs'

for(const arrival of [false,true])for(const cancel of [false,true]){
 const names=[...new Set(doors.map(d=>d.room))]
 if(arrival)names.push('cabin','bridge')
 const events=[],props=new Map(),programs=[],session=new EventTarget()
 // Driver calls during the old transfer step could block until the last
 // shader linked. Require a non-blocking poll before submitting data.
 const gl={TIMEOUT_EXPIRED:0,fenceSync(){events.push('fence');return {}},flush(){},
  clientWaitSync(fence){
   if(fence.waited)return 1
   fence.waited=true;events.push('wait');return 0
  },deleteSync(){}}
 const renderer={xr:{isPresenting:true,enabled:true,getSession:()=>session},
  info:{programs},getContext:()=>gl,extensions:{has:()=>false},
  getRenderTarget(){},setRenderTarget(){},properties:{get:m=>props.get(m)||{}},
  compile(batch){
   batch.traverse(o=>{
    const p={program:{},isReady:()=>true,getUniforms(){events.push('reflect '+o.name)}}
    props.set(o.material,{currentProgram:p})
    programs.push(p)
    events.push('link '+o.name)
   })
  },
  initTexture(t){events.push('texture '+t.name)},
  render(batch){
   for(const o of batch.children){
    assert.equal(o.geometry.drawRange.count,0)
    events.push('draw '+o.geometry.name)
   }
  }}
 function model(name){
  const mesh=new Mesh(new PlaneGeometry())
  mesh.name=mesh.geometry.name=name
  mesh.material.map=new Texture({})
  mesh.material.map.name=name
  mesh.userData.visitGeometry=()=>{events.push('prepare '+name)}
  return new Scene().add(mesh)
 }
 const rooms=new Map(names.map(name=>[name,{model:{root:model(name)},*prepare(){}}]))
 const view={scene:model('outside'),host:{renderer,detector:{*link(){yield;events.push('done')}}},
  *prepare(u,settings,entry,job){collectVisit(job,this.scene,new PerspectiveCamera(),null,[])},
  *prepareLighting(){events.push('lighting');yield 'lighting'}}
 const u={walker:{},frame:{arrival},graphics:{tourVR:true}}
 const indoor=prepareRooms(rooms,()=>view,null,u)
 indoor.next()
 const job=prepareVisit(view,u,null,indoor)
 for(const step of job)if(cancel&&step==='lighting')break
 const start=['link outside',...names.map(n=>'link '+n),...names.map(n=>'prepare '+n),'lighting']
 assert.deepEqual(events,cancel?start:[...start,'prepare outside',
  'fence','wait',...names.map(n=>'reflect '+n),'fence','wait','reflect outside',
  ...[...names,'outside'].flatMap(n=>['texture '+n,'draw '+n]),'done'])
 session.dispatchEvent(new Event('end'))
}
// Stop after the first hidden model and restart. Real machine batches,
// with a small common fixture in place of the production body builder.
{
 const site={x:0,y:0,z:0,yaw:0}
 const kit={terrain:{},mesh(){
  const g=new PlaneGeometry()
  for(const k of ['dust','finish','color','surf'])g.setAttribute(k,g.attributes.position.clone())
  return new Mesh(g)
 }}
 const fleet=machines({cranes:[],carriers:[site],pavers:[site],heads:[],rovers:[]},kit)
 const far=new Vector3(1000,0,0),profile={density:1}
 fleet.update(far,{},profile)
 const visible=()=>fleet.root.children.filter(o=>o.visible)
 const original=visible()
 assert.deepEqual(original.map(o=>o.name),['carriers','pavers'])
 const cut=fleet.root.userData.visitGeometry()
 assert.equal(cut.next().done,false)
 const first=fleet.root.children[2]
 assert.equal(first.visible,false)
 assert.deepEqual(visible(),original)
 cut.return()
 const hall={...site,length:10,radius:3,thickness:.5,wall:2}
 const house=shells({hall,homes:[],greenhouses:[]},kit).root
 const warm=house.userData.visitGeometry()
 warm.next()
 warm.next()
 warm.return()
 const sent=[],session=new EventTarget()
 const renderer={xr:{getSession:()=>session},getRenderTarget(){},setRenderTarget(){},
  render(batch){for(const o of batch.children)sent.push(o.geometry)}}
 const scene=new Scene().add(house,fleet.root)
 for(const _ of uploadVisit(renderer,scene,null,null,[])){}
 const shapes=[...house.userData.visitGeometry()].filter(Boolean)
 assert.equal(shapes.length,6)
 assert.deepEqual(shapes.slice(0,2),house.children[0].children.map(o=>o.geometry))
 assert.deepEqual(visible(),original)
 assert.equal(fleet.root.children.length,4)
 assert.equal(fleet.root.children[2],first)
 const expected=[...shapes,...fleet.root.children.map(o=>o.geometry)]
 assert.equal(sent.length,expected.length)
 sent.forEach((g,i)=>assert.equal(g,expected[i]))
 fleet.update(new Vector3(),{},profile)
 assert.deepEqual(visible(),fleet.root.children.slice(2))
 fleet.update(far,{},profile)
 assert.deepEqual(visible(),original)
 session.dispatchEvent(new Event('end'))
}
// Interrupt the fleet between two rigs. Only the first alternate cut
// exists then. A synchronous retry must preserve all current poses and
// add the remaining parts in the same order as a continuous traversal.
{
 const scene=new Scene(),metal=new MeshStandardMaterial()
 const draw=heavyView({scene,metal,looseSoil:metal.clone(),support:(x,y,z)=>z,fixedDisplay:()=>true})
 const world={sun:{vis:1},heavy:[1,2].map(id=>initializeChassis({id,kind:'excavator',x:0,y:id*5,a:0}))}
 const show=d=>draw(world,new Vector3(d,0,1.7),()=>0,1,0,null,[])
 const pose=()=>scene.children.filter(o=>o.visible).map(o=>[o.name,...o.matrix.elements,...(o.instanceMatrix?.array||[])])
 show(86);show(92)
 const initial=pose(),start=scene.children.length
 const warm=draw.prepareRigs(world)
 assert.deepEqual(warm.next(),{done:false,value:undefined})
 const first=scene.children.slice(start)
 assert.ok(first.some(o=>o.name==='heavy-1-chassis0'))
 assert.ok(first.every(o=>o.name.startsWith('heavy-1-')&&!o.visible))
 assert.deepEqual(pose(),initial)
 warm.return()
 draw.prepareVisit(world)
 const extra=scene.children.slice(start)
 assert.deepEqual(extra.map(o=>o.name),[...first.map(o=>o.name),...first.map(o=>o.name.replace('heavy-1-','heavy-2-'))])
 assert.deepEqual(pose(),initial)
 assert.deepEqual([...draw.prepareRigs(world)],[undefined,undefined])
 assert.deepEqual(scene.children.slice(start),extra)
 show(92)
 assert.deepEqual(pose(),initial)
 show(100)
 assert.ok(extra.some(o=>o.name==='heavy-2-chassis0'&&o.visible))
 assert.equal(scene.children.length,start+extra.length)
}
console.log('PASS P8 overlapping geometry preparation, transfer order and cancellation')
