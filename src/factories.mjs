// The mobile arm rides the outside of the existing keyed frame network.
// The shortest trip is charged in rail seconds, including vertical hoists.
import {lineIds} from './machines.mjs'
import {METAL,metalState,metalCommand,metalQuote,recipes,metalInterval,metalStep,metalLoad,metalRates,panelKW} from './metallurgy.mjs'
import {machineSpeed} from './machine-duty.mjs'
import {driveWatts} from './switchboard.mjs'
import {PLANT} from './power.mjs'
import {joined} from './frame-links.mjs'

const localKeys=('T bed kw cycles hold paused job ready last slag dumped spent anode spentAnodes slagFe slagTi alloySi glassT '+
 'nozzle spentNozzles processed ironMade oxygenMade glassMade fiberMade tiesMade energy firstCharge doubled lastRate sustained').split(' ')
const local=new Set([...localKeys,'stock'])
function privateMetal(m){
 // Saves include the panel bin on every line. The panels themselves stay at the dock.
 const out={stock:{iron:m.stock.iron,sailPV:0}}
 for(const k of localKeys)if(m[k]!==undefined)out[k]=m[k]
 if(!out.ready)delete out.ready
 return out
}
// When detached, the unpowered bath has no interaction with the grid.
// Account for passive heat loss before the next independent charge.
function cooledBath(machine,now){
 const v={metal:machine.bath,equipment:{mre:1}}
 let remaining=now-(machine.bathAt??now)
 while(remaining>0&&(v.metal.T>METAL.room||v.metal.bed>METAL.room)){
  const dt=Math.min(60,remaining)
  const circuit=metalLoad(v,()=>({enabled:false,kw:0,fraction:0}),{enabled:false})
  metalStep(v,{metal:v.metal,rates:{metal:metalRates(v,circuit)}},dt,true)
  remaining-=dt
 }
 return v.metal
}
// Solids and their FIFO lot tickets have a single owner. Never copy the
// enthalpy or silicon assay of a molten pool into another furnace.
function combined(main,m){
 const out={...main,...m,stock:{...main.stock,iron:m.stock.iron}}
 for(const k of localKeys)if(!(k in m))delete out[k]
 return out
}
function commit(main,f,m){
 for(const k in m)if(!local.has(k))main[k]=m[k]
 f.metal=privateMetal(m)
 main.stock={...m.stock,iron:main.stock.iron}
}
export function factoryView(w,f){
 if(!f)return w
 return {...w,metal:combined(w.metal,f.metal),equipment:{...w.equipment,mre:1,lathe:1,ebm:1,glassworks:1,extruder:1,coater:0,tester:0},
  cells:w.cells.filter(c=>c.factory===f.id),lineWork:null,independent:true,baseWorld:w}
}
export const factoryById=(w,id)=>w.factories?.find(f=>f.id===id)
export function availableSet(w){
 const cells=w.cells.slice().reverse()
 return Object.fromEntries(lineIds.map(k=>[k,cells.find(c=>c.k===k&&c.machine&&!c.factory)?.id]))
}
function railTime(w,ids){
 const times=new Map([[0,0]]),queue=new Set(w.cells)
 while(queue.size){
  let from,at=Infinity
  for(const c of queue)if(times.get(c.id)<at){from=c;at=times.get(c.id)}
  if(!from)break
  queue.delete(from)
  for(const c of queue)if(joined(w,from,c)){
   const dt=(Math.abs(from.x-c.x)+Math.abs(from.y-c.y))/PLANT.rail+Math.abs(from.z-c.z)/PLANT.climb
   times.set(c.id,Math.min(times.get(c.id)??Infinity,at+dt))
  }
 }
 const far=Math.max(...lineIds.map(k=>times.get(ids[k])??Infinity))
 return PLANT.grip+2*far+PLANT.place
}
export function intact(w,f){
 return lineIds.every(k=>w.cells.some(c=>c.id===f.cells[k]&&c.k===k&&c.machine&&c.factory===f.id))
}
export function factoryQuote(w,f,id){
 const q=metalQuote(factoryView(w,f),id)
 if(!q.input)return q
 if(f){
  if(!intact(w,f))q.err='missing'
  if(recipes[id].switchboard)q.err='missing'
 }
 return q
}
export function orderBatch(w,f,id){
 const control=id==='hold'||id==='pause'
 if(!control){
  const q=factoryQuote(w,f,id)
  if(q.err)return q.err
 }
 if(!f)return metalCommand(w,id)
 const v=factoryView(w,f)
 const err=metalCommand(v,id)
 if(err)return err
 // Imported units are debited by the same reservation as at the dock.
 for(const k in w.equipment)if(!['mre','lathe','ebm','glassworks','extruder','coater','tester'].includes(k))w.equipment[k]=v.equipment[k]
 w.tailings=v.tailings;w.feed=v.feed
 commit(w.metal,f,v.metal)
 if(!control)f.transfer=railTime(w,f.cells)
 w.fixedRev=-1;w.span=null
 return ''
}
export function factoryCommand(w,action,id,value){
 if(action==='connect'){
  const ids=value||availableSet(w)
  if(!w.equipment.rails||!lineIds.every(k=>w.cells.some(c=>c.id===ids[k]&&c.k===k&&c.machine&&!c.factory)))return 'missing'
  if(w.jobs.some(j=>j.reclaim&&lineIds.some(k=>ids[k]===j.salvage))||w.progress||w.metal.job?.steps.some(a=>a.stage==='wind'))return 'busy'
  if(!Number.isFinite(railTime(w,ids)))return 'blocked'
  const f={id:ids.lArm,cells:Object.fromEntries(lineIds.map(k=>[k,ids[k]])),metal:privateMetal(metalState()),transfer:0}
  for(const k of lineIds){
   const c=w.cells.find(a=>a.id===ids[k])
   c.factory=f.id
   if(k==='lMre'&&c.machine.bath){
    Object.assign(f.metal,privateMetal(cooledBath(c.machine,w.t)))
    delete c.machine.bath;delete c.machine.bathAt
   }
   if(k==='lGlass'&&c.machine.tipLeft!=null)f.metal.nozzle=c.machine.tipLeft
  }
  ;(w.factories??=[]).push(f)
 }else{
  const f=factoryById(w,id)
  if(!f)return 'invalid'
  if(action==='order')return orderBatch(w,f,value)
  if(action!=='assist')return 'invalid'
  if(f.metal.job||f.metal.ready||f.metal.hold||f.schedule?.rows.length)return 'busy'
  // The physical module retains its hot inventory and used electrodes.
  for(const c of w.cells)if(c.factory===id){
   if(c.k==='lMre'){c.machine.bath=privateMetal(f.metal);c.machine.bathAt=w.t}
   if(c.k==='lGlass')c.machine.tipLeft=f.metal.nozzle
   delete c.factory
  }
  w.factories=w.factories.filter(a=>a!==f)
 }
 w.span=null;w.rev++
 return ''
}

