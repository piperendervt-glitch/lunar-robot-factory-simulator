import {parkContact,parkHandle} from './park-space.mjs'
// Jobs are explicit orders, never generated from a wear threshold. One shared
// tool set. The parts store is at the intake, not at the vehicle in the field.
import {clamp,cruise,E_SINTER,MOON,wheel} from './physics.mjs'
import {dock,docked,armTime,driveRates,railRates} from './realism.mjs'
import {capacity,vehicle,vehicleMass,PACK_WH_KG,PACK_LIMIT} from './rover.mjs'
import {MANIFEST,PLANT} from './power.mjs'
import {builderHome} from './builder-berths.mjs'
import {ground,tread} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {landerWall} from './traverse.mjs'
import {railObstacles} from './line-physics.mjs'
import {mixOre} from './geology.mjs'
import {footprint} from './supply.mjs'
import {landedGuest} from './services.mjs'
import {estimatePath} from './rover-field.mjs'
import {pose,plan,sendService,traveller,chassis} from './sim.mjs'
import {available,efficiency,cleanDust,repairPart,replacePart,serviceTravel} from './reliability.mjs'
import {metalMass} from './metallurgy.mjs'
import {lockedOpen} from './switchboard.mjs'
import {takeCores,returnCores,fitCores} from './steel.mjs'
import {takeElement,returnElement,replaceElement} from './elements.mjs'
import {exchangeCount,sensorRepair,exchangePart,exchange,componentMass,calibrate,canCalibrate} from './machines.mjs'
import {vitaminMass} from './vitamins.mjs'
import {machineSpeed} from './machine-duty.mjs'
import {record} from './incidents.mjs'
import {townCargo} from './town-cargo.mjs'
import {podBlocked} from './town-space.mjs'
import {takeChip,useChip} from './chip-store.mjs'
import {consumeChip,installCard} from './offload.mjs'

// Numbers of standard 2.4 m strokes at the selected handling speed.
export const actions={inspect:1,clean:2,repair:6,replace:4,cartridge:5,decision:5,forge:4,local:4,calibrate:3,jump:2,tow:2,refit:4,salvage:6,shield:3,mend:6}
export const cartridgeFor=part=>part==='board'?'processor':['drive','grip','tracker','joints'].includes(part)?'precision':null
const mass={wheels:8,bearings:2,drive:6,joints:4,blade:2,seals:1,rail:6,grip:3,
 mesh:4,lining:8,tracker:3,board:2,surface:4}
export {access as maintenanceAccess,mass as exchangeKg}
const RECOVERY=20,SOIL_BAG=50
const rover=(w,id)=>id.startsWith('rover')?w.rovers[Number(id.slice(5))]:null
const builder=id=>Number(id.slice(7))
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
const hand=w=>PLANT.grip*armTime(w)
const massOf=j=>j.spares+j.cores*MANIFEST.core+j.feed+j.soil+(j.localKg||0)+(j.cartridge?townCargo[j.cartridge][0]:0)
// Replacement sets retain the machine's bearings, motors, electronics and seals.
const wearPart={wheel:'wheels',link:'joints',tool:'grip',blade:'blade',rail:'rail'}
function installed(w,id){
 return rover(w,id)?.machine||(id.startsWith('builder')?w.metal.builders[builder(id)]:
  id.startsWith('cell')?w.cells.find(c=>c.id===Number(id.slice(4)))?.machine:null)
}
const bin=(w,part)=>part==='chip'?w.equipment:w.metal.stock
export function localTargets(w,part){
 const all=actors(w)
 if(part==='chip'||Object.hasOwn(componentMass,part))return all.concat(w.cells.filter(c=>c.machine).map(c=>'cell'+c.id)).filter(id=>exchangePart(installed(w,id))===part)
 const ids=all.filter(id=>!installed(w,id))
 if(part==='radiator')return w.metal.installed.radiator?[]:['radiator']
 if(part==='shell')return w.equipment.tank&&!w.metal.installed.shell?['tank']:[]
 if(['wheel','link','gear','frame','bolt','wedge'].includes(part))return ids
 if(part==='blade')return ids.filter(k=>k.startsWith('rover'))
 if(part==='rail'||part==='tool')return ids.filter(k=>k.startsWith('builder'))
 return []
}
function localParts(w,target){
 return rover(w,target)?.metal||w.metal.builderParts[target]||{}
}
const log=(w,j,type,detail,value)=>Object.assign(record(w,type,j.target,detail,value),
 {actor:j.actor,part:j.part,action:j.action})
export function actors(w){
 const list=w.rovers.map((r,i)=>'rover'+i)
 for(let i=0;i<w.equipment.builder;i++)if(!w.lost.includes(i))list.push('builder'+i)
 return list
}

