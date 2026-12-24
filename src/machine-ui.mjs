// The console receives the very same station packet as the rest of production.
// Use its selected design for quotes and the commissioned bill for inspections.
import {builderLabel} from './builder-berths.mjs'
import {amplifier,controllers,earthMotor,gearbox,motor,radiationLife} from './drives.mjs'
import {elementTab,elementPanel,elementDetail,latchPanel} from './elements-ui.mjs'
import {steelPanel} from './steel-ui.mjs'
import {coreIds} from './elements.mjs'
import {inductive,canCalibrate,readPosition,division,bill,machineIds,replication,lineBill,gearIds,rackIds,options,exchangePart,exchangeCount} from './machines.mjs'
import {vitaminMass} from './vitamins.mjs'
import {actors,maintenanceQuote} from './maintenance.mjs'
import {incidentLabel} from './station-panel.mjs'
import {metalMass,metalName,metalQuote,singleRate} from './metallurgy.mjs'
import {spaceDoseRate} from './reactor.mjs'
import {items,itemName} from './manifest.mjs'
import {PLANT,specs} from './power.mjs'
import {roverModel} from './rover.mjs'
import {everyCell} from './yards.mjs'
import {icon,vehicleIcon} from './icons.mjs'
import {machineTabs,partIcon,partSource,sourceTitle} from './production-items.mjs'

export {machineTabs}
const controls=Object.fromEntries(Object.entries(rackIds).map(([key,id])=>[id,key]))
export const demoId=id=>!!elementTab(id)||Object.hasOwn(controls,id)||id==='motor'||id==='motorSlide'
export function bench(id){
 const [x,z,distance]=elementTab(id)===12?[-8.91,id.startsWith('relay')?.59:.84,.48]:
  elementTab(id)===13?[-8.90,1.61,.84]:elementTab(id)===14?[-8.90,.35,.77]:id==='rackStandard'?[-10.25,1.25,3.3]:id==='rackB'?[-10.74,2.6,1.35]:
  id==='rackC'?[-9.76,2.6,1.35]:[-8.89,1.15,.7]
 return {x,y:-1.08,z,distance}
}
const num=(x,d=2)=>Number.isFinite(x)?Number(x.toFixed(d)):'—'
const pct=x=>num(x*100)+'%'
const kg=x=>x>0&&x<.01?num(x*1000,4)+' g':num(x,3)+' kg'
const watts=x=>num(x)+' W'
const hours=x=>num(x,1)+' h'
const caption=(label,value)=>'<span><small>'+label+'</small><b>'+value+'</b></span>'
export const labels=D=>({
 earth:D('Earth rolling bearings','地球製・転がり'),slide:D('Lunar sleeve bearings','月で製造・すべり'),
 bare:D('Bare Fe / Fe','同種・無処理'),mixed:D('Dissimilar metals','異種材'),
 coated:D('Surface treatment','表面処理'),solid:D('Solid lubricant','固体潤滑'),
 none:D('None','なし'),relayFe:D('Iron contacts','鉄接点'),relayEarth:D('Imported contacts','輸入接点'),
 lvdtChip:D('LVDT + chip','差動＋基板'),lvdtTube:D('LVDT + tubes','差動＋三極管'),lvdtMag:D('LVDT + magnetic gain','差動＋磁気増幅'),
 core:D('Ferrite + chip','フェライト＋基板'),coreTube:D('Ferrite + tubes','フェライト＋三極管'),
 coreFe:'Fe–Si＋'+D('chip','基板'),coreFeTube:'Fe–Si＋'+D('tubes','三極管'),direct:D('Direct error','誤差電圧を直接'),
 chip:D('Earth chip','地球製半導体'),standard:D('Standard','標準'),B:'B · CaO',C:'C · BaO'
})

