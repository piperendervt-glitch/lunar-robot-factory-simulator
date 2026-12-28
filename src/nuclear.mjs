// Fission plants of 20, 40 and 100 kW after NASA's fission surface power
// study (INL/CON-25-82845, 2025, table V): Stirling or gas Brayton converters,
// a shield that covers one sector only, upright radiators and a cable of
// 1 km. No reactor has run on the Moon. kW at the end of the cable, Gy/h.
// Kept clear of the freight and crew modules: the power system reads it.
import {SIGMA,SOLAR,SOIL,clamp,groundTemperature,terrainLight} from './physics.mjs'
import {ground} from './terrain.mjs'
import {draw} from './incidents.mjs'
import {fusionDose} from './fusion.mjs'

const YEAR=365.25*86400
// Total mass with 20 % margin (kg), heat of the core (kW), radiator (m²).
const table={
 stirling:{20:[4100,90,80],40:[6800,175,140],100:[12600,429,351]},
 brayton:{20:[4600,120,93],40:[7400,230,180],100:[12500,517,380]}}
// Whole crates that come closest to those masses. The shares of core,
// shield, converters and electronics are those of the 40 kW design.
const crates={
 stirling:{20:[2,5,6,8,3],40:[4,10,12,14,6],100:[8,19,23,36,12]},
 brayton:{20:[3,6,8,10,2],40:[5,11,14,18,4],100:[8,19,24,38,7]}}
export const NUCLEAR={sizes:[20,40,100],cycles:Object.keys(table),converters:4,start:8*3600,aux:2,array:1,battery:4,
 life:10*YEAR,cable:1000,slack:1.05,fan:18*Math.PI/180,volt:3000,
 // 5 rem a year at 1 km inside the sector, ten times that outside for the
 // 40 kW core. µSv/h · km² is the same number as Gy/h · m².
 inside:.05/8766*1e6,outside:.5/8766*1e6,reference:175}
