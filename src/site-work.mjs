// A construction bay borrows the EB gun (returned on 01) or receives
// a cutter/skip. Drill the pilot hole before deciding whether to drive.
import {capacity,vehicle} from './rover.mjs'
import {lead,leadId} from './site-lead.mjs'
import {available,efficiency} from './reliability.mjs'
import {scheduled} from './power.mjs'
import {digging,groundReport,rock,oreAt} from './deep.mjs'
import {fill} from './line-dispatch.mjs'
import {mixOre} from './geology.mjs'

export const gunKg=12
const sitePhases=['excavate','weld','backfill','sample']
export const siteRunning=j=>!!j?.town&&sitePhases.includes(j.phase)
const powered=(w,j)=>available(w,'builder'+j.who)&&scheduled(w,'builder'+j.who)&&scheduled(w,leadId(w))&&available(w,leadId(w))
const link=(w,id)=>w.lines.find(l=>l.id===id&&l.ready&&l.hopper&&!l.freight&&l.carts.length)
export function excavationQuote(w,q,p){
 const l=p.outlet&&link(w,p.outlet)
 if(p.outlet&&(!l||Math.hypot(l.points.at(-1).x-p.x,l.points.at(-1).y-p.y)>4))q.err||='outlet'
 q.report=groundReport(w,q)
 q.dig=digging(q.method,q.depth,q.report.hard,q.kind==='lock')
}
export function deployTools(w,j,q){
 const p=j.plan
 if(q.shell==='iron'){
  j.gun=gunKg
  j.weldJ=(q.kind==='pod'?24:18)*q.mm*180000
 }
 if(!q.method)return
 j.dig=digging(q.method,q.depth,rock(w,p).hard,q.kind==='lock')
 j.excavated=j.sent=j.wear=0
 j.grade=oreAt(w,p)
 j.outlet=p.outlet||0
}
const skip=w=>Math.min(vehicle(lead(w)).cap-w.lineWork.builderKg,140)
function free(w,j){
 const l=link(w,j.outlet)
 return j.outlet?l&&!l.fault?Math.max(0,400-l.hopper.kg):0:skip(w)
}
export function sitePower(w,load){
 const j=w.lineWork
 if(!siteRunning(j))return
 const cutting=j.phase==='excavate'
 const run=powered(w,j)&&(!cutting||free(w,j)>1e-6||j.excavated<j.dig.back)
 const kw=cutting?4:j.phase==='weld'?3:j.phase==='sample'?.5:1
 load('site30','site30',run?kw:0)
}
function phase(j,name){
 j.phase=name;j.q=0;j.siteKW=0
}
export function siteInterval(w,s,until){
 const j=w.lineWork
 if(!siteRunning(j))return
 const c=s.rates.loads.find(l=>l.id==='site30')
 const kw=(c?.kw||0)*(c?.fraction||0)
 const a=s.site={kw,q:j.q,kwh:j.siteKWh||0,dug:j.excavated||0,phase:j.phase}
 if(!kw)return
 if(j.phase==='excavate'){
  const {kg,back,Jkg}=j.dig
  a.goal=Math.min(kg,back+j.sent+free(w,j))
  a.total=kg
  a.rate=1000*kw*(1-.4*j.wear)/Jkg
  until((a.goal-a.dug)/a.rate)
 }else{
  const joules=j.phase==='weld'?j.weldJ:j.phase==='sample'?450000:j.dig.fillSeconds*1000
  a.rate=kw*1000*efficiency(w,'builder'+j.who)/joules
  until((1-a.q)/a.rate)
 }
}
export function siteStep(w,s,dt,end){
 const a=s.site
 if(!a)return
 const j=w.lineWork
 j.siteKW=a.kw
 if(!a.kw)return
 j.siteKWh=a.kwh+a.kw*dt/3600
 if(a.phase==='excavate'){
  j.excavated=Math.min(a.goal,a.dug+a.rate*dt)
  j.q=j.excavated/a.total
  j.wear=j.dig.wear*j.q
  if(!end||j.excavated<a.goal-1e-7)return
  const dm=Math.max(0,j.excavated-j.dig.back-j.sent)
  if(dm>1e-7){
   if(!j.outlet){phase(j,'fillSkip');return}
   const l=link(w,j.outlet)
   fill(l.hopper,dm,0,j.grade.ore,j.grade.fe)
   l.received=(l.received||0)+dm;j.sent+=dm
  }
  if(j.q>=1-1e-9)phase(j,'assemble')
  return
 }
 j.q=Math.min(1,a.q+a.rate*dt)
 if(!end||j.q<1-1e-9)return
 if(a.phase==='weld'&&j.dig?.back)phase(j,'backfill')
 else phase(j,'handover')
}
export function beginSite(j,r,phaseName){
 phase(j,phaseName);r.watts=60
}
export function moveSkip(w,j,r,arm,go,stand,dock){
 if(j.phase==='fillSkip'){
  if(!arm(4))return
  // A stopped conveyor can leave more than one skip at the face.
  // Reserve the backfill and leave any excess for the next run.
  r.muck=Math.min(skip(w),j.excavated-j.dig.back-j.sent)
  r.load+=r.muck
  go('muck',dock)
 }else if(j.phase==='muck'){
  if(r.muck){
   if(!arm(4))return
   const kg=r.muck
   w.rawOre=mixOre(w.raw,w.rawOre,kg,j.grade.ore)
   w.rawFe=mixOre(w.raw,w.rawFe,kg,j.grade.fe)
   w.raw+=kg;w.delivered+=kg;j.sent+=kg
   r.load=j.builderKg;delete r.muck;r.watts=60
   j.hauls=(j.hauls||0)+1
  }
  if(w.realism.battery&&r.kwh<capacity(r)){r.recharging=true;return}
  go('resumeDig',stand(w,j.bays[0]))
 }else if(j.phase==='resumeDig'){
  beginSite(j,r,j.sent>=j.dig.spoil-1e-6?'assemble':
   j.excavated-j.dig.back-j.sent>1e-7?'fillSkip':'excavate')
 }
}