function divisionInfo(b,D){
 const precision=b.precision
 return '<div class="division"><b>'+D('Lunar machinery per kg of precision parts','精密部品 1 kg から作れる機械の重さ')+'　'+
  (precision?kg(b.local/precision):'—')+'</b><small>'+D('Lunar mass ','月で製造 ')+kg(b.local)+'　/　'+
  D('Earth precision parts ','地球製精密部品 ')+(precision!=null?kg(precision):D('Kit not itemised','一式調達のため内訳不明'))+'</small></div>'
}
export function replicationStatus(w,D){
 const {closure,days,capacity,measured,local,mass}=replication(w)
 const line=lineBill(w)
 return '<div class="replication">'+
  caption(D('Factory closure · 9 designs','工場の閉鎖率・9 機種'),pct(closure))+
  caption(D('Workshop · 12 machines','工場一式・設備 12 種'),pct(line.closure))+
  caption(D('Including both robots','ロボット 2 種を含む'),pct(line.withRobots.closure))+
  caption(D('Electrolysis capacity','電解能力'),num(capacity,3)+' ×')+
  caption(D('Doubling time','倍加時間')+(days==null?'':measured?D(' · measured','・実測'):D(' · est.','・予測')),days==null?D('Pending','未確定'):num(days,2)+D(' days',' 日'))+
  '</div><small>'+D('Workshop · proven lunar mass ','工場一式で使った月の材料 ')+kg(line.local)+' / '+kg(line.mass)+'<br>'+
  D('Lunar content proven across nine designs ','9 機種の製作で使った月の材料 ')+kg(local)+' / '+kg(mass)+
  D(' · From first charge to 60 s at twice single-cell Fe–Si throughput.','　初回の電解開始から、鉄電解で単炉定格の 2 倍を 60 秒維持するまで。')+
  (w.metal.lastRate?'<br>'+D('Last hot 60 kg batch','直近の昇温後 60 kg 平均')+' '+num(w.metal.lastRate,2)+' kg/h · '+num(w.metal.lastRate/singleRate,2)+' ×':'')+
  (w.metal.sustained?D(' · First full batch at 2× in ','　全量で初めて 2 倍に達するまで ')+num((w.metal.sustained-w.metal.firstCharge)/86400,2)+D(' days',' 日'):'')+'</small>'+divisionInfo(division(w),D)
}
export function machineRoad(w,group,D){
 const step=(id,tab,en,ja,detail,note)=>group(w.accounts.paid[id],D(en,ja),D(detail,note),'metals:'+tab,id)
 return '<h3 id="machineRoad">'+D('A factory builds a factory','工場が工場を作る')+'</h3>'+replicationStatus(w,D)+
  '<div class="unlock metalRoad">'+
  step('motor',8,'Spin a lunar motor','月で作ったモーターが回る','Laminate Fe–Si, wind Al and choose bearings','鉄心を積層し、アルミ線を巻き、軸受を選んで試運転')+
  step('triode',9,'Amplify with an open triode','三極管で増幅','Heat the cathode and test the grid in lunar vacuum','月の真空で陰極を加熱し、格子の電圧で陽極電流を制御')+
  step('control',9,'Control the motor','三極管でモーターを制御','Build and test a controller rack. Compare heater loads.','計算機の架を組み、制御試験。加熱電力の差を確認')+
  step('localRover',10,'Drive a >50% Moon-made mining rover','月で作った割合 50% 超の採掘ローバーで走行','Machine gears, order precision parts and assemble','歯車を切削し、地球から精密部品を補給して組み立てる')+
  step('secondMre',11,'Add a lunar electrolysis cell','月で電解炉の 2 基目を作る','Import refractory and electrodes. Install on a frame.','耐火材・電極を補給。組み上げた炉を結合ロボットで設置')+
  step('closure',11,'Reach 90% closure','工場の閉鎖率 90% に到達','Check bills and the remaining mass from Earth','複製する設備の部品表と地球製の残り質量を確認')+'</div>'+
  '<h3>'+D('Position and power control','位置と電力の制御')+'</h3><div class="unlock metalRoad">'+
  step('sense',12,'Measure position','差動変圧器で位置を測る','Wind and energise a pickup','巻線と励磁・位相判別・増幅の組を製造')+
  step('trip',12,'Independent trip','継電器だけの非常停止','Arm and load the furnace','接点をつないで電源を入れ、非常停止を有効にして焼結')+
  step('align',13,'Align with core memory','磁気コアで位置合わせ','Import ferrite or test an Fe–Si lot','輸入フェライトか材料試験に合格した Fe–Si を使用')+
  step('regulate',14,'Throttle heat','磁気増幅器で炉を調節','Fit a converter and reduce bias','変換器を接続し、焼結中に 0 より大きく 100 mA 未満で給電')+
  step('coldDrive',10,'Run without hot cathodes','陰極加熱ゼロで採掘ローバーを走行','Core rack with chip drivers','コア記憶と共通基板で組立・走行')+'</div>'+
  '<h3>'+D('Research notes · unverified','研究メモ：未実証')+'</h3><small>'+
  D('Electride cathode · no operating data. Solar-heated cathode · no operating data. Parametron · insufficient margin with assumed lunar materials.',
    '電子化物の陰極は実績データなし。太陽熱で温める陰極は実績データなし。パラメトロンは月の材料で動作条件を満たせない試算。')+'</small>'
}

