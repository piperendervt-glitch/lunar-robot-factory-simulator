import {SOIL,SOLAR,SUPPLY,groundTemperature,terrainLight,sky,clamp} from './physics.mjs'
import {ground} from './terrain.mjs'
import {dock} from './realism.mjs'
import {corners,shelter,memberInterference} from './building-space.mjs'
import {doseRate,spaceDoseRate,thickness} from './reactor.mjs'
import {solarStorm} from './radio.mjs'
import {draw,record} from './incidents.mjs'
import {hitProbability} from './reliability.mjs'
import {atmospheres,shells,HAB_DAY,MIN_COVER,TEST_SECONDS,pressureCase,gasPressure,
 membrane,gasLoss,leakRate,replenish,humidity,saturation,roomHeat,roomWatts,heatRejection,mixShare} from './habitat-physics.mjs'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const overlap=(a,b,r)=>Math.abs(a.x-b.x)<r&&Math.abs(a.y-b.y)<r
const facing=(a,b)=>a.kind==='pod'||(a.rot%2?a.x===b.x:a.y===b.y)
const mates=(a,b)=>distance(a,b)===2&&facing(a,b)&&facing(b,a)
const lookup=(w,id)=>w.habitats.find(h=>h.id===id)
const cornerHeights=(w,x,y)=>corners.map(([dx,dy])=>ground(x+dx,y+dy,w))
const failure=w=>w.realism.scatter?.03:w.realism.structure?.01:0

function clearance(w,p){
 if(distance(p,dock)>(p.extended?95:32))return 'length'
 if(w.habitats?.some(a=>overlap(a,p,2))||w.buildings?.some(a=>overlap(a,p,2)))return 'site'
 if(p.x>-9&&p.x<2.4&&Math.abs(p.y)<3.9||[...w.cells,...w.jobs.map(j=>j.dest)].some(c=>c&&memberInterference({...p,sand:0},c))||
  w.rovers.some(r=>overlap(r,p,1.58))||w.fission&&distance(p,w.fission)<3||
  w.winter.towers.some(a=>distance(p,a)<3)||w.port.ready&&distance(p,w.port)<3.5||
  [...w.landers,w.order].some(l=>l&&distance(p,l)<1.42+1.6*SUPPLY[l.tier].scale)||
  w.lines.some(l=>l.points.some(a=>overlap(a,p,1.25))))return 'site'
 if(!w.terrain.estimated){
  const feet=cornerHeights(w,p.x,p.y)
  if(Math.max(...feet)-Math.min(...feet)>.4||ground(p.x,p.y,w)>p.z)return 'grade'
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
  ![x,y].every(a=>Number.isInteger(a)&&Math.abs(a)<1100)||![extended,window,patch].every(a=>typeof a==='boolean'))
  return {err:'invalid',parts:{},seconds:0}
 const z=Math.max(...cornerHeights(w,x,y))+.1
 const p={kind,x,y,z,rot,mode,extended,window,patch}
 const parts={[shells[kind].kit]:1,earthDock:1,feed:12,plate:1}
 if(window)parts.earthWindow=1
 if(patch)parts.earthPatch=1
 if(extended)Object.assign(parts,{plate:2,radiator:1,cable:1})
 const links=w.habitats?.filter(a=>mates(a,p)).length||0
 const seconds=48+8*links+8*Number(window)+12*Number(extended)
 return {...p,parts,seconds,links,err:clearance(w,p),risk:kind==='lock'?0:failure(w),forecast:pressureCase(kind,mode)}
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
 }else return 'invalid'
 w.span=null
 return ''
}

// The heater, gas vaporiser, fan and coolant pump share a circuit. A
// closed valve still permits air treatment and thermal control.
const pumping=h=>h.on&&h.refill&&!h.checking
const filling=h=>h.o+h.n<h.targetO+h.targetN-.0001
const kW=h=>h.broken?0:(h.motor?.06:0)+(h.repair?.15:0)+(h.on?.07+(h.kelvin<292?.4:h.kelvin>294?.03:0)+
 (pumping(h)&&filling(h)?.45:0):0)
