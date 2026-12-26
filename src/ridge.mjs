import {parkFootprint} from './park-space.mjs'
// Remote lunar PV. Collector 01 carries the structure, folded tracker
// and reel in a single load. Cable follows the actual wheel route.
import {capacity,vehicle} from './rover.mjs'
import {lead,leadId,leadOnAuto,withLead} from './site-lead.mjs'
import {MOON,SUPPLY,clamp,sky,terrainLight} from './physics.mjs'
import {ground} from './terrain.mjs'
import {metalMass} from './metallurgy.mjs'
import {armTime,dock} from './realism.mjs'
import {available} from './reliability.mjs'
import {podBlocked} from './town-space.mjs'

const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const approach=t=>({x:t.x,y:t.y+2})
const length3=(w,a,b)=>Math.hypot(distance(a,b),ground(a.x,a.y,w)-ground(b.x,b.y,w))
const spare=t=>4+t.height+1.94
export const towerHub=(w,t)=>ground(t.x,t.y,w)+t.height+1.94
export function towerYear(w,t){
 let sum=0,run=0,darkHours=0
 const hub=towerHub(w,t),hours=MOON.year/3600
 for(let h=0;h<hours;h++){
  const sun=sky(w.t+3600*(h+.5),undefined,w)
  const f=terrainLight(sun,t.x,t.y,hub,w)
  sum+=f
  run=f?0:run+1
  darkHours=Math.max(run,darkHours)
 }
 return {lit:sum/hours,darkHours}
}
export function towerQuote(w,p,plan){
 const {x,y,height,extra=0}=p||{}
 if(!Number.isFinite(x)||!Number.isFinite(y)||Math.abs(x)>610||y< -610||y> -32||
  !Number.isInteger(height)||height<1||height>10||!Number.isInteger(extra)||extra<0||extra>6)
  return {err:'site'}
 const parts={pv:1,column:height,beam:4,cable:extra}
 const kg=Object.entries(parts).reduce((m,[k,n])=>m+metalMass[k]*n,0)
 const t={x,y,height,extra},end=approach(t),z=ground(x,y,w)
 const probe={...lead(w),...dock}
 const trial={...w,rovers:withLead(w,probe),winter:{...w.winter,towers:[...w.winter.towers,t]}}
 const path=plan?plan(trial,probe,end):[]
 let grade=0,required=spare(t),prior=dock
 for(const point of [...(path||[]),end,t]){
  required+=length3(w,prior,point)
  prior=point
 }
 for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]])grade=Math.max(grade,Math.abs(ground(x+u,y+v,w)-z))
 const r=lead(w),metres=100*(1+extra)
 const site=podBlocked(w,x,y,3)||parkFootprint(w,x,y,3)||w.winter.towers.some(a=>distance(t,a)<4)||w.fission&&distance(t,w.fission)<5||
  distance(w.port,t)<5||w.aprons?.some(a=>distance(t,a)<5)||w.rovers.some(a=>distance(t,a)<2)||
  [...w.landers,w.order].some(a=>a&&distance(t,a)<3+1.6*SUPPLY[a.tier].scale)
 const err=w.tip?'down':site?'site':grade>.2?'grade':required>metres?'length':!path?'route':
  !r||!vehicle(r).arm||vehicle(r).cap<kg||!available(w,leadId(w))||leadOnAuto(w)||r.remote||r.service||r.serviced||r.waitDock||r.load||r.hold||r.goal||r.installing||r.loading||
  r.ramp||r.unloading||r.recharging||r.dig||r.grade||Math.abs(r.v)>.04?'rover':
  Object.entries(parts).some(([k,n])=>n>w.metal.stock[k])?'metal':''
 return {err,kg,parts,metres,required,grade,hub:towerHub(w,t)}
}