function motorStats(m,D){
 return '<div class="driveStats">'+
  caption(D('Input → shaft','入力 → 軸出力'),watts(m.input)+' → '+watts(m.output))+
  caption(D('Efficiency','効率'),pct(m.efficiency))+
  caption(D('Mass','質量'),kg(m.kg))+caption(D('Rated life','想定寿命'),hours(m.hours))+
  (m.heat!=null?caption(D('Eddy / winding losses','渦電流損 / 巻線損'),watts(m.eddy)+' / '+watts(m.copper))+
   caption(D('Heat generated','発熱'),watts(m.heat))+caption(D('Radiated / conducted','放射 / 伝導'),watts(m.radiation)+' / '+watts(m.conduction))+
   caption(D('Temperature','温度'),num(m.temperature,1)+' K'):'')+'</div>'
}
function controllerStats(id,D){
 const p=controllers[id],chip=id==='chip'
 return '<div class="driveStats">'+
  (chip?'':caption(D('Functions / packages','素子数 / 管数'),p.elements+' / '+p.units)+
   caption(D('Made / heated','製作数 / 加熱中'),p.trials+' / '+p.hot)+
   caption(D('Cathodes','陰極'),p.kelvin+' K · '+watts(p.heater))+
   caption(D('Warm-up','予熱'),num(p.warmup,1)+' s · '+watts(p.peak))+
   caption(D('Radiator','放熱板'),num(p.panelK)+' K'))+
  caption(D('Input','消費電力'),watts(p.input))+caption(D('Mass','質量'),kg(p.kg))+
  caption(D('Instructions/s','命令/秒'),num(p.ips))+
  caption(D('Updates','制御頻度'),num(p.hz)+' Hz')+
  caption(D('Failure interval','故障間隔'),hours(p.hours))+
  caption(D('Dose limit','線量限度'),p.dose+' Gy')+
  caption(D('Radiation alone','線量だけの寿命'),num(radiationLife(id,spaceDoseRate(false))/1e6,2)+' Mh')+
  (chip?'':caption(D('Rack','架の寸法'),[p.width,p.height,p.depth].join(' × ')+' m'))+'</div>'
}
export function demoDetails(id,D,w){
 if(elementTab(id))return elementDetail(id,D,w)
 return id==='motor'||id==='motorSlide'?motorStats(motor(id==='motor'?'earth':'slide',1,w?.metal?.steelLots?.[id]?.[0]),D):
  Object.hasOwn(controls,id)?controllerStats(controls[id],D):''
}

export function machineCondition(machine,D){
 if(!machine)return ''
 if(machine.wear>=1)return D('Life limit','寿命到達')
 if(machine.relay&&!machine.relay.closed)return D('Contact open','接点開放')
 const target=machine.warmJ
 return target>machine.warm&&machine.warm>0?D('Preheating ','予熱中 ')+pct(machine.warm/target):''
}