// Builder shoulders in their parking cradles or at the actual failure point.
function shoulder(w,id,shift=w.maintenance?.parks?.[id]||0){
 const i=builder(id),j=w.jobs[0]
 const p=j?.who===i&&j.p>=1?traveller(w,j):builderHome(w,i,shift)
 return pose(w).point(p.x,p.y,p.z+.37)
}

// Locations of the detachable service cartridges. The hull fittings use
// the same guided racks as installation. The deployed cells have no rack.
function access(w,id,from){
 const body=pose(w)
 if(id.startsWith('builder'))return shoulder(w,id)
 const r=rover(w,id)
 if(r){
  const d=near(r,from)||1
  return {x:r.x+.51*(from.x-r.x)/d,y:r.y+.51*(from.y-r.y)/d,z:ground(r.x,r.y,w)+.66}
 }
 if(id.startsWith('towerp')){
  const t=w.park?.units.find(t=>t.ready&&'tower'+t.id===id)
  if(!t)return null
  // Service drawer on the outward face of the NE ballast bin.
  const foot=t.feet?.[3],x=t.x+4,y=t.y+4
  return {x,y:y+parkHandle.y,z:(foot?.z??ground(x,y,w))+parkHandle.z}
 }
 if(id.startsWith('cell')){
  const c=w.cells.find(c=>c.id===Number(id.slice(4)))
  if(c?.k)return body.point(c.x+(c.slide?.x||0),c.y+(c.slide?.y||0),c.z+.22)
  return null
 }
 const port={
  // The long arm works on the exposed bars. The shorter vehicle arm
  // uses the removable cartridge at the front of the hopper.
  tank:[-3.24,-1.5,1.15],sieve:from.z>1.35?[-2.7,-1.63,1.256]:[-2.7,-1.8,1.05],furnace:[-2.32,-.94,1.58],rack:[-3.44,-1.56,1.12],
  core:[-3.29,-1.5,1.08],radiator:[-3.48,-1.5,1.16],
  solar0:[-1.93,.86,1.13],solar1:[-4.43,-1.5,1.08],solar2:[-7.55,-1.5,1.08]
 }[id]
 return port?body.point(...port):null
}

// The closed garage roof lies between the south builder and the launch lane.
function reachable(w,a,b){
 if(!b||distance(a,b)>2.4)return false
 const local=pose(w).local,p=local(a.x,a.y,a.z),q=local(b.x,b.y,b.z)
 if(q.y>=-1.35)return true
 for(const y of [-1.35,Math.max(-2.95,q.y)]){
  const x=p.x+(q.x-p.x)*(y-p.y)/(q.y-p.y)
  if(Math.abs(x+1)<.67)return false
 }
 return true
}

// The two cradles sit on rails spanning -2.15 to -.498 m. At the
// outboard service stop the rear axle is at -1.23-.60-.22 = -2.05 m.
function workStop(w,j){
 const parked=w.maintenance?.parks?.[j.actor]||0
 for(const shift of w.equipment.rails?[parked,0,.6]:[parked]){
  const p=shoulder(w,j.actor,shift)
  if(reachable(w,p,access(w,j.target,p)))return shift
 }
 return null
}

