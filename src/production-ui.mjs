// Read only the displayed state. For Earth observers this is the last station
// packet, including its own time, rather than the simulation under the clock.
import {builderLabel} from './builder-berths.mjs'
import {sidingStatus} from './build-plans.mjs'
import {metalFlow,metalStage} from './metal-ui.mjs'
import {factoryPanel} from './factory-ui.mjs'
import {growthPanel} from './growth-ui.mjs'
import {fold,overview} from './panel.mjs'
import {metalName,metalMass,recipes} from './metallurgy.mjs'
import {machineSpecs,role,vitamins} from './machines.mjs'
import {partKey,recipePart,partIcon} from './production-items.mjs'
import {icon,vehicleIcon} from './icons.mjs'
import {machineCondition} from './machine-ui.mjs'
import {E_SINTER,filmPower,panel,SOLAR,MIRROR,clamp} from './physics.mjs'
import {PLANT,kits,specs,rates} from './power.mjs'
import {sieveWork,assemblyWork,docked} from './realism.mjs'
import {roverModel,vehicle,capacity} from './rover.mjs'
import {available,efficiency} from './reliability.mjs'
import {digSeconds} from './timing.mjs'
import {cutMass} from './collector.mjs'
import {movingTool} from './machine-duty.mjs'
import {roverState} from './cockpit.mjs'
import {podJob} from './ryugu-pickup.mjs'
import {survival} from './reactor.mjs'
import {EXTRACT_KW,RACK_KW,oxygenCapacity,TANK_H2} from './industry.mjs'
import {sunFactor,trackingLight,mirrorBeam} from './solar.mjs'
import {itemName} from './manifest.mjs'
import {DIRECT_MBPS} from './radio.mjs'

// Keep the coverage audit tied to the shop's actual inventory and recipe
// tables. Dynamic machine bills can additionally draw any imported vitamin.
export const productionIconKeys=[...new Set([
 ...Object.keys(metalMass).map(partKey),...Object.keys(vitamins).map(partKey),
 ...Object.keys(recipes).map(k=>partKey(recipePart(k))),
 ...Object.values(recipes).flatMap(r=>[
  ...Object.keys(r.input||{}).map(partKey),...Object.keys(r.output||{}).map(partKey),
  ...r.machines.map(k=>'cargo:'+k)]),
 ...['raw','tailings','oxygen','hydrogen','water','ice','slag','spent'].map(partKey),
 ...['builder','rover','rails','feed','parts','spares','sieve','furnace','extractor','tank','rack',
  'reactor','science','battery','solar'].map(k=>'cargo:'+k),
 ...Object.keys(specs).map(k=>'kit:'+k)
])]

const formats=[]
function num(v,places=2){
 if(!Number.isFinite(v))return '—'
 const f=formats[places]??=new Intl.NumberFormat('en-US',{maximumFractionDigits:places})
 return f.format(v)
}
const kg=v=>num(v)+' kg'
const kw=v=>num(v,3)+' kW'
const pct=v=>v==null?'—':num(v*100,1)+'%'
const two=i=>String(i+1).padStart(2,'0')
const flow=v=>num(v,3)+' kg/h'
const sum=(arr,get)=>arr.reduce((a,b)=>a+get(b),0)
const delivered=l=>l?l.kw*l.fraction:0
const linePower=sum(kits,k=>specs[k].kw)

// This is the current useful work rate relative to rated throughput.
// Unrated equipment (e.g. a passive heat store) has no duty percentage.
export const perHour=(power,joules)=>power*3.6e6/joules
export const utilization=(work,rated)=>rated>0?clamp(work/rated):null

