import {builderLabel} from './builder-berths.mjs'
import {leadIndex} from './site-lead.mjs'
import {sidingStatus} from './build-plans.mjs'
import {icon,vehicleIcon} from './icons.mjs'
import {itemName,items,tierName} from './manifest.mjs'
import {available} from './reliability.mjs'
import {packReadout,vehicleDetails,tripNote} from './rover-readout.mjs'
import {roverModel} from './rover.mjs'
import {dock} from './realism.mjs'
import {batteryMessage} from './control-voice.mjs'
import {slideLabel} from './slide-warning.mjs'
import {roverState} from './cockpit.mjs'
import {movingTool} from './machine-duty.mjs'
import {rates} from './power.mjs'
import {builderPoint,sockets,metalSockets} from './selection.mjs'
import {cell,roverInventory,plan as roverPath,tripEstimate} from './sim.mjs'
import {placed} from './yards.mjs'
import {contracts} from './contracts.mjs'
import {incidentLabel,jobLabel} from './station-panel.mjs'
import {machine} from './production-ui.mjs'
import {elementTab} from './elements-ui.mjs'
import {bench,billShortcut,demoDetails,demoId,machineCondition,exchangeLink} from './machine-ui.mjs'
import {metalName} from './metallurgy.mjs'
import {winterBays} from './winter-rig.mjs'
import {ground,ICE_BASIN} from './terrain.mjs'
import {groundObservation,routeKnown} from './atlas-route.mjs'
import {network,lineName,lineStatus,lineFocus} from './line-ui.mjs'
import {fold,actions,overview} from './panel.mjs'

