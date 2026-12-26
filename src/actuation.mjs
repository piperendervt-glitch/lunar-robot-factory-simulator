import {parkObstacles} from './park-space.mjs'
// Lunar side only. Reception changes set points. Actual work is performed by
// the 30 Hz plant with its existing wheel, electrical, rail and joint models.
import {clamp,MOON,cruise,blade,wheel} from './physics.mjs'
import {ground,iceGrade} from './terrain.mjs'
import {footprint} from './supply.mjs'
import {podRadius,podOnGround} from './town-space.mjs'
import {landedGuest} from './services.mjs'
import {vehicle} from './rover.mjs'
import {PLANT,ROVER,rates} from './power.mjs'
import {ARM_SPEED,TOOL_WATTS,armTime} from './realism.mjs'
import {JOINT} from './masonry.mjs'
import {available,serviceTravel} from './reliability.mjs'
import {maintenanceState} from './maintenance.mjs'
import {DT,HOME,traveller,pose,carrying,payload,diggingRate,chassis,dirs} from './sim.mjs'

const STOW=.025,TRAVEL=.6,ROTATE=ARM_SPEED/.3,VOLTS=48
const move=(position,target,delta)=>position+clamp(target-position,-delta,delta)
const axis=x=>clamp(x||0,-1,1)
import {builderHome} from './builder-berths.mjs'
const builderIndex=w=>w.pilot?.kind==='builder'?w.pilot.who:w.jobs[0]?.who??Array.from({length:w.equipment.builder},(_,i)=>i).find(i=>!w.lost.includes(i))??0
const mounted=(w,i)=>i>=0&&i<w.equipment.builder&&!w.lost.includes(i)
const toolOn=p=>p.grip||p.tool||p.armTarget!=null||p.wristTarget!=null
const controlWatts=p=>TOOL_WATTS*(Number(!!toolOn(p))+Math.abs(p.turn))
export const impactForce=(mass,speed)=>mass*Math.abs(speed)/DT
export const manualCut=(rate,seconds,depth)=>rate*seconds*clamp(depth/ROVER.scoop.d)

// The motor board can monitor current and the carrier without assistance.
// Attitude fusion also needs the local rack (rover) or wired core (rail).
export function capabilities(w,kind='rover'){
 const rail=kind==='builder'
 const ok=rail?mounted(w,builderIndex(w)):!!w.rovers[0]&&vehicle(w.rovers[0]).camera
 return {force:ok,loss:ok,tilt:ok&&(rail?available(w,'core'):!!w.equipment.rack&&available(w,'rack'))}
}

