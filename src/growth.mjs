import {origin} from './contracts.mjs'
import {SOLAR} from './physics.mjs'
import {defaultAssumptions} from './winter-plant.mjs'
import {specs,allocate} from './power.mjs'
import {lineBill,lineIds,role} from './machines.mjs'
import {windowTicks} from './production-plan.mjs'
import {everyCell} from './yards.mjs'

const day=86400
export function quantities(w){
 const e=w.equipment
 const main=['mre','lathe','glassworks','extruder','ebm','furnace','sieve','rails'].every(k=>e[k]>=1)&&
  w.cells.some(c=>!c.factory&&role(c.k)==='coil'&&!(c.machine?.wear>=1))
 let factories=Number(main)
 if(w.factories?.length){
  const cells=new Map()
  for(const c of w.cells)if(c.factory)cells.set(c.id,c)
  for(const f of w.factories)if(lineIds.every(k=>{
   const c=cells.get(f.cells[k])
   return c?.factory===f.id&&c.k===k&&c.machine&&c.machine.wear<1&&!c.machine.relay?.failure
  }))factories++
 }
 let robots=e.builder-w.lost.length
 for(let i=0;i<w.rovers.length;i++)if(!w.health?.['rover'+i]?.stripped)robots++
 const panels=everyCell(w).filter(c=>c.k==='pv').length+(w.winter?.towers||[]).filter(t=>t.ready).length+40*(w.park?.units.filter(t=>t.ready&&t.cell==='moon').length||0)
 // A layout without a mass ledger (e.g. an isolated road test) has no
 // reading. Store it explicitly so a missing value stays equal on replay.
 const local=origin(w).local
 return [w.tip?0:factories,robots,panels*SOLAR*specs.pv.area*(w.winter?.assumptions||defaultAssumptions).pv/1000,
  Number.isFinite(local)?local:null]
}
export function observeGrowth(w){
 const samples=(w.growth??={samples:[]}).samples
 const last=samples.at(-1),q=quantities(w)
 if(last&&q.every((v,i)=>v===last[i+1]))return
 if(last?.[0]===w.t)samples.pop()
 samples.push([w.t,...q])
}
// Each quantity has its own change times. An unrelated installation
// must not move the start of a doubling interval forward.
export function doubling(samples,column,now){
 const value=samples.at(-1)[column]
 let start,half,previous
 for(const row of samples){
  const x=row[column]
  if(previous===x)continue
  previous=x
  if(x<=0){half=start=undefined;continue}
  start??=row
  if(x<=value/2)half=row[0]
 }
 const elapsed=start?(now-start[0])/day:0
 const forecast=elapsed>0&&value>start[column]?elapsed*start[column]/(value-start[column]):null
 return {value,measured:half==null?null:(now-half)/day,forecast}
}
export function recentWait(log,now){
 const totals={}
 for(const [a,b,key] of log?.runs||[]){
  const ticks=Math.min(now,b)-Math.max(a,now-windowTicks)
  if(ticks>0)totals[key]=(totals[key]||0)+ticks/30
 }
 return Object.entries(totals).sort((a,b)=>b[1]-a[1])
}
// Reference alignment from docs/flow31, a single 6 kW erector. Use
// continuous generation, not a one-tick withdrawal from the batteries.
function layingYears(w,bus){
 if(!bus?.gen||w.tip)return null
 const loads=bus.loads.filter(l=>l.id!=='driver').map(l=>({...l}))
 const policy=w.policy?.driver
 if(policy&&policy.when!=='all'&&policy.when!==(w.sun.vis?'day':'night'))return null
 const erector={id:'driver',kw:6,enabled:true,rank:policy?.rank??1}
 allocate([...loads,erector],bus.gen)
 return erector.fraction?126.26/erector.fraction:null
}
export function growthReport(w,bus){
 const q=quantities(w)
 const samples=w.growth?.samples?.slice()||[]
 if(!samples.length||q.some((v,i)=>samples.at(-1)[i+1]!==v))samples.push([w.t,...q])
 const {earth:imported,local}=origin(w)
 return {quantities:q.map((v,i)=>doubling(samples,i+1,w.t)),
  waits:[w,...w.factories||[]].map(s=>({id:s.id||0,rows:recentWait(s.waitLog,Math.round(w.t*30))})),
  leverage:imported?local/imported:null,local,imported,earth:lineBill(w).earth,years:layingYears(w,bus)}
}