const num=i=>String(i+1).padStart(2,'0')
const pos=o=>o&&Number.isFinite(o.x)?'X '+o.x.toFixed(1)+'　Y '+o.y.toFixed(1)+' m':'—'
const asset=(kind,id)=>kind==='equipment'?id:kind+id
// Display anchors from the hopper, furnace bed, deck sockets and radio model.
const deckPoints={
 sieve:{x:-2.7,y:-1.84,z:1.08},furnace:{x:-2.7,y:0,z:1.338},
 radio:{x:-.43,y:-2.7,z:1.75},science:{x:-1,y:-2.1,z:1.633},
 solar0:{x:-1.93,y:.86,z:1.13},solar1:{x:-4.43,y:1.32,z:1.91},solar2:{x:-7.55,y:1.32,z:1.91}
}
export function locate(w,{kind,id,x,y}){
 switch(kind){
  case 'line':return lineFocus(w.lines.find(l=>l.id===id))
  case 'park':
  case 'tower':{
   const t=(kind==='park'?w.park?.units:w.winter?.towers)?.find(item=>item.id===id)
   if(!t)return
   const z=t.baseZ??(w.realism?.earthOnly?0:ground(t.x,t.y,w))
   return {...t,z:z+(kind==='tower'?(t.height+1.94)/2:t.fallen?1:t.height/2)}
  }
  case 'equipment':
   if(demoId(id))return bench(id)
   if(id==='reactor'&&w.fission?.modules)return w.fission
   if(Object.hasOwn(metalSockets,id))return {x:metalSockets[id][0],y:-1.94,z:2.09}
   return Object.hasOwn(sockets,id)?{x:sockets[id],y:-1.43,z:1.295}:deckPoints[id]||winterBays.find(b=>b.id===id)
  case 'rover':return w.rovers[id]
  case 'cell':return placed(w,cell(w,id))
  case 'builder':return builderPoint(w,id)
  case 'site':return w.sites.find(a=>a.id===id)
  case 'lander':return w.landers[id]||w.order
  case 'fission':return w.fission
  case 'debris':return w.debris.find(d=>d.id===id)
  case 'port':return id==='supply'?{x,y}:w.port
  case 'ground':return {x,y}
 }
}
export function canAssign(w,i){
 const r=w.rovers[i]
 return !!r&&!w.tip&&available(w,'rover'+i)&&!r.remote&&!r.unloading&&!r.service&&!r.serviced&&!r.ramp&&!r.loading&&!r.installing&&r.goal?.id!==-4&&!r.freight&&!r.tipping&&!r.aligning&&w.teaching?.run?.i!==i
}
function vehicle(w,kind,i,ui,bus){
 const {D,name,cargoTask,onSupplyRun}=ui,r=w.rovers[i],id=kind+i,h=w.health?.[id],builder=kind==='builder'
 const job=w.jobs.find(j=>j.who===i)
 const lunar=builder?w.metal.builders?.[i]:r.machine
 const condition=machineCondition(lunar,D)
 const title=(lunar?D('Moon-made ','月で作った'):'')+(builder?D('Builder ','結合ロボット ')+builderLabel(i):name('rover')+' '+num(i))
 const idle=D('Idle','待機中')
 const park=builder&&w.lineWork?.park&&w.lineWork.who===i
 const state=h?.stripped?D('Stripped','部品取り済み'):h?.failed?D('Failure','故障'):w.tip?D('Offline','停止中'):
  w.maintenance?.active?.actor===id?jobLabel(w.maintenance.active,D):!builder&&r.damage>=1?D('Wrecked in a collision · needs repair','衝突で走行不能・車体の修理が必要'):condition?condition:!available(w,id)?D('Unavailable','使用不可'):
  park?D('Solar park ','太陽光発電所 ')+w.lineWork.id:
  builder?w.lineWork?.who===i?w.lineWork.replace?D('Repairing route','路線を修理中'):w.lineWork.strip?D('Taking up route','路線を撤去中'):D('Laying route','敷設中'):w.lost.includes(i)?D('Lost','脱落'):w.driver?.shot?.who===i?D('Loading the mass driver','マスドライバーに積み込み中'):!job?idle:
   (job.stuck?D('Stopped','停止'):job.p<1?D('Firing','焼結中'):job.phase==='back'?D('Returning','基地に戻っています'):sidingStatus(job,D)||D('Handling','施工中'))+' #'+job.id:
  r.stale?D('No signal','通信途絶'):r.remote?D('Under manual control','遠隔操縦中'):r.stalled?D('Stuck','立ち往生'):
  r.goal?.scan?D('Stopped at a rock. Scanning the ground.','岩の手前で止まり、まわりを測っています'):
  r.retreat||r.jumpIn!=null||r.kwh===0||r.sliding||movingTool(r)||r.operation||r.cutDepth?roverState(w,r,i,D):
  w.teaching?.run?.i===i?D('Repeating step ','くり返し中　操作 ')+w.teaching.run.pc:
  r.lowered&&!r.goal&&!r.v?D('Bucket down','バケットを下げて待機中'):
  onSupplyRun(r)?cargoTask(r):r.unloading?D('Unloading','荷下ろし'):r.grade?D('Grading','整地中'):r.dig?D('Digging #','掘削 #')+r.dig:
   r.goal?.id===-1?D('Returning','基地に戻っています'):r.goal||r.v||r.motor?roverState(w,r,i,D):r.recharging?D('Charging','充電中'):idle
 const battery=park?D('Site power via the construction cable.','工事用の電線で基地から給電。'):
  builder?D('Contacts on the rail supply power.','レールの接点から電気を受け取れます。'):
  packReadout(r,(bus||rates(w)).lights.rovers[i],D)
 const wear=h||lunar?Math.round(100*Math.max(h?.worst||0,lunar?.wear||0))+'%':D('Off','無効')
 const position=locate(w,{kind,id:i})
 const path=job?.phase==='fetch'?job.siding?.slice().reverse():job?.phase==='park'?job.siding:job?.path
 const route=builder?(path||[]).map(n=>'#'+n).join(' → '):r.goal?pos(r.goal):''
 const via=!builder&&r.path?.length?r.path.map(pos).join(' → '):''
 const details=via||builder&&route?'<details><summary>'+D('Path','経路')+'</summary>'+ (via||route)+'</details>':
  route&&w.realism.earthOnly?'<small>'+D('Only the destination was reported.','目的地のみ受信。')+'</small>':''
 return {title,state,battery,wear,position,route,details:details+(builder?'':vehicleDetails(w,i,ui,bus?.lights.rovers[i]))}
}
// One vehicle drives the builder to every construction and repair site.
function siteRole(w,i,{D,button}){
 if(i===leadIndex(w))return w.rovers.length>1?button('siteLead:'+i,D('Site rover','工事担当'),'sel',true):''
 return button('siteLead:'+i,D('Make site rover','工事担当にする'))
}
function destinationNote(w,i,p,D,estimate=false){
 const r=w.rovers[i]
 if(!w.terrain.rough||w.terrain.estimated||!r||r.stale||!p)
  return estimate?tripNote(w,i,p,D):''
 const path=roverPath(w,r,p)
 const note=estimate?tripNote(w,i,p,D,()=>tripEstimate(w,r,p,path)):''
 const warning=path&&surveyWarning(routeKnown(w,[r,...path,p]).unknown,D)
 return note+(warning?'<small class="caution">'+warning+'</small>':'')
}
export function fleet(w,plan,ui){
 const {D,button}=ui,bus=rates(w)
 const row=(kind,i)=>{
  const v=vehicle(w,kind,i,ui,bus)
  return '<article><div class="spread wrap"><b>'+vehicleIcon(w,kind,i,v.title)+v.title+'</b><em>'+v.state+'</em></div>'+
  '<small>'+v.battery+(kind==='rover'?' · '+D('Payload ','積載 ')+w.rovers[i].load.toFixed(1)+' / '+roverModel(w.rovers[i].spec).cap+' kg':'')+'</small>'+
   fold(kind+i,kind==='rover'?D('Configuration, controls & recovery','構成・操作と救出'):D('Controls, location & service','操作・位置と保守'),
   '<small>'+D('Wear ','摩耗 ')+v.wear+'</small><div class="mono">'+pos(v.position)+(v.route?' → '+v.route:'')+'</div>'+v.details+
   '<div class="flex wrap">'+button('locate:'+kind+':'+i,D('Show location','位置を見る'))+button('inspect:'+kind+':'+i,D('Inspect','操作画面を開く'),'sel')+
   (kind==='rover'?siteRole(w,i,ui):'')+exchangeLink(w,kind,i,ui)+(w.health?.[kind+i]?button('asset:'+kind+i,D('Service','保守')):'')+'</div>')+'</article>'
 }
 const rovers=w.rovers.map((_,i)=>row('rover',i)).join('')
 const builders=Array.from({length:w.equipment.builder},(_,i)=>row('builder',i)).join('')
 const task=(k)=>k==='dock'?D('To hopper','ホッパーへ移動'):k==='ice'?D('To ice','氷の地点へ移動'):D('To site #','採掘点へ移動 #')+k
 const destination=k=>k==='dock'?dock:k==='ice'?ICE_BASIN:w.sites.find(s=>s.id===+k)
 const list=plan.map(({i,k},index)=>'<div class="spread wrap"><b>'+D('Job ','指示 ')+(index+1)+D(' · Mining rover ',' ・ 採掘ローバー ')+num(i)+' → '+task(k)+'</b><div class="buttons">'+
  button('raise:'+index,D('Move up','上へ'),'',!index)+button('drop:'+index,D('Remove','取り消す'))+
  button('issue:'+index,D('Send','指示を送る'),'hot',!canAssign(w,i))+'</div></div><small class="tripNote">'+destinationNote(w,i,destination(k),D,true)+'</small>').join('')
 const sites=w.sites.filter(s=>s.m>0).map(s=>'<option value="'+s.id+'">'+task(s.id)+' · '+Math.floor(s.m)+' kg</option>').join('')
 const options=w.rovers.map((r,i)=>'<option value="'+i+'">'+D('Mining rover ','採掘ローバー ')+num(i)+'</option>').join('')
 const count=roverInventory(w)
 return overview(D('Mining rovers · deployed ','採掘ローバー・展開済み ')+count.deployed+
  D(' · in assembly or queued ',' ・ 組立・出庫待ち ')+count.assembling+D(' · in flight ',' ・ 飛行中 ')+count.inFlight+
  D(' · aboard landed craft ',' ・ 着陸機内 ')+count.packed+
  '<small>'+(count.exitFree?D('Assembly exit clear','搬出口は空き'):D('Assembly exit blocked','搬出口に機体あり'))+
  ' · '+(count.dockBusy?D('Charging dock access blocked','充電ドック付近に機体あり'):D('Charging dock clear','充電ドックは空き'))+'</small>')+
  '<div class="fleetRows">'+(rovers+builders||D('No vehicles. Plan a supply flight.','機体がありません。補給便で手配できます。'))+'</div>'+
  actions(rovers?button('teachMenu',D('Record or repeat','お手本を記録・くり返す')):button('supply',D('Plan supply flight','補給便を計画')),
   button('polar',D('Cargo routes','運搬経路')),button('schedule',D('Power priority','給電優先度')))+
  (rovers?fold('dispatch',D('Dispatch a mining rover','採掘ローバーの配車')+(plan.length?D(' · Drafts ',' ・ 未送信 ')+plan.length+D('',' 件'):''),
   '<small>'+D('Order your drafts, then send each command. Sending can replace a trip. Unsent work expires on reload.',
   '機体と行き先を選び、1 件ずつ指示を送ります。移動中の機体に送ると行き先が変わることがあります。未送信の指示は保存されません。')+'</small>'+
  '<div class="flex wrap jobDraft"><select aria-label="'+D('Mining rover','採掘ローバー')+'" id="assignee">'+options+'</select><select aria-label="'+D('Task','仕事')+'" id="assignment">'+sites+'<option value="ice">'+task('ice')+'</option><option value="dock">'+task('dock')+'</option></select>'+button('planTask',D('Add job','仕事を追加する'))+'</div>'+list+'<div id="jobError" class="red" role="status"></div>'):'')+
  fold('network',D('Remote controls & logistics','遠隔操作と輸送網'),actions(button('pilot',D('Teleoperation & VR','遠隔操作・VR')),button('earth',D('Earth desk','地球との窓口')))+network(w,ui,true))
}

