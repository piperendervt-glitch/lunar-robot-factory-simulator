import {record,draw} from './incidents.mjs'
import {solarStorm} from './radio.mjs'
import {HAB_DAY,MIN_COVER} from './habitat-physics.mjs'
import {shelter} from './building-space.mjs'
import {waterStock,suited,residential} from './habitat.mjs'
import {evaHazards,evaStatus} from './eva.mjs'
import {diet,limits,exposure,dosePerHour,forecastDose,partials,roomLeak,pressureSeconds,fireIndex} from './safety-physics.mjs'
export {limits,forecastDose} from './safety-physics.mjs'
export {hazardText} from './safety-text.mjs'

const room=(w,id)=>w.habitats.find(h=>h.id===id)
const cover=(w,h)=>shelter(w,h)?.sand||0
function connected(w,h){
 const group=[h]
 for(const a of group)for(const d of a.doors)if(d.open){
  const b=room(w,d.to)
  if(b&&!group.includes(b))group.push(b)
 }
 return group
}
function gauge(w,h){
 const {o2,co2}=partials(h)
 const group=connected(w,h)
 let space=0,loss=0,people=0
 for(const a of group){
  const v=a.volume/a.kelvin
  space+=v;loss+=v*roomLeak(a)
  for(const p of w.crew?.people||[])if(p.room===a.id&&p.health!=='dead'&&!suited(w.crew,p))people++
 }
 const seconds=pressureSeconds(o2,12,loss/space,people*diet.oxygen*8.314/(32*space*HAB_DAY))
 return {o2,co2,seconds,fireIndex:fireIndex(h),leak:(h.o+h.n+h.co2+h.vapour)*roomLeak(h)*1000,
  wear:h.wear||0,scrubber:h.scrubber||0,fire:!!h.fire}
}
export function instruments(w,h){
 return {...gauge(w,h),annual:forecastDose(w,h,cover(w,h))}
}

// No exact date is published before the warning actually reaches the
// local station. Use the same minute and stream as the radio blackout.
export function flareNotice(w){
 const active=solarStorm(w.seed,w.t)
 if(!active&&!solarStorm(w.seed,w.t+1800))return null
 const day=Math.floor(w.t/HAB_DAY)
 const start=day*HAB_DAY+3600+60*Math.floor(1260*draw(w.seed,'flareTime',day))
 return {active,left:start+(active?3600:0)-w.t}
}

export function safetyCommand(w,action,id){
 const c=w.crew,h=room(w,id)
 if(!c?.enabled||!h||h.broken)return 'missing'
 const group=connected(w,h)
 const present=c.people.some(p=>p.health==='well'&&p.id!==c.eva?.person&&group.some(a=>a.id===p.room))
 if(action==='inspect'){
  if(h.inspection)return 'busy'
  if(present&&c.spares)c.spares--
  else if(h.patch&&!h.hole)h.patch=false
  else return present?'stock':'state'
  h.inspection=600
 }else if(action==='backup'){
  if(!c.backup)return 'stock'
  c.backup--;h.scrubber=0;h.switchedAt=w.t
 }else if(action==='vent'||action==='extinguish'){
  if(!present&&!h.kw)return 'power'
  if(action==='vent')h.vent=!h.vent
  else{
   if(!h.fire||h.agentUsed)return 'state'
   h.fire=false;h.agentUsed=true;h.suppressedUntil=w.t+900
  }
 }else return 'invalid'
 w.span=null
 return ''
}

// Danger duration is distinct from the time since the warning was seen.
// The initial value and the changing severity are retained through saves.
const tolerance={depress:90,hypoxia:90,co2:600,temperature:1800,fire:60,water:2*HAB_DAY,food:7*HAB_DAY,
 storm:0,evaAir:60,evaPower:120,evaWater:300,evaFall:600,evaMachine:60}
const lowOxygen=key=>key==='depress'||key==='hypoxia'
export const realisticOutcome=key=>['storm','evaFall','evaMachine','food'].includes(key)?'injured':'dead'
const precursors={storm:['flare'],depress:['groundMove','seam','test'],fire:['seam'],temperature:['power'],
 hypoxia:['oxygen','power'],co2:['power','scrubber'],water:['power']}
