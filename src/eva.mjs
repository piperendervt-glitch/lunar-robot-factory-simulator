// A suit is a piece of flight cargo, and its wearer is a resident. Both
// manual and delegated excursions run here, never in the view or XR clock.
import {clamp} from './physics.mjs'
import {record} from './incidents.mjs'
import {chargedTau} from './reliability.mjs'
import {habitatCommand} from './habitat.mjs'
import {atmospheres} from './habitat-physics.mjs'
import {hatchRoute} from './crew.mjs'
import {SUIT,openSuit,stride,gripForce,footLift,walkSeconds,prebreath,packRates,packSeconds,usePack,strainAfter,dropping} from './eva-physics.mjs'
import {metres,outerLanding,stepSite,machinery,stumble,walking,walkSuit,supportBelow} from './eva-walk.mjs'
import {nearest,startWork,finishWork,assignWork,partsPort,advanceCoupler} from './eva-work.mjs'
import {debugStatus,debugWalk} from './debug-walk.mjs'
import {debugWarp} from './debug-landing.mjs'
import {setPace,stepCost} from './eva-pace.mjs'
export {evaTargets} from './eva-work.mjs'

const room=(w,id)=>w.habitats.find(h=>h.id===id)
const wearer=c=>c.people.find(p=>p.id===c.eva?.person)
const lock=w=>room(w,w.crew.eva?.lock??w.crew.lock)
const cargo=e=>(e.part?.kg||0)+e.sample
const activity=e=>e.task?'work':walking(e)?'walk':'rest'
const fatigue=c=>clamp((wearer(c)?.fatigue||0)+(c.eva?.strain||0))
const light=(w,e)=>e.phase==='outside'?w.sun.vis:0
const endurance=(w,e)=>packSeconds(e.suit,packRates('walk',e.suit.damage,light(w,e)))
const returnTime=c=>walkSeconds(c.eva.backtrack,fatigue(c),cargo(c.eva))

export function evaStatus(w){
 const c=w.crew,e=c.eva,h=lock(w),s=e?.suit||c.suit||(c.suits?openSuit():null)
 if(e?.unlimited)return debugStatus(e)
 const f=fatigue(c),gait=stride(f,e?cargo(e):0)
 return {pressure:s?.oxygen?SUIT.pressure:0,minutes:prebreath(e?.mode||h?.mode||'air')/60,
  left:e?.left||0,speed:gait.speed,grip:gripForce(f),suit:s,
  remaining:e?endurance(w,e):s?packSeconds(s,packRates('walk',s.damage)):0,
  back:e?returnTime(c):0,entrance:outerLanding(w,h),
  bob:e&&walking(e)&&!e.ladder?footLift(e.distance,gait):0,
  target:e?nearest(w,e):'',depot:e?metres(e,partsPort(w)):0}
}

// Hazard durations and consequences are common to all crew members.
export function evaHazards(w){
 const c=w.crew,e=c.eva
 if(!e?.suited||e.unlimited)return []
 const s=e.suit,out=[],back=returnTime(c),r=packRates('walk',s.damage,light(w,e))
 for(const [k,key] of [['oxygen','evaAir'],['water','evaWater'],['kwh','evaPower']]){
  if(s[k]/r[k]*3600<=back+600)out.push({key,value:s[k],danger:s[k]<=1e-10})
 }
 if(s.damage||s.grit>=.8)out.push({key:'evaDust',value:Math.max(s.damage,s.grit),danger:false})
 if(e.phase==='outside'){
  const margin=endurance(w,e)-back
  if(margin<600)out.push({key:'evaReturn',value:margin,danger:false})
  if(e.fallen)out.push({key:e.machineHit?'evaMachine':'evaFall',value:e.fallSeconds,danger:true})
  else if(machinery(w,e,1.5)==='moving')out.push({key:'evaMachine',value:0,danger:false})
 }
 return out
}