export function inspector(w,obj,ui){
 const {D,button,ja,name,cargoList,stone,reading}=ui
 const {kind,id}=obj,at=locate(w,obj),key=asset(kind==='park'?'tower':kind,id)
 const view=button('locate:'+kind+':'+id,D('Show location','位置を見る'))
 const earth=button('earth',D('Earth desk','地球との窓口'))
 const power=button('schedule',D('Power priority','給電優先度'))
 const service=w.health?.[key]?button('asset:'+key,D('Service','保守')):''
 let title='',info='',actions=''
 const line=(label,value)=>'<div class="spread wrap"><small>'+label+'</small><b>'+value+'</b></div>'
 const routeButtons=()=>w.rovers.map((r,i)=>{
  const enabled=canAssign(w,i)
  return button('assign:'+i+':'+(kind==='ground'?'point':id),num(i)+D(' · Move here',' をここへ移動'),i?'':'hot',!enabled)+
   (enabled?destinationNote(w,i,at,D):'')
 }).join('')
 if(kind==='line'){
  const l=w.lines.find(l=>l.id===id)
  if(!l)return ''
  title=lineName(l.kind,D)
  info=lineStatus(w,l,ui)
  actions=button('fleet',D('Dispatch','機体と配車'),'hot')+power
 }else if(kind==='rover'||kind==='builder'){
  if(kind==='rover'&&!at)return ''
  const v=vehicle(w,kind,id,ui)
  title=v.title
  info=line(D('Job','仕事'),v.state)+line(D('Power','電源'),v.battery)+line(D('Wear','摩耗'),v.wear)+
   (v.route?line(D('Destination','目的地'),v.route):'')+v.details
  actions=view+button('fleet',D('Dispatch','配車'))
  if(kind==='rover'){
   const r=w.rovers[id]
   info+=line(v.title+D(' · Payload',' の積載'),r.load.toFixed(1)+' / '+roverModel(r.spec).cap+' kg')+(r.freight?cargoList(r.freight):'')
   if(!id){
    actions+=button('rover:'+id,D('Drive 01','01 を運転する'),'hot')+button('grade',D('Grade ground','整地する'),'',!canAssign(w,id)||!roverModel(r.spec).width)
    if(r.goal||r.dig)actions+=button('stop',D('Cancel movement','走行を中止'),'',!canAssign(w,id))
    actions+=button('pilot',D('Teleoperation','遠隔操作'))
   }
   actions+=button('teachMenu',D('Record or repeat','お手本を記録・くり返す'))
   actions+=button('assign:'+id+':dock',D('Drive to hopper','ホッパーへ移動'),'',!canAssign(w,id))
   if(r.stalled)actions+=button('retryOne:'+id,D('Retry','再始動'))
   if(r.spec?.camera!==false)actions+=button('look:'+id,D('Onboard view','車載カメラを見る'))
  }else actions+=button('anchor:0:'+id,D('Assign to build','建設を任せる'),'',!w.cells.length||w.lost.includes(id))+(id?'':button('pilot',D('Teleoperation','遠隔操作')))
  actions+=power+exchangeLink(w,kind,id,ui)
 }else if(kind==='cell'&&at){
  title='#'+id+' · '+(at.k?name(at.k):stone.name(at.shape))
  info=line(D('Height','高さ'),at.h.toFixed(2)+' m')+line(D('Member','部材'),stone.name(at.shape))+
   line(D('Sinter feed / imported','焼結材 / うち輸入'),Number((at.cost||0).toFixed(3))+' / '+Number((at.packedFeed||0).toFixed(3))+' kg')+reading(cell(w,id))
  actions=view+button('anchor:'+id,D('Build / detach','建設・取り外し'),'hot')+
   (w.realism.structure?button('members',D('Stresses','応力一覧')):'')+(at.k?power:'')
  if(at.k==='reflector')actions+=button('aim:'+id+':'+(at.aim==='ice'?'furnace':'ice'),
   at.aim==='ice'?D('Aim at furnace','焼結炉へ向ける'):D('Aim at ice','採氷地点へ向ける'))
 }else if((kind==='site'&&at)||kind==='ground'){
  title=kind==='ground'?D('Lunar surface','月面の様子'):D('Dig site #','採掘点 #')+id
  const p=groundObservation(w,kind==='site'?at:obj,true)
  if(kind==='site')info=line(D('Soil remaining','砂の残量'),Math.floor(at.m)+' kg')
  if(p.outside)info+=D('Outside the measured terrain.','測量範囲の外です。')
  else if(p.unknown){
   if(kind==='site'&&Number.isFinite(at.z))info+=line(D('Reported height','受信した標高差'),at.z.toFixed(2)+' m')
   if(kind==='site'&&at.ice)info+=line(D('Reported ice','受信した氷の割合'),(at.ice*100).toFixed(1)+'%')
   info+='<small>'+(!w.terrain.estimated&&w.terrain.rough?
    D('Unsurveyed ground. Send a worm robot to measure it.','まだ測っていません。ミミズ型を送ると地面の様子が分かります。'):
    D('No local surface readings in the last report.','この地点の地表の詳しい観測値は届いていません。'))+'</small>'
  }else{
   info+=line(D('Height relative to base','基地との標高差'),p.z.toFixed(2)+' m')+
    (p.dz?line(D('Change in height','地面の高さの変化'),(p.dz*100).toFixed(1)+' cm'):'')+
    line(D('Slope','地面の傾斜'),(p.grade*100).toFixed(1)+'%')+
    line(D('Surface temperature','地表温度'),p.kelvin.toFixed(1)+' K')+
    line(D('Direct sun','直射日光'),Math.round(p.light*100)+'%'+(p.shadow?D(' · permanent shadow',' ・ 永久影'):''))+
    line(D('Ice by mass (model)','砂に含まれる氷（仮定）'),(p.ice*100).toFixed(1)+'%')+
    line(D('Line of sight to base','基地アンテナへの見通し'),p.visible?D('Clear','通ります'):D('Terrain blocks signal','地形が遮ります'))
  }
  actions=routeButtons()+view+button('fleet',D('Jobs','配車'))

 }else if(kind==='lander'&&at){
  title=tierName(at.tier,ja)+D(' lander ','着陸機 ')+num(id)
  info=(at.left?line(D('Approach','着陸まで'),ui.duration(at.left)):'')+(cargoList(at.items)||D('Empty hold','荷下ろし完了'))
  actions=button('lander:'+id,D('Track','追跡'))+button('polar',D('Cargo routes','運搬経路'))+earth
 }else if(kind==='park'&&at){
  title=D('Solar park ','太陽光発電所 ')+id
  info=line(D('Cells','太陽電池'),at.cell==='earth'?D('Earth','地球製'):D('Moon','月製'))+
   line(D('Panels','パネル'),at.panels+' / 40')+line(D('Soil in bins','箱の砂'),Math.round(at.soil)+' kg')+
   line(D('Delivered now','いま届く電力'),at.fallen?D('Fallen','倒壊'):at.ready?rates(w).pv[id].net.toFixed(2)+' kW':D('Under construction','工事中'))
  actions=view+button('solarPark:'+id,D('Manage solar park','太陽光発電所の管理'),'hot')+power
 }else if(kind==='tower'&&at){
  title=D('PV tower ','太陽電池塔 ')+id
  info=line(D('Tracker axis','追尾軸の地上高'),(at.height+1.94).toFixed(2)+' m')+
   line(D('Cable run / reel','送電線の使用長 / 全長'),at.length.toFixed(1)+' / '+at.metres+' m')+
   line(D('Installed','設置済み'),at.ready?'✓':'—')
  actions=view+button('winter:plant',D('Winter equipment','越冬設備'))+power
 }else if(kind==='port'||kind==='cable'&&id!=='fission'){
  title=kind==='cable'?itemName('cable',ja):id==='supply'?D('Supply pad','補給着陸場'):D('Landing pad','客機用着陸場')
  if(id!=='supply')info=line(D('Connected','接続'),w.port.guest?.connected||w.port.pumping?'✓':'—')+line(D('Delivered','給電'),w.port.kwh.toFixed(2)+' kWh')
  actions=id==='supply'?earth:button('port',D('Manage pad','運用'))+button('watchPort',D('View','見る'))
 }else if(kind==='fission'||kind==='cable'){
  title=kind==='cable'?D('HV cable','高圧送電線'):name('reactor')
  const f=w.fission
  if(f)info=line('DC',f.volt+' V')+line(D('Length','線長'),(f.length||0).toFixed(1)+' m')+line(D('Running','稼働'),f.running?'✓':'—')
  actions=button('fission',D('Fission / dose','原子炉・線量'))+button('power',D('Power','電力'))
 }else if(kind==='debris'&&at){
  title=D('Fallen part','落下部材')+' #'+id
  actions=view+button('salvage:'+id,D('Recover','回収'),'',!at.landed||!!w.jobs.length||!!w.tip)
 }else if(kind==='equipment'||kind==='base'){
  title=kind==='base'?D('Base lander','基地着陸船'):id==='radio'?D('Base radio','基地通信'):items[id]?itemName(id,ja):
   String(id).startsWith('solar')?D('Solar array','太陽電池')+' '+id.slice(5):incidentLabel(id,D)||D('Deck','船上設備')
  if(w.equipment[id])info=line(D('Installed','搭載数'),w.equipment[id])
  if(id==='radio'||kind==='base')info+=line(D('Pending commands','送信待ち'),w.radio?.queue.length||0)
  actions=earth+button('production',D('Production','生産'))+power+button('ops',D('Operations','運営'))
  if(demoId(id)){
   title=metalName(id,ja)
   info=demoDetails(id,D,w)
   actions=button('metals:'+(elementTab(id)||(id.startsWith('rack')?9:8)),D('Test bench','試験台'))+power
  }
  if(['rack','tank','extractor'].includes(id))actions+=button('industry',D('Oxygen / compute','酸素・計算'))
  if(winterBays.some(b=>b.id===id))actions=view+button('winter:plant',D('Winter equipment','越冬設備'))+actions
  if(Object.hasOwn(metalSockets,id))actions+=button('metals:'+({ebm:3,mre:0,glassworks:5,coater:7}[id]??1),D('Processing','材料加工'))
  if(id==='science')actions+=button('sky',D('Observe','観測'))
  if(id==='rails')actions+=button('m:build',D('Build','建設'),'',!w.cells.length)
  if(id==='reactor')actions+=button('fission',D('Reactor','原子炉'))
 }else return ''
 let picture=''
 if(kind==='rover'||kind==='builder')picture=vehicleIcon(w,kind,id,title)
 else if((kind==='cell'||kind==='debris')&&at){
  picture=at.carriage!=null?vehicleIcon(w,'builder',at.carriage,title):at.k?icon('kit:'+at.k,title):
   at.metal?icon('member:'+at.metal,title):icon('shape:'+(at.shape||'frame'),title,{h:at.h,structure:w.realism.structure,tie:at.fiberTie?'fiber':at.localTie?'local':!!at.tie})
 }else if(kind==='line'){
  const l=w.lines.find(l=>l.id===id)
  picture=icon('route:'+l.kind,title,l.options)
 }else if(kind==='equipment'){
  const part=id==='radio'?'mast':String(id).startsWith('solar')?'solar':id
  if(items[part])picture=icon('cargo:'+part,title)
  else if(demoId(id))picture=icon('metal:'+id,title)
 }else if(kind==='tower')picture=icon('route:tower',title,{height:at.height})
 else if(kind==='base'||kind==='lander')picture=icon('route:'+kind,title)
 else if(kind==='port')picture=icon('route:spaceport',title)
 else if(kind==='fission'||kind==='cable')picture=icon(kind==='fission'?'cargo:reactor':'cargo:cable',title)
 return '<div class="spread"><h2>'+picture+title+'</h2>'+button('deselect','×','',false,D('Deselect','選択解除'))+'</div>'+
  (at?'<small class="mono">'+pos(at)+'</small>':'')+'<div class="objectInfo">'+info+'</div>'+
  billShortcut(w,kind,id,ui)+machine(w,kind,id,ui)+'<div class="flex wrap">'+actions+service+'</div>'
}

