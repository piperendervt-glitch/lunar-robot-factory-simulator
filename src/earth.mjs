// Station reports are independent of the camera. They supply the operator's
// ledger and schematic. Neither the report nor its pending queue is a
// predictor input. Never copy the ground, solver, geology, event seed or a
// live vehicle reference into the Earth display.
import {terrainState,ground} from './terrain.mjs'
import {draw} from './incidents.mjs'
import {quantize} from './remote-sensor.mjs'
import {propagation} from './remote-clock.mjs'
import {predict,predictionError} from './predict.mjs'
import {planPoints} from './line-chart.mjs'

const channels=(`t lead roverSpec equipment plan lights camera unpacked sites impacts cells yards factories productionPlan waitLog growth jobs turn feed packedFeed raw winter park pallets onboardOff batteryIsolated serviceIsolated
 kwh lunarOnly lunar lunarKwh iceBeam iceKwh rawOre rawFe tailings tailingsOre tailingsFe metal slag ice water melting feedIce oxygen hydrogen oxygenMade boiled hydrogenBoiled
 computeKwh computeCredits economy accounts port driver spares kitLocal ties batch members store cool temp sun cargo
 ryuguLog ryuguReport ryuguHold ryuguRobot railPlans
 policy tracking credits cores order landers made free delivered finish aiAuto progress roll pitch sink debris teaching fieldControl
 lost broken stress rev assembly history gen draw cap grid rejection health maintenance arrays reactor
 fission dose coreDose rackDose opticsDose aprons freightRoute flights exposure failure haulDay lineWork bores
 workshop buildings habitats blueprints chipStore habNitrogen habCans habWater habJugs habSource habLink crew challenge`).split(/\s+/)