function prepare(w){
 const c=w.crew,h=lock(w)
 if(c.eva||c.transfer||c.sheltering||h?.suitKW)return 'busy'
 if(!h||h.broken||!outerLanding(w,h))return 'missing'
 if(!c.suit&&!c.suits)return 'stock'
 const p=c.people.find(p=>p.health==='well'&&p.room&&hatchRoute(w,p.room,h.id))
 if(!p)return 'unavailable'
 if(c.fresh&&c.suit){
  ;(c.retiredSuits??=[]).push(c.suit)
  c.suit=null;c.fresh=false
 }
 if(!c.suit){c.suits--;c.suit=openSuit()}
 const home=room(w,p.room)
 c.eva={person:p.id,home:p.room,lock:h.id,mode:home.mode,phase:'transfer',
  rooms:hatchRoute(w,p.room,h.id),x:home.x,y:home.y,z:home.z,
  left:prebreath(home.mode),move:{x:0,y:0},distance:0,backtrack:0,
  fallen:false,visor:true,suit:c.suit,suited:false,task:null,auto:'',error:'',sample:0,part:c.stagedPart||null,
  route:[],trail:[],strain:0,exertion:p.fatigue}
 c.suit=c.stagedPart=null
 return ''
}
function cancel(e){
 if(e.auto==='return'){
  // Keep the untraversed path to the lock if the wearer takes over.
  e.trail=e.route.slice().reverse()
  e.trail.push({x:e.x,y:e.y})
 }
 e.auto='';e.route=[];e.move={x:0,y:0};e.task=null;e.error=''
}
function stop(w,e,err){
 cancel(e);e.error=err
 record(w,'evaDone',e.person,err)
}
function homeward(w,e,p){
 // A shelter order can run while this wearer is outside. Let the
 // interior party clear the hatches before following that same order.
 const c=w.crew
 if(c.transfer?.destinations)return 'busy'
 const rooms=hatchRoute(w,p.room,c.sheltering?c.refuge:e.home)
 if(!rooms)return 'blocked'
 e.phase='home';e.suited=false;e.rooms=rooms;e.crossing=null;e.left=0
 return ''
}
function recall(w,e,p){
 if(e.fallen)return 'busy'
 if(['ready','breathe','pressurize'].includes(e.phase))return homeward(w,e,p)
 if(e.phase==='transfer'){e.abort=true;return ''}
 if(e.phase!=='outside')return 'state'
 cancel(e)
 e.auto='return'
 e.route=e.trail.slice(0,-1).reverse()
 if(metres(e,outerLanding(w,lock(w)))<.2)e.route=[]
 return ''
}

export function evaCommand(w,action,value){
 const c=w.crew,e=c?.eva
 if(!c?.enabled)return 'off'
 if(action==='warp')return debugWarp(w,e,value)
 if(e?.unlimited){
  if(action==='speed'&&(value===1||value===3)){e.speed=value;return ''}
  if(!['move','walk','pace','stop','visor'].includes(action))return 'state'
 }
 if(action==='prepare')return prepare(w)
 if(action==='fresh'){
  if(e||!c.suit||!c.suits||lock(w)?.suitKW)return 'state'
  c.fresh=!c.fresh
  return ''
 }
 if(action==='charge'){
  const h=lock(w)
  if(e||!h||!c.suit||h.broken)return 'state'
  h.suitKW=h.suitKW?0:.1
  return ''
 }
 if(!e||wearer(c)?.health==='dead')return 'state'
 if(e.drop!=null)return 'busy'
 if(action==='return')return recall(w,e,wearer(c))
 if(action==='exit'){
  if(e.phase!=='ready')return 'state'
  const h=lock(w),entry=outerLanding(w,h)
  if(!entry||!stepSite(w,entry,entry.x,entry.y))return 'blocked'
  const err=habitatCommand(w,h.id,'outer',true)
  if(err)return err
  e.phase='exit';e.left=6+(h.method?(h.surface-h.z)/.15:0)
  return ''
 }
 if(e.phase!=='outside')return 'state'
 if(action==='stop'){cancel(e);return ''}
 if(action==='visor'){e.visor=!e.visor;return ''}
 if(action==='move'){
  if(!Number.isFinite(value?.x)||!Number.isFinite(value?.y)||Math.max(Math.abs(value.x),Math.abs(value.y))>1.001)return 'invalid'
  if(e.fallen&&(value.x||value.y))return 'busy'
  cancel(e);e.move={x:value.x,y:value.y}
  return ''
 }
 if(e.task||e.auto||e.fallen&&action!=='rise')return 'busy'
 if(action==='walk'||action==='pace')return setPace(e,action,value)
 if(action==='assign')return assignWork(w,e,value)
 return startWork(w,e,action,value)
}