// Only the received event stream is sampled. The saved incident ledger and
// contract receipts remain authoritative for their own timestamps.
import {failure as railFailure} from './driver-ui.mjs'
import {routeReport,surveyWarning} from './route-report.mjs'
export function noticeRows(w,transient){
 const list=(w.history||[]).filter(e=>e.type!=='command').map(e=>{
  const part=/^(rover|builder|cell)(\d+)$/.exec(e.id)
  const where=part?part[1]+':'+part[2]:(['sieve','rack','furnace','core','radiator'].includes(e.id)||/^solar\d+$/.test(e.id))?'equipment:'+e.id:
   e.type==='crewReport'?'inquiry':e.type==='crewWarning'?'safety':e.type==='evaDone'?'suits':
   e.type.startsWith('crew')?'people':['launchLost','landingLost'].includes(e.type)?'earth':'base:base'
  return {...e,where}
 })
 const second=w.cells.find(c=>c.k==='lMre'),collector=w.rovers.findIndex(r=>r.machine?.share>.5)
 for(const c of contracts){
  const paid=w.accounts.paid[c.id]
  if(paid)list.push({...paid,type:'paid',c,where:({sieve:'equipment:sieve',frame:'cell:'+w.cells.find(a=>a.id&&!a.packedFeed)?.id,
   robot:'rover:'+w.rovers.findIndex(r=>r.local===60),pad:w.port.paved?'port:port':'earth',oxygen:'equipment:extractor',
   survey:'survey',parcel:'equipment:parcel',foundry:'equipment:mre',iron:'equipment:mre',
    lunarTie:'equipment:lathe',rolling:'rover:'+w.rovers.findIndex(r=>r.metal?.wheel),transmit:w.fission?.extension?'fission:0':'port:port',
    motor:'metals:8',triode:'metals:9',control:'metals:9',closure:'metals:11',
    localRover:collector<0?'metals:10':'rover:'+collector,secondMre:second?'cell:'+second.id:'metals:11'})[c.id]||'base:base'})
 }
 return list.concat(transient).sort((a,b)=>b.t-a.t)
}
export function notices(w,logs,{D,button,elapsed,txt,credits,workNotice,ryuguError}){
 // Keep the raw incident log intact. A batched sequence of identical
 // messages is one line here, with the time and destination of the latest.
 const grouped=new Map()
 for(const e of noticeRows(w,logs)){
  const key=JSON.stringify([e.type,e.where,e.id,e.c?.id,e.detail,e.action,e.reason,e.phase,e.at,e.prediction?.reasons])
  const row=grouped.get(key)
  if(row)row.count++
  else grouped.set(key,{...e,count:1})
 }
 const rows=[...grouped.values()]
 const render=e=>{
   const time=elapsed(e.t)+(e.count>1?' ×'+e.count:'')
   if(e.type==='stalled'&&e.x!=null)return button('jump:'+e.where,'<time>'+time+'</time><b>⚠ '+routeReport(e,D)+'</b><small>→</small>','alarm')
   if(e.type==='broken'&&e.id==='driver')return button('driver','<time>'+time+'</time><b>⚠ '+D('Broken rail · ','レール破損 ・ ')+railFailure(e,D)+'</b><small>→</small>','alarm')
   if(e.type==='slideDanger')return button('jump:'+e.where,'<time>'+time+'</time><b>'+slideLabel(e,D)+'</b><small>→</small>','alarm')
   if(e.type==='ryuguUpdate'&&e.phase)return button('ryugu','<time>'+time+'</time><b>'+workNotice(e,D)+'</b><small>→</small>')
   if(e.type==='ryuguLoaded')return button('ryugu','<time>'+time+'</time><b>'+txt(e.type)+'</b><small>→</small>')
   if(e.type==='commandFailed'&&(e.id==='collectPod'||e.id==='ryugu'&&ryuguError)){
    const message=e.id==='collectPod'?txt(e.detail):ryuguError(e.detail,{D,txt})
    return button(e.id==='collectPod'?'pods':'ryugu','<time>'+time+'</time><b>⚠ '+message+'</b><small>→</small>','alarm')
   }
   if(e.type==='podStored')return button('pods','<time>'+time+'</time><b>'+txt(e.type)+'</b><small>→</small>')
   const alarm=['lowBattery','coldPack','emptyPack','crewReport','crewWarning','crewWithdraw','broken','down','yardDown','stalled','tilt','failure','jam','rail','power','linkDown','commandFailed','wearWarning','launchLost','landingLost'].includes(e.type)
   if(e.type==='lowBattery'&&e.id)return button('jump:'+e.where,'<time>'+time+'</time><b>⚠ '+D(...batteryMessage(+e.id.slice(5)))+'</b><small>→</small>','alarm')
   return button('jump:'+e.where,'<time>'+time+'</time><b>'+(alarm?'⚠ ':e.c?'✓ ':'')+
    (e.c?D(...e.c.label)+'　+'+credits(e.cr):e.type==='blocked'?D('Rover route blocked','採掘ローバーの経路なし'):txt(e.type))+'</b><small>'+(e.id?incidentLabel(e.id,D)||e.id:'')+'　→</small>',alarm?'alarm':'')
 }
 return (rows.length?'<b>'+D('Latest notice · select to inspect','最新の知らせ ・ 押すと対象を表示')+'</b><div class="noticeRows">'+render(rows[0])+'</div>':
  overview(D('No notices yet. Job completions and problems appear here.','まだ知らせはありません。作業が終わったときや、問題が起きたときにここに表示します。')))+
  actions(button('stopOptions',D('Fast-forward settings','早送りの設定')),button('station:history',D('Incidents & commands','事故・指示の詳細')))+
  fold('older',D('Earlier notices','以前の知らせ'),rows.length>1?
   '<small>'+D('Newest first. Job notices cover this session.','新しい順です。作業の知らせは今回の起動分です。')+'</small><div class="noticeRows">'+rows.slice(1).map(render).join('')+'</div>':'')
}
