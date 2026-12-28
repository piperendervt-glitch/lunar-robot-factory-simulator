import {parkFootprint} from './park-space.mjs'
import {SOIL,SOLAR,SUPPLY,groundTemperature,terrainLight,sky,clamp} from './physics.mjs'
import {ground,NEAR_ICE,ICE_BASIN} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {dock} from './realism.mjs'
import {corners,shelter,memberInterference,blocksEntry} from './building-space.mjs'
import {doseRate,spaceDoseRate,thickness} from './reactor.mjs'
import {nuclearDose} from './nuclear.mjs'
import {solarStorm} from './radio.mjs'
import {draw,record} from './incidents.mjs'
import {hitProbability} from './reliability.mjs'
import {deepPlan,shellParts,skinArea,weldLot,vessel,seamRate,proofRatio,proofSeconds,rockK,rejection,rock,roofStress,crown,groundReport} from './deep.mjs'
import {LONG_DAYS,LONG_COVER,stayDose} from './safety-physics.mjs'
import {metabolism,diet,residentLoad,partials,roomLeak,combustion,fireIndex,sealWear,forecastDose,limits} from './safety-physics.mjs'
import {roomSpec,service,atmospheres,shells,HAB_DAY,MIN_COVER,TEST_SECONDS,pressureCase,gasPressure,
 membrane,gasLoss,replenish,humidity,saturation,roomHeat,roomWatts,heatRejection,mixShare} from './habitat-physics.mjs'

import {homeTrial} from './home.mjs'
// Rooms of the control tower and its way. Nobody lives there.
const annex=h=>['gate','shaft','cab','passage'].includes(h.room)
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const overlap=(a,b,r)=>Math.abs(a.x-b.x)<r&&Math.abs(a.y-b.y)<r
const facing=(a,b)=>a.kind==='pod'||(a.rot%2?a.x===b.x:a.y===b.y)
const mates=(a,b)=>!a.home&&!b.home&&distance(a,b)===2&&facing(a,b)&&facing(b,a)
const lookup=(w,id)=>w.habitats.find(h=>h.id===id)
const cornerHeights=(w,x,y)=>corners.map(([dx,dy])=>ground(x+dx,y+dy,w))
const failure=w=>w.realism.scatter?.03:w.realism.structure?.01:0

import {driverFootprint} from './driver-physics.mjs'
import {podBlocked} from './town-space.mjs'
import {standing} from './yards.mjs'
function clearance(w,p){
 if(podBlocked(w,p.x,p.y,1.42)||driverFootprint(w,p.x,p.y,1.42,true))return 'site'
 if(distance(p,dock)>(p.extended?95:32))return 'length'
 if(w.crew?.eva?.phase==='outside'&&overlap(w.crew.eva,p,1.21))return 'site'
 if(p.entryFace!=null&&(w.habitats?.some(a=>blocksEntry(p,a))||w.buildings?.some(a=>blocksEntry(p,a))))return 'portal'
 if(w.habitats?.some(a=>overlap(a,p,2))||w.buildings?.some(a=>overlap(a,p,2)))return 'site'
 if(p.x>-9&&p.x<2.4&&Math.abs(p.y)<3.9||[...standing(w),...w.jobs.map(j=>j.dest)].some(c=>c&&memberInterference({...p,sand:0},c))||
  w.rovers.some(r=>overlap(r,p,1.58))||w.fission&&distance(p,w.fission)<3||
  parkFootprint(w,p.x,p.y,2)||w.winter.towers.some(a=>distance(p,a)<3)||w.port.ready&&distance(p,w.port)<3.5||
  [...w.landers,w.order].some(l=>l&&distance(p,l)<1.42+SUPPLY[l.tier].foot)||
  w.lines.some(l=>l.points.some(a=>overlap(a,p,1.25))))return 'site'
 if(!w.terrain.estimated){
  const feet=cornerHeights(w,p.x,p.y)
  if(!p.method&&(Math.max(...feet)-Math.min(...feet)>.4||ground(p.x,p.y,w)>p.z))return 'grade'
  if(w.habitats?.some(a=>mates(a,p)&&Math.abs(p.z-a.z)>.2))return 'grade'
 }
 if(p.kind==='lock'&&w.habitats?.filter(a=>mates(a,p)).length>1||
  w.habitats?.some(a=>(a.broken||a.kind==='lock'&&a.doors.length>0)&&mates(a,p)))return 'site'
 return ''
}
// The construction scheduler reserves and carries the complete bill
// including a separate rigid manifold, seal and umbilical at every bay.
export function habitatQuote(w,plan={}){
 const {kind,x,y,rot=0,mode='air',extended=false,window=false,patch=false}=plan
 if(!Object.hasOwn(shells,kind)||!Object.hasOwn(atmospheres,mode)||![0,1,2,3].includes(rot)||
  ![x,y].every(Number.isInteger)||!surveyed(x,y)||![extended,window,patch].every(a=>typeof a==='boolean'))
  return {err:'invalid',parts:{},seconds:0}
 const z=Math.max(...cornerHeights(w,x,y))+.1
 const p={kind,x,y,z,rot,mode,extended,window,patch}
 const parts={[shells[kind].kit]:1,earthDock:1,feed:12,plate:1}
 if(window)parts.earthWindow=1
 if(patch)parts.earthPatch=1
 if(extended)Object.assign(parts,{plate:2,radiator:1,cable:1})
 const adjacent=w.habitats?.filter(a=>mates(a,p))||[],links=adjacent.length
 if(w.habitats?.some(a=>blocksEntry(a,p)))return {err:'portal',parts:{},seconds:0}
 if(plan.shell&&plan.shell!=='cloth'){
  const d=deepPlan(w,{...plan,...p},adjacent)
  if(d.err)return {err:d.err,parts:{},seconds:0}
  delete d.err
  Object.assign(p,d)
  shellParts(p,parts)
 }else if(plan.method)return {err:'lining',parts:{},seconds:0}
 const seconds=48+8*links+8*Number(window)+12*Number(extended)+(p.shell?36:0)
 const forecast=pressureCase(kind,mode)
 if(p.shell)Object.assign(forecast,{mm:p.mm},membrane(forecast.kpa,forecast.radius,p.mm))
 return {...p,parts,seconds,links,err:clearance(w,p),risk:kind==='lock'||p.shell?0:failure(w),forecast}
}

