import {advanceTicks,clamp} from './sim.mjs'
import {inField,recordEdits,editsSince} from './terrain.mjs'
import {localDesk} from './residency.mjs'
import {stopReason} from './playback.mjs'
import {watchWork} from './completions.mjs'
import {recipes} from './metallurgy.mjs'
import {predictSlide} from './slide-warning.mjs'
import {switchCamera} from './lighting.mjs'
import {missionText} from './save-text.mjs'
import {live} from './challenge.mjs'
import {travelRecorder,rememberTracks} from './wheel-marks.mjs'

// Both the worker and synchronous QA stepping drain exactly the same events
// at the same tick boundaries. No DOM, view settings or saved timing fields.
export function simulate(w,{ticks,steer,speed,off,focusTime,helmet=false,expedition=false,budget=Infinity},workerTracks){
 const start=performance.now(),deadline=start+budget
 const tracks=workerTracks||[],sample=travelRecorder(w,tracks)
 const station=()=>helmet||localDesk(w)?null:w.downlink
 const received=()=>station()?.report||w
 const notifications=[]
 const slides=[],sliding=received().rovers.map(r=>!!r.sliding)
 const work=watchWork(received())
 let seen=received().ryuguReport?.mission
 let deck={...received().equipment},reactorJob=!!received().fission?.work
 const free=received().free,paid=received().accounts.latest
 let revision=received().rev,reason,last,focus,select,suggest=false,cutting=false
 let reports=received().crew?.reports.length||0
 const open=live(received())
 function interrupt(_,mechanics){
  if(mechanics||w.heavy?.length)sample?.()
  const d=station(),shown=received()
  // A complete slide can fit between two accelerated display frames. Use
  // only the received sample, with at most one forecast per rover per batch.
  if(shown.fieldControl&&(mechanics||d))for(let i=0;i<shown.rovers.length;i++){
   const moving=!!shown.rovers[i].sliding
   if(moving&&!sliding[i]&&!slides[i])slides[i]={i,t:shown.t,prediction:predictSlide(shown,i)}
   sliding[i]=moving
  }
  // An accelerated batch can start and finish a cut between display frames.
  if(!cutting&&mechanics)cutting=shown.rovers.some(r=>r.cutDepth>0||r.dig)
  if(d){
   if(w.events.length){
    d.alerts=[...new Set([...(d.alerts||[]),...w.events])]
    w.events.length=0
   }
   const packet=d.queue.at(-1)?.body||shown
   if(d.alerts&&packet.t===w.t){
    packet.events.push(...d.alerts)
    delete d.alerts
   }
  }
  if(shown.rev!==revision){
   revision=shown.rev
   const j=shown.jobs[0]
   if(!shown.free)suggest=true
   else if(j?.fixed&&!j.k)select=j.dest.id
  }
  // A single mechanical tick can produce more warnings than the event
  // buffer holds. Derive the interrupt from the received ledger as well.
  // During a blackout no live casualty information reaches Earth.
  const count=shown.crew?.reports.length||0
  if(count>reports){
   reports=count
   if(!shown.events.includes('crewReport'))shown.events.push('crewReport')
  }
  const changes=work.step(shown)
  if(shown.events.length){
   if(shown.events.includes('impact')){
    const hit=shown.impacts.at(-1)
    if((off?.impact===false||focusTime===hit.t)&&inField(hit.x,hit.y)){
     focus=shown.impacts.length-1
     // As in mode('base'), leaving a rover camera opens its circuit
     // before the next tick, even when one request spans the impact.
     if(!d&&!w.teleop?.active&&w.camera>=0)switchCamera(w,-1)
    }
   }
   // The UI needs every reported event, even with all playback stops off.
   // Never attach this transient buffer to the simulation or a saved packet.
   const fitted=shown.events.includes('installed')&&Object.keys(shown.equipment).find(k=>shown.equipment[k]>(deck[k]||0))
   for(const type of shown.events){
    if(type==='ryuguUpdate'&&shown.ryuguReport?.mission){
     const m=shown.ryuguReport.mission
     if(m===seen)continue
     const seq=seen?.id===m.id?seen.surface?.sequence||0:0
     const done=m.surface?.results.filter(o=>o.seq>seq)||[]
     const item={type,t:shown.t,where:'ryugu',phase:m.phase==='surface'?m.surface.phase:m.phase}
     for(const {seq,action,reason} of done){
      const entry={...item,seq,action,reason}
      notifications.push(entry);work.reported(entry)
     }
     if(!done.length||m.phase!=='surface'){notifications.push(item);work.reported(item)}
     seen=m
     continue
    }
    const j=shown.jobs[0]
    const where=type==='arrival'?'lander:'+(shown.landers.length-1):
     type==='impact'?'crater:'+(shown.impacts.length-1):
     type==='newbot'?'rover:'+(shown.rovers.length-1):
     type==='yardDown'?'cell:'+shown.yards?.find(y=>y.tip)?.cells[0]?.id:
     type==='joined'?'cell:'+shown.cells.at(-1)?.id:
     type==='installed'&&fitted?'equipment:'+fitted:
     type==='installed'&&reactorJob&&!shown.fission?.work?'fission:0':
     type==='installed'&&j?.k&&j.fixed?'cell:'+j.id:
     type==='refined'?'equipment:sieve':type==='sintered'?'equipment:furnace':type==='extracted'?'equipment:extractor':
     type==='metalDone'?'equipment:'+(recipes[shown.metal.last]?.machines.at(-1)||'mre'):
     ['rail','jam'].includes(type)?'builder:'+(j?.who||0):
     ['broken','slip'].includes(type)&&shown.debris.length?'debris:'+shown.debris.at(-1).id:
     ['stalled','emptyPack'].includes(type)?'rover:'+Math.max(0,shown.rovers.findIndex(r=>type==='stalled'?r.stalled:r.kwh===0)):
     ['graded','blocked','pickup','unload','stored'].includes(type)?'rover:0':
     ['paved','portReady','hosted','connected','fuelled','departed','unplugged','portDamage'].includes(type)?'port:port':'base:base'
    if(type!=='command'&&!shown.history?.slice(-10).some(e=>e.type===type)){
     const item={type,t:shown.t,where}
     notifications.push(item)
     if(!(changes.pickup&&type==='pickup'||changes.unload&&(type==='unload'||type==='stored')||changes.graded&&type==='graded'))work.reported(item)
    }
   }
   if(fitted)deck={...shown.equipment}
   if(!expedition&&speed>1&&!(speed===1000000&&w.trial))reason=stopReason(shown.events,off)
   // A later radio alert in the same frame must not bury an inquiry.
   if(shown.events.includes('crewReport'))last='crewReport'
   else if(last!=='crewReport')last=reason||(last==='stalled'||shown.events.includes('stalled')?'stalled':shown.events.at(-1))
   shown.events.length=0
  }
  reactorJob=!!shown.fission?.work
  if((changes.rover||changes.contract)&&!reason&&!expedition&&speed>1&&!(speed===1000000&&w.trial)){
   if(changes.rover&&off?.rover===false)reason=changes.rover
   else if(changes.contract&&off?.contract===false)reason=changes.contract
   if(reason)last=reason
  }
  // The result of a challenge always stops the clock. There is no later.
  if(open&&shown.challenge&&!live(shown))last=reason=shown.challenge.won?'challengeWon':'challengeLost'
  return !expedition&&speed===1000000&&w.trial?.done||reason||performance.now()>=deadline
 }
 const used=interrupt()?0:advanceTicks(w,ticks,steer,interrupt)
 if(!workerTracks)rememberTracks(w.terrain,tracks)
 return {used,free,paid,notifications,slides,completions:work.rows,reason,last,focus,suggest,select,cutting,ms:performance.now()-start}
}

