// Body-fixed geodetic positions on Ryugu. SI throughout, including electrical and heat
// ledgers (J). The relay calls surfaceCommand only at packet reception.
import {SIGMA,G0,MIRROR,clamp} from './physics.mjs'
import {PACK,CHARGER} from './realism.mjs'
import {batteryKW,DISCHARGE_EFF,roverModel,SETPOINT,heatLeak,sleepHeat,thermalRate,trackerWatts,CELL_EFF} from './rover.mjs'
import {coldLoad} from './traverse.mjs'
import {componentMass} from './machines.mjs'
import {townCargo} from './town-cargo.mjs'
import {cruiseLoad} from './ryugu-flight.mjs'
import {pvEfficiency,specs} from './power.mjs'
import {interception} from './solar.mjs'
import {CABLE,wire,spaceDoseRate} from './reactor.mjs'
import {cycles,hitDamage,hitProbability} from './reliability.mjs'
import {solarStorm} from './radio.mjs'
import {draw} from './incidents.mjs'
import {gearbox,motor,controllers} from './drives.mjs'
import {WORLD,normal,impact,collision,oldGround,radius,height,gravityAt,lightAt,nearby,rockById,distance,deposit,trajectory,positionAt,thruster,wheel} from './ryugu-world.mjs'
import {BOARD_LIMIT,PACK_LIMIT} from './rover.mjs'

const G=6.67430e-11,c=299792458
export function gravity(radius,density,period){
 const omega=2*Math.PI/period,mu=4*Math.PI*G*density*radius**3/3
 const g=mu/radius**2
 return {radius,density,period,omega,mu,g,effective:g-omega**2*radius,escape:Math.sqrt(2*g*radius)}
}
export const RYUGU={...WORLD,...gravityAt({lat:0,lon:0,z:0},false)}
const {radius:R,omega}=WORLD
const capacity=PACK*3.6e6,area=specs.pv.area
const batch=20,caught=.9,container=5
const cold=250,hot=900,cp=900,releaseJ=170000
// Equivalent insulated box of the fixed builder and Earth kit. Exclude
// the external wing, propellant, pod, claw, brace, oven charge and waste.
const box={mass:componentMass.lBuilder+townCargo.surveyPack[0],skin:roverModel().skin,heater:true}
const body={machine:box}
const wing={mount:'track'}
const toRad=Math.PI/180
const wrapLon=x=>x-360*Math.floor((x+180)/360)
const fromBand=s=>wrapLon(((s.x||0)/450+(s.siteOffset||0)*2*Math.PI/560)/toRad)
export const spin=s=>(s.lon??fromBand(s))*toRad-s.t*omega
const exhaust=420*G0
// From the mirror centre to the retort. Match the collector geometry in
// the view. Use the finite footprint of the nine lunar reflector facets.
const path=Math.hypot(.76,1.31,1.26)
const capture=interception(path-.4,Math.PI*.425**2)

export const illumination=(s,t=s.t)=>lightAt(s,t)
export function optics(light,eta,mirror,tracking=true,panel=area,earth=false){
 const {flux,east,north,up}=light
 const panels=panel/area,gross=area*flux*eta
 const solar=panels*1000*wire(100,200,CABLE.diameter/Math.SQRT2,(gross-trackerWatts(wing,gross))/1000).net
 const cosine=(.76*east+1.31*north-1.26*up)/path
 const mirrorArea=mirror?MIRROR.area*Number(mirror):0
 const projected=mirrorArea*Math.sqrt(clamp((1+cosine)/2))
 const beam=flux*projected*(earth?MIRROR.reflectance:.82)*MIRROR.useful*capture
 const face=tracking?projected:mirrorArea*Math.abs(north)
 const pressure=flux*(1+panel*1.12+face*1.82)/c
 return {solar,beam,pressure}
}
function power(s,light){
 const age=pvEfficiency(s.pvDose,s.cycles,s.kit.earth?{pv:CELL_EFF,aging:s.assumptions?.aging??1}:s.assumptions||undefined)
 const tracking=1-.3*clamp(2*s.trackerWear-1)
 const out=optics(light,age*tracking*(1-s.damage)*Math.max(0,light.up),s.kit.mirror,s.phase==='heat',s.kit.panel,s.kit.earth)
 out.beam*=1-s.mirrorDamage
 return out
}
export function surfacePower(s){
 const sun=illumination(s)
 return {...power(s,sun),elevation:Math.asin(clamp(sun.up,-1,1)),au:sun.au}
}

