import {metalLoad,metalRates} from './metallurgy.mjs'
import * as P from './physics.mjs'
import {efficiency,available as operational} from './reliability.mjs'
import {docked,roverDemand,roverSupply} from './realism.mjs'
import {auxiliaries} from './traverse.mjs'
import {LAMP_WATTS,cameraRate,lightingBudget} from './lighting.mjs'
import {sunFactor,thermalSight,mirrorBeam,trackingLight} from './solar.mjs'
import {industryLoads,industryRates} from './industry.mjs'
import {serviceLoads} from './services.mjs'
import {reactorOutput,survival} from './reactor.mjs'

// print: sintered mass in kg. kw: electric draw (+) or firm output (-). core: imported precision cores.
// Earth kits include reel or servo hardware and are packed to whole kg.
const rolledKg=Math.ceil(P.FILM.area*P.FILM.areal+3)
const mirrorKitKg=Math.ceil(P.MIRROR.area*P.MIRROR.areal+8)
// mass: installed mass in kg. area: illuminated m². kwh: storage.
export const specs={
 film:{print:0,kw:0,core:0,mass:rolledKg,imported:true,area:P.FILM.area},
 mirror:{print:12,kw:P.MIRROR.drive,core:0,mass:12+mirrorKitKg,imported:true,area:P.MIRROR.area},
 block:{print:P.BLOCK.mass,kw:0,core:0,mass:P.BLOCK.mass},
 belt:{print:30,kw:.5,core:0,mass:46},coil:{print:45,kw:1,core:0,mass:86},fab:{print:60,kw:2,core:0,mass:110},
 solar:{print:40,kw:0,core:0,mass:55,area:6},battery:{print:30,kw:0,core:1,mass:160,kwh:32},
 reactor:{print:60,kw:-10,core:4,mass:1500},mill:{print:50,kw:1,core:0,mass:90}
}
export const kits=['belt','coil','fab']
export const frameMass=h=>14+16*h
// Hardware and plant figures the rules need. Sources and limits are in MODEL.md.
export const ROVER={mass:180,cap:200,wheels:6,D:.32,b:.144,vmax:1.5,pmax:500,yaw:1.8,scoop:{w:.6,d:.15,v:.15}}
export const PLANT={lander:4200,firm:10,store:20,base:1,print:8,sieve:1.5,yield:.5,site:570,
 kit:60,flight:P.SUPPLY.small.flight,
 joint:3600,carriage:60,adhesion:.3,motor:60,rail:.6,climb:.15,spin:1,grip:4,place:4,release:5.5,hoist:3,unroll:12}
export const panelExtension=(sun,temp)=>Math.max(0,.9*P.SIGMA*(330**4-.5*P.SOIL.emissivity*temp**4)-.1*P.SOLAR*sun.vis)/1000
export const rejection=(w,sun=w.sun,temp=w.temp)=>operational(w,'radiator')?
 Math.max(0,P.radiator(temp,sun,330,w))/1000*(1-(w.radiatorDamage||0))+
 (w.metal?.installed.radiator?panelExtension(sun,temp):0):0
// A collector in transit and a collector in production each need a slot,
// even if one is waiting for the other to clear the bay.
export const roverSlots=w=>9-w.rovers.length-(w.order?.items?.rover||0)-
 (w.landers||[]).reduce((n,l)=>n+(l.items.rover||0),0)-Number(!!(w.assembly||w.progress))

export const START_CARGO={film:3,mirror:0}
// Reference flight at the tank limit (standard plus one mirror kit).
export const MANIFEST={reactor:specs.reactor.mass,battery:PLANT.store/.2,rover:ROVER.mass,
 builders:2*PLANT.carriage,starter:frameMass(1),core:60,film:START_CARGO.film*rolledKg,
 mirror:mirrorKitKg,hull:550,propulsion:360,doors:210,furnace:350,
 hopper:160,rails:145,services:160,parts:230}