function check(w,j){
 const {target,actor,action,part}=j,h=w.health?.[target]
 if(w.tip)return 'down'
 if(w.crew?.eva?.task?.target===target)return 'busy'
 if(action==='decision'){
  if(target!=='core'||!['field','cache'].includes(part))return 'invalid'
  if(!w.chipStore.dock.some(p=>p.key==='processor'))return 'spares'
 }else if(action==='calibrate'){
  if(typeof target!=='string'||!canCalibrate(installed(w,target)))return 'invalid'
 }else if(action==='local'){
  if(!localTargets(w,part).includes(target))return 'invalid'
  if(w.metal.job?.motorId===part)return 'busy'
  if(!(bin(w,part)[part]>=j.count))return part==='chip'?'spares':'metal'
  if(localParts(w,target)[part]&&!wearPart[part])return 'busy'
 }else if(action==='refit'){
  const b=typeof target==='string'&&rover(w,target)
  if(!b?.coldPack&&!b?.coldBoard)return 'invalid'
  if(b.v||b.w||b.hold||b.ramp)return 'busy'
 }else if(action==='mend'){
  if(typeof target!=='string'||!(rover(w,target)?.damage>0))return 'invalid'
 }else if(action==='jump'||action==='tow'){
  if(typeof target!=='string'||!rover(w,target))return 'invalid'
 }else if(!w.health)return 'off'
 else if(!Object.hasOwn(actions,action)||!Object.hasOwn(w.health,target)||!h)return 'invalid'
 if(actor===target||!actors(w).includes(actor))return 'invalid'
 if(w.lineWork&&[actor,target].includes('builder'+w.lineWork.who))return 'busy'
 if(w.driver?.shot?.who!=null&&[actor,target].includes('builder'+w.driver.shot.who))return 'busy'
 if(h?.stripped||!available(w,actor))return 'unavailable'
 const a=rover(w,actor),b=rover(w,target)
 // A bent chassis stops the drive just like a seized motor.
 const stopped=installed(w,target)?.wear>=1||lockedOpen(installed(w,target))||b?.coldBoard||b?.damage>=1||action==='tow'&&b.kwh===0
 if(a?.damage>=1)return 'unavailable'
 if(a&&(!vehicle(a).arm||massOf(j)>vehicle(a).cap))return 'missing'
 if(action==='jump'&&(!a||!a.kwh||b.kwh>.2*capacity(b)||b.hold||b.ramp||b.v||b.w))return 'busy'
 if(a?.remote||b?.remote||w.pilot?.kind==='builder'&&[actor,target].includes('builder'+w.pilot.who))return 'busy'
 if(action==='tow'&&!a||['tow','salvage'].includes(action)&&(!b||!h?.failed&&!stopped))return 'failed'
 // Its job and the builder on its deck would be lost with the parts.
 if(action==='salvage'&&(b.service||b.lineBuilder!=null))return 'busy'
 if(action==='tow'&&(b.service||b.loading||b.installing||b.unloading||b.waitDock))return 'busy'
 if(action==='shield'){
  if(!w.realism.radiation||!['core','rack'].includes(target)||(h.shield||0)>=4*SOIL_BAG)return 'invalid'
  if(w.tailings<j.soil)return 'feed'
 }
 if(['repair','replace','forge'].includes(action)&&(!Object.hasOwn(mass,part)||!h.parts[part]))return 'invalid'
 if(action==='repair'&&part==='board')return 'board'
 if(action==='cartridge'){
  if(!j.cartridge||!h.parts[part])return 'invalid'
  if(!w.chipStore.dock.some(p=>p.key===j.cartridge))return 'spares'
 }
 if(action==='forge'){
  if(!['blade','lining'].includes(part))return 'invalid'
  if(!w.equipment.furnace||!available(w,'furnace'))return 'furnace'
  if(w.jobs.length||w.lineWork?.phase==='print'||w.port?.work?.phase==='print')return 'busy'
  if(w.feed<j.feed)return 'feed'
 }
 if(w.spares<j.spares)return 'spares'
 if(w.cores<j.cores)return 'core'
 if(a){
  if(!b){
   const port=access(w,target,a)
   if(!port||!target.startsWith('towerp')&&port.y> -1||port.z-ground(port.x,port.y,w)>1.32)return 'range'
  }
  // An explicit service order can wake a parked helper. Do not lose a
  // suspended digging pass, haul, or demonstration to a rescue order.
  if(a.retreat&&(a.retreat!=='wait'||a.pausedTrip?.goal||a.pausedTrip?.dig||a.pausedTrip?.waitDock||
     a.pausedTrip?.lowered||a.quarry||a.haul||w.teaching?.run?.i===w.rovers.indexOf(a)))return 'busy'
  if(a.hold||a.ramp||a.service||a.grade||a.dig||a.installing||a.unloading||a.loading||a.load||
     a.waitDock||a.goal||a.recharging||Math.abs(a.v)>.04)return 'busy'
 }else{
  if(w.jobs.some(k=>k.who===builder(actor)))return 'busy'
  if(workStop(w,j)==null)return 'range'
 }
 if(b&&action!=='jump'&&!stopped&&(b.ramp||b.hold||!h?.failed&&(b.service||b.goal||b.dig||b.grade||b.loading||b.installing||b.unloading||b.waitDock||Math.abs(b.v)>.04)))return 'busy'
 if(target.startsWith('builder')&&(w.lost.includes(builder(target))||
  !h?.failed&&!stopped&&w.jobs.some(k=>k.who===builder(target))))return 'busy'
 return ''
}
export function maintenanceQuote(w,job){
 const {action,part,target}=job
 const cores=Number(action==='replace'&&part==='board'&&(target==='rack'||target==='core'))
 const cartridge=action==='decision'?'processor':action==='cartridge'&&cartridgeFor(part)
 const cold=action==='refit'&&typeof target==='string'&&rover(w,target)
 // Only the isolated half of the pack is replaced. The incoming cells
 // carry no available charge. A failed controller needs a board as well.
 const bent=action==='mend'&&typeof target==='string'&&rover(w,target)?.damage||0
 const spares=bent?Math.max(1,Math.ceil(10*RECOVERY*bent)/10):cold?(vehicle(cold).pack-capacity(cold))*1000/PACK_WH_KG+(cold.coldBoard?mass.board:0):
  action==='decision'?0:cartridge?mass[part]-townCargo[cartridge][0]:action==='repair'?1:action==='replace'&&!cores?mass[part]||0:0
 const feed=action==='forge'?mass[part]||0:0
 const soil=action==='shield'?SOIL_BAG:0
 const machine=action==='local'&&typeof target==='string'&&installed(w,target)
 const count=machine?exchangeCount(machine,part):1
 const localKg=action==='local'?(metalMass[part]||vitaminMass[part]||0)*count:0
 const strokes=(actions[action]||0)+Number(!!(spares||cores||feed||soil||localKg||cartridge)||action==='salvage')
 const seconds=hand(w)*strokes+feed*E_SINTER/(1000*PLANT.print)
 const quote={spares,cores,feed,soil,seconds,...(machine&&sensorRepair(machine,part)?{sensorRepair:true}:{}),...(localKg?{localKg,count}:{})}
 if(cold)quote.board=!!cold.coldBoard
 if(cartridge)quote.cartridge=cartridge
 return {...quote,err:check(w,{...job,...quote})}
}
export function maintenanceState(w){
 return w.maintenance??={active:null,queue:[],parks:{},scrap:[],count:0,seconds:0,spares:0,cores:0,feed:0,recovered:0}
}
export function scheduleMaintenance(w,{target,actor,action,part='',at=w.t}){
 if(!Number.isFinite(at)||at<0)return 'invalid'
 const job={target,actor,action,part,at:Math.max(w.t,at)}
 const {err}=maintenanceQuote(w,job)
 if(err&&(!w.maintenance?.active&&at<=w.t||['off','down','invalid','board'].includes(err)))return err
 const m=maintenanceState(w)
 job.number=m.sequence=(m.sequence||0)+1
 m.queue.push(job);m.queue.sort((a,b)=>a.at-b.at)
 w.span=null
 return ''
}