export function startTower(w,p,send){
 const r=lead(w),towers=w.winter.towers
 if(p==='recall'){
  const t=towers.at(-1)
  if(r?.service!=='tower'||t?.phase!=='lay'||!r.stalled)return 'state'
  if(!send(w,r,dock))return 'route'
  r.path=t.line.slice().reverse()
  t.phase='wind'
  return ''
 }
 const {err,kg,parts,metres}=towerQuote(w,p,(trial,probe,end)=>send(trial,probe,end)?probe.path:null)
 if(err)return err
 const t={id:'t'+(towers.length+1),k:'pv',ridge:true,x:p.x,y:p.y,height:p.height,extra:p.extra||0,
  kg,parts,metres,line:[],length:0,progress:0,phase:'dock',ready:false}
 if(!send(w,r,dock))return 'route'
 // The physical pieces remain in the reserved kit at the dock until pickup.
 for(const [k,n] of Object.entries(parts))w.metal.stock[k]-=n
 t.returned=w.metal.returns?.pv?.pop()||null
 towers.push(t)
 r.service='tower'
 return ''
}

export function payTowerCable(w,r){
 const t=w.winter.towers.at(-1)
 if(t.phase==='wind'){
  while(t.line.length>1&&distance(t.line.at(-2),r)<distance(t.line.at(-1),r))t.line.pop()
  t.length=t.line.at(-1).length
 }else if(t.phase==='lay'){
  const last=t.line.at(-1)
  if(distance(last,r)<(r.goal?.2:1e-8))return
  const length=t.length+length3(w,last,r)
  if(length+length3(w,r,t)>t.metres)return false
  t.length=length
  t.line.push({x:r.x,y:r.y,length})
 }else return
 r.load=t.kg-(t.length-spare(t))*(metalMass.cable/100)
}

export function towerArm(w,r,seconds,send,event){
 const t=w.winter.towers.at(-1)
 if(r.stalled)return
 function go(phase,goal){
  t.phase=phase;t.progress=0;r.watts=60
  delete r.towerArm
  if(!send(w,r,goal))event(w,'stalled')
 }
 function home(){
  delete r.service;delete r.towerArm
  r.watts=60;r.load=0
  if(t.ready){t.phase='complete';event(w,'installed')}
  else{
   for(const [k,n] of Object.entries(t.parts))w.metal.stock[k]+=n
   if(t.returned)w.metal.returns.pv.push(t.returned)
   w.winter.towers.pop()
  }
 }
 r.pull=r.v=r.w=0
 if(t.phase==='return')return home()
 if(t.phase==='dock'){
  if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
  r.towerArm=true;t.phase='load'
 }
 if(t.phase==='lay'){
  if(payTowerCable(w,r)===false){r.stalled=true;event(w,'stalled');return}
  const turn=seconds*(w.realism.drive?.3:1.8)
  const delta=Math.atan2(Math.sin(-Math.PI/2-r.a),Math.cos(-Math.PI/2-r.a))
  r.a+=clamp(delta,-turn,turn)
  if(Math.abs(delta)>turn)return
  t.phase='place'
 }
 r.watts=560
 const strokes=t.phase==='raise'?t.height+3:t.phase==='place'?4:1
 t.progress=Math.min(1,t.progress+seconds/(4*armTime(w)*strokes))
 if(t.progress<1-1e-10)return
 if(t.phase==='wind')return home()
 if(t.phase==='load'){
  r.load=t.kg;t.length=spare(t);t.line.push({x:r.x,y:r.y,length:t.length})
  return go('lay',approach(t))
 }
 if(t.phase==='place'){
  t.length+=length3(w,r,t)
  t.line.push({x:t.x,y:t.y,length:t.length})
  r.load=0;t.phase='raise';t.progress=0
 }else if(t.phase==='raise'){
  t.ready=true
  if(t.returned){
   const {opticalHealth,...panel}=t.returned
   Object.assign(t,panel)
   if(w.health&&opticalHealth)w.health['tower'+t.id]={...opticalHealth,since:w.t}
   delete t.returned
  }
  w.rev++
  go('return',dock)
 }
}