export function finishHabitat(w,plan){
 const {kind,x,y,rot=0,mode='air',extended=false,window=false,patch=false}=plan
 const feet=cornerHeights(w,x,y),z=Math.max(...feet)+.1
 const target=pressureCase(kind,mode)
 const h={id:w.uid++,kind,x,y,z,bottom:Math.min(...feet),feet,groundRev:w.terrain.rev,rot,window,mode,extended,patch,
  doors:[],on:false,refill:false,outer:false,
  targetO:target.o,targetN:target.n,
  inflate:kind==='lock'?1:0,volume:shells[kind].volume,pressure:0,kelvin:groundTemperature(w.sun,x,y,w),
  o:0,n:0,co2:0,vapour:0,condensate:0,scrubbed:0,leaked:0,waterUsed:0,oUsed:0,nUsed:0,
  hole:false,repair:0,test:0,tested:false,checking:false,since:w.t,dose:0,energy:0,kw:0,solar:0,radiator:0}
 if(plan.shell&&plan.shell!=='cloth'){
  for(const k of ['shell','si','mm','use','method','support','depth','surface','entry','entryFace','insulated'])if(plan[k]!=null)h[k]=plan[k]
  h.inflate=1
  if(h.shell==='iron')weldLot(w,h)
  else h.seam=seamRate(h.shell)
  if(h.use==='shop')h.blanks=1
  if(h.method){
   h.z=plan.z;h.bottom=h.z-.1;h.feet=feet.map(()=>h.bottom)
   h.meanK=distance(h,NEAR_ICE)<=3||distance(h,ICE_BASIN)<=5?85:145
   h.kelvin=rockK(h.kelvin,h.depth,h.meanK)
   h.cooling=true
   if(h.method==='adit'){
    h.bearing=rock(w,h).bearing
    h.roofLoad=roofStress(h.depth)
   }
  }
 }
 for(const a of w.habitats??=[])if(mates(a,h)&&Math.abs(a.z-h.z)<=.2){
  a.doors.push({to:h.id,open:false})
  h.doors.push({to:a.id,open:false})
 }
 w.habitats.push(h)
 w.rev++
 w.span=null
 return h
}
export function habitatCommand(w,id,action,value){
 const h=w.habitats&&lookup(w,id)
 if(w.tip)return 'down'
 if(!h)return 'missing'
 if(h.broken)return 'state'
 if((['open','close','outer'].includes(action)&&h.hand)||(['open','close'].includes(action)&&lookup(w,value)?.hand))return 'busy'
 if(action==='start'||action==='stop'){
  h.on=h.refill=action==='start'
  if(!h.on){h.test=0;h.checking=false}
 }else if(action==='water'){
  if(!['cargo','base','rfc'].includes(value))return 'invalid'
  w.habSource=value
 }else if(action==='refill'){
  if(typeof value!=='boolean')return 'invalid'
  h.refill=value
 }else if(action==='outer'){
  if(typeof value!=='boolean'||h.kind!=='lock')return 'invalid'
  if(h.motor)return 'busy'
  h.motor={to:0,open:value,left:2}
 }else if(action==='open'||action==='close'){
  const a=lookup(w,value),d=h.doors.find(d=>d.to===value)
  if(!a||!d||h.inflate<1||a.inflate<1)return 'state'
  if(h.motor||a.motor?.to===id)return 'busy'
  h.motor={to:value,open:action==='open',left:2}
 }else if(action==='patch'){
  if(!h.hole||!h.patch||h.repair)return 'state'
  h.patch=false;h.repair=600
 }else if(action==='proof'){
  if(h.shell!=='iron'||!h.tested||!h.on||h.proof||h.relief||h.outer||h.doors.some(d=>d.open))return 'state'
  h.proof=1;h.hold=0;h.proven=false;h.refill=true
  h.targetO*=proofRatio;h.targetN*=proofRatio
 }else if(action==='cooling'&&h.method&&typeof value==='boolean'){
  h.cooling=value
 }else if(action==='press'&&h.use==='shop'){
  if(!h.blanks||h.patch||h.pressing)return 'state'
  h.pressing=900;h.blanks--
 }else if(action==='heatOnly'&&h.shell){
  h.on=true;h.refill=false
 }else return 'invalid'
 w.span=null
 return ''
}