function designPicker(w,{D,button,ja}){
 const design=w.metal.design,terms=labels(D)
 const picture=(key,v)=>{
  const part=key==='bearing'?(v==='earth'?'motor':'motorSlide'):key==='surface'?gearIds[options.surface.indexOf(v)]:
   key==='control'?coreIds[v]||rackIds[v]||v:key==='sensor'&&v==='earth'?'sensor':v
  return part==='none'||part==='direct'?'':partIcon(part,partName(part,ja))
 }
 const select=(label,key,options)=>'<div class="prod-tools"><b>'+label+'</b><div>'+
  options.map(v=>button('design:'+key+':'+v,picture(key,v)+(key==='sensor'&&v==='earth'?D('Earth encoder','地球製センサー'):terms[v]),design[key]===v?'sel':'')).join('')+'</div></div>'
 return '<section id="machineDesign">'+
  select(D('Bearings','軸受'),'bearing',options.bearing)+
  select(D('Gear faces','歯面'),'surface',options.surface)+
  select(D('Control','制御器'),'control',options.control)+
  select(D('Position sensor','位置・角度検出'),'sensor',options.sensor)+
  select(D('Start relay','起動用継電器'),'contact',options.contact)+
  (design.control==='direct'&&design.sensor==='earth'?'<small>'+D('Direct control needs a differential transformer. Choose an excitation circuit.','直接制御には差動変圧器が必要です。位置・角度検出で励磁回路を選んでください。')+'</small>':'')+
  (design.contact!=='none'?'<small>'+D('New contact open. Set via the installed bill.','起動用接点は初期状態で開。搭載後に部品表から電源を入れます。')+'</small>':'')+
  '<small>'+D('Selection applies to new jobs. Make the matching parts first.','設定は次に開始する組立に使います。選んだ仕様の部品を先に製造してください。')+'</small></section>'
}
export function designIntro(w,ui){
 const {D,metalTab}=ui
 if(metalTab>=12)return elementPanel(w,ui)
 if(metalTab===8)return steelPanel(w,D)+'<b>'+D('Switched reluctance · no permanent magnets','スイッチトリラクタンス式・永久磁石なし')+'</b>'+
  '<small>'+D(' Form a core → wind fibre-insulated Al → spin test. Untreated matching metals can cold-weld in vacuum.',
   '　鉄心を成形 → 繊維で絶縁したアルミ線を巻く → 回転試験。真空では同種金属の未処理面に冷間溶着のおそれがあります。')+'</small>'+
  '<h3>'+D('Earth motor · reference','比較用の地球製モーター')+'</h3>'+motorStats(earthMotor,D)
 if(metalTab===9)return '<b>'+D('Open triodes · lunar vacuum','月の真空を利用する外囲器なしの三極管')+'</b>'+
  '<small>'+D(' The hot cathode, grid and anode operate in vacuum. Local CaO is experimental. C needs imported BaO. Sequencing and positioning can continue without the Earth link. The processor cannot replace a compute rack.',
   '　熱陰極・格子・陽極を真空中で使います。月で作った CaO の性能は未実証。C は地球から BaO を補給。通信断の間も手順制御や位置決めを担えます。計算販売用のラックは別途必要です。')+'</small>'+
  '<h3>'+partIcon('chip',D('Earth chip','地球製半導体'))+D('Earth chip · reference','比較用の地球製半導体')+'</h3>'+controllerStats('chip',D)+
  '<small>'+D('Dose-only lifetimes at ','線量だけの寿命は平常時の ')+num(spaceDoseRate(false)*1e6)+' µGy/h'+
  D(' exclude cathode and other failures. Mh = million hours.',' で比較。Mh は百万時間。陰極の劣化などは故障間隔に含めます。')+'</small>'
 return replicationStatus(w,D)+(metalTab===11?progressByType(w,ui):'')+designPicker(w,ui)
}

function progressByType(w,{D,button,ja}){
 const marks=machineIds.map(k=>{
  const local=w.metal.proven[k]
  return button('bill:plan:'+k,'<span>'+partIcon(k,metalName(k,ja))+(local?'✓ ':'○ ')+metalName(k,ja)+'</span><b>'+
   (local?kg(local):D('Unbuilt','未製造'))+' ›</b>',local?'sel':'')
 })
 return '<details><summary>'+D('Closure by machine · latest builds','閉鎖率の内訳・機種ごとの最終製作品')+'</summary>'+
  '<div class="assembleNeeds">'+marks.join('')+'</div><small>'+
  D('Credited lunar mass is shown for each type. Select a machine to check the next design.',
    '月で作った部品の重さを機種ごとに表示します。選ぶと次に組み立てる部品表を確認できます。')+'</small></details>'
}