function report(w,{D,ja,name,stone,cargoTask},selected){
 const bus=rates(w),e=w.equipment,offline=!!w.tip
 const loads=new Map(bus.loads.map(l=>[l.id,l])),base=loads.get('base')
 const running=D('Running','稼働中'),idle=D('Awaiting job','指示待ち')
 const power=D('Insufficient power','電力不足'),shift=D('Off shift','時間割で停止')
 const heat=D('Cooling limit','放熱不足'),fault=D('Failure','故障')
 const link=D('Waiting for link','通信待ち'),missing=D('Not installed','未設置')
 const partsWait=D('Waiting for materials','材料待ち')
 const queued=(...cmds)=>w.radio?.queue.some(c=>cmds.includes(c.cmd))
 const sending=!!w.radio?.queue.length
 const failure=id=>{
  const h=w.health?.[id]
  return h?.stripped?D('Stripped','部品取り済み'):h?.failed?fault:
   h?.until>w.t?D('Radiation upset','放射線による誤動作'):!available(w,id)?D('In service','保守中'):''
 }
 const limit=id=>{
  const l=loads.get(id)
  return failure(id)||(l&&!l.enabled?shift:l?.kw&&l.fraction<1?power:'')
 }
 const pending=id=>!!w.radio?.queue.some(c=>c.cmd==='configure'&&c.args[0]===id)
 const rows=[]
 // All rows use the same units and state for both the panel and the inspector.
 function row(kind,id,title,input,output,speed,duty,reason,active=false,wait=false){
  const stopped=offline?D('Base tipped','基地転倒'):reason
  const state=stopped||running
  const tone=offline?'alert':!reason?'run':active?'run':reason===idle?'idle':'alert'
  const record={kind,id,title,input,output,speed:offline?'—':speed,duty:offline&&duty!=null?0:duty,state,tone,
   wait:wait?D('Command pending','通信待ちの指示あり'):''}
  rows.push(record)
  return record
 }
 const deck=(id,...values)=>row('equipment',id,itemName(id,ja),...values)
 const cells=k=>w.cells.filter(c=>!c.factory&&role(c.k)===k)
 const stages=[]
 function stage(title,key,stock,speed,reason,active){
  stages.push({title,key,stock,speed:offline?'—':speed,
   state:offline?D('Base tipped','基地転倒'):reason||running,active:!offline&&active})
 }

 // Excavation rates are averages during a digging stroke, not delivery
 // promises. A collector hauling cargo does not count as an ore source.
 let digging=0,load=0
 const vehicles=w.rovers.map((r,i)=>{
  const id='rover'+i,pack=!docked(r),model=vehicle(r)
  const blocked=r.stale?D('Last report · local link lost','通信断・前回の報告'):
   failure(id)||(!loads.get(id).enabled?shift:r.stalled?D('Route blocked','立ち往生'):
    pack&&r.kwh<=0?D('Battery empty','電池切れ'):
    !i&&w.aiAuto&&!bus.ai?w.radio?.local[0]===false?link:D('Waiting for rack','ラック待ち'):
    !bus.lights.rovers[i].supply?power:'')
  const service=r.service||r.serviced||r.grade
  const freight=r.freight||r.loading||r.installing||r.ramp||r.goal?.id===-4
  const tool=movingTool(r)||r.operation||r.cutDepth
  const busy=!r.waitDock&&!r.recharging&&(tool||r.dig||r.goal||r.v||r.w||r.unloading||service||freight||r.remote)
  const duty=busy&&!blocked?bus.rovers[i]*(1-(r.damage||0)):0
  // Direct cuts already include the effect of power on the ground speed.
  const amount=r.cutDepth&&!blocked?3600*cutMass(r.v,r.cutDepth,Infinity,1,model.width):
   r.dig?3600*duty/digSeconds(1,w,{load:r.load,spec:r.spec,machine:r.machine}):0
  digging+=amount
  if(!r.freight&&!r.service&&!r.tools)load+=r.load
  const expedition=cargoTask&&(podJob(r)!=null||r.service==='terminal'&&w.port?.work?.task==='ryugu')
  const activity=expedition?cargoTask(r):tool||r.sliding?roverState(w,r,i,D):r.recharging?D('Charging','充電中'):r.waitDock?D('Hopper occupied','ホッパー待ち'):
   r.unloading?D('Unloading','荷下ろし中'):r.dig?D('Excavating','掘削中'):
   service?D('Site work','現場作業'):freight?D('Handling freight','貨物取扱中'):
   r.goal?.id===-1?D('Returning','基地に戻っています'):busy?D('Driving','走行中'):r.load?D('Awaiting return','基地に戻る指示を待っています'):idle
  const wait=w.radio?.queue.some(c=>c.rover===i)
  const supply=num(r.kwh??capacity(r),3)+' / '+capacity(r)+' kWh · '+D('Solar ','発電 ')+num(bus.lights.rovers[i].solar,1)+' W'+
   (delivered(loads.get(id))?' · '+D('Dock ','ドック ')+kw(delivered(loads.get(id))):'')
  return row('rover',i,(r.machine?metalName('lRover',ja):name('rover'))+' '+two(i),supply,
   (freight?D('Cargo ','貨物 '):D('Payload ','積載 '))+kg(r.load),
   r.dig||r.cutDepth?flow(amount):num(Math.abs(r.v),3)+' m/s',r.stale?null:duty,
   machineCondition(r.machine,D)||blocked||(!busy&&wait?link:activity),!!duty&&!r.waitDock,wait)
 })
 const firstBusy=vehicles.find(v=>v.tone==='run')||vehicles[0]
 stage(D('Mining','採掘'),'fleet',D('On board ','積載 ')+kg(load),flow(digging),
  digging?'':firstBusy?.state||D('No mining rover','採掘ローバーなし'),!!digging)

 const mills=cells('mill'),sieves=[]
 function screening(c){
  const id=c?'cell'+c.id:'sieve',rated=c?specs.mill.kw:PLANT.sieve
  const useful=delivered(loads.get(id))*efficiency(w,id)
  const feed=perHour(useful,sieveWork(w))*PLANT.yield
  const reason=limit(id)||(!w.raw?partsWait:useful<rated?D('Wear limits speed','摩耗で低速'):'')
  sieves.push(row(c?'cell':'equipment',c?c.id:'sieve',c?name('mill')+' #'+c.id:itemName('sieve',ja),
   D('Soil ','砂 ')+kg(w.raw)+' · '+kw(delivered(loads.get(id))),
   D('Sinter feed + coarse grains','焼結材と粗い粒'),D('Sinter feed ','焼結材 ')+flow(feed),utilization(useful,rated),reason,!!feed,pending(id)))
 }
 if(e.sieve)screening()
 mills.forEach(screening)
 const sieveOff=!bus.sieve&&sieves.length&&sieves.every(s=>s.state===shift)&&
  [e.sieve&&'sieve',...mills.map(c=>'cell'+c.id)].filter(Boolean).every(id=>w.policy[id]?.when==='off')
 stage(D('Sieve','ふるい'),e.sieve?'inspect:equipment:sieve':mills.length?'inspect:cell:'+mills[0].id:'earth',
  D('Soil ','砂 ')+kg(w.raw),D('Sinter feed ','焼結材 ')+flow(perHour(bus.sieve,sieveWork(w))*PLANT.yield),
  !sieves.length?missing:sieveOff?D('Power off','電源が切れています'):sieves.find(s=>s.tone==='alert')?.state,!!bus.sieve)

 const job=w.jobs.find(j=>j.p<1)
 const paving=w.port?.work?.phase==='print',repair=w.maintenance?.active?.phase==='print'
 const shell=w.driver?.shot?.phase==='cask'&&!job&&!paving&&!repair
 const firing=job||paving||repair||shell
 const product=job?(job.shape&&stone?stone.name(job.shape):name(job.k)):
  paving?D('Paving slabs','舗装板'):repair?D('Repair parts','保守部品'):shell?D('Cargo shell','射出する荷物の容器'):'—'
 const printRate=flow(perHour(bus.print,E_SINTER))
 const kilnReason=!e.furnace?missing:limit('furnace')||(!firing?queued('request')?link:!w.feed?partsWait:idle:
  !bus.print?power:efficiency(w,'furnace')<1?D('Wear limits speed','摩耗で低速'):'')
 if(e.furnace)deck('furnace',kw(delivered(loads.get('furnace')))+D(' + heat ',' ＋ 集光 ')+kw(bus.direct),
  product+(job?' · '+kg(job.cost)+' · '+pct(job.p):''),printRate,utilization(bus.print,PLANT.print),kilnReason,!!bus.print,
  pending('furnace')||queued('request'))
 stage(D('Sintering furnace','焼結炉'),e.furnace?'inspect:equipment:furnace':'earth',
  job?D('Batch ','焼成 ')+kg(job.cost):D('Sinter feed ','焼結材 ')+kg(w.feed),printRate,kilnReason,!!bus.print)

 // power.rates pairs conveyors, winders and works in cell order. Display
 // the same shared bottleneck without counting one line as three products.
 const groups=kits.map(cells),sets=Math.min(...groups.map(g=>g.length))
 const {kit,parts}=roverModel(w.roverSpec)
 const lineReason=!e.parts?D('No workshop kit','工場予備品なし'):
  !sets?name(kits.find((k,i)=>!groups[i].length))+D(' missing','が必要'):
  w.progress===1||w.metal.ready?.id==='lRover'||w.factories?.some(f=>f.metal.ready?.id==='lRover')?D('Exit blocked','搬出口待ち'):
  w.free&&!w.assembly?queued('assemble')?link:D('No order','増車予約なし'):
  !w.progress&&w.feed<kit-1e-6?D('Sinter feed short ','焼結材不足 ')+kg(kit-w.feed):
  !w.progress&&w.spares<parts?D('Parts short ','部品不足 ')+kg(parts-w.spares):
  limit('base')||failure('core')||(bus.cool<1?heat:'')
 const assemblyRate=p=>num(perHour(p,assemblyWork(w,kit)),3)+D(' units/h',' 台/h')
 const recipe=D('Sinter feed ','焼結材 ')+kg(kit)+D(' + parts ',' ＋ 部品 ')+kg(parts)
 const lineRows=[]
 for(let i=0;i<Math.max(...groups.map(g=>g.length));i++){
  const group=groups.map(g=>g[i]).filter(Boolean),circuits=group.map(c=>loads.get('cell'+c.id))
  const complete=group.length===kits.length
  const wind=circuits.some(l=>l.work!=null)
  const work=complete&&!wind&&circuits.every(l=>l.kw)?
   linePower*bus.cool*Math.min(base.fraction,...circuits.map(l=>l.fraction*(l.speed??1)))*survival(w.coreDose)*efficiency(w,'core'):0
  const reason=!complete?D('Incomplete line','ライン未完成'):wind?D('Winder in use','巻線機使用中'):
   group.map(c=>machineCondition(c.machine,D)).find(Boolean)||lineReason||circuits.map(l=>limit(l.id)).find(Boolean)
  for(const c of group){
   const id='cell'+c.id
   if(loads.get(id).work!=null){
    const draw=delivered(loads.get(id))
    lineRows.push(row('cell',c.id,name(c.k)+' #'+c.id,kw(draw),metalName('winding',ja),pct(w.metal.job.p),utilization(bus.metal?.use||0,specs[c.k].kw),
     machineCondition(c.machine,D)||limit(id)||limit('metal')||(!draw?idle:metalStage(w.metal.job,D)),!!draw,pending(id)))
    continue
   }
   lineRows.push(row('cell',c.id,name(c.k)+' #'+c.id,kw(delivered(loads.get(id)))+' · '+recipe,
    D('Line ','ライン ')+two(i)+' · '+name('rover'),assemblyRate(work),utilization(work,linePower),reason,!!work,
    pending(id)||queued('assemble')))
  }
 }
 stage(D('Assembly','組立'),'ops',name('rover')+' '+pct(w.progress),assemblyRate(bus.lineKw),
  lineReason||lineRows.find(r=>r.tone==='alert')?.state,!!bus.lineKw)

 const workers=[]
 for(let i=0;i<e.builder;i++){
  if(w.lost.includes(i))continue
  const id='builder'+i,j=w.jobs.find(q=>q.who===i),l=loads.get(id)
  const servicing=w.maintenance?.active?.actor===id&&w.maintenance.active.phase!=='print'
  const reason=limit(id)||failure('core')||(servicing?D('Servicing','保守作業中'):!j?queued('request')?link:idle:
   j.stuck?j.phase==='lock'?D('Tenon jam','ほぞ詰まり'):D('Rail blocked','レール停止'):
   j.p<1?D('Waiting for furnace','焼結待ち'):j!==w.jobs[0]?D('Rail occupied','先行機待ち'):'')
  const duty=servicing?l.fraction*efficiency(w,id):j?.p>=1&&j===w.jobs[0]&&!j.stuck?bus.builder:0
  const phase=j?.phase==='back'?D('Returning','帰還中'):j?.phase==='lock'?D('Fastening','締結中'):
   j?.phase==='grip'?D('Gripping','把持中'):sidingStatus(j,D)||D('Transporting','運搬中')
  const lunar=w.metal.builders?.[i]
  workers.push(row('builder',i,(lunar?metalName('lBuilder',ja)+' ':D('Builder ','結合ロボット '))+builderLabel(i),kw(delivered(l)),
   !j?'—':j.salvage?D('Recovery','回収'):name(j.k)+' #'+j.id,
   num(j?Math.abs(j.v)*duty:0,3)+' m/s',duty,machineCondition(lunar,D)||reason||phase,!!duty,pending(id)||queued('request')))
 }
 const lead=workers.find(j=>j.id===w.jobs[0]?.who)||workers[0]
 stage(D('Construction','建設'),w.cells.length?'m:build':'earth',
  D('Jobs ','作業 ')+w.jobs.length+D('',' 件'),lead?.speed||'—',lead?.state||D('No builder','結合ロボットなし'),lead?.tone==='run')

 if(e.extractor){
  const a=bus.input,stock=a.ice?a.melt?w.ice:w.water:w.tailings
  const reason=limit('extractor')||limit('base')||(!e.tank?D('Tank missing','タンクなし'):
   !stock?partsWait:!a.kg?D('Tank full','満槽'):bus.cool<1?heat:'')
  const material=a.ice?a.melt?D('Ice','氷'):D('Water','水'):D('Coarse grains','粗い粒')
  const output=perHour(bus.extractor,a.energy)
  deck('extractor',material+' '+kg(stock)+' · '+kw(delivered(loads.get('extractor'))),
   a.melt?D('Water','水'):a.ice?'O₂ + H₂':D('O₂ + slag','O₂ ＋ スラグ'),
   a.melt?flow(output):'O₂ '+flow(output*a.oxygen),utilization(bus.extractor,EXTRACT_KW),reason,!!output,pending('extractor')||queued('ice'))
 }
 if(e.rack){
  const reason=limit('rack')||limit('base')||limit('radio')||(!w.sun.vis?D('Sales closed at night','夜間は販売停止'):
   !bus.link?link:bus.cool<1?heat:!bus.compute?D('Bandwidth reserved','帯域使用中'):'')
  deck('rack',kw(bus.rackDraw)+' · '+num(bus.link)+' Mbps',D('Billable ','販売 ')+kw(bus.compute),
   num(bus.income*3600,7)+' Cr/h',utilization(bus.compute,RACK_KW),reason,!!bus.compute,pending('rack'))
 }
 const m=w.metal
 for(const id of ['mre','extruder','ebm','lathe','glassworks','coater'])if(e[id]){
  const j=m.job,stage=j?.stage
  const station=['weave','vitrify','form','draw','anneal','cool'].includes(stage)||j?.id==='nozzle'?'glassworks':
   ['refine','coat'].includes(stage)||stage==='mount'&&['pv','sailPV','reflector'].includes(j.id)||j?.id==='dose'||j?.id==='crucible'?'coater':
   ({extrude:'extruder',print:'ebm',cut:'lathe'}[stage]||'mre')
  const active=stage&&stage!=='wind'&&id===station
  const main=Math.max(0,delivered(loads.get('metal'))-(bus.metal?.body||0)-(bus.metal?.reheat||0))
  const draw=active?main:0,heater=id==='mre'?bus.metal?.body||0:id==='glassworks'?bus.metal?.reheat||0:0
  const work=draw+heater,rate=stage==='print'&&id==='ebm'?flow(draw*2/3):kw(work)
  deck(id,kw(work),active?metalName(j.id,ja)+' · '+pct(j.p):'—',rate,utilization(work,id==='mre'||id==='glassworks'?8:id==='lathe'?1.5:3),
   limit('metal')||(active?m.paused?D('Paused','中断中'):!work?power:metalStage(j,D):heater?D('Keep hot','保温中'):idle),
   !!work,pending('metal')||queued('metal'))
 }
 for(const {id,k,machine,factory} of w.cells)if(machine&&machineSpecs[k]&&(factory||!kits.includes(role(k)))){
  const key='cell'+id,l=loads.get(key),draw=delivered(l)
  const job=factory?w.factories.find(f=>f.id===factory)?.metal.job:m.job
  const active=!!draw&&!!job,stop=machineCondition(machine,D)||limit(key)
  row('cell',id,metalName(k,ja)+' #'+id,kw(draw),active?metalName(job.id,ja):'—',
   active?pct(job.p):'—',utilization(draw,specs[k].kw+machine.watts/1000),
   stop||(active?metalStage(job,D):idle),active,pending(key))
 }
 const productionCount=rows.length
 if(e.tank)deck('tank','O₂ / H₂',kg(w.oxygen)+' / '+kg(w.hydrogen)+D(' · capacity ',' ・ 容量 ')+oxygenCapacity(w)+' / '+TANK_H2+' kg',
  '—',null,D('Stored','貯蔵中'),true)
 if(e.reactor){
  const p=w.lunarOnly?0:w.realism.remote?bus.fission?.net||0:PLANT.firm
  const issue=w.lunarOnly?D('Disconnected','母線から切離中'):!w.realism.remote?'':!w.fission?D('In cargo','未搬出'):!w.fission.ready?D('Not connected','未接続'):
   !w.fission.running?D('Awaiting start','起動待ち'):''
  deck('reactor',D('Fission','核分裂'),D('Grid','系統'),kw(p),utilization(p,PLANT.firm),issue,!!p,queued('reactor'))
 }
 if(e.science){
  const l=loads.get('science'),on=l.enabled&&l.fraction===1
  deck('science',kw(delivered(l)),D('Spectra ','分光観測 ')+num(w.impacts.filter(h=>h.observation?.layers?.length).length)+D(' records',' 件'),'—',
   Number(on),limit('science')||D('Ready','観測待機'),on,pending('science'))
 }
 const pipes=bus.loads.filter(l=>kits.includes(role(l.kind))||l.kind==='extractor'||l.kind==='rack')
 const thermal=sum(pipes,delivered)
 row('equipment','radiator',D('Door radiators','扉の放熱板'),D('Load ','負荷 ')+kw(thermal),D('Capacity','放熱能力'),
  kw(bus.rejection),utilization(thermal,bus.rejection),failure('radiator')||limit('base')||
   (bus.cool<1?heat:thermal?'':D('No heat load','排熱負荷なし')),!!thermal)
 if(w.radio||loads.has('radio')){
  const channel=w.radio?.mbps??bus.link
  row('equipment','radio',D('Base radio','基地通信'),D('Base services','基地電源')+
   (loads.has('radio')?' + '+kw(delivered(loads.get('radio'))):''),D('Earth link','地球回線'),
   num(channel)+' Mbps',utilization(channel,DIRECT_MBPS),limit('base')||(!channel?link:''),!!channel,sending)
 }
 if(e.battery||cells('battery').length){
  const charge=bus.gen-bus.draw*bus.grid
  const speed=w.store>=bus.cap&&charge>0||w.store<=0&&charge<0?0:charge
  const bank=[D('Grid','系統'),num(w.store)+' / '+num(bus.cap)+' kWh',kw(speed),null,
   speed>0?D('Bank charging','系統充電'):speed<0?D('Bank discharging','系統放電'):idle,!!speed]
  if(e.battery)deck('battery',...bank)
  for(const c of cells('battery'))row('cell',c.id,name(c.k)+' #'+c.id,...bank)
 }
 function generator(kind,id,title,watts,maximum,issue){
  const net=w.lunarOnly?0:watts*(1-(w.damage||0))
  if(w.lunarOnly)issue=D('Disconnected','母線から切離中')
  row(kind,id,title,D('Sunlight','日射'),D('Grid','系統'),kw(net),utilization(net,maximum),
   issue||(!net?D('No direct sun','直射なし'):''),!!net)
 }
 const rated=specs.solar.area*panel({vis:1})
 const output=(c,slot)=>{
  const panel=c||w.arrays?.[slot],id=c?'cell'+c.id:'solar'+slot
  return (slot===0?PLANT.base:rated)*trackingLight(w,c,w.sun,slot)*efficiency(w,id)*
   (1-(panel?.damage||0))*Math.exp(-(panel?.plantDust?.[0]||0))
 }
 if(w.realism.remote||!e.reactor)generator('equipment','solar0',D('Service array','昼間電源'),output(null,0),PLANT.base,failure('solar0'))
 if(e.solar&&selected==='solar'){
  const slots=Array.from({length:e.solar},(_,i)=>i+1)
  generator('equipment','solar',itemName('solar',ja),sum(slots,i=>output(null,i)),rated*e.solar,
   slots.map(i=>failure('solar'+i)).find(Boolean))
 }else for(let i=1;i<=e.solar;i++)
  generator('equipment','solar'+i,itemName('solar',ja)+' '+two(i-1),output(null,i),rated,failure('solar'+i))
 for(const c of w.cells){
  if(selected!=null&&selected!==c.id)continue
  const id='cell'+c.id,title=name(c.k)+' #'+c.id
  if(c.k==='solar')generator('cell',c.id,title,output(c),rated,failure(id))
  else if(c.k==='film')generator('cell',c.id,title,available(w,id)?
   filmPower({vis:1},sunFactor(w,c),c.plantDust)*(1-(c.damage||0)):0,filmPower({vis:1},1),failure(id))
  else if(c.k==='reactor')row('cell',c.id,title,D('Fission','核分裂'),D('Grid','系統'),kw(w.lunarOnly?0:-specs.reactor.kw),w.lunarOnly?0:1,w.lunarOnly?D('Disconnected','母線から切離中'):'')
  else if(c.k==='pv'){
   const p=bus.pv[c.id]
   row('cell',c.id,title,D('Sunlight ','日射 ')+pct(p.light),D('Grid · η ','母線・効率 ')+pct(p.efficiency),
    kw(p.net),utilization(p.net,SOLAR*specs.pv.area*.045/1000),limit(id)||(!p.net?D('No output','発電なし'):''),!!p.net,pending(id))
  }else if(c.k==='reflector'){
   const output=bus.optics[c.id]?.kw||0
   row('cell',c.id,title,kw(delivered(loads.get(id)))+D(' + sun',' ＋ 日射'),c.aim==='ice'?D('Ice site','採氷地点'):D('Sintering','焼結炉'),
    kw(output),utilization(output,SOLAR*MIRROR.area*.82/1000),limit(id)||(!output?D('No optical path','光路なし'):''),!!output,pending(id))
  }else if(c.k==='insulation')row('cell',c.id,title,D('Passive','受動'),D('Heat saved','保温低減'),kw(bus.insulated/cells(c.k).length/1000),null,D('Insulating','断熱中'),true)
  else if(c.k==='mirror'){
   const beam=mirrorBeam(w,c).kw*(1-(c.damage||0))*(bus.tracking[c.id]||0)
   row('cell',c.id,title,kw(delivered(loads.get(id)))+D(' + sun',' ＋ 日射'),D('Reflected heat','集光熱'),
    kw(beam),utilization(beam,SOLAR*MIRROR.area*MIRROR.reflectance/1000),limit(id)||(!beam?D('No optical path','光路なし'):''),
    !!beam,pending(id))
  }else if(c.k==='block'){
   const change=bus.blocks.find(b=>b.id===c.id)
   row('cell',c.id,title,D('Sunlight','日射'),num(c.kelvin)+' K',num(change.slope*3600)+' K/h',null,D('Passive heat','受動蓄熱'),true)
  }
 }
 return {stages,rows,productionCount,bus,sending}
}