function stationPacket(w,previous){
 const body={}
 for(const key of channels)if(w[key]!=null)body[key]=w[key]
 // Relay the last received report, never the on-board state or its queues.
 if(body.ryuguLog){
  const {pits,pitPoints,visits,...ledger}=body.ryuguLog
  body.ryuguLog=ledger
 }
 if(body.teaching){
  // Report the operator-facing steps. Sampled wheel tracks, derived
  // corner lists and live controller buffers stay with the vehicle.
  const t=body.teaching,i=t.run?.i??t.recording?.i??0
  if(w.radio?.local[i]===false)body.teaching=previous?.teaching
  else{
   const steps=list=>list.map(({path,...step})=>step)
   const status=body.teaching={...t}
   if(t.tape)status.tape=steps(t.tape)
   if(t.recording){
    const {steps:list,lost,unloaded}=t.recording
    status.recording={i,steps:steps(list),lost,unloaded}
   }
  }
 }
 if(body.habitats?.some(h=>h.shell))body.habitats=body.habitats.map(h=>{
  if(!h.shell)return h
  const {bearing,...report}=h
  if(!h.tested&&!h.hole){
   delete report.defect
   delete report.strength
   delete report.seam
  }
  return report
 })
 if(body.lineWork?.dig){
  const {grade,dig,...job}=body.lineWork
  body.lineWork={...job,dig:{kg:dig.kg,back:dig.back,spoil:dig.spoil}}
 }
 if(w.offload){
  const {job,results,...status}=w.offload
  body.offload=status
  if(job)status.job={key:job.key,phase:job.phase,sent:job.sent,left:job.left}
  if(results){
   status.results={...results}
   if(results.route){
    const {path,...report}=results.route
    status.results.route=report
   }
  }
 }
 // Planned alignments and the last report of work on them belong to the
 // station ledger. Do not transmit metre samples or span terrain profiles.
 if(w.lines)body.lines=w.lines.map(({corners,points,...line})=>{
  const plan=planPoints(corners||points)
  if(line.grid){
   const {breakAge,dustLimit,...meter}=line.grid
   line.grid=meter
  }
  return {...line,corners:plan,points:plan,spans:[],probes:[]}
 })
 if(body.park)body.park={...body.park,units:body.park.units.map(({feet,line,pits,conditions,...t})=>({...t,
  baseZ:quantize(t.baseZ,.01),line:[],feet:[]}))}
 if(w.heavy?.length)body.heavy=w.heavy.map(({path,...t})=>({...t,
  x:quantize(t.x,.002),y:quantize(t.y,.002),a:quantize(t.a||0,.001),z:quantize(ground(t.x,t.y,w),.002)}))
 if(w.mapping){
  const {worms,pillars,tenders=[],stock=[],areas,news,left,feeds,laser}=w.mapping
  const fix=({path,leg,trail,elapsed,...t})=>({...t,x:quantize(t.x,.002),y:quantize(t.y,.002),a:quantize(t.a||0,.001),
   trail:trail?.map(pair=>pair.map(x=>quantize(x,.002))),walk:!!leg?.walk})
  body.mapping={worms:worms.map(fix),pillars:pillars.map(fix),tenders:tenders.map(fix),stock,areas,news,left,laser,
   feeds:feeds?.map(({samples,breakAt,...f})=>f)}
 }
 if(body.fission)body.fission={...body.fission,line:[]}
 if(body.winter?.towers.length)body.winter={...body.winter,towers:body.winter.towers.map(t=>({...t,line:[],baseZ:quantize(ground(t.x,t.y,w),.01)}))}
 // Only a small progress packet while the experiment is in flight.
 if(w.trial){
  const q=w.trial
  body.trial=q.done?q:{start:q.start,end:q.end,done:false,loss:q.loss,missing:q.missing,first:q.first}
 }
 body.terrain={...terrainState(),estimated:true}
 // Progress of the paving is telemetry. The station redraws per lane.
 if(w.terrain.slabs){
  body.slabs=body.terrain.slabs=w.terrain.slabs.map(e=>({...e,log:[]}))
  body.terrain.rev=1+w.terrain.slabs.reduce((n,e)=>n+1+e.lane+(e.stage==='grade'?0:e.lanes)+(e.stage==='done'?e.lanes:0),0)
 }
 body.sites=w.sites.map(s=>({...s,z:quantize(ground(s.x,s.y,w),.01)}))
 body.events=[]
 body.rovers=[]
 for(const [index,r] of w.rovers.entries()){
  if(w.radio&&!w.radio.local[index]&&previous){
   if(previous.rovers[index])body.rovers.push({...previous.rovers[index],stale:true})
   continue
  }
  const vehicle={...r,sampled:w.t}
  const measured=(key,v,unit)=>quantize(v,unit,2*draw(w.seed,'fix'+index+key,Math.round(w.t*30))-1)
  vehicle.x=measured('x',r.x,.002)
  vehicle.y=measured('y',r.y,.002)
  vehicle.z=measured('z',ground(r.x,r.y,w),.002)
  vehicle.a=measured('a',r.a,.001)
  vehicle.v=measured('v',r.v,.001)
  if(!w.fieldControl||!r.goal)delete vehicle.path
  else vehicle.path=r.path?.map(({x,y})=>({x,y}))
  body.rovers.push(vehicle)
 }
 if(w.radio){
  const {local,owned,power,mbps,flare,last}=w.radio
  body.radio={local,owned,power,mbps,flare,last,queue:[]}
 }
 // History entries are immutable once sent. Reuse a previously transmitted
 // snapshot between events, not the live log or references into the lander.
 if(previous?.history?.length===w.history.length)delete body.history
 const sent=body.trial?.done&&previous?.trial?.done&&body.trial.start===previous.trial.start
 if(sent)delete body.trial
 // Both are immutable launch records. Share only independently transmitted
 // copies, never the lunar-side originals.
 if(previous){delete body.economy;delete body.plan}
 const copy=structuredClone(body)
 if(previous){copy.economy=previous.economy;copy.plan=previous.plan}
 if(!copy.history)copy.history=previous.history
 if(sent)copy.trial=previous.trial
 return copy
}

