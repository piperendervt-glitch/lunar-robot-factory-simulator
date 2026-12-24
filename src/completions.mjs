// The operator sees only received state. This observer never issues a command
// or adds an event to the physics ledger. Results are committed with the
// corresponding worker response, so discarding a batch discards its notices.
import {capacity,vehicle} from './rover.mjs'
import {docked} from './realism.mjs'
import {stopGroups} from './playback.mjs'

const finished=new Set([...stopGroups.process,...stopGroups.arrival,'stored','podStored','ryuguLoaded',
 'earthResult','reclaim','maintained','crewArrived','crewReturn','evaDone','ryuguUpdate'])
const danger=new Set(['crewWarning','crewReport','wearWarning','failure','coldPack','emptyPack','portDamage',
 'tilt','down','yardDown','broken','slip','launchLost','landingLost','chipFailed','meteor','spill','stalled'])
// In sunlight a moving rover can regain full charge several times on the
// approach. Its explicit dock order also requires arrival and a full stop.
const charged=r=>r.kwh>=capacity(r)&&(!r.chargeOrder||docked(r))

// One counter per activity, subject and outcome. For recurring runs keep
// the most recent arrival time and position, even across a save.
export function mergeWork(rows,items){
 for(const item of items){
  const group=rows.find(a=>a.type===item.type&&a.where===item.where&&a.id===item.id&&
    a.action===item.action&&a.reason===item.reason&&a.phase===item.phase&&a.at===item.at&&a.mode===item.mode)
  if(group)Object.assign(group,item,{count:group.count+(item.count||1)})
  else rows.push({count:1,...item})
 }
 return rows
}
export function watchWork(w){
 const rows=[],seen=new Set(Object.keys(w.accounts.paid)),previous=[]
 let latest=w.accounts.latest,raw=w.raw,history=w.history?.length||0
 function sample(v,r){
  v.load=r.load
  v.charged=charged(r)
  v.cold=!!r.coldPack
  v.goal=r.goal?.id===-2&&!r.operation&&!r.chargeOrder&&!r.service&&!r.retreat&&
   (!r.fieldTask||r.fieldTask.kind==='move')?r.goal:null
  v.cutting=r.operation==='cut'
  v.dig=r.dig
  v.tipping=!!r.tipping
  v.freight=r.freight
  v.back=r.goal?.id===-1||!!r.unloading
  v.grading=!!r.grade
 }
 for(let i=0;i<w.rovers.length;i++)sample(previous[i]={},w.rovers[i])
 function reported(item){
  if(item.type==='ryuguUpdate'&&['lost','missed'].includes(item.phase))item={...item,alarm:true}
  if(finished.has(item.type))mergeWork(rows,[item])
  else if(danger.has(item.type))mergeWork(rows,[{...item,alarm:true}])
 }
 function step(shown){
  const {t,accounts,events}=shown
  let rover,contract
  if(accounts.latest!==latest){
   latest=accounts.latest
   for(const [id,p] of Object.entries(accounts.paid))if(!seen.has(id)){
    seen.add(id)
    mergeWork(rows,[{type:'contractPaid',id,t:p.t,cr:p.cr}])
    contract='contractPaid'
   }
  }
  // The simulation's ten-event buffer may also contain radio chatter.
  // Read durable incidents separately, once and only after downlink.
  while(history<shown.history?.length){
   const entry=shown.history[history++],{type,id,t,detail}=entry
   if(!danger.has(type)&&!finished.has(type))continue
   if(id==='driver'&&type==='broken'){
    reported({...entry,where:'driver'})
    continue
   }
   const match=/^(rover|builder|cell|tower)(\d+)$/.exec(id)
   const where=match?match[1]+':'+match[2]:type==='crewReport'?'inquiry':type==='crewWarning'?'safety':
    type.startsWith('crew')?'people':type==='evaDone'?'suits':['launchLost','landingLost'].includes(type)?'earth':
    shown.equipment[id]?'equipment:'+id:'base:base'
   reported(type==='stalled'?{...entry,where}:{type,id,where,t,detail})
  }
  // Automated runs deliberately suppress some manual operator prompts.
  if(raw>0&&!shown.raw&&!events.includes('refined'))reported({type:'refined',where:'equipment:sieve',t})
  raw=shown.raw
  let pickup=false,unload=false,graded=false
  for(let i=0;i<shown.rovers.length;i++){
   const r=shown.rovers[i],v=previous[i]
   if(!v){sample(previous[i]={},r);continue}
   if(r.stale)continue
   const done=type=>{
    mergeWork(rows,[{type,where:'rover:'+i,t,x:r.x,y:r.y}])
    if(!rover&&stopGroups.rover.includes(type))rover=type
   }
   const cap=vehicle(r).cap
   if(!v.charged&&charged(r)&&!!r.coldPack===v.cold)done('chargeDone')
   if(v.load<cap&&r.load>=cap&&!r.freight){
    done('fullLoad');pickup=true
   }else if(!r.stalled&&!r.orderError&&(v.cutting&&!r.operation&&r.load<cap||v.dig&&!r.dig&&r.load>v.load)){
    done('cutDone');pickup=true
   }
   if(v.goal&&!r.goal&&!r.stalled&&Math.hypot(v.goal.x-r.x,v.goal.y-r.y)<(shown.fieldControl?.08:.67))done('moveDone')
   if(v.back&&!r.unloading&&!r.tipping&&!r.load){
    if(v.freight&&!r.freight&&v.freight.pod==null)done('cargoStored')
    else if(!v.freight&&(v.tipping?events.includes('unload'):v.load>0)){
     done(shown.equipment.sieve?'unload':'stored');unload=true
    }
   }
   if(v.grading&&!r.grade&&events.includes('graded')){done('graded');graded=true}
   sample(v,r)
  }
  return {rover,contract,pickup,unload,graded}
 }
 return {rows,step,reported}
}
