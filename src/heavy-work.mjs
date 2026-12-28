// Positions and state transitions for the two counter-rotating drums.
// Orders reference the terrain records by index, never by JS identity.
import {clamp} from './physics.mjs'
import {inField} from './terrain.mjs'
import {earthwork,face,moveEarth} from './earthworks.mjs'
import {EXCAVATOR as spec,halt,chargePoint,distance,travel,machine,chassisStep,rolling} from './heavy.mjs'
import {parkBoxCapacity} from './park-parts.mjs'
import {checkPark} from './park.mjs'
import {shopReceive} from './heavy-shop.mjs'
import {mixOre,cutOre} from './geology.mjs'
import {delta,steer} from './heavy-drive.mjs'
import {CRANE,WORKS,shellSpan} from './heavy-spec.mjs'
import {HEAP,shellBill} from './shelter.mjs'
import {homeCommand} from './home.mjs'
import {towerCommand} from './tower.mjs'
import {habitatCommand} from './habitat.mjs'
import {depotCommand} from './depot.mjs'
import {nuclearCommand} from './nuclear.mjs'
import {fusionKinds,fusionCommand,soilRoom,takeSoil,MILL} from './fusion.mjs'
import {craneCommand,craneOperate} from './crane-work.mjs'
import {carrierCommand,carrierOperate} from './carrier-work.mjs'
import {paverCommand,paverOperate,slabTraffic} from './paver-work.mjs'

const commands={crane:craneCommand,carrier:carrierCommand,paver:paverCommand}
const operators={crane:craneOperate,carrier:carrierOperate,paver:paverOperate}