function status(r){
 const mark=r.tone==='run'?'▶ ':r.tone==='alert'?'! ':'○ '
 return '<span class="prod-state '+r.tone+'">'+mark+r.state+'</span>'+
  (r.wait?'<small class="prod-pending">'+r.wait+'</small>':'')
}
function meter(value){
 if(value==null)return '—'
 return '<span class="prod-meter"><i><i style="width:'+value*100+'%"></i></i>'+pct(value)+'</span>'
}
function values(r,D){
 return [[D('Input','入力'),r.input],[D('Output','出力'),r.output],[D('Rate','速度'),r.speed],
  [D('Utilization','稼働率'),meter(r.duty)],[D('Status','状態'),status(r)]]
}
function fields(r,D){
 return values(r,D).map(([key,value])=>'<div><small>'+key+'</small><div>'+value+'</div></div>').join('')
}
const reportNote=(w,{D,elapsed})=>w.realism.earthOnly?
 D('Station report ','基地報告 ')+elapsed(w.t)+D(' · estimates from received data',' 時点・受信データから推定'):
 D('Snapshot ','現在 ')+elapsed(w.t)

export function machine(w,kind,id,ui){
 if(!['cell','rover','builder','equipment'].includes(kind))return ''
 const {D}=ui
 const r=report(w,ui,kind==='cell'?Number(id):id).rows.find(v=>v.kind===kind&&String(v.id)===String(id))
 if(!r)return ''
 return '<section class="prod-detail"><small>'+reportNote(w,ui)+'</small>'+fields(r,D)+
  '<small>'+D('Instantaneous rate vs. rated capacity.','稼働率は定格に対する瞬時値。')+'</small></section>'
}

