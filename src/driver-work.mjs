import {parkObstacles} from './park-space.mjs'
import {E_SINTER,SOIL} from './physics.mjs'
import {podOnGround} from './town-space.mjs'
import {loadTrain,feederModules,feederBends} from './driver-load.mjs'
import {bore,headKg,headUnits,frameKg} from './driver-profile.mjs'
import {driverSurvey,driverShot} from './driver-physics.mjs'
import {driverStructure} from './driver-structure.mjs'
import {townQuote,townStock,startTown} from './town.mjs'
import {record} from './incidents.mjs'
import {metalMass} from './metallurgy.mjs'
import {elementEarth} from './elements.mjs'
import {townCargo} from './town-cargo.mjs'
import {dist} from './line-physics.mjs'
import {others} from './site-lead.mjs'
import {dock} from './realism.mjs'
import {footprint} from './supply.mjs'
import {ground} from './terrain.mjs'
import {standing} from './yards.mjs'

export const pilot={x:-5,y:-18,az:128,pitch:0,feeds:1,banks:1,supports:1,fillHeight:1,follow:false,switching:'silicon',storage:'flywheel',gap:4}
export const driverMass=k=>metalMass[k]||townCargo[k][0]
// A cassette includes both guides. The lunar variant uses rolled strip,
// Al pairs and fired insulators, not unprocessed ore in lieu of wire.
export function segmentBill(seg,line,first,local=false,head=first){
 const {banks,storage,switching}=line,area=bore(line)**2
 const parts=local?{plate:600*area,cable:90*area,glass:3*area,fiber:12*area}:{coilKit:10*area}
 if(first)parts.driverHead=headUnits(line)
 if(line.feeds>1){
  parts.cable=(parts.cable||0)+(line.feeds-1)*area
  if(head)parts.inverter=(line.feeds-1)*area
 }
 addBanks(parts,banks,storage,switching)
 const supports=line.supports??1
 return bill({...seg,banks,supports,feeds:line.feeds??1},parts,(3000+seg.pier*100+300*(supports-1))*area,first,line)
}
function addBanks(parts,n,storage,switching){
 if(!n)return
 if(switching==='silicon')parts.pulser=n
 else Object.assign(parts,{rotary:n,relayFe:10*n})
 if(storage==='flywheel')parts.rotorBank=n
 else parts.capBank=4*n
}
function bill(seg,parts,base,first=false,line){
 const excavated=seg.cut*SOIL.rho,fill=seg.fill*SOIL.rho
 const consumed=base+fill
 const borrow=Math.max(0,consumed-excavated),spoil=Math.max(0,excavated-consumed)
 // Spoil stays by the trench. The adjacent borrow strip is worked once.
 const earthwork=(excavated+borrow+fill)*2500/3.6e6
 const firing=base*E_SINTER/3.6e6
 const inputs=Object.entries(parts)
 const kg=inputs.reduce((m,[k,n])=>m+n*driverMass(k),0)
 const lunar=inputs.reduce((m,[k,n])=>m+n*(metalMass[k]?metalMass[k]-(elementEarth[k]||0):0),0)
 const trips=Math.ceil((kg-(first?headKg(line):0))/(100*headUnits(line)))
 return {...seg,parts,kg,lunar,base,fillKg:fill,borrow,spoil,earthwork,firing,trips,
  work:earthwork+firing+kg*.02}
}
// The conveyor from the dock is dug in by the rover and its builder, one
// trough at a time and starting at the dock, before the track arrives.
function feederRun(line,local){
 const modules=feederModules(line),n=modules.length
 const parts=local?{plate:36*n,fiber:3*n}:{feeder:n}
 const kg=driverMass('feeder'),mine=local?39:kg
 const bays=modules.map(m=>({x:m.x,y:m.y,kg:mine,seconds:12+3*m.length,feeder:true,
  loads:[{kg:mine,volume:townCargo.feeder[1],earth:local?0:kg}]}))
 return {parts,bays,modules}
}
const blank={cut:0,fill:0,pier:0,high:0,deep:0}
const intact=a=>a.lunar+a.base+a.fillKg
export function legacyRisk(w,d){
 const trial=d.shot??d.last??driverShot({...d,line:d,built:d.length})
 return !!driverStructure(w,d,d.sections,trial)?.first
}
function connectedPower(d){
 if(d.switching!=='local')return
 d.rotaryKW=0
 for(const a of d.sections){
  if(a.broken)break
  for(const p of a.pairs||[])d.rotaryKW+=p.limit/1000
 }
}
function reinforced(old,seg){
 const parts={...old.parts}
 for(const [k,n] of Object.entries(seg.parts))parts[k]=(parts[k]||0)+n
 const a={...old,parts,banks:seg.banks,supports:seg.supports,feeds:seg.feeds}
 for(const k of ['kg','base','lunar','borrow','earthwork','firing','work'])a[k]+=seg[k]
 return a
}
export function driverPlan(w,p={}){
 const bad={err:'range',points:[],parts:{},missing:[]}
 if(!p||typeof p!=='object')return bad
 const d=w.driver,work=p.work??'extend'
 if(!['extend','upgrade','bucket','repair'].includes(work))return bad
 const extend=work==='extend',cart=work==='bucket',repair=work==='repair'
 const from=extend?d?.length||0:cart?0:p.at
 const old=d?.sections[from/100]
 if(!extend&&(!old||!Number.isInteger(from)||from%100||!cart&&repair!==!!old.broken))return bad
 const {x,y,az,pitch,switching,storage,gap,follow=false,bore:size=1}=d||{...pilot,...p}
 if(!Number.isSafeInteger(size)||size<1)return bad
 const feeds=p.feeds??old?.feeds??d?.feeds??1
 const banks=p.banks??old?.banks??d?.banks??1,supports=p.supports??old?.supports??d?.supports??1
 const fillHeight=p.fillHeight??old?.fillHeight??d?.fillHeight??1
 const {levelAt=0,rc=9000}=d||p
 const line={x,y,az,pitch,feeds,banks,switching,storage,gap,follow,supports,fillHeight,levelAt,rc}
 if(size>1)line.bore=size
 const area=size**2,frame=frameKg(line)
 if(!Number.isFinite(rc)||rc<1000||!Number.isSafeInteger(levelAt)||levelAt<0||levelAt%100)return {...bad,err:'model'}
 if(![feeds,banks,supports].every(Number.isSafeInteger)||![banks*4,feeds*10*area,supports*300*area,headKg(line)].every(Number.isSafeInteger))
  return {...bad,err:'model'}
 if(feeds<1||![x,y].every(Number.isInteger)||y> -4-size||dist(line,dock)>30||!Number.isFinite(az)||
  !Number.isFinite(pitch)||pitch< -5||pitch>45||banks<1||supports<1||typeof follow!=='boolean'||
  !Number.isFinite(fillHeight)||fillHeight<0||
  !['silicon','local'].includes(switching)||!['capacitor','flywheel'].includes(storage)||
  ![1,2,3,4,5].includes(gap))return bad
 line.z0=d?.z0??ground(x,y,w)
 const length=extend?from+100:d.length
 const sections=d?.sections?.map((s,i)=>repair&&i===from/100?{...s,fillHeight}:s)
 const survey=driverSurvey(w,{...line,sections},from+100)
 if(survey.err)return {...bad,err:survey.err,line,length}
 const plan={x,y,kind:'driver'}
 let seg,result
 if(cart){
  if(!Number.isSafeInteger(p.bucket)||p.bucket<frame||p.bucket===(d.bucket??frame))return bad
  // Keep the running gear if it survived. A replacement head
  // supplies it after a crash. Removed plates remain at the loading bay.
  const parts={}
  if(!d.bucket&&d.bucket!==undefined)parts.driverHead=headUnits(line)
  if(p.bucket>frame)parts.plate=p.bucket-frame
  if(!Object.keys(parts).length)parts.driverHead=headUnits(line)
  seg=bill({...blank,bucket:p.bucket},parts,0,false,line)
 }else if(work==='upgrade'){
  const add=banks-(old.banks??d.banks),anchors=supports-(old.supports??1)
  const extra=feeds-(old.feeds??d.feeds??1)
  if(add<0||anchors<0||extra<0||!add&&!anchors&&!extra)return bad
  const parts=anchors?{plate:anchors*area}:{}
  if(extra){
   parts.cable=extra*area
   if(!from)parts.inverter=extra*area
  }
  addBanks(parts,add,storage,switching)
  seg=bill({...blank,banks,supports,feeds},parts,anchors*300*area,false,line)
  result=reinforced(old,seg)
 }else{
  const shape=survey.segments.at(-1)
  // A failed stage has already been excavated. Its bench remains.
  if(repair){
   if(fillHeight<(old.fillHeight??1))return bad
   shape.cut=0;shape.fill=Math.max(0,shape.fill-old.fill)
  }
  seg=segmentBill(shape,line,extend&&!from,p.local===true,!from)
  result=seg
  if(repair){
   result={...seg,cut:old.cut,fill:seg.fill+old.fill,fillKg:seg.fillKg+old.fillKg}
   if(!from){result.kg+=headKg(line);result.parts={...seg.parts,driverHead:headUnits(line)}}
  }
 }
 const blocked=[...w.landers,...(w.ryuguLog?.landings?.filter(podOnGround)||[]),...w.buildings,...w.habitats,...standing(w),w.fission,...w.winter.towers,...parkObstacles(w),w.order,w.port.extra,
  ...w.jobs.map(j=>j.dest),...others(w)].filter(Boolean)
 const pads=[...(w.aprons||[]),...(w.port.ready||w.port.paved||w.port.guest?[w.port]:[])]
 const bends=extend&&!from?feederBends(line,trench(blocked.filter(b=>!w.rovers.includes(b)),pads)):null
 if(bends?.length)line.bends=bends
 else if(d?.bends)line.bends=d.bends
 const run=extend&&!from?feederRun(line,p.local===true):null
 const parts={...seg.parts}
 if(run)for(const [k,n] of Object.entries(run.parts))parts[k]=(parts[k]||0)+n
 const missing=Object.entries(parts).filter(([k,n])=>!(townStock(w,k)+1e-9>=n)).map(([k])=>k)
 // Do not expand an unavailable order into millions of fictitious crates.
 const q=missing.length&&seg.kg>1e6?{err:'stock',missing,parts,trips:seg.trips,eta:0}:
  townQuote(w,plan,{err:'',parts,track:seg.parts,run:run?.bays,seconds:12,who:p.who})
 const points=survey.points.filter(a=>a.s>=from)
 if((extend||repair)&&points.some(a=>blocked.some(b=>dist(a,b)<(b.tier?2:1.1)+size+a.shoulder)||pads.some(b=>dist(a,b)<3+size+a.shoulder)||
   w.lines.some(l=>!l.options?.buried&&l.points.some(b=>dist(a,b)<.6+size+a.shoulder))))q.err='site'
 if(run&&!bends)q.err='site'
 if(d?.sections.some((s,i)=>s.broken&&i*100<from))q.err='broken'
 if(d?.job||d?.shot)q.err='busy'
 if(!Number.isSafeInteger(Math.ceil(seg.work*18000)))q.err='model'
 return {...q,points,length,line,seg,result,plan,work,at:from,feeders:run?.modules,structure:result&&driverStructure(w,line,[result],null,from)}
}
// The trough cannot be dug in beneath a footing, a pad or a parked ship.
function trench(sites,pads){
 const near=new Map()
 for(const b of sites){
  const r=b.tier?footprint(b.tier)+.4:1.4,k=b.x+' '+b.y
  if(!(near.get(k)?.r>=r))near.set(k,{x:b.x,y:b.y,r})
 }
 for(const b of pads)near.set('pad '+b.x+' '+b.y,{x:b.x,y:b.y,r:3.4})
 const discs=[...near.values()]
 return (a,b)=>{
  const dx=b.x-a.x,dy=b.y-a.y,q=dx*dx+dy*dy
  return discs.some(c=>{
   const t=q?Math.max(0,Math.min(1,((c.x-a.x)*dx+(c.y-a.y)*dy)/q)):0
   return Math.hypot(a.x+dx*t-c.x,a.y+dy*t-c.y)<c.r
  })
 }
}
export function buildSegment(w,p,send){
 const q=driverPlan(w,p)
 if(q.err)return q.err
 const problem=startTown(w,q.plan,send,q)
 if(problem)return problem
 const d=w.driver??={...q.line,bucket:frameKg(q.line),length:0,sections:[],local:0,energy:0,loss:0,heat:0,hot:0,shots:0,
  shipments:[],cargo:{},customers:{},received:0,lost:0,fees:0,casks:[]}
 if(q.feeders)Object.assign(d,{feeder:0,feeders:q.feeders.length})
 d.job={seg:q.seg,work:q.work,at:q.at,phase:'deliver',trip:0,trips:q.seg.trips,stored:0,s:0,installed:0,elapsed:0}
 if(q.seg!==q.result&&q.result)d.job.result=q.result
 return ''
}
export function breakSection(w,d,f,shot){
 const why={at:f.at,phase:f.phase,mode:f.mode,stress:f.stress,t:w.t}
 const a=d.sections[f.at/100]
 a.broken=why
 d.local=Math.max(0,d.local-intact(a)-(shot?Math.max(0,shot.bucket-frameKg(d)):0))
 connectedPower(d)
 ;(d.failures??=[]).push(why)
 Object.assign(record(w,'broken','driver',f.mode,f.stress),why)
 if(shot){
  d.lost+=shot.net
  d.lostBucket=(d.lostBucket||0)+shot.bucket
  d.bucket=0
  d.last=shot;d.shot=null
  if(shot.expedition&&w.ryugu)w.ryugu.broken=why
 }
 delete d.repeat;delete d.forecast;delete d.legacyRisk
 d.blocked='broken';w.rev++
}
export {workLeg} from './driver-load.mjs'
export function workStep(w,d,s,dt,end,event){
 const j=d.job,{leg,elapsed,rate}=s
 j.elapsed=Math.min(leg.seconds,elapsed+dt*rate)
 j.s=leg.from+(leg.to-leg.from)*j.elapsed/leg.seconds
 if(!end||j.elapsed<leg.seconds-1e-8)return
 j.elapsed=0
 if(j.phase==='out'){
  j.phase='lay'
 }else if(j.phase==='lay'){
  j.installed+=j.load;j.load=0
  j.phase='back'
 }else if(++j.trip<j.trips)loadTrain(d)
 else{
  const at=j.at??d.length,i=at/100,old=d.sections[i],work=j.work??'extend'
  d.job=null;w.rev++
  delete d.forecast
  if(work==='bucket'){
   const head=j.seg.parts.driverHead
   const frame=frameKg(d)
   d.spares=(d.spares||0)+(d.bucket??frame)+(head?headKg(d)-frame:-frame)
   d.local=Math.max(0,d.local-Math.max(0,(d.bucket??frame)-frame))+j.seg.lunar
   d.bucket=j.seg.bucket
   event(w,'driverReady')
   return
  }
  const a=j.result??j.seg
  if(work==='extend')d.length+=100
  if(d.switching==='local'){
   const prior=work==='upgrade'?old.pairs??[]:[]
   a.pairs=[...prior,...Array.from({length:(a.banks??d.banks)-prior.length},(_,i)=>j.pairs?.[i]??{limit:350})]
  }
  d.sections[i]={...a,commissioned:w.t,reference:work==='upgrade'?old.reference:w.temp}
  connectedPower(d)
  d.local+=intact(a)-(old&&!old.broken?intact(old):0)
  if(old&&work==='repair')d.scrap=(d.scrap||0)+old.kg-(at?0:headKg(d))+old.base
  // Remove temporary shoring only after the train has withdrawn. A
  // failed proof load leaves wreckage at the station, never usable rail.
  const f=driverStructure(w,d,[d.sections[i]],null,at)?.first
  if(f){breakSection(w,d,f);return}
  if(!d.sections.some(s=>s.broken))d.blocked=''
  if(d.legacyRisk)d.legacyRisk=legacyRisk(w,d)
  event(w,'driverReady')
 }
}