function release(w){
 const p=w.pilot
 if(p?.kind==='rover'){
  const r=w.rovers[0]
  delete r.remote
  r.watts=60
  w.camera=p.prevCamera
 }
 delete w.pilot
 w.span=null
}
export function actuate(w,c){
 if(c.exit){release(w);return ''}
 if(w.tip)return 'down'
 const {kind}=c
 if(!['rover','builder'].includes(kind))return 'invalid'
 const who=builderIndex(w),work=w.maintenance?.active,r=w.rovers[0]
 if(kind==='rover'){
  if(!r||!vehicle(r).camera)return 'missing'
  if(r.service||r.serviced||r.tools||r.hold||r.ramp||r.loading||r.installing||r.unloading||
     r.waitDock||r.freight||r.goal?.id===-4)return 'busy'
 }else{
  if(!mounted(w,who))return 'missing'
  if([work?.target,work?.actor].includes('builder'+who)||w.lineWork?.who===who||w.driver?.shot?.who===who)return 'busy'
 }
 if(w.pilot?.kind!==kind)release(w)
 const p=w.pilot??={kind,who,prevCamera:w.camera,force:0,contactTime:null,stopped:'',v:0,arm:0,wrist:0}
 const ref=c.reflex||{}
 p.reflex={force:Math.max(0,ref.force||0),tilt:clamp(ref.tilt||0,0,90),loss:!!ref.loss}
 p.waypoint=clamp(c.waypoint||0,0,4.5)
 p.drive=p.waypoint?1:axis(c.drive)
 p.turn=axis(c.turn)
 // R/F and E actuate the digging head on a rover. A cargo arm cannot
 // substitute for it. Keep steering available in the same packet.
 const tool=kind==='builder'||vehicle(r).width>0
 p.tool=tool?axis(c.tool):0
 p.grip=tool&&!!c.grip
 p.armTarget=!tool||c.armTarget==null?null:clamp(c.armTarget,0,TRAVEL)
 p.wristTarget=!tool||c.wristTarget==null?null:clamp(c.wristTarget,-Math.PI/2,Math.PI/2)
 if(c.resume)p.stopped=''
 if(kind==='rover'){
  w.aiAuto=false
  w.camera=0
  r.remote=true
  r.arm??=STOW
  r.wrist??=0
  r.goal=r.path=r.grade=null
  r.dig=r.grip=0
  delete r.stroke;delete r.stalled;delete r.recharging
  r.watts=60+(p.stopped?0:controlWatts(p)+Math.max(0,r.pull*r.w)/.8)
 }
 w.span=null
 return ''
}
export function advancePlan(p,metres){
 if(!p.waypoint)return
 p.waypoint=Math.max(0,p.waypoint-metres)
 if(!p.waypoint)p.drive=0
}
export function roverPose(w,r){
 const {x,y,a}=r,hx=Math.cos(a),hy=Math.sin(a)
 const slope=(u,v)=>Math.atan((ground(x+.3*u,y+.3*v,w)-ground(x-.3*u,y-.3*v,w))/.6)
 return {x,y,z:ground(x,y,w)-r.sink,a,pitch:slope(hx,hy),roll:slope(-hy,hx)}
}
export function roverWrist(arm){
 const z=.575-arm,extend=.67+.09*clamp((arm-STOW)/.15)
 // Two .40 m links from (.29,−.13,.635). At full depth the elbow
 // straightens and the wrist follows the arc, instead of stretching.
 const reach=.29+Math.sqrt(.8**2-.02**2-(.635-z)**2)
 return [Math.min(extend,reach),-.11,z]
}
export function cuttingEdge(body,arm,wrist){
 const [u,v,z]=roverWrist(arm),dx=u+.12*Math.cos(wrist),dy=v+.12*Math.sin(wrist)
 const hx=Math.cos(body.a),hy=Math.sin(body.a)
 return {x:body.x+dx*hx-dy*hy,y:body.y+dx*hy+dy*hx,
  z:body.z+z-.125+dx*Math.tan(body.pitch)+dy*Math.tan(body.roll)}
}
export const inclination=({pitch,roll})=>Math.acos(clamp(Math.cos(pitch)*Math.cos(roll),-1,1))*180/Math.PI
function halt(w,reason){
 const p=w.pilot
 p.stopped=reason
 if(p.kind==='rover'){
  const r=w.rovers[0]
  r.w=r.v=r.pull=0;r.watts=60
 }else{
  p.v=0
  if(w.jobs[0]?.who===p.who)w.jobs[0].v=0
 }
}
function reflex(w,bus,body){
 const p=w.pilot,ref=p.reflex
 if(p.stopped)return true
 const lost=bus.loads.find(l=>l.id==='base').fraction<1||w.radio&&(!bus.channel||p.kind==='rover'&&!w.radio.local[0])
 if(ref.loss&&lost)halt(w,'loss')
 else if(ref.tilt&&(p.kind==='builder'||bus.ai)&&capabilities(w,p.kind).tilt&&inclination(body)>=ref.tilt)halt(w,'tilt')
 return !!p.stopped
}
export function pilotContact(w,force){
 const p=w.pilot
 if(force>0){
  const tick=Math.round(w.t*30)
  if(p.lastHit==null||tick>p.lastHit+1)p.contactTime=w.t
  p.lastHit=tick
 }
 p.force=force
 if(p.reflex.force&&force>=p.reflex.force)halt(w,'force')
 return !!p.stopped
}

