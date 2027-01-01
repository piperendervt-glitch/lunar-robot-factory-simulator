import {parkState,parkStep,checkPark} from './park.mjs'
import {parkContact} from './park-space.mjs'
import {heavyCargo,mappingCargo} from './town-cargo.mjs'
import {chassisInterval,failHeavy,machine as heavySpec} from './heavy.mjs'
import {heavyContact} from './heavy-space.mjs'
import {heavyStep,heavyCommand} from './heavy-work.mjs'
import {mappingCommand,mappingInterval,mappingStep,mappingContact,protectWalker,restoreMapping,omitMappingCargo,mappingQuote} from './mapping.mjs'
import {shelterInterval,shelterStep} from './shelter.mjs'
import {shopInterval,shopStep} from './heavy-shop.mjs'
import {freightDeck,receivingReach} from './pallets.mjs'
import {dispatchHeavy,heavyBuildCommand} from './heavy-build.mjs'
import {portWorksInterval,portWorksStep,returning,tendFuel} from './depot.mjs'
import {vehicle,vehicleMass,roverSpec,roverModel,capacity} from './rover.mjs'
import {estimatePath,roverSolar} from './rover-field.mjs'
import {runField,orderField,clearOrders} from './field-orders.mjs'
import {holdsGrade,awake,docked} from './realism.mjs'
import {SETPOINT,PACK_LIMIT,BOARD_LIMIT,thermalRate} from './rover.mjs'
import {lead,leadIndex,chooseLead} from './site-lead.mjs'
// Game layer over the world in physics.mjs. World coordinates in metres: X east, Y north, Z up.
// One world clock, 30 Hz mechanics. Masses are kg, power kW, stored energy kWh.
// From top to bottom: a new world and old saves, placing and removing parts,
// routes and digging, drive() for one rover, build() for the carriage, falling
// and tipping, interval()/plant()/integrate() for time, then command().
// docs/code-guide.md explains the time steps and lists the short names.
import {nuclearInterval,nuclearStep} from './nuclear.mjs'
import {fusionInterval,fusionStep} from './fusion.mjs'
import {startReactor,reactorArm,payCable,reactorInterval,reactorTick,survival} from './reactor.mjs'
import {polarRoute,landerWall,roverSoil,roadPreference,routeKnownAt,routeCheck,routeY,routeObstacles,
 travelClearance,roverSeparation,debrisBlocked} from './traverse.mjs'
import {look} from './mapping-record.mjs'
import {surveyed} from './lola.mjs'
import {defaultLights,switchLamp,switchCamera} from './lighting.mjs'
import {registerFlight,checkFlight,record} from './incidents.mjs'
import {newReliability,beginReliability,finishReliability,reliabilityInterval,available,friction} from './reliability.mjs'
import {initRadio,radioInterval,radioTick,radioSteer,sendCommand,flightTicks} from './radio.mjs'
import {liftTime,startTip as tipTray,tipTick,bladeContact,collectSweep} from './collector.mjs'
export {dumpPreview} from './collector.mjs'
import {initTeleop,teleopTick} from './teleop.mjs'
import {pilotDrive,pilotContact,pilotBuilder,pilotBlocked,advancePlan,impactForce} from './actuation.mjs'
import {scheduleMaintenance,cancelMaintenance,dispatchMaintenance,maintenanceInterval,maintenanceTick,
 unloadTools,towResistance,pullTow} from './maintenance.mjs'
import {configure} from './power.mjs'
import {chipState,receiveChip,stockStep} from './chip-store.mjs'
import {computeOrder,solveOrder,returnLeg} from './compute-orders.mjs'
import {teach,teachStep,teachInput,reservedVehicle,mayRoute} from './teaching.mjs'
import {offloadInterval,offloadStep} from './offload.mjs'
import {ryuguCommand,ryuguInterval,ryuguStep,migrateExpedition} from './ryugu.mjs'
import {collectPod,migratePods,findPod,podMass,pickupReach} from './ryugu-pickup.mjs'
import {driverCommand,driverInterval,driverStep,migrateDriver,migrateShells} from './driver.mjs'
import {spaceportCommand,spaceportMass,railPickup,dispatchFlights,registerSlot} from './spaceport.mjs'
import {townBlocked,townClearance,podBlocked,podOnGround,workBlocked} from './town-space.mjs'
import {driverFootprint} from './driver-physics.mjs'
import {buildingBlocked} from './building-space.mjs'
import {buildingInterference,deckGround,onDeck} from './building-space.mjs'
import {townArm,startTown,saveBlueprint,townStand,townQuote} from './town.mjs'
import {siteRunning,siteInterval,siteStep} from './site-work.mjs'
import {architectureStep} from './architecture.mjs'
import {newCrew} from './crew.mjs'
import {localDesk,crewControl,residentInterval,residentStep,copyCrew} from './residency.mjs'
import {habitatCommand,habitatInterval,habitatStep} from './habitat.mjs'
import {winterState,winterInterval,winterStep,winterMass,winterCommand} from './winter-plant.mjs'
import {startTower,towerArm,payTowerCable} from './ridge.mjs'
import {startPark,dispatchPark,parkArm,parkCable,parkInterval,parkWorkStep} from './park-work.mjs'
import {collectorFree,startLine,lineArm,lineFurnace,sinterLine,changeCrew} from './line-build.mjs'
import {repairLine,stripLine} from './line-repair.mjs'
import {lineInterval,lineStep} from './logistics.mjs'
import {railClearance,position as railPosition} from './line-physics.mjs'
import {lineCommand,collect} from './line-dispatch.mjs'
import {gridInterval,gridStep,gridCommand} from './line-grid.mjs'
import {live,deadline,judge} from './challenge.mjs'
import {trialOrigin,trialTick,steerInput,recordInput,beginTrial} from './winter-trial.mjs'
import {cycles,caseTemperature,pvAmbient,chargedTau,efficiency} from './reliability.mjs'
import {ICE_BASIN,NEAR_ICE,iceGrade,paved,watchPressure,rockContact} from './terrain.mjs'
import {roughState} from './rough.mjs'
import {startPlume,advancePlumes,LIFTOFF} from './deposition.mjs'
import * as P from './physics.mjs'
import {shapes,memberMass,ceramicMass,TIE,JOINT,clearance,fitting} from './masonry.mjs'
import {memberLoads,strengthFactor,skinTemperature} from './structure.mjs'
import {newPort,serviceInterval,serviceTick,startService,serviceArm,guestMotion,landedGuest,portReserved,reuseShip,payOut,roundTrip} from './services.mjs'
import {realism,dock,BUCKET,TOOL_WATTS,armTime,driveRates,railRates,scoopRate,sieveWork,assemblyWork,
 packPower,storedEnergy,rimAtSlip,plugged} from './realism.mjs'
import {PLANT,ROVER,frameMass,kits,specs,rates,START_CARGO,early,unroll,scheduled} from './power.mjs'
import {economy} from './economy.mjs'
import {filmOffset} from './solar.mjs'
import {upgradeTerrain,terrainState,ground,terrainDelta,impactGround,inField,stiffness,tread,excavate,strip,push,depthNeeded,SCALE} from './terrain.mjs'
import {GEO_SEED,cutOre,mixOre} from './geology.mjs'
import {metalState,metalPayload,metalInterval,metalStep,metalCommand,metalMass} from './metallurgy.mjs'
import {factoryCommand,factoryInterval,factoryStep,orderBatch} from './factories.mjs'
import {changePlan,runPlans,recordShifts} from './production-plan.mjs'
import {setAutoBase,runAutoBase,restoreAutoBase} from './auto-base.mjs'
import {observeGrowth} from './growth.mjs'
import {builderOrder,builderSeat,parkedAt,sidings} from './builder-berths.mjs'
import {lockedOpen,switchStep,switchInterval,switchCommand,relayCommand} from './switchboard.mjs'
import {inductive,readPosition,options,role} from './machines.mjs'
import {machineInterval,machineTick,roverActive,movingTool} from './machine-duty.mjs'
import {industryState,industryInterval,industryStep,tankInterval,storeGas} from './industry.mjs'
import {landingDust,wheelDust,bladeDust,intakeDust,supplyDust,exposed,impactDust} from './deposition.mjs'
import {EXPOSURE,observe,visibility} from './prospecting.mjs'
import {flights,freight,fittings,shippingQuote as freightQuote,freightBatch,freightField,landingSite,pickup,cargoSpot,footprint,tooClose,oldLot} from './supply.mjs'
import {assisted,crateLifts,receiveModules,skidModule,canFitModule,fitModule} from './freight-rig.mjs'
import {presets,firstQuote,canTrain} from './manifest.mjs'
import {newAccounts,account,spareMass} from './contracts.mjs'
export {flights,freight,freightBatch}
export const shippingQuote=(w,tier,items,point,input)=>freightQuote(mappingQuote(w,items),tier,items,point,input)
export {crater,ground,terrainDelta,terrainNodes} from './terrain.mjs'
export const DT=1/30,G=P.MOON.g,clamp=P.clamp
export const shoes=(x,gap,pitch)=>Number(Math.abs(x+pitch/2)>gap/2)+Number(Math.abs(x-pitch/2)>gap/2)
export const dirs=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]
export {dock}
// Rover bay on the ground beside the lander. New rovers leave it on their own wheels.
export const BAY={x:-1,y:-2.05}
export const parking={x:-7,y:-2.5}
export {PLANT,ROVER,frameMass,kits,specs,rates,early}
export const compaction=(x,y,w)=>stiffness(x,y,w,ROVER.b,ROVER.D)
const bayFree=w=>w.rovers.every(r=>Math.hypot(r.x-BAY.x,r.y-BAY.y)>1.5)
const stagingRover=({metal})=>metal.job?.id==='lRover'||metal.ready?.id==='lRover'
export const roverInWorkshop=w=>stagingRover(w)||!!w.factories?.some(stagingRover)
// A rover changes categories on touchdown, ramp release or rollout.
// Count each order once, including one waiting at the shared hoist.
export function roverInventory(w){
 const deployed=w.rovers.length,inFlight=(w.order?.items?.rover||0)+(w.port?.extra?.items?.rover||0)
 const packed=(w.landers||[]).reduce((sum,l)=>sum+(l.items.rover||0),0)
 const assembling=Number(!!(w.assembly||w.progress))+Number(stagingRover(w))+(w.factories?.filter(stagingRover).length||0)
 return {deployed,assembling,inFlight,packed,total:deployed+assembling+inFlight+packed,
  exitFree:bayFree(w),dockBusy:dockInUse(w)}
}
const carriageMass=(w,i)=>w.metal?.builders?.[i]?.mass||PLANT.carriage
const activeBuilder=(w,i)=>w.lineWork?.who!==i&&i<w.equipment.builder&&!w.lost.includes(i)&&!(w.metal?.builders[i]?.wear>=1)&&!lockedOpen(w.metal?.builders[i])
export const suggestedBuilder=w=>w.equipment.builder>2?
 builderOrder(w).find(i=>!builderIssue(w,i))??w.turn:
 w.jobs.length?1-w.jobs[0].who:activeBuilder(w,w.turn)?w.turn:1-w.turn
const rover=({lights:{head,work}=defaultLights(),fieldControl},x,y,hold=0,spec=roverSpec())=>({x,y,hold,spec:{...spec},autoCharge:true,kwh:spec.pack,solar:0,...(fieldControl?{standby:true}:{}),lights:{head,work},a:hold?-Math.PI/2:0,v:0,w:0,load:0,goal:null,path:null,
 dig:0,grade:null,grip:0,wheel:0,sink:0,slip:0,pull:0,watts:60,inside:SETPOINT})
