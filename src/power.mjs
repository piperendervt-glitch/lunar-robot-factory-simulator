import {parkLights,parkLoss,parkRated,PARK} from './park.mjs'
import {metalLoad,metalRates,metalMass} from './metallurgy.mjs'
import {machineSpecs,role} from './machines.mjs'
import {machineSpeed} from './machine-duty.mjs'
import {factoryLoads,factoryRates} from './factories.mjs'
import * as P from './physics.mjs'
import {efficiency,available as operational} from './reliability.mjs'
import {controlled,relayLoad,driveWatts} from './switchboard.mjs'
import {docked,plugged,CHARGER,roverDemand,roverSupply} from './realism.mjs'
import {vehicle,capacity as packCapacity,roverModel,RECEIVER,trackerWatts,DISCHARGE_EFF} from './rover.mjs'
import {roverSolar} from './rover-field.mjs'
import {auxiliaries} from './traverse.mjs'
import {LAMP_WATTS,cameraRate,lightingBudget} from './lighting.mjs'
import {sunFactor,thermalSight,mirrorBeam,trackingLight,opticalClear,ICE_AREA} from './solar.mjs'
import {NEAR_ICE} from './terrain.mjs'
import {industryLoads,industryRates} from './industry.mjs'
import {serviceLoads} from './services.mjs'
import {reactorOutput,survival,CABLE,wire} from './reactor.mjs'
import {winterRates,defaultAssumptions} from './winter-plant.mjs'
import {driverLoads} from './driver-load.mjs'
import {parkCut} from './park-parts.mjs'
import {shopLoads} from './heavy-shop.mjs'
import {heavyLoads} from './heavy.mjs'
import {mappingLoads} from './mapping.mjs'
import {portWorksLoads} from './depot.mjs'
import {nuclearRates,nuclearLoads} from './nuclear.mjs'
import {fusionPower,fusionLoads} from './fusion.mjs'
import {leadId} from './site-lead.mjs'
import {lineLoads} from './logistics.mjs'
import {gridRates,yardFlow} from './line-grid.mjs'
import {yardView,liveYards} from './yards.mjs'
import {habitatLoad} from './habitat.mjs'
import {sitePower} from './site-work.mjs'
import {advanced} from './chip-store.mjs'
import {managed,fieldControl,controllers,cardKW} from './offload.mjs'
import {relaySpec} from './element-physics.mjs'

// print: sintered mass in kg. kw: electric draw (+) or firm output (-). core: imported precision cores.
// Earth kits include reel or servo hardware and are packed to whole kg.
const rolledKg=Math.ceil(P.FILM.area*P.FILM.areal+3)
const mirrorKitKg=Math.ceil(P.MIRROR.area*P.MIRROR.areal+8)
// mass: installed mass in kg. area: illuminated m². kwh: storage.
export const specs={
 ...machineSpecs,
 film:{print:0,kw:0,core:0,mass:rolledKg,imported:true,area:P.FILM.area},
 mirror:{print:12,kw:P.MIRROR.drive,core:0,mass:12+mirrorKitKg,imported:true,area:P.MIRROR.area},
 pv:{print:0,kw:0,core:0,mass:metalMass.pv,lunar:true,area:6},
 reflector:{print:0,kw:P.MIRROR.drive,core:0,mass:metalMass.reflector,lunar:true,area:P.MIRROR.area},
 insulation:{print:0,kw:0,core:0,mass:metalMass.insulation,lunar:true},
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
 joint:3600,carriage:60,adhesion:.3,motor:60,rail:.6,climb:.15,swap:1,grip:4,place:4,release:5.5,hoist:3,unroll:12}
export const panelExtension=(sun,temp)=>Math.max(0,.9*P.SIGMA*(330**4-.5*P.SOIL.emissivity*temp**4)-.1*P.SOLAR*sun.vis)/1000
export const rejection=(w,sun=w.sun,temp=w.temp)=>operational(w,'radiator')?
 Math.max(0,P.radiator(temp,sun,330,w))/1000*(1-(w.radiatorDamage||0))+
 (w.metal?.installed.radiator?panelExtension(sun,temp):0):0
export const START_CARGO={film:3,mirror:0}
// Reference flight at the tank limit (standard plus one mirror kit).
export const MANIFEST={reactor:specs.reactor.mass,battery:PLANT.store/.2,rover:ROVER.mass,
 builders:2*PLANT.carriage,starter:frameMass(1),core:60,film:START_CARGO.film*rolledKg,
 mirror:mirrorKitKg,hull:550,propulsion:360,doors:210,furnace:350,
 hopper:160,rails:145,services:160,parts:230}