function priorSignal(c,p,key,t){
 const previous=c.warnings.find(a=>a.person===p.id&&a.t<t&&
  (precursors[key]?.includes(a.key)||key.startsWith('eva')&&a.key==='evaReturn'))
 return previous&&{t:previous.t,key:previous.key,value:previous.initial}
}
function trace(w,p,h,g,warning){
 const c=w.crew,{key,value}=warning
 const factors=[]
 let source=warning.source
 if(source)factors.push(source.reason)
 if(h){
  const group=connected(w,h)
  for(const a of group){
   if(a.outer||a.vent)factors.push('vent')
   if(a.hole)factors.push(a.puncture||'hole')
   if(a.fire)factors.push('fire')
   if(!source&&(key==='fire'?a.fire:key==='depress'&&(a.hole||a.outer||a.vent)))
    source={room:a.id,reason:key==='fire'?'fire':a.hole?a.puncture||'hole':'vent'}
  }
  if(!h.tested&&!h.wasTested)factors.push('test')
  if(!h.kw||!h.on)factors.push('power')
  if(h.method&&!h.cooling)factors.push('cooling')
  if(!h.refill)factors.push('valve')
  if(h.checkedAt==null||h.wear>=.7)factors.push('inspect')
  if(h.scrubber>=1)factors.push('scrubber')
  if(!c.backup)factors.push('backup')
  if(group.some(a=>a.fire&&a.mode==='oxygen'))factors.push('rich')
  if(cover(w,h)<MIN_COVER)factors.push('shield')
 }
 if(!c.ship?.available)factors.push('ship')
 if(!c.spares)factors.push('spares')
 if(p.fatigue>=.5)factors.push('fatigue')
 if(!(w.oxygen+c.oxygen))factors.push('oxygen')
 if(c.eva?.person===p.id){
  for(const a of c.warnings)if(a.person===p.id&&a.key.startsWith('eva')&&a.key!==key)factors.push(a.key)
 }
 const metrics={o2:g?.o2||0,co2:g?.co2||0,kelvin:h?.kelvin||0,pressure:h?.pressure||0,
  leak:g?.leak||0,wear:g?.wear||0,scrubber:g?.scrubber||0,fireIndex:g?.fireIndex||0,
  dose:p.dose,annual:p.annual,fatigue:p.fatigue,shift:p.shift}
 if(c.eva?.person===p.id){
  const e=c.eva,q=evaStatus(w)
  metrics.suit={oxygen:e.suit.oxygen,water:e.suit.water,kwh:e.suit.kwh,damage:e.suit.damage,
   x:e.x,y:e.y,remaining:q.remaining,back:q.back}
 }
 const outcome=w.realism.preset==='intro'?'warning':w.realism.preset==='realistic'?realisticOutcome(key):'injured'
 if(outcome!=='warning'){p.health=outcome;p.needsReturn=true}
 const report={t:w.t,since:warning.t,danger:warning.danger,key,value,initial:warning.initial,room:h?.id||0,
  person:p.id,name:p.name,role:p.role,outcome,metrics,factors:[...new Set(factors)]}
 if(source)report.source=source
 // Freeze the signal that was actually present before the threshold. A
 // later repair or review must not rewrite the original chain of events.
 if(warning.precursor)report.precursor=warning.precursor
 c.reports.push(report)
 record(w,'crewReport',p.id,key,value)
}

export function recommendations(w,r){
 const c=w.crew,h=room(w,r.room)
 if(r.key.startsWith('eva'))return !c.eva&&(!c.people.length||c.suits>0||c.suit?.kwh>=1&&!c.suit.damage)
 const sealed=a=>residential(a)&&a.tested&&(a.shell!=='iron'||a.proven)&&a.on&&a.kw&&!a.hole&&!a.broken&&!a.fire&&!a.vent&&partials(a).o2>=17
 if(r.key==='storm')return w.habitats.some(a=>(!c.people.length||a.id===c.refuge)&&sealed(a)&&cover(w,a)>=MIN_COVER)&&!solarStorm(w.seed,w.t)
 // A failed foundation is irreparable. Its isolated room cannot be used
 // by subsequent crews, so verify a replacement rather than the rubble.
 const source=room(w,r.source?.room)
 if(source?.broken||h?.broken){
  const failed=source?.broken?source:h
  return !c.people.length&&failed.doors.every(d=>!d.open)&&w.habitats.some(sealed)
 }
 if(!h||!h.tested||h.hole||h.broken||h.fire||h.vent||!h.on||!h.kw||h.wear>=.7)return false
 if(r.key==='temperature'&&r.factors?.includes('cooling')&&!h.cooling)return false
 if(['weld','brittle'].includes(r.source?.reason)&&source?.shell==='iron'&&!source.proven)return false
 const g=gauge(w,h)
 if(g.o2<17||g.co2>=.5||h.kelvin<280||h.kelvin>304||connected(w,h).some(a=>a.hole||a.outer||a.vent||a.fire))return false
 if(r.key==='fire')return h.checkedAt>r.t
 if(r.key==='water')return waterStock(w)+c.water>0
 if(r.key==='food')return c.food>0||!c.people.length&&c.plan.backup
 if(r.key==='co2')return h.scrubber<.8&&(h.switchedAt>r.t||h.checkedAt>r.t)
 return h.refill&&w.oxygen+c.oxygen>0
}

export function safetyInterval(w,s,until){
 const c=w.crew
 if(!c?.enabled||!c.people.length)return
 s.storm=solarStorm(w.seed,w.t)
 for(const a of c.warnings){
  if(a.danger==null||a.reported)continue
  const p=c.people.find(p=>p.id===a.person)
  if(p?.health==='well'||p?.health==='injured'&&w.realism.preset==='realistic')until(tolerance[a.key]/(1+p.fatigue)-a.elapsed)
 }
}