// Passage through a closed inner hatch uses its actual motor and mixes
// the two rooms until the traveller has crossed and closed it again.
function transfer(w,c,e,p,dt){
 const h=room(w,p.room),id=e.rooms[0]
 if(!id){
  if(h.motor)return
  if(e.phase==='transfer'&&!e.abort){e.phase='breathe';e.suited=true;return}
  if(e.abort&&e.phase==='transfer')return homeward(w,e,p)
  c.samples=(c.samples||0)+e.sample
  c.suit=e.suit;c.stagedPart=e.part
  c.eva=null
  record(w,'evaDone',p.id,'home')
  return
 }
 const next=room(w,id),door=h.doors.find(d=>d.to===id)
 if(!next||h.broken||next.broken||!door){e.error='blocked';return}
 if(h.motor||next.motor||h.hand||next.hand)return
 if(!door.open){
  const err=habitatCommand(w,h.id,'open',id)
  if(err){e.error=err;return}
  e.closeBehind=true
  return
 }
 e.crossing=(e.crossing??4)-dt
 if(e.crossing>1e-8)return
 if(e.closeBehind)habitatCommand(w,id,'close',h.id)
 p.room=id;e.x=next.x;e.y=next.y;e.z=next.z
 e.closeBehind=false;e.crossing=null;e.rooms.shift()
}
function airlock(w,c,e,p,dt){
 const h=lock(w)
 if(!h||h.broken){e.error='blocked';return}
 if(e.phase==='breathe'||e.phase==='ready'){
  if(e.phase==='breathe'&&e.left<=1e-8){
   e.phase='ready';record(w,'evaDone',p.id,'ready')
  }
  return
 }
 if(h.motor)return
 if(e.phase==='pressurize'){
  if(!h.outer&&h.pressure>=.95*atmospheres[h.mode].kpa)homeward(w,e,p)
  return
 }
 if(!h.outer){e.error='blocked';return}
 e.left=Math.max(0,e.left-dt)
 if(e.left>1e-8)return
 if(e.phase==='exit'){
  const q=outerLanding(w,h)
  if(!q||!stepSite(w,q,q.x,q.y)){e.error='blocked';return}
  p.room=0
  Object.assign(e,q,{phase:'outside',trail:[q],error:''})
  record(w,'evaDone',p.id,'outside')
 }else{
  p.room=h.id
  Object.assign(e,{phase:'pressurize',x:h.x,y:h.y,z:h.z})
 }
 habitatCommand(w,h.id,'outer',false)
}
function outside(w,e,dt){
 // A blade pass, a crater or a collapsed floor can remove the footing
 // even while the controls are neutral. Fall only after support is lost.
 if(e.drop!=null||e.terrainRev!==w.terrain.rev||e.structureRev!==w.rev){
  const z=supportBelow(w,e)
  e.terrainRev=w.terrain.rev;e.structureRev=w.rev
  if(e.drop!=null){
   const fall=dropping(e.drop,dt)
   e.z=Math.max(z,e.z-fall.descent);e.drop=fall.speed
   if(e.z===z){delete e.drop;stumble(e)}
   return
  }
  if(e.z-z>.26){cancel(e);e.drop=0;return}
  e.z=z
 }
 if(e.fallen)e.fallSeconds+=dt
 if(e.collision===w.t||machinery(w,e)==='moving'){
  if(!e.machineHit)stumble(e,true)
  if(!e.task)return
 }
 if(e.task){
  const t=e.task
  if(t.action==='replace'&&t.stage<2&&t.left<=(2-t.stage)*t.duration/3+1e-8){
   const err=advanceCoupler(w,e)
   if(err)stop(w,e,err)
  }else if(e.task.left<=1e-8){
   const err=finishWork(w,e)
   if(err)stop(w,e,err)
  }
  return
 }
 if(walking(e)){
  const err=walkSuit(w,e,stride(e.exertion,cargo(e)).speed,e.exertion,dt)
  if(err){stop(w,e,err);return}
 }
 if(!e.auto||e.route.length)return
 if(e.auto==='return'){
  const h=lock(w)
  if(h.motor)return
  const q=outerLanding(w,h)
  if(!q||metres(e,q)>.21||Math.abs(e.z-q.z)>.25)return stop(w,e,'range')
  const err=habitatCommand(w,h.id,'outer',true)
  if(err)return stop(w,e,err)
  e.phase='enter';e.auto='';e.left=6+(h.method?(h.surface-h.z)/.15:0);e.backtrack=0
 }else{
  const action=e.auto==='replace'&&!e.part?'pickup':e.auto
  const err=startWork(w,e,action,e.choice)
  if(err)stop(w,e,err)
 }
}