// A cancelled field job leaves its unused crate in the bin. The ordinary
// return-to-intake order can recover it without a second Earth import.
function returnStock(w,q){
 if(q.tin){w.chipStore.dock.push(q.tin);w.equipment[q.tin.key]++}
 w.spares+=q.spares;w.feed+=q.feed;w.packedFeed+=q.packed;w.cores+=q.cores
 if(q.localKg)bin(w,q.part)[q.part]+=q.count||1
 if(q.motorCores)returnCores(w.metal,q.part,q.motorCores)
 if(q.element)returnElement(w.metal,q.part,q.element)
 if(q.soil){
  w.tailingsFe=mixOre(w.tailings,w.tailingsFe,q.soil,q.fe)
  w.tailingsOre=mixOre(w.tailings,w.tailingsOre,q.soil,q.ore)
  w.tailings+=q.soil
 }
}
export function unloadTools(w,r){
 const q=r.tools
 returnStock(w,q)
 if(q.recovered)w.maintenance.recovered+=q.spares
 delete r.tools
 r.load=0;w.fixedRev=-1
}
function release(w,j){
 const a=rover(w,j.actor),b=rover(w,j.target)
 if(a){
  delete a.service;delete a.stalled;delete a.towing;delete a.jumpOut
  a.goal=a.path=null;a.v=a.w=a.pull=0;a.watts=60
 }
 if(b){delete b.serviced;delete b.jumpIn}
 if(j.reserved)returnStock(w,j)
 w.maintenance.active=null;w.fixedRev=-1;w.span=null
}
export function cancelMaintenance(w,index=-1,number){
 const m=w.maintenance
 // A delayed cancellation must never cancel the next job in its place.
 if(number!=null&&m){
  if(m.active?.number===number)index=-1
  else{
   index=m.queue.findIndex(q=>q.number===number)
   if(index<0)return 'invalid'
  }
 }
 if(!m||!Number.isInteger(index)||index< -1)return 'invalid'
 const j=index===-1?m.active:m.queue[index]
 if(!j)return 'invalid'
 if(index===-1)release(w,j)
 else m.queue.splice(index,1)
 log(w,j,'maintenanceCancelled',j.action,0)
 w.span=null
 return ''
}
function abort(w,j,reason){
 log(w,j,'maintenanceBlocked',reason,0)
 release(w,j)
}