// A loose boulder can be pulled out before the jaws slip. Compare the
// weaker of these limits, plus normal load, with each cutting stroke.
export function restraint(weight,fixed,boulder,cohesion,flow,g=RYUGU.effective){
 const anchor=fixed?Math.min(40*.5,boulder*g+cohesion*.3):0
 const reaction=1+cohesion*.06+flow*.5
 return {weight,anchor,hold:weight+anchor,reaction}
}
export function forces(s,sun=illumination(s),pressure=power(s,sun).pressure){
 const {effective,north}=gravityAt(s)
 // Station keeping uses radial acceleration. At contact use the component
 // pressing into the ground, including transverse centrifugal acceleration.
 const n=s.z>0?{up:1,east:0,north:0}:normal(s)
 const g=effective*n.up-north*n.north
 const weight=s.mass*g+pressure*(sun.up*n.up+sun.east*n.east+sun.north*n.north)
 // Reach is checked when the claw closes. A change of datum can move
 // the nominal edge beyond that limit without releasing a saved grip.
 const b=s.fixed&&rockById(s.rock)
 return {...restraint(weight,!!b,b?.mass||0,.5,batch/1000,g),pressure}
}

// Report recovered ELEMENTS independently of the mass of the actual
// stored species H2O, CO2, NH3 and H2S. Oxygen and hydrogen come from
// the feed, including the unrecovered fraction of its bound water.
export const sampleSpecies=({water,carbon,nitrogen,sulfur})=>({water,co2:carbon*44/12,nh3:nitrogen*17/14,h2s:sulfur*34/32})
export function products(raw){
 const water=raw*.04*.8,carbon=raw*.0367*.3,nitrogen=raw*.0015*.5,sulfur=raw*.04*.1
 const {co2,nh3,h2s}=sampleSpecies({water,carbon,nitrogen,sulfur})
 const cargo=water+co2+nh3+h2s
 return {water,carbon,nitrogen,sulfur,cargo,residue:raw-cargo}
}
export const heatLoss=T=>SIGMA*.001*(T**4-cold**4)
export const heatRequired=kg=>kg*(cp*(hot-cold)+releaseJ)
export const equipment=({gear,mirror,mass,fuel})=>({
 launchMass:mass,pack:capacity,panel:area,claw:gear,legs:gear,mirror,reach:4,bag:batch*caught,bin:80,pod:container,tank:fuel
})
export function createSurface({time,mass,fuel,gear=true,mirror=true,dose=0,realism={},machine,seed=0,assumptions,
 siteOffset=0,pits={},pitPoints={},visits=[],kit=equipment({gear,mirror,mass,fuel})}){
 const m=machine
 return {t:time,at:time,phase:'hover',fixed:false,progress:0,failure:'',x:0,z:20,vx:0,vz:0,
  lat:0,lon:360*siteOffset/560,vy:0,kit,pitPoints,visits,rock:null,closed:false,queue:[],results:[],sequence:0,
  mass,fuel,spent:0,gear,mirror,seed,realism,assumptions:assumptions||null,
  battery:kit.pack,solarJ:0,electricJ:0,rejectedJ:0,
  inside:SETPOINT,heaterJ:0,leakJ:0,roundoff:{},
  temperature:cold,heatJ:0,lostJ:0,sensibleJ:0,chemicalJ:0,removedJ:0,
  raw:0,residue:0,scattered:0,vented:0,water:0,carbon:0,nitrogen:0,sulfur:0,cargo:0,siteOffset,pits,
  dose,pvDose:0,cycles:0,trackerHours:0,trackerWear:0,damage:0,mirrorDamage:0,chipHours:0,
  boardWear:m?.controlWear||0,sensorWear:m?.sensorWear||0,driveWear:m?.wear||0,
  motorWear:m?.motorWear||0,gearWear:m?.gearWear||0,warm:0,
  drive:m?{motorHours:m.motorHours??motor(m.design.bearing).hours,gearHours:gearbox(m.design.surface).hours,
   boardHours:m.boardHours,doseLimit:m.doseLimit,sensorHours:m.sensorHours||0,sensorDoseLimit:m.sensorDoseLimit||0,
   warmJ:m.warmJ,watts:m.watts,efficiency:m.efficiency,open:!!m.relay&&(!m.relay.closed||!!m.relay.failure)}:null}
}
export function available(s,point=s){
 const {key,kg}=deposit(point)
 return {key,kg:Math.max(0,kg-(s.pits[key]||0))}
}
export const packLimit=s=>s.kit.pack*(s.coldPack?.5:1)
const point=s=>({lat:s.lat,lon:s.lon})
function phase(s,key){
 s.phase=key;s.progress=0
}
function fail(s,reason){
 s.failure=reason
 phase(s,s.flight?'hop':'failed')
}
function impulse(s,dv){
 const kg=s.mass*(-Math.expm1(-dv/exhaust)),burn=Math.min(s.fuel,kg)
 const achieved=burn===kg?dv:-exhaust*Math.log1p(-burn/s.mass)
 s.fuel-=burn;s.spent+=burn;s.mass-=burn
 return achieved
}
// Compensated totals. Millijoule differences in the energy balance
// matter even after years of nearly identical standby samples.
function tally(s,key,joules){
 const value=joules-(s.roundoff[key]||0),sum=s[key]+value
 s.roundoff[key]=(sum-s[key])-value
 s[key]=sum
}
function pulse(s,joules){
 const drain=joules/DISCHARGE_EFF
 if(s.battery<drain)return false
 s.battery-=drain
 tally(s,'electricJ',joules)
 tally(s,'rejectedJ',drain-joules)
 return true
}