export function evaInterval(w,s,until){
 const c=w.crew,e=c.eva
 if(e?.unlimited){if(walking(e))until(1/30);return}
 if(!e){
  if(c.suit&&lock(w)?.suitKW&&s.habitat?.f&&c.suit.kwh<SUIT.kwh)
   until((SUIT.kwh-c.suit.kwh)*3600/(.08*s.habitat.f))
  return
 }
 if(!e.suited){until(e.crossing??1);return}
 const r=s.pack=packRates(activity(e),e.suit.damage,light(w,e))
 const empty=packSeconds(e.suit,r)
 if(empty>1e-8)until(empty)
 if(e.phase==='outside'){
  // A new head-relative stick sample can arrive every physical tick.
  // Finish that tick before another direction can invalidate the span.
  if(e.drop!=null||walking(e))until(e.auto ? .1 : 1/30)
  else if(e.task){
   const t=e.task
   until(t.action==='replace'?t.left-(2-t.stage)*t.duration/3:t.left)
  }
  else if(e.auto||e.fallen||empty===0)until(1)
 }else if(e.phase==='breathe')until(e.left)
 else if(e.phase==='pressurize')until(10)
 else if(e.phase!=='ready')until(1)
}

function replenishPack(w,c,s,dt,end){
 const h=lock(w),pack=c.suit
 if(!pack||!h?.suitKW||h.broken||!s.habitat?.f)return
 const seconds=dt*s.habitat.f
 pack.kwh=Math.min(SUIT.kwh,pack.kwh+.08*seconds/3600)
 for(const key of ['oxygen','water']){
  const kg=Math.min(c[key],SUIT[key]-pack[key],seconds*.001)
  pack[key]+=kg;c[key]-=kg
 }
 if(end&&pack.kwh>=SUIT.kwh-1e-9&&['oxygen','water'].every(k=>pack[k]>=SUIT[k]||!c[k])){
  h.suitKW=0;record(w,'evaDone','lock','charge')
 }
}
export function evaStep(w,s,dt,end){
 const c=w.crew,e=c.eva
 if(e?.unlimited){if(end)debugWalk(w,e,dt);return}
 if(!e)return replenishPack(w,c,s,dt,end)
 const p=wearer(c)
 if(!p||p.health==='dead'){
  if(end){(c.lostSuits??=[]).push(e);c.eva=null}
  return
 }
 if(!e.suited){
  if(end)transfer(w,c,e,p,dt)
  return
 }
 const work=activity(e)
 const cost=end&&work==='walk'&&e.move.kind?stepCost(w,e,dt,light(w,e),outside):null
 usePack(e.suit,cost?.pack??s.pack,dt)
 if(e.phase==='breathe')e.left=Math.max(0,e.left-dt)
 if(e.task&&(e.suit.kwh||e.task.action==='rise'))e.task.left=Math.max(0,e.task.left-dt)
 e.strain=strainAfter(e.strain,work,dt,cost?.ratio)
 e.exertion=fatigue(c)
 if(e.phase==='outside'&&w.realism.charged){
  const tau=chargedTau(w.sun.el-w.sun.horizon,dt)
  e.suit.grit=clamp(e.suit.grit+tau*10000)
  if(e.suit.grit>=1)e.suit.damage=Math.max(.25,e.suit.damage)
 }
 if(!end||cost)return
 if(e.phase==='outside')outside(w,e,dt)
 else airlock(w,c,e,p,dt)
}