import {network} from './line-ui.mjs'
function machinePicture(w,machines,{kind,id,title}){
 if(kind==='rover'||kind==='builder')return vehicleIcon(w,kind,id,title)
 if(kind==='cell'){
  const k=machines.get(id)
  return k?icon('kit:'+k,title):''
 }
 if(id==='radio')return '' // The telemetry line is the link, not a separate relay mast.
 return icon(id==='radiator'?'metal:radiator':'cargo:'+(id.startsWith('solar')?'solar':id),title)
}

export function production(w,ui){
 const {D,button}=ui
 const {stages,rows,productionCount,bus,sending}=report(w,ui)
 const lead=w.rovers.findIndex(r=>vehicle(r).width)
 const machines=new Map(w.cells.map(c=>[c.id,c.k]))
 const mill=!w.equipment.sieve&&w.cells.some(c=>c.k==='mill')
 const rover=icon('cargo:rover',ui.name('rover'),w.roverSpec)
 const pictures=[lead<0?icon('cargo:rover',ui.name('rover')):vehicleIcon(w,'rover',lead,ui.name('rover')),
  mill?icon('kit:mill',ui.name('mill')):icon('cargo:sieve',itemName('sieve',ui.ja)),
  icon('cargo:furnace',itemName('furnace',ui.ja)),rover,vehicleIcon(w,'builder',w.jobs[0]?.who??0,itemName('builder',ui.ja))]
 const needed=[lead<0&&'rover',!mill&&!w.equipment.sieve&&'sieve',!w.equipment.furnace&&'furnace',
  !w.equipment.parts&&'parts',!w.equipment.builder&&'builder']
 const step=(s,i)=>{
  const need=needed[i],state=need?(i===0&&w.rovers.length?D('No digging bucket','掘削用バケットなし'):s.state)+
   ' · '+itemName(need,ui.ja)+D(' from Earth ›','を地球から補給 ›'):s.state
  return button(need?'item:'+need:s.key,'<span>'+pictures[i]+'<span>'+s.title+'</span></span><strong>'+s.stock+
   '</strong><span>'+s.speed+'</span><span class="prod-state '+(s.active?'run':'idle')+'">'+
   (s.active?'▶ ':'○ ')+state+'</span>',s.active?'prod-step active':'prod-step')
 }
 const stock=(label,value,id)=>'<span>'+(id?partIcon(id,label):'')+label+' <b>'+value+'</b></span>'
 const feed=D('Sinter feed','焼結材'),coarse=D('Coarse grains','粗い粒'),parts=D('Parts','交換部品')
 const soil=w.tip?0:perHour(bus.sieve,sieveWork(w)),model=roverModel(w.roverSpec)
 const split='<div class="prod-stock prod-split">'+stock(D('Soil','砂'),flow(soil),'raw')+' → '+
  stock(feed,flow(soil*PLANT.yield),'feed')+' + '+stock(coarse,flow(soil*(1-PLANT.yield)),'tailings')+'</div>'
 const missing=kits.filter(k=>!w.cells.some(c=>!c.factory&&role(c.k)===k))
 const assembly='<div class="prod-stock prod-split">'+stock(feed,kg(model.kit),'feed')+' + '+
  stock(parts,kg(model.parts),'spares')+' → <span>'+rover+ui.name('rover')+' × 1</span></div>'+
  (missing.length?'<div class="prod-tools"><small>'+D('Build the missing equipment','未設置の設備を建設')+'</small><div>'+
   missing.map(k=>button('category:production',icon('kit:'+k,ui.name(k))+ui.name(k)+' ›')).join('')+'</div></div>':'')
 const table=list=>{
  if(!list.length)return ''
  const label=D('Machine','設備')
  const header=[label,...values(list[0],D).map(a=>a[0])].map(t=>'<b>'+t+'</b>').join('')
  return '<div class="prod-list"><div class="prod-head">'+header+'</div>'+list.map(r=>{
   const key='inspect:'+r.kind+':'+r.id
   return '<div class="prod-row">'+button(key,machinePicture(w,machines,r)+r.title+' ›')+fields(r,D)+'</div>'
  }).join('')+'</div>'
 }
 const extra=rows.slice(productionCount)
 const control=fold('processes',D('Process materials, make machines & run experiments','材料の加工・機械の製造と実験ノート'),
  '<div class="prod-tools">'+
  '<div>'+button('metals:0',D('Metals','金属加工'))+button('metals:5',D('Glass & fibre','ガラス・繊維'))+button('metals:7',D('Vacuum coating','真空蒸着'))+
  button('metals:8',D('Drives','モーター'))+button('metals:9',D('Triodes','三極管'))+button('metals:10',D('Machines','機械組立'))+button('metals:11',D('Replication','工場複製'))+
   button('metals:12',D('Sensors & relays','検出・継電器'))+button('metals:13',D('Core control','コア制御'))+button('metals:14',D('Magnetic power','磁気増幅'))+button('notebook:lvdt',D('Experiment notes','実験ノート'))+
  button('luna',D('Wave plate lab','波で判定する板の実験室'))+
  button('power',D('Power','電力'))+button('schedule',D('Shifts','時間割'))+
  (w.health?button('station:health',D('Service','保守')):'')+button('industry',D('Oxygen & computing','酸素と計算資源'))+'</div></div>')
 const current=w.metal.job
 return '<section class="production">'+
  '<small>'+reportNote(w,ui)+(sending?D(' · commands pending',' ・ 通信待ちの指示あり'):'')+'</small>'+
  '<div class="prod-stages">'+stages.slice(0,3).map(step).join('')+'</div>'+split+
  overview(D('Assembly','組立')+' ・ '+stages[3].state+'　'+D('Construction','建設')+' ・ '+stages[4].state+
   (current?'<small>'+partIcon(recipePart(current.id),metalName(current.id,ui.ja))+metalName(current.id,ui.ja)+' ・ '+metalStage(current,D)+' '+pct(current.p)+'</small>':''))+
  '<div class="prod-fork">'+D('The sieve sorts soil from the hopper. The furnace fires the fine grains into parts. A builder carries and attaches them.',
   'ホッパーの砂をふるいにかけ、細かい粒を焼結材にします。焼結炉で部材を焼くと、結合ロボットが運んで取り付けます。')+'</div>'+
  factoryPanel(w,bus,ui)+growthPanel(w,bus,ui)+
  fold('factory',D('Assembly, construction & stock','組立・建設と在庫'),'<div class="prod-stages">'+stages.slice(3).map((s,i)=>step(s,i+3)).join('')+'</div>'+
  assembly+button('assemblyDesign',D('Configure a rover for assembly','月で組み立てるローバーの構成'),'',!!w.progress)+
  '<div class="prod-stock">'+stock(feed,kg(w.feed),'feed')+stock(D('Imported sinter feed','うち輸入'),kg(w.packedFeed))+
  stock(parts,kg(w.spares),'spares')+stock(coarse,kg(w.tailings),'tailings')+
  stock(D('Cooling','放熱上限'),pct(bus.cool))+stock(D('Lunar power','月で作った太陽電池の発電'),kw(bus.lunar))+stock(D('Ice site','採氷地点'),kw(bus.iceBeam))+'</div>'+
  '<div class="prod-fork">'+D('Sinter feed splits between the furnace and the assembly line. Builders carry fired parts to the grid.',
   'ふるいを通った焼結材は、焼結炉と組立ラインで共用します。焼き上がった部材は結合ロボットが建設場所へ運びます。')+'</div>')+control+
  fold('rates',D('Machine rates & transport network','機械ごとの処理量と輸送網'),table(rows.slice(0,productionCount))+network(w,ui,false,bus)+
   '<small>'+D('Hourly rates assume steady conditions. Line output is shared across its machines.','毎時の速度は現状が続く場合の目安です。同じ組立ラインの機器は生産量を共有します。')+'</small>')+
  fold('metal',D('Manufacturing orders and stock','製造の指示と材料の在庫'),metalFlow(w,bus,ui))+
  (extra.length?'<details class="panelFold"><summary>'+D('Generation, storage & instruments','発電・保管・観測')+' · '+extra.length+D(' devices',' 台')+'</summary>'+
   table(extra)+'<small>'+D('Batteries share a single bank. Entries show total stored energy, capacity and net charge rate.',
   '蓄電池の数値は全台共通。系統全体の蓄電量、容量、充放電速度です。')+'</small></details>':'')+'</section>'
}