function supply(s,solar,watts,remaining,ground){
 const parked=['landed','fixed','wait'].includes(s.phase)
 const module=s.kit.bodyKg?{machine:{...box,mass:s.kit.bodyKg,heater:s.kit.heater}}:body
 let full=true
 while(remaining>1e-10){
  const dt=parked&&s.inside<SETPOINT?Math.min(60,remaining):remaining
  const loss=heatLeak(module.machine,ground,s.inside)
  const keep=!module.machine.heater?0:parked?sleepHeat(module.machine,ground,s.inside):coldLoad(ground,0,0)
  const load=watts+keep
  const stored=batteryKW(Math.min(solar-load,CHARGER*1000))*1000*dt
  const change=clamp(stored,-s.battery,packLimit(s)-s.battery)
  const used=stored < -s.battery?solar*dt+s.battery*DISCHARGE_EFF:load*dt
  const input=keep*(used/(load*dt))
  tally(s,'solarJ',solar*dt)
  tally(s,'electricJ',used)
  tally(s,'rejectedJ',Math.max(0,solar*dt-used-change))
  s.battery+=change
  tally(s,'heaterJ',input*dt)
  tally(s,'leakJ',loss*dt)
  s.inside+=thermalRate(module,input,loss)*dt
  if(s.inside<PACK_LIMIT&&!s.coldPack){
   s.coldPack=true
   const dead=Math.max(0,s.battery-packLimit(s))
   s.battery-=dead;tally(s,'rejectedJ',dead)
  }
  if(s.inside<BOARD_LIMIT)fail(s,'cold')
  if(!s.battery&&stored<0)full=false
  remaining-=dt
 }
 return full
}