export const early=k=>kits.includes(k)||k==='block'||!!specs[k]?.imported
export const unroll=j=>j.k==='film'&&!j.salvage?PLANT.unroll:0
export const rule=(w,id)=>w.policy?.[id]||{rank:1,when:'all'}
export function configure(w,id,rank,when){
 if(![0,1,2].includes(rank)||!['day','night','all','off'].includes(when))return
 if(rank===1&&when==='all')delete w.policy[id]
 else w.policy[id]={rank,when}
 w.span=null
}
export const scheduled=(w,id,sun=w.sun)=>{
 const {when}=rule(w,id)
 return when==='all'||when===(sun.vis?'day':'night')
}
// Consume stored kWh before shedding. Within the marginal priority tier
// share the remaining bus power proportionally, as on the original bus.
export function allocate(loads,available){
 const tiers=[0,0,0]
 let pulse
 for(const l of loads){
  tiers[l.rank]+=l.kw
  if(l.pulse)pulse=l
 }
 for(let i=2;i>=0;i--){
  let kw=tiers[i]
  // The foundry's single transfer arm has at most one finishing pulse.
  // Under proportional shedding, an early cut in requested power can
  // starve the hot bath forever. Ask for x such that A*x/(other+x)
  // delivers the remaining joules, bounded by the circuit's normal draw.
  if(pulse?.rank===i){
   const {target,peak}=pulse.pulse,other=kw-pulse.kw
   pulse.kw=available>=other+target?target:available<=target?peak:
    Math.min(peak,target*other/(available-target))
   kw=other+pulse.kw
  }
  tiers[i]=kw?P.clamp(available/kw):1
  available=Math.max(0,available-kw)
 }
 for(const l of loads)l.fraction=l.enabled?tiers[l.rank]:0
}

// Transfer is debited once at the source. Each receiving heater can
// displace only its own loss, even with several hot neighbours.
function thermal(w,sun,temp,half){
 const loss=P.heater(temp),blocks=[],warm=new Map()
 for(const c of w.cells)if(c.k==='block'){
  const initial=c.kelvin??293,links=[]
  for(const b of w.cells)if(b!==c&&b.k!=='block'){
   const d=Math.hypot(c.x-b.x,c.y-b.y,c.z-b.z)
   if(d<=3)links.push({b,d,sight:thermalSight(w,c,b),contact:d===1&&b.z===c.z})
  }
  const flux=(T,skin,light,record)=>{
   let q=0
   for(const {b,d,sight,contact} of links){
    const watts=P.blockLink(T,skin,d,sight,contact)
    if(record)warm.set(b,(warm.get(b)||0)+watts)
    q+=watts
   }
   const beam=P.SOLAR*sunFactor(w,c,light)
   return P.blockRate(T,beam,q)
  }
  const mid=half?initial+half*flux(initial,w.temp,w.sun,false):initial
  blocks.push({id:c.id,initial,slope:flux(mid,temp,sun,true)})
 }
 let saved=0
 // Linearised outer shield. The same insulation leak law sets the
 // passive heat loss. Only the fraction coupled inward offsets the heater.
 for(const q of warm.values())saved+=loss?Math.min(loss,q*.5):0
 return {blocks,saved,heat:(w.cells.length*loss-saved)/1000}
}