export const cell=(w,id)=>w.cells.find(c=>c.id===id)||w.yards?.flatMap(y=>y.cells).find(c=>c.id===id)
export const count=(w,k)=>w.cells.filter(c=>c.k===k).length
const site=(w,x,y)=>({x,y,id:w.uid++,m:PLANT.site})
const starter=()=>({x:0,y:0,z:1.18,h:1,id:0,k:'',cost:0,feet:0})
export const SAVE_VERSION=40
// v22 introduced the measured polar terrain. A pre-22 footing has no
// matching height field here. Never silently move it to a different site.
export const MIN_SAVE=22
// Store only the choices, never computed mass or price. A single design
// also describes older flights that carried several identical vehicles.
function flightRovers(input){
 if(Array.isArray(input)&&input.length>1)return {roverSpecs:input.map(roverSpec)}
 return {roverSpec:roverSpec(Array.isArray(input)?input[0]:input)}
}
// The whole world is this one plain object. It is what a save holds, so it
// carries no functions, class instances or caches. Common short names:
//  t seconds since touchdown   cells  parts of the frame, k = kind of machine
//  temp ground slab, K         jobs   parts being sintered or carried, p = 0..1
//  store battery, kWh          sites  surveyed patches, m = kg left to dig
//  raw, feed kg of soil        order  the supply flight under way
//  grid  share of the requested power delivered, 0..1 (not a map grid).
//        Local variables call it powerShare. The saved name stays grid.
//  span  the interval being integrated. Set it to null after changing
//        anything that alters power, heat or work, so that it is solved again.
//  rev   bumped when the frame changes, which re-solves the structure.
// A new field also needs a default in restorePower() for old saves and, if a
// screen shows it, its name in the channels of earth.mjs.
export function init({tier,items,roverSpec:single,roverSpecs:input=single,seed=GEO_SEED,realism:settings}=presets.standard){
 const flags=realism(settings?.preset,settings)
 const q=firstQuote(tier,items,flags,input)
 if(q.errors.length)throw new RangeError(q.errors.join(', '))
 const initial=Object.fromEntries(Object.keys(freight).map(k=>[k,items[k]??0]))
 const equipment=Object.fromEntries(Object.keys(fittings).map(k=>[k,initial[k]]))
 const plan={tier,...flightRovers(input),items:initial,landed:q.landed,wet:q.wet,total:q.total}
 const lights=defaultLights()
 const rovers=Array.from({length:initial.rover},(_,i)=>({...rover({lights},-1+i*1.7,-3.6,0,plan.roverSpecs?.[i]??plan.roverSpec),a:-Math.PI/2}))
 const w={v:SAVE_VERSION,seed:seed>>>0,plan,roverSpec:roverSpec(),equipment,lights,camera:-1,unpacked:{},t:0,uid:1,rovers,sites:[],impacts:[],terrain:terrainState(),dust:landingDust(),
 cells:equipment.starter?[starter()]:[],jobs:[],turn:0,feed:initial.feed,packedFeed:initial.feed,raw:0,...industryState(),metal:metalState(),
 realism:flags,economy:q.economy,accounts:newAccounts(initial,q.landed,q.economy.adjusted),port:newPort(),
 spares:initial.parts*freight.parts.mass+initial.spares*freight.spares.mass,kitLocal:0,
 ties:initial.tie,batch:0,members:[],
 winter:winterState(),park:parkState(),heavy:[],kwh:0,lunarOnly:false,lunar:0,lunarKwh:0,iceBeam:0,iceKwh:0,store:equipment.battery*PLANT.store,cool:1,temp:0,sun:null,
 cargo:{film:initial.film,mirror:initial.mirror},policy:{},tracking:{},credits:q.remaining,cores:initial.core,order:null,landers:[],
 made:0,free:!canTrain(initial,rovers[0]?.spec),delivered:0,finish:0,aiAuto:false,progress:0,
 roll:0,pitch:0,sink:0,tip:null,debris:[],lost:[],broken:[],stress:0,pulse:0,rev:0,events:[],assembly:false}
 w.lines=[];w.haulDay=[]
 // Cover all four rows of suggested landing sites and their ramps.
 if(flags.rough)w.terrain.rough=roughState(w.seed,[NEAR_ICE,{x:freightField.x,y:freightField.y-15,r:40}])
 w.buildings=[];w.habitats=[];w.blueprints=[]
 w.crew=newCrew()
 if(settings?.residents===false)w.crew.enabled=false
 w.chipStore=chipState()
 for(const k of ['processor','precision'])receiveChip(w,k,equipment[k])
 w.sites=[site(w,1.7,-3.55),site(w,-4.45,-4.6),site(w,4.3,-4.5)]
 w.sun=P.sky(0,undefined,w);w.temp=P.equilibrium((1-P.SOIL.albedo)*P.insolation(w.sun)+P.SOIL.deep)
 w.history=[]
 w.operator={seen:{},spoken:[],pending:[]}
 w.completions=[]
 newReliability(w)
 if(flags.radio)w.radio=initRadio(w)
 const bus=rates(w)
 for(const key of ['gen','draw','cap','grid','rejection'])w[key]=bus[key]
 initTeleop(w)
 if(!initial.groundWorm&&!initial.watchPillar)omitMappingCargo(w)
 return w
}
// Earlier single-clock saves have neither per-circuit rates nor cargo.
export function restorePower(w){
 if(w.mapping)restoreMapping(w)
 w.park??=parkState()
 w.heavy??=[]
 w.operator??={seen:{},spoken:[],pending:[]}
 w.completions??=[]
 w.buildings??=[];w.habitats??=[];w.blueprints??=[]
 w.chipStore??=chipState()
 for(const k of Object.keys(fittings)){
  if(mappingCargo[k]&&w.plan.items[k]==null)continue
  w.equipment[k]??=0
  w.plan.items[k]??=0
 }
 w.lines??=[];w.haulDay??=[]
 // All v13 saves before per-preset tariffs used the Standard schedule.
 if(!w.economy){
  w.economy={...economy({preset:'standard'}),legacy:true}
  w.realism.multipliers=w.economy.multipliers
  w.accounts.adjusted=false
 }
 // Goods added since the save was written, also in reports on their way.
 for(const b of [w,w.downlink?.report,...w.downlink?.queue.map(p=>p.body)||[]])if(b?.economy){
  if(b.metal?.stock)b.metal.stock.sailPV??=0
  for(const f of b.factories||[])if(f.metal?.stock)f.metal.stock.sailPV??=0
  for(const key of ['jackKit','earthFeet','earthHub','earthMast','earthWing','earthArray',...Object.keys(heavyCargo)]){
   b.economy.prices[key]??=economy(b.realism||w.realism).prices[key]
   if(b.equipment)b.equipment[key]??=0
   if(b.plan?.items)b.plan.items[key]??=0
  }
  b.economy.prices.feeder??=economy(b.realism||w.realism).prices.feeder
  if(b.equipment)b.equipment.feeder??=0
  migrateShells(b)
 }
 if(w.v>=MIN_SAVE&&w.v<SAVE_VERSION){
  // Start the new interval at the saved clock and inventory. Old pipe
  // intervals lack the pressure head and exposure at their origin.
  // v33 already contains the complete thermal interval. Retain its
  // original tick and rates, including a sleeping rover's partial draw.
  if(w.v<33)w.span=null
  const defaults=economy(w.realism)
  for(const b of [w,w.downlink?.report,...w.downlink?.queue.map(p=>p.body)||[]])if(b){
   if(w.v>=34&&w.v<39)migrateExpedition(b,w.v)
   if(w.v>=38)continue
   for(const k of ['prices','contracts','service'])b.economy[k]={...defaults[k],...b.economy[k]}
   for(const k of Object.keys(fittings)){b.equipment[k]??=0;b.plan.items[k]??=0}
   omitMappingCargo(b)
   migratePods(b)
   migrateDriver(b)
   if(w.v>=33)continue
   if(w.v<31)upgradeTerrain(b)
   if(b.realism)b.realism.battery=true
   if(w.v<32)b.roverSpec=roverSpec()
   if(w.v<32)b.plan.roverSpec=roverSpec()
   for(const r of b.rovers||[]){
    if(w.v<32){r.spec=roverSpec();r.autoCharge=true}
    r.inside??=SETPOINT
    r.kwh??=capacity(r)
    r.solar??=0
   }
   if(b.fieldControl)b.free=true
   b.lines??=[];b.haulDay??=[];b.buildings??=[];b.habitats??=[];b.blueprints??=[]
   b.chipStore??=chipState()
   if(w.v<30){
    // No route was demonstrated in an earlier save. Honour committed
    // work, without generating a new quarry order when it ends.
    b.aiAuto=false
    b.fieldControl=b.free=true
   }
   b.crew??=newCrew()
   const base=metalState()
   b.metal={...base,...b.metal,stock:{...base.stock,...b.metal.stock}}
  }
  w.v=SAVE_VERSION
 }
 w.water??=0
 w.melting??=false
 w.seed??=GEO_SEED
 w.realism.rough??=false
 w.impacts??=[]
 if(!w.cargo){w.cargo={...START_CARGO};w.policy={};w.tracking={};w.span=null}
 w.landers??=[]
 // Orders in earlier v11 saves were paid for by the lot. Honour their
 // original arrival tick and do not charge a second time.
 if(w.order?.type){
  const {type,left}=w.order
  const site=selectSite(w,'small')||landingSite(w,'small',()=>true)
  w.order={...site,items:oldLot(type),left};w.span=null
 }
 restoreAutoBase(w)
 return w
}
function event(w,s){w.events.push(s);if(w.events.length>10)w.events.shift()}
const abs=Math.abs,eq=(a,b)=>abs(a-b)<.001,near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
import {touch,jointId,joined} from './frame-links.mjs'
import {pose} from './deck-pose.mjs'
import {level,onRaft,yardView,yardPose,yardOf,yardCells,yardBlocked,linked} from './yards.mjs'
export {pose}
export const headroom=(w,c)=>!w.cells.some(b=>b!==c&&b.x===c.x&&b.y===c.y&&b.z>c.z&&b.z-b.h<c.z+.74)
export const FOOT={offset:.445,r:.085}, LEGS=[{x:-1.93,r:.254},{x:-6.88,r:.29}]
export const FRICTION=.3
export const deckTilt=w=>Math.acos(clamp(pose(w).normal,-1,1))
const corners=[-FOOT.offset,FOOT.offset]
export function foundation(c,w={},body=pose(w)){
 const points=[]
 for(const i of corners)for(const j of corners){
  const p=body.point(c.x+i,c.y+j,c.z-c.h),h=level(p.x,p.y,w)
  points.push({...p,ground:h,gap:p.z-h})
 }
 const levels=points.map(p=>p.gap)
 return {points,low:Math.min(...levels),high:Math.max(...levels),feet:levels.filter(d=>d<0).length}
}
// A vertical chain has an outside climbing rail. Prefer an unbroken level route, but
// if the only physical route has a step, let the operator send the carriage up to it.
export const passable=c=>c.berth==null&&(!c.k||c.k==='film')
export function route(w,id,berth=false){
 const end=cell(w,id)
 if(!end||!berth&&!passable(end))return null
 for(const allowStep of [false,true]){
  const paths=new Map([[0,[0]]]),q=[w.cells[0]]
  for(const a of q){
   if(a===end)return paths.get(id)
   for(const b of w.cells){
    if(paths.has(b.id)||!(berth&&b===end)&&!passable(b)||!joined(w,a,b))continue
    if(!allowStep&&(a.x!==b.x||a.y!==b.y)&&!eq(a.z,b.z))continue
    q.push(b);paths.set(b.id,paths.get(a.id).concat(b.id))
   }
  }
 }
 return null
}
function tree(w){
 if(!w.cells.length)return new Map()
 const parent=new Map([[w.cells[0],null]])
 for(const [a] of parent)for(const b of w.cells)if(!parent.has(b)&&joined(w,a,b))parent.set(b,a)
 return parent
}
// Actual carriage position and payload on the current segment, including a stopped vehicle.
export function traveller(w,j){
 const pts=track(w,j),at=distances(pts)
 let k=1
 while(k<pts.length-1&&at[k]<j.s)k++
 const f=clamp((j.s-at[k-1])/(at[k]-at[k-1]||1))
 let [x,y,z]=pts[k-1].map((u,i)=>u+f*(pts[k][i]-u))
 if(k>=3&&!vertical(pts[k-1],pts[k]))z=pts[f<.5?k-1:k][2]
 const c=cell(w,(shuttling(j)?j.siding:j.path)[k+(f<.5?-3:-2)])||w.cells[0]
 return {x,y,z,c}
}
const shuttling=j=>j.phase==='fetch'||j.phase==='park'
export const carrying=j=>!shuttling(j)&&(j.salvage?j.fixed:!j.fixed)
export const payload=j=>j.salvage?j.mass:(specs[j.k]?.mass??(j.metal?10:j.cost)+(j.tie?TIE.mass:0))
const fallenMass=d=>specs[d.k]?.mass??(d.h?memberMass(d):d.carriageKg||PLANT.carriage)
function weights(w,extra){
 const list=[]
 const add=(c,m,x,y,z)=>list.push({c,m,x,y,z})
 if(!w.yard)hullWeights(w,extra,add)
 for(const c of w.cells){
  add(c,memberMass(c),c.x,c.y,c.z-c.h/2)
  if(c.k==='lMre'){
   const bath=c.factory?w.factories?.find(f=>f.id===c.factory)?.metal:c.machine?.bath
   if(bath)add(c,metalPayload(bath),c.x,c.y,c.z+.37)
  }
  if(c.k)add(c,specs[c.k].mass,c.x+(c.slide?.x||0),c.y+(c.slide?.y||0)+(c.k==='film'?filmOffset(c)+1.5:0),c.z+(c.k==='film'?.2:.37))
  if(extra?.has(c.id)){
   add(c,extra.get(c.id),c.x,c.y,c.z+.37)
   if(extra.reach)add(c,extra.reach.mass,extra.reach.x,extra.reach.y,extra.reach.z)
  }
 }
 // A loose object can still load a surviving member, including through a
 // pile of other fallen parts. No keyed link or travel route is created.
 if(w.realism.structure&&w.debris.length){
  const body=pose(w)
  for(const d of w.debris)if(d.landed&&d.support!=null){
   const c=w.cells.find(c=>c.id===d.support)
   if(!c)continue
   const at=w.yard||{x:0,y:0,z:0}
   const p=body.local(d.x-at.x,d.y-at.y,d.z-at.z+(d.h?-d.h/2:.37))
   add(c,fallenMass(d),p.x,p.y,p.z)
  }
 }
 const j=w.jobs?.[0]
 if(j?.p>=1&&!extra){
  const {c,x,y,z}=traveller(w,j)
  add(c,carriageMass(w,j.who),x,y,z+.37)
  if(carrying(j))add(c,payload(j),...carriedCentre(w,j,{x,y,z}))
 }
 return list
}
// Everything that rides on the lander's own legs.
function hullWeights(w,extra,add){
 // Transfer imported rolls/drives from the hold to their mounts. The
 // rover is on its own wheels and the starter lattice has separate feet.
 const initial=w.plan.items
 // Keep imported feed and cores on the hull only up to pickup. Local
 // soil and reclaimed print stock are stored on the ground at the dock.
 const deployed=w.plan.roverSpecs?.reduce((kg,s)=>kg+roverModel(s).mass,0)??initial.rover*roverModel(w.plan.roverSpec).mass
 let cargoMass=w.plan.landed-deployed+w.water+w.oxygen+w.hydrogen+winterMass(w)+spaceportMass(w)+
  (w.habNitrogen||0)+(w.habCans||0)*10+(w.habWater||0)+(w.habJugs||0)*2+
  w.packedFeed-initial.feed+(w.cores-initial.core)*freight.core.mass+(w.ties-initial.tie)*TIE.mass+
  w.spares-w.equipment.parts*freight.parts.mass-initial.spares*freight.spares.mass
 const tools=w.maintenance?.active
 if(w.offload?.cards)cargoMass+=w.offload.cards.filter(Boolean).length*freight.processor.mass
 if(w.metal?.thermostat)cargoMass+=metalMass.relayFe
 if(tools?.reserved)cargoMass+=tools.packed+tools.cores*freight.core.mass+tools.spares+(tools.tin?freight[tools.tin.key].mass:0)
 if(w.lineWork?.town)cargoMass+=w.lineWork.onDeck-(w.lineWork.gunAway?w.lineWork.gun:0)
 for(const [id,x] of [['core',-3.29],['rack',-3.44]]){
  const kg=w.health?.[id]?.shield
  if(kg)add(null,kg,x,-1.5,1.35)
 }
 for(const [i,j] of w.jobs.entries())if(!j.fixed&&!j.salvage&&(i||j.p<1)){
  cargoMass+=(j.packedFeed||0)+j.core*freight.core.mass+(j.spares||0)+(j.tie&&!j.localTie?TIE.mass:0)
 }
 for(const [k,item] of Object.entries(fittings)){
  cargoMass+=((w.equipment[k]??0)+(w.unpacked[k]||0)-(initial[k]??0))*item.mass
 }
 cargoMass-=w.fission?.moved||0
 if(w.equipment.mre)add(null,metalPayload(w.metal),-3.94,-1.94,2.09)
 if(w.metal?.installed.shell)cargoMass+=8
 if(w.metal?.installed.radiator)cargoMass+=4
 cargoMass-=w.equipment.starter*frameMass(1)
 if(w.port?.empty)cargoMass+=w.port.empty*(freight.methane.mass-roundTrip().methane)
 if(w.port?.own?.methane!=null)cargoMass+=roundTrip().methane-w.port.own.methane
 for(const k of Object.keys(START_CARGO)){
  const staged=w.jobs.filter((j,i)=>j.k===k&&!j.fixed&&!j.salvage&&(i>0||j.p<1)).length
  cargoMass+=(w.cargo[k]+staged-initial[k])*(specs[k].mass-specs[k].print)
 }
 const active=w.jobs[0]?.p>=1||!!extra
 let parkingMoment=0
 if(w.maintenance?.parks)for(const [id,shift] of Object.entries(w.maintenance.parks)){
  const index=Number(id.slice(7))
  if(!shift||w.lost.includes(index)||active&&w.jobs[0]?.who===index)continue
  parkingMoment+=carriageMass(w,index)*shift
 }
 for(const b of Object.values(w.metal?.builders||{}))cargoMass+=b.mass-PLANT.carriage
 for(const c of w.cells)if(c.berth!=null&&!w.lost.includes(c.berth)&&lead(w)?.lineBuilder!==c.berth&&
   !(active&&(w.jobs[0]?.who??w.turn)===c.berth)){
  const mass=carriageMass(w,c.berth)
  cargoMass-=mass;add(c,mass,c.x,c.y,c.z+.37)
 }
 if(lead(w)?.lineBuilder!=null)cargoMass-=carriageMass(w,lead(w).lineBuilder)
 const onDeck=cargoMass-w.lost.reduce((kg,i)=>kg+carriageMass(w,i),0)-(active?carriageMass(w,w.jobs[0]?.who??w.turn):0)
 add(null,onDeck,-4.14-parkingMoment/onDeck,0,1.61)
}
// Horizontal travel follows the arm's transport pose. Use the same
// interpolated load point if a carriage is lost during the reach.
export function carriedCentre(w,j,p){
 if(!w.realism.structure)return [p.x,p.y,p.z+.62]
 const h=j.k?.37:j.h/2
 const x=p.x+.62,y=p.y+(j.who?-.58:.58),z=p.z+.62+h
 const f=j.phase!=='lock'?0:j.salvage?clamp((PLANT.release+(j.undo||0)-j.q)/(PLANT.release-PLANT.place)):clamp(j.q/PLANT.place)
 return [x+f*(j.dest.x-x),y+f*(j.dest.y-y),z+f*(j.dest.z+(j.k?h:-h)-z)]
}
// Signed force and its two first moments. Start at the leaves and sum towards the
// ship. A compressing foot relieves its joint, or bends it upwards if pushed too far.
function moments(w,body,items,springs){
 const parent=tree(w),totals=new Map()
 for(const c of w.cells)totals.set(c,{f:0,x:0,y:0})
 function add(c,f,x,y){
  const s=totals.get(c);s.f+=f;s.x+=x;s.y+=y
 }
 for(const p of items)if(p.c)add(p.c,p.m*G,p.x*p.m*G,p.y*p.m*G)
 for(const s of springs)if(s.c)add(s.c,-s.force,-s.x*s.force,-s.y*s.force)
 let peak=0,joint=null
 for(const [b,a] of [...parent].reverse())if(a){
  const p=body.point((a.x+b.x)/2,(a.y+b.y)/2,Math.min(a.z,b.z))
  const t=totals.get(b),M=Math.hypot(t.x-p.x*t.f,t.y-p.y*t.f)
  if(M>peak){peak=M;joint=jointId(a,b)}
  add(a,t.f,t.x,t.y)
 }
 return {joint,stress:peak/PLANT.joint}
}
const RAFT=5e6
function contacts(w,body,base){
 const all=base?base.springs.slice():[]
 function add(p,h,rest,r,c){
  // On a raft the shoe bears on ceramic. The raft's own pads take the soil.
  const k=onRaft(p.x,p.y,w)?RAFT:P.footing(r)*(w.yard?compaction(p.x+w.yard.x,p.y+w.yard.y,w):compaction(p.x,p.y,w))
  all.push({...p,k,c,gap:rest/body.normal-h,clearance:p.z-h,force:k*Math.max(0,h-p.z)})
 }
 if(!base&&!w.yard)for(const leg of LEGS)for(const y of [-1.69,1.69]){
  const p=body.point(leg.x,y,0)
  add(p,ground(p.x,p.y,w),0,leg.r,null)
 }
 for(let i=base?.count??0;i<w.cells.length;i++){
  const c=w.cells[i]
  for(const p of foundation(c,w,body).points)add(p,p.ground,c.z-c.h,FOOT.r,c)
 }
 return all
}
// Only retain the converged contact geometry. Loads, the active contact
// set, equilibrium and stresses are solved again on every request.
const beds=new WeakMap()
function sameBed(w,b,pitch,roll,sink){
 return b&&b.terrain===w.terrain&&b.rev===w.terrain.rev&&b.pitch===pitch&&b.roll===roll&&b.sink===sink&&
  b.cells.length===w.cells.length&&b.cells.every(({c,x,y,z,h},i)=>w.cells[i]===c&&
   c.x===x&&c.y===y&&c.z===z&&c.h===h)&&b.unchanged()
}
// Express the plane in world XY. A point at local height h has world elevation
// h/n_z - sink - a X - b Y. Iterate the horizontal contact and load positions too.
export function balance(w,extra){
 return solveBalance(w,extra)
}
function solveBalance(w,extra,preview){
 const list=weights(w,extra),mass=list.reduce((n,p)=>n+p.m,0)
 const center=field=>list.reduce((n,p)=>n+p[field]*p.m,0)/mass
 const com=[center('x'),center('y'),center('z')]
 let pitch=w.pitch||0,roll=w.roll||0,sink=w.sink||0
 let body,springs,cg,pivot=null
 const bed=preview?null:beds.get(w)
 for(let pass=0;pass<15;pass++){
  body=pose({pitch,roll,sink})
  cg=body.point(...com)
  springs=!pass&&sameBed(w,bed,pitch,roll,sink)?bed.springs:contacts(w,body,!pass&&preview)
  // Only a contacting structure can prevent overturning. An airborne foot
  // may enter the active set during settlement, never by a prescribed reach.
  const active=springs.filter(s=>s.clearance<=1e-9)
  if(active.length>=3&&(pivot=P.overhang(active,cg.x,cg.y)))break
  // A yard is set down whole, so any of its feet may be the next to bear.
  const candidates=springs.filter(s=>w.yard||!s.c||s.clearance<=1e-9)
  let r
  for(;;){
   r=P.settle(candidates,mass*G,cg.x,cg.y)
   if(!r.ok)break
   const added=springs.filter(s=>r.z+r.a*s.x+r.b*s.y>s.gap+1e-10&&!candidates.includes(s))
   if(!added.length)break
   candidates.push(...added)
  }
  if(!r.ok){
   pivot=P.overhang(active.length>=3?active:candidates,cg.x,cg.y)
   break
  }
  const R=-Math.atan(r.b)||0,A=Math.atan(r.a*Math.cos(R))||0
  if(Math.max(abs(pitch-A),abs(roll-R),abs(sink-r.z))<1e-11)break
  pitch=A;roll=R;sink=r.z;body=null
 }
 if(!body){
  body=pose({pitch,roll,sink});cg=body.point(...com);springs=contacts(w,body)
 }
 if(!preview&&w.terrain&&!w.yard&&bed?.springs!==springs)beds.set(w,{terrain:w.terrain,rev:w.terrain.rev,pitch,roll,sink,springs,
  cells:w.cells.map(c=>({c,x:c.x,y:c.y,z:c.z,h:c.h})),unchanged:watchPressure(w.terrain,springs)})
 const items=list.map(p=>({...body.point(p.x,p.y,p.z),c:p.c,m:p.m}))
 const L=w.realism?.structure?memberLoads(w,body,items,springs,joined):moments(w,body,items,springs)
 const feet={}
 for(const s of springs)if(s.c&&s.force>0)feet[s.c.id]=(feet[s.c.id]||0)+1
 return {...L,pitch,roll,sink,feet,springs,ok:!pivot,pivot,cg,items,mass,tilt:Math.acos(clamp(body.normal,-1,1))}
}
export function loads(w,extra){
 const {stress,joint,items}=balance(w,extra)
 let mass=0,mx=0,my=0
 for(const p of items)if(p.c){mass+=p.m;mx+=p.m*p.x;my+=p.m*p.y}
 return {stress,joint,mass,mx,my}
}
// The new unit carries its own keys. Only actual mating surfaces are
// included, in fitting order, starting with the selected anchor.
export function interfaces(w,t,a,dir){
 const links=[],faces=[],overlaps=[]
 for(const b of [a,...w.cells]){
  if(!touch(t,b)||links.includes(b.id))continue
  const face=b.x>t.x?0:b.x<t.x?1:b.y>t.y?2:b.y<t.y?3:b.z>t.z?4:5
  const top=Math.min(t.z,b.z),height=top-Math.max(t.z-t.h,b.z-b.h)
  if(face<4&&height<.12-1e-8)continue
  if(faces.includes(face))continue
  faces.push(face);links.push(b.id)
  overlaps.push(face<4?[t.z-top,height]:[0,t.h])
 }
 return {links,faces,overlaps,anchor:a.id,axis:dir===2||dir===3?'y':'x'}
}
// A unit below an existing deck has to go round the edge, descend in
// the neighbouring bay and slide back under the deck before lifting.
function sideAccess(w,t){
 const body=pose(w),bottom=t.z-t.h-JOINT.stroke
 return [0,2,3,1].find(dir=>{
  const [dx,dy]=dirs[dir],x=t.x+1.06*dx,y=t.y+1.06*dy
  if(x<0&&x>=-9.5&&abs(y)<=2.5&&bottom<3.65)return false
  if(w.cells.some(c=>abs(c.x-x)<1&&abs(c.y-y)<1&&c.z+(c.k?.75:0)>bottom))return false
  for(const d of w.debris){
   const p=body.local(d.x,d.y,d.z)
   if(abs(p.x-x)<1&&abs(p.y-y)<1&&p.z+(d.h?0:.75)>bottom)return false
  }
  return foundation({x,y,z:t.z-JOINT.stroke,h:t.h},w,body).low>=0
 })
}
const tracker=k=>k==='pv'||k==='reflector'
// Reserve the swept volume, not only the face visible at placement time.
// The sun tracker is nearly upright. A heliostat may tilt in either axis.
const sweep=k=>k==='pv'||k==='solar'?1.5:k==='reflector'||k==='mirror'?Math.SQRT2:0
export function obstructed(a,b){
 const r=sweep(a.k),other=sweep(b.k)
 if(!tracker(a.k)&&!tracker(b.k))return false
 if(!r)return obstructed(b,a)
 if(other)return Math.abs(a.z-b.z)<2.84&&near(a,b)<r+other
 const top=b.z+(b.k?.76:0),bottom=a.z+1.94-(a.k==='reflector'?r:1.06)
 return top>bottom&&b.z-b.h<a.z+3.36&&
  Math.hypot(Math.max(0,abs(a.x-b.x)-.5),Math.max(0,abs(a.y-b.y)-.5))<r
}
export const rollBlocked=(cells,t,k)=>cells.some(c=>{
 const intersects=(f,s)=>f.x===s.x&&f.y+filmOffset(f)<s.y+.5&&f.y+filmOffset(f)+3>s.y-.5&&
  f.z+.2>s.z-s.h&&f.z+.2<s.z+(s.k?.75:0)
 if(c.k==='film'&&intersects(c,t))return true
 if(k!=='film')return false
 return intersects(t,c)||c.k==='film'&&t.x===c.x&&eq(t.z,c.z)&&abs(t.y+filmOffset(t)-c.y-filmOffset(c))<3
})
// All frame candidates in one search start from the same pose. The preview
// appends one cell and never changes an existing foot. Share only the first
// pass, before the added load moves the body, and discard it after the search.
export function frameQuotes(w,discard){
 const batch={count:w.cells.length,springs:contacts(w,pose(w)),discard}
 return (id,dir,h)=>inspect(w,id,dir,h,'','frame',false,'',false,batch)
}
// Would this part fit here, and what would it do to the base? Changes nothing.
// w, the anchor cell's id, the face as an index into dirs, height in m, kind of
// machine ('' for a structural part), then shape, tie rod and metal section.
// err names what forbids the order. warnings are only told to the player, who
// may still go ahead: the world does not protect a base from a bad idea.
export function quote(w,id,dir,h=1,k='',shape='frame',tie=false,metal='',surveyRail=false){
 return inspect(w,id,dir,h,k,shape,tie,metal,surveyRail)
}
function inspect(w,id,dir,h,k,shape,tie,metal,surveyRail,batch){
 const fiberTie=tie==='fiber',localTie=tie==='local'||fiberTie
 const structural=(w.realism.structure||!!metal||localTie)&&!k
 if(metal&&(k||h!==1||!['column','beam'].includes(metal)))return {err:h!==1?'metalHeight':'blocked',warnings:[]}
 if(metal)shape=metal==='beam'?'lintel':'column'
 if(!w.realism.structure&&!metal&&shape!=='frame')return {err:'blocked',warnings:[]}
 if(!Number.isInteger(dir)||!dirs[dir]||!Object.hasOwn(shapes,shape)||!k&&!structural&&(tie||shape!=='frame'))return {err:'blocked',warnings:[]}
 if(yardOf(w,id))return townQuote(w,{kind:'yardPart',id,dir,h,k,shape,tie,metal})
 const a=cell(w,id),b=specs[k],cost=k?b.print:metal?0:ceramicMass(shape,h),core=b?.core||0
 const m={id,dir,h,k,cost,core,err:'',warnings:[]},fail=err=>({...m,err})
 if(k==='reactor'&&w.realism.remote)return fail('remote')
 if(!w.equipment.starter)return fail('starter')
 if(!a)return fail('missing')
 if(w.tip)return fail('down')
 if(!w.equipment.rails)return fail('rails')
 if(w.equipment.builder<=w.lost.length)return fail('builder')
 if(cost&&!w.equipment.furnace)return fail('furnace')
 if(cost&&(w.port?.work?.phase==='print'||w.maintenance?.active?.phase==='print'))return fail('busy')
 if(kits.includes(k)&&!w.equipment.parts)return fail('parts')
 if(!k&&(!Number.isFinite(h)||h<.3||h>1.5||abs(h*100-Math.round(h*100))>1e-8))return fail('height')
 const [x,y,z]=dirs[dir]
 const t=m.dest=k?{...a,k}:{x:a.x+x,y:a.y+y,z:a.z+(z>0?h:z<0?-a.h:0),h,k:'',cost}
 if(buildingInterference(w,t))return fail('space')
 if(k){
  if(!a.id&&k!=='film'||a.k)return fail('taken')
  if(!w.free&&!early(k))return fail('lock')
  if(!headroom(w,a))return fail('space')
  if(tracker(k)){
   if(t.x<1&&t.x>-11&&Math.abs(t.y)<4)return fail('space')
   Object.assign(t,w.metal.returns?.[k]?.at(-1))
  }
 }else{
  if(t.x<0&&t.x>=-9&&abs(t.y)<=2&&t.z-t.h<3.65||!t.x&&!t.y&&t.z-t.h<3.1||
    t.x>=-11&&t.x<=-10&&t.y===-1&&t.z-t.h<3.1&&(w.equipment.mre||w.order?.items.mre||w.unpacked.mre||
    w.landers.some(l=>l.items.mre)||w.rovers.some(r=>r.freight?.mre)))return fail('ship')
  if(podBlocked(w,t.x,t.y,.75)||w.order&&tooClose(w.order,t)||w.landers.some(l=>near(l,t)<footprint(l.tier)+.75))return fail('pad')
  if(portReserved(w)&&near(t,w.port)<3.2)return fail('pad')
  // The base and a yard keep a rover's width between them.
  if(yardCells(w).concat(w.lineWork?.bays?.filter(b=>b.member)||[]).some(c=>abs(c.x-t.x)<2&&abs(c.y-t.y)<2))return fail('yardGap')
  if(Math.max(abs(t.x),abs(t.y),t.z)>14)return fail('range')
  if(w.cells.some(c=>t.x===c.x&&t.y===c.y&&Math.min(c.z+(c.k?.75:0),t.z)-Math.max(c.z-c.h,t.z-t.h)>.001))return fail('taken')
  if(w.cells.length>=180)return fail('range')
 }
 if(w.realism.structure&&w.debris.length){
  const body=pose(w),top=t.z+(k?.75:0),bottom=t.z-(k?0:h)
  for(const d of w.debris){
   const p=body.local(d.x,d.y,d.z)
   if(abs(p.x-t.x)<.98&&abs(p.y-t.y)<.98&&p.z-d.h<top&&p.z+(d.h?0:.75)>bottom)return fail('taken')
  }
 }
 if(w.cells.some(c=>!(k&&c===a)&&obstructed(t,c)))return fail('space')
 // Keep the full horizontal sweep clear, including other deployed rolls.
 if(rollBlocked(w.cells,t,k))return fail('space')
 m.path=route(w,id)
 if(!m.path&&(!surveyRail||!passable(t)))return fail('blocked')
 if(!k&&z===0&&!headroom(w,a))return fail('space')
 if(structural){
  if(dir===5){
   m.access=sideAccess(w,t)
   if(m.access==null)return fail('space')
  }
  const joint=interfaces(w,t,a,dir)
  if(!joint.links.includes(a.id))return fail('space')
  const lot=w.batch+1,scatter=w.realism.scatter
  const material={...(metal?{metal}:{}),...(localTie?{localTie:true}:{}),...(fiberTie?{fiberTie:true}:{})}
  Object.assign(t,joint,material,{shape,tie:!!tie,reference:w.temp,factor:scatter&&!metal?strengthFactor(w.seed,lot):1})
  m.fit=fitting(memberMass(t),joint.links.length,tie,scatter?clearance(w.seed,lot):undefined,armTime(w))
  t.loose=m.fit.loose
  Object.assign(m,joint,material,{shape,tie:t.tie})
  if(m.fit.jam)m.warnings.push('jam')
  if(m.fit.loose)m.warnings.push('loose')
 }
 // A supported face beyond a closed track can take an operator's plan,
 // but cannot dispatch a carriage or reserve a single kilogram yet.
 if(!m.path)return {...m,waitRail:true}
 // Compare approach, placement and release. Preview without changing the current world.
 const cargo=b?.imported?{...w.cargo,[k]:w.cargo[k]-1}:w.cargo
 m.packedFeed=Math.min(cost,w.packedFeed)
 m.spares=spareMass(k)
 const unloaded={...w,cargo,jobs:[],packedFeed:w.packedFeed-m.packedFeed,ties:w.ties-(m.tie&&!m.localTie?1:0),
  cores:Math.max(0,w.cores-core),spares:Math.max(0,w.spares-m.spares)}
 const next={...unloaded,cells:k?w.cells.map(c=>c===a?t:c):w.cells.concat({...t,id:-1})}
 if(k&&w.cells.some(c=>c.berth!=null&&!route(next,c.id,true)))return fail('blocked')
 const path=carriageParking(m),park=path.at(-1)??0
 const carriage=carriageMass(w,w.turn)
 const approach=solveBalance(unloaded,new Map([[park,carriage+payload(m)]]),batch)
 if(batch?.discard?.(approach,t))return null
 const placed=solveBalance(next,new Map([[park,carriage]]),batch),rest=solveBalance(next,undefined,batch)
 const cases=[approach,placed,rest]
 if(w.realism.structure){
  const reach=new Map([[park,carriage]])
  reach.reach={mass:payload(m),x:t.x,y:t.y,z:t.z+(k?.37:-h/2)}
  cases.push(solveBalance(unloaded,reach,batch))
  // Sample the loaded carriage at each transfer, including the route
  // before the last turn. Check the two builders' transport offsets.
  for(const id of path){
   if(!id)continue
   const c=cell(w,id)
   for(let who=0;who<w.equipment.builder;who++){
    if(w.lost.includes(who))continue
    const [x,y,z]=carriedCentre(w,{...m,who},c)
    const enRoute=new Map([[id,carriageMass(w,who)]])
    enRoute.reach={x,y,z,mass:payload(m)}
    cases.push(solveBalance(unloaded,enRoute,batch))
   }
  }
  const peak=cases.reduce((worst,test)=>test.stress>worst.stress?test:worst)
  m.critical=peak.critical
  m.criticalStage=['approach','placed','rest','reach'][cases.indexOf(peak)]||'approach'
 }
 m.load=Math.max(...cases.map(test=>test.stress))
 m.foundation=foundation(t,w,pose(rest))
 m.tilt=rest.tilt
 const mid=pose(w).point(t.x,t.y,t.z-t.h)
 if(!k&&(foundation(t,w).low<0||mid.z<ground(mid.x,mid.y,w)))m.warnings.push('soil')
 if(m.load>1)m.warnings.push('load')
 if(cases.some(test=>!test.ok))m.warnings.push('tip')
 if(next.cells.some(c=>c.k)&&Math.tan(m.tilt)>FRICTION)m.warnings.push('slide')
 const pts=track(w,m)
 if(pts.some((p,i)=>i>=3&&railBlocked(w,pts[i-1],p,carriage+payload(m))))m.warnings.push('rail')
 if(b?.imported&&!w.cargo[k])return fail('cargo')
 if(m.metal&&!(w.metal.stock[metal]>=1))return fail('metal')
 if(b?.lunar&&!(w.metal.stock[k]>=1))return fail('metal')
 if(m.tie&&!(m.localTie?w.metal.stock[fiberTie?'brace':'tie']:w.ties))return fail(m.localTie?'metal':'tie')
 if(w.cores<core)return fail('cores')
 if(w.spares<m.spares)return fail('spares')
 if(w.feed<cost-1e-6)return fail('stock')
 return m
}
// A projection dusts, wires and fits its own copy of every cell.
const copyYards=w=>w.yards?{yards:w.yards.map(y=>({...y,cells:y.cells.map(c=>({...c}))}))}:{}
export function future(w){
 let f={...w,cells:w.cells.map(x=>({...x})),...copyYards(w)}
 for(let j of w.jobs)if(!j.fixed&&!j.retreat&&!j.salvage)install(f,j)
 return f
}
// Reclaiming or dropping an array does not erase its dose or overhaul its
// drive. Keep condition with the particular unit through the return trip.
const conditionKeys=['pvDose','pvCycles','aim','plantDust','damage']
function condition(part,health=part?.opticalHealth){
 const result=health?{opticalHealth:health}:{}
 for(const k of conditionKeys)if(part?.[k]!=null)result[k]=part[k]
 return result
}
export function install(w,j,actual=false){
 if(j.k){
  const c=cell(w,j.id)
  c.k=j.k;c.devicePacked=j.packedFeed
  if(j.machine)c.machine=j.machine
  if(tracker(j.k)){
   for(const k of conditionKeys)if(j[k]!=null)c[k]=j[k]
   if(actual&&w.health&&j.opticalHealth)w.health['cell'+j.id]={...j.opticalHealth,since:w.t}
  }
  if(j.k==='block')c.kelvin=293
  if(j.plantDust)c.plantDust=j.plantDust
  if(j.damage)c.damage=j.damage
 }
 else w.cells.push(j.fit?{...j.dest,reference:w.temp}:{...j.dest})
}
// Rail polyline of a job. The carriage leaves its cradle along the deck rails, crosses on the
// traverser at the nose, then follows the frame-top rails. It parks one frame short when the work
// goes on top of the anchor, so it never stands where the new part lands.
export const HOME=.79
const carriageParking=j=>shuttling(j)?j.siding:j.returnPath||(!j.salvage&&j.k!=='film'&&(j.k||dirs[j.dir][2]>0)?j.path.slice(0,-1):j.path)
export function track(w,j){
 const y=(j.who?1:-1)*HOME,shift=w.maintenance?.parks?.['builder'+j.who]||0
 const pts=[[-1.23-shift,y,1.19],[0,y,1.19]]
 for(const id of carriageParking(j)){const c=cell(w,id);if(c)pts.push([c.x,c.y,c.z+.017])}
 return pts
}
export function distances(pts){
 const at=[0]
 for(let i=1;i<pts.length;i++)at.push(at[i-1]+Math.hypot(...pts[i].map((v,n)=>v-pts[i-1][n])))
 return at
}
export const vertical=(a,b)=>abs(b[2]-a[2])>.02&&abs(b[0]-a[0])+abs(b[1]-a[1])<.01
function railBlocked(w,a,b,mass){
 if(vertical(a,b))return false
 const u=pose(w),dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy)
 const slope=abs(u.gx*dx+u.gy*dy)/L
 const traction=Math.min(PLANT.adhesion,PLANT.motor/(mass*G*u.normal))-slope/u.normal
 const limit=P.railLimit(traction),step=abs(b[2]-a[2])
 // Effective breakover at a butt joint while one axle is on each side.
 const kink=Math.atan2(step,2*P.RAIL.half)
 return traction<0||step>limit.step||kink>limit.kink
}
export function builderIssue(w,who){
 // A builder loading the mass driver finishes its packs first.
 const loader=w.driver?.shot?.who
 if(w.lineWork?.phase==='print'||w.jobs.length>=w.equipment.builder-w.lost.length-Number(loader!=null)||w.jobs[0]?.salvage||w.jobs[0]?.stuck)return 'busy'
 if(!Number.isInteger(who)||who<0||!activeBuilder(w,who))return 'blocked'
 if(who>=2&&!route(w,parkedAt(w,who)?.id,true))return 'blocked'
 const service=w.maintenance?.active
 return loader===who||w.jobs.some(j=>j.who===who)||service?.actor==='builder'+who||service?.target==='builder'+who?'busy':''
}
export function railPreview(w,q){
 if(!q.dest||q.yard!=null||q.k&&q.k!=='film')return
 if(q.waitRail||q.err==='detached'||q.warnings.includes('rail'))return 'gap'
 if(!q.path)return
 const t={...q.dest,id:q.k?q.id:-1}
 const next=q.k?w:{...w,cells:[...w.cells,t]}
 const path=route(next,t.id)
 if(!path)return 'gap'
 const pts=track(next,{path,dir:0,who:q.who})
 if(pts.some((p,i)=>i>=3&&railBlocked(next,pts[i-1],p,carriageMass(w,q.who))))return 'gap'
 // A neighbouring deck at a different level is not a through rail.
 // A vertical stack at the same (x,y) has its own climbing rail.
 if(!q.k&&w.cells.some(c=>passable(c)&&touch(c,t)&&(c.x!==t.x||c.y!==t.y)&&
  (!joined(next,c,t)||railBlocked(next,[c.x,c.y,c.z],[t.x,t.y,t.z],carriageMass(w,q.who)))))return 'side'
 return 'connected'
}
function waitForRail(w,args){
 const [id,dir,h,k,who,shape,tie,metal]=args
 const q=quote(future(w),id,dir,h,k,shape,tie,metal,true)
 if(q.err)return q.err
 if(!q.waitRail)return request(w,...args)
 if(builderIssue(w,who))return 'busy'
 const plans=w.railPlans??=[]
 if(plans.some(j=>j.id===id&&(j.k||'')===k&&(k||j.dir===dir)))return 'taken'
 plans.push({id,dir,k,dest:q.dest,who,args:[...args],cost:q.cost,waitRail:true})
 return ''
}
// The builder and destination identify the job even if another carriage
// finishes before this packet arrives. Never withdraw a replacement job.
function editPlan(w,[who,id,dir,k,token],retry){
 const list=token==='waiting'?w.railPlans||[]:w.jobs
 const i=list.findIndex(j=>j.who===who&&j.id===id&&j.dir===dir&&(j.k||'')===k&&
  (j.waitRail||j.dest?.id===token)&&!j.fixed&&!j.salvage&&!j.retreat)
 if(i<0)return 'missing'
 const j=list[i]
 if(j.waitRail){
  const err=retry?request(w,...j.args):''
  if(!err&&list[i]===j)list.splice(i,1)
  return err
 }
 if(retry)return 'invalid'
 if(w.jobs.slice(i+1).some(b=>b.path?.includes(j.dest.id)||b.links?.includes(j.dest.id)))return 'dependent'
 w.span=null
 if(i||j.phase==='print'||j.phase==='grip'&&!j.q){
  list.splice(i,1)
  refund(w,j)
 }else{
  j.retreat=true;j.stuck=false
  if(j.phase==='out')j.phase='back'
 }
 return ''
}
export function request(w,id,dir=0,h=1,k='',who=-1,shape='frame',tie=false,metal=''){
 if(w.lineWork?.phase==='print')return 'busy'
 if(yardOf(w,id))return startTown(w,{kind:'yardPart',id,dir,h,k,shape,tie,metal},sendService)
 const m=quote(future(w),id,dir,h,k,shape,tie,metal)
 if(m.err)return m.err
 if(who<0)who=suggestedBuilder(w)
 const issue=builderIssue(w,who)
 if(issue)return issue
 if(!k){m.dest.id=w.uid++;m.dest.packedFeed=m.packedFeed}
 if(m.fit)w.batch++
 if(m.metal)w.metal.stock[m.metal]--
 if(m.localTie)w.metal.stock[m.fiberTie?'brace':'tie']--
 else if(m.tie)w.ties--
 w.spares-=m.spares
 w.span=null;w.feed-=m.cost;w.packedFeed-=m.packedFeed;w.cores-=m.core;w.turn=w.equipment.builder>2?(who+1)%w.equipment.builder:1-who
 if(specs[k]?.imported)w.cargo[k]--
 if(specs[k]?.lunar){
  w.metal.stock[k]--
  Object.assign(m,w.metal.returns?.[k]?.pop())
 }
 const rolled=k==='film'?w.rolledDust?.pop():k==='mirror'?w.mirrorDust?.pop():null
 const coating=Array.isArray(rolled)?{plantDust:rolled}:rolled
 w.jobs.push({...m,who,p:m.cost?0:1,phase:m.cost?'print':'grip',q:0,s:0,v:0,a:0,len:0,fixed:false,
  ...coating,startTilt:deckTilt(w)})
 // A new placement on the same attachment face can also fulfil a
 // previously unreachable plan, without leaving a second ghost behind.
 const waiting=w.railPlans?.findIndex(j=>j.id===id&&(j.k||'')===k&&(k||j.dir===dir))
 if(waiting>=0)w.railPlans.splice(waiting,1)
 return ''
}
export function remove(w,id){
 if(w.tip)return 'down'
 if(w.maintenance?.active)return 'busy'
 if(!w.equipment.rails||w.lost.length>=w.equipment.builder)return 'blocked'
 if(yardOf(w,id))return startTown(w,{kind:'yardStrip',id},sendService)
 if(w.jobs.length)return 'busy'
 const c=cell(w,id)
 if(!c||!id&&!c.k)return 'ship'
 if(c.factory||c.berth!=null)return 'busy'
 // A builder unlocks, folds and carries every piece back at any realism.
 const rest=w.cells.filter(b=>b!==c),support={...w,cells:rest}
 if(!c.k&&tree(support).size!==rest.length)return 'bridge'
 if(!c.k&&rest.some(b=>b.berth!=null&&!route(support,b.id,true)))return 'bridge'
 // Park on the remaining structure. Use the side fixture for suspended
 // pieces which cannot be lifted straight up.
 const below=!c.k&&rest.find(b=>b.x===c.x&&b.y===c.y&&b.z>c.z&&joined(w,c,b))
 const access=below?sideAccess(w,c):null
 if(below?access==null:!headroom(w,c))return 'space'
 const path=below?route(support,below.id):c.id?rest.filter(b=>joined(w,c,b)).map(b=>route(support,b.id))
  .filter(Boolean).sort((a,b)=>a.length-b.length)[0]:[0]
 if(!path)return 'blocked'
 const who=builderOrder(w).find(i=>activeBuilder(w,i))
 if(who==null)return 'blocked'
 const spec=specs[c.k],part=spec?{}:partInfo(c)
 const undo=spec?0:fitting(memberMass(c),rest.filter(b=>joined(w,c,b)).length,c.tie,.002,armTime(w)).units
 w.jobs.push({...part,reclaim:true,salvage:id||-1,undo,who,id:path.at(-1),dir:below?5:0,access,path,
  dest:{x:c.x,y:c.y,z:c.z},h:spec?0:c.h,k:c.k,mass:spec?.mass??memberMass(c),
  cost:spec?.print??c.cost,core:spec?.core??0,packedFeed:(spec?c.devicePacked:c.packedFeed)||0,
  p:1,phase:'out',q:0,s:0,v:0,a:0,len:0,fixed:false})
 w.span=null
 return ''
}
export const selectSite=(w,tier)=>landingSite(w,tier,p=>plan(w,dock,p))
export function order(w,tier,items,point=null,input){
 const stock=mappingQuote(w,items),q=freightQuote(stock,tier,items,point,input)
 if(q.err)return q.err
 const back=tier==='giant'&&q.discount?returning(w):null
 const reused=back||q.discount&&reuseShip(w)
 const site=back?{x:back.x,y:back.y,tier,departure:w.t}:reused?{x:reused.x,y:reused.y,tier,departure:w.t,hydro:!!w.port.own?.hydro,exportCargo:w.port.own?.exportCargo||null}:selectSite(w,tier)
 if(!site)return 'site'
 if(stock!==w)Object.assign(w,{equipment:stock.equipment,plan:stock.plan,economy:stock.economy})
 if(reused){
  // This very vehicle departs empty and returns to its own reserved site.
  // Preserve references held by collectors working on other pads.
  const index=w.landers.indexOf(reused)
  w.landers.splice(index,1)
  for(const r of w.rovers)for(const task of [r.ramp,r.loading,r.goal,r.stalled])
   if(task?.index>index)task.index--
  if(back)startPlume(w,{...back,thrust:LIFTOFF})
  else{w.port.own=null;w.port.reuse=false}
  w.port.saved+=q.discount
 }
 w.span=null;w.credits=q.remaining;w.accounts.freight+=q.total
 w.order={...site,...(items.rover?flightRovers(input):{}),items:{...items},left:flights[tier].flight}
 registerSlot(w,w.order)
 if(w.realism.failures)registerFlight(w,q.total)
 if(q.stage)w.order.stage={...q.stage,t:(Math.round(w.t*30)+Math.ceil(q.stage.time*30))/30}
 return ''
}