// A packet contains choices only. Never accept precomputed positions,
// costs, deposits or support forces from the sender.
export function validOrder(o){
 if(!o||typeof o!=='object')return false
 const inRange=(x,min,max)=>Number.isFinite(x)&&x>=min&&x<=max
 switch(o.action){
  case 'touch':return inRange(o.speed??.02,.001,2)
  case 'hop':case 'jet':return [o.east,o.north,o.up].every(v=>inRange(v,-2,2))
  case 'drive':return inRange(o.speed,-2,2)&&inRange(o.seconds,1,600)
  case 'grip':return Number.isInteger(o.id)&&o.id>=0
  case 'release':case 'seal':case 'open':return true
  case 'mine':return inRange(o.kg,.01,100)&&(!o.point||
   inRange(o.point.lat,-90,90)&&inRange(o.point.lon,-360,360))
  case 'heat':return inRange(o.temperature,cold,hot)&&inRange(o.seconds,1,604800)&&inRange(o.watts,0,500)
  case 'wait':return inRange(o.seconds,1,604800)
  default:return false
 }
}
const idle=s=>['landed','fixed','hover'].includes(s.phase)
function park(s){phase(s,s.z>0?'hover':s.fixed?'fixed':'landed')}
function land(s){
 s.z=s.vx=s.vy=s.vz=0
 s.visits.push({...point(s),t:s.at})
 phase(s,s.failure?'failed':'landed')
}
function fly(s,v){
 const a=trajectory(s,v,s.at,{mass:s.mass,mirror:s.kit.mirror,area:s.kit.panel})
 s.vx=v.east;s.vy=v.north;s.vz=v.up
 s.lastArc={first:a.first,pending:a.pending,seconds:a.seconds,maxHeight:a.maxHeight,maxRadial:a.maxRadial,bounces:a.bounces,escape:a.escape,end:a.end}
 s.flight={...a,start:s.at}
 phase(s,'hop')
 if(a.escape&&a.seconds===0){phase(s,'lost');s.failure='escape'}
}
function begin(s,o){
 const p=s.phase,k=s.kit
 if(s.failure||!idle(s))return 'busy'
 if(s.blackout&&o.action!=='wait')return 'battery'
 s.warm=0
 switch(o.action){
  case 'touch':case 'slam':{
   if(p!=='hover')return 'ground'
   const speed=o.action==='slam'?1:o.speed??.02
   s.vz=-impulse(s,speed)
   if(s.vz===-speed){s.descentHeight=s.z;phase(s,'descent')}
   else fly(s,{east:0,north:0,up:s.vz})
   break
  }
  case 'hop':case 'jet':{
   if(s.fixed)return 'held'
   let v={east:o.east??.016,north:o.north??0,up:o.up??.05}
   if(o.action==='hop'){
    if(!k.legs||p!=='landed')return 'legs'
    if(!pulse(s,s.mass*(v.east**2+v.north**2+v.up**2)/.4))return 'battery'
   }else{
    if(!s.fuel)return 'fuel'
    v=thruster(v,s.mass,s.fuel)
    s.fuel-=v.burn;s.spent+=v.burn;s.mass-=v.burn
   }
   fly(s,v)
   break
  }
  case 'drive':
   if(p!=='landed'||!o.seconds)return 'legs'
   s.wheel=wheel(s,o.speed,o.seconds,s.mass)
   phase(s,'drive')
   break
  case 'release':
   if(!s.fixed)return 'loose'
   if(!pulse(s,10))return 'battery'
   s.fixed=false;s.rock=null;park(s)
   break
  case 'grip':{
   if(p!=='landed'||!k.claw)return 'claw'
   const b=nearby(s,k.reach).find(a=>o.id==null||o.id===a.id)
   if(!b)return 'far'
   s.rock=b.id;phase(s,'grip')
   break
  }
  case 'mine':{
   if(s.z>0)return 'air'
   if(s.closed)return 'closed'
   const target=o.point||point(s)
   if(distance(s,target)>k.reach)return 'far'
   const {key,kg}=available(s,target)
   if(kg<1e-8)return 'empty'
   if(s.raw||s.residue>=k.bin)return 'full'
   s.digPoint=point(target);s.digKey=key
   s.cut=Math.min(o.kg??batch,kg,k.bag/caught,(k.oven??k.bag)/caught,(k.bin-s.residue)/caught)
   phase(s,'mine')
   break
  }
  case 'open':case 'seal':
   if(!pulse(s,10))return 'battery'
   s.closed=o.action==='seal'
   break
  case 'heat':
   if(!s.raw)return 'empty'
   phase(s,'heat')
   break
  case 'wait':phase(s,'wait');break
  default:return 'invalid'
 }
 return ''
}
function finish(s,reason=''){
 const job=s.job
 if(!job)return
 const {order,start,electric,fuel}=job
 const result={seq:++s.sequence,action:order.action,t:s.at,seconds:s.at-start,energy:s.electricJ-electric,
  battery:s.battery,fuel:fuel-s.fuel,reason:s.failure||reason||job.reason||'',...point(s)}
 if(job.arc)result.arc=job.arc
 s.results.push(result)
 if(s.results.length>64)s.results.shift()
 delete s.job
}
function pump(s){
 while(!s.job&&idle(s)&&s.queue.length){
  const order=s.queue.shift()
  s.job={order,start:s.at,electric:s.electricJ,fuel:s.fuel}
  const why=begin(s,order)
  if(why||idle(s)||s.failure)finish(s,why)
  else if(s.flight)s.job.arc=s.lastArc
 }
}
export function enqueue(s,orders){
 advanceSurface(s,s.t,true)
 s.queue.push(...structuredClone(orders))
 pump(s)
}
// The v34 radio accepted individual instructions without a bag switch.
// Preserve those already in transit, including their original oven mode.
export function surfaceCommand(s,action){
 advanceSurface(s,s.t,true)
 if(!idle(s)||s.job||s.queue.length)return false
 const order={action:action==='slam'?'touch':action,legacy:true}
 if(action==='slam')order.speed=1
 if(action==='heat'&&s.raw)s.closed=true
 if(action==='mine'&&!s.raw)s.closed=false
 enqueue(s,[order])
 return !!s.job||!s.results.at(-1)?.reason
}