// The heater, gas vaporiser, fan and coolant pump share a circuit. A
// closed valve still permits air treatment and thermal control.
const pumping=h=>h.on&&h.refill&&!h.checking
const filling=h=>h.o+h.n<h.targetO+h.targetN-.0001
export const suited=(c,p)=>c.eva?.person===p.id&&c.eva.suited
const occupants=(w,h)=>w.crew?.enabled&&w.crew.people.length?w.crew.people.reduce((n,p)=>n+Number(p.health!=='dead'&&p.room===h.id&&!suited(w.crew,p)),0):0
const kW=(w,h,n=occupants(w,h))=>h.broken?0:(h.motor?.06:0)+(h.repair?.15:0)+(h.inspection?.05:0)+(h.suitKW||0)+
 (h.on?service(h).fan+n*residentLoad(w.crew?.recycle)+(h.kelvin<292?service(h).heater:h.kelvin>294?.03:0)+(h.pressing?.35:0)+
 (h.method&&h.cooling?.045:0)+(h.proof?.05:0)+
 (pumping(h)&&filling(h)?.45*service(h).gas:0):0)
export function habitatLoad(w,load){
 if(!w.habitats?.length)return null
 return load('habitat','habitat',w.habitats.reduce((sum,h)=>sum+kW(w,h),0))
}
// Fixed minute samples, on the same clock as charged dust and panel hits.
// The cache has no effect on a resumed mission or a shorter frame.
const weather=new WeakMap()
function environment(w,h,minute,skySample){
 let a=weather.get(h)
 if(!a||a.minute!==minute||a.rev!==w.rev||a.terrain!==w.terrain||a.ground!==w.terrain.rev){
  const sun=skySample.sun??=sky(minute*60,undefined,w),cover=shelter(w,h)
  // The roof of a buried room has no direct solar input. Its surface
  // radiator still sees the local terrain temperature below.
  const light=h.method?0:terrainLight(sun,h.x,h.y,h.z+1.5,w)
  const solar=SOLAR*light*(roomSpec(h).area*.02+(h.window?.07:0)+(roomSpec(h).glass||0))*(cover?.thermal??1)
  const terrain=groundTemperature(sun,h.x,h.y,w)
  a={minute,rev:w.rev,terrain:w.terrain,ground:w.terrain.rev,
   q:{solar,terrain:h.method?rockK(terrain,h.depth,h.meanK):cover?.buried?145:terrain,skin:terrain,sand:cover?.sand||0,meteor:cover?.meteor??1}}
  weather.set(h,a)
 }
 return a.q
}
export function habitatDose(w,h,sand,storm=false,kw=w.fission?.running?10:0){
 const f=w.fission
 const reactor=kw&&f?doseRate(distance(h,f),thickness(f.shield),kw):0
 return reactor+nuclearDose(w,h)+spaceDoseRate(storm,sand*SOIL.rho)
}
export const waterStock=w=>w.habSource==='base'?w.water:w.habSource==='rfc'?w.winter.water:
 (w.habWater||0)+10*(w.equipment.earthWater||0)
