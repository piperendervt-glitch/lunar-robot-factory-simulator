// Equatorial site on Ryugu. SI throughout, including electrical and heat
// ledgers (J). The relay calls surfaceCommand only at packet reception.
import {SOLAR,SIGMA,G0,MIRROR,clamp} from './physics.mjs'
import {PACK,CHARGER} from './realism.mjs'
import {batteryKW,DISCHARGE_EFF,roverModel,SETPOINT,heatLeak,sleepHeat,thermalRate,trackerWatts} from './rover.mjs'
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
import {ryuguPosition,AU} from './ryugu-orbit.mjs'

const G=6.67430e-11,c=299792458
export function gravity(radius,density,period){
 const omega=2*Math.PI/period,mu=4*Math.PI*G*density*radius**3/3
 const g=mu/radius**2
 return {radius,density,period,omega,mu,g,effective:g-omega**2*radius,escape:Math.sqrt(2*g*radius)}
}
export const RYUGU=gravity(450,1190,7.63*3600)
const {radius:R,omega,mu}=RYUGU
const capacity=PACK*3.6e6,area=specs.pv.area
const batch=20,caught=.9,container=5
const cold=250,hot=900,cp=900,releaseJ=170000
// Equivalent insulated box of the fixed builder and Earth kit. Exclude
// the external wing, propellant, pod, claw, brace, oven charge and waste.
const box={mass:componentMass.lBuilder+townCargo.surveyPack[0],skin:roverModel().skin,heater:true}
const body={machine:box}
const wing={mount:'track'}
const longitude=s=>s.x/R+(s.siteOffset||0)*2*Math.PI/560
export const spin=s=>longitude(s)-s.t*omega
const exhaust=420*G0
// From the mirror centre to the retort. Match the collector geometry in
// the view. Use the finite footprint of the nine lunar reflector facets.
const path=Math.hypot(.76,1.31,1.26)
const capture=interception(path-.4,Math.PI*.425**2)

// Positive x runs east, opposite the body's rotation. Track the actual
// Sun vector, including the inclination. A folded array is shuttered at night.
export function illumination(s,t=s.t){
 const {r}=ryuguPosition(t),distance=Math.hypot(...r),au=distance/AU
 const angle=longitude(s)-t*omega,u=Math.cos(angle),v=Math.sin(angle)
 const up=-(u*r[0]+v*r[1])/distance
 const east=(v*r[0]-u*r[1])/distance,north=-r[2]/distance
 const visible=up>=0||s.z>0&&Math.hypot(east,north)*(R+s.z)>R
 return {au,up,east,north,flux:visible?SOLAR/au**2:0}
}
export function optics(light,eta,mirror,tracking=true){
 const {flux,east,north,up}=light
 const gross=area*flux*eta
 const solar=1000*wire(100,200,CABLE.diameter/Math.SQRT2,(gross-trackerWatts(wing,gross))/1000).net
 const cosine=(.76*east+1.31*north-1.26*up)/path
 const projected=mirror?MIRROR.area*Math.sqrt(clamp((1+cosine)/2)):0
 const beam=flux*projected*.82*MIRROR.useful*capture
 const face=tracking?projected:mirror?MIRROR.area*Math.abs(north):0
 const pressure=flux*(1+area*1.12+face*1.82)/c
 return {solar,beam,pressure}
}
function power(s,light){
 const age=pvEfficiency(s.pvDose,s.cycles,s.assumptions||undefined)
 const tracking=1-.3*clamp(2*s.trackerWear-1)
 const out=optics(light,age*tracking*(1-s.damage),s.mirror,s.phase==='heat')
 out.beam*=1-s.mirrorDamage
 return out
}
export function surfacePower(s){
 const sun=illumination(s)
 return {...power(s,sun),elevation:Math.asin(clamp(sun.up,-1,1)),au:sun.au}
}

// A loose boulder can be pulled out before the jaws slip. Compare the
// weaker of these limits, plus normal load, with each cutting stroke.
export function restraint(weight,fixed,boulder,cohesion,flow){
 const anchor=fixed?Math.min(40*.5,boulder*RYUGU.effective+cohesion*.3):0
 const reaction=1+cohesion*.06+flow*.5
 return {weight,anchor,hold:weight+anchor,reaction}
}
export function forces(s,sun=illumination(s),pressure=power(s,sun).pressure){
 const r=R+s.z,g=mu/r**2-r*omega**2
 const weight=s.mass*g+pressure*sun.up
 return {...restraint(weight,s.fixed,12000,.5,batch/1000),pressure}
}