// A 500 m trip can have >30,000 pressure nodes. Record just the assignments
// and removals made by tread, excavation, grading and impacts. Replay deletes
// first and retain insertion order even if a wheel crossed disturbed ground
// again in the same request (v17 JSON enumerates the sparse map in order).
export function logPressure(map,changes){
 return new Proxy(map,{
  set(target,key,value){
   target[key]=changes.writes[key]=value
   return true
  },
  deleteProperty(target,key){
   changes.deletes.push(key)
   delete changes.writes[key]
   return delete target[key]
  }
 })
}

// The worker retains the committed world between requests, including the
// origin of an unfinished interval. New player commands send a fresh copy.
// These records are large on a developed base and change on few ticks. Send
// one only if its saved form differs from the last one sent.
const settledRecords=['history','ryugu','winter','buildings','cells','yards','landers','crew']
export function integrator(){
 let w
 const sent=new Map()
 return request=>{
  if(request.save){
   const start=performance.now(),saved=missionText(w,request.save)
   return {saved,ms:performance.now()-start}
  }
  if(request.world){w=request.world;sent.clear()}
  const {rev,pressure}=w.terrain
  const connected=w.fission?.ready
  // Survey arrays are immutable. They outlive many changes in laid length,
  // switches and payload, and new lines can arrive by radio within a batch.
  const routes=w.lines?.map(({points,spans})=>({points,spans}))
  const changes={writes:{},deletes:[],tracks:[]}
  let result
  const edits=recordEdits(w.terrain)
  w.terrain.pressure=logPressure(pressure,changes)
  try{result=simulate(w,request,changes.tracks)}
  finally{w.terrain.pressure=pressure;changes.dz=edits();changes.edits=editsSince(w.terrain,rev)}
  // Send road strips even when there was no cut or change of revision.
  const terrain={...w.terrain,pressure:null}
  // An excavated base holds tens of thousands of nodes. Do not copy them all
  // for every scoop. A replaced height field is still sent whole.
  if(terrain.rev===rev||changes.dz)terrain.dz=null
  const world={...w,terrain}
  if(w.journal&&!request.world)world.journal={...w.journal,initial:null}
  if(connected&&w.fission?.ready)world.fission={...w.fission,line:null}
  if(routes?.length)world.lines=w.lines.map((line,i)=>{
   const old=routes[i]
   if(!old||old.points!==line.points)return line
   const copy={...line,points:null}
   if(old.spans&&line.spans===old.spans)copy.spans=null
   return copy
  })
  const same=(name,value)=>{
   if(value==null)return false
   const text=JSON.stringify(value)
   if(sent.get(name)===text)return true
   sent.set(name,text)
   return false
  }
  changes.same=settledRecords.filter(k=>same(k,w[k]))
  for(const k of changes.same)world[k]=null
  changes.passes=same('passes',terrain.passes)
  if(changes.passes)terrain.passes=null
  return {...result,world,changes}
 }
}