// Booking shows a provisional sight line with today's equipment and the
// predicted Sun. Re-evaluate the actual powered circuit during exposure.
const online=bus=>bus?.loads.find(l=>l.id==='science')?.fraction===1
export function impactForecast(w,stage){
 const body=pose(w),sun=P.sky(w.t+stage.time+EXPOSURE,undefined,w)
 const z=ground(stage.x,stage.y,w)
 return {risk:exposed(w,body,stage),reason:visibility(w,body,{...stage,z},sun,online(rates(w,sun)))}
}
function impactStep(w,tick,bus){
 const stage=w.order?.stage
 if(stage&&tick===Math.round(stage.t*30)){
  const {x,y}=stage
  const hit={...stage,z:ground(x,y,w),top:-terrainDelta(x,y,w)||0,damage:{}}
  w.impacts.push(hit)
  delete w.order.stage
  impactGround(w,hit)
  for(const p of w.aprons||[])if(near(p,hit)<hit.radius*1.4+Math.SQRT2*1.8)p.damage=true
  if(portReserved(w)&&near(w.port,hit)<hit.radius*1.4+Math.SQRT2*1.8){
   w.port.damage=true
   if(w.port.receiver==='guest')w.port.pumping=false
   event(w,'portDamage')
  }
  if(inField(x,y))hit.depth=Math.max(0,hit.z-ground(x,y,w))
  event(w,'impact')
 }
 const hit=w.impacts.at(-1)
 if(!hit)return
 const ticks=tick-Math.round(hit.t*30)
 if(ticks<=0||ticks>Math.ceil(hit.fallTime*30))return
 const body=pose(w)
 if(ticks===Math.round(EXPOSURE*30))hit.observation=observe(w,body,hit,online(bus))
 impactDust(w,body,hit,ticks/30,DT)
}
// Route planning on a 0.5 m grid of the southern work zone. Edges steeper than the traction
// limit are closed, so the path follows what the wheels can actually climb.
const GX=-10,GS=.5,NX=43,NY=19,LIMIT=.2
const routeCache=new WeakMap()
export function tripEstimate(w,r,point,path){
 if(!r||!point||w.terrain.estimated)return null
 if(path===undefined)path=plan(w,r,point)
 return path&&estimatePath(w,r,[r,...path,point])
}
export function plan(w,a,b){
 const via=w.freightRoute?.via
 if(via&&(b.id===-4||b.id===-1&&a.freight)&&!b.passed){
  const first=pathBetween(w,a,via),last=pathBetween(w,via,b,a)
  return first&&last?[...first,{...via,via:true},...last]:null
 }
 return pathBetween(w,a,b)
}
function pathBetween(w,a,b,vehicle=a){
 if(!surveyed(b.x,b.y)||landerWall(b.x,b.y))return null
 const rover=vehicle===dock?null:vehicle
 if(w.terrain.rough||w.fission&&Math.abs(w.fission.x)<14&&w.fission.y> -28||a!==vehicle||
    [a,b].some(p=>p.x<GX||p.x>11||p.y< -26||p.y> -2.04&&!landerWall(p.x,p.y)))
  return polarRoute(w,a,b,rover,footprint,landedGuest(w))
 // Only trips south of the mining zone need the extended landing field.
 const GY=Math.min(-11,Math.floor(Math.min(a.y,b.y))-(w.buildings?.length?3:0)),rows=NY+(-11-GY)/GS
 const lane=(u,v)=>u===18&&v>=rows-4,wall=(u,v)=>u>=16&&u<=19&&v>=rows-3&&u!==18
 let cached=routeCache.get(w.terrain)
 const decks=w.buildings?.length?w.rev:0
 if(!cached||cached.rev!==w.terrain.rev||cached.decks!==decks||cached.rows!==rows){
  const h=new Float64Array(NX*rows)
  for(let i=0;i<h.length;i++)h[i]=deckGround(GX+(i%NX)*GS,GY+Math.floor(i/NX)*GS,w)
  cached={rev:w.terrain.rev,decks,rows,heights:h}
  routeCache.set(w.terrain,cached)
 }
 const {heights}=cached
 const node=p=>clamp(Math.round((p.x-GX)/GS),0,NX-1)+NX*clamp(Math.round((p.y-GY)/GS),0,rows-1)
 const start=node(a),end=node(b),cost=new Float64Array(NX*rows).fill(Infinity),from=new Int32Array(NX*rows).fill(-1),open=new Set([start])
 // Only elevations are cached. Check every edge against current objects
 // and include the last approach to the commanded (off-grid) location.
 const clear=routeCheck(w,a,b,rover,footprint,landedGuest(w))
 if(start===end)return clear(a.x,a.y,b.x,b.y)?[]:null
 const ex=GX+(end%NX)*GS,ey=routeY(ex,GY+Math.floor(end/NX)*GS)
 const exact=!clear(ex,ey,b.x,b.y)
 if(exact&&!clear(b.x,b.y,b.x,b.y))return null
 const est=i=>Math.hypot(i%NX-end%NX,Math.floor(i/NX)-Math.floor(end/NX))*GS
 cost[start]=0
 while(open.size){
  let i=-1,best=Infinity
  for(const k of open){const f=cost[k]+est(k);if(f<best){best=f;i=k}}
  if(i===end)break
  open.delete(i)
  const x=i%NX,y=Math.floor(i/NX)
  const px=i===start?a.x:GX+x*GS,py=i===start?a.y:routeY(px,GY+y*GS)
  for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){
   const u=x+dx,v=y+dy;if(!dx&&!dy||u<0||v<0||u>=NX||v>=rows)continue
   // The rover bay is a building. Its door lane is one cell wide and is driven straight.
   if(wall(u,v)||dx&&(lane(u,v)||lane(x,y)))continue
   const k=u+NX*v,len=Math.hypot(dx,dy)*GS,grade=abs(heights[k]-heights[i])/len
   if(grade>LIMIT)continue
   const c=cost[i]+len*(1+4*grade-roadPreference(w,GX+u*GS,GY+v*GS))
   if(c>=cost[k]-1e-9)continue
   const qx=exact&&k===end?b.x:GX+u*GS,qy=exact&&k===end?b.y:routeY(qx,GY+v*GS)
   if(clear(px,py,qx,qy)){cost[k]=c;from[k]=i;open.add(k)}
  }
 }
 if(from[end]<0)return null
 const path=[]
 for(let i=end;i!==start&&i>=0;i=from[i]){
  const x=GX+(i%NX)*GS,y=routeY(x,GY+Math.floor(i/NX)*GS)
  path.unshift(exact&&i===end?{x:b.x,y:b.y}:{x,y})
 }
 // Drop collinear waypoints.
 return path.filter((p,i)=>!i||i===path.length-1||
  (p.x-path[i-1].x)*(path[i+1].y-p.y)!==(p.y-path[i-1].y)*(path[i+1].x-p.x))
}
function go(w,r,goal,path=plan(w,r,goal)){
 // On a retry follow corners to within one wheel radius. The normal
 // capture radius can skip a half-metre leg and cut across a steep rim.
 if(r.stalled?.id===goal.id||onDeck(r.x,r.y,w)||onDeck(goal.x,goal.y,w))goal.tight=true
 delete r.stalled
 w.span=null
 delete r.stroke
 delete r.recharging
 r.check={x:r.x,y:r.y,t:w.t}
 r.goal=goal;r.dig=0;r.path=path;r.routeRev=w.terrain.rev;r.planned=w.t;r.grade=null
}
// Regolith is everywhere. Survey reachable gentle ground, giving fresh patches
// priority over previous cuts. A new layer still has to pass the slope check.
export function survey(w,from=dock){
 let best=null,d=Infinity
 for(let j=0;j<5;j++)for(let i=0;i<10;i++){
  const p={x:-9+i*2+(j%2),y:-3.4-j*1.73}
  const slope=Math.hypot(ground(p.x+.3,p.y,w)-ground(p.x-.3,p.y,w),ground(p.x,p.y+.3,w)-ground(p.x,p.y-.3,w))/.6
  if(slope>.12||near(p,dock)<2.2||w.sites.some(s=>near(s,p)<1.7))continue
  const layers=w.terrain.spent.reduce((n,s)=>n+(near(s,p)<1.7?s.layers:0),0)
  const l=near(p,from)+layers*(NX+NY)*GS
  if(l<d&&plan(w,from,p)){d=l;best=p}
 }
 if(!best)return null
 const s=site(w,best.x,best.y);w.sites.push(s);return s
}
export function sendService(w,r,point){
 if(!vehicle(r).arm)return false
 const goal={...point,id:-5},path=plan(w,r,goal)
 if(!path){
  if(r.service)r.stalled=goal
  return false
 }
 go(w,r,goal,path)
 return true
}
export const reactor=(w,kind,point)=>startReactor(w,kind,point,sendService,event)
export const service=(w,kind)=>startService(w,kind,sendService,event)
export function target(w,i,type='rock',id=null,point=null){
 if(w.tip||!available(w,'rover'+i))return false
 const r=w.rovers[i]
 if(r?.remote||r?.unloading||r?.aligning||r?.service||r?.serviced||r?.tools&&type!=='dock')return false
 if(!r||r.installing||r.loading||r.ramp||r.goal?.id===-4||r.freight&&type!=='dock')return false
 if(type==='dock'){go(w,r,{...dock,id:-1});return true}
 if(type==='point'){
  if(!Number.isFinite(point?.x)||!Number.isFinite(point?.y)||!surveyed(point.x,point.y))return false
  const d={x:point.x,y:point.y,id:-2},path=plan(w,r,d)
  if(!path)return false
  go(w,r,d,path);return true
 }
 if(!vehicle(r).width)return false
 if(type==='ice'||type==='nearIce'){
  const basin=type==='ice'?ICE_BASIN:NEAR_ICE
  const inside=s=>s.ice&&near(s,basin)<5
  if(!w.sites.some(inside)){
   const {x,y}=basin
   for(const dx of [0,-2,2]){
    const p=site(w,x+dx,y)
    if(w.terrain.spent.some(s=>near(s,p)<1.7))continue
    p.ice=iceGrade(p.x,p.y,w.seed)
    if(p.ice)w.sites.push(p)
   }
  }
  const ice=w.sites.filter(s=>inside(s)&&s.m)
  return ice.some(s=>target(w,i,'rock',s.id))
 }
 if(r.load>=vehicle(r).cap-.5)return false
 const free=o=>(!o.line||o.id===id&&!w.rovers.some(b=>b.haul===o.line))&&o.m>0&&!w.rovers.some(b=>b!==r&&(b.goal?.id===o.id||b.dig===o.id))
 const choices=w.sites.filter(o=>(id==null?!o.ice:o.id===id)&&free(o)).sort((a,b)=>near(r,a)-near(r,b))
 for(const a of choices){
  const path=plan(w,r,a)
  if(path){go(w,r,{x:a.x,y:a.y,id:a.id},path);return true}
 }
 const a=id==null&&survey(w,r)
 if(!a)return false
 go(w,r,{x:a.x,y:a.y,id:a.id});return true
}
export function deposit(w,i){
 if(w.tip||!available(w,'rover'+i))return false
 const r=w.rovers[i]
 if(!r?.load||r.remote||r.service||r.serviced||near(r,dock)>1.12)return false
 if(r.unloading)return true
 w.span=null
 if(w.realism?.battery)r.v=r.w=r.pull=0
 const rigging=assisted(r.freight)
 if(w.realism?.arm||r.freight?.pod!=null||rigging){
  r.goal=r.path=r.grade=null;r.dig=0
  r.v=r.w=r.pull=0;r.watts=60+vehicle(r).pmax
  r.unloading=PLANT.place*armTime(w)*(rigging?Math.max(1,crateLifts(r.freight,r.load)):1)
  return true
 }
 return emptyBin(w,r,i)
}
function emptyBin(w,r,i){
 if(r.tools)unloadTools(w,r)
 else if(r.freight?.pod!=null){
  const p=findPod(w,r.freight.pod)
  if(p?.truck!==i||near(r,dock)>1.12||r.load!==podMass(p))return false
  delete p.truck
  p.stored=w.t
  delete r.freight
  r.returned=true
  event(w,'podStored')
 }
 else if(r.freight){
  if(assisted(r.freight)){
   if(!canReceive(w,r))return false
   receiveModules(w,r)
  }
  r.returned=true
  const {feed=0,core=0,film=0,mirror=0,spares=0,methane=0,tie=0}=r.freight
  w.ties+=tie
  w.accounts.imported+=r.load-60*methane
  w.spares+=spares*freight.spares.mass
  w.feed+=feed;w.packedFeed+=feed;w.cores+=core;w.cargo.film+=film;w.cargo.mirror+=mirror
  for(const k of Object.keys(fittings))if(r.freight[k]){
   const before=w.unpacked[k]||0
   w.unpacked[k]=before+r.freight[k]
   const n=Math.floor(w.unpacked[k])-Math.floor(before)
   if(n){
    // Reserve complete sets for the collector that brought the last
    // crate. Other deliveries may be in progress at the same time.
    r.installing??=[]
    r.installing.push(...Array(n).fill(k))
    r.fitTime=0;r.v=r.w=r.pull=0;r.watts=60+vehicle(r).pmax
   }
  }
  w.fixedRev=-1
  delete r.freight
 }else{
  if(w.equipment.sieve)intakeDust(w,pose(w),r)
  // A mixed queue still contains a manual request. Pure automation may
  // finish many batches without cancelling a long acceleration request.
  w.autoSieve=!!(i||w.aiAuto)&&(!w.raw||!!w.autoSieve)
  const frozen=r.ice||0,dry=r.load-frozen
  w.rawOre=mixOre(w.raw,w.rawOre,dry,r.ore)
  w.rawFe=mixOre(w.raw,w.rawFe,dry,r.fe??14)
  w.ice+=frozen;delete r.ice
  w.raw+=dry;w.delivered+=dry
  delete r.ore;delete r.fe
  if(w.equipment.sieve)r.grip=1
  if(!i&&!w.aiAuto)event(w,w.equipment.sieve?'unload':'stored')
 }
 r.load=0;r.goal=r.path=null
 if(r.quarry&&r.standby)delete r.quarry
 if(!r.installing&&r.autoCharge&&w.realism?.battery&&(i||w.aiAuto||r.returned))r.recharging=true
 if(!r.installing)delete r.returned
 return true
}