export function recipeNote(w,id,{D,button}){
 if(id==='triode'){
  const t=amplifier()
  return '<small>'+D('Voltage gain','電圧利得')+' ×'+num(t.gain)+' · '+t.kelvin+' K<br>'+
   D('Heater ','陰極加熱 ')+watts(t.heater)+' · '+hours(t.hours)+'</small>'
 }
 if(gearIds.includes(id)){
  const g=gearbox(options.surface[gearIds.indexOf(id)])
  return '<small>'+D('Tooth error ','歯形誤差 ')+g.precision+' µm · η '+pct(g.efficiency)+' · '+hours(g.hours)+'</small>'
 }
 if(demoId(id))return demoDetails(id,D,w)+(id==='rackStandard'?'<small>'+
  D('Stationary test rack. Only B or C fits a machine.','据置試験用。機械には小型の B・C を搭載できます。')+'</small>':'')
 if(!machineIds.includes(id))return ''
 const b=bill(id,w.metal.design)
 return '<b class="aqua">'+D('Moon-made ','月で作った割合 ')+pct(b.share)+' · '+kg(b.mass)+'</b>'+
  '<small>'+D('Earth ','地球製 ')+kg(b.earth)+' · '+D('Freight leverage ','補給効率 ')+num(b.leverage)+' ×</small>'+
  replacementWarning(w,id,D)+button('bill:plan:'+id,D('Bill of materials','部品表と性能'))
}
import {builderSeat} from './builder-berths.mjs'
function replacementWarning(w,id,D){
 if(id!=='lBuilder'||w.equipment.builder<2)return ''
 const seat=builderSeat(w),i=seat?.i
 const note=i==null?D('Provide an empty terminal frame on the rail.','レールの端に空き区画が必要です。'):
  seat.berth?D('Additional builder · siding #','増設する結合ロボットの待機区画 #')+seat.berth:
  D('On installation, replace and store builder ',
    '据付時に結合ロボット ')+builderLabel(i)+D('.',' を取り外して保管します。')
 return '<small class="prod-pending">'+note+'</small>'
}

export function partStock(w,id){
 return id==='feed'?w.feed-w.packedFeed:id==='tailings'?w.tailings:
  id==='slag'?w.metal.slag:Object.hasOwn(w.metal.stock,id)?w.metal.stock[id]:w.equipment[id]||0
}
export function partName(key,ja){
 return key==='nozzle'?itemName(key,ja):metalName(key,ja)
}
export const exchangeParts=['motor','motorSlide',...gearIds,'chip',rackIds.B,rackIds.C,...Object.values(coreIds),'lvdtTube','relayFe','relayEarth']
export function exchangeLink(w,kind,id,{button,D}){
 const b=kind==='builder'?w.metal.builders[id]:kind==='rover'?w.rovers[id]?.machine:null
 if(!b||w.health?.[kind+id]?.stripped||kind==='builder'&&w.lost.includes(+id))return ''
 return button('exchange:'+kind+':'+id,D('Drive service','駆動・制御の交換'),b.wear>=.8?'hot':'')
}

const actorLabel=(actor,D)=>actor.startsWith('builder')?D('Builder ','結合ロボット ')+builderLabel(+actor.slice(7)):
 D('Mining rover ','採掘ローバー ')+String(+actor.slice(5)+1).padStart(2,'0')