export const early=k=>kits.includes(k)||k==='block'||!!specs[k]?.imported
export const unroll=j=>j.k==='pv'||j.k==='reflector'||j.k==='film'&&!j.salvage?PLANT.unroll:0
export const rule=(w,id)=>w.policy?.[id]||{rank:1,when:'all'}
export function configure(w,id,rank,when){
 if(![0,1,2].includes(rank)||!['day','night','all','off'].includes(when))return
 if(rank===1&&when==='all')delete w.policy[id]
 else w.policy[id]={rank,when}
 w.span=null
}
const defaultRule={rank:1,when:'all'}
function onShift(id,sun,hold,{when}){
 // The inquiry seals production lines. Life support, energy, transport
 // and the service robots remain available for mitigation and repairs.
 if(hold&&['sieve','metal','furnace','rack'].includes(id))return false
 return when==='all'||when===(sun.vis?'day':'night')
}
export const scheduled=(w,id,sun=w.sun)=>onShift(id,sun,w.crew?.holdUntil>w.t,w.policy?.[id]||defaultRule)
// The azimuth drive and controller run from the module side of the
// disconnect. The local 100 m pair includes all wire left on the spool.
export const pvEfficiency=(dose=0,cycles=0,a=defaultAssumptions)=>a.pv*Math.exp((-dose/25-cycles/500)*a.aging)
function folding(w,c){
 const j=w.jobs?.[0]
 return j?.reclaim&&j.salvage===c.id&&j.phase==='lock'&&j.q>=PLANT.place
}
export function lunarPanel(w,c,sun=w.sun,pass){
 const id=(c.ridge?'tower':'cell')+c.id,light=trackingLight(w,c,sun,undefined,pass)
 const incident=P.SOLAR*specs.pv.area*light/1000
 const eta=pvEfficiency(c.pvDose,c.pvCycles,w.winter?.assumptions)*opticalClear(c.plantDust)*(1-(c.damage||0))
 const gross=scheduled(w,id,sun)&&!folding(w,c)?incident*eta*efficiency(w,id):0
 const drive=Math.min(gross,.008)
 const line=wire(c.ridge?c.metres:100,200,CABLE.diameter/Math.SQRT2,gross-drive)
 const net=line.net*(1-(w.damage||0))
 const reflected=incident*.12
 return {light,incident,reflected,gross,drive,loss:line.loss,busLoss:line.net-net,net,efficiency:eta,
  heat:incident-reflected-gross}
}
// Rank 2 is served first, then 1 (the default), then 0. Sets l.fraction.
// Consume stored kWh before shedding. Within the marginal priority tier
// share the remaining bus power proportionally, as on the original bus.
export function allocate(loads,available){
 const tiers=[0,0,0]
 let pulses
 for(const l of loads){
  tiers[l.rank]+=l.kw
  if(l.pulse)(pulses??=[]).push(l)
 }
 for(let i=2;i>=0;i--){
  let kw=tiers[i]
  const group=pulses?.filter(l=>l.rank===i)
  // Under proportional shedding, an early cut in requested power can
  // starve the hot bath forever. Ask for x such that A*x/(other+x)
  // delivers the remaining joules, bounded by the circuit's normal draw.
  if(group?.length===1){
   const pulse=group[0]
   const {target,peak}=pulse.pulse,other=kw-pulse.kw
   pulse.kw=available>=other+target?target:available<=target?peak:
    Math.min(peak,target*other/(available-target))
   kw=other+pulse.kw
  }else if(group?.length){
   // Each finishing circuit takes min(f * peak, target) at bus duty f.
   // Starting from full duty, move one pulse at a time from the capped
   // sum to the slope. Rebuild from the original ratings on each pass
   // through the mirror solver, independent of earlier pulse requests.
   kw=0
   for(const l of loads)if(l.rank===i&&!l.pulse)kw+=l.kw
   group.sort((a,b)=>a.pulse.target/a.pulse.peak-b.pulse.target/b.pulse.peak)
   let capped=0,slope=kw
   const sums=group.map(l=>capped+=l.pulse.target)
   for(let j=group.length-1;j>=0;j--){
    const {target,peak}=group[j].pulse
    if(available>=capped+slope*(target/peak))break
    slope+=peak
    capped=sums[j-1]||0
   }
   const f=slope?P.clamp((available-capped)/slope):1
   for(const l of group){
    const {target,peak}=l.pulse
    l.kw=f?Math.min(peak,target/f):peak
    kw+=l.kw
   }
  }
  tiers[i]=kw?P.clamp(available/kw):1
  available=Math.max(0,available-kw)
 }
 for(const l of loads)l.fraction=l.enabled?tiers[l.rank]:0
}

// Transfer is debited once at the source. Each receiving heater can
// displace only its own loss, even with several hot neighbours.
function thermal(w,sun,temp,half,blankets,hasBlocks=true){
 const loss=P.heater(temp),blocks=[],warm=hasBlocks?new Map():null
 if(warm)for(const c of w.cells)if(c.k==='block'){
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
   // Only the aperture leak varies, not heat delivered to adjacent cells.
   const loss=(w.winter?.assumptions.heatLoss??1)-1
   return P.blockRate(T,beam,q+loss*P.BLOCK.window*P.SOIL.emissivity*P.SIGMA*T**4)
  }
  const mid=half?initial+half*flux(initial,w.temp,w.sun,false):initial
  blocks.push({id:c.id,initial,slope:flux(mid,temp,sun,true)})
 }
 let saved=0
 // Linearised outer shield. The same insulation leak law sets the
 // passive heat loss. Only the fraction coupled inward offsets the heater.
 if(warm)for(const [c,q] of warm)saved+=loss?Math.min(c.k==='insulation'?.6*loss:loss,q*.5):0
 const insulated=blankets*.4*loss
 return {blocks,saved,insulated,heat:(w.cells.length*loss-insulated-saved)/1000}
}