// One ramp and hoist per lander. A trip owns the hoist until the load
// actually leaves it. After that another collector can take the next load.
function dispatchFreight(w){
 for(const r of w.rovers)if(r.waitDock&&!r.retreat&&!r.serviced&&!dockInUse(w,r))returnFreight(w,r)
 if(w.fieldControl&&(!w.freightRoute?.mode||w.freightRoute.mode==='hold'))return
 for(let index=0;index<w.landers.length;index++){
  const l=w.landers[index]
  if(w.fieldControl&&w.freightRoute.mode==='hold')return
  let cargo=false
  for(const k in l.items)if(l.items[k]){cargo=true;break}
  if(!cargo)continue
  if(w.rovers.some(r=>r.ramp?.index===index||r.loading?.index===index||r.waitDock?.index===index||r.pausedTrip?.waitDock?.index===index||r.pausedTrip?.goal?.index===index||r.goal?.index===index))continue
  if(l.items.rover){
   const spec=l.roverSpecs?.shift()??l.roverSpec
   l.items.rover--
   w.accounts.imported+=roverModel(spec).mass
   const from=cargoSpot(l)
   w.rovers.push({...rover(w,from.x,from.y,0,spec),a:Math.PI/2,ramp:{index}})
   if(w.fieldControl&&w.freightRoute.mode==='once')w.freightRoute.mode='hold'
   w.span=null
   continue
  }
  if(w.freightRoute?.mode==='hold')continue
  if(railPickup(w,l))continue
  const goal={...pickup(l),id:-4,index}
  for(const [i,r] of w.rovers.entries()){
   if(r.retreat||reservedVehicle(w,i)||r.lowered||movingTool(r)||!vehicle(r).arm||!freightBatch(l.items,vehicle(r).cap).mass)continue
   if(r.remote||r.service||r.serviced||r.recharging||r.hold||r.ramp||r.loading||r.installing||r.load||r.goal||r.dig||r.grade||r.stalled||
    !available(w,'rover'+i)||!scheduled(w,'rover'+i))continue
   const path=plan(w,r,goal)
   go(w,r,goal,path)
   if(!path)stalled(w,r)
   else{
    if(w.freightRoute?.mode==='once')w.freightRoute.mode='hold'
    break
   }
  }
 }
}
// Treat the wheelbase plus one wheel diameter as the planar contact
// diameter. Only cancel inward motion. A blocked vehicle can back away.
export const chassis=2*.418+ROVER.D
export function roverContact(w,r,x,y){
 if(w.mapping&&mappingContact(w,x,y,roverSeparation(r,r)/2,r))return true
 return w.rovers.some(o=>{
  // 0.836 m wheelbase + at most 0.36 m wheel diameter. Reject the
  // disjoint boxes before looking up either chassis in the pair.
  if(o===r||abs(x-o.x)>=2||abs(y-o.y)>=2)return false
  const d=Math.hypot(x-o.x,y-o.y)
  return d<roverSeparation(r,o)&&d<near(o,r)
 })
}
function rollOff(w,r,powerShare){
 const spec=vehicle(r)
 const end=pickup(w.landers[r.ramp.index]).y
 // Govern the downhill run on the rigid ramp with the wheel motors.
 const [y,v]=P.cruise(r.y,r.v,end,(w.realism?.drive?driveRates(w,spec).vmax:PLANT.rail)*powerShare,PLANT.adhesion*G*powerShare,DT)
 if(roverContact(w,r,r.x,y)){r.v=r.w=0;return}
 r.wheel+=(y-r.y)/(spec.D/2);r.y=y;r.w=r.v=v
 r.watts=60+spec.mass*G*PLANT.adhesion*v/.8
 if(y===end)delete r.ramp
}
function loadFreight(w,r,powerShare){
 const work=r.loading
 r.watts=60+vehicle(r).pmax
 if(work.pod==null&&work.lifts==null){
  const l=w.landers[work.index]
  if(assisted(l?.items)){
   const batch=freightBatch(l.items,vehicle(r).cap)
   if(assisted(batch.items)){
    const n=crateLifts(batch.items,batch.mass)
    if(!n)return
    work.lifts=n
   }else{
    work.lifts=0
   }
  }
 }
 if(work.lifts&&(r.load||!vehicle(r).arm||near(r,pickup(w.landers[work.index]))>.08))return
 if(work.pod!=null&&!work.p){
  const p=findPod(w,work.pod)
  if(!p||!podOnGround(p)||near(r,p)>pickupReach){
   delete r.loading;r.watts=60
   return event(w,'podMissing')
  }
  const error=turn(r.a,Math.atan2(p.y-r.y,p.x-r.x))
  const step=driveRates(w,vehicle(r)).yaw*powerShare*DT
  r.a+=clamp(error,-step,step)
  if(Math.abs(error)>step)return
 }
 work.p+=powerShare*DT/(PLANT.grip*armTime(w)*(work.lifts||1))
 if(work.p<1-1e-12)return
 if(work.pod!=null){
  delete r.loading
  const p=findPod(w,work.pod)
  if(!p||!podOnGround(p)||r.load||near(r,p)>pickupReach||!vehicle(r).arm||podMass(p)>vehicle(r).cap){
   r.watts=60
   return event(w,'podMissing')
  }
  p.truck=w.rovers.indexOf(r)
  r.freight={pod:p.id}
  r.load=podMass(p)
 }else{
  const l=w.landers[work.index]
  const {items,mass}=freightBatch(l.items,vehicle(r).cap)
  if(assisted(items)){
   if(crateLifts(items,mass)!==work.lifts)return
   r.loadedAt=w.t
  }
  delete r.loading
  if(!mass)return
  for(const [key,n] of Object.entries(items))l.items[key]-=n
  r.freight=items;r.load=mass
 }
 if(dockInUse(w,r)){
  r.waitDock=work.pod!=null?{pod:work.pod}:{index:work.index};r.watts=60
  return
 }
 returnFreight(w,r)
}
// The hoist exit remains occupied while another vehicle has the plug.
// A permanently parked vehicle still requires an operator to move it.
function dockInUse(w,r){
 return w.rovers.some(o=>o!==r&&near(o,dock)<chassis+.75)
}
// Keep the suspended instruction, load and hoist reservation aboard. A wait
// never moves the vehicle or finishes a job. Resume at the interrupted fix.
function manageCharge(w,r,i){
 if(r.goal?.scan||r.serviced||r.remote||r.hold||r.ramp||r.installing||r.unloading||r.loading||r.service&&r.service!=='haul')return
 const teaching=w.teaching?.run?.i===i
 const job=teaching||r.quarry||r.haul||r.freight||r.goal?.id===-4||(!w.fieldControl&&(i?!r.standby:w.aiAuto))
 const parked=!awake(r)&&!r.operation&&w.camera!==i&&!docked(r)
 if(r.coldBoard||!r.retreat&&(!job&&!parked||!r.kwh||r.recharging||r.stalled||!scheduled(w,'rover'+i)))return
 if(r.retreat){
  const s=r.pausedTrip
  if(r.goal||r.w||r.v||movingTool(r)||r.stalled)return
  const waiting=s.waitDock||r.waitDock
  const open=waiting&&!dockInUse(w,r)&&r.kwh>0
  if(r.retreat!=='resume'&&r.autoCharge&&!open&&r.kwh<.8*capacity(r)){
   if(r.retreat!=='wait'){r.retreat='wait';r.watts=60;w.span=null}
   return
  }
  // Return to the last cutting position before lowering the blade. A
  // recorded path also has to restart at its interrupted point.
  if((s.dig||s.lowered||s.goal?.fixedPath)&&near(r,s)>.08){
   r.retreat='resume'
   go(w,r,{x:s.x,y:s.y,id:-5})
   if(!r.path)stalled(w,r)
   return
  }
  delete r.retreat;delete r.pausedTrip
  if(s.waitDock)r.waitDock=s.waitDock
  if(s.goal){
   go(w,r,s.goal,s.goal.fixedPath?s.path:plan(w,r,s.goal))
   if(!r.path)stalled(w,r)
  }
  if(s.dig){r.dig=s.dig;if(s.stroke!=null)r.stroke=s.stroke}
  if(s.lowered)r.lowered=true
  w.span=null;return
 }
 if(r.goal?.id===-1&&!dockInUse(w,r))return
 if(r.kwh>.2*capacity(r)){
  if(!r.goal||!r.path||r.kwh>=.8*capacity(r))return
  if(!estimatePath(w,r,[r,...r.path,r.goal]).short)return
 }
 const free=!dockInUse(w,r),home=free&&plan(w,r,dock)
 let dest,path
 if(home&&near(r,dock)>1&&estimatePath(w,r,[r,...home,dock]).out<1000*r.kwh){
  dest=dock;path=home
 }else if(near(r,dock)>1.12&&vehicle(r).panels&&roverSolar(w,r,w.sun)<60){
  // Compare reachable 2/5/10 m sample rings. Only positive, useful
  // sunlight qualifies. A shaded receiver can wait for the next dawn.
  let best=60
  for(const radius of [2,5,10]){
   for(let k=0;k<8;k++){
    const a=k*Math.PI/4,x=r.x+radius*Math.cos(a),y=r.y+radius*Math.sin(a)
    if(!surveyed(x,y)||landerWall(x,y))continue
    const watts=roverSolar(w,{x,y,a,spec:r.spec,dust:r.dust},w.sun)
    if(watts<=best)continue
    const p=plan(w,r,{x,y})
    if(!p||estimatePath(w,r,[r,...p,{x,y}]).out>=1000*r.kwh)continue
    dest={x,y};best=watts;path=p
   }
   if(dest)break
  }
 }
 r.pausedTrip={x:r.x,y:r.y,goal:r.goal,dig:r.dig,stroke:r.stroke,lowered:!!r.lowered}
 if(r.goal?.fixedPath)r.pausedTrip.path=r.path
 delete r.stroke
 if(r.waitDock&&dest){r.pausedTrip.waitDock=r.waitDock;delete r.waitDock}
 r.lowered=false
 r.retreat=dest===dock?'dock':dest?'sun':r.v||r.w||movingTool(r)?'brake':'wait'
 if(dest)go(w,r,{...dest,id:-5},path)
 else{r.goal=r.path=null;r.dig=0;r.watts=60}
 w.span=null
}
function returnFreight(w,r){
 delete r.waitDock
 go(w,r,{...dock,id:-1})
 if(!r.path)stalled(w,r)
}
function canReceive(w,r){
 return near(r,dock)<=1.12&&available(w,'core')&&
  (r.deck||vehicle(r).arm&&r.load<=vehicle(r).cap)&&crateLifts(r.freight,r.load)>0
}
// The arm of the base also reaches a deck or a net that has been set down
// beside the dock. It takes one crate at a time and seats complete kits.
function receiveDecks(w,dt){
 for(const p of [...w.pallets]){
  if(!freightDeck(w,p)||near(p,dock)>receivingReach||w.tip||w.grid<=0)continue
  p.arm=(p.arm||0)+dt*Math.min(1,w.grid)
  const each=(PLANT.place+PLANT.grip)*armTime(w)
  while(p.arm>=each){
   const {items,mass}=freightBatch(p.items,300)
   if(!mass)break
   const crate={x:dock.x,y:dock.y,freight:items,load:mass,spec:w.rovers[0]?.spec,deck:true}
   if(assisted(items)&&!canReceive(w,crate)){p.arm=0;break}
   const duration=each*(assisted(items)?crateLifts(items,mass):1)
   if(p.arm<duration)break
   p.arm-=duration
   for(const [k,n] of Object.entries(items))p.items[k]-=n
   emptyBin(w,crate,0)
   for(const k of crate.installing||[])seatKit(w,k)
  }
  if(!freightDeck(w,p)){
   delete p.arm;w.span=null
   if(p.kind==='net')w.pallets.splice(w.pallets.indexOf(p),1)
  }
 }
}
function seatKit(w,k){
 if(!fitModule(w,k))return false
 if(k==='builder'&&w.equipment.builder>=2){
  const c=sidings(w).at(-1)
  if(!c)return false
  c.berth=w.equipment.builder
 }
 w.unpacked[k]--
 w.equipment[k]++
 receiveChip(w,k)
 if(k==='parts')w.spares+=freight.parts.mass
 if(k==='starter')w.cells.push(starter())
 w.rev++;event(w,'installed')
 return true
}
// The delivery vehicle's arm seats pre-built hardware in a deck socket.
// Heavy machinery remains supported on its skids under the dock hoist.
// It cannot operate while parked without power or away from the dock.
function fitHardware(w,r,powerShare){
 r.watts=60+vehicle(r).pmax
 if(near(r,dock)>1.12)return
 const k=r.installing[0]
 if(skidModule(k)&&(!canFitModule(w,k)||!vehicle(r).arm||!available(w,'core')))return
 r.fitTime+=powerShare*DT/armTime(w)
 if(r.fitTime<PLANT.place-1e-12)return
 if(!seatKit(w,k))return
 r.installing.shift()
 if(r.installing.length)r.fitTime=0
 else{
  delete r.installing;delete r.fitTime;r.watts=60
  if(r.autoCharge&&w.realism?.battery&&(r!==w.rovers[0]||w.aiAuto||r.returned))r.recharging=true
  delete r.returned
 }
}
const turn=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a))

