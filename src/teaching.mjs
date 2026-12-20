import {advanced} from './chip-store.mjs'
import {available} from './reliability.mjs'
import {movingTool} from './machine-duty.mjs'
import {scheduled} from './power.mjs'

// Only the active local controller advances the instruction pointer.
// No elapsed wall time, idealised motion or inventory values are replayed.
export const reservedVehicle=(w,i)=>w.teaching?.run?.i===i||!!w.teaching?.recording&&(w.teaching.recording.i??0)===i
export const mayRoute=(w,r)=>!!r&&(!r.machine||r.machine.design.control==='chip')&&advanced(w)
export const logisticsOpen=w=>w.rovers.some((r,i)=>available(w,"rover"+i))
const fix=({x,y})=>({x,y})
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const blocked=r=>r.remote||r.service||r.serviced||r.ramp||r.loading||r.installing||r.freight||r.waitDock||r.grade||r.tools||r.dig
const parked=r=>!blocked(r)&&(!r.v||r.sampled!=null&&Math.abs(r.v)<=.001)&&!r.w&&!r.hold&&!r.goal&&!r.unloading&&!r.lowered&&!movingTool(r)&&!r.operation
export function canRecord(w,i){
 const r=w.rovers[i]
 if(!r)return 'missing'
 if(!available(w,'rover'+i))return 'failed'
 if(!scheduled(w,'rover'+i)||w.realism.battery&&r.kwh===0)return 'power'
 if(!parked(r)||w.teaching?.run||w.teaching?.recording||!i&&w.aiAuto||r.quarry||w.offload?.trip&&w.offload.rover===i)return 'busy'
 return ''
}
export function canSavePath(w){
 const d=w.teaching?.recording,r=w.rovers[d?.i??0]
 return !!d&&d.steps.length>1&&!!r&&parked(r)
}
const stride=.5,arrival=.08

// Capture actual motion, including keyboard steering and detours, at the
// scale of the existing route grid. Waypoint stops and tool changes split
// legs. Replaying a detour cannot grant a fresh map to a magnetic controller.
function checkpoint(d,r){
 if(distance(d.from,r)>arrival||d.trail.length){
  d.steps.push({op:'move',...fix(r),path:d.trail.filter(p=>distance(r,p)>stride)})
  d.trail=[]
  d.from=fix(r)
 }
}
export function teachInput(w,i,op){
 const d=w.teaching?.recording
 if(!d||i!==(d.i??0))return
 const r=w.rovers[i]
 checkpoint(d,r)
 d.steps.push({op})
 if(op==='dump')d.unloaded=r.load
}
export function completeTape(w){
 const d=w.teaching?.recording,r=w.rovers[d?.i??0]
 if(!d||!r||!parked(r)||d.steps.at(-1)?.op!=='dump'||!(d.unloaded>(r.spilled||0)-d.lost))return false
 const sequence=['down','move','up','move','align','dump']
 for(const s of d.steps)if(s.op===sequence[0])sequence.shift()
 return sequence.length===0
}
function finish(w,reason){
 const t=w.teaching,p=t.run,r=w.rovers[p.i]
 if(r?.retreat){
  delete r.retreat;delete r.pausedTrip
  r.goal=r.path=null
 }
 if(r?.goal?.id===-2)r.goal=r.path=null
 t.last={...p,reason,t:w.t}
 delete t.run
 w.span=null
}
export function teach(w,key){
 const t=w.teaching
 if(key==='cancel'){
  if(!t?.recording)return 'missing'
  delete t.recording
  return ''
 }
 // Old journals use finish for a successful full haul. The field
 // controller can store a drive, a cut, or a trip in any order.
 if(key==='finish'||key==='savePath'){
  if(key==='finish'?!completeTape(w):!canSavePath(w))return 'busy'
  t.tape=t.recording.steps
  t.recorded=w.t
  t.laps=0
  delete t.recording
  delete t.last
  return ''
 }
 const m=/^(record|once|play|avoid|endMove|stop)([0-9]+)$/.exec(key)
 if(key!=='record'&&!m)return 'invalid'
 const i=m?Number(m[2]):0,r=w.rovers[i]
 if(!r)return 'missing'
 if(m?.[1]==='endMove'){
  // Operator ends only the active leg. The bin and implement are left
  // untouched. Braking and the next recorded instruction still take time.
  if(t?.run?.i!==i||r.goal?.id!==-2)return 'busy'
  r.goal=r.path=null
  w.span=null
  return ''
 }
 if(m?.[1]==='stop'){
  if(t?.run?.i!==i)return 'missing'
  finish(w,'stop')
  return ''
 }
 const err=canRecord(w,i)
 if(err)return err
 if(key==='record'||m?.[1]==='record'){
  const book=w.teaching??={}
  book.recording={i,steps:[{op:'move',...fix(r),path:[]}],from:fix(r),trail:[],lost:r.spilled||0}
  return ''
 }
 if(!t?.tape||!logisticsOpen(w))return 'missing'
 const adaptive=m[1]==='avoid'
 if(adaptive&&!mayRoute(w,r))return 'missing'
 t.run={i,pc:0,laps:0,repeat:m[1]!=='once',adaptive}
 w.span=null
 return ''
}
export function teachStep(w,keys,go,target,tool,event){
 const t=w.teaching,d=t.recording,p=t.run
 if(d){
  const r=w.rovers[d.i??0]
  if(!r||blocked(r)){delete t.recording;return}
  if(distance(d.trail.at(-1)||d.from,r)>=stride)d.trail.push(fix(r))
  if(!r.goal&&!r.v&&!r.w)checkpoint(d,r)
 }
 if(!p)return
 const i=p.i,r=w.rovers[i]
 if(r?.retreat)return
 if(!r||blocked(r)||i===(keys[2]||0)&&(keys[0]||keys[1]))return finish(w,'override')
 if(r.stalled||p.adaptive&&!mayRoute(w,r))return finish(w,'blocked')
 if(r.goal||r.unloading||r.v||r.w||movingTool(r)||r.hold||r.recharging)return
 if(p.pc===t.tape.length){
  t.laps++;p.laps++;p.pc=0
  if(!p.repeat)return finish(w,'done')
 }
 if(!scheduled(w,'rover'+i)||!available(w,'rover'+i))return
 const s=t.tape[p.pc]
 let error=''
 if(s.op==='move'){
  // The approach to the first recorded point is not part of the tape.
  if(p.adaptive||!p.pc&&mayRoute(w,r)){
   if(!target(w,i,'point',null,fix(s)))error='blocked'
  }else go(w,r,{...fix(s),id:-2,fixedPath:true},s.path.map(fix))
 }else error=tool(w,i,s.op)
 if(error){
  finish(w,error)
  event(w,'blocked')
 }else p.pc++
}