export function rebound(vx,vz){
 // Flat-pad reference for comparing the spring and inertial speeds.
 const [east,,up]=collision([vx,0,vz],[0,0,1])
 return {up,east:east||0,escape:Math.hypot(up,east-R*omega)>=RYUGU.escape}
}
function contact(s){
 s.z=0
 const q=impact(s,{east:s.vx,north:s.vy,up:s.vz})
 if(q.up||q.east||q.north){
  fly(s,q)
  if(s.job)s.job.arc=s.lastArc
 }
 else land(s)
}

function heat(s,joules,dt){
 const order=s.job.order,limit=order.temperature??hot
 const loss=Math.min(s.sensibleJ,dt*heatLoss(s.temperature))
 const max=s.raw*cp*(Math.min(hot,limit)-cold)
 const required=Math.max(0,max-s.sensibleJ+loss)+(limit>=hot?s.raw*releaseJ-s.chemicalJ:0)
 const absorbed=Math.min(joules,required)
 s.heatJ+=joules;s.lostJ+=loss+joules-absorbed
 const incoming=s.sensibleJ+absorbed-loss
 s.sensibleJ=Math.min(Math.max(max,s.sensibleJ-loss),incoming)
 s.temperature=cold+s.sensibleJ/(s.raw*cp)
 s.chemicalJ+=incoming-s.sensibleJ
 s.progress=(s.sensibleJ+s.chemicalJ)/heatRequired(s.raw)
 if(s.progress<1-1e-12){
  if(s.at-s.job.start>=order.seconds){s.job.reason='time';park(s)}
  return
 }
 const product=products(s.raw),stored=s.closed?clamp((s.kit.pod-s.cargo)/product.cargo):0
 for(const k of ['water','carbon','nitrogen','sulfur','cargo'])s[k]+=product[k]*stored
 const vent=product.cargo*(1-stored)
 if(vent>0)s.job.reason='vent'
 s.vented+=vent;s.mass-=vent;s.residue+=product.residue
 s.removedJ+=s.sensibleJ+s.chemicalJ
 s.raw=s.sensibleJ=s.chemicalJ=0;s.temperature=cold
 park(s)
}