// A northbound pass. The bucket's edge is 0.88 m forward and 0.11 m
// starboard of the centre. Approach with the blade raised and turn in place.
const REACH=.88,OFFSET=.11
function approach(w,r,g){
 Object.assign(g,strip(g,vehicle(r).scoop),{phase:'approach',cut:0})
 if(g.span<=0)return 'graded'
 const goal={x:g.center-OFFSET,y:g.first/SCALE-REACH-.15,id:-3},path=plan(w,r,goal)
 if(!path)return 'blocked'
 go(w,r,goal,path);r.grade=g;g.row=g.first
 g.check={x:r.x,y:r.y,t:w.t}
 return ''
}
export function grade(w,i,{x,y,width,height,z}){
 if(w.tip)return 'down'
 if(!available(w,'rover'+i))return 'failed'
 const r=w.rovers[i]
 if(!vehicle(r).width)return 'missing'
 if(r?.remote||r?.unloading)return 'busy'
 if(r&&(r.service||r.serviced||r.tools||r.freight||r.loading||r.installing||r.ramp||r.goal?.id===-4))return 'busy'
 if(!r||![x,y,width,height,z].every(Number.isFinite)||width<1/SCALE||height<1/SCALE||
    [-1,1].some(a=>[-1,1].some(b=>!surveyed(x+a*width/2,y+b*height/2)))||
    x-width/2<.4&&x+width/2> -2.2&&y+height/2> -3.4&&y-height/2<3.4||
    x-width/2<.75&&x+width/2> -8.8&&y+height/2> -1.2&&y-height/2<3.4)return 'range'
 if(podBlocked(w,x,y,0,width/2,height/2))return 'blocked'
 return approach(w,r,{x,y,width,height,z,pass:0})
}
// Limit cut depth by drawable thrust at the scoop feed rate. For a light cut
// solve for just enough rim speed to hold that rate against the actual drag.
function bladeDrive(w,g,n,W,gradeForce,vmax,soil,spec){
 const {D,b,scoop}=spec,speed=Math.min(driveRates(w,spec).blade,vmax)
 const depth=depthNeeded(w,g)
 g.edge=g.z+depth
 if(!speed){g.cut=0;return {force:0,rim:0}}
 let lo=0,hi=vmax>=.15?1-speed/vmax:(vmax-speed)/.15
 const wheel=P.wheel(W,hi,D,b,soil),resistance=n*wheel.Rc+gradeForce
 const available=n*wheel.H-resistance
 g.cut=Math.min(depth,scoop.d,P.cutDepth(available,scoop.w))
 g.edge-=g.cut
 const force=P.blade(g.cut,scoop.w)
 for(let i=0;i<10;i++){
  const slip=(lo+hi)/2
  if(n*P.wheel(W,slip,D,b,soil).H<force+resistance)lo=slip
  else hi=slip
 }
 return {force,rim:rimAtSlip(speed,hi)}
}
function stallReport(w,r,detail='route',obstacle){
 if(detail==='route'&&r.stalled?.x!=null){
  const blocked=routeObstacles(w,r,footprint,landedGuest(w)).find(o=>near(o.p,r.stalled)<=o.radius)
  if(blocked){detail=blocked.kind;obstacle=blocked.index}
 }
 const e=record(w,'stalled','rover'+w.rovers.indexOf(r),detail)
 e.x=r.x;e.y=r.y
 if(obstacle>=0)e.obstacle=obstacle
}
function idleDrive(w,r){
 r.v=r.w=r.pull=0;r.watts=60
 if(w.fieldControl)r.motor=false
}
function stopTrip(w,r){
 if(r.service||!r.v){
  idleDrive(w,r)
 }
 r.stalled=r.goal||true
 r.goal=r.path=r.grade=null
}
function stalled(w,r,cause,obstacle){
 stopTrip(w,r)
 stallReport(w,r,cause,obstacle)
}
function roverLook(w,r,i,forward){
 const first=!w.mapping
 look(w,{x:r.x,y:r.y,height:1.4,detail:.05,rays:72,by:-(i+1),forward,range:forward?3:Infinity})
 if(first)restoreMapping(w)
}
function rockStop(w,r,i,speed){
 const d=r.goal
 idleDrive(w,r)
 if(!r.rockStep)stallReport(w,r,'rock')
 if(!d){
  if(!r.rockStep){
   r.rockStep=abs(speed)*DT
   const sign=Math.sign(speed)
   if(vehicle(r).camera)roverLook(w,r,i,{x:sign*Math.cos(r.a),y:sign*Math.sin(r.a)})
  }
  r.stalled??=true
  r.path=r.grade=null
  return
 }
 // Only net progress towards the order can reset the limit. A loop
 // around the same boulder must not earn another twelve retries.
 const left=near(r,d)
 if(!d.detour||left<=d.detour.left-5)d.detour={left,tries:0}
 if(d.detour.tries>=12||!vehicle(r).camera)return stopTrip(w,r)
 d.scan=60*30
}
function scanStep(w,r,i){
 const d=r.goal
 // Count powered ticks, including across a save or a scheduled outage.
 if(--d.scan)return
 delete d.scan
 roverLook(w,r,i)
 d.detour.tries++
 const path=!d.fixedPath&&!r.lowered&&plan(w,r,d)
 if(!path)return stopTrip(w,r)
 d.tight=true
 go(w,r,d,path)
}
// The arm can finish a stroke just as the next access point closes.
// Release its power demand and publish the same incident as a road stop.
function armEvent(w,type){
 if(type!=='stalled')return event(w,type)
 const r=lead(w)
 idleDrive(w,r)
 stallReport(w,r)
}
// The operator can back a loaded truck clear without unloading or
// cancelling the reserved arm. Keep the destination until explicit retry.
export const steerStalled=r=>!!(r?.stalled?.id&&(!r.service||r.service==='line'||r.service==='haul')&&!r.retreat)
function contactName(w,x,y){
 if(podBlocked(w,x,y,townClearance))return 'pod'
 if(workBlocked(w,x,y,townClearance))return 'site'
 if(driverFootprint(w,x,y,townClearance))return 'driver'
 if(yardBlocked(w,x,y,townClearance))return 'yard'
 if(buildingBlocked(w,x,y)||w.habitats?.some(h=>abs(h.x-x)<1+townClearance&&abs(h.y-y)<1+townClearance))return 'building'
 return 'bridge'
}
export function retry(w,vehicle=null){
 for(const [i,r] of w.rovers.entries())if(r.stalled&&(vehicle==null||vehicle===i)){
  if(r.stalled===true||r.stalled.id===-4&&r.stalled.pod==null)delete r.stalled
  else if(i===leadIndex(w)&&r.stalled.id===-5&&w.lineWork?.town&&
          ['unload','resumeDig','resumeSite','setRig','form','pickupRig','storeRig'].includes(w.lineWork.phase)){
   // A parked vehicle or an excavated rut can close just one approach.
   // Re-survey all reachable sides before giving up on a loaded trip.
   const dest=['form','pickupRig','storeRig'].includes(w.lineWork.phase)?w.workshop:w.lineWork.bays[0]
   const p=dest&&townStand(w,dest,point=>plan(w,r,{...point,id:-5}))
   if(p)go(w,r,{...r.stalled,...p})
  }
  else go(w,r,r.stalled)
 }
}
function scoop(w,r,s,dm,radius){
 const area=PLANT.site/(P.SOIL.rho*ROVER.scoop.d)
 const top=-terrainDelta(s.x,s.y,w)
 excavate(w,s,dm,radius??Math.sqrt(area/(Math.PI/2-2/Math.PI)))
 const ore=cutOre(w,s.x,s.y,top,-terrainDelta(s.x,s.y,w))
 const ice=dm*(s.ice||0)
 r.ore=mixOre(r.load-(r.ice||0),r.ore,dm-ice,ore)
 r.fe=mixOre(r.load-(r.ice||0),r.fe,dm-ice,cutOre(w,s.x,s.y,top,-terrainDelta(s.x,s.y,w),'fe'))
 if(ice)r.ice=(r.ice||0)+ice
 const hx=Math.cos(r.a),hy=Math.sin(r.a)
 bladeDust(w,r,pose(w),dm,r.x+hx*REACH+hy*OFFSET,r.y+hy*REACH-hx*OFFSET)
 r.load+=dm;s.m-=dm
}
function finishDig(w,r,s,auto){
 if(s&&s.m<=0){
  const patch=w.terrain.spent.find(a=>near(a,s)<.01)
  if(patch)patch.layers++
  else w.terrain.spent.push({x:s.x,y:s.y,layers:1})
  w.sites.splice(w.sites.indexOf(s),1)
 }
 delete r.stroke
 r.dig=0;r.grip=1
 if(!auto)event(w,'pickup')
}
export function diggingRate(r,soil){
 const {wheels,D,b,scoop,pmax}=vehicle(r)
 if(!scoop.w)return 0
 const hold=wheels*P.wheel((vehicleMass(r)+r.load)*G/wheels,1,D,b,soil).H
 return scoopRate(hold,P.blade(scoop.d,scoop.w),Math.min(TOOL_WATTS,pmax),G)
}
function toolOrder(w,i,action){
 const r=w.rovers[i]
 if(!r||!Number.isInteger(i))return 'missing'
 if(!available(w,'rover'+i))return 'failed'
 if(r.remote||r.hold||r.service||r.serviced||r.ramp||r.loading||r.unloading||r.installing||r.grade||r.dig||
   r.tools||r.waitDock||r.freight||r.aligning||r.goal&&r.goal.id!==-2||!i&&w.aiAuto)return 'busy'
 if(action==='down'&&!vehicle(r).width)return 'missing'
 if(action==='down'||action==='up'){
  r.lowered=action==='down'
  r.lift??=0
 }else if(action==='align'||action==='dump'){
  if(r.lowered||r.lift||r.goal||abs(r.v)>.04||abs(r.w)>.04)return 'busy'
  if(action==='align')r.aligning=true
  else{
   if(!r.load)return 'missing'
   if(onDeck(r.x,r.y,w))return 'blocked'
   tipTray(r)
   r.unloading=PLANT.place*armTime(w)
  }
  r.v=r.w=r.pull=0
 }else return 'invalid'
 delete r.recharging
 if(movingTool(r))r.watts=60+(r.tipping?vehicle(r).pmax:TOOL_WATTS)
 w.span=null
 return ''
}
function endCut(w,r,i){
 delete r.operation
 r.lowered=false
 teachInput(w,i,'up')
}
function operate(w,i,action){
 const r=w.rovers[i]
 if(!r)return 'missing'
 if(r.operation==='cut'&&action==='cut'){
  endCut(w,r,i);w.span=null;return ''
 }
 if(action!=='unload'&&action!=='cut')return 'invalid'
 if(action==='unload'&&(!r.load||!w.equipment.sieve)||action==='cut'&&r.load>=vehicle(r).cap)return 'missing'
 if(r.operation&&r.operation!=='cut'||r.quarry)return 'busy'
 const op=action==='cut'?'down':'up'
 const issue=toolOrder(w,i,op)
 if(issue)return issue
 if(op==='down'||r.lift)teachInput(w,i,op)
 r.operation=action==='cut'?'cut':'approach'
 r.goal=r.path=null
 delete r.stalled
 return ''
}
// One 1/30 s step of rover r, which is number i. powerShare is the share of its
// power that arrives, 0..1. bus is the result of rates().
// In order: timed handling that needs no wheels, the job in hand, steering (by
// hand or along the path), the bucket, forces on the wheels, the move with its
// collisions, then tracks and dust, and last the check for being stuck.
// Hot: runs for every rover on every tick while anything moves.
function drive(w,r,i,keys,powerShare,bus){
 // This rover's own size and tools. ROVER of power.mjs is the standard one.
 const spec=vehicle(r)
 if(r.cutDepth)r.cutDepth=0
 if(w.fieldControl){r.motor=false;r.sliding=false}
 powerShare*=1-(r.damage||0)
 const speeds=driveRates(r.remote?{realism:{drive:true}}:w,spec)
 if(r.suspended){
  if(r.goal)r.check={x:r.x,y:r.y,t:w.t}
  if(r.grade)r.grade.check={x:r.x,y:r.y,t:w.t}
  delete r.suspended
 }
 w.terrain??=terrainState()
 if(r.hold>0){r.hold=Math.max(0,r.hold-DT);if(r.goal)r.check.t=w.t;return} // still on the hoist
 if(r.ramp)return rollOff(w,r,powerShare)
 if(r.waitDock||r.retreat==='wait')return
 if(r.loading)return loadFreight(w,r,powerShare)
 if(r.installing)return fitHardware(w,r,powerShare)
 if(r.operation==='cut'&&r.load>=vehicle(r).cap)endCut(w,r,i)
 if(r.operation==='approach'&&!movingTool(r)&&!r.goal&&!r.v&&!r.w){
  if(!target(w,i,'point',null,dock)){
   delete r.operation;event(w,'blocked')
  }else r.operation='park'
 }
 if(r.operation==='park'&&!r.goal){
  if(r.stalled||near(r,dock)>.08){delete r.operation;return}
  if(!r.v&&!r.w&&!toolOrder(w,i,'align')){
   r.operation='align';teachInput(w,i,'align')
  }
 }
 if(r.operation==='align'&&!r.aligning){
  delete r.operation
  if(!toolOrder(w,i,'dump')){teachInput(w,i,'dump');return}
  event(w,'blocked')
 }
 if(r.aligning){
  const err=turn(r.a,-Math.PI/2),delta=speeds.yaw*powerShare*DT
  r.a+=clamp(err,-delta,delta)
  r.watts=60+TOOL_WATTS
  if(abs(err)<=delta){delete r.aligning;r.watts=60}
  return
 }
 if(movingTool(r)&&!r.remote){
  const delta=DT*powerShare/liftTime(w)
  r.lift=clamp(r.lift+(r.lowered?delta:-delta))
  r.watts=60+TOOL_WATTS
  if(!r.goal&&!r.v&&!r.w&&!keys[0]&&!keys[1]){
   if(!movingTool(r))r.watts=60
   return
  }
 }
 const recovery=steerStalled(r)
 // Leave the arm idle even if the operator releases the keys at the site.
 const service=recovery?null:r.service
 if(r.retreat){
  if(!r.goal&&r.retreat!=='brake')return
 }else if(service==='maintenance'){
  if(!r.goal)return
 }else if(service==='haul'){
  if(!r.goal&&!r.dig)return collect(w,r,i,DT*powerShare,go,plan,event)
 }else if(service==='line'){
  if(!r.goal&&!scheduled(w,'builder'+w.lineWork.who)){r.watts=60;return}
  if(!r.goal)return (w.lineWork.park?parkArm:w.lineWork.town?townArm:lineArm)(w,r,DT*powerShare,sendService,armEvent)
  if(w.lineWork.park)parkCable(w,r)
 }else if(service==='filler'){
  if(!r.goal){r.watts=60;return}
 }else if(service==='tower'){
  if(!r.goal)return towerArm(w,r,DT*powerShare,sendService,armEvent)
  if(payTowerCable(w,r)===false){r.v=r.w=r.pull=0;r.watts=60;return stalled(w,r)}
 }else if(service){
  const nuclear=service==='reactor'
  if(!r.goal)return (nuclear?reactorArm:serviceArm)(w,r,DT*powerShare,sendService,armEvent)
  if((nuclear?payCable:payOut)(w,r)===false){
   r.v=r.w=r.pull=0;r.watts=60
   return stalled(w,r)
  }
 }
 let [kx,ky]=i!==(keys[2]||0)||service||r.remote?[0,0]:keys
 // Automatic cutting is a forward command on the same wheel controller.
 // The blade travels first. The operator can still steer during a pass.
 if(r.operation==='cut'&&r.lift===1&&!kx&&!ky&&!r.goal){
  // Count powered attempts only. A scheduled shutdown can last many
  // slow intervals and must not be mistaken for impenetrable soil.
  if(r.fieldTask?.cut)r.fieldTask.dry++
  kx=Math.cos(r.a);ky=Math.sin(r.a)
 }
 const rough=w.terrain.rough
 const auto=!recovery&&!r.retreat&&(!!r.haul||(w.fieldControl?!!r.quarry:i?!r.standby||r.load>0:w.aiAuto)||r.goal?.id===-4||!!r.freight),manual=!r.retreat&&!auto&&Math.hypot(kx,ky)>0
 if(manual){if(r.operation!=='cut')delete r.operation;r.goal=r.path=r.grade=null;r.dig=0;if(!recovery)delete r.stalled;delete r.stroke;delete r.recharging}
 if(auto&&!r.stalled&&!r.goal&&!r.dig&&!r.grade&&!target(w,i,r.load?'dock':'rock'))stalled(w,r)
 let tx=kx,ty=ky,throttle=manual?Math.min(1,Math.hypot(kx,ky)):0,toolWatts=movingTool(r)?TOOL_WATTS:0
 const d=r.goal,g=r.grade
 if(rough&&d?.scan)return scanStep(w,r,i)
 if(d&&!r.dig){
  const len=near(r,d)
  const precise=g||d.id===-4||d.id===-5||d.id===-2&&w.fieldControl
  if(len<(precise?.08:d.id===-1?.75:.67)){
   // Brake, then act once the rover has stopped.
   if(abs(r.v)<(precise?.04:.12)){
    r.goal=r.path=null
    if(d.id===-5||d.id===-2&&w.fieldControl){r.w=r.v=r.pull=0;if(d.id===-2)r.watts=60+toolWatts;return}
    if(g)g.phase='align'
    else if(d.id===-4){
     r.loading=d.pod!=null?{pod:d.pod,p:0}:{index:d.index,p:0}
     r.w=r.v=r.pull=0;r.watts=60+vehicle(r).pmax
     return
    }
    else if(d.id===-1){
     deposit(w,i)
     if(r.installing||r.unloading)return
    }
    else if(d.id>0&&w.sites.some(s=>s.id===d.id&&s.m>0)&&r.load<vehicle(r).cap-.5)r.dig=d.id
   }
  }else{
   // While another rover is digging, replan at most once per grid-cell
   // transit at the maximum rim speed. New orders always plan immediately.
   if(!d.fixedPath&&!r.lowered&&r.routeRev!==w.terrain.rev&&w.t-(r.planned??0)>=GS/speeds.vmax){
    r.path=plan(w,r,d);r.routeRev=w.terrain.rev;r.planned=w.t
   }
   if(!r.path)return stalled(w,r)
   // A clear grid edge can still clip the wall if the controller skips
   // its corner early. At a tight corner follow the node to wheel radius,
   // as on a deck, using the same footprint as the collision check.
   const capture=rough?.12:.55
   while(r.path?.length){
    const turn=r.path[0],gap=near(r,turn)
    if(gap>=capture||gap>=spec.D/2&&(d.tight||townBlocked(w,turn.x,turn.y,townClearance+capture)))break
    if(r.path.shift().via)d.passed=true
   }
   const p=r.path?.length?r.path[0]:d
   tx=p.x-r.x;ty=(d.tight&&p.y===-2&&p.x> -8.8&&p.x<.75?-2.04:p.y)-r.y
   throttle=precise?clamp((len-.02)*.65,.105,len>3&&(Math.abs(d.y)>26||Math.abs(d.x)>26)?1:.55):clamp((len-.35)*.9,.22,1)
   if((d.tight||rough)&&p!==d)throttle=Math.min(throttle,clamp(near(r,p)*.9,.22,1))
   // Limit cruise speed before braking for a corner. Halving the
   // minimum approach speed too can strand a rover on loose sand.
   if(rough&&!routeKnownAt(w,r.x,r.y))throttle=w.realism?.drive?.5:Math.max(.105,throttle/2)
   else if(w.realism?.drive)throttle=Math.max(rough?.8:.5,throttle)
  }
 }
 if(r.dig){
  // Static scoop cycles, traction at full slip. The arm draws from the bus.
  const s=w.sites.find(s=>s.id===r.dig),c=spec.scoop
  if(!s||s.m<=0||r.load>=vehicle(r).cap-1e-6){
   finishDig(w,r,s,auto)
  }else if(w.realism?.excavate){
   // Stationary scoops use power-integrated strokes, with one terrain
   // change per bucket. The next interval starts from a braked vehicle.
   r.stroke=0;r.grip=r.w=r.v=r.pull=0;r.watts=60+Math.min(TOOL_WATTS,vehicle(r).pmax)
   return
  }else{
   const soil=rough?roverSoil(w,r):P.SOIL
   const hold=spec.wheels*P.wheel((vehicleMass(r)+r.load)*G/spec.wheels,1,spec.D,spec.b,soil).H
   const force=P.blade(c.d,c.w),speed=c.v*Math.min(1,hold/force)*powerShare
   const dm=Math.min(c.w*c.d*speed*P.SOIL.rho*DT,s.m,vehicle(r).cap-r.load)
   scoop(w,r,s,dm)
   toolWatts=force*speed/.8
   r.grip=r.grip>DT?r.grip-DT:1
  }
 }else r.grip=Math.max(0,r.grip-DT)
 if(r.remote){
  const action=pilotDrive(w,r,powerShare,bus,scoop)
  if(!action)return
  throttle=action.throttle
  toolWatts=action.watts
  r.a+=action.turn*speeds.yaw*powerShare*DT
 }else if(throttle){
  const err=turn(r.a+(inductive(r.machine)?readPosition(r.machine,w.temp).rad:0),Math.atan2(ty,tx))
  r.a+=clamp(err,-speeds.yaw*DT,speeds.yaw*DT);throttle*=Math.max(0,Math.cos(err))**2
  // After a stop there may be only millimetres of room to turn.
  if(d?.detour&&!r.v&&abs(err)>speeds.yaw*DT)throttle=0
 }
 if(g&&g.phase!=='approach'){
  const err=turn(r.a,Math.atan2(1,g.center-OFFSET-r.x))
  r.a+=clamp(err,-speeds.yaw*DT,speeds.yaw*DT)
  if(abs(err)<=speeds.yaw*DT)g.phase='push'
 }
 // Longitudinal dynamics: wheel thrust from slip, compaction resistance and the weight component on the grade.
 const m=vehicleMass(r)+r.load,hx=Math.cos(r.a),hy=Math.sin(r.a),n=spec.wheels
 const th=Math.atan((deckGround(r.x+hx*.3,r.y+hy*.3,w)-deckGround(r.x-hx*.3,r.y-hy*.3,w))/.6)
 const W=m*G*Math.cos(th)/n,gradeForce=m*G*Math.sin(th)
 const eta=r.machine?.efficiency||.8
 const vmax=Math.min(speeds.vmax,eta*vehicle(r).pmax/Math.max(60,abs(r.pull)))*powerShare
 const pavedDeck=onDeck(r.x,r.y,w)
 const soil=roverSoil(w,r,pavedDeck)
 const drag=friction(w,'rover'+i)
 const cutting=g?.phase==='push',blade=cutting?bladeDrive(w,g,n,W,gradeForce,vmax,soil,spec):null
 const edgeX=r.x+hx*REACH+hy*OFFSET,edgeY=r.y+hy*REACH-hx*OFFSET
 const digging=r.lowered&&r.lift===1&&!r.remote&&!r.service&&!r.dig&&!g&&throttle>0&&powerShare>0&&
  !pavedDeck&&!onDeck(edgeX,edgeY,w)&&!paved(w,edgeX,edgeY)
 const edge=digging?bladeContact(w,r,[W,gradeForce,soil,throttle*vmax,throttle*speeds.blade*powerShare,drag]):null
 const depth=edge?.depth||0
 const kgps=depth?(w.realism.excavate?diggingRate(r,rough?soil:P.SOIL):spec.scoop.w*spec.scoop.d*spec.scoop.v*P.SOIL.rho)*powerShare:0
 const rim=cutting?blade.rim:throttle*vmax
 r.w+=clamp(rim-r.w,-3*DT,2*DT)
 r.slip=clamp((r.w-r.v)/Math.max(abs(r.w),abs(r.v),.15),-1,1)
 const c=P.wheel(W,r.slip,spec.D,spec.b,soil)
 let F=n*c.H-gradeForce
 if(cutting)F-=r.v>0?blade.force:clamp(F,0,blade.force)
 if(depth){
  const force=edge.force
  F-=r.v>0?force:clamp(F,0,force)
  toolWatts=TOOL_WATTS
 }
 if(r.remote&&w.pilot.force)F-=r.v>0?w.pilot.force:clamp(F,0,w.pilot.force)
 const tow=r.towing!=null?towResistance(w,r):null
 const R=n*c.Rc*drag+(tow?.force||0)
 // The old zero-slip branch applied rolling drag alone even with the
 // wheels locked. At rest the ground can support static shear up to Hmax.
 const parked=w.fieldControl&&!rim&&!r.w&&abs(r.v)<.02
 if(parked&&holdsGrade(gradeForce,R,n,c.Hmax))r.v=0
 else if(abs(r.v)<.02&&abs(F)<=R&&abs(r.w)<.02)r.v=0
 else{
  const before=r.v
  r.v+=(F-Math.sign(r.v||F)*R)/(m+(tow?.m||0))*DT
  if(before*r.v<0&&(abs(r.w)<.02||depth&&abs(F)<=R))r.v=0
 }
 // The forward feed screw is geared to the bucket throughput. Its
 // governor cannot move the vehicle when there is no traction.
 if(depth)r.v=Math.min(r.v,kgps/(P.SOIL.rho*spec.scoop.w*depth))
 let x=r.x+hx*r.v*DT,y=r.y+hy*r.v*DT
 const impactSpeed=r.v,freeX=x,freeY=y
 // Against the hull, slide only along a free axis. Never project the
 // rover through a bay wall or replace an unknown point by a map edge.
 const oldX=r.x,oldY=r.y
 if(landerWall(x,y)||!surveyed(x,y)){
  if(!r.remote&&!landerWall(x,r.y)&&surveyed(x,r.y))y=r.y
  else if(!r.remote&&!landerWall(r.x,y)&&surveyed(r.x,y))x=r.x
  else{x=r.x;y=r.y;r.v=0}
 }
 const nextX=x,nextY=y
 const blocked=(o,radius)=>{
  if(!o||abs(nextX-o.x)>=radius||abs(nextY-o.y)>=radius)return false
  const d=Math.hypot(nextX-o.x,nextY-o.y)
  return d<radius&&d<near(r,o)
 }
 const walker=w.crew?.eva
 const contact=walker?.phase==='outside'&&blocked(walker,travelClearance.walker)&&Math.abs(walker.z-ground(nextX,nextY,w))<1.2
 if(contact&&!walker.unlimited){walker.collision=w.t;r.damage=1;record(w,'failure','rover'+i,'collision')}
 let struck
 const hitRail=w.lines?.length&&w.lines.find(l=>l.kind==='rail'&&l.ready&&(struck=l.carts.find(c=>blocked(railPosition(l,c.s),railClearance))))
 if(hitRail){
  if(hitRail.fault!=='collision')record(w,'failure','line'+hitRail.id,'collision')
  hitRail.fault='collision';hitRail.faultAt=struck.s;r.damage=1
 }
 const foundation=parkContact(w,nextX,nextY,.55,r)
 const heavy=w.heavy?.length&&heavyContact(w,nextX,nextY)
 if(heavy&&impactSpeed){
  r.damage=1
  if(heavySpec(heavy))failHeavy(w,heavy,'collision')
 }
 // Holding the control after a stop must not inch forward one restart
 // at a time. Keep the last step clear until the driver turns away.
 const pad=r.rockStep||0
 const hit=contact?'walker':hitRail?'rail':townBlocked(w,nextX,nextY)?'town':
  rough&&impactSpeed&&rockContact(w,r.x,r.y,nextX,nextY,roverSeparation(r,r)/2+pad,spec.D)?'rock':
  (w.rovers.length>1||w.mapping)&&roverContact(w,r,nextX,nextY)?'rover':blocked(w.fission,travelClearance.fission)?'fission':
  w.winter?.towers.some(t=>blocked(t,travelClearance.tower))?'tower':foundation?'park':
  w.landers.some(l=>blocked(l,footprint(l.tier)+travelClearance.lander))?'lander':
  blocked(landedGuest(w),travelClearance.guest)?'guest':w.debris.length&&!r.remote&&debrisBlocked(w,r,nextX,nextY)?'debris':''
 if(hit==='park'&&impactSpeed){
  const force=impactForce(m,impactSpeed)*Math.sign(impactSpeed)
  checkPark(w,foundation,force*hx,force*hy)
 }
 if(hit||r.remote&&impactSpeed&&pilotBlocked(w,r,nextX,nextY)||tow&&!pullTow(w,r,nextX,nextY,tow))r.v=0
 else{r.x=nextX;r.y=nextY}
 if(pad&&(r.x!==oldX||r.y!==oldY))delete r.rockStep
 if(depth){
  const travel=(r.x-oldX)*hx+(r.y-oldY)*hy
  if(travel>0)collectSweep(w,r,edge,travel)
 }
 if(r.remote){
  if(nextX!==freeX||nextY!==freeY)r.v=0
  if(!r.v&&impactSpeed)pilotContact(w,impactForce(m,impactSpeed))
  advancePlan(w.pilot,Math.hypot(r.x-oldX,r.y-oldY))
  if(w.pilot.stopped&&hit!=='rock'){r.watts=60;return}
 }
 if(hit==='rock')return rockStop(w,r,i,impactSpeed)
 if(w.fieldControl){
  r.motor=!!(rim&&r.w)
  r.sliding=!rim&&!r.w&&!!r.v&&r.v*gradeForce<0
 }
 r.pull=n*c.H;r.sink=c.z;r.watts=60+Math.max(0,r.pull*r.w)/eta+toolWatts*drag
 r.wheel+=r.w*DT/(spec.D/2)
 if(!pavedDeck&&(r.x!==oldX||r.y!==oldY))tread(w,r,W,c.L,spec.b)
 if(!pavedDeck&&r.slip&&r.w)wheelDust(w,r,pose(w),DT,spec)
 if(cutting&&r.y>oldY&&r.y+hy*REACH-hx*OFFSET>=g.row/SCALE){
  const kg=push(w,g,spec.scoop)
  bladeDust(w,r,pose(w),kg,g.center,g.row/SCALE)
  if(++g.row>=g.end){
   g.pass++
   const result=approach(w,r,g)
   if(result){r.grade=null;event(w,result)}
  }
 }
 // Report an impassable cut instead of spinning indefinitely on a crater rim.
 if(r.grade){
  if((cutting?r.y-g.check.y:near(r,g.check))>=1/SCALE)g.check={x:r.x,y:r.y,t:w.t}
  else if(w.t-g.check.t>Math.PI/speeds.yaw+spec.scoop.w/speeds.blade){
   r.goal=r.path=r.grade=null;event(w,'blocked')
  }
 }else if(r.goal){
  // Allow detours and turning. Detect both wheelspin and circling without
  // getting one terrain sample closer to the destination.
  // A construction trip may spend minutes following a crater rim away
  // from its ultimate destination. Test progress against the next bend.
  const waypoint=rough||w.fieldControl||w.lineWork?.park&&r.service==='line'
  const destination=waypoint&&r.path?.length?r.path[0]:r.path?.find(p=>p.via)||r.goal
  const progress=near(r.check,destination)-near(r,destination)
  const wall=nextX!==freeX||nextY!==freeY
  if(progress>=1/SCALE||depth&&progress>0)r.check={x:r.x,y:r.y,t:w.t}
  const stuck=w.t-r.check.t>2*(Math.PI/speeds.yaw+spec.scoop.w/speeds.blade)
  const retryable=!d.tight||r.check.t>r.planned
  if(stuck||contact||hitRail||(hit||wall&&!r.v)&&retryable){
   // One tight approach per position. Only fresh, measured progress
   // enables another attempt. A taught trace must keep its waypoints.
   const path=!contact&&!hitRail&&retryable&&!d.fixedPath&&!r.lowered&&plan(w,r,d)
   if(path){d.tight=true;go(w,r,d,path)}
   else{
    const reason=hit==='town'?contactName(w,x,y):hit||(wall?'wall':'terrain')
    const obstacle=hit==='rover'?w.rovers.findIndex(o=>o!==r&&blocked(o,roverSeparation(r,o))):
     hit==='lander'?w.landers.findIndex(l=>blocked(l,footprint(l.tier)+travelClearance.lander)):
     hit==='tower'?w.winter.towers.findIndex(t=>blocked(t,travelClearance.tower)):undefined
    stalled(w,r,reason,obstacle)
   }
  }
 }
}
export function nextKit(w){return kits.find(k=>!w.cells.some(c=>!c.factory&&role(c.k)===k))}
function repack(w,part){
 if(specs[part.k]?.lunar){
  w.metal.stock[part.k]=(w.metal.stock[part.k]||0)+1
  if(part.machine){
   const bin=w.metal.returns??={}
   ;(bin[part.k]??=[]).push({machine:part.machine})
  }
  if(tracker(part.k)){
   const bin=w.metal.returns??={}
   ;(bin[part.k]??=[]).push(condition(part))
  }
  return
 }
 if(!specs[part.k]?.imported)return
 w.cargo[part.k]++
 const stock=part.k==='film'?(w.rolledDust??=[]):(w.mirrorDust??=[])
 stock.push(part.damage?{plantDust:part.plantDust||null,damage:part.damage}:part.plantDust||null)
}
function refund(w,j){
 if(!j.fixed&&!j.salvage){
  w.feed+=j.cost;w.packedFeed+=j.packedFeed;w.cores+=j.core;w.spares+=j.spares;repack(w,j)
  returnMetal(w,j)
 }
}
export function retreat(w){
 const j=w.jobs[0]
 if(w.tip||!j?.stuck||j.phase!=='out'&&!(j.phase==='lock'&&j.fit?.jam))return 'blocked'
 for(const b of w.jobs.splice(1))refund(w,b)
 if(j.phase==='out')j.phase='back'
 j.stuck=false;j.retreat=true;w.span=null
 return ''
}
// The same tool-centre offset is used for the arm depiction and pickup range.
export function grasp(q){
 if(q.carriage!=null)return [0,.39]
 if(!q.k)return [0,q.h+.069]
 const seat={film:.184,block:.294,belt:.3245,coil:.624,fab:.7625,reactor:.7555,solar:.175}
 if(q.k==='pv'||q.k==='reflector')return [.39,.30]
 if(q.k==='insulation')return [0,.35]
 if(q.k==='mirror')return [.32,.30]
 return [q.k==='solar'?.265:0,(seat[q.k]??.735)+.056]
}
function withinReach(c,d,p){
 const [offset,grip]=grasp(d)
 return Math.hypot(p.x+offset-c.x,p.y-c.y,p.z-d.h+grip-(c.z+.017+.37))<=2*1.2
}
function returnMetal(w,c){
 if(c.metal)w.metal.stock[c.metal]++
 if(c.localTie)w.metal.stock[c.fiberTie?'brace':'tie']++
 else if(c.tie)w.ties++
}
export function partInfo(c){
 if(!c?.shape)return {}
 const {shape,axis,faces,overlaps,tie,cracked=false}=c
 return {shape,axis,faces,overlaps,tie,cracked,...(c.metal?{metal:c.metal}:{}),...(c.localTie?{localTie:true}:{}),...(c.fiberTie?{fiberTie:true}:{})}
}
// A remaining builder must actually reach the part, pick it up and bring it back.
export function salvage(w,id){
 if(w.tip)return 'down'
 if(w.maintenance?.active)return 'busy'
 if(w.jobs.length)return 'busy'
 const d=w.debris.find(p=>p.id===id&&p.landed)
 if(!d)return 'missing'
 const who=builderOrder(w).find(i=>activeBuilder(w,i))
 if(who==null)return 'blocked'
 const p=pose(w).local(d.x,d.y,d.z),spec=specs[d.k]
 let path=null
 for(const c of w.cells){
  if(!withinReach(c,d,p))continue
  const ids=route(w,c.id)
  if(ids&&(!path||ids.length<path.length))path=ids
 }
 if(!path)return 'range'
 w.jobs.push({...partInfo(d),salvage:id,who,id:path.at(-1),dir:0,path,dest:p,h:d.h,k:d.k,carriage:d.carriage??null,
  mass:fallenMass(d),cost:d.cost,core:spec?.core??0,packedFeed:d.packedFeed||0,
  p:1,phase:'out',q:0,s:0,v:0,a:0,len:0,fixed:false})
 return ''
}
function restock(w,j){
 w.feed+=j.cost;w.cores+=j.core;w.packedFeed+=j.packedFeed||0;w.spares+=spareMass(j.k);repack(w,j)
}
// A yard part on its way out is debited, and on its way back credited, on
// the same books as one that rides the base's rails.
export function issue(w,{k,takes}){
 w.cores-=takes.cores;w.spares-=takes.spares;w.ties-=takes.ties
 if(takes.cargo)w.cargo[k]--
 const rolled=k==='film'?w.rolledDust?.pop():null
 return {...(specs[k]?.lunar?w.metal.returns?.[k]?.pop():{}),...(Array.isArray(rolled)?{plantDust:rolled}:rolled)}
}
export function receive(w,part){
 restock(w,part)
 returnMetal(w,part)
}
function arrive(w,j){
 if(j.siding&&j.phase!=='park'){
  j.phase='park';j.s=0;j.v=0;j.q=0
  return
 }
 w.jobs.shift()
 if(j.retreat)refund(w,j)
 if(!j.salvage||!j.fixed)return
 if(j.carriage!=null)w.lost=w.lost.filter(i=>i!==j.carriage)
 else restock(w,j)
 returnMetal(w,j)
 event(w,j.reclaim?'reclaim':'salvage')
}
export function unseat(w,j){
 const c=cell(w,j.salvage===-1?0:j.salvage)
 if(!c||c.k!==j.k)return false
 if(j.k){
  if(c.machine){j.machine=c.machine;delete c.machine}
  if(tracker(j.k)){
   Object.assign(j,condition(c,w.health?.['cell'+c.id]))
   for(const k of conditionKeys)delete c[k]
  }
  if(c.plantDust)j.plantDust=c.plantDust
  if(c.damage)j.damage=c.damage
  delete w.policy['cell'+c.id]
  c.k='';delete c.slide;delete c.plantDust;delete c.damage;delete c.kelvin;delete c.devicePacked
 }else{
  const list=w.cells.filter(b=>b!==c)
  if(tree({...w,cells:list}).size!==list.length)return false
  if(c.dust)j.dust=c.dust
  w.cells=list
 }
 w.rev++
 return true
}
function build(w,dt){
 const j=w.jobs[0]
 if(!j||j.p<1)return
 if(j.who>=2&&!j.siding){
  const berth=parkedAt(w,j.who)
  j.siding=berth&&route(w,berth.id,true)
  if(!j.siding){j.stuck=true;return}
  j.phase='fetch'
  j.s=distances(track(w,j)).at(-1)
 }
 const speeds=railRates(w,PLANT)
 if(j.phase==='print'||j.phase==='grip'||j.phase==='lock')dt/=armTime(w)
 if(j.phase==='print'){j.phase='grip';j.q=0}
 const pts=track(w,j),at=distances(pts)
 j.len=at.at(-1)
 if(j.phase==='grip'){
  if(j.retreat){
   j.q=Math.max(0,j.q-dt)
   if(!j.q)arrive(w,j)
  }else if((j.q+=dt)>=PLANT.grip){j.phase='out';j.q=0}
 }
 else if(j.phase==='lock'){
  if(j.retreat){
   j.q=Math.max(0,j.q-dt)
   if(!j.q)j.phase='back'
   return
  }
  j.q+=dt
  if(j.fit?.jam&&j.q>=PLANT.place+j.fit.seat/2){
   j.q=PLANT.place+j.fit.seat/2
   if(!j.stuck)event(w,'jam')
   j.stuck=true
   return
  }
  const work=unroll(j)+(j.fit?.units||j.undo||0)
  if(!j.fixed&&j.q>=PLANT.place+work){
   if(j.reclaim){
    if(!unseat(w,j)){j.phase='back';j.q=0;event(w,'range');return}
   }else if(j.salvage){
    const d=w.debris.find(d=>d.id===j.salvage)
    if(!d?.landed||!withinReach(cell(w,j.id),d,pose(w).local(d.x,d.y,d.z))){
     j.phase='back';j.q=0;event(w,'range');return
    }
    if(d.dust)j.dust=d.dust
    if(d.machine)j.machine=d.machine
    if(tracker(j.k))Object.assign(j,condition(d))
    if(d.plantDust)j.plantDust=d.plantDust
    if(d.damage)j.damage=d.damage
    w.debris=w.debris.filter(d=>d.id!==j.salvage)
    for(const d of w.debris)delete d.rev // Removing a frame can release a part resting on it.
   }
   else{install(w,j,true);w.rev++;w.pulse=.48;event(w,j.k?'installed':'joined')}
   j.fixed=true
  }
  if(j.q>=PLANT.release+work){j.phase='back';j.q=0}
 }else{
  // Two-shoe pickup: at least one shoe must be on a live rail to drive the motors.
  const u=j.s-at[2];j.contacts=u<0?2:shoes(u-Math.floor(u)-.5,.074,.25)
  const out=j.phase==='out'||j.phase==='park'
  let k=1;while(k<pts.length-1&&at[k]<=j.s+(out?1e-6:-1e-6))k++
  const unit=i=>{const l=at[i]-at[i-1]||1;return [0,1,2].map(n=>(pts[i][n]-pts[i-1][n])/l)}
  const d=unit(k),up=vertical(pts[k-1],pts[k])
  // Flanged wheels cannot steer. At a corner the carriage stops and its jacks lower the
  // other wheel set onto the crossing rails. j.a is the axis of the set that carries it.
  if(!up){
   const want=Math.atan2(d[1],d[0]);let e=turn(j.a,want)
   if(Math.abs(e)>Math.PI/2)e=turn(j.a,want+Math.PI)
   if(Math.abs(e)>1e-4){if(j.contacts)j.a+=clamp(e,-speeds.swap*dt,speeds.swap*dt);return}
  }
  // Run to the next corner or the next change between rail and climbing face.
  let goal=out?j.len:0
  for(let i=out?k+1:k-1;out?i<pts.length:i>0;i+=out?1:-1){const n=unit(i);if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<.999){goal=at[out?i-1:i];break}}
  const mass=carriageMass(w,j.who)+(carrying(j)?payload(j):0),a=j.contacts?Math.min(PLANT.adhesion*G,PLANT.motor/mass):1e-3
  // Stop the leading axle at the joint, even on a long straight where cruise
  // would otherwise target the end of the whole run.
  let stop=false
  for(let i=k;out?i<pts.length:i>2;i+=out?1:-1){
   if(i<3||!railBlocked(w,pts[i-1],pts[i],mass))continue
   const edge=(at[i]+at[i-1])/2,limit=edge+(out?-1:1)*P.RAIL.half
   if(out?j.s>edge||limit>goal:j.s<edge||limit<goal)continue
   goal=out?Math.max(limit,j.s):Math.min(limit,j.s);stop=true;break
  }
  ;[j.s,j.v]=P.cruise(j.s,j.v,goal,j.contacts?up?speeds.climb:speeds.rail:0,a,dt)
  if(stop&&abs(j.s-goal)<1e-9){
   if(!j.stuck)event(w,'rail')
   j.stuck=true;j.v=0;return
  }
  j.stuck=false
  if(out&&j.s>=j.len-1e-9&&!j.v){
   if(j.phase==='park')arrive(w,j)
   else{j.phase='lock';j.q=0}
  }
  if(!out&&j.s<=1e-9&&!j.v){
   if(j.phase==='fetch'&&!j.retreat){j.phase=j.salvage?'out':'grip';j.q=0;j.s=0}
   else arrive(w,j)
  }
 }
}
// Detached objects keep their release velocity and attitude until first impact.
function drop(w,p,h,k='',velocity={},carriage=null,part=null){
 const key=k?'plantDust':'dust'
 if(k==='film'&&part?.z!=null)p=pose(w).point(part.x+(part.slide?.x||0),part.y+(part.slide?.y||0)+filmOffset(part),part.z)
 if(w.yard)p={...p,x:p.x+w.yard.x,y:p.y+w.yard.y,z:p.z+w.yard.z}
 w.debris.push({...p,...(h?partInfo(part):{}),h,k,carriage,id:w.uid++,cost:k?specs[k].print:h&&!part?.metal?ceramicMass(part?.shape||'frame',h):0,
  packedFeed:(k&&part?.z!=null?part.devicePacked:part?.packedFeed)||0,
  ...(part?.[key]?{[key]:part[key]}:{}),
  ...(k&&part?.damage?{damage:part.damage}:{}),
  ...(k&&part?.machine?{machine:part.machine}:{}),
  ...(carriage!=null?{carriageKg:carriageMass(w,carriage)}:{}),
  ...(tracker(k)?condition(part,part?.opticalHealth||w.health?.['cell'+part?.id]):{}),
  ...(part?.kelvin?{kelvin:part.kelvin}:{}),
  tip:w.tip?{x:0,y:0,z:0,nx:w.tip.nx,ny:w.tip.ny,angle:w.tip.angle}:null,
  vx:velocity.x||0,vy:velocity.y||0,vz:velocity.z||0,roll:w.roll,pitch:w.pitch,landed:false})
}
function fall(w){
 let changed=false
 const structural=w.realism.structure,deck=structural&&w.debris.length?pose(w):null
 // A piece can also come to rest on a yard, which has its own attitude.
 const seats=deck?w.cells.map(c=>[c,deck]):[]
 if(deck)for(const y of w.yards||[]){
  const body=yardPose(y)
  for(const c of y.cells)seats.push([c,body])
 }
 // Resolve a pile from bottom to top so lifting its base releases the
 // rest this tick, regardless of the order in which the pieces broke.
 const pieces=deck&&w.debris.length>1?[...w.debris].sort((a,b)=>(a.z-a.h)-(b.z-b.h)):w.debris
 for(const d of pieces){
  if(d.landed&&d.rev===w.terrain.rev&&d.support==null&&d.below==null)continue
  const prior=d.z-d.h
  d.x+=d.vx*DT;d.y+=d.vy*DT;d.z+=d.vz*DT-G*DT*DT/2;d.vz-=G*DT
  const body=pose(d)
  let stop=-Infinity,support,below,mount,resting=false
  for(const x of corners)for(const y of corners){
   const p=body.point(x,y,-d.h)
   stop=Math.max(stop,ground(d.x+p.x,d.y+p.y,w)-p.z)
  }
  for(const [c,body] of seats){
   const p=body.point(c.x,c.y,c.z+(c.k?.75:0))
   const same=d.landed&&d.below==null&&d.support===c.id&&d.mount===c.k
   if(Math.max(abs(p.x-d.x),abs(p.y-d.y))<.98&&(same||p.z<=prior+1e-6)&&p.z+d.h>stop){
    stop=p.z+d.h;support=c.id;mount=c.k;resting=same
   }
  }
  for(const f of pieces)if(f!==d&&f.landed&&(f.h||structural)){
   if(!structural){
    if(near(f,d)<.5&&f.z<=d.z-d.h+abs(d.vz)*DT+1e-6)stop=Math.max(stop,f.z+d.h)
    continue
   }
   const top=f.z+(f.h?0:.75),same=d.landed&&d.below===f.id
   if(Math.max(abs(f.x-d.x),abs(f.y-d.y))<.98&&(same||top<=prior+1e-6)&&top+d.h>stop){
    stop=top+d.h;support=f.support;below=f.id;mount=undefined;resting=same
   }
  }
  d.landed=resting||d.z<=stop+1e-9
  if(structural){
   if(d.support!==(d.landed?support:undefined))changed=true
   d.support=d.landed?support:undefined
   d.below=d.landed?below:undefined
   d.mount=d.landed?mount:undefined
  }
  if(d.landed){d.z=stop;d.vx=d.vy=d.vz=0;d.rev=w.terrain.rev}
 }
 return changed
}
function slide(w){
 const u=pose(w)
 const moved=new Set()
 let shifted=false
 for(const c of w.cells){
  if(!c.k||moved.has(c))continue
  const s=c.slide||{x:0,y:0,vx:0,vy:0}
  const [vx,vy]=P.slideSpeed(s.vx,s.vy,u.gx,u.gy,u.normal,FRICTION,DT)
  if(!vx&&!vy&&!s.vx&&!s.vy)continue
  shifted=true
  s.x+=(vx+s.vx)*DT/2;s.y+=(vy+s.vy)*DT/2;s.vx=vx;s.vy=vy;c.slide=s
  if(Math.max(abs(s.x),abs(s.y))<.5)continue
  const x=c.x+s.x,y=c.y+s.y
  const next=w.cells.find(b=>b!==c&&eq(b.z,c.z)&&Math.max(abs(b.x-x),abs(b.y-y))<=.5)
  if(next&&!next.k&&next.id){
   next.k=c.k;next.devicePacked=c.devicePacked||0;next.slide={x:x-next.x,y:y-next.y,vx,vy};moved.add(next)
   if(c.plantDust)next.plantDust=c.plantDust
   if(c.damage)next.damage=c.damage
   if(c.kelvin)next.kelvin=c.kelvin
   if(c.machine)next.machine=c.machine
   if(tracker(c.k)){
    for(const k of conditionKeys)if(c[k]!=null)next[k]=c[k]
    if(w.health?.['cell'+c.id])w.health['cell'+next.id]=w.health['cell'+c.id]
   }
   if(w.policy['cell'+c.id])w.policy['cell'+next.id]=w.policy['cell'+c.id]
  }else{
   const p=u.point(x,y,c.z),v=u.point(x+vx,y+vy,c.z)
   drop(w,p,0,c.k,{x:v.x-p.x,y:v.y-p.y,z:v.z-p.z},null,c)
  }
  delete w.policy['cell'+c.id]
  if(tracker(c.k))for(const k of conditionKeys)delete c[k]
  delete c.machine
  c.k='';delete c.devicePacked;delete c.slide;delete c.plantDust;delete c.damage;delete c.kelvin;w.rev++;event(w,'slip')
 }
 return shifted
}
function fracture(w,joint,critical){
 const j=w.jobs[0],at=j?.p>=1?traveller(w,j):null,body=pose(w)
 if(critical){
  w.failure={...critical,t:w.t}
  const c=cell(w,critical.id)
  if(critical.mode!=='joint'&&critical.mode!=='slip'){
   c.cracked=true
   for(const other of w.cells)if(other!==c&&joined(w,c,other))w.broken.push(jointId(c,other))
  }else w.broken.push(joint)
 }else w.broken.push(joint)
 const attached=tree(w)
 for(const c of w.cells)if(!attached.has(c)){
  drop(w,body.point(c.x,c.y,c.z),c.h,'',{},null,c)
  if(c.k)drop(w,body.point(c.x+(c.slide?.x||0),c.y+(c.slide?.y||0),c.z),0,c.k,{},null,c)
 }
 w.cells=w.cells.filter(c=>attached.has(c))
 if(j){
  const lost=at&&!attached.has(at.c)
  const cut=j.path.some((id,i)=>!cell(w,id)||i&&!joined(w,cell(w,j.path[i-1]),cell(w,id)))
  if(lost){
   w.lost.push(j.who)
   drop(w,body.point(at.x,at.y,at.z),0,'',{},j.who)
   if(carrying(j)){
    const [x,y,z]=carriedCentre(w,j,at)
    const pos=w.realism.structure?body.point(x,y,z+(j.k?-.37:j.h/2)):
     body.point(at.x+.62,at.y+(j.who?-.58:.58),at.z+.62+(j.k?0:j.h))
    drop(w,pos,j.k?0:j.h,j.k,{},j.carriage??null,j)
   }
   w.jobs.shift()
  }else if(cut||!j.fixed&&!j.salvage&&(j.k&&!cell(w,j.id)||j.links?.some(id=>!cell(w,id)))){
   if(at){
    // Return on the surviving prefix of the route.
    j.path=j.path.slice(0,j.path.indexOf(at.c.id)+1);j.phase='back';j.retreat=true
    j.returnPath=j.path.slice();j.s=Math.min(j.s,distances(track(w,j)).at(-1));j.v=0
   }else refund(w,w.jobs.shift())
  }
  for(const b of w.jobs.splice(w.jobs[0]===j?1:0))refund(w,b)
 }
 w.rev++;event(w,'broken')
}
function startTip(w,b){
 const p=b.pivot
 let I=0
 for(const q of b.items){
  const d=(q.x-p.x)*p.nx+(q.y-p.y)*p.ny
  I+=q.m*(d*d+(q.z-p.z)**2)
 }
 w.tip={...p,height:b.cg.z-p.z,inertia:I/b.mass,angle:0,omega:0,rest:false}
 w.aiAuto=false
 for(const j of w.jobs)j.v=0
 if(!w.yard)event(w,'down')
}
function rotate(w){
 const t=w.tip
 if(t.rest)return
 const prior=t.angle,initial=pose({...w,tip:null})
 ;[t.angle,t.omega]=P.overturn(t.d,t.height,t.inertia,t.angle,t.omega,DT)
 // Stop at first strike of an outboard foot or the hull, without bouncing.
 const strike=()=>{
  const u=pose(w)
  function hit(x,y,z){
   const p=initial.point(x,y,z),q=u.point(x,y,z)
   return t.nx*(p.x-t.x)+t.ny*(p.y-t.y)>1e-6&&q.z<=level(q.x,q.y,w)
  }
  if(!w.yard)for(const leg of LEGS)for(const y of [-1.69,1.69])if(hit(leg.x,y,0))return true
  for(const c of w.cells)for(const x of corners)for(const y of corners)
   if(hit(c.x+x,c.y+y,c.z-c.h))return true
  if(!w.yard)for(const x of [-7.6,-.31])for(const y of [-1.48,1.48])if(hit(x,y,1.61))return true
  return t.angle>=Math.PI/2
 }
 if(strike()){
  let lo=prior,hi=t.angle
  for(let i=0;i<16;i++){t.angle=(lo+hi)/2;if(strike())hi=t.angle;else lo=t.angle}
  t.angle=hi;t.omega=0;t.rest=true
 }
}
function structure(w){
 if(!w.tip){
  for(;;){
   const b=balance(w)
   w.stress=b.stress;w.pitch=b.pitch;w.roll=b.roll;w.sink=b.sink
   if(w.yard)w.footing=b.springs
   if(b.members)w.members=b.members
   for(const c of w.cells)c.feet=b.feet[c.id]||0
   if(!b.ok){startTip(w,b);break}
   if(b.stress<=1)break
   fracture(w,b.joint,b.critical)
  }
 }
 if(w.tip){
  rotate(w)
  const body=pose(w)
  for(const c of w.cells)c.feet=foundation(c,w,body).feet
 }
}
// A frame on uneven ground can rock from one set of feet to the next. If
// the feet that catch it hold its weight it simply stands there. Hand the
// lean over only where the attitude itself carries every foot across.
const ROCKS=20
function caught(v){
 const u=pose(v),o=u.point(0,0,0),n=u.point(0,0,1)
 const next={...v,tip:null,pitch:Math.asin(clamp(n.x-o.x,-1,1)),roll:Math.atan2(o.y-n.y,n.z-o.z),sink:0}
 const at=pose(next),pairs=v.cells.flatMap(c=>corners.map(x=>[at.point(c.x+x,c.y+x,c.z-c.h),u.point(c.x+x,c.y+x,c.z-c.h)]))
 next.sink=pairs.reduce((s,[a,b])=>s+a.z-b.z,0)/pairs.length
 return pairs.every(([a,b])=>Math.hypot(a.x-b.x,a.y-b.y)<.005)?next:null
}
// Where a yard comes to rest with everything on it. For the preview.
export function yardRest(v){
 let b=balance(v)
 for(let n=0;!b.ok&&n<ROCKS;n++){
  v={...v,tip:null}
  startTip(v,b)
  while(!v.tip.rest)rotate(v)
  v=caught(v)
  if(!v)return {...b,ok:false}
  b=balance(v)
 }
 return b
}
// One yard at a time, with the same solver. Its solution stands until its
// parts, the ground or the frame temperature change.
function yardStructure(w,y){
 const a=y.fixed,skin=w.realism.structure?skinTemperature(w):0
 if(a&&a.rev===w.rev&&a.ground===w.terrain.rev&&a.tracks===(w.terrain.footRev||0)&&abs(a.temp-w.temp)<1&&abs(a.skin-skin)<1)return false
 const v=yardView(w,y),tipped=!!y.tip,rested=y.tip?.rest
 structure(v)
 if(v.tip?.rest&&!rested){
  const next=(y.rocks=(y.rocks||0)+1)<=ROCKS&&caught(v)
  if(next)Object.assign(v,next)
  else event(w,'yardDown')
 }else if(!v.tip)delete y.rocks
 const sliding=!v.tip&&slide(v)
 for(const k of ['cells','pitch','roll','sink','tip','stress','members','failure'])if(v[k]!==undefined)y[k]=v[k]
 w.uid=v.uid;w.rev=v.rev
 // The rafts below read these shares at their next check.
 y.pads=y.tip||!v.footing?[]:v.footing.filter(s=>s.force>0&&onRaft(s.x,s.y,v)).map(s=>({x:s.x+y.x,y:s.y+y.y,n:s.force}))
 for(const c of y.cells)c.feet??=0
 const falling=!!y.tip&&!y.tip.rest||tipped&&!y.tip
 y.fixed=falling||sliding?null:{rev:w.rev,ground:w.terrain.rev,tracks:w.terrain.footRev||0,temp:w.temp,skin}
 return falling||sliding||!tipped&&!!y.tip
}
// A static solution remains valid until a support, load or contact changes.
function settled(w){
 return w.fixedRev===w.rev&&w.fixedGround===w.terrain.rev&&w.fixedTracks===(w.terrain.footRev||0)
}
function mechanics(w){
 const j=w.jobs[0],tilt=deckTilt(w)
 structure(w)
 const sliding=slide(w)
 let shifted=fall(w)||sliding
 if(w.yards)for(const y of w.yards)if(yardStructure(w,y))shifted=true
 if(!w.tip){
  const next=deckTilt(w)
  const warned=j?.warnings?.some(x=>x==='tip'||x==='slide')
  if((warned&&!j.alerted&&next>j.startTilt+1e-6)||(Math.tan(tilt)<=FRICTION&&Math.tan(next)>FRICTION)){
   if(j)j.alerted=true
   event(w,'tilt')
  }
 }
 w.fixedRev=shifted?-1:w.rev
 w.fixedCryo=w.water+w.oxygen+w.hydrogen+winterMass(w)+spaceportMass(w)
 w.fixedMetal=metalPayload(w.metal)
 if(w.realism.structure){w.fixedTemp=w.temp;w.fixedSkin=skinTemperature(w)}
 w.fixedGround=w.terrain.rev;w.fixedTracks=(w.terrain.footRev||0)
}
// Between two strokes a braked collector has no changing wheel contact.
// Split on bucket, hopper and pack boundaries just as for a furnace job.
function stationaryWork(w,r,powerShare,electrical,until,forecast,lights){
 const state={}
 if(w.realism.battery){
  state.initial=r.kwh??capacity(r)
  state.kw=packPower(r,electrical.supply,w.rovers[w.camera]===r,electrical.standby,electrical.charger,electrical.solar,electrical.backup)
  state.inside=r.inside??SETPOINT
  state.slope=thermalRate(r,electrical.heat+(electrical.serviceHeat||0),electrical.loss)
  if(electrical.serviceHeat&&state.slope>0)until((PACK_LIMIT+1-state.inside)/state.slope)
  if(state.slope<0){
   const limit=!r.coldPack?PACK_LIMIT:!r.coldBoard?BOARD_LIMIT:0
   if(limit)until((limit-state.inside)/state.slope)
  }
  if(!w.tip&&r.jumpIn!=null&&state.initial<capacity(r))state.kw+=.45*lights.rovers[r.jumpIn].supply
  if(state.kw>0){
   // A flat receiver can run its thermostat as soon as the lead
   // has put the first tick of usable charge into the cells.
   if(!state.initial&&r.jumpIn!=null)until(DT)
   until((capacity(r)-state.initial)*3600/state.kw)
   if(r.retreat==='wait'&&state.initial<.8*capacity(r))until((.8*capacity(r)-state.initial)*3600/state.kw)
  }
  if(state.kw<0&&state.initial){
   until(Math.floor(-state.initial*3600*30/state.kw)/30)
   if(state.initial>.2*capacity(r))until((.2*capacity(r)-state.initial)*3600/state.kw)
  }
 }
 if(forecast||r.serviced)return state
 const available=powerShare*(1-(r.damage||0))
 if(r.tipping){
  state.tipSpeed=available
 }else if(r.dig&&r.stroke!=null){
  state.start=r.stroke
  state.kgps=diggingRate(r,w.terrain.rough?roverSoil(w,r):P.SOIL)*available
  state.bucket=Math.min(BUCKET,w.sites.find(s=>s.id===r.dig)?.m||0,vehicle(r).cap-r.load)
  if(state.kgps)until((state.bucket-r.stroke)/state.kgps)
 }else if(r.unloading){
  state.remaining=r.unloading
  state.speed=assisted(r.freight)&&!canReceive(w,r)?0:available
  if(state.speed)until(r.unloading/state.speed)
 }
 return state
}
// Evaluate from the saved interval origin, including partial frames. A
// damaged string stays isolated even after a new dawn or a charger visit.
function packStep(w,r,i,s,dt,end){
 r.kwh=storedEnergy(s.initial,s.kw,dt,capacity(r))
 // A fractional load exactly matched by faint sunlight can leave a
 // floating point residue. It is not a fresh discharge on the next tick.
 if(!s.initial&&r.kwh<1e-12)r.kwh=0
 r.inside=s.inside+s.slope*dt
 if(s.inside<=SETPOINT&&s.slope>0&&r.surface<=SETPOINT)r.inside=Math.min(r.inside,SETPOINT)
 if(!end)return
 if(r.inside<PACK_LIMIT&&!r.coldPack){
  r.coldPack=true
  r.kwh=Math.min(r.kwh,capacity(r))
  record(w,'coldPack','rover'+i,'',r.inside)
 }
 if(r.inside<BOARD_LIMIT&&!r.coldBoard){
  r.coldBoard=true
  record(w,'failure','rover'+i,'coldBoard',r.inside)
 }
 if(r.kwh>capacity(r)-1e-12&&s.kw>=0){r.kwh=capacity(r);delete r.recharging}
 if(s.initial&&s.kw<0&&r.kwh<1e-12){r.kwh=0;record(w,'emptyPack','rover'+i)}
 if(r.kwh<=.2*capacity(r)&&!r.lowBattery){r.lowBattery=true;record(w,'lowBattery','rover'+i)}
 if(r.kwh>.25*capacity(r))delete r.lowBattery
}
function workStep(w,r,i,s,dt,end,keys){
 const spec=vehicle(r)
 if(s.initial!=null)packStep(w,r,i,s,dt,end)
 if(s.tipSpeed!=null){
  r.unloading=Math.max(0,r.unloading-dt*s.tipSpeed)
  if(tipTick(w,r,dt*s.tipSpeed)){
   const {caught,lost}=r.tipping
   delete r.tipping;delete r.unloading;delete r.ore;delete r.fe;delete r.ice
   r.watts=60
   if(caught)event(w,'unload')
   if(lost)event(w,'spill')
  }
  return true
 }
 if(s.kgps!=null&&(i===(keys[2]||0)&&!r.service&&!w.aiAuto&&(keys[0]||keys[1])))return false
 if(s.kgps!=null){
  r.stroke=s.start+dt*s.kgps;r.grip=r.stroke/BUCKET
  if(end&&r.stroke>=s.bucket-1e-10){
   const site=w.sites.find(s=>s.id===r.dig)
   if(site&&s.bucket){
    scoop(w,r,site,s.bucket)
    const soil=w.terrain.rough?roverSoil(w,r):P.SOIL
    r.sink=P.wheel((vehicleMass(r)+r.load)*G/spec.wheels,0,spec.D,spec.b,soil).z
   }
   r.stroke=r.grip=0
   if(!site||!site.m||r.load>=vehicle(r).cap-1e-6){
    finishDig(w,r,site,r.haul||i||w.aiAuto)
    r.watts=60
   }
  }
  return true
 }
 if(s.remaining){
  r.unloading=s.remaining-dt*s.speed
  if(end&&r.unloading<1e-9){
   delete r.unloading;r.watts=60
   emptyBin(w,r,i)
  }
  return true
 }
 return !!r.recharging
}
function moving(w,keys,sampled){
 if(w.heavy?.some(t=>t.ready&&t.phase==='drive'&&t.kwh>0))return true
 if(w.pilot||w.teleop?.active||w.teleop?.queue?.length)return true
 if(w.uplink?.length||w.rovers.some(r=>r.tipping?.air.length))return true
 if(w.plumes?.length)return true
 const hit=w.impacts.at(-1)
 if(hit&&w.t<hit.t+hit.fallTime)return true
 if(!settled(w)||w.debris.some(d=>!d.landed||d.rev!==w.terrain.rev))return true
 if(w.tip)return !w.tip.rest
 const j=w.jobs[0]
 if(w.order&&(w.order.left<=7||w.t-w.order.departure<7)||guestMotion(w))return true
 // A scheduled stop or fully shed drive can wait on a weather sample.
 // Retest on the next sample, including the first tick after sunrise.
 const need=sampled||w.grid<1||w.aiAuto||w.offload?.mode||w.rovers.some(r=>r.kwh===0)
 let bus=sampled||(need&&w.span?.rates)
 // This query only asks whether the drive has *any* available power.
 // A scheduled, healthy, detached drive on a charged pack with a fixed
 // panel has a positive numerator in roverSupply, regardless of the base
 // bus. The interval still solves the full network at its midpoint.
 const powered=(r,i)=>{
  if(!need)return true
  if(!bus&&!w.aiAuto&&!w.offload?.mode&&!r.machine&&!r.erosion&&r.kwh>0&&!docked(r)&&
   vehicle(r).mount!=='track'&&available(w,'rover'+i))return true
  bus??=rates(w)
  return bus.rovers[i]&&(i||!w.aiAuto||bus.ai)
 }
 const live=id=>!w.health&&!w.metal?.proven?.lBuilder&&!w.metal?.proven?.lRover||available(w,id)
 return !!(j?.p>=1&&!j.stuck&&live('builder'+j.who)&&live('core')&&scheduled(w,'builder'+j.who)&&(!need||(bus??=rates(w)).builder)||
  w.rovers.some((r,i)=>!r.coldBoard&&!r.serviced&&(r.service!=='maintenance'||r.goal)&&
   r.retreat!=='wait'&&!r.waitDock&&!r.recharging&&(!r.unloading||r.tipping)&&!(r.service==='line'&&!r.goal&&(w.lineWork?.phase==='print'||siteRunning(w.lineWork)||w.lineWork?.park&&w.lineWork.phase==='assemble'||!scheduled(w,'builder'+w.lineWork.who)&&r.watts===60))&&
   (!(r.dig&&r.stroke!=null)||i===(keys[2]||0)&&!r.service&&!w.aiAuto&&(keys[0]||keys[1]))&&
   live('rover'+i)&&scheduled(w,'rover'+i)&&
   (movingTool(r)||r.operation||i===(keys[2]||0)&&(keys[0]||keys[1])||r.service&&!r.stalled||r.v||r.w||r.pull||r.hold||r.ramp||r.loading||r.installing||r.goal||r.dig||r.grade||r.grip||
   !r.sink||r.watts!==60||(w.fieldControl?r.quarry:i?!r.standby||r.load>0:w.aiAuto)&&!r.stalled)&&powered(r,i)))
}