// Approach from the homeward side for a tow. The route planner retains
// the disabled vehicle as a solid obstacle. Tool reach is checked again
// from the actual stopping position, including the grade.
function approach(w,j,a){
 const b=rover(w,j.target)
 if(!b){
  const p=access(w,j.target,a)
  // The chassis stops north of the bin. From 0.91 m the arm pivot is
  // 0.62 m away horizontally, before steering error and cross-slope.
  if(p&&j.target.startsWith('towerp'))return sendService(w,a,{x:p.x,y:p.y+.91,tight:true})
  if(!p||p.y> -1||p.z-ground(p.x,p.y,w)>1.32)return false
  return sendService(w,a,{x:p.x,y:Math.min(-2.1,p.y-.65)})
 }
 const angle=Math.atan2(dock.y-b.y,dock.x-b.x),carts=railObstacles(w,[])
 for(const i of [0,1,-1,2,-2,3,-3,4]){
  const t=angle+i*Math.PI/4
  const p={x:b.x+1.46*Math.cos(t),y:b.y+1.46*Math.sin(t)}
  // Keep the planner's own margin to a cart, or the last turn is too tight.
  if(!surveyed(p.x,p.y)||landerWall(p.x,p.y)||carts.some(([q,radius])=>near(p,q)<radius))continue
  if(sendService(w,a,p))return true
 }
 return false
}
function phase(j,name,seconds=0){
 j.phase=name;j.duration=seconds;j.elapsed=j.progress=j.turn=0
}
function faceTool(w,j,a){
 const p=j.point,angle=Math.atan2(p.y-a.y,p.x-a.x)
 const pivot={x:a.x+.29*Math.cos(angle)+.13*Math.sin(angle),
  y:a.y+.29*Math.sin(angle)-.13*Math.cos(angle),z:ground(a.x,a.y,w)+.635}
 if(distance(p,pivot)>.8)return abort(w,j,'range')
 j.angle=Math.atan2(Math.sin(angle-a.a),Math.cos(angle-a.a))
 j.heading=a.a
 j.turn=Math.abs(j.angle)/driveRates(w,vehicle(a)).yaw
 j.duration+=j.turn
 a.watts=60+vehicle(a).pmax
}
function beginWork(w,j,a){
 const from=a||shoulder(w,j.actor)
 j.point=access(w,j.target,from)
 if(!j.point||!a&&!reachable(w,from,j.point))return abort(w,j,'range')
 const strokes=actions[j.action]+Number(!a&&j.action==='salvage')
 phase(j,'work',strokes*hand(w))
 if(a)faceTool(w,j,a)
}
function travel(w,j){
 const a=rover(w,j.actor)
 phase(j,'travel')
 if(!a){
  const goal=workStop(w,j)
  if(goal==null)return abort(w,j,'range')
  const start=w.maintenance.parks[j.actor]||0
  if(start===goal)return beginWork(w,j)
  j.rail={start,goal,v:0}
  return
 }
 a.watts=60
 if(!approach(w,j,a))abort(w,j,'route')
}
function pickup(w,j){
 const a=rover(w,j.actor)
 if(!massOf(j))return travel(w,j)
 if(a&&near(a,dock)>.12){
  phase(j,'travel');j.toStore=true
  if(!sendService(w,a,dock))abort(w,j,'route')
  return
 }
 j.point=a?access(w,'sieve',a):pose(w).point(-1.98,0,1.4)
 phase(j,'pickup',hand(w))
 if(a)faceTool(w,j,a)
}
export function dispatchMaintenance(w){
 const m=w.maintenance
 if(!m||m.active||!m.queue.length||m.queue[0].at>w.t+1e-9)return
 const j=m.queue.shift()
 const q=maintenanceQuote(w,j)
 if(q.err){log(w,j,'maintenanceBlocked',q.err,0);return}
 const a=rover(w,j.actor),b=rover(w,j.target)
 if(a){
  delete a.retreat;delete a.pausedTrip
  a.service='maintenance';delete a.stalled
 }
 if(b)b.serviced=true
 m.active=Object.assign(j,q,{start:w.t,packed:Math.min(w.packedFeed,q.feed),ore:w.tailingsOre,fe:w.tailingsFe,reserved:true})
 if(j.cartridge){j.tin=takeChip(w,j.cartridge);w.equipment[j.cartridge]--}
 w.spares-=j.spares;w.cores-=j.cores;w.feed-=j.feed;w.packedFeed-=j.packed
 if(j.localKg)bin(w,j.part)[j.part]-=j.count
 if(j.localKg&&(j.part==='motor'||j.part==='motorSlide'))j.motorCores=takeCores(w.metal,j.part,j.count)
 if(j.localKg)j.element=takeElement(w.metal,j.part,j.count)
 w.tailings-=j.soil
 w.span=null
 if(j.feed)phase(j,'print',j.feed*E_SINTER/(1000*PLANT.print))
 else pickup(w,j)
}