// Restrict the sweep to the time interval where the two vertical spans
// overlap. This also detects a purely vertical stroke or a thin obstacle
// crossed between samples. An existing penetration may unwind.
function sweep(before,after,height,o,z,h,radius,half){
 const x=before.x-o.x,y=before.y-o.y,dx=after.x-before.x,dy=after.y-before.y,dz=after.z-before.z
 const lo=z-height-before.z,hi=z+h-before.z
 if(Math.min(0,dz)>=hi||Math.max(0,dz)<=lo)return false
 const begin=dz?Math.max(0,(dz>0?lo:hi)/dz):0,end=dz?Math.min(1,(dz>0?hi:lo)/dz):1
 const clearance=t=>{
  const a=Math.abs(x+t*dx)-half,b=Math.abs(y+t*dy)-half
  return (a>0&&b>0?Math.hypot(a,b):Math.max(a,b))-radius
 }
 if(lo<0&&hi>0&&clearance(0)<0){
  const side=clearance(1)-clearance(0),vertical=Math.max(lo-dz,dz-hi)-Math.max(lo,-hi)
  return side<0&&vertical<=0||vertical<0&&side<=0
 }
 if(clearance(begin)<0||clearance(end)<0)return true
 const length2=dx*dx+dy*dy
 if(!length2)return false
 // A minimum on a rounded corner lies on its perpendicular to the path.
 // Flat edges attain the same minimum at a corner or at an endpoint.
 const corners=half?[-half,half]:[0]
 for(const u of corners)for(const v of corners){
  const t=((u-x)*dx+(v-y)*dy)/length2
  if(t>begin&&t<end&&clearance(t)<0)return true
 }
 return false
}
export function pilotObstacle(w,before,after,radius,tool=false){
 const height=tool?.25:1.125
 const box=(o,z,h)=>sweep(before,after,height,o,z,h,radius,.5)
 const deck=pose(w)
 for(const c of w.cells){
  const o=deck.point(c.x,c.y,c.z-c.h)
  if(box(o,o.z,c.h+(c.k?.75:0)))return true
 }
 if(w.debris.some(o=>box(o,o.z-o.h,o.h||.75)))return true
 const cylinder=(o,gap,h)=>sweep(before,after,height,o,ground(o.x,o.y,w),h,radius+gap,0)
 if(w.ryuguLog?.landings?.some(o=>podOnGround(o)&&cylinder(o,podRadius,2*podRadius)))return true
 if(!tool)return false
 const guest=landedGuest(w)
 return !!(w.fission&&cylinder(w.fission,.7,1.6)||guest&&cylinder(guest,1.6,1.5)||
  parkObstacles(w).some(p=>cylinder(p,p.radius,1.4))||w.winter?.towers.some(t=>cylinder(t,1,t.height+1.94))||
  w.landers.some(o=>cylinder(o,footprint(o.tier),1.5))||w.rovers.some((o,i)=>i&&cylinder(o,chassis/2,1.125)))
}
export function pilotBlocked(w,r,x,y){
 const body=roverPose(w,r),next=roverPose(w,{x,y,a:r.a,sink:r.sink})
 return pilotObstacle(w,body,next,chassis/2)||
  vehicle(r).width>0&&pilotObstacle(w,cuttingEdge(body,r.arm,r.wrist),cuttingEdge(next,r.arm,r.wrist),vehicle(r).width/2,true)
}
export function pilotDrive(w,r,powerShare,bus,scoop){
 const p=w.pilot,body=roverPose(w,r),spec=vehicle(r)
 if(reflex(w,bus,body))return
 if(!spec.width)return {throttle:p.drive,turn:p.turn,watts:controlWatts(p)}
 const dt=powerShare*DT
 const start=r.arm,wrist=r.wrist,before=cuttingEdge(body,start,wrist)
 if(p.wristTarget!=null)r.wrist=move(r.wrist,p.wristTarget,ROTATE*dt)
 const target=p.armTarget??(p.tool?r.arm+p.tool*ARM_SPEED*dt:p.grip?TRAVEL:r.arm)
 r.arm=move(r.arm,clamp(target,0,TRAVEL),ARM_SPEED*dt)
 const edge=cuttingEdge({...body,a:r.a+p.turn*.3*dt},r.arm,r.wrist)
 if(pilotObstacle(w,before,edge,spec.scoop.w/2,true)){
  r.arm=start;r.wrist=wrist
  const {wheels,D,b,mass}=spec
  if(pilotContact(w,wheels*wheel((mass+r.load)*MOON.g/wheels,1,D,b).H))return
  return {throttle:p.drive,turn:0,watts:controlWatts(p)}
 }
 const depth=clamp(ground(edge.x,edge.y,w)-edge.z,0,spec.scoop.d)
 const force=blade(depth,spec.scoop.w)
 if(pilotContact(w,force))return
 if(p.grip&&depth&&r.load<spec.cap){
  // A manual cut belongs to this tool position. Survey markers are a
  // planning aid. Debit the changed grid, ore and local ice as for a scoop.
  const dm=Math.min(spec.cap-r.load,manualCut(diggingRate(r),dt,depth))
  const cut={...edge,m:dm,ice:iceGrade(edge.x,edge.y,w.seed)}
  scoop(w,r,cut,dm,spec.scoop.w/2)
 }
 return {throttle:p.drive,turn:p.turn,watts:controlWatts(p)}
}

