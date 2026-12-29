import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {DirectionalLight,Mesh,MeshStandardMaterial,Object3D,Scene,PerspectiveCamera,ShaderLib,Vector3} from 'three'
import {arrivalGround,arrivalState,bridgeExits,settle} from '../src/trial-arrival.mjs'
import {trialState} from '../src/trial.mjs'
import {berth,heading} from '../src/arrival-path.mjs'
import {doors} from '../src/trial-doors.mjs'
import {readGround,trialGround} from '../src/trial-ground.mjs'
import {trialMovers} from '../src/trial-movers.mjs'
import {moonWalk} from '../src/trial-walk.mjs'
import {plan} from '../src/future-plan.mjs'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {airlock} from '../src/future-airlock.mjs'
import {lockLoads} from '../src/future-airlock-spec.mjs'
import {lockBoxEnds,lockBlockers} from '../src/future-lock-blockers.mjs'
import {bounceField} from '../src/future-bounce.mjs'
import {photoFlag} from '../src/photo-light.mjs'
import {solarShader} from '../src/shadows.mjs'
import {prepareRooms} from '../src/room-view.mjs'
import {prepareVisit} from '../src/visit-warm.mjs'

// Only the shuttle seat is unreachable from the lock. Descent runs
// east towards the pad, and landing never hands over to the tender.
{
 const end=plan.airlock.x-plan.airlock.length/2
 assert.ok(heading[0]>0&&berth.x+500<end)
 for(const resume of [false,true]){
  const t=arrivalState()
  t.open()
  if(resume)t.skip('flight')
  while(t.left>0){
   t.advance(Math.min(1,t.left))
   assert.ok(t.frame.arrival.chair)
   assert.ok(t.frame.rear[0]+500<end)
   assert.equal(t.board(),false)
  }
  t.advance(settle)
  // The same stand transition is used when returning to the cabin.
  for(const inside of ['bridge',null,'cabin']){
   t.stand()
   t.frame.arrival.inside=inside
   t.advance(1)
   assert.equal(t.frame.arrival.chair,null)
   assert.equal(t.frame.seated,false)
   assert.equal(t.frame.boarding,null)
   assert.equal(t.near(...t.frame.handles[0]),Infinity)
   assert.equal(t.board(),false)
  }
 }
 const guide=trialState()
 guide.skip('lock')
 assert.equal(guide.board(),true)
}

