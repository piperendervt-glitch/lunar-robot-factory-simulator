// The fixed works of a port for the giant class: a tank yard that makes
// hydrogen and oxygen from the ice of the base, the lamps around a pad and
// the control tower. SI, kg, kW at the bus. Kept clear of the freight and
// crew modules, because the power system reads it.
import {SUPPLY,G0,clamp} from './physics.mjs'
import {cryoMass} from './cryo-physics.mjs'
import {liquidEnergy,rocketFuel} from './port-physics.mjs'
import {launchCost} from './economy.mjs'

// Loss per day falls with the surface over the volume: 33 times the
// hydrogen of the small skid in 10 times the surface.
export const DEPOT={kw:120,hydrogen:1300,oxygen:10500,lossH:.003,lossO:.0006,
 flow:2,pump:15,line:150,hose:6,reach:9.5,pipe:50}
export const LIT=1.2,TOWER={kw:2,range:640}
const unit=liquidEnergy(1).kwh
export const depotUnit=unit
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
// The empty ship climbs on lunar propellant. Its descent charge still
// comes with the cargo on a tug from Earth, as for the small pods.
export function giantPlan(inbound,e,dv=1900,isp=420){
 const f=SUPPLY.giant,up=rocketFuel(f.dry,dv,isp),down=rocketFuel(f.dry+inbound,dv,isp)
 const hydrogen=up/9,oxygen=up-hydrogen
 const newTli=(f.dry+inbound)*f.tli/f.landed
 const tugTli=(5700+inbound+down)*Math.exp(927.8964/(342*G0))/.996
 return {up,down,hydrogen,oxygen,newTli,tugTli,discount:Math.max(0,(newTli-tugTli)/f.tli*launchCost(f,e,true))}
}
const empty=(w,l)=>l.tier==='giant'&&!l.crew&&!Object.values(l.items).some(n=>n>0)&&
 !w.rovers.some(r=>[r.ramp,r.loading,r.goal].some(g=>g?.index===w.landers.indexOf(l)))
