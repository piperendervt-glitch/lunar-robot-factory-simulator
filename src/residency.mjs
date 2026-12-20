// One investigation covers all casualties until the operator demonstrates
// the corrective actions. Reports remain per person, compensation per loss.
import {record} from './incidents.mjs'
import {crewCommand,crewInterval,crewStep,onDuty} from './crew.mjs'
import {safetyCommand,safetyInterval,safetyStep,recommendations} from './safety.mjs'
import {evaCommand,evaInterval,evaStep} from './eva.mjs'

const day=86400
export function operator(w){
 const c=w.crew
 return c?.enabled&&!w.tip&&c.people.find(p=>p.health==='well'&&p.room&&
  c.eva?.person!==p.id&&onDuty(w,p)&&w.habitats.find(h=>h.id===p.room)?.kw>0)
}
export function localDesk(w){return !!(w.crew?.local&&operator(w))}
export function crewControl(w,cmd,action,value){
 const c=w.crew
 if(!c)return 'missing'
 if(cmd==='crew'&&action==='enable'){
  if(typeof value!=='boolean')return 'invalid'
  if(c.people.length||c.flight||c.transfer||c.ship||c.eva||w.landers?.some(l=>l.crew&&l.departure))return 'busy'
  if(!value)for(const h of w.habitats)if(h.suitKW)h.suitKW=0
  c.enabled=value
 }else if(!c.enabled)return 'state'
 else if(cmd==='crew'&&action==='local'){
  if(typeof value!=='boolean'||value&&!operator(w))return 'state'
  c.local=value
 }else if(cmd==='safety'&&action==='review'){
  if(!canReopen(w))return 'state'
  c.suspended=false
  c.reviewed=c.reports.length
  c.trust=Math.min(1,c.trust+.1)
  record(w,'crewReview','crew')
 }else{
  const result=(cmd==='crew'?crewCommand:cmd==='safety'?safetyCommand:evaCommand)(w,action,value)
  if(result)return result
 }
 w.span=null
 return ''
}
export function canReopen(w){
 const c=w.crew
 return c.suspended&&!c.withdrawn&&w.t>=c.holdUntil&&
  c.reports.slice(c.reviewed||0).every(r=>r.outcome==='warning'||recommendations(w,r))
}

// Returned crews and closed reports are append-only records. Keep their
// contents, but isolate the arrays and all actively changing state at the
// origin of each interval, including short frames and save/resume.
export function copyCrew(c){
 // A flight manifest is immutable until the transfer cabin starts moving.
 if(c.transfer||c.previous||c.eva)return structuredClone(c)
 return {...c,plan:{...c.plan},people:c.people.map(p=>({...p})),
  ship:c.ship&&{...c.ship},warnings:c.warnings.slice(),reports:c.reports.slice(),returned:c.returned.slice()}
}

export function residentInterval(w,s,until){
 const c=w.crew
 if(!c?.enabled)return
 if(c.holdUntil>w.t)until(c.holdUntil-w.t)
 if(!c.people.length&&!c.flight&&!c.ship&&!c.transfer&&!c.eva&&!w.habitats?.length)return
 s.crew=copyCrew(c)
 crewInterval(w,s,until)
 evaInterval(w,s,until)
 safetyInterval(w,s,until)
 if(c.people.length){
  if(c.quiet<30*day||c.trust<1&&!c.suspended)until(30*day-c.quiet%(30*day))
  if(c.permanent<365*day&&c.people.length>=4)until(365*day-c.permanent)
  if(c.deepStay>0&&c.deepStay<365*day&&c.people.length>=4)until(365*day-c.deepStay)
 }
}

export function consequences(w,from){
 const c=w.crew
 for(const r of c.reports.slice(from)){
  if(r.outcome==='warning')continue
  const fatal=r.outcome==='dead'
  if(!c.suspended){
   c.cases=(c.cases||0)+1
   c.suspended=true
   c.trust=Math.max(.25,c.trust-.25)
  }
  r.case=c.cases
  // The same person can appear in multiple findings of one inquiry.
  const paid=c.reports.reduce((sum,a)=>a.case===r.case&&a.person===r.person?sum+(a.compensation||0):sum,0)
  r.compensation=Math.max(0,(fatal?180:45)*w.economy.multipliers.price-paid)
  w.credits-=r.compensation
  c.compensation=(c.compensation||0)+r.compensation
  c.holdUntil=Math.max(c.holdUntil,w.t+(fatal?72:12)*3600)
  r.until=c.holdUntil
  if(fatal&&c.lastFatal!==r.case){
   c.lastFatal=r.case
   c.fatalCases=(c.fatalCases||0)+1
   c.trust=Math.max(.25,c.trust-.2)
  }
  if(!c.withdrawn&&(c.fatalCases>=2||c.cases>=3)){
   c.withdrawn=true
   record(w,'crewWithdraw','crew')
  }
 }
}

const aboard=c=>c.people.filter(p=>p.health!=='dead').length
export function residentStep(w,s,dt,end){
 const a=s.crew
 if(!a)return
 const c=w.crew
 evaStep(w,s,dt,end)
 safetyStep(w,s,dt,end)
 crewStep(w,s,dt,end)
 if(!c.people.length)c.warnings=[]
 const incident=c.reports.length>a.reports.length
 // A transfer must keep the outgoing shift present until its relief arrives.
 const count=Math.min(aboard(a),aboard(c))
 c.quiet=incident||!count?0:(Math.round(a.quiet*30)+Math.round(dt*30))/30
 c.permanent=count<4?0:(Math.round(a.permanent*30)+Math.round(dt*30))/30
 if(a.deepStay||count>=4&&w.habitats.some(h=>h.method==='adit')){
  const housed=group=>group.people.filter(p=>p.health!=='dead'&&p.room&&
   w.habitats.some(h=>h.id===p.home&&h.method==='adit'&&!h.broken&&h.tested)).length>=4
  c.deepStay=housed(a)&&housed(c)?(Math.round((a.deepStay||0)*30)+Math.round(dt*30))/30:0
 }
 if(end&&incident)consequences(w,a.reports.length)
 // A completed month of safe habitation rebuilds trust after review.
 if(end&&!c.suspended&&Math.floor(c.quiet/(30*day))>Math.floor(a.quiet/(30*day)))
  c.trust=Math.min(1,c.trust+.05)
}
