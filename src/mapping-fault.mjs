import {draw,record} from './incidents.mjs'
import {CHARGER,TENDER as T} from './mapping-spec.mjs'
import {breakCar,resumeWorm} from './worm.mjs'
import {pillarFailed,pillarMended} from './pillar.mjs'

const life=(seed,key,index)=>-Math.log1p(-draw(seed,key,index))
export const carLife=(seed,c)=>life(seed,'worm'+c.id,c.serial??0)*1090/-Math.log(.95)
const unitKey=t=>(t.rack?'tender':'pillar')+t.id

// Each clock starts at repair. No new random samples are consumed by
// weather boundaries, pauses or discarded interval predictions.
export function wearInterval(w,t,leg,until){
 if(!w.realism.wear||!t.kwh||t.fault)return
 const speed=leg?.seconds?Math.hypot(leg.x-t.x,leg.y-t.y)/leg.seconds:0
 if(t.cars){
  if(!speed)return
  const start=t.cars.map(c=>c.metres??0)
  let next=Infinity
  for(const [i,c] of t.cars.entries())if(!c.fault)next=Math.min(next,carLife(w.seed,c)-start[i])
  if(!Number.isFinite(next))return
  until(next/speed)
  return {start,next}
 }
 const index=t.serial??0,key=unitKey(t)
 const run=t.run??0,awake=t.awake??0
 const wheel=life(w.seed,key+'wheel',index)*20000-run
 const sensor=life(w.seed,key+'sensor',index)*36000000-awake
 if(speed)until(wheel/speed)
 if(!t.sleep)until(sensor)
 return {run,awake,wheel,sensor,sleep:!!t.sleep}
}

export function failUnit(w,t,kind,avoid=[]){
 if(!t||t.cars)return 'missing'
 if(!['eye','radio','wheel'].includes(kind))return 'invalid'
 if(t.fault)return 'busy'
 t.fault=kind
 if(t.rack){
  t.job=t.leg=null
  t.path=[]
  t.phase=kind==='wheel'?'blocked':'home'
  t.why=kind
  delete t.elapsed
 }else pillarFailed(w,t,avoid)
 record(w,'failure',unitKey(t),kind)
 w.span=null
 return ''
}

export function wearStep(w,t,o,dt,end){
 const s=o.wear
 if(!s)return
 const d=t.metres-o.metres
 if(t.cars){
  for(const [i,c] of t.cars.entries())if(!c.fault)c.metres=s.start[i]+d
  if(!end||d<s.next-1e-9)return
  for(const [i,c] of t.cars.entries()){
   if(c.fault||c.metres<carLife(w.seed,c)-1e-9)continue
   breakCar(w,t.id,i,'wear')
   record(w,'failure','worm'+c.id,'wear')
  }
  return true
 }
 t.run=s.run+d
 t.awake=s.awake+(s.sleep?0:dt)
 if(!end)return
 if(d>=s.wheel-1e-9)failUnit(w,t,'wheel')
 else if(!s.sleep&&dt>=s.sensor-1e-9)failUnit(w,t,draw(w.seed,unitKey(t)+'part',t.serial??0)<.5?'eye':'radio')
 return !!t.fault
}

export function mended(w,t,kind){
 if(kind!=='jump'){
  const c=t.cars?.[0]??t
  c.serial=(c.serial??0)+1
  c.fault=''
  if(t.cars)c.metres=0
  else t.run=t.awake=0
 }
 if(t.cars)return resumeWorm(w,t)
 if(t.fault)return
 if(!t.rack)return pillarMended(w,t)
 t.phase='idle'
 t.why=''
 t.job=t.leg=null
 t.path=[]
}

const rover=(w,t)=>w.rovers.findIndex((r,i)=>!r.v&&!r.w&&!r.goal&&!r.service&&!r.serviced&&!r.damage&&
 !r.dig&&!r.loading&&!r.unloading&&r.spec?.arm!==false&&Math.hypot(r.x-t.x,r.y-t.y)<=4&&
 ![...w.mapping.pillars,...w.mapping.tenders||[]].some(q=>q!==t&&q.mend?.rover===i))
export function mendReason(w,t){
 if(t.cars||!t.fault||t.mend||w.mapping.tenders?.some(q=>q.job?.id===t.id))return 'busy'
 if(Math.hypot(t.x,t.y)>CHARGER.radius)return 'home'
 if(w.spares<T.parts)return 'spares'
 return rover(w,t)<0?'rover':''
}
export function mend(w,t){
 const why=mendReason(w,t)
 if(why)return why
 t.mend={rover:rover(w,t),seconds:T.repair}
 t.leg=null
 t.phase='mend'
 delete t.elapsed
 return ''
}
export function mendStep(w,t,dt){
 const why=rover(w,t)!==t.mend.rover?'rover':w.spares<T.parts?'spares':''
 if(!why&&(t.mend.seconds-=dt)>1e-8)return
 delete t.mend
 if(why){
  t.phase='idle'
  t.why=why
  return
 }
 w.spares-=T.parts
 w.fixedRev=-1
 mended(w,t,'mend')
}
