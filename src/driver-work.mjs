import {E_SINTER,SOIL} from './physics.mjs'
import {podOnGround} from './town-space.mjs'
import {loadTrain} from './driver-load.mjs'
import {driverSurvey} from './driver-physics.mjs'
import {driverStructure} from './driver-structure.mjs'
import {townQuote,startTown} from './town.mjs'
import {metalMass} from './metallurgy.mjs'
import {elementEarth} from './elements.mjs'
import {townCargo} from './town-cargo.mjs'
import {dist} from './line-physics.mjs'
import {dock} from './realism.mjs'
import {ground} from './terrain.mjs'

export const pilot={x:-5,y:-18,az:128,pitch:0,feeds:1,banks:1,switching:'silicon',storage:'flywheel',gap:4}
export const driverMass=k=>metalMass[k]||townCargo[k][0]
// A cassette includes both guides. The lunar variant uses rolled strip,
// Al pairs and fired insulators, not unprocessed ore in lieu of wire.
export function segmentBill(seg,line,first,local=false){
 const {banks,storage,switching}=line
 const parts=local?{plate:600,cable:90,glass:3,fiber:12}:{coilKit:10}
 if(first)parts.driverHead=1
 if(line.feeds>1){
  parts.cable=(parts.cable||0)+line.feeds-1
  if(first)parts.inverter=line.feeds-1
 }
 if(switching==='silicon')parts.pulser=banks
 else Object.assign(parts,{rotary:banks,relayFe:10*banks})
 if(storage==='flywheel')parts.rotorBank=banks
 else parts.capBank=4*banks
 const base=3000+seg.pier*100
 const excavated=seg.cut*SOIL.rho,fill=seg.fill*SOIL.rho
 const consumed=base+fill
 const borrow=Math.max(0,consumed-excavated),spoil=Math.max(0,excavated-consumed)
 // Spoil stays by the trench. The adjacent borrow strip is worked once.
 const earthwork=(excavated+borrow+fill)*2500/3.6e6
 const firing=base*E_SINTER/3.6e6
 const inputs=Object.entries(parts)
 const kg=inputs.reduce((m,[k,n])=>m+n*driverMass(k),0)
 const lunar=inputs.reduce((m,[k,n])=>m+n*(metalMass[k]?metalMass[k]-(elementEarth[k]||0):0),0)
 const trips=Math.ceil((kg-(first?130:0))/100)
 return {...seg,parts,kg,lunar,base,fillKg:fill,borrow,spoil,earthwork,firing,trips,
  work:earthwork+firing+kg*.02}
}
export function driverPlan(w,p={}){
 if(!p||typeof p!=='object')return {err:'range'}
 const {x,y,az,pitch,feeds=1,banks,switching,storage,gap}=w.driver||{...pilot,...p}
 const line={x,y,az,pitch,feeds,banks,switching,storage,gap}
 const from=w.driver?.length||0
 const bad={err:'range',points:[],parts:{}}
 if(!Number.isInteger(feeds)||feeds<1||feeds>64||![x,y].every(Number.isInteger)||y> -5||dist(line,dock)>30||!Number.isFinite(az)||
  !Number.isFinite(pitch)||pitch< -5||pitch>45||!Number.isInteger(banks)||banks<1||banks>20||
  !['silicon','local'].includes(switching)||!['capacitor','flywheel'].includes(storage)||
  ![1,2,3,4,5].includes(gap))return bad
 line.z0=w.driver?.z0??ground(x,y,w)
 const length=from+100
 const survey=driverSurvey(w,line,length)
 if(survey.err)return {...bad,err:survey.err,line,length}
 const seg=segmentBill(survey.segments.at(-1),line,!from,p.local===true)
 const plan={x,y,kind:'driver'}
 const q=townQuote(w,plan,{err:'',parts:seg.parts,seconds:12,who:p.who})
 const blocked=[...w.landers,...(w.ryuguLog?.landings?.filter(podOnGround)||[]),...w.buildings,...w.habitats,...w.cells,w.fission,...w.winter.towers,w.order,w.port.extra,
  ...w.jobs.map(j=>j.dest),...w.rovers.slice(1)].filter(Boolean)
 const points=survey.points.filter(a=>a.s>=from)
 const pads=[...(w.aprons||[]),...(w.port.ready||w.port.paved||w.port.guest?[w.port]:[])]
 if(points.some(a=>blocked.some(b=>dist(a,b)<(b.tier?3:2.1))||pads.some(b=>dist(a,b)<4)||
   w.lines.some(l=>!l.options?.buried&&l.points.some(b=>dist(a,b)<1.6))))q.err='site'
 if(w.driver?.job||w.driver?.shot)q.err='busy'
 return {...q,points,length,line,seg,plan,structure:driverStructure(w,line,[seg],null,from)}
}
export function buildSegment(w,p,send){
 const q=driverPlan(w,p)
 if(q.err)return q.err
 const problem=startTown(w,q.plan,send,q)
 if(problem)return problem
 const d=w.driver??={...q.line,length:0,sections:[],local:0,energy:0,loss:0,heat:0,hot:0,shots:0,
  shipments:[],cargo:{},customers:{},received:0,lost:0,fees:0}
 d.job={seg:q.seg,phase:'deliver',trip:0,trips:q.seg.trips,stored:0,s:0,installed:0,elapsed:0}
 return ''
}
export {workLeg} from './driver-load.mjs'
export function workStep(w,d,s,dt,end,event){
 const j=d.job,{leg,elapsed,rate}=s
 j.elapsed=Math.min(leg.seconds,elapsed+dt*rate)
 j.s=leg.from+(leg.to-leg.from)*j.elapsed/leg.seconds
 if(!end||j.elapsed<leg.seconds-1e-8)return
 j.elapsed=0
 if(j.phase==='out'){
  j.phase='lay'
 }else if(j.phase==='lay'){
  j.installed+=j.load;j.load=0
  j.phase='back'
 }else if(++j.trip<j.trips)loadTrain(d)
 else{
  d.length+=100
  const a=j.seg
  if(d.switching==='local'){
   a.pairs=Array.from({length:d.banks},(_,i)=>j.pairs?.[i]??{limit:350})
   d.rotaryKW=(d.rotaryKW||0)+a.pairs.reduce((sum,p)=>sum+p.limit/1000,0)
  }
  d.sections.push({...a,commissioned:w.t,reference:w.temp})
  d.local+=a.lunar+a.base+a.fillKg
  d.job=null;w.rev++
  event(w,'driverReady')
 }
}