// At most 60 s per weather sample. Refine rapid disc transitions.
// Locate the first 30 Hz tick on the other side of the horizon.
function weatherTicks(w,start,width=1800){
 const vis=w.sun.vis
 let hi=width-start%width
 const end=P.sky((start+hi)/30,undefined,w).vis
 if((vis>0)!==(end>0)){
  let lo=0
  while(hi-lo>1){
   const mid=(hi+lo)>>1
   if((P.sky((start+mid)/30,undefined,w).vis>0)===(vis>0))lo=mid
   else hi=mid
  }
 }
 return (vis>0&&vis<1||end>0&&end<1)&&abs(end-vis)>.02?Math.min(width/60,hi):hi
}
// Decide how long the present rates may be held, and store them in s. fast
// means something is moving, so the step is one tick. Otherwise every system
// calls until(seconds) with the time to its own next change (a store running
// empty, a batch finished) and the shortest one wins.
// The interval is chosen by the model, independent of how many ticks the
// caller asks for. Save its origin, including the midpoint heat flux, so
// a frame, speed change or reload inside it cannot restart integration.
function interval(w,start,fast,forecast=false){
 let ticks=fast?1:weatherTicks(w,start,forecast?54000:1800)
 if(w.order?.stage)ticks=Math.min(ticks,Math.round(w.order.stage.t*30)-start)
 if(w.order?.trial&&!w.order.trial.launched)ticks=1
 const half=ticks/60,sun=P.sky(start/30+half,undefined,w)
 const mid=P.heat(w.temp,w.sun,half)
 const slope=P.heat(mid,sun,1)-mid
 const s={start,temp:w.temp,slope,pulse:w.pulse,fast}
 tankInterval(w,s)
 const until=seconds=>{ticks=Math.min(ticks,Math.max(1,Math.ceil(seconds*30-1e-7)))}
 if(!forecast&&w.ryugu)ryuguInterval(w,until)
 if(w.tip&&!forecast&&w.driver)driverInterval(w,s,until)
 if(w.tip&&!forecast&&(w.crew?.people.length||w.crew?.eva?.unlimited)){
  s.rates={habitat:0,loads:[{id:'base',fraction:0}]}
  s.credits=w.credits;s.water=w.water
  habitatInterval(w,s,until)
  residentInterval(w,s,until)
 }
 const bus=!w.tip||w.realism?.battery&&w.rovers.length?rates(w,sun,mid,half):null
 if(bus)for(const [i,a] of w.rovers.entries()){
  const light=bus.lights.rovers[i]
  a.aux=light.aux;a.solar=light.solar
  a.surface=light.surface;a.cover=light.cover
 }
 if(w.tip&&bus){
  // No base power or motion after a collapse. The survival circuits
  // remain physically connected to each vehicle's own cells and panels.
  s.mobile=w.rovers.map((a,i)=>stationaryWork(w,a,0,bus.lights.rovers[i],until,true,bus.lights))
 }
 if(!w.tip){
  const r=s.rates=bus
  if(w.aiAuto&&!w.equipment.rack)w.aiAuto=false
  const store=Math.min(w.store,r.cap)
  // Split at the last full-power tick, then debit any remaining charge
  // during a single fractional-power tick.
  const storedPower=w.batteryIsolated?0:store*3600/DT // kWh available over one tick, expressed in kW
  if(r.draw>r.gen&&storedPower>0)ticks=Math.min(ticks,Math.max(1,Math.floor(storedPower/(r.draw-r.gen))))
  const powerShare=r.grid
  if(w.grid===1&&powerShare<1)ticks=1
  const job=w.jobs.find(b=>b.p<1)
  winterInterval(w,s,until)
  gridInterval(w,s,until)
  if(!forecast&&w.lines?.length)lineInterval(w,s,until)
  if(!forecast)lineFurnace(w,s,until)
  if(!forecast)siteInterval(w,s,until)
  if(!forecast&&w.lineWork?.park)parkInterval(w,s,until)
  if(!forecast&&w.driver)driverInterval(w,s,until)
  if(!forecast){
   habitatInterval(w,s,until)
   residentInterval(w,s,until)
  }
  if(!forecast&&w.radio)radioInterval(w,s,until,ticks)
  if(!forecast){s.day=w.sun.vis>0;serviceInterval(w,s,until);reactorInterval(w,s);maintenanceInterval(w,s,until)}
  if(!forecast&&w.health)reliabilityInterval(w,s,until)
  if(!forecast&&w.offload)offloadInterval(w,s,until)
  if(!forecast)machineInterval(w,s,until)
  if(!forecast&&w.mapping)mappingInterval(w,s,until)
  if(w.realism?.battery||w.realism?.excavate||w.realism?.arm||w.rovers.some(a=>a.tipping)){
   s.mobile=w.rovers.map((a,i)=>stationaryWork(w,a,!i&&w.aiAuto&&!r.ai&&!plugged(a)?0:r.rovers[i],r.lights.rovers[i],until,forecast,r.lights))
  }
  if(job&&r.print)until((1-job.p)*job.cost*P.E_SINTER/(r.print*1000))
  if(r.sieve){
   const feed=r.sieve*1000/sieveWork(w)
   until(w.raw/feed)
   if(r.ready&&w.feed<roverModel(w.roverSpec).kit-1e-6&&!w.progress)until((roverModel(w.roverSpec).kit-1e-6-w.feed)/(feed*PLANT.yield))
  }
  if(r.lineKw){
   // Taking feed out of the hull changes the footing loads on the first
   // tick. End the interval there even if a frame asks for many ticks.
   if(!w.progress)ticks=1
   until((1-w.progress)*assemblyWork(w,roverModel(w.roverSpec).kit)/(r.lineKw*1000))
  }
  industryInterval(w,s,until)
  metalInterval(w,s,until)
  if(w.heavy?.length){
   shopInterval(w,s,until)
   if(!forecast)chassisInterval(w,s,until)
   if(!forecast)portWorksInterval(w,s,until)
   if(!forecast){nuclearInterval(w,s,until);fusionInterval(w,s,until)}
   if(!forecast)shelterInterval(w,s,until)
  }
  if(r.factories)factoryInterval(w,s,until)
  if(w.metal.regulator||w.metal.interlock||w.metal.thermostat)switchInterval(w,s,until)
  if(w.order?.left>7)until(w.order.left-7)
  if(!forecast&&(w.progress===1&&bayFree(w)||canCommission(w,w.metal)||
   w.factories?.some(f=>canCommission(w,f.metal))))ticks=1
  Object.assign(s,{store,grid:powerShare,kwh:w.kwh,lunarKwh:w.lunarKwh,iceKwh:w.iceKwh,p:job?.p??0,raw:w.raw,feed:w.feed,
   progress:w.progress,packedFeed:w.packedFeed,credits:w.credits,left:w.order?.left??0,assembly:w.assembly,auto:w.aiAuto})
 }
 s.end=start+ticks
 return s
}
// All stores and work are linear in delivered joules within this interval.
// Evaluate from its origin every time, never accumulate rounded frame deltas.
function plant(w,s,dt,end){
 const {gen,draw,cap,rejection,cool,lineKw,sieve,blocks,print,tracking}=s.rates
 const powerShare=s.grid,joule=1000*dt
 w.tracking=tracking
 for(const b of blocks)cell(w,b.id).kelvin=b.initial+dt*b.slope
 if(w.grid===1&&powerShare<1)event(w,'power')
 w.gen=gen;w.draw=draw;w.cap=cap;w.rejection=rejection;w.cool=cool;w.grid=powerShare
 w.lunar=s.rates.lunar||0;w.iceBeam=s.rates.iceBeam||0
 w.lunarKwh=s.lunarKwh+w.lunar*dt/3600
 w.iceKwh=s.iceKwh+w.iceBeam*dt/3600
 w.kwh=s.kwh+draw*powerShare*dt/3600
 w.store=w.batteryIsolated?Math.min(cap,s.store):powerShare<1?0:clamp(s.store+(gen-draw)*dt/3600,0,cap)
 w.feed=s.feed
 if(sieve){
  const dm=Math.min(s.raw,sieve*joule/sieveWork(w))
  w.raw=s.raw-dm
  if(end&&w.raw<1e-9){
   w.raw=0
   if(!w.autoSieve)event(w,'refined')
   delete w.autoSieve
  }
  // Balance the hopper and its fine fraction together, so the two
  // changing reservoirs don't accumulate independent integration errors.
  w.feed=(s.feed+s.raw*PLANT.yield)-w.raw*PLANT.yield
  if(!w.raw&&abs(w.feed-Math.round(w.feed))<1e-9)w.feed=Math.round(w.feed)
 }
 const gas=metalStep(w,s,dt,end)+(s.factories?factoryStep(w,s,dt,end,event):0)+(s.shops?shopStep(w,s,dt,end):0)
 if(w.metal.regulator||w.metal.interlock||w.metal.thermostat)switchStep(w,s,dt,end)
 if(end&&s.metal?.job){
  if(!w.metal.job||abs(metalPayload(w.metal)-w.fixedMetal)>=1)w.fixedRev=-1
  if(!w.metal.job)event(w,'metalDone')
 }
 if(industryStep(w,s,dt,(s.raw-w.raw)*(1-PLANT.yield),gas)&&end)event(w,'extracted')
 winterStep(w,s,dt)
 gridStep(w,s,dt,end)
 sinterLine(w,s,dt,end)
 lineStep(w,s,dt,end)
 siteStep(w,s,dt,end)
 if(end&&abs(w.water+w.oxygen+w.hydrogen+winterMass(w)+spaceportMass(w)-(w.fixedCryo||0))>=1)w.fixedRev=-1
 if(end&&w.realism.structure&&(w.cells.length>1||w.yards?.length)&&
  (abs(w.temp-w.fixedTemp)>=1||abs(skinTemperature(w)-w.fixedSkin)>=1))w.fixedRev=-1
 const b=w.jobs.find(j=>j.p<1)
 if(b){
  b.p=s.p+print*joule/(b.cost*P.E_SINTER)
  if(end&&b.p>=1-1e-12){
   b.p=1
   if(b===w.jobs[0])b.phase='grip'
   event(w,'sintered')
  }
 }
 if(lineKw){
  if(!s.progress){
   w.kitLocal=roverModel(w.roverSpec).kit-Math.min(roverModel(w.roverSpec).kit,s.packedFeed)
   w.spares-=roverModel(w.roverSpec).parts
   w.fixedRev=-1
   w.feed-=roverModel(w.roverSpec).kit
   w.packedFeed=Math.max(0,s.packedFeed-roverModel(w.roverSpec).kit)
  }
  w.progress=s.progress+lineKw*joule/assemblyWork(w,roverModel(w.roverSpec).kit)
  if(end&&w.progress>=1-1e-12)w.progress=1
 }
}