export const heavyDock={x:0,y:12}
const rate=spec.cut*1000/spec.work
const inside=e=>inField(Math.abs(e.x)+e.width/2,Math.abs(e.y)+e.height/2)
const box=(w,id)=>w.heavy?.find(t=>t.id===id&&t.ready&&t.kind==='crane'&&!t.fault)
const shell=(w,id)=>w.heavy?.find(t=>t.id===id&&t.ready&&t.kind==='shelter'&&!t.closed)
const pile=(w,id)=>w.heavy?.find(t=>t.id===id&&t.ready&&(t.kind==='heliumMill'||t.kind==='fusionPlant'))
const find=(w,id)=>w.heavy?.find(t=>t.id===id&&t.ready)
const bin=(w,id)=>w.park?.units.find(t=>t.id===id&&t.ready&&!t.fallen)
const complete=e=>e.at>=e.steps*e.lanes||e.total-e.kg<1e-7
export function heavyEstimate(w,p){
 const d=p?.dump
 if(!['rect','ramp','circle'].includes(p?.shape))return {err:'invalid'}
 const cut=earthwork(p,false,w)
 if(!cut||!d||!cut.total)return {err:'invalid'}
 const park=d.park&&bin(w,d.park),shop=d.shop&&find(w,d.shop),crane=d.crane&&box(w,d.crane),cover=d.shelter&&shell(w,d.shelter),heap=d.pile&&pile(w,d.pile)
 if(d.park&&!park||d.shop&&shop?.kind!=='shop'||d.crane&&!crane||d.shelter&&!cover||d.pile&&!heap)return {err:'missing'}
 const fill=!shop&&!park&&!crane&&!cover&&!heap&&['rect','berm'].includes(d.shape)?earthwork(d,true,w):null
 if(!park&&!shop&&!crane&&!cover&&!heap&&!fill)return {err:'invalid'}
 if(!inside(cut)||fill&&!inside(fill))return {err:'range'}
 const capacity=park?parkBoxCapacity-park.soil:shop?Infinity:crane?CRANE.ballast-crane.ballast:heap?soilRoom(heap):cover?shellBill(cover.units).soil-cover.printed-cover.filled-cover.soil:fill.total
 const kg=cut.total,trips=Math.ceil(kg/spec.limit),metres=distance(cut,fill||shop||park||crane||cover||heap)
 const seconds=kg/rate+kg/spec.discharge+trips*2*metres/spec.speed
 const resistance=rolling(spec.mass).resistance+rolling(spec.mass+spec.limit).resistance
 const kwh=(kg*(spec.work+120)+resistance*metres*trips/.8+seconds*160)/3.6e6
 return {cut,fill,kg,trips,depth:cut.depth,distance:metres,seconds,kwh,capacity,err:''}
}
function connect(w,t){
 const id=chargePoint(w,t)
 if(!id)return 'range'
 halt(t);t.charging=true;t.socket=id;t.phase='charge'
 return ''
}
const repairKg=t=>t.fallen?12:2
function serviceRover(w,t){
 return w.rovers.find(r=>!r.v&&!r.goal&&!r.service&&!r.damage&&r.spec?.arm!==false&&distance(r,t)<=4)
}
export function heavyCommand(w,p){
 if(!p)return 'invalid'
 const t=find(w,p.id)
 if(t?.kind==='depot')return depotCommand(w,t,p)
 if(p.work==='assume'||t&&fusionKinds.includes(t.kind))return fusionCommand(w,t,p)
 if(t?.kind==='nuclear')return nuclearCommand(w,t,p)
 if(t?.kind==='home')return homeCommand(w,t,p,habitatCommand)
 if(t?.ready&&(t.kind==='tower'||t.kind==='passage'))return towerCommand(w,t,p,habitatCommand)
 if(!t||!machine(t))return 'missing'
 if(t.phase==='crew'||t.refit&&p.work!=='stop')return 'busy'
 if(p.work==='stop'){halt(t);return ''}
 if(p.work==='charge'){
  if(p.off){halt(t);return ''}
  if(t.v)return 'busy'
  return connect(w,t)
 }
 if(p.work==='inspect'){
  if(t.v||!serviceRover(w,t))return 'rover'
  if(t.fault&&(!t.fallen&&!chargePoint(w,t)||w.spares<repairKg(t)))return 'missing'
  halt(t);t.phase='inspect';t.serviceLeft=t.fallen?14400:600
  return ''
 }
 if(t.fault)return 'broken'
 if(t.fallen)return 'broken'
 if(p.work==='ballast'&&t.kind==='excavator'){
  if(!Number.isFinite(p.kg)||!p.kg||t.load-p.kg<0||t.load-p.kg>spec.limit||
   t.ballast+p.kg<0||t.ballast+p.kg>spec.ballast)return 'range'
  if(t.v)return 'busy'
  halt(t);t.transfer=p.kg;t.phase='ballast'
 }else if(p.work==='go'){
  if(![p.x,p.y].every(Number.isFinite)||!inField(p.x,p.y))return 'range'
  if(t.kind==='crane'&&t.hang&&!p.force)return 'hanging'
  halt(t);t.goal={x:p.x,y:p.y};t.phase='go'
 }else if(p.work==='drive'){
  const {turn=0,throttle=0,lift=t.lift,spin=0}=p
  if(![turn,throttle,lift,spin].every(n=>Number.isFinite(n)&&Math.abs(n)<=1)||lift<0||!Number.isInteger(spin))return 'invalid'
  halt(t);t.phase='drive';t.controls={turn,throttle,lift,spin}
 }else if(p.work==='dig'&&t.kind==='excavator'){
  const q=heavyEstimate(w,p)
  if(q.err)return q.err
  const works=w.terrain.works??=[]
  halt(t)
  const dock=chargePoint(w,t)?{x:t.x,y:t.y}:{...heavyDock}
  t.job={dock,cut:works.push(q.cut)-1,fill:q.fill?works.push(q.fill)-1:null,shop:p.dump.shop??null,...(p.dump.crane?{crane:p.dump.crane}:{}),...(p.dump.shelter?{shelter:p.dump.shelter}:{}),...(p.dump.pile?{pile:p.dump.pile}:{}),
   park:p.dump.park??null,recharge:!!p.recharge,trips:0,start:w.t}
  t.phase=t.load?'haul':'approach'
 }else if(p.work==='resume'){
  const kept=['move','carry','pave','print'].find(k=>t[k]?.stage)
  if(kept){halt(t);if(kept==='print')t.print.stage='reach'
   t.phase=kept==='move'?'lift':kept;return ''}
  if(!t.job)return 'missing'
  halt(t);t.phase=t.load?'haul':'approach'
 }else return commands[t.kind]?.(w,t,p)??'invalid'
 return ''
}
function arm(t,lift,dt){
 const dz=clamp(lift-t.lift,-dt/6,dt/6)
 t.lift+=dz
 return 12*Math.abs(dz)/dt
}
export function destination(w,j){
 if(j.shop){
  const t=find(w,j.shop)
  return t&&{x:t.x+14.65,y:t.y,a:Math.PI}
 }
 if(j.pile){
  // Nose to the hopper of the mill, or to the heap over the vault.
  const t=pile(w,j.pile),s=t?.kind==='heliumMill'?1:-1
  return t&&{x:t.x+s*(WORKS[t.kind].size[0]/2+5.65),y:t.y,a:s>0?Math.PI:0}
 }
 if(j.shelter){
  // Nose to the heap at the east end of the row.
  const t=shell(w,j.shelter)
  return t&&{x:t.x+shellSpan(t)+8+13.5,y:t.y,a:Math.PI}
 }
 if(j.crane){
  // Behind the tail box, nose to it. The drums reach over the rim.
  const t=box(w,j.crane)
  return t&&{x:t.x-10.75*Math.cos(t.a),y:t.y-10.75*Math.sin(t.a),a:t.a}
 }
 if(j.park){
  const t=bin(w,j.park)
  return t&&{x:t.x+4,y:t.y+10.8,a:-Math.PI/2}
 }
}
function handle(t,e,kg){
 if(!(kg>0))return 0
 t.spin=e?-1:1
 if(e){t.load-=kg;t.placedKg+=kg}
 else{t.load+=kg;t.cutKg+=kg}
 t.dust=clamp(t.dust+kg/4e6)
 return kg*(e?.12:spec.work/1000)
}
function mix(w,t,e,kg,f){
 const fe=cutOre(w,f.x,f.y,0,e.depth,'fe')
 t.fe=mixOre(t.load,t.fe,kg,fe)
}
function unload(w,t,j,dt,available){
 const target=destination(w,j)
 if(!target||distance(t,target)>.1){halt(t,'missing');return 0}
 const park=bin(w,j.park),crane=j.crane&&box(w,j.crane),cover=j.shelter&&shell(w,j.shelter),heap=j.pile&&pile(w,j.pile)
 // The heap is as big as the ground there allows. Wait beside it.
 if(cover&&cover.soil>=HEAP-1e-6){t.phase='queue';t.v=0;return 0}
 // A full hopper takes the rest as the oven eats its way down.
 if(heap?.kind==='heliumMill'&&heap.soil>=MILL.buffer-1e-6)return 0
 let kg=Math.min(t.load,spec.discharge*dt,available*dt/.12)
 if(park){
  kg=Math.min(kg,Math.max(0,parkBoxCapacity-park.soil))
  park.soil+=kg
 }else if(crane){
  kg=Math.min(kg,Math.max(0,CRANE.ballast-crane.ballast))
  crane.ballastFe=mixOre(crane.ballast,crane.ballastFe,kg,t.fe)
  crane.ballast+=kg
 }else if(cover){
  kg=Math.min(kg,HEAP-cover.soil)
  cover.soil+=kg
 }else if(heap)kg=takeSoil(heap,kg)
 else shopReceive(find(w,j.shop),kg,t.fe)
 if(!kg)halt(t,'full')
 return handle(t,true,kg)/dt
}
function afterDump(w,t,j,cut){
 t.load=0;j.trips++
 if(complete(cut)){
  t.last={...j,end:w.t};delete t.job;halt(t)
 }else if(j.recharge){
  j.cycling=true;t.phase='return'
 }else t.phase='approach'
}
export function approach(e){
 const f=face(e)
 return {x:f.x,y:f.y-spec.reach*f.dir,a:f.dir*Math.PI/2}
}
// Keep the cutting edge in contact with the advancing face. The upper
// bound on volume is imposed by available joules and remaining payload,
// the upper bound on distance by actual advance of the leading drum.
function sweep(w,t,e,dt,power){
 const f=face(e),dir=f.dir,z=e.fill?1:0
 const gap=(t.y-f.y)*dir+spec.reach
 const turn=delta(dir*Math.PI/2-t.a)
 if(Math.abs(t.x-f.x)>.1||Math.abs(turn)>.01||gap<-.15){
  t.phase=e.fill?'haul':'approach';return 0
 }
 const kw=travel(w,t,clamp(.035-gap,0,.16),turn/(dt*.18),dt)
 if(t.fault)return kw
 const reach=(t.y-f.y)*dir+spec.reach
 const kg=Math.min(z?t.load:spec.limit-t.load,(z?spec.discharge:rate)*dt,
  Math.max(0,power-kw)*dt/(z?.12:spec.work/1000))
 const lane=((f.i+1)*e.steps-e.at)*e.height/e.steps
 const dm=moveEarth(w,e,kg,Math.min(lane+1e-12,Math.max(0,reach)))
 if(!z&&dm)mix(w,t,e,dm,f)
 if(face(e).i!==f.i)t.phase=z?'haul':'approach'
 return kw+handle(t,z,dm)/dt
}
function manual(w,t,dt,power){
 const {turn,throttle,spin,lift}=t.controls
 const kw=arm(t,lift,dt)+travel(w,t,throttle*spec.speed,turn,dt)
 if(t.fault||!spin||spin>0&&t.lift>.02)return kw
 const fill=spin<0,works=w.terrain.works??=[]
 let kg=Math.min(fill?t.load:spec.limit-t.load,(fill?spec.discharge:rate)*dt,
  Math.max(0,power-kw)*dt/(fill?.12:spec.work/1000))
 if(!kg)return kw
 let joules=0
 for(const side of [-1,1]){
  const x=t.x+side*spec.reach*Math.cos(t.a),y=t.y+side*spec.reach*Math.sin(t.a)
  const keys=t.pockets??={},key=side<0?'rear':'front'
  let e=works[keys[key]]
  if(!e||e.fill!==fill||Math.hypot(e.x-x,e.y-y)>1){
   e=earthwork({x,y,width:3.5,shape:'circle',depth:1.2},fill,w,true)
   if(!e)continue
   keys[key]=works.push(e)-1
  }
  const dm=moveEarth(w,e,kg/2)
  if(!fill&&dm)mix(w,t,e,dm,{x,y})
  joules+=handle(t,fill,dm)
 }
 t.spin=spin
 return kw+joules/dt
}
function operate(w,t,dt,power){
 t.spin=0
 if(t.phase==='drive')return manual(w,t,dt,power)
 if(t.phase==='ballast'){
  const step=Math.min(spec.discharge,power/.12)*dt
  const kg=clamp(t.transfer,-step,step)
  if(kg>0)t.ballastFe=mixOre(t.ballast,t.ballastFe,kg,t.fe)
  else t.fe=mixOre(t.load,t.fe,-kg,t.ballastFe)
  t.ballast+=kg;t.load-=kg;t.transfer-=kg
  if(!t.transfer)halt(t)
  return Math.abs(kg)*.12/dt
 }
 if(t.phase==='inspect'){
  if(!serviceRover(w,t)){halt(t,'rover');return 0}
  if((t.serviceLeft-=dt)<=0){
   if(t.fault){
    if(w.spares<repairKg(t)||!t.fallen&&!chargePoint(w,t)){halt(t,'missing');return 0}
    w.spares-=repairKg(t);
    if(t.fallen){delete t.fallen;if(t.swing)t.swing=[0,0,0,0]}
    if(t.lead)t.lead.wear=0
    w.fixedRev=-1;t.fault=''
   }
   t.dust=0;t.wear*=.4;t.inspected=w.t;halt(t)
  }
  return .4
 }
 if(operators[t.kind])return operators[t.kind](w,t,dt,power)
 if(t.phase==='go')return arm(t,1,dt)+steer(w,t,t.goal,dt,()=>halt(t))
 const j=t.job
 if(!j||t.phase==='ready'||t.phase==='blocked')return travel(w,t,0,0,dt)
 const cut=w.terrain.works[j.cut],fill=w.terrain.works[j.fill]
 if(t.phase==='return')return steer(w,t,j.dock||heavyDock,dt,()=>{
  if(connect(w,t))halt(t,'charge')
 })
 if(t.phase==='approach'||t.phase==='haul'){
  const haul=t.phase==='haul',p=haul?fill?approach(fill):destination(w,j):approach(cut)
  if(!p){halt(t,'missing');return 0}
  return arm(t,1,dt)+steer(w,t,p,dt,()=>{t.phase=haul?'dump':'cut'})
 }
 if(t.phase==='cut'){
  if(t.lift>0)return arm(t,0,dt)
  const kw=sweep(w,t,cut,dt,power)
  if(!t.fault&&(t.load>=spec.limit-1e-7||complete(cut)))t.phase='haul'
  return kw
 }
 if(t.phase==='dump'){
  const kw=fill?sweep(w,t,fill,dt,power):unload(w,t,j,dt,power)
  if(!t.fault&&t.load<1e-7)afterDump(w,t,j,cut)
  else if(fill&&complete(fill))halt(t,'full')
  return kw
 }
 return travel(w,t,0,0,dt)
}
export function heavyStep(w,s,dt,end){
 if(end&&w.terrain.slabs)slabTraffic(w,dt)
 for(const b of s.chassis||[]){
  if(b.active&&!end)continue
  const t=find(w,b.id)
  chassisStep(w,t,b,dt,operate,end)
  t.drumAngle+=t.spin*.8*dt
  if(t.impact){
   const p=bin(w,t.impact.id)
   if(p)checkPark(w,p,t.impact.force*Math.cos(t.a),t.impact.force*Math.sin(t.a))
   delete t.impact
  }
 }
}