function excavate(s,sun,pressure,dt){
 const {reaction,hold}=forces(s,sun,pressure)
 if(reaction>hold){
  s.fixed=false;s.rock=null;s.job.reason='recoil'
  const n=normal(s),v=Math.sqrt(2*(reaction-hold)*.02/s.mass)
  fly(s,{east:n.east*v,north:n.north*v,up:n.up*v})
  s.job.arc=s.lastArc
  return
 }
 const key=s.digKey
 const kg=Math.min(batch*dt/1000,s.cut*(1-s.progress))
 s.pits[key]=(s.pits[key]||0)+kg
 s.pitPoints[key]=s.digPoint
 s.scattered+=kg*(1-caught)
 s.progress+=kg/s.cut
 s.raw=s.progress*s.cut*caught;s.mass+=kg*caught
 if(s.progress>=1-1e-12){
  if(s.cut+1e-8<s.job.order.kg)s.job.reason='limited'
  park(s)
 }
}

// Daytime PV tracks the Sun. A low-emissivity night screen closes with
// the wing. Linearise the two-face radiative exchange over one sample.
export function panelTemperature(T,flux,dt){
 const environment=flux?(.835*flux/(2*SIGMA))**.25:cold
 const K=2*area*SIGMA*(flux?1:.001)*(T+environment)*(T*T+environment*environment)
 return environment+(T-environment)*Math.exp(-K*dt/(specs.pv.mass*cp))
}
function ageing(s,sun,t,dt,work){
 const f=s.realism,h=dt/3600
 const dose=f.radiation?spaceDoseRate(solarStorm(s.seed,t))*h:0
 s.dose+=dose;s.pvDose+=dose
 if(f.life)s.chipHours+=h
 if(s.dose>=10||s.chipHours>=controllers.chip.hours)return fail(s,'chip')
 if(f.wear||f.life){
  const T=s.panelT??300
  s.panelT=panelTemperature(T,sun.flux,dt)
  s.cycles+=cycles(s.panelT-T)
  if(f.wear){
   if(sun.flux)s.trackerHours+=h
   s.trackerWear=s.trackerHours/16000+s.cycles/500
   if(s.trackerWear>=1)return fail(s,'tracker')
  }
 }
 if(f.meteor){
  const index=Math.round(s.at*30)
  for(const key of s.mirror?['damage','mirrorDamage']:['damage']){
   if(draw(s.seed,'ryugu:'+key,index)<hitProbability(key==='damage'?s.kit.panel:MIRROR.area*Number(s.kit.mirror),dt))
    s[key]=hitDamage(s[key],draw(s.seed,'ryugu-hit:'+key,index)<.01?.1:.001)
  }
 }
 const m=s.drive
 if(!m)return
 const drive=work&&s.warm>=m.warmJ
 if(drive&&f.wear){
  s.motorWear+=h/m.motorHours;s.gearWear+=h/m.gearHours
 }
 if(m.boardHours)s.boardWear+=(work&&f.life?h/m.boardHours:0)+dose/m.doseLimit
 if(m.sensorHours)s.sensorWear+=(work&&f.life?h/m.sensorHours:0)+dose/m.sensorDoseLimit
 s.driveWear=Math.max(s.driveWear,s.motorWear,s.gearWear,s.boardWear,s.sensorWear)
 if(s.driveWear>=1||work&&m.open)fail(s,'drive')
}

function coast(s){
 const a=s.flight,age=s.at-a.start
 const p=positionAt(a,age)
 Object.assign(s,{lat:p.lat,lon:p.lon,z:p.z,vx:p.east,vy:p.north,vz:p.up})
 s.x=radius(s.lat,s.lon)*(s.lon-360*s.siteOffset/560)*toRad
 s.progress=age/a.seconds
 if(age<a.seconds-1e-7)return
 if(a.pending){fly(s,{east:s.vx,north:s.vy,up:s.vz});return}
 if(a.escape){s.failure='escape';phase(s,'lost')}
 else land(s)
 delete s.flight
}