// Test the current reserves against the longest continuous night at the
// base over the coming year. This is a no-generation planning case, not
// an instruction to change shifts or a prediction of future dispatch.
const nights=new WeakMap()
function longestNight(w){
 const terrain=w.terrain||w,day=Math.floor(w.t/86400)
 const known=nights.get(terrain)
 if(known?.day===day&&known.rev===terrain.rev)return known
 let darkHours=0,start=0,run=0
 for(let h=0;h<P.MOON.year/3600;h++){
  const t=86400*day+3600*h
  if(P.sky(t+1800,undefined,w).vis)run=0
  else if(++run>darkHours){darkHours=run;start=t-3600*(run-1)}
 }
 const night={day,rev:terrain.rev,darkHours,start}
 nights.set(terrain,night)
 return night
}
export function winterOutlook(world){
 const {darkHours,start}=longestNight(world)
 const sun={x:0,y:0,z:-1,vis:0},temp=P.equilibrium(P.SOIL.deep)
 const w={...world,cells:world.cells.map(c=>({...c})),temp,sun}
 const blankets=w.cells.filter(c=>c.k==='insulation').length
 const blocks=w.cells.filter(c=>c.k==='block')
 const base=scheduled(w,'base')?PLANT.base-(w.lights?.base===false?LAMP_WATTS.base/1000:0):0
 let need=base*darkHours,heatSaved=0
 if(scheduled(w,'heater')&&darkHours){
  const dh=blocks.length?.5:darkHours
  for(let h=0;h<darkHours;h+=dh){
   const r=thermal(w,sun,temp,dh*1800,blankets)
   need+=r.heat*dh
   heatSaved+=r.saved*dh/1000
   for(const [i,b] of blocks.entries())b.kelvin=r.blocks[i].initial+dh*3600*r.blocks[i].slope
  }
 }
 const live=liveYards(w)
 for(const y of live)if(scheduled(w,'heater'))need+=P.heater(temp)*y.cells.length*(1-.4*y.cells.filter(c=>c.k==='insulation').length/y.cells.length)*darkHours/1000
 const cap=w.equipment.battery*PLANT.store+w.cells.concat(...live.map(y=>y.cells)).filter(c=>c.k==='battery').length*
  specs.battery.kwh*survival(w.coreDose)*efficiency(w,'core')
 const store=Math.min(w.store,cap)
 return {start,darkHours,need,store,heatSaved,shortfall:Math.max(0,need-store),cap}
}

// The installed circuits change much less often than their power.
// Retain only membership, installation order and names. In-place swaps
// and repairs can change the cell kind without replacing its object.
const layouts=new WeakMap()
function layout(w){
 const key=w.yard||w,saved=layouts.get(key)
 if(saved&&saved.cells.length===w.cells.length){
  let i=0
  for(;i<w.cells.length;i++){
   const c=w.cells[i],a=saved.cells[i]
   if(a.c!==c||a.k!==c.k||a.id!==c.id||a.factory!==c.factory)break
  }
  if(i===w.cells.length)return saved
 }
 const n={},units=[],parts=kits.map(()=>[]),faces=[]
 const cells=w.cells.map((c,i)=>{
  const k=c.k
  if(k&&!c.factory){
   const key=role(k)
   n[key]=(n[key]||0)+1
   if(k==='film'||k==='solar'||k==='reactor'||k==='pv')faces.push(c)
   if(specs[k].kw>0||k==='pv'){
    const group=kits.indexOf(key),list=group<0?units:parts[group]
    list.push({c,id:'cell'+(c.id??i)})
   }
  }
  return {c,k,id:c.id,factory:c.factory}
 })
 const result={cells,n,units,parts,faces}
 layouts.set(key,result)
 return result
}
// A yard wired to the base. Its panels see their own sky from their own
// attitude, its frames need the same joint heaters, and its machines are
// loads on the base bus. The cable between them is settled afterwards.
function yardRates(w,y,sun,temp,half,load,pv,clear){
 const v=yardView(w,y),{n,units,faces}=layout(v),pass={}
 let own=0,lunar=0
 for(const c of faces){
  if(c.k==='film'&&!w.lunarOnly&&operational(w,'cell'+c.id))own+=P.filmPower({vis:1},sunFactor(v,c,sun),c.plantDust)*(1-(c.damage||0))
  if(c.k==='solar'&&!w.lunarOnly)own+=clear(c)*trackingLight(v,c,sun,undefined,pass)*efficiency(w,'cell'+c.id)*specs.solar.area*P.panel({vis:1})
  if(c.k==='pv'){pv[c.id]=lunarPanel(v,c,sun,pass);lunar+=pv[c.id].net}
 }
 own*=1-(w.damage||0)
 const {blocks,saved,heat,insulated}=thermal(v,sun,temp,half,n.insulation||0,!!n.block)
 load('yardHeat'+y.id,'yardHeat',heat)
 for(const {c,id} of units)load(id,c.k,0)
 const ids=new Set(['yardHeat'+y.id,...y.cells.map(c=>'cell'+c.id)])
 return {y,ids,own,lunar,blocks,saved,insulated,kwh:(n.battery||0)*specs.battery.kwh}
}
// Everything electrical at one moment: who makes power, who asks for it, who
// gets it. In order: solar and reactor sources, one load() per circuit, cooling
// limits, yards and the winter plant, allocate(), then what each machine can do
// with its share. Nothing in w changes. Hot: solved for every interval, and on
// every tick while something moves, so create no objects it can do without.
// draw = kW requested, gen = kW made, grid = min(1, available/draw).
// Instantaneous kW. The three synchronised stages of each production
// line have independent feeds but advance together at the slowest rate.
// An optional meter records the individual contributions at the main bus.
// Keep it out of the saved integration intervals and the fast simulation.
export const builderKW=machine=>driveWatts(machine,300+(machine?.watts||0))/1000
// Shells for the mass driver are fired only between other batches.
export const kilnBusy=w=>w.jobs.some(j=>j.p<1)||w.port?.work?.phase==='print'||
 w.maintenance?.active?.phase==='print'||w.lineWork?.phase==='print'
