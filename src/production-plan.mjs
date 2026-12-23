import {metalMass,recipes} from './metallurgy.mjs'
import {factoryById,factoryQuote,orderBatch} from './factories.mjs'

const outputs={rollCore:'laminations',blendCore:'laminations',chillCore:'laminations',steelTest:'coreStrip',
 melt:'iron',deep:'aluminium',remelt:'iron',glassFiber:'fiber',jacket:'cable'}
export function planProduct(id){
 if(!Object.hasOwn(recipes,id))return null
 return outputs[id]||(Object.hasOwn(metalMass,id)?id:null)
}
const robot=k=>k==='lRover'||k==='lBuilder'
export function planStock(w,f,id){
 const k=planProduct(id)
 if(k==='iron')return (f||w).metal.stock.iron
 // A commissioned vehicle leaves the exit, not a warehouse bin.
 if(k==='lRover')return w.rovers.reduce((n,r,i)=>n+Number(!w.health?.['rover'+i]?.stripped),0)
 if(k==='lBuilder')return w.equipment.builder-w.lost.length
 return w.metal.stock[k]||0
}
function reserved(w,f,id){
 const k=planProduct(id)
 let count=planStock(w,f,id)
 for(const station of [w,...w.factories||[]]){
  if(k==='iron'&&station!==(f||w))continue
  if(robot(k)&&station.metal.ready?.id===k)count++
  const j=station.metal.job
  if(!j?.output[k])continue
  // Metal in an active bath is already being credited incrementally.
  const continuous=recipes[j.id].wear||j.id==='remelt'
  const progress=continuous?(j.stage==='heat'?j.resume||0:j.p):0
  count+=j.output[k]*(1-progress)
 }
 return count
}
export function changePlan(w,action,id,index,recipe,target){
 const f=id===0?null:factoryById(w,id)
 if(id!==0&&!f)return 'invalid'
 const p=(f?f.schedule:w.productionPlan)||{rows:[],paused:false,reason:''}
 if(action==='add'||action==='edit'){
  if(!planProduct(recipe)||!Number.isFinite(target)||target<=0)return 'invalid'
 }
 const a=p.rows
 if(action!=='add'&&action!=='pause'&&(!Number.isInteger(index)||!a[index]))return 'invalid'
 if(action==='pause')p.paused=!p.paused
 else if(action==='remove')a.splice(index,1)
 else if(action==='add')a.push({recipe,target})
 else if(action==='edit')a[index]={recipe,target}
 else if(action==='up'||action==='down'){
  const next=index+(action==='up'?-1:1)
  if(!a[next])return 'invalid'
  ;[a[next],a[index]]=[a[index],a[next]]
 }else return 'invalid'
 if(f)f.schedule=p
 else w.productionPlan=p
 p.reason='';w.span=null
 return ''
}
export const shortage=err=>['spares','anode','nozzle','crucible'].includes(err)?'earth':
 ['slots','busy','slag','blocked'].includes(err)?'outlet':err==='down'?'failure':'material'
function dispatch(w,f,p,bayFree){
 if(!p)return
 p.reason=''
 if((f||w).metal.job||p.paused)return
 for(const {recipe,target} of p.rows){
  if(reserved(w,f,recipe)>=target-1e-12)continue
  const err=recipe==='lRover'&&!bayFree(w)||robot(recipe)&&(f||w).metal.ready?'blocked':factoryQuote(w,f,recipe).err
  if(err){p.reason||=shortage(err);continue}
  if(!orderBatch(w,f,recipe)){p.reason='';return}
 }
}
export function runPlans(w,bayFree){
 dispatch(w,null,w.productionPlan,bayFree)
 for(const f of w.factories||[])dispatch(w,f,f.schedule,bayFree)
}

// These are mutually exclusive intervals in simulation ticks. Only the
// elapsed part of the current span is logged, including after JSON resume.
export function waitReason(m,r,p,transfer,cool=1){
 if(r?.failed)return 'failure'
 if(m.ready&&!m.job)return 'outlet'
 if(!m.job||m.paused)return m.job?'idle':p?.reason||'idle'
 if(transfer)return r?.transfer?'':'power'
 if(!cool&&m.job.stage==='wind')return 'heat'
 if(!r?.kw)return 'power'
 if(r.use||r.dT>0||r.reheat>r.glassLoss)return ''
 return r.cooling&&m.job.stage==='print'&&r.panel>=r.rejection-1e-9?'heat':'power'
}
export const windowTicks=86400*30
export function recordWait(station,reason,from,to){
 if(!reason||to<=from)return
 const wait=station.waitLog??={runs:[],totals:{}}
 const runs=wait.runs,last=runs.at(-1)
 if(last&&last[1]===from&&last[2]===reason)last[1]=to
 else runs.push([from,to,reason])
 wait.totals[reason]=(wait.totals[reason]||0)+to-from
 while(runs.length&&runs[0][1]<=to-windowTicks)runs.shift()
}
export function recordShifts(w,s,tick){
 const from=s.at??s.start
 const log=(f,r,p)=>{
  const station=f||w
  const reason=w.tip?'failure':waitReason(station.metal,r,p,f?.transfer,f?1:s.rates?.cool)
  recordWait(station,reason,from,tick)
 }
 log(null,s.rates?.metal,w.productionPlan)
 w.factories?.forEach((f,i)=>log(f,s.rates?.factories?.[i],f.schedule))
}