const nitrogenStock=w=>(w.habNitrogen||0)+20*(w.equipment.earthN2||0)
export function habitatInterval(w,s,until){
 if(!w.habitats?.length)return
 const storm=w.realism.radiation&&solarStorm(w.seed,w.t)
 const minute=Math.floor(w.t/60),skySample={}
 const units=w.habitats.map(h=>{
  const q=environment(w,h,minute,skySample)
  const kw=s.rates.fission?.kw||0
  // With both sources off, the background term is subtracted from itself.
  const dose=!kw&&!w.realism.radiation&&!w.heavy?.length?0:habitatDose(w,h,q.sand,storm,kw)-
   (w.realism.radiation?0:spaceDoseRate(false,q.sand*SOIL.rho))
  const count=occupants(w,h)
  // A mechanical interval ends in this tick, with no saved origin.
  // Snapshot just the inputs used by a switched-off, empty room. In
  // particular, wear and gas must still be their pre-integration values.
  if(s.fast&&!count&&!h.on&&!h.fire&&!h.broken&&!h.motor&&!h.repair&&!h.inspection&&
   !h.hole&&!h.proof&&!h.relief&&!h.vent&&!h.outer&&!h.pressing&&!h.checking&&!h.suitKW)
   return {solar:q.solar,terrain:q.terrain,skin:q.skin,meteor:q.meteor,doseRate:dose,demand:kW(w,h,count),count,
    on:h.on,kelvin:h.kelvin,checking:h.checking,test:h.test,energy:h.energy,extended:h.extended,
    method:h.method,cooling:h.cooling,depth:h.depth,dose:h.dose,seam:h.seam,volume:h.volume,
    o:h.o,n:h.n,co2:h.co2,vapour:h.vapour,leaked:h.leaked,nUsed:h.nUsed,oUsed:h.oUsed,
    waterUsed:h.waterUsed,condensate:h.condensate,scrubbed:h.scrubbed,wear:h.wear,pressure:h.pressure,
    sample:h.sample,shell:h.shell,insulated:h.insulated,mm:h.mm,kind:h.kind,home:h.home,room:h.room,length:h.length,repair:h.repair,
    inflate:h.inflate,damage:h.damage}
  return {...h,solar:q.solar,terrain:q.terrain,skin:q.skin,sand:q.sand,meteor:q.meteor,
   doseRate:dose,demand:kW(w,h,count),count}
 })
 const demand=units.reduce((sum,h)=>sum+h.demand,0)
 const f=demand?clamp(s.rates.habitat/demand):0
 s.habitat={units,f,cans:w.habCans||0,jugs:w.habJugs||0,nitrogen:w.habNitrogen||0,
  water:w.habWater||0,earthWater:w.equipment.earthWater||0,earthN2:w.equipment.earthN2||0}
 for(const a of units){
  if(a.broken)continue
  if(a.motor&&f)until(a.motor.left/f)
  if(a.repair&&f)until(a.repair/f)
  if(a.inspection&&f)until(a.inspection/f)
  if(a.proof||a.relief)until(5)
  if(a.pressing&&f&&a.on)until(a.pressing/f)
  if(a.fire||a.vent)until(1)
  if(a.checking&&f)until(TEST_SECONDS-a.test)
  if(a.outer||a.hole)until(a.outer?1:10)
 }
}
export function puncture(w,h,reason){
 if(h.proof)releaseProof(h)
 if(h.proven)h.proven=false
 h.wasTested=h.tested
 h.hole=true;h.tested=h.checking=false;h.test=0
 h.puncture=reason
 record(w,reason==='meteor'?'meteor':'failure','habitat'+h.id,reason,1)
}
// A dock skid opens one Earth cylinder or jug at a time. Empty containers
// stay on the lander. Other consumers settle first, including the RFC.
function takeWater(w,kg){
 const dm=Math.min(waterStock(w),kg)
 if(w.habSource==='base')w.water-=dm
 else if(w.habSource==='rfc')w.winter.water-=dm
 else{
  if(w.habWater<dm){
   w.habWater+=10;w.equipment.earthWater--;w.habJugs++
  }
  w.habWater-=dm
 }
 return dm
}
function treat(w,h,a,seconds){
 if(!seconds)return 0
 // The dock's sampler is replaced by a crew-rated regenerative stage.
 // Its measured loading even at partial power includes only captured CO2.
 const rated=a.count||a.scrubber!=null
 const removed=Math.min(h.co2,(rated?.00006:1e-6)*seconds,rated?(1-(a.scrubber||0))*90:Infinity)
 h.co2-=removed;h.scrubbed+=removed
 if(rated)h.scrubber=Math.min(1,(a.scrubber||0)+removed/90)
 const capacity=saturation(h.volume,h.kelvin)
 const desired=.45*capacity-h.vapour
 let steam
 if(desired<0){
  steam=Math.max(-seconds*.00002,desired)
  h.condensate-=steam
 }else{
  const max=Math.min(desired,seconds*.00002)
  const reused=Math.min(max,h.condensate)
  h.condensate-=reused
  const water=takeWater(w,max-reused)
  const flight=w.crew?.enabled?Math.min(w.crew.water,Math.max(0,max-reused-water)):0
  if(flight)w.crew.water-=flight
  h.waterUsed+=water+flight;steam=water+flight+reused
 }
 h.vapour+=steam
 return steam
}
function charge(w,h,a,seconds){
 if(!seconds||!pumping(a))return 0
 const limit=(filling(a)?.001*service(a).gas:.000001)*seconds
 const reserve=w.crew?.enabled?w.crew.oxygen||0:0
 const o=replenish(h.o,h.targetO,w.oxygen+reserve,limit)
 const n=replenish(h.n,h.targetN,nitrogenStock(w),limit-o)
 if(w.habNitrogen<n){w.habNitrogen+=20;w.equipment.earthN2--;w.habCans++}
 const flight=Math.min(o,reserve)
 if(flight)w.crew.oxygen-=flight
 w.habNitrogen-=n;w.oxygen-=o-flight
 h.n+=n;h.o+=o;h.nUsed+=n;h.oUsed+=o
 return o
}
const species=['o','n','co2','vapour']
function breathe(w,h,a,dt,active){
 const c=w.crew
 const m=metabolism(a.count,dt,(c.recycle||0)*active)
 const oxygen=Math.min(h.o,m.oxygen),co2=oxygen*diet.co2/diet.oxygen
 h.o-=oxygen;h.co2+=co2
 const food=Math.min(c.food,m.food),jug=Math.min(c.water,m.water)
 c.food-=food;c.water-=jug
 const water=jug+takeWater(w,m.water-jug)
 const recovered=m.water?m.recovered*water/m.water:0
 c.recovered=(c.recovered||0)+recovered
 c.wasteWater=(c.wasteWater||0)+water
 // Body mass supplies the balance when food is depleted.
 c.residue=(c.residue||0)+food+oxygen-co2
 c.breathed=(c.breathed||0)+oxygen
 c.eaten=(c.eaten||0)+food
 h.dry=water+1e-12<m.water
 h.hungry=food+1e-12<m.food
 return m.watts
}
function hazards(w,h,a,dt,end){
 const enabled=w.crew?.enabled&&(w.crew.arrivals||w.crew.people.length)
 if(!enabled&&!a.fire)return 0
 if(enabled){
  h.wear=Math.min(1,(a.wear||0)+sealWear(a.pressure,dt))
  if(end&&h.wear>=1&&!h.hole&&!a.repair)puncture(w,h,'seam')
 }
 // A worn lead in the pump harness and an energised contact are
 // necessary. Inerting the room or cutting power prevents re-ignition.
 if(!a.on&&!a.fire){h.fire=false;return 0}
 const index=fireIndex(a)
 h.fire=!!a.fire
 const fuel=a.fuel??.1
 if(partials(a).o2<10||!fuel)h.fire=false
 if(!h.fire){
  if(enabled&&end&&fuel&&!(w.t<a.suppressedUntil)&&partials(a).o2>=10&&a.wear>=.8&&a.on&&h.kw*index>=1.5)h.fire=true
  return 0
 }
 const burn=combustion(index,dt,fuel,h.o)
 h.o-=burn.oxygen;h.co2+=burn.co2;h.fuel=fuel-burn.carbon
 return burn.joules/dt
}
function advanceRoom(w,h,a,dt,f,end){
 if(a.broken)f=0
 const active=a.on?f:0
 h.kelvin=a.kelvin
 h.checking=a.checking;h.test=a.test
 h.kw=a.demand*f
 h.energy=a.energy+h.kw*dt/3600
 h.solar=a.solar
 h.radiator=a.kelvin>294?active*heatRejection(a.kelvin,a.terrain,a.extended?1.35:.9):0
 if(a.home&&a.kelvin>294)h.radiator=active*heatRejection(a.kelvin,a.skin,service(a).radiator||.9)
 if(a.method){
  h.wall=a.terrain;h.skin=a.skin
  h.radiator=a.cooling&&a.kelvin>294?active*rejection(a.kelvin,a.skin,a.depth,a.extended?2.7:1.8):0
 }
 if(a.pressing){
  h.pressing=Math.max(0,a.pressing-active*dt)
  if(end&&h.pressing<1e-7){h.pressing=0;h.patch=true}
 }
 h.dose=a.dose+a.doseRate*dt/3600
 const excess=a.relief?Math.max(0,a.o+a.n-a.targetO-a.targetN):0
 const bleed=excess?Math.min(excess,.002*dt)/(a.o+a.n):0
 const normal=gasLoss(1,dt,roomLeak(a)),loss=normal+bleed*(1-normal)
 if(end&&a.relief&&excess<=.002*dt)h.relief=false
 const remain=1-loss
 h.leaked=a.leaked
 h.o=a.o*remain;h.leaked+=a.o*loss
 h.n=a.n*remain;h.leaked+=a.n*loss
 h.co2=a.co2*remain;h.leaked+=a.co2*loss
 h.vapour=a.vapour*remain;h.leaked+=a.vapour*loss
 h.nUsed=a.nUsed;h.oUsed=a.oUsed;h.waterUsed=a.waterUsed
 h.condensate=a.condensate;h.scrubbed=a.scrubbed
 const people=a.count?breathe(w,h,a,dt,active):0
 const fire=hazards(w,h,a,dt,end)
 const oxygen=charge(w,h,a,dt*active)
 // A sealed calibration ampoule in the imported dock provides the only
 // CO2 source before people arrive. Open it once with the first gas.
 if(!a.sample&&h.o+h.n>0){h.sample=true;h.co2+=.002}
 const steam=h.o+h.n>0?treat(w,h,a,dt*active):0
 // Surplus vaporiser heat is dissipated at the exterior manifold.
 const watts=roomWatts(h.solar,h.kw,h.radiator,pumping(a)&&filling(a)?450*service(a).gas*f:0,oxygen,steam,dt)
 const net=watts+people+fire-800*(a.suitKW||0)*f
 if(a.shell){
  const wall=a.method?.55:a.insulated?.6:1.2
  h.net=net-wall*(a.kelvin-a.terrain)
  h.kelvin=roomHeat(a.kelvin,a.terrain,net,dt,90000+(a.shell==='iron'?a.mm*skinArea(a.kind)*7.8*450:0),wall)
 }else h.kelvin=roomHeat(a.kelvin,a.terrain,net,dt,service(a).C,service(a).U)
 if(a.inspection){
  h.inspection=Math.max(0,a.inspection-f*dt)
  if(end&&h.inspection<1e-8){
   h.inspection=0;h.checkedAt=w.t;h.wear=0
   // The dock's press can reseat a failed separator membrane only
   // after venting the unoccupied chamber. A live swap uses a backup.
   if(h.scrubber<1||!a.count&&gasPressure(h)<1)h.scrubber=0
  }
 }
 h.repair=Math.max(0,a.repair-f*dt)
 if(end&&a.repair&&h.repair<1e-8){
  h.repair=0;h.hole=false;h.wear=0;h.puncture='';h.wasTested=false
  if(h.shell)h.seam=seamRate(h.shell)
 }
 const kpa=gasPressure(h)
 h.inflate=Math.max(a.inflate,clamp(kpa/5))
 if(!end)return
 if(a.inflate<1&&h.inflate===1&&draw(w.seed,'inflate',h.id)<failure(w))puncture(w,h,'inflate')
 const tick=Math.round(w.t*30)
 if(w.realism.meteor&&tick%1800===0&&!h.hole){
  const exposed=roomSpec(h).area*.01*a.meteor
  if(draw(w.seed,'habitat:'+h.id,tick/1800)<hitProbability(exposed,Math.min(60,w.t-h.since)))puncture(w,h,'meteor')
 }
}
function finishCycle(w,h,a,dt,f,end){
 if(!h.broken&&a.motor){
  const {to,open,left}=a.motor
  h.motor={to,open,left:Math.max(0,left-f*dt)}
  if(end&&h.motor.left<1e-8){
   if(to){
    h.doors.find(d=>d.to===to).open=open
    lookup(w,to).doors.find(d=>d.to===h.id).open=open
   }else h.outer=open
   h.motor=null
  }
 }
 if(end&&h.method&&h.groundRev!==w.terrain.rev){
  h.groundRev=w.terrain.rev
  h.surface=ground(h.x,h.y,w)
  h.depth=Math.max(0,h.surface-h.z-crown)
  if(h.method==='adit')h.roofLoad=roofStress(h.depth)
  if(h.surface<h.z&&!h.broken){h.broken=true;puncture(w,h,'foundation')}
 }
 if(end&&h.groundRev!==w.terrain.rev){
  h.groundRev=w.terrain.rev
  const feet=cornerHeights(w,h.x,h.y)
  h.feet??=feet
  h.bottom??=Math.min(...feet)
  if(!h.broken&&feet.some((v,i)=>Math.abs(v-h.feet[i])>.10)){
   h.broken=true
   puncture(w,h,'foundation')
  }
  if(h.broken){
   h.bottom=Math.min(...feet);h.z=Math.max(...feet)+.1
   w.rev++
  }
 }
}
// Equalise only the component joined by open hatches. For fixed wall
// temperatures, common partial pressure implies n_i proportional to V_i/T_i.
function components(rooms,onlyOpen){
 const pool=new Map(rooms.map(h=>[h.id,h])),groups=[]
 for(const h of pool.values()){
  const group=[h]
  pool.delete(h.id)
  for(const a of group)for(const d of a.doors)if((!onlyOpen||d.open)&&pool.has(d.to)){
   group.push(pool.get(d.to));pool.delete(d.to)
  }
  groups.push(group)
 }
 return groups
}
function mix(rooms){
 if(!rooms.some(h=>h.doors.some(d=>d.open)))return
 for(const group of components(rooms,true))if(group.length>1){
  const sum=group.reduce((n,h)=>n+h.volume/h.kelvin,0)
  for(const k of species){
   const total=group.reduce((n,h)=>n+h[k],0)
   for(const h of group)h[k]=total*mixShare(h.volume,h.kelvin,sum)
  }
 }
}
function pressureGood(h){
 const c=atmospheres[h.mode]
 const partial=h.o*8.314*h.kelvin/(32*h.volume)
 return Math.abs(h.pressure/c.kpa-1)<.05&&Math.abs(partial/(c.kpa*c.o2)-1)<.05
}
function verify(h,a,dt,f,end){
 if(h.tested)return
 const isolated=!h.outer&&!h.vent&&!h.doors.some(d=>d.open)
 if(!h.on||!f||!isolated||h.hole||!pressureGood(h)||h.kelvin<280||h.kelvin>304){
  h.test=0;h.checking=false
 }else if(!a.checking){
  if(end){h.checking=true;h.initialGas=h.o+h.n}
 }else{
  h.test=Math.min(TEST_SECONDS,a.test+dt)
  if(end&&h.test>=TEST_SECONDS-1e-8){
   h.tested=h.initialGas-h.o-h.n<=h.initialGas*.01*TEST_SECONDS/HAB_DAY
   h.checking=false
   if(!h.tested)h.test=0
  }
 }
}
function releaseProof(h){
 h.proof=0;h.relief=true
 const target=pressureCase(h.kind,h.mode)
 h.targetO=target.o;h.targetN=target.n
}
function pressureStep(w,h,a,dt,f,end){
 if(!h.hole&&end){
  const v=vessel(h)
  if(v.margin<0)puncture(w,h,h.shell==='glass'?'pressure':vessel(h,h.pressure,293).margin>=0?'brittle':'weld')
  else if(h.seam*HAB_DAY>.01&&h.pressure>5)puncture(w,h,'weld')
 }
 if(h.method==='adit'&&!h.broken){
  const excess=Math.max(0,h.roofLoad/h.bearing-1)
  h.damage=(a.damage||0)+excess*dt/3600
  if(end&&h.damage>=1){h.broken=true;puncture(w,h,'collapse');w.rev++}
 }
 if(!h.proof)return
 const good=h.on&&f>0&&!h.hole&&!h.vent&&!h.outer&&!h.doors.some(d=>d.open)&&
  h.pressure>=atmospheres[h.mode].kpa*proofRatio*.99
 h.hold=good?a.hold+dt*f:0
 if(end&&(!h.on||h.hold>=proofSeconds)){
  h.proven=h.hold>=proofSeconds
  if(h.proven)h.proofAt=w.t
  releaseProof(h)
 }
}
export function habitatStep(w,s,dt,end){
 const j=s.habitat
 if(!j)return
 w.habLink=s.rates.loads?.[0]?.fraction===1
 w.habWater=j.water;w.habNitrogen=j.nitrogen;w.habCans=j.cans;w.habJugs=j.jugs
 w.equipment.earthWater=j.earthWater;w.equipment.earthN2=j.earthN2
 for(let i=0;i<j.units.length;i++)advanceRoom(w,w.habitats[i],j.units[i],dt,j.f,end)
 mix(w.habitats)
 for(let i=0;i<j.units.length;i++){
  const h=w.habitats[i],shell=roomSpec(h)
  h.pressure=gasPressure(h)/Math.max(h.inflate,.001)
  if(h.shell)pressureStep(w,h,j.units[i],dt,j.f,end)
  else if(end&&!h.hole&&membrane(h.pressure,shell.radius,shell.mm).stress>150)puncture(w,h,'pressure')
  verify(h,j.units[i],dt,j.f,end)
  finishCycle(w,h,j.units[i],dt,j.f,end)
 }
 if(end&&w.heavy?.length)homeTrial(w,h=>sealed(h)&&climate(h)&&partials(h).co2<.5&&!h.fire)
}