// The common unregulated case can reuse a static group of PV readings
// over many wheel ticks. A feeder rewrites its own PV entry, so bypass
// this cache whenever a new circuit, yard or cell can share the object.
const meterCache=new WeakMap()
function reusableMeters(w,light,sun){
 if(w.health||w.lines?.length||w.yards?.length||w.maintenance?.active||w.crew?.eva?.task)return
 const q=meterCache.get(light)
 if(!q||q.damage!==w.damage||q.local!==w.lunarOnly||q.eta!==w.winter.assumptions.pv||
    q.aging!==w.winter.assumptions.aging||q.day!==!!sun.vis)return
 for(let i=0;i<q.rows.length;i++){
  const t=w.park.units[i],r=q.rows[i]
  if(t.id!==r.id||t.cell!==r.cell||t.metres!==r.metres||t.pvDose!==r.dose||t.pvCycles!==r.cycles||
     t.damage!==r.damage||t.plantDust||w.policy?.[r.key]?.when!==r.when)return
 }
 return q
}
function parkMeters(w,sun,light){
 const cached=reusableMeters(w,light,sun)
 if(cached)return cached
 const pv={},a=w.winter.assumptions
 let imported=0,local=0
 for(let i=0;i<w.park.units.length;i++){
  const t=w.park.units[i]
  if(!t.ready)continue
  const key='tower'+t.id,earth=t.cell==='earth',incident=P.SOLAR*PARK.area*light[i].light/1000
  const eta=parkRated(t.cell,a.pv)/(P.SOLAR*PARK.area/1000)
  const aged=Math.exp((-(t.pvDose||0)/25-(t.pvCycles||0)/500)*a.aging)
  const factor=eta*aged*opticalClear(t.plantDust)*(1-(t.damage||0))
  const gross=scheduled(w,key,sun)&&!(earth&&w.lunarOnly)?incident*factor*efficiency(w,key):0
  const drive=Math.min(gross,PARK.drive),loss=parkLoss(gross-drive,t.metres)
  const sent=gross-drive-loss,net=sent*(1-(w.damage||0)),reflected=incident*.12
  pv[t.id]={...light[i],incident,gross,reflected,heat:incident-reflected-gross,drive,loss,net,busLoss:sent-net,efficiency:factor}
  if(earth)imported+=net
  else local+=net
 }
 const q={pv,imported,lunar:local}
 if(!w.health&&!w.lines?.length&&!w.yards?.length&&!w.maintenance?.active&&!w.crew?.eva?.task&&
   !w.park.units.some(t=>t.plantDust)){
  const rows=w.park.units.map(t=>({id:t.id,cell:t.cell,metres:t.metres,dose:t.pvDose,cycles:t.pvCycles,
   damage:t.damage,key:'tower'+t.id,when:w.policy?.['tower'+t.id]?.when}))
  meterCache.set(light,{...q,rows,damage:w.damage,local:w.lunarOnly,eta:a.pv,aging:a.aging,day:!!sun.vis})
 }
 return q
}
export function rates(w,sun=w.sun,temp=w.temp,half=0,sources){
 const {n,units,parts,faces}=layout(w)
 const loads=[],mirrors=[],tracking={},pass={}
 let pv={}
 let film=0,solarHeat=0,panels=0,lunar=0,earthPark=0
 const clear=c=>(1-(c?.damage||0))*Math.exp(-(c?.plantDust?.[0]||0))
 const net=w.lunarOnly?0:1-(w.damage||0)
 for(const c of faces){
  if(c.k==='film'){
   const kw=!w.lunarOnly&&operational(w,'cell'+c.id)?P.filmPower({vis:1},sunFactor(w,c,sun),c.plantDust)*(1-(c.damage||0)):0
   film+=kw
   sources?.push({kind:c.k,id:c.id,kw:kw*net})
  }
  if(c.k==='solar'){
   const factor=w.lunarOnly?0:clear(c)*trackingLight(w,c,sun,undefined,pass)*efficiency(w,'cell'+c.id)
   panels+=factor
   sources?.push({kind:c.k,id:c.id,kw:factor*specs.solar.area*P.panel({vis:1})*net})
  }
  if(c.k==='reactor')sources?.push({kind:c.k,id:c.id,kw:w.realism?.remote||w.onboardOff?0:-specs.reactor.kw*net})
  if(c.k==='pv'){
   pv[c.id]=lunarPanel(w,c,sun,pass)
   lunar+=pv[c.id].net
  }
 }
 for(const t of w.winter?.towers||[])if(t.ready){
  pv[t.id]=lunarPanel(w,t,sun,pass)
  lunar+=pv[t.id].net
 }
 if(w.park?.units.some(t=>t.ready)){
  const park=parkMeters(w,sun,parkLights(w,sun))
  if(!lunar&&!Object.keys(pv).length)pv=park.pv
  else Object.assign(pv,park.pv)
  lunar+=park.lunar;earthPark=park.imported
 }
 const capacity=rejection(w,sun,temp)
 // The onboard set occupies the service array bay in Intro. A packaged
 // remote reactor is cargo until the collector commissions it.
 const e=w.equipment,remote=w.realism?.remote
 const fission=remote&&e.reactor?reactorOutput(w.fission,sun,temp,w):null
 // Opening the imported generator breakers does not shut down the
 // fission source. Its dose persists, with no current through the reel.
 if(w.lunarOnly&&fission)Object.assign(fission,{amps:0,loss:0,net:0})
 const service=w.lunarOnly||w.serviceIsolated?0:e.reactor&&!remote?(w.onboardOff?0:PLANT.firm):PLANT.base*trackingLight(w,null,sun,0,pass)*clear(w.arrays?.[0])*efficiency(w,'solar0')
 sources?.push({kind:e.reactor&&!remote?'onboard':'service',kw:service*net})
 for(let i=1;i<=e.solar;i++){
  const factor=w.lunarOnly?0:clear(w.arrays?.[i])*trackingLight(w,null,sun,i,pass)*efficiency(w,'solar'+i)
  panels+=factor
  sources?.push({kind:'array',id:i,kw:factor*specs.solar.area*P.panel({vis:1})*net})
 }
 const cores=survival(w.coreDose)*efficiency(w,'core'),compute=survival(w.rackDose)*efficiency(w,'rack')
 let cap=e.battery*PLANT.store+(n.battery||0)*specs.battery.kwh*cores
 let {blocks,saved,heat,insulated}=thermal(w,sun,temp,half,n.insulation||0,!!n.block)
 const hold=w.crew?.holdUntil>w.t
 const load=(id,kind,kw)=>{
  const policy=w.policy?.[id]||defaultRule
  const held=hold&&(kits.includes(kind)||kind==='mill'||!!machineSpecs[kind])
  const enabled=!held&&onShift(id,sun,hold,policy)&&!(w.maintenance?.active?.target===id&&w.maintenance.active.phase==='work'&&id.startsWith('cell'))
  const l={id,kind,kw:enabled?kw:0,rank:policy.rank,enabled}
  loads.push(l)
  return l
 }
 const lamps=w.lights?.base??true
 const base=load('base','base',PLANT.base-(lamps?0:LAMP_WATTS.base/1000))
 const thermostat=w.metal?.thermostat
 const heater=load('heater','heater',thermostat&&!thermostat.closed?0:heat)
 if(thermostat){
  if(!thermostat.closed)heater.enabled=false
  load('holdCoil','holdCoil',thermostat.pending?relaySpec(thermostat.part,thermostat.serial).joules*.03:0)
 }
 const field=managed(w)&&load('field','field',cardKW*controllers(w))
 const yards=liveYards(w).map(y=>yardRates(w,y,sun,temp,half,load,pv,clear))
 for(const a of yards){
  cap+=a.kwh*cores
  blocks=blocks.concat(a.blocks);saved+=a.saved;insulated+=a.insulated
 }
 const habitat=habitatLoad(w,load)
 sitePower(w,load)
 let feeders
 if(w.lines?.length){
  const tie=gridRates(w,pv,fission,load)
  feeders=tie.feeders
  lunar+=tie.delta-(tie.imported||0);earthPark+=tie.imported||0
  lineLoads(w,load)
 }
 // Plants on the outdoor ground come over their own 3 kV cables.
 const nuclear=w.heavy?.length?nuclearRates(w,sun,temp):null
 if(nuclear?.length)nuclearLoads(nuclear,load)
 const fusion=w.heavy?.length?fusionPower(w):null
 let gen=w.lunarOnly?lunar:(1-(w.damage||0))*(service+(fission?.net||0)+
  (remote||w.onboardOff?0:(n.reactor||0)*-specs.reactor.kw)+panels*specs.solar.area*P.panel({vis:1})+film)+lunar+earthPark
 if(nuclear&&!w.lunarOnly)for(const q of [...nuclear,...fusion])gen+=q.kw
 const industry=industryLoads(w,sun,load,base)
 const metal=metalLoad(w,load,base)
 if(w.mapping)mappingLoads(w,load)
 if(w.heavy?.length){
  shopLoads(w,load)
  heavyLoads(w,load)
  portWorksLoads(w,load)
  fusionLoads(w,load)
 }
 const factories=w.factories?.length?factoryLoads(w,load,base,temp):null
 const board=w.metal,coil=board?.interlock&&relayLoad(board,load)
 let regulated,branch
 if(board?.regulator?.target==='motor'&&metal?.power&&board.job.stage==='spin'){
  regulated=controlled(board,'motor',metal.power)
  branch=metal.l
  branch.kw+=regulated.kw-metal.power
  metal.power=regulated.out
  delete branch.pulse
 }
 if(industry.rack&&!operational(w,'rack'))industry.rack.kw=0
 serviceLoads(w,sun,load)
 if(w.driver)driverLoads(w,load)
 if(w.lineWork?.park&&w.lineWork.phase==='assemble'){
  const j=w.lineWork,t=w.park.units.find(t=>t.id===j.id),builder='builder'+j.who
  const live=scheduled(w,leadId(w))&&operational(w,leadId(w))&&scheduled(w,builder)&&operational(w,builder)
  const kw=live?.4+builderKW(w.metal.builders[j.who])+(t.phase==='fill'?parkCut(w,j.builderKg).watts/1000:0):0
  load('parkBuild','builder',kw+parkLoss(kw,t.length))
 }
 if(w.ryugu?.phase==='missed'||w.ryugu?.phase==='preparing'&&w.ryugu.route!=='earth'&&w.t<w.ryugu.start)load('expedition','expedition',.025)
 if(e.sieve)load('sieve','sieve',w.raw>0&&operational(w,'sieve')?PLANT.sieve:0)
 if(e.science)load('science','science',.05)
 const builder=w.jobs[0],moving=builder?.p>=1
 const work=w.maintenance?.active
 const car=[]
 for(let i=0;i<Math.floor(e.builder);i++){
  if(w.lost.includes(i)){car.push(null);continue}
  const id='builder'+i
  const busy=moving&&builder.who===i||w.driver?.shot?.phase==='load'&&w.driver.shot.who===i||work?.actor===id&&work.phase!=='print'||w.pilot?.kind==='builder'&&w.pilot.who===i
  const machine=w.metal?.builders?.[i]
  car.push(load(id,'builder',busy&&operational(w,id)?builderKW(machine):0))
 }
 const accessories=w.rovers.map(r=>auxiliaries(w,r))
 const rovers=w.rovers.map((r,i)=>load('rover'+i,'rover',roverDemand(w,r,accessories[i].aux,i===w.camera)))
 let charging=-1
 if(w.realism?.battery&&board?.regulator?.target==='charge'){
  charging=w.rovers.findIndex((r,i)=>rovers[i].enabled&&plugged(r)&&r.kwh<packCapacity(r))
  if(charging>=0){
   branch=rovers[charging]
   regulated=controlled(board,'charge',CHARGER)
   branch.kw+=regulated.kw-CHARGER
  }
 }
 const ready=!!(e.parts&&n.belt&&n.coil&&n.fab&&(!w.fieldControl&&!w.free||w.assembly||w.progress))
 const build=roverModel(w.roverSpec)
 const making=ready&&w.progress<1&&(w.progress>0||w.feed>=build.kit-1e-6&&w.spares>=build.parts)
 const wind=metal?.power&&w.metal.job?.stage==='wind'
 // Every installed part gets its own circuit. Only collect parallel
 // assembly groups for the steps which can actually use them.
 const lineParts=making&&base.enabled?parts.map(()=>[]):null
 let spindle
 for(let i=0;i<parts.length;i++)for(const {id,c} of parts[i]){
  const l=load(id,kits[i],0)
  if(c.machine){
   l.speed=machineSpeed(c.machine,temp);l.control=c.machine.watts/1000
   if(c.machine.relay&&(c.machine.relay.pending||!c.machine.relay.closed))l.interrupted=driveWatts(c.machine,0)/1000
  }
  if(wind&&i===1&&!spindle&&l.enabled)spindle=l
  if(lineParts)lineParts[i].push(l)
 }
 const sets=lineParts?Math.min(...lineParts.map(group=>group.length)):0,lines=[]
 let demand=0
 for(let i=0;i<sets;i++){
  const group=lineParts.map(parts=>parts[i])
  // The occupied spindle cannot also run its rover kit assembly line.
  if(group[1]!==spindle&&group.every(l=>l.enabled)){
   for(const l of group){l.kw=l.interrupted??(specs[l.kind].kw+(l.control||0));demand+=l.kw}
   lines.push(group)
  }
 }
 // The skid authorises the operation. Charge the shaft and controller
 // to the selected winder's circuit, sharing the door cooling loop.
 if(wind){
  metal.l.kw=metal.jacket
  delete metal.l.pulse
  if(spindle){
   spindle.kw=spindle.interrupted??(metal.power+(spindle.control||0))
   spindle.work=metal.power
   demand+=spindle.kw
   metal.helpers=[spindle]
  }
 }
 const assist={lMre:'melt',lCast:'cast',lEbm:'print',lLathe:'cut',lGlass:'vitrify',lFurnace:'sinter',lExtruder:'extrude',lArm:'service',lBench:'mount'}
 for(const {c,id} of units){
  const k=c.k
  if(machineSpecs[k]){
   const active=c.machine&&metal?.power&&assist[k]===w.metal.job?.stage
   const h=load(id,k,0)
   if(k==='lSieve'&&w.raw>0&&h.enabled&&c.machine){
    h.kw=driveWatts(c.machine,1000*specs[k].kw+c.machine.watts)/1000
    h.sort=machineSpeed(c.machine,temp)*specs[k].kw
   }
   if(active&&h.enabled){
    h.work=Math.min(specs[k].kw,metal.power)
    h.kw=driveWatts(c.machine,h.work*1000+c.machine.watts)/1000
    h.speed=machineSpeed(c.machine,temp)
    ;(metal.helpers??=[]).push(h)
   }
   continue
  }
  const local=k==='reflector',beam=local||k==='mirror'?mirrorBeam(w,c,sun):null
  const reflected=beam?beam.kw*(local?efficiency(w,id):1-(c.damage||0)):0
  const active=k==='mill'?w.raw>0:local?beam.incident>0&&operational(w,id)&&!folding(w,c):beam?reflected>0:base.enabled
  const l=load(id,k,active?specs[k].kw:0)
  if(beam&&l.kw){
   const ice=local&&c.aim==='ice'
   mirrors.push({id:c.id,l,ice,kw:ice?0:reflected,beam,local})
   if(!ice)solarHeat+=reflected*P.MIRROR.useful
  }
 }
 demand+=(industry.extractor?.kw||0)+(industry.rack?.kw||0)+(field?.kw||0)
 const cool=demand?P.clamp(capacity/demand):1
 if(cool!==1)for(const l of loads)if(l.kind==='extractor'||l.kind==='rack'||l.kind==='field'||kits.includes(l.kind)){
  l.kw*=cool
  if(l.work!=null)l.work*=cool
 }
 const burning=kilnBusy(w)||w.driver?.shot?.phase==='cask'
 const credit=Math.min(PLANT.print,solarHeat)
 const connected=!!(e.furnace&&burning&&operational(w,'furnace')&&(!board?.interlock||board.interlock.closed))
 const furnace=e.furnace?load('furnace','furnace',connected?PLANT.print-credit:0):{enabled:false,kw:0,fraction:0}
 const regulateHeat=connected&&furnace.enabled&&board?.regulator?.target==='furnace'
 const heatDemand=kw=>{
  if(!regulateHeat)return kw
  branch=furnace
  regulated=controlled(board,'furnace',kw)
  return regulated?.kw||0
 }
 if(regulateHeat)furnace.kw=heatDemand(furnace.kw)
 // What a yard cannot use itself comes home through its cable, and what it
 // lacks goes out the same way. Its share of the battery bank is charged
 // or drained through the cable too, and the loss is taken from the bus.
 if(yards.length){
  let surplus=gen
  for(const a of yards)surplus+=a.own+a.lunar
  for(const l of loads)surplus-=l.kw
  const buffered=!w.batteryIsolated&&cap&&(surplus>0?w.store<cap:w.store>0)
  for(const a of yards){
   const made=a.own+a.lunar,need=loads.reduce((s,l)=>a.ids.has(l.id)?s+l.kw:s,0)
   const kw=made-need-(buffered?surplus*a.kwh*cores/cap:0)
   const q=yardFlow(w,a.y,feeders,kw),lost=kw<0?q.sent+kw:kw-q.net
   Object.assign(a,{made,need,kw,lost})
   gen+=made-lost
   lunar+=made>0?a.lunar*Math.max(0,1-lost/made):0
   sources?.push({kind:'yard',id:a.y.id,kw:made-lost})
  }
  gen=Math.max(0,gen)
 }
 const winter=winterRates(w,load,loads,heater,gen,Math.max(0,capacity-demand),2*half)
 if(winter)gen+=winter.output
 if(sources){
  // gridRates has already replaced any connected source's original pair.
  if(remote&&e.reactor)sources.push({kind:'fission',kw:(fission?.net||0)*net})
  for(const c of w.cells)if(c.k==='pv')sources.push({kind:'pv',id:c.id,kw:pv[c.id].net})
  for(const t of w.winter?.towers||[])if(t.ready)sources.push({kind:'tower',id:t.id,kw:pv[t.id].net})
  for(const t of w.park?.units||[])if(t.ready)sources.push({kind:'park',id:t.id,kw:pv[t.id].net})
  for(const q of nuclear||[])sources.push({kind:'nuclear',id:q.id,kw:w.lunarOnly?0:q.kw})
  for(const q of fusion||[])sources.push({kind:'fusion',id:q.id,kw:w.lunarOnly?0:q.kw})
  if(e.rfc)sources.push({kind:'rfc',kw:winter?.output||0})
 }
 // Subtracting recovered heat and adding fuel power can leave a one-ulp
 // demand residual. A balanced converter must not flicker the radio.
 const winterDraw=winter&&gen?loads.reduce((s,l)=>s+l.kw,0):0
 if(winterDraw&&Math.abs(gen-winterDraw)<1e-12)gen=winterDraw
 const available=w.tip?0:gen+(w.batteryIsolated?0:Math.min(cap,w.store)*3600*30)
 allocate(loads,available)
 // A shed tracker cannot displace the furnace's electrical demand. With
 // fixed priorities, requesting more electrical heat never increases
 // tracker power. Solve for the first self-consistent request.
 const thermalCredit=()=>Math.min(PLANT.print,mirrors.reduce((s,m)=>s+m.kw*m.l.fraction*P.MIRROR.useful,0))
 if(connected&&furnace.enabled&&credit-thermalCredit()>1e-10){
  let lo=PLANT.print-credit,hi=PLANT.print
  for(let i=0;i<36;i++){
   const mid=(lo+hi)/2
   furnace.kw=heatDemand(mid)
   allocate(loads,available)
   if(mid+thermalCredit()<PLANT.print)lo=mid
   else hi=mid
  }
  furnace.kw=heatDemand(hi)
  allocate(loads,available)
 }
 // Only these three load groups are metered separately here. Accumulate
 // each in installation order, including the shed fraction of every load.
 let draw=0,sieve=0,mill=0,rack=0
 for(const l of loads){
  draw+=l.kw
  if(l.kind==='sieve')sieve+=l.kw*l.fraction
  else if(l.sort)mill+=l.sort*l.fraction
  else if(l.kind==='mill')mill+=l.kw*l.fraction
  else if(l.kind==='rack')rack+=l.kw*l.fraction
 }
 const powerShare=draw?Math.min(1,available/draw):1
 let received=0,iceBeam=0
 const optics={}
 for(const {id,l,kw,ice,beam,local} of mirrors){
  const duty=tracking[id]=l.fraction*(local?efficiency(w,l.id):1)
  if(ice)iceBeam+=beam.kw*duty
  else received+=kw*l.fraction
  if(local)optics[id]={incident:beam.incident*duty,reflected:beam.reflected*duty,
   absorbed:beam.absorbed*duty,spill:beam.spill*duty,kw:beam.kw*duty}
 }
 const direct=connected&&furnace.enabled?Math.min(PLANT.print-(regulateHeat?(regulated?.out||0):furnace.kw),received*P.MIRROR.useful):0
 if(regulated)regulated.fraction=branch.fraction
 const hot=regulateHeat?(regulated?.out||0)*furnace.fraction:furnace.kw*furnace.fraction
 const output=l=>l.kw*l.fraction
 // The radiator pump belongs to the base. Power spent on a stage that
 // outpaces its feed or cooling is still drawn, but does no useful work.
 const lineKw=lines.reduce((kw,group)=>kw+group.reduce((sum,l)=>sum+specs[l.kind].kw*cool,0)*
  Math.min(base.fraction,...group.map(l=>l.fraction*(l.speed??1))),0)
 const outputRates=industryRates(w,base,industry,cool)
 const control=fieldControl(w,field,cool,base,outputRates.earthMbps)
 if(control)outputRates.control=control
 const procedures=!control||control.running
 // Irradiated control electronics lose useful work at the same draw.
 outputRates.compute*=compute;outputRates.income*=compute
 if(!compute)outputRates.ai=0
 const online=advanced(w)
 if(!online)outputRates.ai=outputRates.compute=outputRates.income=outputRates.guestMbps=0
 // The circuit runs lamps and camera in the same powered part of each
 // tick. Average optical power includes duty cycle, sampling rate within
 // that window sees the instantaneous light. Count shedding only once.
 const lights=lightingBudget(lamps?base.fraction:0,rovers.map((l,i)=>{
  // Standby cuts traction and linked lamps. The receiver and thermostat
  // are upstream of that breaker. Use pack/PV for missing dock power.
  const r=w.rovers[i]
  const standby=!!(w.tip||r.coldBoard||!i&&w.aiAuto&&!outputRates.ai&&!docked(r))
  // At rest the normal accessory request already uses the sleep heater.
  const a=(standby||!l.enabled)&&(accessories[i].tool||r.remote||r.goal||r.v||r.w||r.ramp)?
   auxiliaries(w,r,true):accessories[i]
  const solar=roverSolar(w,r,sun)
  const supply=w.tip?0:roverSupply(w,r,l,a.aux,i===w.camera,standby,solar)
  const reserve=RECEIVER+a.heat
  const fallback=(w.tip||docked(r)||!l.enabled)?Math.min(1-supply,
   (r.kwh*3.6e6*30*DISCHARGE_EFF+solar-trackerWatts(vehicle(r),solar))/reserve):0
  const head=a.head*supply,work=a.work*supply
  const ice=iceBeam&&Math.max(Math.abs(r.x-NEAR_ICE.x),Math.abs(r.y-NEAR_ICE.y))<=Math.sqrt(ICE_AREA)/2?
   iceBeam*1000/(ICE_AREA*P.SOLAR):0
  return {head,work,supply,standby,solar,backup:reserve*fallback,heat:a.heat*(supply+fallback),
   loss:a.loss,surface:a.kelvin,cover:a.heatLoss,...(charging===i?{charger:regulated.out}:{}),
   aux:a.aux,speed:!vehicle(r).camera?.5:cameraRate(a.vis+ice,a.tool?a.work:a.head)}
 }))
 // Spin stand output goes to the skid. The converter has its own sink.
 const skid=regulated?.target==='motor'?{...metal,l:{...branch,kw:metal.jacket+metal.power}}:metal
 const parallel=factories?.map(factoryRates)
 if(parallel)for(const line of parallel)mill+=line.sieve
 return {...(parallel?{factories:parallel}:{}),...(coil?{coil}:{}),...(regulated?{regulated}:{}),hot,rejection:capacity,serviceKW:service*net,gen,cap,ready,fission,...(fusion?.length?{fusion}:{}),...(nuclear?.length?{nuclear}:{}),sieve:(sieve||0)*efficiency(w,'sieve')+(mill||0),
  ...outputRates,metal:metalRates(w,skid,base),rackDraw:rack||0,lineKw:procedures?lineKw*cores:0,cool,draw,grid:powerShare,loads,
  ...(habitat?{habitat:output(habitat)}:{}),
  lights,camera:online?lights.rovers[w.camera]?.supply||0:0,
  builder:moving?!procedures&&w.pilot?.kind!=='builder'?0:car[builder.who].fraction*cores*efficiency(w,'builder'+builder.who)*machineSpeed(w.metal?.builders?.[builder.who],temp):1,
  rovers:lights.rovers.map((a,i)=>control&&!control.rover&&w.offload.rover===i&&!w.rovers[i].remote&&w.rovers[i].service!=='maintenance'?0:
   a.supply*a.speed*(!i&&w.aiAuto?compute:1)*efficiency(w,rovers[i].id)*machineSpeed(w.rovers[i].machine,temp)),
  ...(winter?{winter}:{}),...(feeders?{feeders}:{}),...(yards.length?{yards}:{}),pv,lunar,optics,iceBeam,iceHeat:iceBeam*(1-P.SOIL.albedo),insulated,
  film,blocks,saved,tracking,received,direct,print:(direct+hot)*efficiency(w,'furnace')}
}
