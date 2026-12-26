import {parkFootprint} from './park-space.mjs'
// Operator orders execute at lunar receipt, never in the display loop.
// Each step uses the regular route, wheel, tool and maintenance controllers.
import {vehicle,vehicleMass,capacity} from './rover.mjs'
import {available,friction} from './reliability.mjs'
import {scheduled} from './power.mjs'
import {maintenanceQuote,scheduleMaintenance,cancelMaintenance} from './maintenance.mjs'
import {dock,driveRates,docked} from './realism.mjs'
import {movingTool} from './machine-duty.mjs'
import {MOON} from './physics.mjs'
import {bladeContact} from './collector.mjs'
import {ground,paved,roadFactor} from './terrain.mjs'
import {onDeck} from './building-space.mjs'
import {roadSoil,landerWall} from './traverse.mjs'
import {townBlocked} from './town-space.mjs'
import {surveyed} from './lola.mjs'
import {gradeAt} from './atlas-route.mjs'
import {footprint} from './supply.mjs'
import {landedGuest} from './services.mjs'

export const cutRun=6
export const progressLimit=({yaw,blade},width)=>2*(Math.PI/yaw+width/blade)
const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y)
export const busy=r=>r.goal||r.operation||r.aligning||r.unloading||r.loading||r.installing||r.service||
 r.serviced||r.hold||r.grade||r.retreat||r.dig||r.ramp||r.waitDock||movingTool(r)||r.v||r.w