// Quote against this asset's original design, independent of the next assembly.
function exchangePanel(w,b,kind,id,{D,button,ja,duration}){
 if(!b.design||!['rover','builder','cell'].includes(kind))return ''
 const part=exchangePart(b),target=kind+id
 if(!part)return ''
 const active=w.maintenance?.active,qty=exchangeCount(b,part),stock=partStock(w,part)
 const title=partIcon(part,partName(part,ja))+partName(part,ja)+' × '+qty+' · '+kg(qty*(metalMass[part]||vitaminMass[part]))
 const source=button(partSource(part),part==='chip'?D('Order chip','半導体を補給'):D('Make part','交換品を作る'))
 const rows=actors(w).filter(a=>a!==target).map(actor=>{
  const q=maintenanceQuote(w,{action:'local',part,actor,target})
  const label=actorLabel(actor,D)
  const info=q.err==='metal'?D('Part needed','部品不足'):q.err?incidentLabel(q.err,D)||q.err:
   duration?.(q.seconds)||Math.round(q.seconds)+' s'
  return {err:q.err,option:'<option value="'+actor+':'+target+'" '+(q.err?'disabled':'')+'>'+label+' · '+info+'</option>'}
 })
 const heading=D('Drive & controller service','駆動・制御の交換')
 const action=active?.target===target&&active.action==='local'?
  '<div class="prod-tools"><b>'+partName(active.part,ja)+' · '+pct(active.progress||0)+'</b><div>'+
   button('watchService',D('Watch','作業を見る'))+button('cancelFit:'+active.number,D('Cancel','中止'))+'</div></div>':
  '<div class="prod-tools"><b>'+title+'</b><div><small>'+D('In stock ','在庫 ')+stock+'</small>'+source+'</div></div>'+
  '<div class="prod-tools"><label>'+D('Operator','担当機')+'<select id="fit-'+part+'">'+rows.map(r=>r.option).join('')+'</select></label>'+
   button('fitMetal:'+part,D('Replace','交換を指示'),'hot',!!active||stock<qty||!rows.some(r=>!r.err))+'</div>'+
  (active?'<small>'+D('Service in progress','ほかの保守作業中')+'</small>':'')
 return '<details id="driveService"'+(b.wear>=.8||active?.target===target?' open':'')+'><summary>'+heading+' · '+partName(part,ja)+'</summary>'+
  '<div class="driveStats">'+caption(D('Motor wear','モーター摩耗'),pct(b.motorWear||0))+
  caption(D('Gear wear','歯車摩耗'),pct(b.gearWear||0))+caption(D('Controller wear','制御器消耗'),pct(b.controlWear||0))+(b.sensorHours?caption(D('Sensor wear','検出器消耗'),pct(b.sensorWear||0)):'')+'</div>'+
  '<small>'+D('The most worn assembly is listed. Choose another vehicle to bring the same parts. Nominal time excludes travel.',
   '消耗率が最も高い部位を表示しています。同じ仕様の部品を運ぶ担当機を選びます。所要時間は定格時で、移動時間は別です。')+'</small>'+
  action+button('fleet',D('Dispatch','配車'))+'</details>'
}

function selectedBill(w,kind,id,{D,name,ja}){
 if(kind==='plan')return metalQuote(w,id).machine
 if(kind==='stock')return w.metal.returns?.[id]?.at(-1)?.machine
 const cell=kind==='cell'&&everyCell(w).find(c=>String(c.id)===String(id))
 const r=kind==='rover'&&w.rovers[id]
 if(w.health?.[kind+id]?.stripped||kind==='builder'&&w.lost.includes(Number(id)))return null
 const built=r?.machine||cell?.machine||kind==='builder'&&w.metal.builders[id]
 if(built)return built
 // Legacy kits record their local fraction and replacement parts separately.
 // Keep the unitemised Earth set together instead of guessing its composition.
 const rows=[]
 const add=(title,kg,local,key)=>{if(kg>0)rows.push({title,kg,local,key})}
 let mass,title
 if(r||kind==='builder'){
  mass=r?roverModel(r.spec).mass:PLANT.carriage
  title=r?name('rover'):itemName('builder',ja)
  add(D('Sintered kit','焼結部材'),r?.local,true,'feed')
  add(D('Service part','交換部品'),w.health?.[kind+id]?.localPart,true,'spares')
  const parts=r?r.metal:w.metal.builderParts[kind+id]
  for(const [k,used] of Object.entries(parts||{}))if(used)add(metalName(k,ja),metalMass[k],true,k)
 }else if(cell?.k&&['belt','coil','fab'].includes(cell.k)){
  const p=specs[cell.k]
  mass=p.mass
  title=name(cell.k)
  add(D('Sintered kit','焼結部材'),p.print-(cell.devicePacked||0),true,'feed')
  add(D('Packed sinter feed','持参焼結材'),cell.devicePacked,false,'feed')
 }else if(kind==='equipment'&&w.equipment[id]&&['glassworks','mre','lathe','ebm','extruder','coater'].includes(id)){
  mass=items[id].mass
  title=itemName(id,ja)
 }else return null
 add(D('Earth kit','地球製一式'),mass-rows.reduce((s,r)=>s+r.kg,0),false,'parts')
 const local=rows.reduce((s,r)=>s+(r.local?r.kg:0),0)
 return {title,mass,local,earth:mass-local,share:local/mass,rows}
}
export function billShortcut(w,kind,id,ui){
 const {D,button}=ui
 const b=selectedBill(w,kind,id,ui)
 if(!b)return ''
 return button('bill:'+kind+':'+id,'<span>'+D('Bill of materials','部品表')+' · '+kg(b.mass)+'</span>'+
  '<b>'+D('Moon-made ','月で作った割合 ')+pct(b.share)+' ›</b>','billShortcut')
}