export function initEarth(w){
 if(!w.realism.earthOnly)return
 // The landing handover includes the initial inventory and surveyed fixes.
 w.downlink={report:stationPacket(w),queue:[],sent:0}
 if(w.mapping)w.downlink.chart=chartPatch(w.mapping)
}
// Reports carry only changes. An outage must freeze the measurements too.
function chartPatch(m,prev){
 const patch={tiles:{},origins:{},rocks:{},fine:{},owners:m.owners.slice()}
 for(const [name,tile] of Object.entries(m.tiles)){
  if(tile===prev?.tiles[name])continue
  patch.tiles[name]=tile
  patch.origins[name]=m.origins[name]
  patch.rocks[name]=structuredClone(m.rocks[name]||{})
 }
 for(const [key,val] of Object.entries(m.fine||{}))if(String(val)!==String(prev?.fine?.[key]))patch.fine[key]=val.slice()
 for(const key in prev?.fine)if(!m.fine?.[key])patch.fine[key]=null
 return patch
}
function updateChart(prev,patch){
 const chart={owners:patch.owners}
 for(const key of ['tiles','origins','rocks','fine'])chart[key]={...prev?.[key],...patch[key]}
 for(const key in patch.fine)if(!patch.fine[key])delete chart.fine[key]
 return chart
}
function fix(r){
 return {t:r.sampled,spec:{...r.spec},kind:'rover',x:r.x,y:r.y,z:r.z,v:r.v,a:r.a,pitch:0,roll:0,
  arm:r.arm??.025,wrist:r.wrist||0,w:r.w,load:r.load,points:[],objects:[]}
}
export function earthTick(w,s,channel){
 const d=w.downlink
 if(!d)return
 const delay=propagation(w.teleop,channel===4)
 if(!channel)d.outage=true
 // Sample on canonical mechanics/thermal boundaries, never RAF boundaries.
 // Longer paths reduce update rate to bound recorder memory.
 if(channel&&s.at===s.end&&(w.t-d.sent>=Math.max(1,delay/3)||w.free!==d.report.free&&!d.queue.some(p=>p.body.free))){
  d.sent=w.t
  d.queue.push({due:w.t+delay,reacquired:!!d.outage,body:stationPacket(w,d.queue.at(-1)?.body||d.report)})
  if(w.mapping){
   let last=d.chart
   for(const p of d.queue)if(p.chart)last=updateChart(last,p.chart)
   d.queue.at(-1).chart=chartPatch(w.mapping,last)
  }
  d.outage=false
 }
 while(d.queue.length&&d.queue[0].due<=w.t+1e-8){
  if(d.queue[0].chart)d.chart=updateChart(d.chart,d.queue[0].chart)
  const {body,reacquired,due}=d.queue.shift(),a=d.report.rovers[0],b=body.rovers[0]
  if(a&&b&&!b.stale&&b.sampled>a.sampled){
   const elapsed=b.sampled-a.sampled
   const expected=predict([fix(a)],[],elapsed,'linear').state
   d.error=predictionError(expected,fix(b))
   if(reacquired||a.stale)d.reacquired={t:due,error:d.error}
  }
  d.report=body
 }
}
export function earthDisplay(w){
 if(!w.downlink)return w
 const r=w.downlink.report
 // Landing coordinates are the operator's own editable plan.
 const display={...r,realism:w.realism,landing:w.landing,radio:r.radio&&{...r.radio,queue:w.radio.queue.filter(c=>c.stage==='queued')}}
 if(w.autoBase)display.autoBase=w.autoBase
 if(w.autoBaseEligible)display.autoBaseEligible=true
 if(w.project)display.project=w.project
 // A legacy save can lack a received chart until the first downlink.
 if(r.mapping)display.mapping={...r.mapping,...w.downlink.chart}
 return display
}
export function externalFrame(d,now,delay){
 const r=d.report,v=r.rovers[0]
 const obs=v?fix(v):{kind:'base',x:0,y:0,z:0,a:0,pitch:0,roll:0,t:r.t,points:[]}
 const objects=[{type:'base',x:-4,y:0,z:.18,h:1.55,width:7.3,depth:2.96}]
 for(const {x,y,z,h,k,shape} of r.cells)objects.push({type:'cell',x,y,z:z-h,h:h+(k?.75:0),shape})
 for(const {x,y,z} of r.sites)objects.push({type:'site',x,y,z,h:.03})
 for(const {x,y} of r.landers)objects.push({type:'lander',x,y,z:0,h:1.5})
 for(const {x,y,z,a} of r.rovers.slice(1))objects.push({type:'rover',x,y,z,a,h:1.125})
 if(r.fission?.ready)objects.push({type:'reactor',x:r.fission.x,y:r.fission.y,z:0,h:1.6})
 const age=now-obs.t
 const prediction=v?predict([obs],[],age+delay,'linear'):{state:obs,samples:[],contact:null}
 const recovery=d.reacquired&&now-d.reacquired.t<15?d.reacquired:null
 return {external:true,obs,objects,age,delay,prediction,mode:'B',overlay:true,
  equipment:r.equipment,roll:r.roll,pitch:r.pitch,sink:r.sink,
  recovery,error:recovery?.error??d.error}
}