// Bring the world to this tick: the slow stores from the origin of interval s,
// then, if s.fast, one step of everything that moves.
function integrate(w,s,tick,keys){
 const dt=(tick-s.start)/30,was=w.sun.vis>0
 w.t=tick/30;w.sun=P.sky(w.t,undefined,w);w.temp=s.temp+s.slope*dt;w.pulse=Math.max(0,s.pulse-dt)
 if(s.crew)w.crew=copyCrew(s.crew)
 if(was!==(w.sun.vis>0))event(w,was?'dusk':'dawn')
 if(w.tip){
  w.grid=w.draw=w.gen=w.lunar=w.iceBeam=w.rejection=w.cool=0
  if(s.mobile)for(const [i,r] of w.rovers.entries())packStep(w,r,i,s.mobile[i],dt,tick===s.end)
  // A failed lander can no longer receive a load. The unpowered tray
  // keeps the rest of the cargo, while released grains still fall.
  for(const r of w.rovers)if(r.tipping?.air.length){
   for(const p of r.tipping.air)p.drop=null
   tipTick(w,r,0)
  }
  storeGas(w,s,dt)
  if(s.crew){
   w.credits=s.credits;w.water=s.water
   habitatStep(w,s,dt,tick===s.end)
  }
  if(s.fast)mechanics(w)
  return
 }
 const carriage=w.jobs[0]?.p>=1
 // Only snap nearly complete work at a model boundary. A partial frame
 // ending one tick earlier must not activate the carriage.
 plant(w,s,dt,tick===s.end)
 serviceTick(w,s,dt,tick===s.end,event,pose)
 if(s.depots||s.lamps)portWorksStep(w,s,dt,tick===s.end,event)
 if(s.nuclear)nuclearStep(w,s,dt,tick===s.end,event)
 if(s.fusion)fusionStep(w,s,dt,tick===s.end,event)
 if(s.printers)shelterStep(w,s,dt,tick===s.end)
 habitatStep(w,s,dt,tick===s.end)
 reactorTick(w,s,dt)
 machineTick(w,s,dt,tick===s.end)
 if(s.chassis)heavyStep(w,s,dt,tick===s.end)
 if(s.mapping)mappingStep(w,s,dt,tick===s.end,event)
 if(tick===s.end&&w.pallets?.length)receiveDecks(w,dt)
 for(const [i,r] of w.rovers.entries()){
  if(s.mobile&&workStep(w,r,i,s.mobile[i],dt,tick===s.end,keys))continue
  if(r.serviced)continue
  if(!s.rates.rovers[i]||!i&&w.aiAuto&&!s.rates.ai){
   if(s.fast&&i&&r.machine&&!roverActive(r)&&!r.waitDock&&!r.recharging&&(!w.fieldControl?!r.standby:r.quarry)&&!r.stalled&&r.machine.wear<1&&!r.goal&&scheduled(w,'rover'+i))
    target(w,i,r.load?'dock':'rock')
   r.v=r.w=r.pull=0
   const job=w.maintenance?.active
   r.watts=60+(job?.actor==='rover'+i&&job.phase==='warm'&&!job.waiting?vehicle(r).pmax:0)
   r.suspended=true;if(w.fieldControl)r.motor=false
  }else if(s.fast){
   const x=r.x,y=r.y
   drive(w,r,i,keys,s.rates.rovers[i],s.rates)
   if(r.metal?.wheel&&!w.metal.rolled&&r.w&&Math.hypot(x-r.x,y-r.y)>0)w.metal.rolled=true
   if(r.machine&&r.w&&Math.hypot(x-r.x,y-r.y)>0)r.travelled=true
  }
 }
 if(s.parkWork)parkWorkStep(w,s,dt,tick===s.end,sendService,event)
 if(carriage&&!s.rates.builder)w.jobs[0].v=0
 if(s.fast){
  if(w.pilot?.kind==='builder'&&(carriage||!(w.jobs[0]?.p>=1)))pilotBuilder(w,s.rates,build)
  else if(carriage&&s.rates.builder)build(w,DT*s.rates.builder)
  if(carriage||!settled(w)||w.debris.some(d=>!d.landed||d.rev!==w.terrain.rev))mechanics(w)
  if(w.tip)return
 }
 if(w.order){
  if(s.left>0&&s.left<3)supplyDust(w,pose(w),s.left,DT)
  w.order.left=Math.max(0,Math.round(s.left*30)-(tick-s.start))/30
  if(w.order.trial)checkFlight(w)
  if(w.order&&!w.order.left){
   startPlume(w,w.order)
   w.landers.push(w.order)
   w.order=null;event(w,'arrival')
  }
 }
 if(tick===s.end){
  if(w.metal.ready)commission(w,w.metal)
  if(w.factories)for(const f of w.factories)if(f.metal.ready)commission(w,f.metal)
 }
 if(w.progress===1&&bayFree(w)){
  w.progress=0;w.made++
  w.rovers.push({...rover(w,BAY.x,BAY.y,PLANT.hoist,w.roverSpec),local:w.kitLocal});w.kitLocal=0
  if(w.made===1)w.finish=w.t
  w.free=true;w.assembly=false;event(w,'newbot')
 }
}