function positionService(w,b,kind,id,ui){
 const {D,button}=ui
 if(!b.design||!['rover','builder','cell'].includes(kind))return ''
 const panel=latchPanel(b.relay,ui,'contact:'+kind+':'+id+':')
 if(!inductive(b))return panel
 const target=kind+id
 const rows=actors(w).filter(k=>k!==target).map(actor=>{
  const q=maintenanceQuote(w,{actor,target,action:'calibrate'})
  return {ok:!q.err,html:'<option value="'+actor+'" '+(q.err?'disabled':'')+'>'+actorLabel(actor,D)+' · '+
   (q.err?incidentLabel(q.err,D)||q.err:q.seconds+' s')+'</option>'}
 })
 return panel+Array.from({length:b.input[b.design.sensor]},(_,i)=>{
   const p=readPosition(b,w.temp,i)
   return '<div class="driveStats">'+caption(D('Axis ','軸 ')+(i+1)+D(' · 4 mm error','・4 mm の偏差'),num(p.mm,4)+' mm')+
    (b.design.control==='direct'?caption(D('Direct stroke error','直接制御の行程偏差'),num(p.strokeError,4)+' mm'):'')+
    caption(D('45° error','45° の偏差'),num(p.rad*180/Math.PI,3)+'°')+
    caption(D('Calibration','較正'),b.calibration?num(b.calibration.axes[i].volts*1000,3)+' mV':D('Pending','未実施'))+'</div>'
  }).join('')+
  (canCalibrate(b)?'<div class="prod-tools"><select id="calibrationActor">'+rows.map(r=>r.html).join('')+'</select>'+
   button('calibrate:'+kind+':'+id,D('Calibrate with reference','基準位置で較正'),'sel',!!w.maintenance?.active||!rows.some(r=>r.ok))+'</div>':'')
}