function finish(w,j){
 const m=w.maintenance
 const duration=w.t-j.start
 m.count++;m.seconds+=duration;m.spares+=j.spares;m.cores+=j.cores;m.feed+=j.feed
 const entry=log(w,j,'maintained',j.action,duration)
 Object.assign(entry,{spares:j.spares,cores:j.cores,feed:j.feed,soil:j.soil})
 j.reserved=false
 release(w,j)
}
// Heating a frozen chassis from the field can take several packs. Keep the
// energy for the way home, and never less than the automatic recharge does.
function tripReserve(w,a){
 const path=plan(w,a,dock),out=path?estimatePath(w,a,[a,...path,dock]).out/1000:0
 return Math.max(.2*capacity(a),Number.isFinite(out)?1.25*out:0)
}
function warmUp(w,j,a,b){
 // Every visit after the first starts on a full pack. A chassis that lost
 // as much in between as the visit gave will never get there. Allow for one
 // long wait at a dock without power before giving up.
 if(j.visits){
  if(b.inside>=(j.reached||0)+1)delete j.missed
  else if(j.missed)return abort(w,j,'warmth')
  else j.missed=true
  j.reached=b.inside
 }
 phase(j,'warm')
 delete j.waiting
 if(!a)return
 a.watts=60+vehicle(a).pmax
 j.reserve=tripReserve(w,a)
}
// Same dock stop as the route crew. Work goes on where it was left. While
// another vehicle holds the dock the heating rests, down to half the reserve.
function recharge(w,j,a){
 if(!a.kwh)return abort(w,j,'power')
 if(sendService(w,a,dock)){
  j.visits=(j.visits||0)+1
  a.watts=60
  return phase(j,'topup')
 }
 delete a.stalled
 if(a.kwh<=.5*j.reserve)return abort(w,j,'route')
 j.waiting=true;a.watts=60
}
function perform(w,j,a){
 const {action,target,part}=j,h=w.health?.[target],b=rover(w,target)
 if((!h&&!['local','calibrate','decision','tow','jump','refit','mend'].includes(action))||!access(w,target,a||shoulder(w,j.actor)))return abort(w,j,'unavailable')
 if(action==='refit'){
  // Leave the contact tool attached until the chassis is warm enough
  // to install cells. Account for supplied joules in the thermal step.
  if(b.inside<PACK_LIMIT+1)return warmUp(w,j,a,b)
  delete b.coldPack
  if(j.board)delete b.coldBoard
  const {x,y}=j.point
  w.maintenance.scrap.push({x,y,z:ground(x,y,w),kg:j.spares,target,part:'refit',t:w.t})
  if(a){a.load=0;delete a.tools}
  return finish(w,j)
 }
 if(action==='jump'){
  if(j.phase==='jump')return finish(w,j)
  // Local plugs are connected by the service arm. Limit charge to a
  // quarter of the receiver's pack, drawing at the dock converter rating.
  a.watts=60;a.jumpOut=true;b.jumpIn=w.rovers.indexOf(a)
  j.reserve=Math.min(tripReserve(w,a),.5*a.kwh)
  phase(j,'jump',Math.max(1/30,(.25*capacity(b)-b.kwh)*3600/.45))
  return
 }
 // A tow physically changes the site. A partly dug bucket cannot continue
 // at a different coordinate. Retain everything already in the bin.
 if(action==='tow'||action==='salvage'){
  b.goal=b.path=b.grade=null;b.dig=b.grip=0;b.watts=60
  delete b.stroke;delete b.stalled
 }
 if(action==='tow'){
  a.towing=w.rovers.indexOf(b);j.cable=near(a,b)
  a.watts=60;phase(j,'tow')
  if(!sendService(w,a,dock))abort(w,j,'route')
  return
 }
 if(action==='salvage'){
  h.stripped=true;b.strippedMass=RECOVERY
  if(a){
   a.load=RECOVERY;a.tools={spares:RECOVERY,cores:0,feed:0,packed:0,recovered:true}
   a.watts=60;phase(j,'return')
   if(!sendService(w,a,dock))abort(w,j,'route')
   return
  }
  w.spares+=RECOVERY;w.maintenance.recovered+=RECOVERY
 }else if(action==='decision'){
  const slot=part==='cache'?1:0
  if(w.offload?.cards?.[slot]){
   const {x,y}=j.point
   w.maintenance.scrap.push({x,y,z:ground(x,y,w),kg:massOf(j),target,part,t:w.t})
  }
  installCard(w,slot,j.tin)
  useChip(w,j.tin)
  if(a){a.load=0;delete a.tools}
 }else if(action==='calibrate'){
  const machine=installed(w,target)
  if(!canCalibrate(machine))return abort(w,j,'unavailable')
  calibrate(machine,w.temp,w.t)
 }else if(action==='inspect'){
  h.inspected=w.t
  h.inspection={dust:h.dust,wear:Object.fromEntries(Object.entries(h.parts).map(([k,v])=>[k,v.wear]))}
 }else if(action==='shield'){
  h.shield=(h.shield||0)+j.soil
  if(a){a.load=0;delete a.tools}
 }else if(action==='local'){
  const machine=installed(w,target)
  if(machine){
   if(part==='chip')consumeChip(w,part,j.count)
   exchange(machine,part,!!j.sensorRepair)
   if(j.motorCores)fitCores(machine,j.motorCores)
   if(j.element)replaceElement(machine,part,j.element)
   const {x,y}=j.point
   w.maintenance.scrap.push({x,y,z:ground(x,y,w),kg:j.localKg,target,part,t:w.t})
   if(a){a.load=0;delete a.tools}
   return finish(w,j)
  }
  const mounted=b?(b.metal??={}):target.startsWith('builder')?(w.metal.builderParts[target]??={}):w.metal.installed
  const key=wearPart[part]
  if(key&&h?.parts[key])replacePart(w,target,key)
  if(part==='blade'&&h)h.localPart=0
  mounted[part]=true
  if(part!=='shell'&&part!=='radiator'){
   const {x,y}=j.point
   w.maintenance.scrap.push({x,y,z:ground(x,y,w),kg:j.localKg,target,part,t:w.t})
  }
  if(a){a.load=0;delete a.tools}
 }else if(action==='clean')cleanDust(w,target)
 else{
  if(action==='mend')delete b.damage
  else if(action==='repair')repairPart(w,target,part)
  else{
   replacePart(w,target,part)
   if(j.tin){
    useChip(w,j.tin)
    const machine=installed(w,target)
    if(machine&&canCalibrate(machine))calibrate(machine,w.temp,w.t)
    if(part==='board')w[target+'Dose']=h.dose=h.lastDose=j.tin.dose
   }
   for(const [key,value] of Object.entries(wearPart))if(value===part)delete localParts(w,target)[key]
   if(part==='blade'||part==='lining')h.localPart=j.feed-j.packed
  }
  const {x,y}=j.point
  w.maintenance.scrap.push({x,y,z:ground(x,y,w),kg:massOf(j),target,part:part||action,t:w.t})
  if(a){a.load=0;delete a.tools}
 }
 finish(w,j)
}

