// Display identities live on the render nodes, never on a simulation object.
// Children of an articulated assembly inherit the nearest tagged parent.
import {traveller,HOME} from './sim.mjs'
import {filmOffset} from './solar.mjs'
import {climberPoint,parkRack} from './park-pose.mjs'
import {ground} from './terrain.mjs'

export function tag(node,kind,id=kind){
 const old=node.userData.selection
 if(!old||old.id!==id||old.kind!==kind)node.userData.selection={kind,id}
 return node
}

export function tagBase(base){
 for(const mesh of base.meshes){
  if(mesh.name.startsWith('hatch-'))tag(mesh,'equipment','radiator')
  else tag(mesh,'base')
 }
 for(const [k,id] of Object.entries({hopper:'sieve',furnace:'furnace',bed:'furnace',
  bridge:'rails',guides:'rails',traverser:'rails'}))tag(base.parts[k],'equipment',id)
 return base
}

function target(o){
 for(let node=o;node;node=node.parent)if(node.userData.selection)return node.userData.selection
}

export function inspect(ray,scene,limit=Infinity){
 const visible=[]
 // Three's raycaster itself ignores both ancestor and material visibility.
 scene.traverseVisible(o=>{
  if(o.isMesh&&o.material.visible&&o.geometry.attributes.position?.count&&target(o))visible.push(o)
 })
 const hit=ray.intersectObjects(visible,false).find(({object,point})=>
  !object.material.clippingPlanes?.some(plane=>plane.distanceToPoint(point)<0))
 if(hit&&hit.distance<=limit){
  const {x,y}=hit.point
  const obj=target(hit.object)
  if((obj.kind==='park'||obj.kind==='mapping')&&hit.object.userData.instances)
   return {...obj,id:hit.object.userData.instances[hit.instanceId],x,y}
  if(obj.id==='sieve'){
   // The open grate shares its mesh with the separator below it.
   const p=hit.object.worldToLocal(hit.point.clone())
   if(p.z>=1.20)return {...obj,id:'hopper',x,y}
  }
  return {...obj,x,y}
 }
 return null
}

export const sockets={rack:-3.87,extractor:-4.66,tank:-5.45,methane:-6.19,parcel:-6.66}
// Centre and width of the slide-out process bays above the gas rack.
export const metalSockets={mre:[-3.94,.94],extruder:[-4.80,.72],ebm:[-5.635,.89],lathe:[-6.414,.63],
 glassworks:[-7.215,.90],coater:[-8.115,.84]}

// Plan symbols for the existing rail carriages, using reported work only.
import {builderHome} from './builder-berths.mjs'
export function builderPoint(w,i){
 const crew=w.lineWork
 if((crew?.park||crew?.plan?.kind==='heavy')&&crew.who===i){
  const t=crew.park&&w.park?.units.find(t=>t.id===crew.id)
  const p=t&&crew.phase==='assemble'&&climberPoint(t,w.sun.az)
  if(p)return p
  const truck=w.rovers.find(r=>r.lineBuilder===i)
  if(truck){
   const x=truck.x-.22*Math.cos(truck.a),y=truck.y-.22*Math.sin(truck.a)
   return {x,y,z:(w.terrain.estimated?0:ground(x,y,w))+.82+parkRack(truck,crew)}
  }
 }
 const job=w.jobs[0]
 return job?.who===i&&job.p>=1?traveller(w,job):
  builderHome(w,i)
}

// View shortcuts on the telemetry chart use the received positions only.
export function chartFocus(w,u){
 if(u.heavyCab)return w.heavy?.find(t=>t.id===u.heavyCab.id)
 if(u.inspectFocus)return u.inspectFocus
 if(u.follow&&w.rovers?.[u.rover])return w.rovers[u.rover]
 if(u.outpost||u.impact)return u.outpost||u.impact
 if(u.rack)return {x:sockets.rack,y:-1.43,z:1.295}
 if(u.port)return (w.port.receiver==='own'&&w.port.own)||w.port
 if(u.supply!=null)return w.landers[u.supply]||w.order
 if(w.rovers[u.truck])return w.rovers[u.truck]
 const service=u.service&&w.maintenance?.active
 if(service){
  if(service.actor.startsWith('rover'))return w.rovers[Number(service.actor.slice(5))]
  return service.point||builderPoint(w,Number(service.actor.slice(7)))
 }
}

// Construction envelopes in deck coordinates. The detailed renderer also
// applies the current mirror orientation and overlays the actual member.
export function envelope(d){
 const {x,y,z,h,k}=d
 if(k==='film')return {x,y:y+filmOffset(d)+1.5,z:z+.2,width:.86,depth:3.08,h:.07}
 if(k==='block')return {x,y,z:z+.15,width:.74,depth:.92,h:.3}
 if(k==='mirror'||k==='reflector'||k==='pv')return {x,y,z:z+1.94,width:k==='pv'?3.05:2.05,depth:2.05,h:.05}
 if(k==='insulation')return {x,y,z:z+.15,width:.96,depth:.96,h:.3}
 return {x,y,z:z+(k?.389:-h/2),width:.976,depth:.976,h:k?.75:h}
}