function integrate(s,end){
 const dt=end-s.at,t=s.at+dt/2
 s.at=end
 const sun=illumination(s,t),{solar,beam,pressure}=power(s,sun)
 const work=s.phase==='mine'||s.phase==='grip',bake=s.phase==='heat',inFlight=!!s.flight
 if(!bake&&s.raw&&s.sensibleJ>0){
  const loss=Math.min(s.sensibleJ,dt*heatLoss(s.temperature))
  s.lostJ+=loss;s.sensibleJ-=loss
  s.temperature=cold+s.sensibleJ/(cp*s.raw)
 }
 const o=s.job?.order
 if(!s.failure)ageing(s,sun,t,dt,work||s.phase==='drive')
 if(!s.failure){
  const m=s.drive,ready=s.warm>=(m?.warmJ||0)
  const actuator=work?((m?.watts||0)+(ready?100/(m?.efficiency||.6):0)):0
  const tracking=bake&&beam>0?1000*MIRROR.drive*Number(s.kit.mirror):0
  const load=cruiseLoad+actuator+tracking+(s.phase==='drive'?s.wheel.energy/o.seconds:0)
  const heater=bake?(o.watts??Math.max(0,solar-load)):0
  s.blackout=!supply(s,solar,load+heater,dt,sun.temperature)
  if(s.failure){/* The board no longer drives any actuators. */}
  else if(s.blackout&&!inFlight){
   if(s.job)s.job.reason='battery'
   if(s.z>0)fly(s,{east:s.vx,north:s.vy,up:s.vz})
   else park(s)
  }else if(work&&!ready)s.warm+=m.watts*dt
  else if(s.phase==='mine')excavate(s,sun,pressure,dt)
  else if(s.phase==='grip'){
   s.progress+=dt/120
   if(s.progress>=1-1e-12){s.fixed=true;park(s)}
  }else if(bake)heat(s,(beam+heater*.9)*dt,dt)
  else if(s.phase==='drive'){
   s.progress=(end-s.job.start)/o.seconds
   if(s.progress>=1-1e-8){
    s.job.reason='slip'
    fly(s,s.wheel);s.job.arc=s.lastArc
   }
  }else if(s.phase==='hover'||s.phase==='descent'||s.phase==='wait'&&s.z>0){
   const {weight}=forces(s,sun,pressure)
   const dv=Math.hypot(weight,pressure*sun.east-2*s.mass*omega*s.vz,pressure*sun.north)*dt/s.mass
   const powered=dv?dt*impulse(s,dv)/dv:dt
   s.z+=s.vz*powered
   if(s.phase==='descent')s.progress=1-s.z/s.descentHeight
   if(s.z<=1e-9)contact(s)
   else if(powered<dt-1e-9){
    fly(s,{east:s.vx,north:s.vy,up:s.vz})
    s.flight.start-=dt-powered
    coast(s)
   }
  }
  if(s.phase==='wait'){
   s.progress=(end-s.job.start)/o.seconds
   if(s.progress>=1-1e-8)park(s)
  }
 }
 if(inFlight)coast(s)
 if(idle(s)||s.phase==='failed'||s.phase==='lost')finish(s)
 pump(s)
}
function stepSize(s){
 const p=s.phase
 if(s.flight)return Math.min(s.at-s.flight.start<10?1:10,Math.max(.00001,s.flight.start+s.flight.seconds-s.at))
 if(p==='wait'||p==='drive'||p==='heat'){
  const remaining=(s.job.order.seconds??Infinity)-(s.at-s.job.start)
  return Math.min(p==='wait'?60:p==='drive'?1:10,Math.max(.00001,remaining))
 }
 return p==='landed'||p==='fixed'?300:p==='hover'?60:1
}
// Full intervals are independent of display speed, even after a save.
export function advanceSurface(s,until,flush=false){
 if(until<s.t)return
 s.t=until
 // Migration may have ended a grip whose rock no longer exists.
 // Start the remaining orders here without executing any on save load.
 if(!s.job&&s.queue.length&&idle(s))pump(s)
 while(s.phase!=='lost'&&s.phase!=='failed'){
  if(s.phase==='hop'&&!s.flight)fly(s,{east:s.vx,north:s.vy,up:s.vz})
  const next=s.at+stepSize(s)
  if(next>until){
   if(flush&&s.at<until)integrate(s,until)
   break
  }
  integrate(s,next)
 }
}