export const nuclearSize=kw=>NUCLEAR.sizes.includes(+kw)?+kw:40
export const nuclearCycle=c=>Object.hasOwn(table,c)?c:'stirling'
export function nuclearSpec({kw,cycle}){
 const size=nuclearSize(kw),way=nuclearCycle(cycle),[kg,heat,area]=table[way][size],panels=crates[way][size][3]
 const wings=panels>20?4:2
 return {kw:size,cycle:way,kg,heat,area,panels,wings,rows:Math.ceil(panels/wings),efficiency:size/heat}
}
// Width and height of one radiator leaf, and the fold that stays when the
// wing is up. Places are [along, side] on the frame, 2.95 m high.
export const LEAF={w:2.4,h:2,fold:10*Math.PI/180}
export const wingPlaces=n=>n===4?[[-.75,-1],[-.75,1],[2,-1],[2,1]]:[[-.75,0],[2,0]]
export const wingTop=q=>3.3+q.rows*LEAF.h*Math.cos(LEAF.fold)
export function nuclearParts(p){
 const {kw,cycle}=nuclearSpec(p),[core,shield,convert,panel,control]=crates[cycle][kw]
 return {nukeCore:core,nukeShield:shield,nukeConvert:convert,nukePanel:panel,nukeControl:control,nukeCable:2,nukeBox:2,nukeFrame:2}
}
// Net output against the temperature the radiator looks at. The study gives
// 40 kW at 270 K, 38.6 at 320 K, and 40.7 to 41.7 between 200 and 100 K.
const curve=[[100,41.7],[200,40.7],[270,40],[320,38.6]]
export function sinkFactor(sink){
 const T=clamp(sink,curve[0][0],curve.at(-1)[0]),i=Math.max(1,curve.findIndex(([t])=>t>=T))
 const [a,u]=curve[i-1],[b,v]=curve[i]
 return (u+(v-u)*(T-a)/(b-a))/40
}
// Mean of both faces of an upright panel with emissivity 0.85 and
// absorptivity 0.2: half sees the ground, one side sees the Sun.
export function sinkTemperature(soil,vis,across=1){
 return ((.5*SOIL.emissivity*SIGMA*soil**4+.2/.85*SOLAR*vis*across/2)/SIGMA)**.25
}
// Heat of the fission products after shutdown, as a share of the power
// (Way and Wigner). seconds since shutdown, seconds of operation before it.
export const decayHeat=(since,ran)=>ran>0?clamp(.066*(Math.max(10,since)**-.2-(Math.max(10,since)+ran)**-.2)):0
export const uranium=heat=>heat*1000*YEAR/(200*1.602176634e-13)/6.02214076e23*.235
export const initializeNuclear=t=>Object.assign(t,{core:'cold',start:0,aux:NUCLEAR.battery,ran:0,made:0,offAt:null,net:0})
export const nuclearUnits=w=>(w.heavy||[]).filter(t=>t.kind==='nuclear'&&t.ready)
export const nuclearRunning=w=>!!w.heavy?.some(t=>t.kind==='nuclear'&&t.ready&&(t.core==='on'||t.core==='starting'&&t.start>0))
// The study expects ten years. Each converter gets its own life around it.
export const converterLife=(w,t,i)=>NUCLEAR.life*(.7+.6*draw(w.seed,'nuclear'+t.id+':'+i,0))
export const convertersUp=(w,t)=>w.realism?.life?Array.from({length:NUCLEAR.converters},(_,i)=>t.ran<converterLife(w,t,i)).filter(Boolean).length:NUCLEAR.converters
const glow=(w,t)=>t.offAt==null?0:t.level*decayHeat(w.t-t.offAt,t.ran)
// Share of the full heat of the core at this moment.
export function coreLevel(w,t){
 if(t.core==='on')return convertersUp(w,t)/NUCLEAR.converters
 return t.core==='starting'?Math.max(t.start,glow(w,t)):glow(w,t)
}
export const inSector=(t,p)=>{
 const d=Math.atan2(p.y-t.y,p.x-t.x)-(t.a||0)
 return Math.abs(Math.atan2(Math.sin(d),Math.cos(d)))<=NUCLEAR.fan
}
// The shield of every size is cut for the same dose at 1 km. What passes
// beside it grows with the heat of the core. Hills are not counted.
export function sectorDose(t,p,level=1){
 const k=inSector(t,p)?NUCLEAR.inside:NUCLEAR.outside*nuclearSpec(t).heat/NUCLEAR.reference
 return level*k/Math.max(1,(p.x-t.x)**2+(p.y-t.y)**2)
}
export function nuclearDose(w,p){
 let rate=fusionDose(w,p)
 for(const t of nuclearUnits(w)){
  const level=coreLevel(w,t)
  if(level)rate+=sectorDose(t,p,level)
 }
 return rate
}
// What each plant delivers now, and the help it needs to start. Its own
// battery and panel carry the pumps and drives first, then the base does.
export function nuclearRates(w,sun,temp=250){
 return nuclearUnits(w).map(t=>{
  const q=nuclearSpec(t),up=convertersUp(w,t)/NUCLEAR.converters
  const sky=sun.az!=null,vis=t.core==='off'||t.core==='cold'?0:terrainLight(sun,t.x,t.y,ground(t.x,t.y,w)+5,w)
  if(t.core==='starting'){
   const array=NUCLEAR.array*vis,need=NUCLEAR.aux-array
   return {id:t.id,kw:0,heat:q.heat*t.start,array,ask:t.aux>1e-9?0:need}
  }
  if(t.core!=='on')return {id:t.id,kw:0,heat:q.heat*glow(w,t),ask:0}
  // The panels stand along the heading, edge on to the base.
  const a=t.a||0,across=sky?Math.abs(sun.y*Math.cos(a)-sun.x*Math.sin(a)):1
  const sink=sinkTemperature(sky?groundTemperature(sun,t.x,t.y,w):temp,vis,across)
  return {id:t.id,kw:q.kw*up*sinkFactor(sink),heat:q.heat*up,sink,ask:0}
 })
}
export function nuclearLoads(units,load){
 for(const q of units)if(q.ask)load('nuclear'+q.id,'nuclear',q.ask)
}
export function nuclearCommand(w,t,p){
 if(p.work==='react'){
  if(t.core==='on'||t.core==='starting')return 'busy'
  t.core='starting';t.start=0
  return ''
 }
 if(p.work==='quench'){
  if(t.core!=='on'&&t.core!=='starting')return 'missing'
  const level=coreLevel(w,t)
  // Drums turn in at once. What fissioned stays warm for months.
  t.core='off'
  if(t.ran>0){t.level=level;t.offAt=w.t}
  t.start=0;t.net=0
  return ''
 }
 return 'invalid'
}
export function nuclearInterval(w,s,until){
 for(const q of s.rates.nuclear||[]){
  const t=w.heavy.find(t=>t.id===q.id)
  if(t.core==='on'){
   if(w.realism?.life)for(let i=0;i<NUCLEAR.converters;i++){
    const left=converterLife(w,t,i)-t.ran
    if(left>0)until(left)
   }
  }else if(t.core==='starting'){
   const l=s.rates.loads.find(l=>l.id==='nuclear'+t.id)
   const base=l?l.kw*l.fraction:0,own=q.ask?0:NUCLEAR.aux-q.array
   q.rate=Math.min(1,(q.array+own+base)/NUCLEAR.aux)/NUCLEAR.start;q.drain=own
   if(own)until(t.aux*3600/own)
   if(q.rate)until((1-t.start)/q.rate)
   // Heat and radiation climb with it. Follow them in small steps.
   until(600)
  }else if(t.offAt!=null)until(Math.max(600,.1*(w.t-t.offAt)))
  ;(s.nuclear??=[]).push({id:t.id,core:t.core,kw:q.kw,heat:q.heat,rate:q.rate||0,drain:q.drain||0,start:t.start,aux:t.aux,ran:t.ran,made:t.made})
 }
}
export function nuclearStep(w,s,dt,end,event){
 for(const a of s.nuclear){
  const t=w.heavy.find(t=>t.id===a.id)
  t.net=a.kw
  if(a.core==='on'){
   t.ran=a.ran+dt;t.made=a.made+a.kw*dt/3600
   // The housekeeping supply of the plant tops its battery up again.
   t.aux=Math.min(NUCLEAR.battery,a.aux+dt/3600)
  }else if(a.core==='starting'){
   t.start=Math.min(1,a.start+a.rate*dt);t.aux=Math.max(0,a.aux-a.drain*dt/3600)
   if(end&&t.start>1-1e-9){t.core='on';t.start=1;t.offAt=null;t.level=0;w.rev++;event?.(w,'reactorOn')}
  }
 }
}
// Where a plant would point and how its cable runs, for the desk. The box
// at the base end stands on the first free ground along the line.
export const headingTo=(p,q={x:0,y:0})=>Math.atan2(q.y-p.y,q.x-p.x)
export function yearlyDose(t,p){return sectorDose(t,p)*8766*1000}