// Compose the fragment source on one reused material, with a return
// to the guide, an XR date refresh on foot and a flat-screen choice.
{
 const binary=s=>readFileSync(new URL('../src/tex/lock'+s+'.bin',import.meta.url),'base64')
 const env={__QA__:false,__LOCK_ESCAPE__:binary('-escape'),__LOCK_ATLAS__:binary(''),__LOCK_DIRECT__:binary('-direct')}
 const saved=Object.keys(env).filter(k=>Object.hasOwn(globalThis,k)).map(k=>[k,globalThis[k]])
 try{
  Object.assign(globalThis,env)
  const scene=new Scene(),sun=new DirectionalLight()
  scene.add(sun,new DirectionalLight(0xffffff,0))
  const field=bounceField({},scene,sun,()=>0,new Vector3(1,0,0),plan)
  const m=new MeshStandardMaterial()
  function shader(visit,frame){
   photoFlag(m,'TOUR_SOFT_SUN',visit)
   photoFlag(m,'TOUR_SHUTTLE_SEAT',!!(visit&&frame.arrival))
   const sh={...ShaderLib.standard,defines:m.defines,uniforms:{}}
   solarShader(sh,false)
   field.tune(sh,false,'rider')
   assert.equal(sh.uniforms.lockBoxEnds.value,lockBoxEnds)
   return sh.fragmentShader
  }
  const tour=trialState(),trip=arrivalState()
  const flat=shader(false,tour.frame),ride=shader(true,tour.frame)
  assert.match(ride,/bool inLock=lockPoint\.x>/)
  assert.match(ride,/vis=lockDisc\(local,/)
  const chair=shader(true,trip.frame)
  assert.match(chair,/bool inLock=false;/)
  assert.doesNotMatch(chair,/vis=lockDisc\(local,/)
  trip.stand()
  trip.frame.arrival.prepare=true
  assert.equal(shader(true,trip.frame),chair)
  assert.equal(shader(true,tour.frame),ride)
  assert.equal(shader(true,arrivalState().frame),chair)
  assert.equal(shader(false,trip.frame),flat)
 }finally{
  for(const k of Object.keys(env))delete globalThis[k]
  Object.assign(globalThis,Object.fromEntries(saved))
 }
}

// The shuttle passenger can enter the open cargo lock on foot. Walk
// from the real outlet of the tube using the same walls and vehicles.
{
 const t=arrivalState()
 t.open()
 t.advance(t.left+settle)
 t.stand()
 assert.equal(t.frame.door,1)
 const tiles=readGround(gunzipSync(readFileSync(new URL('../src/tex/trial-ground.bin',import.meta.url))))
 const walk=moonWalk({...arrivalGround(trialGround(tiles)),movers:trialMovers(()=>t.frame)})
 const u={helmet:{}},p=walk.e,a=plan.airlock
 walk.put(u,bridgeExits(doors).find(d=>d.from==='tube').to.out)
 for(const [x,y] of [[557,-1947],[829,-1947],[829,a.y+1.65],[a.x-5,a.y+1.65]]){
  let distance=Infinity
  while(Math.hypot(x-p.x,y-p.y)>.04){
   const d=Math.hypot(x-p.x,y-p.y)
   assert.ok(d<distance,'outside route blocked at '+p.x+', '+p.y)
   distance=d
   u.az=Math.atan2(y-p.y,x-p.x)-Math.PI/2
   t.advance(1/30)
   walk.play(u,1/30,{keys:{x:0,y:1},fast:true})
  }
 }
 assert.equal(t.frame.door,1)
 assert.equal(p.z,a.z)
}
// Each pair carries a centre and a half size. No shapes removed when
// changing D3D's unrolled silhouettes to indexed uniform-trip loops.
assert.deepEqual([...lockBoxEnds],[8,8+2*lockLoads.length])
assert.match(lockBlockers,/uniform ivec2 lockBoxEnds;/)
assert.ok(lockBlockers.includes('#if defined(TOUR_SOFT_SUN) && !defined(SURFACE_SCANS) && !defined(LOCK_TYRE)'))
assert.ok(lockBlockers.includes('const ivec2 lockBoxEnds=ivec2('+lockBoxEnds.join()+');'))
assert.ok(lockBlockers.includes('const vec3 boxes['+lockBoxEnds[1]+']'))
assert.match(lockBlockers,/i=0;i<lockBoxEnds.x;i\+=2/)
assert.match(lockBlockers,/i=lockBoxEnds.x;i<lockBoxEnds.y;i\+=2/)
// Only the tyre receiver omits the two upper service banks. Verify
// the height assumption on its real geometry including the bias.
{
 const room=airlock(plan.airlock,{mesh(fn,fine=true){
  return new Mesh(fine?withDetail(()=>pack(fn)):pack(fn),new MeshStandardMaterial())
 }})
 const deck=room.root.children.filter(m=>m.material?.defines?.LOCK_TYRE)
 assert.equal(deck.length,1)
 const g=deck[0].geometry
 g.computeBoundingBox()
 assert.equal(g.boundingBox.max.z,0)
 assert.ok(g.boundingBox.max.z+.006<2.1)
}

// Run the real room queue without a device. Even if a link has not yet
// completed, all surface work must run before the first blocking wait.
for(const arrival of [false,true]){
 const events=[],programs=[],props=new Map()
 const gl={fenceSync(){return {}},flush(){},clientWaitSync(){events.push('wait');return 1},deleteSync(){}}
 const eye=new PerspectiveCamera()
 const renderer={xr:{isPresenting:true,getSession(){},getCamera:()=>eye},info:{programs},getContext:()=>gl,
  extensions:{has:name=>arrival&&name==='KHR_parallel_shader_compile'},
  properties:{get:m=>props.get(m)},getRenderTarget(){},setRenderTarget(){},
  compile(batch){batch.traverse(o=>{
   const name=o.name
   events.push('submit '+name)
   const p={program:{},isReady:()=>true,getUniforms(){events.push('ready '+name)}}
   props.set(o.material,{currentProgram:p})
   programs.push(p)
  })}
 }
 const draw=name=>Object.assign(new Object3D(),{name,material:{}})
 const suit=draw('walking'),lap=draw('seated')
 for(const o of [suit,lap])o.material.defines={TOUR_SOFT_SUN:1}
 const view={scene:new Scene(),host:{renderer,detector:{
   *link(){yield;events.push('finish')},
   prime(scene,camera,objects){
    assert.equal(scene,view.scene)
    assert.equal(camera,eye)
    assert.equal(objects.length,1)
    assert.ok(objects[0]===suit||objects[0]===lap)
    events.push('prime '+objects[0].name)
   }
  }},
  *prepare(u,settings,entry,job){
   this.scene.add(draw('wearer').add(suit))
   yield
   this.scene.add(draw('visitor').add(lap))
   yield
   job.collect(new Scene(),new PerspectiveCamera(),null,[draw('outside')])
   job.upload=function*(){events.push('upload');yield}
  },
  *prepareLighting(){events.push('lighting');yield}
 }
 const u={walker:{},frame:{arrival},graphics:{tourVR:true}}
 const names=[...new Set(doors.map(d=>d.room))]
 if(arrival)names.push('cabin','bridge')
 const rooms=new Map(names.map(name=>[name,{model:{root:new Object3D().add(draw(name))},*prepare(){yield}}]))
 const queue=prepareRooms(rooms,()=>view,null,u)
 queue.next()
 for(const _ of prepareVisit(view,u,null,queue)){}
 assert.deepEqual(events,[...(arrival?['prime walking','prime seated']:[]),'submit outside',...names.map(n=>'submit '+n),'lighting','upload','wait',
  ...names.map(n=>'ready '+n),'wait','ready outside','finish'])
}
console.log('PASS P6b · airlock reachable from shuttle, silhouettes and visit queues')