// Use the interval origin like the sieve and furnace. Work stops when the
// assigned circuit is shed. Neither playback speed nor a save splits a job.
export function maintenanceInterval(w,s,until){
 const m=w.maintenance,j=m?.active
 if(!j){
  if(m?.queue.length)until(m.queue[0].at-w.t)
  return
 }
 if(!j.duration&&!j.rail&&j.phase!=='warm')return
 const a=rover(w,j.actor),r=s.rates
 const speed=j.phase==='jump'?r.lights.rovers[w.rovers.indexOf(a)].supply:j.phase==='print'?r.print/PLANT.print:
  a?r.rovers[w.rovers.indexOf(a)]*(1-(a.damage||0)):
   (r.loads.find(l=>l.id===j.actor)?.fraction||0)*efficiency(w,j.actor)*machineSpeed(w.metal?.builders?.[builder(j.actor)])
 if(j.rail){
  s.railSpeed=speed
  if(speed)until(1/30)
  return
 }
 if(j.phase==='warm'){
  const b=rover(w,j.target),heat=j.waiting?0:(a?vehicle(a).pmax:300)*Math.min(1,speed)
  r.lights.rovers[w.rovers.indexOf(b)].serviceHeat=heat
  return
 }
 s.maintenance={elapsed:j.elapsed,speed}
 if(speed>0)until((j.duration-j.elapsed)/speed)
}
export function maintenanceTick(w,s,dt,end){
 const j=w.maintenance?.active
 if(!j)return
 const a=rover(w,j.actor)
 if(j.phase==='warm'){
  if(!end)return
  if(rover(w,j.target).inside>=PACK_LIMIT+1)return perform(w,j,a)
  // At the dock the base supplies the heat. Older saves have no reserve.
  if(a&&w.realism.battery&&!docked(a)&&a.kwh<=(j.reserve??=tripReserve(w,a)))recharge(w,j,a)
  return
 }
 if(j.rail){
  if(!s.railSpeed||!end)return
  const {rail,actor}=j,parks=w.maintenance.parks
  const start=parks[actor]||0
  const mass=(installed(w,j.actor)?.mass||PLANT.carriage)+massOf(j)
  const accel=Math.min(PLANT.adhesion*MOON.g,PLANT.motor/mass)
  const [shift,v]=cruise(start,rail.v,rail.goal,railRates(w,PLANT).rail,accel,dt*s.railSpeed)
  rail.v=v;parks[actor]=shift;w.fixedRev=-1
  serviceTravel(w,actor,Math.abs(shift-start))
  j.progress=(shift-rail.start)/(rail.goal-rail.start)
  if(shift===rail.goal&&!v){delete j.rail;beginWork(w,j)}
  return
 }
 if(s.maintenance){
  j.elapsed=s.maintenance.elapsed+dt*s.maintenance.speed
  j.progress=clamp((j.elapsed-j.turn)/(j.duration-j.turn))
  if(a&&j.turn){
   const turn=driveRates(w,vehicle(a)).yaw*j.elapsed
   a.a=j.heading+clamp(j.angle,-turn,turn)
  }
  // A lead stops early rather than flatten the vehicle that brought it.
  if(end&&j.phase==='jump'&&w.realism.battery&&a.kwh<=(j.reserve??=Math.min(tripReserve(w,a),.5*a.kwh)))return finish(w,j)
  if(!end||j.elapsed<j.duration-1e-9)return
  if(j.phase==='print')return pickup(w,j)
  if(j.phase==='pickup'){
   if(a){
    a.tools={spares:j.spares,cores:j.cores,feed:j.feed,packed:j.packed,soil:j.soil,ore:j.ore,fe:j.fe,
     ...(j.tin?{tin:j.tin}:{}),
     ...(j.motorCores?{motorCores:j.motorCores}:{}),...(j.element?{element:j.element}:{}),
     ...(j.localKg?{part:j.part,localKg:j.localKg,count:j.count}:{})}
    a.load=massOf(j);j.reserved=false;w.fixedRev=-1
   }
   return travel(w,j)
  }
  if(j.phase==='return'){unloadTools(w,a);return finish(w,j)}
  return perform(w,j,a)
 }
 if(!end||!a)return
 if(a.stalled){
  if(!j.blocked)log(w,j,'maintenanceBlocked','route',0)
  j.blocked=true;return
 }
 if(a.goal){delete j.blocked;return}
 if(j.toStore){delete j.toStore;return pickup(w,j)}
 if(j.phase==='return'){
  j.point=access(w,'sieve',a)
  phase(j,'return',hand(w));faceTool(w,j,a);return
 }
 if(j.phase==='topup'){
  if(a.kwh<capacity(a)){a.recharging=true;return}
  delete a.recharging
  return travel(w,j)
 }
 if(j.phase==='tow')return finish(w,j)
 beginWork(w,j,a)
}