function occupied(w,p){
 const {x,y}=p
 const within=(a,radius)=>a&&distance(p,a)<radius
 return onDeck(x,y,w)||paved(w,x,y)||landerWall(x,y)||townBlocked(w,x,y)||
  within(w.fission,1.23)||parkFootprint(w,x,y,.55)||w.winter?.towers.some(t=>within(t,1.3))||
  w.landers.some(l=>within(l,footprint(l.tier)+.53))||within(landedGuest(w),2.13)
}
export function cutIssue(w,i,p){
 const r=w.rovers[i],m=vehicle(r)
 if(!m.width)return 'noBlade'
 if(r.load>=m.cap)return 'trayFull'
 if(!surveyed(p.x,p.y))return 'blocked'
 if(occupied(w,p))return 'pavedCut'
 if(gradeAt(w,p)>.2)return 'steepCut'
 // The actual approach may turn at waypoints. Recheck with the final heading.
 const a=distance(r,p)>.08?Math.atan2(p.y-r.y,p.x-r.x):r.a
 const x=.3*Math.cos(a),y=.3*Math.sin(a)
 const slope=Math.atan((ground(p.x+x,p.y+y,w)-ground(p.x-x,p.y-y,w))/.6)
 const weight=(vehicleMass(r)+r.load)*MOON.g,{vmax,blade}=driveRates(w,m)
 const edge=bladeContact(w,{...r,x:p.x,y:p.y,a},[weight*Math.cos(slope)/m.wheels,weight*Math.sin(slope),
  roadSoil(roadFactor(w,p.x,p.y)),vmax,blade,friction(w,'rover'+i)])
 if(occupied(w,edge))return 'pavedCut'
 if(!edge.depth)return edge.reach?'hardCut':'lowCut'
 return ''
}
// What a dig order at this point would answer, before it is sent. Several
// rovers can be selected, so one that can dig is enough. A tray that is full
// now may be empty by the time a queued order starts, and ground that has not
// been reported yet is not judged.
export function digRefusal(w,ids,p){
 if(w.terrain.estimated||![p.x,p.y].every(Number.isFinite))return
 let first
 for(const i of ids){
  const r=w.rovers[i]
  if(!r||r.stale)return
  const issue=cutIssue(w,i,p)
  if(!issue||issue==='trayFull'&&(r.fieldTask||r.queue?.length))return
  first??={i,issue}
 }
 return first
}
export function recovery(w,i,target){
 const r=w.rovers[target]
 if(!r||target===i)return
 const action=r.coldBoard||r.coldPack||!available(w,'rover'+target)?'tow':r.kwh<=.2*capacity(r)?'jump':null
 if(action)return {actor:'rover'+i,target:'rover'+target,action}
}
function cancelRescue(w,task){
 if(task?.kind==='rescue'&&w.maintenance?.queue.some(j=>j.number===task.number))
  cancelMaintenance(w,-1,task.number)
}
export function clearOrders(w,r){
 cancelRescue(w,r.fieldTask)
 delete r.fieldTask
 delete r.chargeOrder
 delete r.queue
 delete r.orderError
 delete r.failedSeq
}
function start(w,i,o,execute){
 const r=w.rovers[i]
 if(!available(w,'rover'+i)||r.coldBoard)return 'failed'
 if(!scheduled(w,'rover'+i)||!r.kwh&&!docked(r))return 'power'
 if(r.quarry||!i&&w.aiAuto||r.remote||r.freight||r.service||r.serviced||r.grade||r.dig||r.ramp||r.hold||w.teaching?.run?.i===i)return 'busy'
 const cmd=(cmd,args)=>execute(w,{cmd,args,rover:i,field:true})
 if(o.kind==='rescue'){
  const job=recovery(w,i,o.target)
  if(!job)return 'noRescue'
  const err=maintenanceQuote(w,job).err||scheduleMaintenance(w,job)
  if(err)return err
  r.fieldTask={...o,number:w.maintenance.sequence}
 }else if(o.kind==='unload'){
  if(!r.load)return 'noSoil'
  const err=cmd('operate',[i,'unload'])
  if(err)return err
  r.fieldTask=o
 }else{
  const p=o.kind==='charge'?dock:o
  if(o.kind==='dig'){
   const issue=cutIssue(w,i,p)
   if(issue)return issue
  }
  const err=cmd('target',[i,'point',null,p])
  if(err)return err
  if(r.lowered)cmd('tool',[i,'up'])
  r.fieldTask=o
  if(o.kind==='charge')r.chargeOrder=true
 }
 delete r.orderError
 delete r.failedSeq
 w.span=null
 return ''
}
export function orderField(w,i,order,append,execute){
 const r=w.rovers[i]
 if(!w.fieldControl||!r||!Number.isInteger(i)||!order)return 'invalid'
 if(order.kind==='cancel'){
  const index=r.queue?.findIndex(q=>q.seq===order.seq)??-1
  if(index<0)return 'missing'
  r.queue.splice(index,1)
  if(!r.queue.length)delete r.queue
  if(order.seq===r.failedSeq){delete r.orderError;delete r.failedSeq}
  return ''
 }
 const {kind,x,y,target}=order
 if(!['dig','unload','charge','move','rescue'].includes(kind))return 'invalid'
 if((kind==='move'||kind==='dig')&&(!Number.isFinite(x)||!Number.isFinite(y)))return 'invalid'
 const o=kind==='rescue'?{kind,target}:kind==='move'||kind==='dig'?{kind,x,y}:{kind}
 if(append&&(busy(r)||r.fieldTask||r.queue?.length)){
  r.orderSeq=(r.orderSeq||0)+1
  ;(r.queue??=[]).push({...o,seq:r.orderSeq})
  return ''
 }
 const previous=r.fieldTask
 const err=start(w,i,o,execute)
 if(!err){
  cancelRescue(w,previous)
  if(kind!=='charge')delete r.chargeOrder
  delete r.queue
 }
 return err
}
export function runField(w,i,r,execute,event){
 const task=r.fieldTask
 const fail=(err,announce=true)=>{
  r.orderError=err
  delete r.fieldTask
  delete r.chargeOrder
  if(announce)event(w,err)
 }
 if(r.stalled||r.retreat||r.serviced||r.orderError)return
 if(task?.cut){
  if(r.operation==='cut'){
   if(r.lift===1){
    if(distance(r,task.cut)>=cutRun||r.load>=vehicle(r).cap){
     execute(w,{cmd:'operate',args:[i,'cut'],rover:i,field:true})
    }else if(r.load>task.lastLoad){task.lastLoad=r.load;task.dry=0}
    else if(task.dry>30*progressLimit(driveRates(w,vehicle(r)),vehicle(r).width)){
     execute(w,{cmd:'operate',args:[i,'cut'],rover:i,field:true})
     fail('hardCut')
    }
   }else task.dry=0
   return
  }
 }
 if(busy(r))return
 if(task?.kind==='unload'&&r.load)return fail('blocked',false) // drive reported it
 if(task?.kind==='charge'&&r.kwh<capacity(r))return
 if(task?.kind==='rescue'&&w.maintenance?.queue.some(j=>j.number===task.number))return
 if(task?.kind==='dig'&&!task.cut){
  const issue=cutIssue(w,i,r)||execute(w,{cmd:'operate',args:[i,'cut'],rover:i,field:true})
  if(issue)return fail(issue)
  task.cut={x:r.x,y:r.y};task.dry=0;task.lastLoad=r.load
  return
 }
 delete r.fieldTask
 delete r.chargeOrder
 if(r.queue?.length){
  const err=start(w,i,r.queue[0],execute)
  if(err){r.failedSeq=r.queue[0].seq;return fail(err)}
  r.queue.shift()
  if(!r.queue.length)delete r.queue
 }
}