// Predict only from telemetry, any known unacknowledged commands and the
// public environment. Future random damage is deliberately unknowable.
export function estimate(report,t){
 const s=structuredClone(report.mission.surface)
 s.realism={...s.realism,meteor:false}
 s.seed=0
 for(const packet of report.sent||[]){
  if(packet.due>t)break
  advanceSurface(s,packet.due,true)
  enqueue(s,packet.orders)
 }
 advanceSurface(s,t)
 return s
}
export function forecast(report,due,orders){
 const s=estimate(report,due)
 advanceSurface(s,due,true)
 const rows=[],paths=[]
 function drain(){
  const deadline=s.at+8*86400
  while((s.job||s.flight)&&(!s.failure||s.flight)&&s.at<deadline){
   s.t=s.at+stepSize(s)
   integrate(s,s.t)
  }
 }
 drain()
 let path
 for(const order of orders){
  if(!validOrder(order)||s.failure||s.job||s.flight){
   rows.push({reason:s.failure||(s.job||s.flight?'pending':'invalid'),seconds:0,energy:0,battery:s.battery,fuel:0})
   continue
  }
  const {sequence,at,electricJ,fuel}=s
  enqueue(s,[order])
  if(s.flight)paths[rows.length]=path=s.flight.path
  drain()
  rows.push(s.sequence!==sequence?s.results.at(-1):{
   reason:s.failure||'pending',seconds:s.at-at,energy:s.electricJ-electricJ,battery:s.battery,fuel:fuel-s.fuel
  })
 }
 return {rows,end:s,path,paths}
}

// v38 recorded clearance, not centre distance. Keep the instantaneous
// state at the integration boundary s.at. The old future path intersects
// a different solid, so integrate it again without a new impulse.
export function migrateShape(s,version){
 if(!s)return
 if(s.rock!=null&&s.rock>=1&&s.rock<=349){
  s.releasedRock=s.rock
  s.fixed=false;s.rock=null
  if(s.phase==='fixed')park(s)
  if(s.phase==='grip'){park(s);finish(s,'removed')}
 }
 if(s.z>0){
  const previous=version===34?450:oldGround(s)
  const z=previous+s.z-(radius(s.lat,s.lon)+height(s))
  if(z<0){s.z=20;s.raised=true}
  else s.z=z
  if(s.phase==='descent')s.descentHeight=s.z/(1-s.progress)||20
 }
 // A launch or a slide may already have a flight while still touching
 // the surface. Reintegrate from z=0 without relocating the vehicle.
 if(s.flight){
  fly(s,{east:s.vx,north:s.vy,up:s.vz})
  if(s.job)s.job.arc=s.lastArc
 }
}

export function migratePits(pits={},prior={}){
 const bag={},locations={}
 for(const [index,kg] of Object.entries(pits)){
  const x=prior.pitX?.[index]
  const p={lat:0,lon:x==null?wrapLon(360*Number(index)/560):fromBand({x,siteOffset:prior.siteOffset})}
  const key=deposit(p).key
  bag[key]=(bag[key]||0)+kg;locations[key]=p
 }
 return {pits:bag,pitPoints:locations}
}
export function migrateSurface(s){
 if(!s||s.kit)return
 const start={lat:0,lon:fromBand(s)}
 Object.assign(s,start,migratePits(s.pits,s),{kit:equipment({...s,fuel:s.fuel+s.spent}),vy:0,
  queue:[],results:[],sequence:0,closed:s.phase==='heat',visits:s.z?[]:[{...start,t:s.at}],rock:null})
 if(s.fixed||s.phase==='grip'){
  const b=nearby(s,s.kit.reach)[0]
  s.rock=b?.id??null
  if(!b){
   s.fixed=false
   if(s.phase==='fixed'||s.phase==='grip')park(s)
  }
 }
 if(!idle(s)&&!s.failure){
  s.job={order:{action:s.phase==='descent'?'touch':s.phase,legacy:true},start:s.at,electric:s.electricJ,fuel:s.fuel}
  if(s.phase==='mine'){
   const taken=s.raw/caught
   s.cut=Math.min(batch,taken+available(s).kg)
   s.digPoint=start;s.digKey=deposit(start).key
   if(s.cut<=taken+1e-8){park(s);finish(s,'limited')}
   else s.progress=taken/s.cut
  }
  if(s.phase==='hop')fly(s,{east:s.vx,north:0,up:s.vz})
 }
}
