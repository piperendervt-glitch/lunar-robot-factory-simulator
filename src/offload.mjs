// A station order travels on the service data channel. Durations are in
// seconds, payloads in decimal Mbit. A stage never borrows the previous
// stage's partially used tick.
import {MOON} from './physics.mjs'
import {flightTicks,RELAY_MBPS} from './radio.mjs'
import {available} from './reliability.mjs'
import {frameMbits} from './remote-clock.mjs'
import {townCargo} from './town-cargo.mjs'
import {vitaminMass} from './vitamins.mjs'

export const tasks={
 route:{up:24,down:1,seconds:3},image:{up:frameMbits,down:.08,seconds:2},
 timetable:{up:6,down:.2,seconds:4},design:{up:40,down:2,seconds:8}
}
export const travelTicks=mbps=>flightTicks(MOON.distance,mbps===RELAY_MBPS)
export const transferTicks=(bits,mbps)=>mbps>0?Math.ceil(bits*30/mbps-1e-9):Infinity
export const packetRate=(link,guest,video)=>Math.max(0,link-guest-video)
export function earthQuote(key,mbps,multiplier=1,carrier=mbps){
 const {up,down,seconds}=tasks[key]
 const link=(up+down)*.0025*multiplier,cpu=seconds*.015*multiplier
 const ticks=transferTicks(up,mbps)+transferTicks(down,mbps)+seconds*30+2*travelTicks(carrier)
 return {up,down,seconds,ticks,link,cpu,total:link+cpu}
}
export const managed=w=>!!w.offload?.mode
export const serving=w=>!!(w.offload?.job||managed(w))
export const transmitting=w=>['up','down'].includes(w.offload?.job?.phase)
export const localReflex=m=>!!m&&m.design.control!=='chip'
export const slots=mode=>mode==='split'?2:mode==='lean'?1:0
export const cardKW=.02
export const cardWear=(hours,dose)=>hours/20000+dose/10
export const usable=c=>!!c&&cardWear(c.hours,c.dose)<1-1e-12
export function controllers(w){
 const o=w.offload
 return (o?.cards||[]).slice(0,slots(o?.mode)).filter(usable).length
}
export function fieldControl(w,branch,cool,base,online){
 const o=w.offload
 if(!o?.mode)return null
 const field=!!(branch?.kw&&branch.fraction===1&&cool===1&&base.fraction===1&&available(w,'core')&&usable(o.cards?.[0]))
 const backup=field&&o.mode==='split'&&usable(o.cards[1])
 const running=field&&(o.mode==='split'?backup:online&&o.connected>=travelTicks(online))
 return {field,backup,running:!!running,rover:!!running&&w.radio?.local[o.rover]!==false}
}
export function installCard(w,slot,tin){
 const o=w.offload??={}
 const cards=o.cards??=[]
 if(slot===1&&!cards.length)cards.push(null)
 cards[slot]={dose:tin.dose,hours:0,since:w.t}
}

// The challenge counts itemised electronic imports once, on irreversible
// issue or loss. Moving a tin into storage or cancelling a repair is free.
const year=365*86400
export function consumeChip(w,key,n=1){
 const log=w.chipStore?.consumption||[]
 if(!w.chipStore||!n)return
 w.chipStore.since??=w.t
 const grams=n*1000*(key==='processor'?townCargo.processor[0]:vitaminMass.chip)
 while(log.length&&w.t-log[0].t>=year)log.shift()
 log.push({t:w.t,key,grams})
 w.chipStore.consumption=log
}
export const annualChips=w=>(w.chipStore?.consumption||[]).reduce((g,e)=>g+(w.t-e.t<year?e.grams:0),0)

const stageTime=(j,mbps)=>transit(j)?j.left/mbps:j.left/30
const transit=j=>j.phase==='up'||j.phase==='down'
export function offloadInterval(w,s,until){
 const o=w.offload,a=s.offload={connected:o.connected||0}
 const {earthMbps,packetMbps,control}=s.rates
 if(o.mode==='lean'&&earthMbps&&a.connected<travelTicks(earthMbps))
  until((travelTicks(earthMbps)-a.connected)/30)
 const j=o.job
 if(j&&earthMbps&&(!transit(j)||packetMbps)){
  a.left=j.left
  until(stageTime(j,packetMbps))
 }
 if(o.cards?.length){
  const branch=s.rates.loads.find(l=>l.id==='field')
  a.dose=w.coreDose||0
  a.cards=o.cards.map((c,i)=>{
   if(!usable(c))return null
   const duty=w.realism.life&&i<slots(o.mode)&&branch?.kw?branch.fraction*s.rates.cool:0
   const wear=cardWear(duty,s.dose?.coreRate||0)
   if(wear)until((1-cardWear(c.hours,c.dose))*3600/wear)
   return {hours:c.hours,duty,dose:c.dose}
  })
 }
 if(control?.backup){
  if(earthMbps&&o.outage||!earthMbps&&o.armed&&!o.outage)until(1/30)
  const r=w.rovers[o.rover]
  if(r)a.start={x:r.x,y:r.y,load:r.load}
 }
}

// A successful drill needs a real loss of contact, powered local execution
// under an accepted Earth plan, and actual work while the link is down.
function outage(w,s){
 const o=w.offload
 const {control,earthMbps,carrier}=s.rates
 const r=w.rovers[o.rover],h=w.metal.thermostat
 const lunar=r&&localReflex(r.machine)&&available(w,'rover'+o.rover)||
  h?.closed&&!h.failure&&s.rates.loads.some(l=>l.id==='heater'&&l.kw*l.fraction>0)
 const ready=!!(lunar&&control?.backup&&control.rover&&o.applied!=null&&r&&!r.damage&&!r.stalled&&available(w,'rover'+o.rover))
 if(!ready){delete o.outage;o.armed=false;return}
 if(earthMbps){
  if(o.outage?.worked)o.survived=w.t
  delete o.outage
  o.armed=true
 }else if(!carrier&&o.armed){
  const q=o.outage??={since:s.start/30,worked:false}
  const p=s.offload.start
  if(p&&o.trip&&(r.load!==p.load||Math.hypot(r.x-p.x,r.y-p.y)>1e-6))q.worked=true
 }
}

export function offloadStep(w,s,tick,solve,event){
 const o=w.offload,a=s.offload,j=o.job,end=tick===s.end
 const {earthMbps,packetMbps}=s.rates
 const ticks=tick-s.start
 if(o.mode)o.connected=earthMbps?a.connected+ticks:0
 if(a.cards)for(const [i,p] of a.cards.entries())if(p){
  const c=o.cards[i]
  c.hours=p.hours+p.duty*ticks/108000
  c.dose=p.dose+Math.max(0,(w.coreDose||0)-a.dose)
  if(end&&!usable(c))event(w,'chipFailed')
 }
 if(end&&o.mode)outage(w,s)
 if(!j||a.left==null)return
 j.left=Math.max(0,a.left-(transit(j)?ticks*packetMbps/30:ticks))
 if(!end||j.left>1e-8)return
 if(j.phase==='up'){j.phase='out';j.left=travelTicks(earthMbps)}
 else if(j.phase==='out'){j.phase='solve';j.left=tasks[j.key].seconds*30}
 else if(j.phase==='solve'){
  j.answer=solve(j.key,j.packet)
  delete j.packet
  j.phase='down';j.left=tasks[j.key].down
 }else if(j.phase==='down'){j.phase='back';j.left=travelTicks(earthMbps)}
 else{
  const book=o.results??={}
  book[j.key]={...j.answer,sent:j.sent,received:w.t}
  delete o.job
  event(w,'earthResult')
 }
}