function symptoms(w,h,g,add){
 const c=w.crew
 if(!h)return
 const group=connected(w,h)
 const breach=group.find(a=>a.hole||a.vent||a.outer)
 const fire=group.find(a=>a.fire)
 const movement=group.find(a=>a.method==='adit'&&!a.broken&&a.damage>0)
 if(movement)add('groundMove',100*movement.damage)
 if(fire)add('fire',fireIndex(fire),true)
 if(breach)add('depress',g.o2,g.o2<12,{room:breach.id,reason:breach.hole?breach.puncture||'hole':'vent'})
 else if(g.o2<17)add('hypoxia',g.o2,g.o2<12)
 if(g.co2>=.5)add('co2',g.co2,g.co2>=2)
 if(h.kelvin<280||h.kelvin>304)add('temperature',h.kelvin,h.kelvin<268||h.kelvin>320)
 if(!h.on||!h.kw)add('power',h.kw)
 if(g.wear>=.7)add('seam',g.wear)
 if(g.scrubber>=.8)add('scrubber',g.scrubber)
 if(!h.tested)add('test',h.pressure)
 if(cover(w,h)<MIN_COVER)add('shield',cover(w,h)*100)
 const n=c.people.length
 if(w.oxygen+c.oxygen<n*diet.oxygen)add('oxygen',w.oxygen+c.oxygen)
 if(h.dry||waterStock(w)+c.water<n*diet.water*(1-c.recycle))add('water',waterStock(w)+c.water,h.dry)
 if(h.hungry||c.food<n*diet.food)add('food',c.food,h.hungry)
}

export function safetyStep(w,s,dt,end){
 const c=w.crew
 if(!c?.enabled||!c.people.length)return
 const notice=flareNotice(w),warnings=[],start=s.start/30
 const year=Math.floor(start/(365*HAB_DAY))
 let sheltered=c.sheltering
 for(const p of c.people){
  if(c.eva?.unlimited&&c.eva.person===p.id)continue
  if(p.health==='dead'){sheltered=false;continue}
  const h=room(w,p.room),eva=suited(c,p)
  const place=h||(eva?c.eva:c.ship)||{x:0,y:0}
  const sand=h?cover(w,h):eva?cover(w,place):0
  const kw=s.rates.fission?.kw||0
  if(p.year!==year){p.year=year;p.annual=0}
  const rate=p.rate=dosePerHour(w,place,sand,s.storm,kw)
  const dose=exposure(rate,dt)
  p.annual+=dose;p.dose+=dose
  p.stormDose=s.storm?(p.stormDose||0)+dose:0
  if(eva||!h||h.id!==c.refuge||sand<MIN_COVER||p.health!=='well')sheltered=false
  const g=h?gauge(w,h):null
  const add=(key,value,danger=false,source=null)=>{
   // Isolating a leak changes the diagnosis but cannot reset an ongoing
   // oxygen deficit. Only a rise above the threshold clears its clock.
   const prev=c.warnings.find(a=>a.person===p.id&&(a.key===key||danger&&a.danger!=null&&lowOxygen(a.key)&&lowOxygen(key)))
   const a={t:prev?.t??w.t,key,value,initial:prev?.initial??value,room:p.room,person:p.id}
   if(prev?.source||source)a.source=prev?.source||source
   // Ground movement ceases to be a separate warning at collapse. Keep
   // the precursor on the new pressure alert even before an inquiry opens.
   const prior=prev?prev.precursor:priorSignal(c,p,key,a.t)
   if(prior)a.precursor=prior
   if(!prev?.notified&&end)record(w,'crewWarning',p.id,key,value)
   a.notified=prev?.notified||end
   if(danger){
    a.danger=prev?.danger??w.t
    a.elapsed=prev?.danger!=null?prev.elapsed+dt:0
    a.reported=!!prev?.reported
    const exposed=p.health==='well'||p.health==='injured'&&w.realism.preset==='realistic'
    if(end&&!a.reported&&exposed&&a.elapsed*(1+p.fatigue)>=tolerance[key]-1e-7){
     a.reported=true
     trace(w,p,h,g,a)
    }
   }
   warnings.push(a)
  }
  if(notice)add('flare',notice.left)
  if(p.stormDose>=limits.storm)add('storm',p.stormDose,true)
  if(p.annual>=limits.annual||p.dose>=limits.career){
   p.needsReturn=true
   add('limit',p.annual)
  }
  if(!c.ship?.available)add('ship',0)
  else if(c.ship.due-w.t<=3*HAB_DAY)add('serviceShip',c.ship.due-w.t)
  if(p.fatigue>=.5)add('fatigue',p.fatigue)
  if(eva){
   for(const a of evaHazards(w))add(a.key,a.value,a.danger)
  }else symptoms(w,h,g,add)
 }
 if(s.storm){
  c.refugeSeconds=sheltered?(c.refugeSeconds||0)+dt:0
  if(end&&!notice?.active&&c.refugeSeconds>=3600-1e-6)c.flareSafe=true
 }else c.refugeSeconds=0
 c.warnings=warnings.sort((a,b)=>b.t-a.t||Number(b.danger!=null)-Number(a.danger!=null))
}
