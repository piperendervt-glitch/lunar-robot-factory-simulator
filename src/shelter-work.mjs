// Orders of the crane that prints the shell of the crewed base.
import {CRANE} from './heavy-spec.mjs'
import {distance,halt} from './heavy.mjs'
import {steer} from './heavy-drive.mjs'
import {leadFrom} from './paver-work.mjs'
import {HEAD,SHELL,shellBill,place,aimHead,headAt,shellDone,share} from './shelter.mjs'

const shelterOf=(w,id)=>w.heavy.find(e=>e.kind==='shelter'&&e.ready&&e.id===id)
const open=(e,i)=>e.stretches[i].by==null&&e.stretches[i].course<SHELL.courses
export const standAt=(e,i)=>({x:e.x+place(e,i),y:e.y+HEAD.off,a:0})
const freePlace=(e,t)=>e.stretches.map((_,i)=>i).filter(i=>open(e,i))
 .sort((a,b)=>distance(standAt(e,a),t)-distance(standAt(e,b),t))[0]
// Widest and highest positions of the head on one stretch, for the balance.
export function headPoses(e,i,t){
 const at={...t,...standAt(e,i)},list=[],n=16
 for(const course of [0,8,12,16,20,25])for(let k=0;k<=n;k++){
  const q=share(e.units,i)*shellBill(e.units).rows[course].print*k/n
  const stretches=e.stretches.map((s,j)=>j===i?{course,part:'print',q}:s),p=headAt({...e,stretches},i)
  list.push({slew:Math.atan2(p.y-at.y,p.x-at.x),reach:distance(p,at)})
 }
 return list
}
export function printEstimate(w,t,p,margin,ballastFor){
 const e=shelterOf(w,p.shelter)
 if(!e)return {err:'missing'}
 if(e.closed)return {err:'full'}
 const at=Number.isInteger(p.at)?p.at:freePlace(e,t)
 if(at==null||!e.stretches[at]||!open(e,at))return {err:'busy'}
 const stand=standAt(e,at),from=leadFrom(w,{...stand,width:4}),poses=headPoses(e,at,t),here={...t,...stand}
 const bill=shellBill(e.units),heads=w.heavy.filter(a=>a.kind==='crane'&&a.ready&&!a.fault&&a.head&&a.print?.shelter===e.id&&a!==t).length+1
 const left=1-shellDone(e)
 return {err:!t.head?'head':!from?'cable':'',at,stand,from,poses,heads,bill,
  margin:Math.min(...poses.map(a=>margin(w,here,{...a,kg:HEAD.kg,swing:[0,0]}).margin)),
  ballast:ballastFor(w,here,HEAD.kg,poses),
  seconds:left*(bill.kwh/HEAD.kw*3600+bill.tiles*HEAD.tile+bill.fill/HEAD.pour)/Math.min(heads,e.units),kwh:left*bill.kwh}
}
export function startPrint(w,t,q,id){
 halt(t)
 t.print={shelter:id,at:q.at,stage:'reach'};t.phase='print'
 shelterOf(w,id).stretches[q.at].by=t.id
}
// Give the place to another crane.
export function leavePrint(w,t){
 const e=shelterOf(w,t.print.shelter),s=e?.stretches[t.print.at]
 if(s?.by===t.id)s.by=null
 delete t.print;t.lead=null
}
export function printStep(w,t,dt,check){
 const j=t.print,e=shelterOf(w,j.shelter),s=e?.stretches[j.at]
 if(!e){delete t.print;halt(t);return 0}
 if(j.stage==='reach'){
  const p=standAt(e,j.at)
  return steer(w,t,p,dt,()=>{
   const from=leadFrom(w,{...p,width:4})
   if(!from){halt(t,'cable');return}
   t.lead={x:from.x,y:from.y,id:from.id,via:{x:from.x,y:from.y},wear:0}
   j.stage='plug';j.left=600
  })
 }
 if(j.stage==='plug'){
  if((j.left-=dt)<=0)j.stage='next'
  return .5
 }
 // Between two courses: look again at the balance, or move on.
 if(s.course>=SHELL.courses){
  s.by=null
  const next=freePlace(e,t)
  t.lead=null
  if(next==null){delete t.print;halt(t);t.phase='stow';return 0}
  j.at=next;j.stage='reach';e.stretches[next].by=t.id
  return 0
 }
 s.by=t.id
 if(!check(headPoses(e,j.at,t)))return 0
 t.swing=[0,0,0,0];t.rates={};t.v=0
 j.stage='work'
 aimHead(w,t,e)
 return 0
}
export const reachLimit=CRANE.maxReach
