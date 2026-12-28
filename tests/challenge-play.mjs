// Plays a base the way a person does: ordinary orders, whole jobs handed to
// Earth Control, and time. Nothing here writes into the world.
import {advanceTicks,command} from '../src/sim.mjs'
import {advance,answered,begin,runsOf,stop} from '../src/easy.mjs'
import {earthDisplay} from '../src/earth.mjs'
import {capacity} from '../src/rover.mjs'

export function player(w,{log=false}={}){
 const note=(...a)=>log&&console.log(((w.t-(w.challenge?.from||0))/86400).toFixed(3),...a)
 const over=()=>w.tip||w.challenge?.won||w.challenge?.lost
 const shown=()=>earthDisplay(w)
 const queued=()=>w.radio?.queue.length||w.uplink?.length
 // Orders that travel by radio are answered later. A relay below the horizon
 // can hold them back for hours.
 function send(cmd,args,rover){
  const err=command(w,cmd,args,rover),from=w.t
  if(err||!queued())return err||''
  for(let i=0;i<3000&&queued()&&!over();i++)advanceTicks(w,150)
  const reply=w.history?.findLast(h=>h.type==='commandFailed'&&h.id===cmd&&(h.sent??h.t)>=from-1)
  return reply?.detail||''
 }
 const attempt=(cmd,args=[],rover=null)=>send(cmd,args,rover)
 function order(cmd,args=[],rover=null){
  const err=attempt(cmd,args,rover)
  if(err)throw Error(cmd+' '+JSON.stringify(args)+' → '+err)
 }
 function work(step){
  const {run,order}=advance(w,shown())
  if(order)answered(w,shown(),run,order,command(w,order.do[0],order.do[1],order.do[2]))
  advanceTicks(w,step*30,undefined,()=>!!over())
  return {run,order}
 }
 let stuck=0
 // Let time run until something is true. A wheel that has lost its grip is
 // started again, as the button on the screen does.
 function until(test,days=30,step=20){
  const end=w.t+days*86400
  while(!test()&&!over()&&w.t<end){
   work(step)
   const i=w.rovers.findIndex(r=>r.stalled)
   if(i>=0&&stuck++<60)attempt('retry',[],i)
  }
  if(!test()&&!over())throw Error('Waited '+days+' days for '+test+' '+JSON.stringify(runsOf(w).map(r=>[r.id,r.say?.[0],r.trouble])))
  return !over()
 }
 return {w,step:()=>work(20),note,order,attempt,until,over,
  pass:days=>until(()=>false,days,60),
  wait:days=>{const end=w.t+days*86400;until(()=>w.t>=end-1e-6,days+1)},
  task(id,days=30){
   const p=begin(w,shown(),id)
   if(p.blocked)throw Error(id+' → '+p.blocked.say?.[0])
   until(()=>!runsOf(w).some(r=>p.ids.includes(r.id)),days)
  },
  start(id){const p=begin(w,shown(),id);if(p.blocked)throw Error(id+' → '+p.blocked.say?.[0])},
  stop:id=>stop(w,id),
  idle:i=>{const r=w.rovers[i];return !r.goal&&!r.dig&&!r.service&&!r.loading&&!r.unloading&&!r.tipping&&!r.installing&&!r.fieldTask&&!r.recharging&&Math.abs(r.v)<.04},
  full:i=>w.rovers[i].kwh>=capacity(w.rovers[i])-1e-6}
}
