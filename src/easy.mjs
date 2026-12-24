// "Leave it to us" (おまかせ): Earth Control works through a whole job for the
// player, one ordinary order at a time, from the last received report. The
// orders are the ones behind the detailed controls. They cost the same
// material, power, time and money, and they travel by the same radio.
//
// A running task is part of Earth Control's own notes (world.operator), so it
// is saved with the mission and never sent to the Moon.
import {rates} from './power.mjs'
import {radioStatus} from './radio.mjs'
import {delaySeconds} from './cockpit.mjs'
import {base} from './easy-base.mjs'
import {making} from './easy-make.mjs'
import {people} from './easy-people.mjs'
import {expedition} from './easy-ryugu.mjs'
import {refused,sent} from './easy-kit.mjs'

// One task can come in several versions, such as bring/film=4.
const catalogue={...base,...making,...people,...expedition}
export const taskOf=id=>catalogue[id.split('/')[0]]
const note=(id,more)=>({arg:id.split('/')[1],...more})

export const book=world=>(world.operator??={}).easy??={runs:[],last:[]}
export const runsOf=world=>world?.operator?.easy?.runs||[]
export const running=(world,id)=>runsOf(world).find(r=>r.id===id)

// Things a task may look at besides the report. The power balance is worked
// out only when somebody asks for it.
export function context(w,more={}){
 let bus
 return {held:new Set(),...more,get bus(){return bus??=rates(w)}}
}
// What would happen if the player pressed the button now. Nothing is sent and
// nothing is remembered.
export function look(w,id,ctx=context(w)){
 return taskOf(id).next(w,note(id,{trial:true}),ctx)
}
// Everything a press on this task sets going. A task that first needs another
// one, such as a delivery, brings that one along. `cost` is what is ordered.
export function prepare(w,id,ctx=context(w),depth=0){
 const answer=look(w,id,ctx),key=answer.need&&answer.fix?.[0]
 if(key?.startsWith('easy:start:')&&depth<4){
  const first=prepare(w,key.slice(11),ctx,depth+1)
  // A job that finds nothing to do cannot remove the cause.
  if(!first.answer.done)return {...first,ids:[...first.ids.filter(k=>k!==id),id],why:answer}
 }
 return {ids:[id],answer,blocked:answer.need?answer:null,cost:answer.quote&&!answer.quote.err?answer.quote.total:answer.trip?.fee||0}
}
export function begin(world,w,id,ctx=context(w)){
 const plan=prepare(w,id,ctx)
 if(!plan.blocked&&!plan.answer.done)for(const k of plan.ids)start(world,k)
 return plan
}
export function start(world,id){
 if(!taskOf(id)||running(world,id))return false
 const {runs}=book(world)
 // The opposite of a task that is already running replaces it.
 for(const other of taskOf(id).ends||[])stop(world,other)
 runs.push({id,from:world.t,at:0,memo:note(id),say:null,count:0})
 return true
}
export function stop(world,id){
 const b=book(world),i=b.runs.findIndex(r=>r.id===id)
 if(i<0)return null
 const [run]=b.runs.splice(i,1)
 return taskOf(id).stop?.(world,run.memo)||null
}
function finish(world,run,say,ok){
 const b=book(world)
 b.runs.splice(b.runs.indexOf(run),1)
 b.last.unshift({id:run.id,t:world.t,say,ok})
 b.last.length=Math.min(b.last.length,6)
}
// Seconds before a report can show what the last order did.
function answerTime(world,w){
 if(world.radio)return 2*(radioStatus(world).delay||0)+4
 return 2*delaySeconds(w)+1
}
const queued=world=>!!(world.radio?.queue.length||world.uplink?.length)

// Look at every running task and return the next single order, or nothing.
// Tasks with an end come before those that go on for ever, so a rover a job
// is waiting for is not sent out to dig again.
export function advance(world,w,more={}){
 const events=[]
 if(!runsOf(world).length||world.tip)return {events}
 if(queued(world))return {events}
 const ctx=context(w,more)
 const order=[...runsOf(world)].sort((a,b)=>Number(!!taskOf(a.id)?.loop)-Number(!!taskOf(b.id)?.loop)||a.from-b.from)
 for(const run of order){
  const task=taskOf(run.id)
  if(!task){finish(world,run,null,false);continue}
  if(w.t<run.at){
   for(const i of run.hold||[])ctx.held.add(i)
   continue
  }
  // The answer to an order that travelled by radio is in the station log.
  if(run.sent){
   const {cmd,t,order}=run.sent
   const reply=w.history?.findLast(h=>(h.type==='command'||h.type==='commandFailed')&&h.id===cmd&&h.sent>=t)
   if(!reply&&w.t<t+900){
    for(const i of run.hold||[])ctx.held.add(i)
    continue
   }
   delete run.sent
   if(reply?.type==='commandFailed'){refuse(run,w,order,reply.detail);continue}
   run.refusals=0
  }
  const a=task.next(w,run.memo,ctx)
  run.hold=a.hold||null
  for(const i of a.hold||[])ctx.held.add(i)
  run.say=a.say||run.say;run.need=!!a.need;run.fix=a.fix||null
  if(a.done){finish(world,run,a.say,!a.fail);events.push({id:run.id,ok:!a.fail,say:a.say});continue}
  if(a.do)return {events,run,order:a}
 }
 return {events}
}
const pause=n=>Math.min(3600,15*2**Math.min(n,8))
function refuse(run,w,order,err){
 run.trouble=err;run.refusals=(run.refusals||0)+1
 run.at=w.t+pause(run.refusals)
 refused(run.memo,order,err)
}
// The answer of the ordinary command: '' when it was sent.
export function answered(world,w,run,order,err){
 if(err)return refuse(run,w,order,err)
 run.count++;delete run.trouble
 run.at=world.t+answerTime(world,w)
 if(queued(world))run.sent={cmd:order.do[0],t:world.t,order:{do:order.do,mark:order.mark,count:order.count}}
 else run.refusals=0
 sent(run.memo,order)
}