export function habitatLoad(w,load){
 if(!w.habitats?.length)return null
 return load('habitat','habitat',w.habitats.reduce((sum,h)=>sum+kW(h),0))
}
// Fixed minute samples, on the same clock as charged dust and panel hits.
// The cache has no effect on a resumed mission or a shorter frame.
const weather=new WeakMap()
function environment(w,h){
 const minute=Math.floor(w.t/60)
 let a=weather.get(h)
 if(!a||a.minute!==minute||a.rev!==w.rev||a.terrain!==w.terrain||a.ground!==w.terrain.rev){
  const sun=sky(minute*60,undefined,w),cover=shelter(w,h)
  const light=terrainLight(sun,h.x,h.y,h.z+1.5,w)
  const solar=SOLAR*light*(shells[h.kind].area*.02+(h.window?.07:0))*(cover?.thermal??1)
  const terrain=groundTemperature(sun,h.x,h.y,w)
  a={minute,rev:w.rev,terrain:w.terrain,ground:w.terrain.rev,
   q:{solar,terrain,sand:cover?.sand||0,meteor:cover?.meteor??1}}
  weather.set(h,a)
 }
 return a.q
}
export function habitatDose(w,h,sand,storm=false,kw=w.fission?.running?10:0){
 const f=w.fission
 const reactor=kw&&f?doseRate(distance(h,f),thickness(f.shield),kw):0
 return reactor+spaceDoseRate(storm,sand*SOIL.rho)
}
const waterStock=w=>w.habSource==='base'?w.water:w.habSource==='rfc'?w.winter.water:
 (w.habWater||0)+10*(w.equipment.earthWater||0)