export function billPanel(w,kind,id,ui){
 const {D,ja,button}=ui
 const b=selectedBill(w,kind,id,ui)
 if(!b)return ''
 const draft=kind==='plan'
 const {mass,local,earth,share,design}=b,terms=labels(D)
 const partColumn=moon=>{
  const heading=moon?D('Moon','月で製造'):D('Earth','地球製')
  const rows=b.rows.filter(r=>r.local===moon)
  return '<section class="'+(moon?'local':'earth')+'"><div><strong>'+heading+'</strong><b>'+kg(moon?local:earth)+'</b></div>'+
   (rows.map(r=>{
    const part=r.title||(r.key==='cathode'?D('Cathode coating · BaO','陰極被覆・BaO'):partName(r.key,ja))
    return '<div><span>'+partIcon(r.key,part)+part+'</span><b>'+kg(r.kg)+'</b></div>'
   }).join('')||'—')+'</section>'
 }
 const compare=design?'<div class="driveStats">'+
  caption(D('Earth mass','地球製の質量'),kg(b.earthMass))+
  caption(D('Speed vs Earth','地球製比の速度'),pct(b.speed))+
  caption(D('Life · Moon / Earth','寿命・月で製造 / 地球製'),hours(b.hours)+' / '+hours(b.earthHours))+
  caption(D('Per kg imported','補給質量あたり台数'),num(b.leverage)+' ×')+
  caption(D('Drive efficiency','駆動効率'),pct(b.efficiency))+
  caption(D('Control draw','制御器の消費'),watts(b.watts))+
  (draft?'':caption(D('Used','稼働時間'),hours(b.used))+caption(D('Wear','摩耗'),pct(b.wear))+
   caption(D('Dose','累積線量'),num(b.dose*1000,4)+' mGy')+
   (machineCondition(b,D)?caption(D('Condition','状態'),machineCondition(b,D)):''))+'</div>'+
  '<small>'+D('Freight leverage compares Earth machine mass to the imported mass installed here. Excludes waste, packaging and service parts.',
   '補給質量あたり台数は地球製の完成機と搭載した地球製部品の質量比。加工で残った材料・梱包・運用中の交換分は別です。')+'</small>':''
 const index=kind==='cell'?'#'+id:kind==='rover'?String(+id+1).padStart(2,'0'):kind==='builder'?builderLabel(+id):''
 const title=b.title||metalName(b.id,ja)
 const key=b.id?'metal:'+b.id:kind==='cell'?'kit:'+everyCell(w).find(c=>String(c.id)===String(id)).k:'cargo:'+(kind==='equipment'?id:kind)
 const picture=kind==='rover'||kind==='builder'?vehicleIcon(w,kind,+id,title):icon(key,title)
 return '<section id="partsBill">'+
  '<div class="spread wrap"><strong>'+picture+title+' '+index+'</strong><small>'+
  (draft?D('Next build','次の組立'):kind==='stock'?D('Dock stock','ドック在庫'):D('Installed','搭載済み'))+'</small></div>'+
  (design?'<small>'+[terms[design.bearing],terms[design.surface],terms[design.control],design.sensor==='earth'?D('Earth encoder','地球製センサー'):terms[design.sensor],terms[design.contact]].join(' · ')+'</small>':'')+
  '<div class="massShare"><b>'+D('Share made on the Moon ','月で作った割合 ')+pct(share)+'</b><b>'+D('Total ','合計 ')+kg(mass)+'</b></div>'+
  '<div class="massBar"><i style="width:'+share*100+'%"></i></div>'+
  divisionInfo(b,D)+'<div class="partsColumns">'+partColumn(true)+partColumn(false)+'</div>'+compare+
  positionService(w,b,kind,id,ui)+exchangePanel(w,b,kind,id,ui)+
  (draft?replacementWarning(w,id,D)+requirementList(w,b.id,ui):kind==='stock'?'<div class="prod-tools">'+button('kit:'+id,D('Build','設置'),'hot')+'</div>':design?'<div class="prod-tools"><div>'+
   button('metals:'+(machineTabs[2][2].includes(b.id)?10:11),D('Plan another','次の組立へ'))+button('schedule',D('Power schedule','電力の時間割'))+'</div></div>':'')+
  '</section>'
}
function requirementList(w,id,{D,ja,button}){
 const {input}=metalQuote(w,id)
 const rows=Object.entries(input).map(([key,n])=>{
  const have=partStock(w,key),short=n-have>1e-12,cmd=partSource(key),name=partName(key,ja)
  return button(cmd,'<span>'+partIcon(key,name)+name+(key==='feed'?' (kg)':'')+
   (short?'<small class="red">'+D('Short by ','不足 ')+num(n-have,3)+' · '+sourceTitle(cmd,D)+' ›</small>':'')+
   '</span><b>'+num(have,3)+' / '+num(n,3)+' ›</b>',short?'':'sel')
 })
 return '<h3>'+D('Assembly stock · available / needed','組立用の在庫・手持ち / 必要量')+'</h3><div class="assembleNeeds">'+rows.join('')+'</div>'
}
