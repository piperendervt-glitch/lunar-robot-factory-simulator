// A station is a real hopper at the last support. The collector uses
// the same wheel solver, route planner and excavation strokes as usual.
import {capacity} from './rover.mjs'
import {ground,iceGrade} from './terrain.mjs'
import {surveyed} from './lola.mjs'
import {dock,armTime} from './realism.mjs'
import {available} from './reliability.mjs'
import {lead} from './site-lead.mjs'
import {dist} from './line-physics.mjs'
import {mixOre} from './geology.mjs'
import {PLANT} from './power.mjs'

export function fill(h,kg,ice,ore,fe){
 h.ore=mixOre(h.kg-h.ice,h.ore,kg-ice,ore)
 h.fe=mixOre(h.kg-h.ice,h.fe,kg-ice,fe)
 h.kg+=kg;h.ice+=ice
}
export function take(h,kg){
 const ice=h.kg?kg*h.ice/h.kg:0
 h.ice=Math.max(0,h.ice-ice);h.kg=Math.max(0,h.kg-kg)
 return {load:kg,ice,ore:h.ore,fe:h.fe}
}
const terminal=l=>l.points.at(-1)
// A support rests on the soil, or on the block a repair crew put under it.
export const displaced=(w,p)=>Math.abs(ground(p.x,p.y,w)+(p.shim||0)-p.z)>.08
export const siteList=(w,l)=>w.sites.filter(s=>s.line===l.id&&s.m>0)
function survey(w,l,plan,ice){
 const p=terminal(l)
 for(const radius of ice?[1.9,2.4,3.5]:[3.5,5,6.5,8])for(let j=0;j<16;j++){
  const x=p.x+radius*Math.cos(j*Math.PI/8),y=p.y+radius*Math.sin(j*Math.PI/8)
  const q={x,y},grade=iceGrade(x,y,w.seed)
  if(!surveyed(x,y)||y> -3.5&&y<2.1&&x> -8.8&&x<.75||!!grade!==ice||
    [...w.sites,...w.terrain.spent].some(s=>dist(s,q)<1.75)||
    w.lines.some(a=>a.points.some(b=>dist(b,q)<1.75)))continue
  const slope=Math.hypot(ground(x+.3,y,w)-ground(x-.3,y,w),ground(x,y+.3,w)-ground(x,y-.3,w))/.6
  if(slope>(ice?.2:.12)||!plan(w,p,q))continue
  w.sites.push({...q,id:w.uid++,m:PLANT.site,line:l.id,...(ice?{ice:grade}:{})})
  return ''
 }
 return 'site'
}
export function lineCommand(w,id,action,value,plan){
 const l=w.lines.find(q=>q.id===id&&q.ready)
 if(!l||!l.drive)return 'missing'
 if(action==='skip'){
  // A failed outlet strands its own freight. Only material still at
  // this heading may change hands, and only on the player's order.
  const j=w.lineWork,r=lead(w)
  if(!l.hopper||!l.fault||!j?.town||!j.dig||j.outlet!==l.id||j.id!==value||j.phase!=='excavate'||
     r?.service!=='line'||r.lineBuilder!==j.who||r.goal||r.stalled||r.load!==j.builderKg)return 'busy'
  j.outlet=0
  if(j.excavated-j.dig.back-j.sent>1e-7){
   j.phase='fillSkip';j.q=0;j.siteKW=0
  }
 }else if(action==='mode'){
  if(l.kind==='pipe'){
   if(!['out','in','off','heat','rfc'].includes(value)||value==='rfc'&&
     (!w.equipment.rfc||!w.equipment.gasTank||l.options.fluid!=='water'))return 'invalid'
   if(l.transit&&value!=='off'&&value!=='heat'&&value!==l.direction)return 'busy'
  }else{
   if(!['full','timed','optimize','off'].includes(value))return 'invalid'
   if(value==='full'&&!l.options.core||value==='optimize'&&!w.equipment.rack)return 'missing'
  }
  l.mode=value
 }else if(l.kind==='pipe'&&action==='heater'){
  if(!l.options.heated||typeof value!=='boolean')return 'missing'
  l.heater=value
 }else if(l.hopper){
  if(action==='survey'||action==='ice')return survey(w,l,plan,action==='ice')
  if(action==='collect'){
   if(value===-1){
    const r=w.rovers.find(r=>r.haul===id)
    if(!r)return 'missing'
    delete r.haul;delete r.service;delete r.transfer;delete r.stalled
    r.goal=r.path=null;r.dig=0;r.watts=60;delete r.stroke
   }else{
    const r=w.rovers[value]
    if(!Number.isInteger(value)||!r||r.spec?.width===0||r.goal||r.hold||r.load||r.remote||r.serviced||r.service||r.grade||r.dig||
       r.installing||r.loading||r.waitDock||r.ramp||r.unloading||r.freight||r.tools||r.stalled||w.rovers.some(a=>a.haul===id)||
       !available(w,'rover'+value)||!value&&w.aiAuto)return 'busy'
    r.haul=id;r.service='haul'
   }
  }else if(action==='signals'&&l.options.signals&&typeof value==='boolean')l.bypass=!value
  else if(action==='switch'&&l.parent&&typeof value==='boolean')l.disconnected=!value
  else if(action==='period'&&Number.isInteger(value)&&value>=60&&value<=3600)l.period=value
  else return 'invalid'
 }else return 'invalid'
 w.span=null
 return ''
}

export function collect(w,r,i,seconds,go,plan,event){
 const l=w.lines.find(l=>l.id===r.haul),end=terminal(l)
 if(r.stalled||r.dig||r.goal)return
 r.v=r.w=r.pull=0;r.watts=60
 function trip(p){
  const path=plan(w,r,p)
  if(!path){r.stalled=p;event(w,'stalled');return}
  go(w,r,p,path)
 }
 if(r.load){
  if(dist(r,end)>.55)return trip({x:end.x,y:end.y,id:-5})
  if(l.hopper.kg+r.load>400+1e-6){l.queue='hopper';return}
  r.watts=460
  r.transfer=(r.transfer||0)+seconds
  if(r.transfer<4*armTime(w))return
  fill(l.hopper,r.load,r.ice||0,r.ore,r.fe)
  l.received=(l.received||0)+r.load
  r.watts=60;r.load=0
  delete r.transfer;delete r.ore;delete r.fe;delete r.ice
 }
 l.queue=''
 if(r.autoCharge&&r.kwh<.45){
  if(dist(r,dock)>1)return trip({...dock,id:-5})
  if(r.kwh<capacity(r)){r.recharging=true;return}
 }
 const s=siteList(w,l)[0]
 if(s)trip({x:s.x,y:s.y,id:s.id})
 else l.queue='site'
}