// A tow line can pull but cannot push. Advance the passive axle along the
// line by the excess length. Do not rotate or translate a slack trailer.
export function towStep(tug,trailer,cable){
 const d=near(tug,trailer)
 if(d<=cable)return null
 const f=(d-cable)/d
 return {x:trailer.x+f*(tug.x-trailer.x),y:trailer.y+f*(tug.y-trailer.y),travel:d-cable}
}
export function towResistance(w,r){
 const b=w.rovers[r.towing],spec=vehicle(b),d=near(r,b),m=vehicleMass(b)+b.load
 const hx=(r.x-b.x)/d,hy=(r.y-b.y)/d
 const slope=(ground(b.x+.3*hx,b.y+.3*hy,w)-ground(b.x-.3*hx,b.y-.3*hy,w))/.6
 const W=m*MOON.g/Math.hypot(1,slope)/spec.wheels
 const contact=wheel(W,0,spec.D,spec.b)
 return {m,force:Math.max(0,spec.wheels*(contact.Rc+W*slope)),W,contact}
}
export function pullTow(w,r,x,y,drag){
 const b=w.rovers[r.towing],spec=vehicle(b),p=towStep({x,y},b,w.maintenance.active.cable)
 if(!p)return true
 const obstacle=(o,d)=>o&&near(p,o)<d&&near(p,o)<near(b,o)
 if(p.y> -3.45&&Math.abs(p.x+1)<1.2&&Math.abs(p.x+1)>.12||
  w.rovers.some(o=>o!==r&&o!==b&&obstacle(o,chassis))||obstacle(w.fission,1.23)||
  parkContact(w,p.x,p.y,.55,b)||w.winter?.towers.some(t=>obstacle(t,1.3))||podBlocked(w,p.x,p.y,.53)||
  w.landers.some(l=>obstacle(l,footprint(l.tier)+.53))||obstacle(landedGuest(w),2.13)||
  Math.abs(ground(p.x,p.y,w)-ground(b.x,b.y,w))>p.travel*.2+1e-9)return false
 b.x=p.x;b.y=p.y;b.a=Math.atan2(y-p.y,x-p.x)
 b.wheel+=p.travel/(spec.D/2);b.sink=drag.contact.z
 tread(w,b,drag.W,drag.contact.L,spec.b)
 return true
}