const stages={cast:'lCast',cut:'lLathe',extrude:'lExtruder',sinter:'lFurnace',print:'lEbm',wind:'lCoil',
 vitrify:'lGlass',form:'lGlass',draw:'lGlass',anneal:'lGlass',cool:'lGlass',weave:'lGlass',melt:'lMre'}
// Meter each cell separately. Process power is limited by the drive speed
// before the last-tick energy cap. Losses leave on the drive's own panel.
export function factoryLoads(w,load,base,temp){
 const byId=new Map(w.cells.map(c=>[c.id,c]))
 return w.factories.map(f=>{
  const m=f.metal,drives={},transit=f.transfer>0
  let failed=false
  for(const k of lineIds){
   const c=byId.get(f.cells[k])
   if(!c?.machine||c.k!==k||c.factory!==f.id){failed=true;continue}
   const machine=c.machine
   const l=load('cell'+c.id,k,0)
   drives[k]={machine,l,speed:machineSpeed(machine,temp)}
   if(machine.wear>=1||machine.relay?.failure)failed=true
  }
  const stop=failed||m.paused
  const j=m.job,k=stages[j?.stage]||'lBench'
  const work=drives[k],speed=work?.speed||0
  const a={...m,paused:stop||transit,hold:m.hold&&!failed}
  const bus=metalLoad({metal:a,equipment:{mre:1}},(id,kind,kw)=>({enabled:true,kw}),base)
  const {jacket,glassKW,power}=bus
  const limit=Math.max(0,(work?.machine.kw||0)-(k==='lMre'?jacket:0))
  const nominal=Math.min(j?.steps[j.index]?.kw||0,limit,
   Math.max(0,panelKW-(work?.machine.watts||0)/1000)/(1-speed))
  const useful=Math.min(power,nominal*speed)
  for(const [key,d] of Object.entries(drives)){
   const {l,machine}=d
   const processing=key===k&&power>0
   const travel=transit&&!stop&&(key==='lArm'||key==='lBelt')
   const sorting=key==='lSieve'&&!stop&&(!!j||f.schedule?.reason==='material')&&w.raw>0
   const heat=bus.l.kw?(key==='lMre'?jacket:key==='lGlass'?glassKW:0):0
   const shaft=processing?(speed?useful/speed:0):travel||sorting?machine.kw:0
   if(l.enabled&&(processing||heat||travel||sorting||machine.relay?.pending)){
    // Only the controller draws current during its cold start. The
    // relay pulse, if any, is still accounted for by driveWatts.
    const watts=machine.watts+(d.speed?(shaft+heat)*1000:0)
    const draw=machine.wear>=1?0:driveWatts(machine,watts)/1000
    l.kw=draw
    if(d.speed&&draw>0){
     const spare=processing?nominal-shaft:
      heat&&bus.l.pulse?bus.l.pulse.peak-bus.l.pulse.target:0
     if(spare>0)l.pulse={target:draw,peak:draw+spare}
    }
   }
   d.on=!!(l.kw&&d.speed)
  }
  return {f,bus,drives,k,failed,useful,transit,stop}
 })
}
export function factoryRates({f,bus,drives,k,failed,useful,transit,stop}){
 const fraction=key=>drives[key]?.on?drives[key].l.fraction:0
 const paid=key=>{const l=drives[key].l;return l.kw*l.fraction}
 const net=key=>fraction(key)?Math.max(0,paid(key)-fraction(key)*drives[key].machine.watts/1000):0
 // A cell feeds its own jacket first, even in a partly shed tier.
 const heat=(key,need)=>!bus.l.kw?0:net(key)>=need-1e-12?need:net(key)
 const body=heat('lMre',bus.jacket),glass=heat('lGlass',bus.glassKW)
 const shaft=net(k)-(k==='lMre'?body:k==='lGlass'?glass:0)
 const power=body>=bus.jacket&&glass>=bus.glassKW?Math.min(useful,Math.max(0,shaft)*(drives[k]?.speed||0)):0
 // The process and one drive have separate panels. Transfer, heating
 // and other concurrent drives each reject losses on their own housing.
 // The screen is metered with the common soil stream.
 let kw=0,active=0
 for(const key in drives)if(key!=='lSieve'){
  const draw=paid(key)
  kw+=draw
  if(draw>0)active++
 }
 const r=metalRates({metal:f.metal},{...bus,jacket:body,glassKW:glass,power,l:{kw:body+glass+power,fraction:1}})
 const loss=Math.max(0,kw-r.kw)
 r.kw=kw;r.idle+=loss;r.panel+=loss;r.rejection+=Math.max(1,active)*panelKW
 const speed=key=>fraction(key)*(drives[key]?.speed||0)
 r.transfer=transit&&!stop?Math.min(speed('lArm'),speed('lBelt')):0
 r.sieve=speed('lSieve')*(drives.lSieve?.machine.kw||0)
 r.failed=failed
 return r
}
export function factoryInterval(w,s,until){
 s.factories=w.factories.map((f,i)=>{
  const r=s.rates.factories[i]
  const origin={start:s.start,transfer:f.transfer,rates:{metal:r}}
  metalInterval(f,origin,until)
  if(r.transfer)until(f.transfer/r.transfer)
  return origin
 })
 if(!s.metal)s.dock=w.metal
}
export function factoryStep(w,s,dt,end,event){
 let oxygen=0
 // Even a cold idle dock needs an immutable origin during partial frames.
 if(s.dock)w.metal={...s.dock}
 for(const [i,a] of s.factories.entries()){
  if(!a.metal)continue
  const f=w.factories[i],v={t:w.t}
  f.transfer=Math.max(0,a.transfer-a.rates.metal.transfer*dt)
  // A solid product changes dock bins only at completion. Preserve the
  // order of the FIFO commits, while avoiding a copy of every bin per tick.
  const j=a.metal.job
  const shared=j&&(recipes[j.id].wear||j.id==='remelt'||
   end&&j.index===j.steps.length-1&&a.rates.metal.seconds!=null&&a.rates.metal.seconds<=dt+1e-6)
  if(shared){
   const origin=combined(w.metal,a.metal)
   oxygen+=metalStep(v,{...a,metal:origin},dt,end)
   commit(w.metal,f,v.metal)
  }else{
   metalStep(v,a,dt,end)
   f.metal=v.metal
  }
  if(end&&a.metal.job&&!f.metal.job){w.fixedRev=-1;event(w,'metalDone')}
 }
 return oxygen
}