function canCommission(w,m){
 if(!m.ready)return false
 return m.ready.id==='lRover'?bayFree(w):
  !w.jobs.length&&!w.lineWork&&!w.maintenance?.active&&w.pilot?.kind!=='builder'&&!w.lost.length&&w.driver?.shot?.who==null&&builderSeat(w)
}
// Each bench holds its own completed machine. Only the actual handoff
// competes for the common hoist or the remaining carriage berths.
function commission(w,bench){
 const m=w.metal,b=bench.ready
 if(b.id===(w.ryuguHold==='lRover'?'lRover':'lBuilder')&&w.ryuguHold&&!w.ryuguRobot){
  w.ryuguRobot=b;w.ryuguHold=false;bench.ready=null;w.fixedRev=-1
  event(w,'installed')
  return
 }
 if(w.driver?.reserve&&!w.driver.robot){
  w.driver.robot=b;w.driver.reserve=false;bench.ready=null;w.fixedRev=-1
  event(w,'installed')
  return
 }
 if(b.id==='lRover'){
  if(!bayFree(w))return
  w.rovers.push({...rover(w,BAY.x,BAY.y,PLANT.hoist),local:b.local,machine:b})
  w.made++;event(w,'newbot')
 }else{
  if(w.jobs.length||w.lineWork||w.maintenance?.active||w.pilot?.kind==='builder'||w.lost.length||w.driver?.shot?.who!=null)return
  const seat=builderSeat(w)
  if(!seat)return
  const {i,berth}=seat,replace=i<w.equipment.builder
  if(!replace)w.equipment.builder++
  if(berth)cell(w,berth).berth=i
  const id='builder'+i
  if(replace)m.parked.push({...(m.builders[i]||{id:'builder',mass:PLANT.carriage}),
   parts:m.builderParts[id]||{},health:w.health?.[id]||null})
  m.builders[i]=b
  delete m.builderParts[id]
  if(w.health)delete w.health[id]
  w.rev++;event(w,'installed')
 }
 m.stock[b.id]--;bench.ready=null;w.fixedRev=-1
}

// A yard's batteries join the base bank when its cable closes. When it
// opens they leave with their share of the charge and keep it.
function switchYards(w){
 for(const y of w.yards){
  const on=linked(w,y)
  if(on===!!y.live)continue
  const bank=y.cells.filter(c=>c.k==='battery').length*specs.battery.kwh*survival(w.coreDose)*efficiency(w,'core')
  if(on){w.store+=Math.min(y.kwh||0,bank);y.kwh=0}
  else{
   y.kwh=w.cap?w.store*Math.min(1,bank/w.cap):0
   w.store-=y.kwh
  }
  y.live=on
  w.span=null
 }
}
// The only way time passes. Give it any number of ticks: the result must not
// depend on how they are divided between calls (tests/clock.mjs).
// stop is called at every mechanical tick and every slow boundary, including
// the final partial interval. The UI can stop here without draining a backlog.
export function advanceTicks(w,ticks,controls=[0,0],stop){
 let used=0,tick=Math.round(w.t*30)
 if(ticks&&!w.growth)observeGrowth(w)
 if(ticks&&w.journal)steerInput(w,controls)
 while(used<ticks){
  if(w.autoBase?.enabled&&!w.span)runAutoBase(w,tick,controls,dispatchCommand)
  const keys=w.radio&&!w.tip&&!localDesk(w)?radioSteer(w,controls):
   delayedField(w)?fieldSteer(w,controls):controls
  if(!w.tip&&w.maintenance)dispatchMaintenance(w)
  if(!w.span&&!w.lineWork&&(w.park?.job||w.park?.queue?.length))dispatchPark(w,sendService)
  if(!w.span&&!w.lineWork&&w.heavy?.length)dispatchHeavy(w,sendService)
  if(!w.tip&&!w.span&&w.heavy?.length)tendFuel(w,sendService,collectorFree,lead)
  if(w.fieldControl&&!w.tip)for(const [i,r] of w.rovers.entries())if(r.fieldTask||r.queue){
   const steering=(keys[2]||0)===i&&(keys[0]||keys[1])&&!r.service&&!r.serviced&&!r.retreat&&!r.remote&&!r.unloading&&!r.aligning&&!r.freight&&!r.quarry
   if(steering&&r.operation!=='cut')clearOrders(w,r)
   else runField(w,i,r,executeCommand,event)
  }
  if(!w.tip)for(const [i,r] of w.rovers.entries())if(r.retreat||r.autoCharge&&(r.kwh<=.2*capacity(r)||
   r.goal&&r.kwh<.8*capacity(r)&&Math.round(r.planned*30)===tick-1))manageCharge(w,r,i)
  if(!w.tip&&w.teaching)teachStep(w,keys,go,target,toolOrder,event)
  if(!w.tip&&w.offload?.trip)returnLeg(w,go,event)
  if(!w.tip&&w.port?.timetable)dispatchFlights(w,order)
  if(!w.tip&&w.landers.length)dispatchFreight(w)
  if(!w.tip&&!w.span&&(w.productionPlan||w.factories?.length))runPlans(w,bayFree)
  if(w.yards)switchYards(w)
  let fast=moving(w,keys)
  let s=w.span
  if(!s||fast||s.at!==tick||!w.tip&&(s.auto!==w.aiAuto||s.assembly!==w.assembly)){
   s=interval(w,tick,fast)
   // Midpoint light may bring a shed drive back on line. In that case
   // restart at mechanical resolution before committing any slow ticks.
   if(!fast&&!w.tip&&moving(w,keys,s.rates)){
    fast=true;s=interval(w,tick,true)
   }
  }
  if(w.trial)trialOrigin(w,s,tick)
  const n=Math.min(ticks-used,s.end-tick,w.trial&&!w.trial.done?w.trial.end-tick:Infinity,Math.max(1,deadline(w)-tick))
  used+=n;tick+=n
  const daylight=w.sun.vis>0
  if(w.health&&!w.tip)beginReliability(w,s)
  recordShifts(w,s,tick)
  integrate(w,s,tick,keys)
  if(w.park?.units.length)parkStep(w)
  if(w.health&&!w.tip)finishReliability(w,s)
  if(!w.tip&&s.offload)offloadStep(w,s,tick,solveOrder,event)
  if(w.chipStore&&tick===s.end&&tick%1800===0)stockStep(w)
  if(tick===s.end&&w.buildings?.length)architectureStep(w,(tick-s.start)/30,event)
  if(w.maintenance?.active&&!w.tip)maintenanceTick(w,s,(tick-s.start)/30,tick===s.end)
  if(w.plumes?.length)advancePlumes(w,pose(w))
  if(w.order?.stage||w.impacts.length)impactStep(w,tick,s.rates)
  if(s.crew)residentStep(w,s,(tick-s.start)/30,tick===s.end)
  if(w.mapping&&s.crew?.eva&&tick===s.end)protectWalker(w,s)
  if(s.driver)driverStep(w,s,(tick-s.start)/30,tick===s.end,event)
  if(w.ryugu)ryuguStep(w,s,event,tick)
  if(!w.tip)account(w,s,tick,daylight)
  if(w.trial)trialTick(w,s,tick)
  if(live(w)&&(tick===s.end||tick>=deadline(w)))judge(w,s)
  s.at=tick;w.span=tick<s.end?s:null
  if(w.radio&&!w.tip)radioTick(w,s,tick,executeCommand)
  if(w.uplink?.length)while(w.uplink[0]?.due<=tick){
   const c=w.uplink.shift()
   if(c.cmd==='steer')w.fieldSteer=c.args
   else{
    const err=executeCommand(w,c)
    const receipt=record(w,err?'commandFailed':'command',c.cmd,err||'')
    Object.assign(receipt,{rover:c.rover,sent:c.sent})
   }
  }
  teleopTick(w,s)
  // A frame removal or a remote line repair can change installed mass
  // without a new layout revision in this step. Sample at every model
  // boundary, independently of how the caller divides the run.
  if(tick===s.end)observeGrowth(w)
  if(stop?.(w,fast))break
 }
 return used
}
export function step(w,keys){advanceTicks(w,1,keys)}

// The standard preset omits outages but retains propagation time on
// ground instructions. A local desk and the introductory preset are
// exempt. The full radio circuit already queues both commands and keys.
const delayedField=w=>w.fieldControl&&!w.radio&&w.realism.preset!=='intro'&&!w.tip&&!localDesk(w)
function queueField(w,cmd,args,rover){
 const due=Math.round(w.t*30)+flightTicks(P.MOON.distance)
 ;(w.uplink??=[]).push({cmd,args:structuredClone(args),rover,due,sent:w.t})
 w.span=null
 return ''
}
function fieldSteer(w,keys){
 const last=w.fieldInput||[0,0]
 if(last[0]!==keys[0]||last[1]!==keys[1]||(last[2]||0)!==(keys[2]||0)){
  w.fieldInput=[...keys]
  queueField(w,'steer',keys,keys[2]||0)
 }
 return w.fieldSteer||[0,0]
}

// Ground control sends data, never a callback or an optimistic mutation.
// Resolve mounts, funds, actors and routes again at actual reception.
export function command(w,cmd,args=[],rover=null){
 if(cmd==='eva'&&args[0]==='warp'&&!w.crew?.eva?.unlimited)return 'state'
 if(w.journal)recordInput(w,'cmd',[cmd,args,rover])
 if(cmd==='autoBase')return setAutoBase(w,args[0],args[1])
 return dispatchCommand(w,cmd,args,rover)
}
// Automated orders are regenerated by playback from the original toggle.
// Do not journal each one again as an additional player input.
function dispatchCommand(w,cmd,args,rover=null){
 const terrestrial=cmd==='order'||cmd==='crew'&&['book','plan'].includes(args[0])
 const local=cmd==='eva'&&w.crew?.eva||cmd==='crew'&&['local','enable'].includes(args[0])||
  !terrestrial&&localDesk(w)
 if(delayedField(w)&&(['heavy','field','operate','tool','target','stop','teach','collectPod','mapping'].includes(cmd)||
  cmd==='retry'&&w.rovers[rover]?.fieldTask))return queueField(w,cmd,args,rover)
 return w.radio&&!local?sendCommand(w,cmd,args,rover):executeCommand(w,{cmd,args,rover})
}
// Carry out an order that has reached the Moon. Returns '' when it was accepted,
// otherwise a short reason ('busy', 'missing', 'blocked') that the screens turn
// into a sentence. The arguments a, b, c mean something different in each case.
export function executeCommand(w,{cmd,args,rover,field}){
 const [a,b,c]=args,r=w.rovers[0]
 if(w.tip&&!(w.crew?.people.length&&['crew','safety','eva'].includes(cmd)||cmd==='eva'&&w.crew?.eva?.unlimited))return 'down'
 if(r?.remote&&(['auto','camera','stop','return'].includes(cmd)||cmd==='retry'&&!rover||
    ['grade','target'].includes(cmd)&&!a))return 'busy'
 if(w.teaching?.run&&['operate','tool','target','grade','return','standby'].includes(cmd)&&w.teaching.run.i===(cmd==='return'?0:a))return 'busy'
 switch(cmd){
  case 'roverSpec':
   if(w.progress)return 'busy'
   w.roverSpec=roverSpec(a);break
  case 'autoCharge':
   if(!w.rovers[a]||typeof b!=='boolean')return 'invalid'
   w.rovers[a].autoCharge=b
   if(!b)delete w.rovers[a].recharging
   break
  case 'teach':return teach(w,a)
  case 'mapping':return mappingCommand(w,a)
  case 'offload':{
   const trip=w.offload?.results?.route
   if((a==='split'||a==='lean')&&trip&&reservedVehicle(w,trip.rover))return 'busy'
   return computeOrder(w,a,b,go)
  }
  case 'field':return orderField(w,a,b,c,executeCommand)
  case 'operate':{
   const err=operate(w,a,b)
   if(!err&&!field)clearOrders(w,w.rovers[a])
   return err
  }
  case 'tool':{
   if(w.rovers[a]?.operation)return 'busy'
   const result=toolOrder(w,a,b)
   if(!result)teachInput(w,a,b)
   return result
  }
  case 'target':{
   const v=w.rovers[a]
   if(!target(w,...args))return 'blocked'
   if(!field)clearOrders(w,v)
   delete v.retreat;delete v.pausedTrip
   if(v.operation==='cut')endCut(w,v,a)
   delete v.operation
   return ''
  }
  case 'return':return deposit(w,0)||target(w,0,'dock')?'':'blocked'
  case 'stop':{
   const i=rover??0,v=w.rovers[i]
   if(w.teaching?.run?.i===i)return teach(w,'stop'+i)
   if(!v||v.service||v.ramp||v.loading||v.installing||v.unloading||v.freight)return 'busy'
   if(w.offload?.rover===i)delete w.offload.trip
   if(v.aligning){delete v.aligning;v.watts=60}
   clearOrders(w,v)
   if(v.operation==='cut')endCut(w,v,i)
   delete v.retreat;delete v.pausedTrip
   delete v.operation;delete v.stalled;delete v.quarry
   v.goal=v.path=v.grade=null;v.dig=0;delete v.stroke;break
  }
  case 'grade':return grade(w,...args)
  case 'retry':retry(w,rover);break
  case 'lead':return chooseLead(w,a)
  case 'standby':{
   const vehicle=w.rovers[a]
   if(!vehicle||!a)return 'invalid'
   // The legacy campaign's adaptive quarry order selects another site.
   // This needs an adaptive controller, independent of any previous haul.
   if(w.fieldControl){
    if(!b){
     if(!mayRoute(w,vehicle))return 'missing'
     vehicle.quarry=true
    }else if(!vehicle.load&&!vehicle.dig&&!(vehicle.goal?.id>0))delete vehicle.quarry
   }
   vehicle.standby=b
   break
  }
  case 'request':return request(w,...args)
  case 'waitRail':return waitForRail(w,args)
  case 'cancelPlan':case 'retryPlan':return editPlan(w,args,cmd==='retryPlan')
  case 'remove':return remove(w,a)
  case 'salvage':return salvage(w,a)
  case 'retreat':return retreat(w)
  case 'configure':configure(w,...args);break
  case 'lamp':return switchLamp(w,a,b,c)?'':'invalid'
  case 'camera':return switchCamera(w,a)?'':'invalid'
  case 'ice':w.feedIce=a;break
  case 'haul':case 'via':(w.freightRoute??={})[cmd==='via'?'via':'mode']=a;break
  case 'auto':
   if(r?.service)return 'busy'
   if(!w.equipment.rack)return 'missing'
   w.aiAuto=a;break
  case 'assemble':
   if(a&&roverInWorkshop(w))return 'busy'
   if(!w.fieldControl&&!w.free)return 'slots'
   w.assembly=a;break
  case 'reactor':return reactor(w,...args)
  case 'winter':return winterCommand(w,...args)
  case 'tower':return startTower(w,a,sendService)
  case 'park':return startPark(w,a,plan,sendService)
  case 'heavy':{
   if(['build','head','smelt','roll','feed','refit','pause'].includes(a?.work))return heavyBuildCommand(w,a,sendService)
   const err=heavyCommand(w,a)
   if(!err)w.span=null
   return err
  }
  case 'spaceport':return spaceportCommand(w,a,b,sendService,event)
  case 'ryugu':return ryuguCommand(w,a,b,sendService)
  case 'collectPod':return collectPod(w,a,b,plan,go)
  case 'driver':return driverCommand(w,a,b,sendService)
  case 'line':return startLine(w,a,b,c,sendService)
  case 'town':return startTown(w,a,sendService)
  case 'blueprint':return saveBlueprint(w,a)
  case 'crew':case 'safety':case 'eva':return crewControl(w,cmd,...args)
  case 'habitat':return habitatCommand(w,...args)
  case 'dispatchLine':return b==='recall'||b==='resume'?changeCrew(w,a,b,sendService):
   b==='repair'?repairLine(w,a,sendService):b==='strip'?stripLine(w,a,sendService):lineCommand(w,a,b,c,plan)
  case 'grid':return b==='replace'?repairLine(w,a,sendService,'burned'):gridCommand(w,a,b,c)
  case 'serviceArray':
   if(typeof a!=='boolean'||w.equipment.reactor&&!w.realism.remote)return 'invalid'
   w.serviceIsolated=a;w.span=null;break
  case 'isolateBattery':
   if(typeof a!=='boolean'||!w.cap)return 'invalid'
   w.batteryIsolated=a;w.span=null;break
  case 'onboardOff':
   if(w.realism.remote||!(w.equipment.reactor||count(w,'reactor'))||typeof a!=='boolean')return 'invalid'
   w.onboardOff=a
   break
  case 'service':case 'order':{
   // Freeze the chosen coordinates in the packet, independent of later edits.
   const current=w.landing
   w.landing=cmd==='order'?args[3]:args.at(-1)
   try{return cmd==='order'?order(w,a,b,c,args[4]):service(w,a)}
   finally{w.landing=current}
  }
  case 'lunarOnly':
   if(typeof a!=='boolean')return 'invalid'
   w.lunarOnly=a
   break
  case 'aim':{
   const c=cell(w,a)
   if(c?.k!=='reflector')return 'missing'
   if(b!=='ice'&&b!=='furnace')return 'invalid'
   c.aim=b
   break
  }
  case 'switch':{
   const result=switchCommand(w,a,b)
   if(result)return result
   break
  }
  case 'contact':{
   const machine=a==='builder'?w.metal.builders[b]:a==='cell'?cell(w,b)?.machine:a==='rover'?w.rovers[b]?.machine:null
   if(!['set','reset','cycle','hold'].includes(c))return 'invalid'
   const result=relayCommand(machine?.relay,c)
   if(result)return result
   break
  }
  case 'design':
   if(!Object.hasOwn(options,a)||!options[a].includes(b))return 'invalid'
   w.metal.design={...w.metal.design,[a]:b}
   break
  case 'metal':return w.factories?.length?orderBatch(w,null,a):metalCommand(w,a)
  case 'factory':{
   if(a==='order')return factoryCommand(w,a,b,c)
   const first=!w.growth
   if(first)observeGrowth(w)
   const err=factoryCommand(w,a,b,c)
   if(!err)observeGrowth(w)
   else if(first)delete w.growth
   return err
  }
  case 'productionPlan':return changePlan(w,...args)
  case 'expandBuilders':
   if(typeof a!=='boolean')return 'invalid'
   if([w,...w.factories||[]].some(s=>s.metal.job?.id==='lBuilder'||s.metal.ready?.id==='lBuilder'))return 'busy'
   w.metal.expandBuilders=a;w.span=null
   return ''
  case 'maintain':return scheduleMaintenance(w,a)
  case 'cancelMaintenance':return cancelMaintenance(w,a,b)
  default:return 'invalid'
 }
 w.span=null
 return ''
}

// Static-layout projection. Finish committed process batches but assume
// parked vehicles and no new arrivals, installation or material deliveries.
// Reuse the plant solver on a private copy with 30-minute weather samples.
export function outlook(world,detailed=false){
 const w={...world,park:structuredClone(world.park),lines:structuredClone(world.lines),history:[],winter:structuredClone(world.winter),metal:structuredClone(world.metal),cells:world.cells.map(c=>({...c})),...copyYards(world),events:[],order:null,
  rovers:world.rovers.map(r=>({...r,watts:60})),jobs:world.jobs.filter(j=>j.p<1).map(j=>({...j}))}
 const dawn=w.sun.vis?w.t:P.nextLightChange(w.t,w)
 if(world.factories)w.factories=structuredClone(world.factories)
 if(world.heavy)w.heavy=structuredClone(world.heavy)
 const end=P.nextLightChange(dawn+DT,w)
 const dusk=Math.round(end*30)
 let tick=Math.round(w.t*30),generation=0,demand=0,used=0
 // The power desk needs the next complete night (remaining night if dark)
 // and a 24 h trace. Extend the same projection past the sunset subtotal.
 const darkFrom=w.sun.vis?dusk:tick
 const sunrise=detailed?Math.round((w.sun.vis?P.nextLightChange(end+DT,w):dawn)*30):0
 const traceEnd=detailed?tick+86400*30:0,trace=[]
 const limit=Math.max(dusk,sunrise,traceEnd)
 let atSunset,atDawn,unmet=0
 while(tick<limit&&!w.tip){
  const s=interval(w,tick,false,true)
  const next=Math.min(s.end,limit,tick<dusk?dusk:Infinity,tick<sunrise?sunrise:Infinity),dt=(next-tick)/30
  tick=next;w.t=tick/30;w.sun=P.sky(w.t,undefined,w);w.temp=s.temp+s.slope*dt
  plant(w,s,dt,true)
  if(s.mobile)for(const [i,r] of w.rovers.entries()){
   const a=s.mobile[i]
   if(a.initial!=null)packStep(w,r,i,a,dt,true)
  }
  generation+=w.gen*dt/3600;demand+=w.draw*dt/3600;used+=w.draw*w.grid*dt/3600
  if(tick===dusk)atSunset={generation,demand,used,store:w.store,seconds:end-world.t}
  if(detailed){
   if(tick>darkFrom&&tick<=sunrise)unmet+=w.draw*(1-w.grid)*dt/3600
   if(tick===sunrise)atDawn=w.store
   if(s.start<traceEnd){
    const t=Math.min(tick,traceEnd)/30
    const store=t===w.t||w.batteryIsolated?w.store:clamp(s.store+(w.gen-w.draw)*(t-s.start/30)/3600,0,w.cap)
    trace.push({t,gen:w.gen,used:w.draw*w.grid,store})
   }
  }
  if(w.jobs[0]?.p>=1)w.jobs.shift()
 }
 const result=atSunset||{generation,demand,used,store:w.store,seconds:end-world.t}
 if(detailed)Object.assign(result,{trace,night:{start:darkFrom/30,end:sunrise/30,store:atDawn,unmet}})
 return result
}

// A quicker, explicitly static comparison for the parameter grid. Reuse
// dispatch and reservoir balances. No logistical or construction decisions.
export function staticYear(world,assumptions){
 const w=structuredClone({...world,terrain:null,downlink:null,journal:null,trial:null,span:null,
  jobs:[],order:null,landers:[],events:[],history:[]})
 w.terrain=world.terrain
 w.winter.assumptions=assumptions
 for(const r of w.rovers)Object.assign(r,{v:0,w:0,goal:null,path:null,dig:0,grade:null,
  service:null,hold:0,loading:0,unloading:0,installing:0,ramp:null,waitDock:false})
 beginTrial(w,'screen')
 const pv=[...w.cells.filter(c=>c.k==='pv'),...w.winter.towers.filter(c=>c.ready),...(w.park?.units||[]).filter(c=>c.ready)]
 let tick=w.trial.start
 while(tick<w.trial.end){
  const s=interval(w,tick,false,true)
  trialOrigin(w,s,tick)
  s.end=Math.min(s.end,w.trial.end)
  const dt=(s.end-tick)/30
  tick=s.end
  if(!w.tip)reactorInterval(w,s)
  w.t=tick/30;w.sun=P.sky(w.t,undefined,w);w.temp=s.temp+s.slope*dt
  if(!w.tip){
   plant(w,s,dt,true)
   reactorTick(w,s,dt)
   for(const c of pv){
    if(w.realism.wear||w.realism.life){
     const ambient=pvAmbient(s.rates.pv[c.id].heat,c.cell?240:6)
     const prior=c.kelvin??w.health?.[(c.ridge||c.cell?'tower':'cell')+c.id]?.kelvin??ambient
     c.kelvin=caseTemperature(prior,ambient,dt)
     c.pvCycles=(c.pvCycles||0)+cycles(c.kelvin-prior)
    }
    if(w.realism.charged){
     const tau=chargedTau(w.sun.el-w.sun.horizon,dt)
     if(tau)c.plantDust=(c.plantDust||Array(8).fill(0)).map(v=>v+tau)
    }
   }
   if(s.mobile)for(const [i,r] of w.rovers.entries()){
    const a=s.mobile[i]
    if(a.initial!=null){
     packStep(w,r,i,a,dt,true)
     if(r.kwh>capacity(r)-1e-12)r.kwh=capacity(r)
     if(r.kwh<1e-12)r.kwh=0
    }
   }
  }
  trialTick(w,s,tick)
 }
 return w.trial
}