// Keep the newest sample even at 1×. Replace it until the prior sample is
// a full lunar-clock second behind. Never resample a missing packet.
const samples=240
// A second, session-local trace spans one Earth day even at 1×. Keep the
// first observation in each five-minute bin. Never reconstruct missing hours
// from a later save or from the unobserved simulation on the Moon.
const daily=new WeakMap()
export function powerHistory(series,t){
 const points=daily.get(series)||series
 return points.filter(p=>p.t>=t-86400&&p.t<t)
}
export function samplePower(series,w){
 if(!w||w.radio?.report)return
 const {t,gen,draw,grid:powerShare,store}=w
 if(![t,gen,draw,powerShare,store].every(Number.isFinite))return
 if(t<series.at(-1)?.t)series.length=0
 const point={t,gen,used:draw*powerShare,store}
 if(!series.length||!daily.has(series))daily.set(series,[])
 const history=daily.get(series)
 if(t===history.at(-1)?.t)history[history.length-1]=point
 else if(!history.length||Math.floor(t/300)>Math.floor(history.at(-1).t/300))history.push(point)
 while(history[0]?.t<t-86400)history.shift()
 if(t===series.at(-1)?.t||series.length>=2&&series.at(-1).t-series.at(-2).t<1)
  series[series.length-1]=point
 else series.push(point)
 if(series.length>samples)series.shift()
}

