import assert from 'node:assert/strict'
import {Ray,Vector3,Scene,Mesh,InstancedMesh,Matrix4,BoxGeometry,CylinderGeometry,MeshBasicMaterial} from 'three'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {beginTrial} from '../src/winter-trial.mjs'
import {surveyCorner,surveyLimit} from '../src/lola.mjs'
import {ground} from '../src/terrain.mjs'
import {stepSite} from '../src/eva-walk.mjs'
import {drawMember} from '../src/town-hardware.mjs'
import {pack} from '../src/assemblies.mjs'
import {tag} from '../src/selection.mjs'
import {debugStarts,debugWorld} from '../src/debug-suit.mjs'
import {traceArc,traceScreen} from '../src/debug-arc.mjs'
import {warpSite} from '../src/debug-warp.mjs'
import {destinations,warpDestination} from '../src/debug-destinations.mjs'
import {targets} from '../src/debug-target.mjs'

// Independent flat-plane solutions from docs/debug66.md, including a 40 m throw.
for(const [origin,direction,expected] of [
 [[0,0,1.25],[0,1,0],[0,10,0]],
 [[2,-3,1.25],[.8,0,.6],[42,-3,0]],
 [[4,7,1.25],[0,-.8,-.6],[4,5.4,0]],
 [[-3,2,1.25],[-.6,.8,0],[-9,10,0]]
]){
 const ray=new Ray(new Vector3(...origin),new Vector3(...direction))
 const {point}=traceArc(ray,()=>0)
 assert.ok(point.distanceTo(new Vector3(...expected))<.005,point.toArray()+' vs '+expected)
}
// A wrist overlay must not mask a solid face, even when that face is part of
// a batched mesh and the ray would have reached open ground behind it.
{
 const scene=new Scene(),ray=new Ray(new Vector3(0,0,1.25),new Vector3(0,1,0))
 const wall=new Mesh(new BoxGeometry(2,.1,3).toNonIndexed(),new MeshBasicMaterial())
 const wrist=wall.clone()
 wall.position.set(0,5,1.5)
 wrist.position.set(0,.4,1.5)
 wrist.userData.debugArm=true
 scene.add(wrist,wall)
 scene.updateMatrixWorld()
 const hit=traceArc(ray,()=>0,scene)
 assert.equal(hit.object,wall)
 assert.ok(Math.abs(hit.point.y-4.95)<.001&&hit.normal.y<-.99)
 // Sweep the same preview through a new volume. The obstacle lies in
 // the second batch of instances, well away from the initial trajectory.
 const machines=tag(new InstancedMesh(wall.geometry,wall.material,33),'equipment','tank')
 for(let i=0;i<33;i++)machines.setMatrixAt(i,new Matrix4().makeTranslation(i===32?15:30,5,1.5))
 scene.add(machines)
 scene.updateMatrixWorld()
 const cache={}
 for(const x of [0,.1,10,15,14.5,0]){
  ray.origin.x=x
  const first=traceArc(ray,()=>0,scene,null,cache)
  const expected=x<1?wall:x===10?null:machines
  assert.equal(first.object,expected)
  if(expected===machines)assert.ok(first.miss)
 }
}

const soil=(w,x,y)=>({x,y,z:ground(x,y,w)})
const warp=(w,p)=>command(w,'eva',['warp',p])
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const outside=surveyCorner(surveyLimit+2,0)
function denied(w,p){
 const before=structuredClone(w.crew.eva)
 assert.notEqual(warp(w,p),'',JSON.stringify(p))
 assert.deepEqual(w.crew.eva,before)
}
function ordinary(w){
 const before=structuredClone(w)
 assert.notEqual(warp(w,soil(w,85,-60)),'')
 assert.deepEqual(w,before)
}
function land(w,site){
 const before=w.crew.eva.distance
 assert.equal(warp(w,site),'',JSON.stringify(site))
 const e=w.crew.eva,p=stepSite(w,e,e.x,e.y)
 assert.ok(p&&!p.machine&&p.z===e.z)
 assert.ok(distance(e,site)<.05)
 assert.equal(e.distance,before)
 assert.deepEqual(e.move,{x:0,y:0})
 assert.deepEqual(e.route,[])
}