export const returning=w=>w.landers.find(l=>l.fuelled&&empty(w,l))
export function initializeDepot(t){
 return Object.assign(t,{hydrogen:0,oxygen:0,ventH:0,ventO:0,made:0,used:0,on:true,fill:null,kw:0})
}
export const depotProduct=t=>Math.min(t.hydrogen*9,t.oxygen*9/8)
// Empty ships this yard could fill, nearest first.
export const ships=(w,t)=>w.landers.map((l,index)=>({l,index})).filter(({l})=>empty(w,l)&&!l.fuelled&&distance(l,t.pad)<8)
export const coupling=(t,l)=>{
 const d=Math.max(1,distance(t,l))
 return {x:l.x+(t.x-l.x)/d*DEPOT.reach,y:l.y+(t.y-l.y)/d*DEPOT.reach}
}
export function depotCommand(w,t,p){
 if(p.work==='make'){t.on=!t.on;return ''}
 if(p.work!=='fuel')return 'invalid'
 if(t.fill){
  if(p.off){release(w,t);return ''}
  return 'busy'
 }
 const ship=ships(w,t)[0]
 if(!ship)return 'ship'
 const need=giantPlan(0,w.economy).up
 if(depotProduct(t)<need-1e-6)return 'lox'
 t.fill={x:ship.l.x,y:ship.l.y,need,kg:0,rover:null}
 return ''
}
export function release(w,t){
 const r=w.rovers[t.fill?.rover]
 if(r?.service==='filler'){r.service=null;r.goal=r.path=null}
 t.fill=null
}
const target=(w,t)=>w.landers.find(l=>l.x===t.fill.x&&l.y===t.fill.y)
// The rover at the coupling holds the hose and watches the joint.
const attended=(w,t)=>{
 const r=w.rovers[t.fill?.rover],l=t.fill&&target(w,t)
 return !!r&&!!l&&!r.goal&&!r.v&&!r.damage&&distance(r,coupling(t,l))<1
}
export function tendFuel(w,send,free,lead){
 for(const t of w.heavy)if(t.fill){
  const l=target(w,t)
  if(!l){release(w,t);continue}
  const r=w.rovers[t.fill.rover]
  if(r&&!r.damage&&(r.goal||r.v||attended(w,t)))continue
  if(r?.service==='filler')r.service=null
  t.fill.rover=null
  if(!free(w)){t.wait='rover';continue}
  const next=lead(w)
  if(!send(w,next,coupling(t,l))){t.wait='route';continue}
  t.wait='';next.service='filler';t.fill.rover=w.rovers.indexOf(next)
 }
}
const due=(w,t)=>[w.order,w.port?.extra].some(o=>o&&distance(o,t)<8)
export function portWorksLoads(w,load){
 for(const t of w.heavy)if(t.ready){
  if(t.kind==='depot'){
   const room=Math.max(0,Math.min(9*(DEPOT.hydrogen-t.hydrogen),9/8*(DEPOT.oxygen-t.oxygen)))
   const kg=Math.min(room,Math.max(0,w.ice))
   // Throttled towards a full tank or an empty bin, never past it.
   const l=load('depot'+t.id,'depot',t.on?Math.min(DEPOT.kw,kg*unit*60):0)
   l.kg=kg
   load('filler'+t.id,'filler',attended(w,t)?DEPOT.pump:0)
  }else if(t.kind==='tower')load('tower'+t.id,'tower',TOWER.kw)
  else if(t.kind==='lights')load('padLights'+t.id,'padLights',due(w,t)?LIT:0)
 }
}
const power=(s,id)=>{
 const l=s.rates.loads.find(l=>l.id===id)
 return l?l.kw*l.fraction:0
}
export function portWorksInterval(w,s,until){
 for(const t of w.heavy||[])if(t.ready){
  if(t.kind==='tower'||t.kind==='lights'){
   const [id,kw]=t.kind==='tower'?['tower',TOWER.kw]:['padLights',LIT]
   ;(s.lamps??=[]).push([t.id,power(s,id+t.id)>=kw-1e-9])
   continue
  }
  if(t.kind!=='depot')continue
  const l=s.rates.loads.find(l=>l.id==='depot'+t.id),kw=power(s,l.id),rate=kw/(3600*unit)
  if(rate)until(l.kg/rate)
  const pump=t.fill?DEPOT.flow*power(s,'filler'+t.id)/DEPOT.pump:0
  if(pump)until((t.fill.need-t.fill.kg)/pump)
  const {hydrogen,oxygen,ventH,ventO,made,used}=t
  ;(s.depots??=[]).push({id:t.id,kw,rate,room:l.kg,pump,hydrogen,oxygen,ventH,ventO,made,used,filled:t.fill?.kg||0})
 }
}
export function portWorksStep(w,s,dt,end,event){
 for(const [id,lit] of s.lamps||[])w.heavy.find(t=>t.id===id).lit=lit
 for(const a of s.depots||[]){
  const t=w.heavy.find(t=>t.id===a.id)
  const kg=Math.max(0,Math.min(w.ice,a.room,dt*a.rate))
  w.ice-=kg;w.oxygenMade+=kg*8/9
  const h=cryoMass(a.hydrogen,kg/9,dt,DEPOT.lossH),o=cryoMass(a.oxygen,kg*8/9,dt,DEPOT.lossO)
  t.kw=a.kw;t.made=a.made+kg;t.used=a.used+a.kw*dt/3600
  t.ventH=a.ventH+Math.max(0,a.hydrogen+kg/9-h);t.ventO=a.ventO+Math.max(0,a.oxygen+kg*8/9-o)
  t.hydrogen=h;t.oxygen=o
  if(!a.pump||!t.fill)continue
  const moved=clamp(Math.min(t.fill.need-a.filled,dt*a.pump),0,Math.min(h*9,o*9/8))
  t.hydrogen-=moved/9;t.oxygen-=moved*8/9;t.fill.kg=a.filled+moved
  if(end&&t.fill.kg>=t.fill.need-1e-6){
   const l=target(w,t)
   l.fuelled=t.fill.need
   release(w,t);event(w,'fuelled')
  }
 }
}
const working=(w,kind,site,range)=>!!w.heavy?.some(t=>t.kind===kind&&t.ready&&t.lit&&distance(t,site)<range)
export const padLit=(w,site)=>working(w,'lights',site,8)
// Two ships in the same minutes are told apart from the tower.
// People on watch in a warm, lit cab can do the same by eye and radio.
const watched=(w,t)=>w.habitats?.some(h=>h.home===t.id&&h.room==='cab'&&h.kw>0&&w.crew?.people?.some(p=>p.room===h.id&&p.health==='well'))
export const towered=(w,site)=>working(w,'tower',site,TOWER.range)||
 !!w.heavy?.some(t=>t.kind==='tower'&&t.ready&&distance(t,site)<TOWER.range&&watched(w,t))