// Power and stored energy have different units and independent vertical
// scales. Their time coordinate is shared, including at accelerated speed.
export function powerChart(series,{D,elapsed}){
 const first=series[0],last=series.at(-1)
 const title=D('Power history','電力の推移')
 if(!last)return '<section class="prod-chart"><b>'+title+'</b><small>'+D('Awaiting data','報告待ち')+'</small></section>'
 const chart=(traces,unit)=>{
  const peak=Math.max(...series.flatMap(p=>traces.map(([id])=>p[id])))
  const lines=traces.map(([id,label])=>{
   const points=series.map(p=>[1000*(utilization(p.t-first.t,last.t-first.t)??0),100-100*(utilization(p[id],peak)??0)])
   return '<polyline class="prod-'+id+'" vector-effect="non-scaling-stroke" points="'+points.join(' ')+'"><title>'+
    label+' · '+num(last[id])+' '+unit+'</title></polyline>'
  }).join('')
  const keys=traces.map(([id,label])=>'<span><i class="prod-'+id+'"></i>'+label+' <b>'+num(last[id],3)+' '+unit+'</b></span>').join('')
  return '<div class="prod-legend">'+keys+'</div>'+
   '<div class="prod-plot"><div><small>'+num(peak,3)+'</small><small>'+unit+'</small><small>0</small></div>'+
   (series.length===1?'<small>'+D('Waiting for the next reading','次の記録を待っています')+'</small>':
    '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="'+title+' '+unit+'">'+lines+'</svg>')+'</div>'
 }
 return '<section class="prod-chart"><div><b>'+title+'</b><small>'+D('This session · sampled readings','このセッションの記録')+'</small></div>'+
  chart([['gen',D('Generation','発電')],['used',D('Consumption','実消費')]],'kW')+
  chart([['store',D('Stored','蓄電')]],'kWh')+
  '<div class="prod-axis"><small>'+elapsed(first.t)+'</small><small>'+elapsed(last.t)+'</small></div></section>'
}