// Without an EVA, even the radio queue and input journal must stay untouched.
const remote=init({tier:'heavy',items:{},realism:{radio:true}})
assert.equal(beginTrial(remote),'')
ordinary(remote)
let rows=0,arrivals=0
const starts=debugStarts(en=>en)
for(const {id} of starts){
 const original=await startWorld(id)
 ordinary(original)
 const w=await debugWorld(original)
 const site=soil(w,85,-60)
 const floor=w.buildings.find(p=>p.kind==='floor')
 const wall=w.buildings.find(p=>p.kind==='wall'&&p.rot===0)
 const rover=w.rovers[0]
 assert.equal(command(w,'eva',['move',{x:0,y:-1}]),'')
 land(w,site)
 advanceTicks(w,2)
 assert.equal(distance(w.crew.eva,site),0)
 assert.equal(command(w,'eva',['move',{x:1,y:0}]),'')
 advanceTicks(w,10)
 assert.ok(w.crew.eva.x>site.x+.25&&w.crew.eva.distance>.25,id)
 // The survey starts on bare ground, before the first structures are built.
 if(id==='survey'){
  assert.equal(w.buildings.length,0)
  assert.equal(w.habitats.length,0)
 }else{
  land(w,floor)
  denied(w,{x:wall.x,y:wall.y-1,z:wall.z})
  denied(w,w.habitats[0])
 }
 denied(w,soil(w,rover.x,rover.y))
 denied(w,soil(w,outside.x,outside.y))
 denied(w,{...site,z:site.z+3})
 for(const key of ['x','y','z'])for(const value of [null,undefined,'0',NaN,Infinity,-Infinity,1e30])
  denied(w,{...site,[key]:value})
 denied(w,null)

 const places=destinations(w,true)
 for(const point of destinations(w,false))assert.ok(point.name.startsWith(targets[point.kind][1]))
 const count=kind=>places.filter(p=>p.kind===kind).length
 assert.equal(count('base'),1,id)
 for(const kind of ['port','driver'])assert.equal(count(kind),id==='survey'?0:1,id+' '+kind)
 if(w.fission||w.equipment.reactor&&!w.realism.remote)assert.ok(count('fission'))
 assert.equal(count('habitat'),w.habitats.length)
 assert.equal(count('rover'),w.rovers.length)
 assert.equal(count('builder'),w.equipment.builder-w.lost.length)
 assert.equal(count('site'),w.sites.length)
 for(const point of places){
  rows++
  assert.ok(point.name.startsWith(targets[point.kind][0])&&Number.isFinite(point.x)&&Number.isFinite(point.y))
  const {site,angle,error}=warpDestination(w,point,true)
  if(!site){
   assert.ok(error?.trim(),JSON.stringify(point))
   continue
  }
  land(w,site)
  const dx=point.x-site.x,dy=point.y-site.y
  assert.ok(Math.hypot(dx,dy)>0)
  assert.ok(Math.cos(Math.atan2(-dx,dy)-angle)>.99999)
  arrivals++
 }
 assert.ok(warpDestination(w,places.find(p=>p.kind==='base'),false).site)
}