const sealed=h=>h.tested&&!h.hole&&pressureGood(h)&&!h.outer&&!h.vent
const climate=h=>h.on&&h.kw>0&&h.kelvin>=280&&h.kelvin<=304&&humidity(h)>=.25&&humidity(h)<=.75
export const residential=h=>h?.kind==='pod'&&!['store','shop','work'].includes(h.use)
// Keep explicit refuges free. With no assignment, retain the original
// installation-order rule (including the one-pod, no-refuge fallback).
export function accommodations(pods){
 const chosen=pods.filter(h=>h.use==='refuge')
 const homes=chosen.length?pods.filter(h=>h.use!=='refuge'):pods.slice(0,Math.max(1,pods.length-1))
 const refuges=chosen.length?chosen:pods.slice(-1)
 const space=pods.length<2?0:homes.reduce((sum,h)=>sum+h.volume,0)
 const escape=Math.max(0,...refuges.map(h=>h.volume))
 return {homes,refuges,space,escape}
}
export function readiness(w,plan){
 const buildings=w.habitats||[]
 const c=w.crew
 let duration=plan?.days
 if(!plan&&c?.enabled&&c.people.length){
  const days=c.ship?.until?Math.max(1,Math.ceil((c.ship.until-w.t)/HAB_DAY)):c.plan?.days||3
  duration=c.ship?.until!=null?Math.ceil((c.ship.until-c.ship.arrived)/HAB_DAY):days
  plan={count:Math.max(1,c.people.filter(p=>p.health!=='dead').length),days,lock:c.lock}
 }else if(!plan&&c?.enabled&&(c.flight||c.planSaved)){
  // Before handover only count supplies and recovery gear on the surface.
  const {count,days}=c.flight?.plan||c.plan
  plan={count,days,lock:c.flight?.lock||c.plan.lock}
 }
 // Check the actual entry route. Before the first lock, the town milestone
 // still requires all the modules to form one connected building.
 const groups=components(buildings,false)
 const entry=buildings.find(h=>h.kind==='lock'&&(!plan?.lock||plan.lock===h.id))
 const cluster=entry&&new Set(groups.find(group=>group.includes(entry)))
 // A tower that is switched off stays behind its closed hatch. While it is
 // in use its air must be as good as that of the rest.
 const joined=entry?buildings.filter(h=>cluster.has(h)):plan?.lock?[]:buildings
 const rooms=joined.some(annex)?joined.filter(h=>!annex(h)||h.on):joined,lived=rooms.filter(h=>!annex(h))
 const pods=rooms.filter(residential)
 const days=plan?.days??3,count=plan?.count??1
 const long=(duration??days)>LONG_DAYS
 const recovery=plan?.recycle||c?.recycle ? .9 : 0
 const tested=pods.some(h=>h.tested)
 const connected=!!entry||groups.length===1
 const homes=lived.filter(h=>h.home)
 const town=connected&&(homes.length?pods.length>=2:pods.length>=3&&lived.some(h=>h.kind==='tunnel'))&&rooms.every(h=>h.inflate===1&&!h.broken)
 const steady=h=>climate(h)&&
  (plan?partials(h).co2<.5&&!(h.scrubber>=1)&&!h.fire:h.co2<.001)
 const {refuges,space}=accommodations(pods)
 const refuge=refuges.some(h=>sealed(h)&&h.volume>=1.75*count&&h.doors.every(d=>!d.open))
 const lock=rooms.some(h=>h.kind==='lock'&&sealed(h))
 const sand=lived.length?Math.min(...lived.map(h=>shelter(w,h)?.sand||0)):0
 const cover=pods.map(h=>shelter(w,h)?.sand||0)
 const deep=pods.length>0&&pods.every((h,i)=>cover[i]>=LONG_COVER||h.depth>0&&['cut','adit'].includes(h.method))
 const annual=plan?Math.max(0,...pods.map((h,i)=>forecastDose(w,h,cover[i]))):0
 const projected=stayDose(annual,days)
 const demand=metabolism(count,HAB_DAY,recovery)
 let o=plan?demand.oxygen:.8,n=0,water=plan?demand.water:3
 for(const h of buildings){
  // Separate buildings can still draw on the same oxygen and water stores.
  const here=rooms.includes(h)
  if(!here&&(!h.on||h.broken))continue
  const loss=gasLoss(1,HAB_DAY,roomLeak(h))
  if(here||h.refill){o+=loss*h.o;n+=loss*h.n}
  water+=loss*h.vapour
 }
 const oxygen=w.oxygen+(plan?(c?.oxygen||0)+(plan.oxygen||0):0)
 const stock=waterStock(w)+(plan?(c?.water||0)+(plan.water||0):0)
 const airDays=Math.min(oxygen/o,n?nitrogenStock(w)/n:Infinity)
 const waterDays=stock/water
 const foodDays=((c?.food||0)+(plan?.food||0))/demand.food
 const checks={town,pressure:tested&&rooms.every(sealed),climate:!!rooms.length&&rooms.every(steady),
  shield:sand>=MIN_COVER&&(!long||deep),air:airDays>=days,water:waterDays>=days,escape:refuge&&lock,
  radio:!w.tip&&(w.radio?w.radio.power&&w.radio.mbps>0:w.habLink??w.grid>0)}
 if(rooms.some(h=>h.shell==='iron'))
  checks.proof=rooms.every(h=>h.shell!=='iron'||!!h.proven&&!h.proof&&!h.relief)
 if(homes.length)checks.trial=homes.every(h=>w.heavy.find(t=>t.id===h.home)?.proved!=null)
 if(rooms.some(h=>h.method))
  checks.cooling=rooms.every(h=>!h.method||!!h.cooling&&h.on&&h.kw>0)
 const tunnels=rooms.filter(h=>h.method==='adit')
 if(tunnels.length)checks.rock=tunnels.every(h=>{
  // Only the operator's survey is admissible here, never the hidden strength.
  const {lo,load}=groundReport(w,h)
  return lo>=load
 })
 if(plan){
  checks.space=space>=3.5*count
  checks.dose=(long?annual:projected)<=limits.annual
  checks.food=foodDays>=days
  checks.supply=!!pods.length&&pods.every(h=>h.refill)
 }
 return {checks,tested,town,ready:Object.values(checks).every(Boolean),sand,airDays,waterDays,long,deep,projected,space,entry:entry?.id,
  oxygen,nitrogen:nitrogenStock(w),water:stock,foodDays,annual,days,count}
}