function jobArm(j){
 if(!j||j.p<1)return 0
 if(j.phase==='grip')return TRAVEL*clamp(j.q/PLANT.grip)
 if(j.phase==='lock')return TRAVEL*clamp(j.q/PLANT.place)
 return j.phase==='out'?TRAVEL:0
}
function seatForce(j){
 if(j.phase!=='lock'||j.fixed||j.q<PLANT.place)return 0
 if(!j.fit)return MOON.g*payload(j)
 const elapsed=j.q-PLANT.place,f=j.fit
 return elapsed<f.seat?f.insert:elapsed<f.seat+f.hammer?f.drive:f.tighten
}
// Recheck the physical drop shaft at each commanded stroke. A clear quote
// cannot guarantee that the space is still clear after firing and travel.
// Use deck coordinates so that the intended rail top and shared side faces
// can touch without being treated as an intrusion.
export const placementHeight=(start,target,q)=>start+(target-start)*clamp(q/PLANT.place)
function blockedSeat(w,j,dt){
 if(j.phase!=='lock'||j.fixed||j.retreat||j.salvage)return false
 const {x,y,z}=j.dest,h=j.k?.74:j.h,base=j.k?z:z-h
 const [dx,dy]=j.access==null?[0,0]:dirs[j.access]
 const target=base-(j.access==null?0:JOINT.stroke)
 // Intro has no explicit side-bay movement. Its final underside stroke
 // approaches from below, so the intended top face can meet the anchor.
 const start=j.dir===5&&!j.k&&j.access==null?base-JOINT.stroke:Math.max(target,traveller(w,j).z+.62)
 const bottom=q=>placementHeight(start,target,q)
 const from=bottom(j.q),to=bottom(j.q+dt/armTime(w))
 const overlap=(o,low,high)=>{
  const inPath=(a,b)=>Math.abs(a-o.x)<1-1e-9&&Math.abs(b-o.y)<1-1e-9
  if(inPath(x+1.06*dx,y+1.06*dy)&&high>Math.min(from,to)+1e-9&&low<Math.max(from,to)+h-1e-9)return true
  // An underside placement also has the final lift from the side bay.
  return j.access!=null&&to<=target+1e-9&&inPath(x,y)&&high>target+1e-9&&low<base+h-1e-9
 }
 if(w.cells.some(c=>overlap(c,c.z-c.h,c.z+(c.k?.75:0))))return true
 const deck=pose(w)
 return w.debris.some(d=>{
  const o=deck.local(d.x,d.y,d.z)
  return overlap(o,o.z-d.h,o.z+(d.h?0:.75))
 })
}
function builderPower(bus,who){
 const l=bus.loads.find(l=>l.id==='builder'+who)
 return l?l.kw*l.fraction:0
}
export function pilotBuilder(w,bus,build){
 const p=w.pilot,j=w.jobs[0],id='builder'+p.who
 const ours=j?.who===p.who
 if(!ours&&j?.p>=1&&bus.builder)build(w,DT*bus.builder)
 if(!mounted(w,p.who)||!builderPower(bus,p.who)||!available(w,'core')||reflex(w,bus,w)){p.v=0;return}
 const supply=builderPower(bus,p.who)/.3
 if(p.wristTarget!=null)p.wrist=move(p.wrist,p.wristTarget,ROTATE*DT*supply)
 if(ours&&j.p>=1){
  p.arm=0
  if(!bus.builder||pilotContact(w,j.stuck&&j.phase==='out'?PLANT.motor:seatForce(j)))return
  const arm=j.phase==='grip'||j.phase==='lock'
  const input=arm?(p.grip?1:p.armTarget!=null?Number(p.armTarget>jobArm(j)):Math.max(0,p.tool)):
   Math.max(0,p.drive*(j.phase==='back'||j.phase==='fetch'?-1:1))
  if(!input){j.v=0;return}
  const before=j.s,dt=DT*input*bus.builder
  if(blockedSeat(w,j,dt)){pilotContact(w,JOINT.limit);return}
  build(w,dt)
  advancePlan(p,Math.abs(j.s-before))
  return
 }
 // An idle carriage runs on the same short cradle rails as maintenance.
 // Preserve that offset for the start of the next job and deck moments.
 if(!ours){
  const delta=ARM_SPEED*DT*supply
  p.arm=move(p.arm,p.armTarget??clamp(p.arm+p.tool*delta,0,TRAVEL),delta)
 }
 if(!w.equipment.rails||ours||!p.drive){p.v=0;pilotContact(w,0);return}
 const parks=maintenanceState(w).parks,start=parks[id]||0,goal=p.drive>0?-.4:.6
 const accel=Math.min(PLANT.adhesion*MOON.g,PLANT.motor/PLANT.carriage)
 const [shift,v]=cruise(start,-p.v,goal,.09*Math.abs(p.drive),accel,DT*supply)
 p.v=-v
 parks[id]=shift
 serviceTravel(w,id,shift-start)
 advancePlan(p,Math.abs(shift-start))
 if(start!==shift)w.fixedRev=-1
 pilotContact(w,shift===goal?PLANT.motor:0)
}

