import {parkFootprint} from './park-space.mjs'
// Supply aprons share the visiting port's furnace and collector 01,
// but retain their own coordinates, material provenance and soil edits.
import {townOccupied,podBlocked} from './town-space.mjs'
import {SOIL,MOON,SUPPLY,blade,wheel,clamp} from './physics.mjs'
import {armTime,scoopRate,BUCKET,TOOL_WATTS} from './realism.mjs'
import {vehicleMass} from './rover.mjs'
import {ground,excavate,addSoil} from './terrain.mjs'
import {standing} from './yards.mjs'

export const FIELD_SOUTH=-620
export const freightField={x:-2,y:-500}
export function inLandingField({x,y}){
 return Number.isFinite(x)&&Number.isFinite(y)&&Math.abs(x)<=610&&y>=FIELD_SOUTH+10&&y<=-6
}
export const location=w=>w.landing||(w.realism?.remote?freightField:{x:-2,y:-13.5})
export const apronAt=(w,site=location(w))=>w.aprons?.find(p=>p.x===site.x&&p.y===site.y)
export function apronIndex(w){
 const p=apronAt(w)
 if(p)return w.aprons.indexOf(p)
 const {x,y}=location(w)
 return (w.aprons??=[]).push({x,y,tiles:0,ready:false,paved:false,localKg:0,berm:[]})-1
}
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
function occupied(w,p){
 return (w.port.paved||w.port.ready||w.port.work)&&near(w.port,p)<5||
  !!w.fission&&near(w.fission,p)<5.1||
  parkFootprint(w,p.x,p.y,4.1)||w.winter?.towers.some(t=>near(t,p)<5.1)||
  standing(w).some(c=>near(c,p)<3.2)||w.jobs.some(j=>j.dest&&near(j.dest,p)<3.2)||
  w.landers.some(l=>near(l,p)<3.1+1.6*SUPPLY[l.tier].scale)
}
export function siteBlocked(w,p){
 return !inLandingField(p)||townOccupied(w,p,3)||occupied(w,p)||w.aprons?.some(a=>near(a,p)>0&&near(a,p)<5.1)
}

// The rover faces the work point from the station side. The four
// borrow pits sit beside, not underneath, the apron and ramp.
export const BERM_LOADS=4
// The original 800 kg berm has four borrow sites. Each site may now
// require several journeys. Record the actual soil placed on each pass.
const sectionKg=800/BERM_LOADS
export const bermSections=p=>p?.berm?.filter(b=>b.kg>=sectionKg).length||0
export function embankment(p,i){
 const d=Math.hypot(p.x,p.y),u=-p.x/d,v=-p.y/d
 const point=(a,b)=>({x:p.x+u*a+v*b,y:p.y+v*a-u*b})
 const cut=point(7.2+(i-1.5)*2.6,4.5)
 const fill=point(7.2,(i-1.5)*.12)
 return {cut,fill,from:{x:cut.x-v*.9,y:cut.y+u*.9},to:{x:fill.x+u*.95,y:fill.y+v*.95}}
}
export function bermBlocked(w,p){
 for(let i=0;i<BERM_LOADS;i++){
  const {cut,fill,from,to}=embankment(p,i)
  for(const point of [cut,fill,from,to]){
   if(point.y> -3.65||occupied(w,point)||podBlocked(w,point.x,point.y,1.2))return true
   if(w.aprons?.some(a=>near(a,point)<3))return true
  }
 }
 return false
}

export function bermArm(w,r,seconds,j,p,vehicle,go,home){
 const loading=!j.loaded,index=bermSections(p),work=embankment(p,index),point=loading?work.cut:work.fill
 const placed=p.berm[index]?.kg||0
 const a=Math.atan2(point.y-r.y,point.x-r.x)-r.a,delta=Math.atan2(Math.sin(a),Math.cos(a))
 const turn=seconds*(w.realism?.drive?.3:1.8)
 r.a+=clamp(delta,-turn,turn)
 if(Math.abs(delta)>turn)return
 j.phase='arm'
 if(loading){
  const {wheels,D,b,scoop}=vehicle
  const cap=Math.min(vehicle.cap,sectionKg-placed)
  const hold=wheels*wheel((vehicleMass(r)+r.load)*MOON.g/wheels,1,D,b).H
  const force=blade(scoop.d,scoop.w)
  const rate=w.realism?.excavate?scoopRate(hold,force,TOOL_WATTS,MOON.g):
   scoop.w*scoop.d*scoop.v*SOIL.rho*clamp(hold/force)
  r.watts=60+(w.realism?.excavate?TOOL_WATTS:force*scoop.v/.8)
  // Transfer one powered bucket at a time and clear the exact same
  // kilograms from the height field. Keep fractional work in the save.
  j.timer+=seconds*rate
  const kg=Math.min(BUCKET,cap-r.load)
  j.progress=clamp(j.timer/kg)
  if(j.timer<kg-1e-9)return
  excavate(w,point,kg,1.2);r.load+=kg;j.timer=Math.max(0,j.timer-kg)
  if(r.load<cap)return
  j.loaded=true
  return go(work.to)
 }
 r.watts=60+vehicle.pmax
 j.timer+=seconds
 j.progress=clamp(j.timer/(4*armTime(w)))
 if(j.progress<1-1e-10)return
 addSoil(w,point.x,point.y,r.load,.84)
 p.berm[index]={...point,kg:placed+r.load,z:ground(point.x,point.y,w)}
 r.load=0;j.loaded=false;j.progress=0
 const next=bermSections(p)
 if(next===BERM_LOADS)return home()
 if(index===next)j.timer=0
 go(embankment(p,next).from)
}