// Only display poses are interpolated. Never sweep across a multi-tick
// shortcut, a change of support, an edit to the soil or a transfer of mass.
export function motionBetween(a,b,alpha){
 if(!a||alpha>=1||a.rev!==b.rev||a.terrain.rev!==b.terrain.rev||a.tip||b.tip||
    Math.round(b.t*30)-Math.round(a.t*30)!==1)return b
 const f=clamp(alpha)
 const blend=(from,to,fields)=>{
  const pose={...to}
  for(const key of fields)if(Number.isFinite(from[key])&&Number.isFinite(to[key]))
   pose[key]=from[key]+(to[key]-from[key])*f
  return pose
 }
 const rovers=b.rovers.map((r,i)=>{
  const p=a.rovers[i]
  if(!p||p.load!==r.load||p.ramp?.index!==r.ramp?.index||!!p.hold!==!!r.hold)return r
  return blend(p,r,['x','y','a','wheel','sink'])
 })
 const jobs=b.jobs.map((j,i)=>{
  const p=a.jobs[i]
  if(!p||p.who!==j.who||p.phase!==j.phase||p.fixed!==j.fixed)return j
  return blend(p,j,['s','a','q'])
 })
 const pose={...b,rovers,jobs}
 if(b.lines?.length)pose.lines=b.lines.map((line,i)=>{
  const old=a.lines?.[i]
  if(!line.carts?.length||old?.id!==line.id||line.fault||!old.ready)return line
  return {...line,carts:line.carts.map((cart,j)=>{
   const prior=old.carts?.[j]
   if(!prior||cart.dir!==prior.dir||cart.load!==prior.load)return cart
   return blend(prior,cart,['s'])
  })}
 })
 return pose
}