// Physical readings prior to the sensor model. No pointers to vehicles,
// jobs, controller state, terrain or the electrical solution are returned.
export function pilotState(w,kind='rover',bus=rates(w)){
 const p=w.pilot?.kind===kind?w.pilot:null
 const data={t:w.t,kind,force:p?.force||0,contactTime:p?.contactTime??null,stopped:p?.stopped||'',
  drive:p?.drive||0,turn:p?.turn||0,tool:p?.tool||0,grip:!!p?.grip,remaining:p?.waypoint||0,
  armTarget:p?.armTarget??null,wristTarget:p?.wristTarget??null,reflexes:capabilities(w,kind)}
 if(kind==='rover'){
  const r=w.rovers[0]
  if(!r||!vehicle(r).camera)return null
  const power=bus.lights.rovers[0]?.supply||0
  return {...data,spec:{...r.spec},...roverPose(w,r),v:r.v,w:r.w,sink:r.sink,slip:r.slip,arm:r.arm??STOW,wrist:r.wrist||0,
   load:r.load,current:(r.watts+(r.aux||0))*power/VOLTS,powered:!!power&&!w.tip&&available(w,'rover0'),
   phase:p?.grip?'dig':'drive'}
 }
 const who=builderIndex(w)
 if(!mounted(w,who))return null
 const j=w.jobs[0]?.who===who?w.jobs[0]:null,busy=j?.p>=1
 const shift=w.maintenance?.parks?.['builder'+who]||0
 const u=busy?traveller(w,j):builderHome(w,who,shift)
 const power=builderPower(bus,who),v=busy?j.v:p?.v||0
 return {...data,...pose(w).point(u.x,u.y,u.z),who,a:0,axis:j?.a||0,pitch:-w.pitch,roll:w.roll,v,w:v,
  arm:j?jobArm(j):p?.arm||0,wrist:p?.wrist||0,load:busy&&carrying(j)?payload(j):0,current:power*1000/VOLTS,
  powered:!!power&&!w.tip&&available(w,'core'),phase:j?.phase||'parked'}
}