const nitrogenStock=w=>(w.habNitrogen||0)+20*(w.equipment.earthN2||0)
export function habitatInterval(w,s,until){
 if(!w.habitats?.length)return
 const storm=w.realism.radiation&&solarStorm(w.seed,w.t)
 const units=w.habitats.map(h=>{
  const q=environment(w,h)
  const dose=habitatDose(w,h,q.sand,storm,s.rates.fission?.kw||0)-
   (w.realism.radiation?0:spaceDoseRate(false,q.sand*SOIL.rho))
  return {...h,...q,doseRate:dose,demand:kW(h)}
 })
 const demand=units.reduce((sum,h)=>sum+h.demand,0)
 const f=demand?clamp(s.rates.habitat/demand):0
 s.habitat={units,f,cans:w.habCans||0,jugs:w.habJugs||0,nitrogen:w.habNitrogen||0,
  water:w.habWater||0,earthWater:w.equipment.earthWater||0,earthN2:w.equipment.earthN2||0}
 for(const a of units){
  if(a.broken)continue
  if(a.motor&&f)until(a.motor.left/f)
  if(a.repair&&f)until(a.repair/f)
  if(a.checking&&f)until(TEST_SECONDS-a.test)
  if(a.outer||a.hole)until(a.outer?1:10)
 }
}
function puncture(w,h,reason){
 h.hole=true;h.tested=h.checking=false;h.test=0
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
function treat(w,h,seconds){
 if(!seconds)return 0
 const removed=Math.min(h.co2,1e-6*seconds)
 h.co2-=removed;h.scrubbed+=removed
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
  h.waterUsed+=water;steam=water+reused
 }
 h.vapour+=steam
 return steam
}
function charge(w,h,a,seconds){
 if(!seconds||!pumping(a))return 0
 const limit=(filling(a)?.001:.000001)*seconds
 const o=replenish(h.o,h.targetO,w.oxygen,limit)
 const n=replenish(h.n,h.targetN,nitrogenStock(w),limit-o)
 if(w.habNitrogen<n){w.habNitrogen+=20;w.equipment.earthN2--;w.habCans++}
 w.habNitrogen-=n;w.oxygen-=o
 h.n+=n;h.o+=o;h.nUsed+=n;h.oUsed+=o
 return o
}
const species=['o','n','co2','vapour']
function advanceRoom(w,h,a,dt,f,end){
 if(a.broken)f=0
 const active=a.on?f:0
 h.kelvin=a.kelvin
 h.checking=a.checking;h.test=a.test
 h.kw=a.demand*f
 h.energy=a.energy+h.kw*dt/3600
 h.solar=a.solar
 h.radiator=a.kelvin>294?active*heatRejection(a.kelvin,a.terrain,a.extended?1.35:.9):0
 h.dose=a.dose+a.doseRate*dt/3600
 const loss=gasLoss(1,dt,leakRate(a.hole,a.outer))
 h.leaked=a.leaked
 for(const k of species){
  h[k]=a[k]*(1-loss)
  h.leaked+=a[k]*loss
 }
 for(const k of ['nUsed','oUsed','waterUsed','condensate','scrubbed'])h[k]=a[k]
 const oxygen=charge(w,h,a,dt*active)
 // A sealed calibration ampoule in the imported dock provides the only
 // CO2 source before people arrive. Open it once with the first gas.
 if(!a.sample&&h.o+h.n>0){h.sample=true;h.co2+=.002}
 const steam=h.o+h.n>0?treat(w,h,dt*active):0
 // Surplus vaporiser heat is dissipated at the exterior manifold.
 const watts=roomWatts(h.solar,h.kw,h.radiator,pumping(a)&&filling(a)?450*f:0,oxygen,steam,dt)
 h.kelvin=roomHeat(a.kelvin,a.terrain,watts,dt)
 h.repair=Math.max(0,a.repair-f*dt)
 if(end&&a.repair&&h.repair<1e-8){h.repair=0;h.hole=false}
 const kpa=gasPressure(h)
 h.inflate=Math.max(a.inflate,clamp(kpa/5))
 if(!end)return
 if(a.inflate<1&&h.inflate===1&&draw(w.seed,'inflate',h.id)<failure(w))puncture(w,h,'inflate')
 const tick=Math.round(w.t*30)
 if(w.realism.meteor&&tick%1800===0&&!h.hole){
  const exposed=shells[h.kind].area*.01*a.meteor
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
 const isolated=!h.outer&&!h.doors.some(d=>d.open)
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
export function habitatStep(w,s,dt,end){
 const j=s.habitat
 if(!j)return
 w.habLink=s.rates.loads?.[0]?.fraction===1
 w.habWater=j.water;w.habNitrogen=j.nitrogen;w.habCans=j.cans;w.habJugs=j.jugs
 w.equipment.earthWater=j.earthWater;w.equipment.earthN2=j.earthN2
 for(let i=0;i<j.units.length;i++)advanceRoom(w,w.habitats[i],j.units[i],dt,j.f,end)
 mix(w.habitats)
 for(let i=0;i<j.units.length;i++){
  const h=w.habitats[i],shell=shells[h.kind]
  h.pressure=gasPressure(h)/Math.max(h.inflate,.001)
  if(end&&!h.hole&&membrane(h.pressure,shell.radius,shell.mm).stress>150)puncture(w,h,'pressure')
  verify(h,j.units[i],dt,j.f,end)
  finishCycle(w,h,j.units[i],dt,j.f,end)
 }
}

export function readiness(w){
 const rooms=w.habitats||[],pods=rooms.filter(h=>h.kind==='pod')
 const tested=pods.some(h=>h.tested)
 const connected=components(rooms,false).length===1
 const town=connected&&pods.length>=3&&rooms.some(h=>h.kind==='tunnel')&&rooms.every(h=>h.inflate===1&&!h.broken)
 const sealed=h=>h.tested&&!h.hole&&pressureGood(h)&&!h.outer
 const climate=h=>h.on&&h.kw>0&&h.kelvin>=280&&h.kelvin<=304&&humidity(h)>=.25&&humidity(h)<=.75&&h.co2<.001
 const refuge=pods.some(h=>sealed(h)&&h.doors.every(d=>!d.open))
 const lock=rooms.some(h=>h.kind==='lock'&&sealed(h))
 const sand=rooms.length?Math.min(...rooms.map(h=>shelter(w,h)?.sand||0)):0
 let o=.8,n=0,water=3
 for(const h of rooms){
  const loss=gasLoss(1,HAB_DAY,leakRate(h.hole,h.outer))
  o+=loss*h.o;n+=loss*h.n;water+=loss*h.vapour
 }
 const airDays=Math.min(w.oxygen/o,n?nitrogenStock(w)/n:Infinity)
 const waterDays=waterStock(w)/water
 const checks={town,pressure:tested&&rooms.every(sealed),climate:!!rooms.length&&rooms.every(climate),
  shield:sand>=MIN_COVER,air:airDays>=3,water:waterDays>=3,escape:refuge&&lock,
  radio:!w.tip&&(w.radio?w.radio.power&&w.radio.mbps>0:w.habLink??w.grid>0)}
 return {checks,tested,town,ready:Object.values(checks).every(Boolean),sand,airDays,waterDays,
  oxygen:w.oxygen,nitrogen:nitrogenStock(w),water:waterStock(w)}
}