// Instantaneous kW. The three synchronised stages of each production
// line have independent feeds but advance together at the slowest rate.
export function rates(w,sun=w.sun,temp=w.temp,half=0){
 const n={},units=[],loads=[],mirrors=[],tracking={}
 let film=0,solarHeat=0,panels=0
 const clear=c=>(1-(c?.damage||0))*Math.exp(-(c?.plantDust?.[0]||0))
 for(const [i,c] of w.cells.entries())if(c.k){
  n[c.k]=(n[c.k]||0)+1
  if(c.k==='film'&&operational(w,'cell'+c.id))film+=P.filmPower({vis:1},sunFactor(w,c,sun),c.plantDust)*(1-(c.damage||0))
  if(c.k==='solar')panels+=clear(c)*trackingLight(w,c,sun)*efficiency(w,'cell'+c.id)
  if(specs[c.k].kw>0)units.push({c,id:'cell'+(c.id??i)})
 }
 const capacity=rejection(w,sun,temp)
 // The onboard set occupies the service array bay in Intro. A packaged
 // remote reactor is cargo until the collector commissions it.
 const e=w.equipment,remote=w.realism?.remote
 const fission=remote&&e.reactor?reactorOutput(w.fission,sun,temp,w):null
 const service=e.reactor&&!remote?PLANT.firm:PLANT.base*trackingLight(w,null,sun,0)*clear(w.arrays?.[0])*efficiency(w,'solar0')
 for(let i=1;i<=e.solar;i++)panels+=clear(w.arrays?.[i])*trackingLight(w,null,sun,i)*efficiency(w,'solar'+i)
 const gen=(1-(w.damage||0))*(service+(fission?.net||0)+
  (remote?0:(n.reactor||0)*-specs.reactor.kw)+panels*specs.solar.area*P.panel({vis:1})+film)
 const cores=survival(w.coreDose)*efficiency(w,'core'),compute=survival(w.rackDose)*efficiency(w,'rack')
 const cap=e.battery*PLANT.store+(n.battery||0)*specs.battery.kwh*cores
 const {blocks,saved,heat}=thermal(w,sun,temp,half)
 const load=(id,kind,kw)=>{
  const enabled=scheduled(w,id,sun)
  const l={id,kind,kw:enabled?kw:0,rank:rule(w,id).rank,enabled}
  loads.push(l)
  return l
 }
 const lamps=w.lights?.base??true
 const base=load('base','base',PLANT.base-(lamps?0:LAMP_WATTS.base/1000))
 load('heater','heater',heat)
 const industry=industryLoads(w,sun,load,base)
 const metal=metalLoad(w,load,base)
 if(industry.rack&&!operational(w,'rack'))industry.rack.kw=0
 serviceLoads(w,sun,load)
 if(e.sieve)load('sieve','sieve',w.raw>0&&operational(w,'sieve')?PLANT.sieve:0)
 if(e.science)load('science','science',.05)
 const builder=w.jobs[0],moving=builder?.p>=1
 const work=w.maintenance?.active
 const car=Array.from({length:e.builder},(_,i)=>{
  if(w.lost.includes(i))return null
  const id='builder'+i
  const busy=moving&&builder.who===i||work?.actor===id&&work.phase!=='print'||w.pilot?.kind==='builder'&&w.pilot.who===i
  return load(id,'builder',busy&&operational(w,id)?.3:0)
 })
 const accessories=w.rovers.map(r=>auxiliaries(w,r))
 const rovers=w.rovers.map((r,i)=>load('rover'+i,'rover',roverDemand(w,r,accessories[i].aux,i===w.camera)))
 const ready=!!(e.parts&&n.belt&&n.coil&&n.fab&&(!w.free||w.assembly)&&roverSlots(w)>=0&&w.rovers.length<9)
 const making=ready&&w.progress<1&&(w.progress>0||w.feed>=PLANT.kit-1e-6&&w.spares>=ROVER.mass-PLANT.kit)
 const lineParts=kits.map(k=>units.filter(u=>u.c.k===k).map(({id})=>load(id,k,0)))
 const sets=Math.min(...lineParts.map(group=>group.length)),lines=[]
 let demand=0
 for(let i=0;i<sets;i++){
  const group=lineParts.map(parts=>parts[i])
  if(making&&base.enabled&&group.every(l=>l.enabled)){
   for(const l of group){l.kw=specs[l.kind].kw;demand+=l.kw}
   lines.push(group)
  }
 }
 for(const {c,id} of units){
  const k=c.k
  if(kits.includes(k))continue
  const reflected=k==='mirror'?mirrorBeam(w,c,sun).kw*(1-(c.damage||0)):0
  const active=k==='mill'?w.raw>0:k==='mirror'?reflected>0:base.enabled
  const l=load(id,k,active?specs[k].kw:0)
  if(k==='mirror'&&l.kw){
   mirrors.push({id:c.id,l,kw:reflected})
   solarHeat+=reflected*P.MIRROR.useful
  }
 }
 demand+=(industry.extractor?.kw||0)+(industry.rack?.kw||0)
 const cool=demand?P.clamp(capacity/demand):1
 for(const l of loads)if(l.kind==='extractor'||l.kind==='rack'||kits.includes(l.kind))l.kw*=cool
 const burning=w.jobs.some(j=>j.p<1)||w.port?.work?.phase==='print'||work?.phase==='print'
 const credit=Math.min(PLANT.print,solarHeat)
 const furnace=e.furnace?load('furnace','furnace',burning&&operational(w,'furnace')?PLANT.print-credit:0):{enabled:false,kw:0,fraction:0}
 const available=w.tip?0:gen+Math.min(cap,w.store)*3600*30
 allocate(loads,available)
 // A shed tracker cannot displace the furnace's electrical demand. With
 // fixed priorities, requesting more electrical heat never increases
 // tracker power. Solve for the first self-consistent request.
 const thermalCredit=()=>Math.min(PLANT.print,mirrors.reduce((s,m)=>s+m.kw*m.l.fraction*P.MIRROR.useful,0))
 if(burning&&furnace.enabled&&operational(w,'furnace')&&credit-thermalCredit()>1e-10){
  let lo=furnace.kw,hi=PLANT.print
  for(let i=0;i<36;i++){
   furnace.kw=(lo+hi)/2
   allocate(loads,available)
   if(furnace.kw+thermalCredit()<PLANT.print)lo=furnace.kw
   else hi=furnace.kw
  }
  furnace.kw=hi
  allocate(loads,available)
 }
 const draw=loads.reduce((s,l)=>s+l.kw,0)
 const grid=draw?Math.min(1,available/draw):1
 let received=0
 for(const {id,l,kw} of mirrors){
  tracking[id]=l.fraction
  received+=kw*l.fraction
 }
 const direct=burning&&furnace.enabled?Math.min(PLANT.print-furnace.kw,received*P.MIRROR.useful):0
 const output=l=>l.kw*l.fraction
 const used={}
 for(const l of loads)used[l.kind]=(used[l.kind]||0)+output(l)
 // The radiator pump belongs to the base. Power spent on a stage that
 // outpaces its feed or cooling is still drawn, but does no useful work.
 const lineKw=lines.reduce((kw,group)=>kw+group.reduce((sum,l)=>sum+l.kw,0)*Math.min(base.fraction,...group.map(l=>l.fraction)),0)
 const outputRates=industryRates(w,base,industry,cool)
 // Irradiated control electronics lose useful work at the same draw.
 outputRates.compute*=compute;outputRates.income*=compute
 if(!compute)outputRates.ai=0
 // The circuit runs lamps and camera in the same powered part of each
 // tick. Average optical power includes duty cycle, sampling rate within
 // that window sees the instantaneous light. Count shedding only once.
 const lights=lightingBudget(lamps?base.fraction:0,rovers.map((l,i)=>{
  // An off-grid collector without commands retains its job, but only
  // explicitly selected lamps and an observing camera draw from its pack.
  const r=w.rovers[i]
  const standby=!!(w.realism?.battery&&!i&&w.aiAuto&&!outputRates.ai&&!docked(r))
  const a=standby?auxiliaries(w,{lights:r.lights}):accessories[i]
  const supply=w.tip?0:roverSupply(w,r,l,a.aux,i===w.camera,standby)
  const head=a.head*supply,work=a.work*supply
  return {head,work,supply,standby,aux:a.aux,speed:cameraRate(a.vis,a.tool?a.work:a.head)}
 }))
 return {rejection:capacity,gen,cap,ready,fission,sieve:(used.sieve||0)*efficiency(w,'sieve')+(used.mill||0),
  ...outputRates,metal:metalRates(w,metal,base),rackDraw:used.rack||0,lineKw:lineKw*cores,cool,draw,grid,loads,
  lights,camera:lights.rovers[w.camera]?.supply||0,
  builder:moving?car[builder.who].fraction*cores*efficiency(w,'builder'+builder.who):1,
  rovers:lights.rovers.map((a,i)=>a.supply*a.speed*(!i&&w.aiAuto?compute:1)*efficiency(w,'rover'+i)),
  film,blocks,saved,tracking,received,direct,print:(direct+output(furnace))*efficiency(w,'furnace')}
}