// The same horizontal position supports a lower deck and a separate floor.
// A roof, a missing upper tile or a bogus height must never send us below.
{
 const w=await debugWorld(init({tier:'heavy',items:{rover:1}}))
 const x=17,y=-30,z=ground(x,y,w)+.4
 const deck={x,y,z,kind:'floor',level:0,rot:0}
 const upper={...deck,z:z+3,level:1}
 const stairs={...deck,x:x+2,kind:'stairs'}
 const roof={...deck,x:x+4,kind:'roof'}
 w.buildings.push(deck,upper,stairs,roof,{...upper,x:stairs.x,hole:true})
 land(w,deck)
 land(w,upper)
 advanceTicks(w,1)
 assert.equal(w.crew.eva.z,upper.z)
 land(w,{x:stairs.x-.4,y,z:z+1.5})
 assert.equal(w.crew.eva.ladder,true)
 for(const p of [soil(w,x,y),{x,y,z:z+1},{x:roof.x,y,z:z+3.06}]){
  denied(w,p)
  assert.equal(warpSite(w,p,true),null)
 }
 // Use the actual plate seams and the stair opening. Both pointers must hit
 // the eighth horizontal tread, not the missing tile or the soil below.
 const scene=new Scene(),material=new MeshBasicMaterial()
 const town=new Mesh(pack(()=>w.buildings.forEach(p=>drawMember(p,true))),material)
 const tank=tag(new Mesh(new CylinderGeometry(.8,.8,2).rotateX(Math.PI/2),material),'equipment','tank')
 tank.position.set(x+6,y,z+1)
 scene.add(town,tank)
 scene.updateMatrixWorld()
 for(const trace of [ray=>traceArc(ray,(x,y)=>ground(x,y,w),scene,w),ray=>traceScreen(ray,scene,w)]){
  const down=(u,v=y)=>trace(new Ray(new Vector3(u,v,z+5),new Vector3(0,0,-1)))
  const top=down(x),step=down(stairs.x-.4,y-.03875),lid=down(tank.position.x),cover=down(roof.x)
  assert.ok(!top.miss&&Math.abs(top.point.z-upper.z)<.005)
  land(w,warpSite(w,top.point,true))
  assert.ok(!step.miss&&Math.abs(step.point.z-z-1.5)<.005)
  const ring=warpSite(w,step.point,true)
  assert.ok(ring?.ladder&&distance(ring,step.point)<.05)
  land(w,ring)
  assert.ok(lid.object===tank&&lid.miss&&Math.abs(lid.point.z-z-2)<.005)
  assert.ok(cover.point.z>=z+3.05&&!warpSite(w,cover.point,true))
 }
 // A blocked point beside a parked rover can snap to clear soil. If the
 // rover moves into the preview before commit, the command must reject it.
 const r=w.rovers[0]
 Object.assign(r,{x:30,y,v:0,w:0})
 const edge=soil(w,r.x+.47,y)
 denied(w,edge)
 const ring=warpSite(w,edge,true)
 assert.ok(ring&&distance(edge,ring)<=.600001)
 land(w,ring)
 r.v=.1
 denied(w,ring)
 denied(w,soil(w,r.x+1.1,y))
 assert.equal(warpSite(w,soil(w,r.x,y),true),null)
 const car=soil(w,40,y)
 w.lines.push({kind:'rail',mode:'timed',ready:true,carts:[{s:0,phase:'run'}],
  points:[{...car,s:0},{...car,x:42,s:2}]})
 denied(w,car)
 denied(w,soil(w,car.x+.95,y))
 for(const ja of [true,false]){
  const result=warpDestination(w,{x:1e9,y},ja)
  assert.ok(!result.site&&result.error?.trim())
 }
 // A visible place can have no safe approach in a dense settlement.
 for(let x=36;x<=64;x+=2)for(let y=36;y<=64;y+=2)
  w.habitats.push({id:w.habitats.length+1,x,y,z:ground(x,y,w)})
 const centre=destinations(w,true).find(p=>p.kind==='habitat'&&p.x===50&&p.y===50)
 const result=warpDestination(w,centre,true)
 assert.ok(!result.site&&result.error?.trim())
}
console.log('PASS 67 · 4 arcs, '+starts.length+' bases, '+arrivals+'/'+rows+' place landings, decks, moving vehicles and ordinary worlds')
