import {parksAndTowers} from './park-space.mjs'
// A passive meter. It neither dispatches plant nor changes an integration
// boundary. As with plant(), partial samples replace the previous reading.
import {MOON} from './physics.mjs'
import {origin} from './contracts.mjs'
import {fuelKwh} from './winter-plant.mjs'
import {nuclearRunning} from './nuclear.mjs'
import {fusionPower} from './fusion.mjs'

export const YEAR_TICKS=MOON.year*30
const DAY=86400*30
export const nuclear=w=>nuclearRunning(w)||fusionPower(w).some(q=>q.kw)||(w.realism.remote?!!w.fission?.running:
 !w.onboardOff&&!!(w.equipment.reactor||w.cells.some(c=>c.k==='reactor')))
const assets=w=>w.cells.length+w.rovers.length+parksAndTowers(w).filter(t=>t.ready).length
const live=w=>w.trial&&!w.trial.done
export function inventory(w){
 const {earth,local,share}=origin(w)
 return {earth,local,share,mass:earth+local,cost:w.plan.total+w.accounts.freight,
  equipment:{...w.equipment},cells:w.cells.map(({id,x,y,z,h,k,shape,metal})=>({id,x,y,z,h,k,shape,metal})),
  towers:parksAndTowers(w).map(({x,y,height,parts,ready,length})=>({x,y,height,parts,ready,length})),
  lines:(w.lines||[]).map(({id,kind,length,ready,parts,mode})=>({id,kind,length,ready,parts,mode})),
  rovers:w.rovers.length,policy:structuredClone(w.policy),stock:{...w.metal.stock},
  storage:{battery:w.store,gas:w.winter.gas,water:w.winter.water,sand:w.winter.bathKwh},
  fuel:w.winter.fuel,sand:w.winter.sand,recover:w.winter.recover}
}
export function beginTrial(w,kind='actual'){
 if(kind==='actual'&&(live(w)||w.tip||nuclear(w)))return 'state'
 // Do not save the previous run recursively, or archive Earth display packets.
 if(w.span)delete w.span.audit
 delete w.journal
 delete w.trial
 if(kind==='actual')w.journal={initial:JSON.stringify({...w,downlink:undefined}),inputs:[],steer:[0,0]}
 const start=Math.round(w.t*30)
 w.trial={kind,start,end:start+YEAR_TICKS,done:false,before:inventory(w),
  generated:0,needed:0,used:0,missing:0,first:null,loss:null,
  lowest:w.store,minimumK:w.temp,contact:0,production:0,months:[],points:[],
  priorCount:assets(w),baseEnergy:0,heatEnergy:0,unservedHeat:0}
 return ''
}
export function recordInput(w,type,args){
 if(live(w)&&w.journal)w.journal.inputs.push([Math.round(w.t*30),type,structuredClone(args)])
}
export function steerInput(w,p){
 if(!live(w)||!w.journal)return
 const a=w.journal.steer
 if(a[0]!==p[0]||a[1]!==p[1]){
  w.journal.steer=[...p]
  recordInput(w,'steer',p)
 }
}
export function trialOrigin(w,s,tick){
 if(!live(w)||s.audit)return
 const q=w.trial
 s.audit={from:tick,nuclear:nuclear(w),count:w.cells.length,
  generated:q.generated,needed:q.needed,used:q.used,missing:q.missing,
  contact:q.contact,production:q.production,baseEnergy:q.baseEnergy,heatEnergy:q.heatEnergy,unservedHeat:q.unservedHeat}
}
export function outcome(q){
 if(!q.done||q.kind!=='actual'||q.loss||q.months.length!==12||q.months.some(p=>!p.contact))return 0
 if(q.months.some(p=>p.production<1))return 1
 return q.months.some(p=>!p.growth)?2:3
}
export function trialTick(w,s,tick){
 if(!live(w))return
 const a=s.audit,q=w.trial,until=Math.min(tick,q.end)
 const h=(until-a.from)/108000,r=s.rates
 const load=id=>r?.loads.find(l=>l.id===id)
 const base=load('base'),heater=load('heater')
 const gen=r?.gen||0,draw=r?.draw||0,used=draw*(r?.grid||0)
 const heat=heater?.kw||0
 const full=base?.enabled&&base.fraction===1
 const warm=!a.count||heater?.enabled&&(!heat||heater.fraction===1)
 const power=(r?.sieve||0)+(r?.lineKw||0)+(r?.print||0)+(r?.extractor||0)+(r?.metal?.use||0)
 const link=full&&(!w.realism.radio||r.channel>0)
 q.generated=a.generated+gen*h
 q.needed=a.needed+draw*h
 q.used=a.used+used*h
 q.missing=a.missing+Math.max(0,draw-used)*h
 q.baseEnergy=a.baseEnergy+(base?.kw||0)*h
 q.heatEnergy=a.heatEnergy+heat*h
 q.unservedHeat=a.unservedHeat+heat*(1-(heater?.fraction||0))*h
 q.contact=a.contact+(link?h:0)
 q.production=a.production+power*h
 if(draw>used+1e-10&&q.first===null)q.first=a.from/30
 if(!q.loss){
  const reason=a.nuclear?'nuclear':w.tip?'tip':!full?'base':!warm?'heater':''
  if(reason)q.loss={reason,t:reason==='tip'?w.t:a.from/30}
 }
 q.lowest=Math.min(q.lowest,w.store)
 q.minimumK=Math.min(q.minimumK,w.temp)
 // Observe the first completed physical interval on or after each day.
 if(tick!==s.end&&until<q.end)return
 const days=(until-q.start)/DAY
 if(days>=q.points.length+1||until===q.end){
  const p=q.points.at(-1),dt=(until-(p?.tick??q.start))/108000
  q.points.push({tick:until,days,gen:(q.generated-(p?.generated||0))/dt,used:(q.used-(p?.consumed||0))/dt,
   generated:q.generated,consumed:q.used,missing:q.missing,store:w.store,fuel:fuelKwh(w),heat:w.winter.bathKwh,temp:w.temp})
 }
 if((until-q.start)*12>=(q.months.length+1)*YEAR_TICKS){
  const prior=q.months.at(-1),count=assets(w)
  const contact=q.contact-(prior?.hours||0),production=q.production-(prior?.work||0)
  q.months.push({hours:q.contact,work:q.production,contact,production,growth:count>q.priorCount})
  if(!contact&&!q.loss)q.loss={reason:'contact',t:until/30}
  q.priorCount=count
 }
 if(until===q.end){
  q.done=true;q.after=inventory(w)
  if(q.kind==='actual')q.level=outcome(q)
 }
}