// Report recovered ELEMENTS independently of the mass of the actual
// stored species H2O, CO2, NH3 and H2S. Oxygen and hydrogen come from
// the feed, including the unrecovered fraction of its bound water.
export function products(raw){
 const water=raw*.04*.8,carbon=raw*.03*.3,nitrogen=raw*.0015*.5,sulfur=raw*.04*.1
 const cargo=water+carbon*44/12+nitrogen*17/14+sulfur*34/32
 return {water,carbon,nitrogen,sulfur,cargo,residue:raw-cargo}
}
export const heatLoss=T=>SIGMA*.001*(T**4-cold**4)
export const heatRequired=kg=>kg*(cp*(hot-cold)+releaseJ)
export function createSurface({time,mass,fuel,gear=true,mirror=true,dose=0,realism={},machine,seed=0,assumptions,
 siteOffset=0,pits={}}){
 const m=machine
 return {t:time,at:time,phase:'hover',fixed:false,progress:0,failure:'',x:0,z:20,vx:0,vz:0,
  mass,fuel,spent:0,gear,mirror,seed,realism,assumptions:assumptions||null,
  battery:capacity,solarJ:0,electricJ:0,rejectedJ:0,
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
const site=s=>Math.round(((longitude(s)/(2*Math.PI))%1+1)%1*560)%560
function phase(s,key){
 s.phase=key;s.progress=0
}
function fail(s,reason){
 s.failure=reason
 phase(s,s.z>0?'hop':'failed')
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

function supply(s,solar,watts,remaining){
 const parked=s.phase==='landed'||s.phase==='fixed'
 while(remaining>0){
  // A thermostat top-up lasts at most one minute. Split only the
  // electric/thermal interval, leaving the incident and light clocks alone.
  const dt=parked&&s.inside<SETPOINT?Math.min(60,remaining):remaining
  const loss=heatLeak(box,cold,s.inside)
  // The working heater only cuts in below 140 K. Here the same 250 K
  // background as the retort is used for the hull, also during darkness.
  const keep=parked?sleepHeat(box,cold,s.inside):coldLoad(cold,0,0)
  const load=watts+keep
  const stored=batteryKW(Math.min(solar-load,CHARGER*1000))*1000*dt
  const change=clamp(stored,-s.battery,capacity-s.battery)
  const used=stored < -s.battery?solar*dt+s.battery*DISCHARGE_EFF:load*dt
  const input=keep*(used/(load*dt))
  tally(s,'solarJ',solar*dt)
  tally(s,'electricJ',used)
  tally(s,'rejectedJ',Math.max(0,solar*dt-used-change))
  s.battery+=change
  tally(s,'heaterJ',input*dt)
  tally(s,'leakJ',loss*dt)
  s.inside=Math.min(SETPOINT,s.inside+thermalRate(body,input,loss)*dt)
  if(!s.battery&&stored<0)return false
  remaining-=dt
 }
 return true
}

// The local processor can receive a work plan, never a remote joystick
// sample. The grip is mechanically latched and needs no standby current.
export function surfaceCommand(s,action){
 advanceSurface(s,s.t,true)
 if(s.failure)return false
 const p=s.phase
 if(p==='hover'&&(action==='touch'||action==='slam')){
  const speed=action==='touch'?.02:1
  s.vz=-impulse(s,speed)
  phase(s,s.vz===-speed?'descent':'hop')
 }else if(p==='landed'&&action==='hop'&&s.gear){
  const vx=.016,vz=.05,energy=s.mass*(vx*vx+vz*vz)/(.2*2)
  if(!pulse(s,energy))return false
  s.vx=vx;s.vz=vz
  phase(s,'hop')
 }else if(p==='fixed'&&action==='release'){
  if(!pulse(s,10))return false
  s.fixed=false;phase(s,'landed')
 }else if(p==='landed'&&s.gear&&action==='grip'){
  phase(s,'grip')
 }else if((p==='fixed'||p==='landed')&&action==='mine'&&!s.raw&&s.residue+batch*caught<=80){
  if((s.pits[site(s)]||0)>=40-1e-8)return false
  phase(s,'mine')
 }else if(p==='fixed'&&action==='heat'&&s.raw>0){
  phase(s,'heat')
 }else return false
 s.warm=0
 return true
}

// Contact velocity relative to the surface, then escape in the inertial
// frame. Low-speed shocks are absorbed by the pad. Faster encounters bounce.
export function rebound(vx,vz){
 const up=Math.abs(vz)>.025?Math.abs(vz)*.5:0
 const east=Math.sign(vx)*Math.max(0,Math.abs(vx)-.5*(Math.abs(vz)+up))
 return {up,east:east||0,escape:Math.hypot(up,east-R*omega)>=RYUGU.escape}
}
function contact(s){
 s.z=0
 const q=rebound(s.vx,s.vz)
 s.vx=q.east;s.vz=q.up
 if(q.escape){phase(s,'lost');s.failure='escape'}
 else if(q.up||q.east)phase(s,'hop')
 else phase(s,s.failure?'failed':'landed')
}
// Polar two-body arc, with tangent velocity measured in the inertial
// frame. The normal and east components of light pressure act throughout.
function hop(s,sun,pressure,dt){
 const r=R+s.z,u=r*(s.vx/R-omega)
 const az=(u*u-mu/r)/r-pressure*sun.up/s.mass
 const z=s.z+s.vz*dt+az*dt**2/2
 const v=(r*u-r*pressure*sun.east*dt/s.mass)/(R+z)
 const vx=R*(v/(R+z)+omega)
 s.x+=(s.vx+vx)*dt/2
 s.vx=vx;s.z=z;s.vz+=az*dt
 if(s.z<=0&&s.vz<=0)contact(s)
}

function heat(s,joules,dt){
 s.heatJ+=joules
 const loss=Math.min(s.sensibleJ,dt*heatLoss(s.temperature))
 s.lostJ+=loss
 const max=s.raw*cp*(hot-cold)
 const incoming=s.sensibleJ+joules-loss
 s.sensibleJ=Math.min(max,incoming)
 s.temperature=cold+s.sensibleJ/(s.raw*cp)
 s.chemicalJ+=incoming-s.sensibleJ
 s.progress=(s.sensibleJ+s.chemicalJ)/heatRequired(s.raw)
 if(s.progress<1)return
 const product=products(s.raw),stored=clamp((container-s.cargo)/product.cargo)
 for(const k of ['water','carbon','nitrogen','sulfur','cargo'])s[k]+=product[k]*stored
 const vent=product.cargo*(1-stored)
 s.vented+=vent;s.mass-=vent;s.residue+=product.residue
 // Hot sealed liners stay with the robot. None of their enthalpy can
 // heat the next batch. Reject the unused final fraction of the sample.
 s.lostJ+=s.chemicalJ-s.raw*releaseJ
 s.removedJ+=heatRequired(s.raw)
 s.raw=s.sensibleJ=s.chemicalJ=0;s.temperature=cold
 phase(s,'fixed')
}

function excavate(s,sun,pressure,dt){
 const {reaction,hold}=forces(s,sun,pressure)
 if(reaction>hold){
  // The tooth separates after its 2 cm stroke. The body receives the
  // work of the net force and loses contact before it can fill the bag.
  s.vz=Math.sqrt(2*(reaction-hold)*.02/s.mass)
  s.fixed=false;phase(s,'hop')
  return
 }
 const key=site(s),old=s.pits[key]||0
 const progress=s.progress+dt/1000
 const kg=Math.min(batch*((progress>=1-1e-12?1:progress)-s.progress),40-old)
 s.pits[key]=old+kg
 ;(s.pitX??={})[key]=s.x
 s.scattered+=kg*(1-caught)
 s.progress+=kg/batch
 s.raw=s.progress*batch*caught;s.mass+=kg*caught
 if(s.progress>=1-1e-12||s.pits[key]>=40-1e-8)phase(s,s.fixed?'fixed':'landed')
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
   if(draw(s.seed,'ryugu:'+key,index)<hitProbability(key==='damage'?area:MIRROR.area,dt))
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

function integrate(s,end){
 const dt=end-s.at,t=s.at+dt/2
 s.at=end
 const sun=illumination(s,t),{solar,beam,pressure}=power(s,sun)
 const work=s.phase==='mine'||s.phase==='grip',bake=s.phase==='heat',inFlight=s.phase==='hop'
 if(!s.failure)ageing(s,sun,t,dt,work)
 if(!s.failure){
  const m=s.drive,ready=s.warm>=(m?.warmJ||0)
  const actuator=work?((m?.watts||0)+(ready?100/(m?.efficiency||.6):0)):0
  const tracking=bake&&beam>0?1000*MIRROR.drive:0
  const load=cruiseLoad+actuator+tracking
  const heater=bake?Math.max(0,solar-load):0
  if(!supply(s,solar,load+heater,dt))fail(s,'battery')
  else if(work&&!ready)s.warm+=m.watts*dt
  else if(work&&s.phase==='mine')excavate(s,sun,pressure,dt)
  else if(work){
   s.progress+=dt/120
   if(s.progress>=1-1e-12){s.fixed=true;phase(s,'fixed')}
  }else if(bake)heat(s,(beam+heater*.9)*dt,dt)
  else if(s.phase==='hover'||s.phase==='descent'){
   const {weight}=forces(s,sun,pressure)
   const dv=Math.hypot(weight,pressure*sun.east-2*s.mass*omega*s.vz,pressure*sun.north)*dt/s.mass
   const powered=dv?dt*impulse(s,dv)/dv:dt
   s.z+=s.vz*powered
   if(s.phase==='descent')s.progress=1-s.z/20
   if(s.z<=1e-9)contact(s)
   else if(powered<dt-1e-9){
    phase(s,'hop')
    hop(s,sun,pressure,dt-powered)
   }
  }
 }
 if(inFlight||s.phase==='hop'&&s.failure)hop(s,sun,pressure,dt)
}

// Integrate whole samples on the simulation clock. A plan reception
// closes the last partial sample at its own timestamp.
export function advanceSurface(s,until,flush=false){
 if(until<s.t)return
 s.t=until
 while(s.phase!=='lost'&&s.phase!=='failed'){
  const span=s.phase==='landed'||s.phase==='fixed'?300:s.phase==='hover'?60:s.phase==='heat'?10:1
  if(s.at+span>until){
   if(flush&&s.at<until)integrate(s,until)
   break
  }
  integrate(s,s.at+span)
 }
}
