import {SUPPLY} from './physics.mjs'
import {leadLabel} from './site-lead.mjs'
import {itemName,tierName} from './manifest.mjs'
import {location,bermSections,BERM_LOADS} from './apron.mjs'
import {hydroPlan,liquidEnergy,COLD,DAY} from './port-physics.mjs'
import {terminalQuote,bridgePlan,vacant} from './spaceport.mjs'
import {marketQuote,orbitalStock} from './orbit-market.mjs'
import {serviceError} from './services-panel.mjs'
import {reusePlan} from './services.mjs'
import {linkCranes} from './port-ramp.mjs'
import {nextCrewWindow} from './crew.mjs'
import {rates} from './power.mjs'
import {bigPads} from './supply.mjs'
import {bigPort} from './port-works-ui.mjs'
import {scour} from './deposition.mjs'
import {actions,overview,fold} from './panel.mjs'
import {icon} from './icons.mjs'
import {metalName} from './metallurgy.mjs'
import {partIcon,partSource,shipmentIcon} from './production-items.mjs'

const field=id=>document.getElementById('port29-'+id)
const n=id=>field(id)?.valueAsNumber
export function portInput(value,w){
 const [action,s,a,b]=value.split('/')
 const pad=Number(s),o={}
 if(action==='schedule')Object.assign(o,{kind:s,days:+field('days').value,delay:n('delay'),count:n('count'),pad:field('route')?.value.startsWith('slab')?field('route').value:+field('route')?.value})
 else if(action==='survey')Object.assign(o,{x:n('x'),y:n('y')})
 else if(action==='cold')o.via=w.freightRoute?.via||null
 else if(action==='drop')o.id=pad
 else if(action==='bridge')o.lock=pad
 else if(['retrofit','export','fuel'].includes(action)){
  const ship=w.landers[pad]
  if(ship)Object.assign(o,{x:ship.x,y:ship.y})
  if(action==='export')Object.assign(o,{key:field('key').value,dest:field('dest').value,kg:n('kg')})
 }else if(s!=null){
  o.pad=pad
  if(action==='steel')o.site=location(w)
  if(action==='crane'){o.crane=+a;o.line=+b}
 }
 return [action,o]
}
export function portError(err,D){
 const msg={
  stock:['Insufficient stock at the dock','ドックの在庫が不足'],
  missing:['Missing equipment or prior booking','必要設備か直前の便がありません'],
  state:['Check the vehicle or equipment status','機体・設備の状態を確認してください'],
  steel:['Need 180 kg of lunar sheet','月で作った鋼板 180 kg が必要'],
  invalid:['Check the input values','入力値を確認してください'],
  lox:['Need the full ascent charge in the liquid tanks','液化槽に上昇分の水素・酸素を確保してください'],
  lock:['Finish training first','訓練を終えてください']
 }
 return msg[err]?D(...msg[err]):serviceError(err,D)
}
export function spaceportHTML(w,{D,ja,button,credits,elapsed,cargoList}){
 const p=w.port,c=p.cryo,g=p.bridge,aprons=w.aprons||[]
 const action=(id,v,disabled=false,style='')=>button('spaceport:'+id,v,style,disabled)
 const kg=x=>(x||0).toFixed(2)+' kg'
 const plate=partIcon('plate',D('Sheet','鋼板'))
 const beacon=partIcon('earthBeacon',itemName('earthBeacon',ja))
 const crane=icon('town:crane',D('Crane','クレーン'))
 const option=(k,t)=>'<option value="'+k+'">'+t+'</option>'
 const input=(id,v,min,max,step=1)=>'<input type="number" id="port29-'+id+'" style="width:84px" value="'+v+'" min="'+min+'" max="'+max+'" step="'+step+'" required>'
 const build=(task,o,id,label)=>{
  const q=terminalQuote(w,task,o)
  const key={seal:'cargo:earthSeam',guide:'cargo:earthBeacon',cold:'cargo:earthCold',retrofit:'cargo:earthHydro',
   bridge:'cargo:earthCollar',wall:'port:wall'}[task]
  const part=k=>Object.hasOwn(w.metal.stock,k)?metalName(k,ja):itemName(k,ja)
  const required=Object.entries(q.parts||{}).map(([k,n])=>partIcon(k,part(k))+part(k)+' '+(k==='plate'?n+' kg':'× '+n)).join(' · ')
  const source=q.missing?button(partSource(q.missing),partIcon(q.missing,part(q.missing))+part(q.missing)+' · '+
   (Object.hasOwn(w.metal.stock,q.missing)?D('Production','生産'):D('Earth','地球から補給'))+' ›'):''
  const err=q.missing?D('Need ','要 ')+(q.missing==='plate'?D('sheet','鋼板'):q.missing==='beam'?D('beams','梁'):q.missing==='bolt'?D('bolts','ボルト'):q.missing==='cable'?D('lunar cable','月で作った線'):itemName(q.missing,ja)):q.err?portError(q.err,D):''
  return action(task+(id==null?'':'/'+id),icon(key,label)+'<span>'+label+(err||required?'<small>'+(err||required)+'</small>':'')+'</span>',!!err,'portBuild')+source
 }
 const station=(a,i)=>{
  const open=i===-1?!p.guest:!w.landers.some(l=>l.x===a.x&&l.y===a.y)
  const q=scour(w,{x:a.x,y:a.y,tier:'small'})*25
  const controls=[]
  if(a.paved&&!a.damage){
   if(!a.sealed)controls.push(build('seal',{pad:i},i,D('Seal joints · Earth kit','清掃・封止　輸入充填材')))
   if(!a.guide)controls.push(build('guide',{pad:i},i,D('Beacon · 2 kg sheet + wire + Earth kit','灯と標識　鋼板 2 kg ＋ 電線 ＋ 輸入標識')))
   else controls.push(action('beacon/'+i,beacon+(a.lit?'● ':'○ ')+D('Guide lights · 60 W ','誘導灯・標識 60 W ')+(a.guide.on?'ON':'OFF'),false,a.guide.on?'sel':''))
   if(i!==-1&&bermSections(a)===BERM_LOADS&&!a.wall)controls.push(build('wall',{pad:i},i,D('Revetment · 2 beams + 12 kg sheet + 4 bolts','土留め　梁 2 ＋ 鋼板 12 kg ＋ ボルト 4')))
   if(i!==-1){
    if(a.crane)controls.push(action('crane/'+i,crane+D('Release crane on rail #','クレーン解除・線路 #')+a.crane.line))
    else for(const z of linkCranes(w,a))controls.push(action('crane/'+i+'/'+z.id+'/'+z.line,crane+D('Crane #','クレーン #')+z.id+D(' → rail #',' → 線路 #')+z.line))
   }
  }
  return '<p><b>'+(i<0?D('Crew & guest','有人・探査機'):'P'+(i+1))+'　'+a.x+' / '+a.y+' m</b>　'+
   (a.damage?D('Damaged','損傷'):a.sealed?D('Sealed','封止済'):a.paved?D('Tiled','舗装済'):D('Bare','未舗装'))+
   ' ・ '+(open?D('Open','空き'):D('Occupied','使用中'))+'<br><small>'+D('Small lander · predicted ejecta ','小型の飛散予測 ')+kg(q)+
   (a.berm?.length?' ・ '+D('Berm ','土手 ')+kg(a.berm.reduce((n,b)=>n+b.kg,0)):'')+'</small></p>'+
   '<div class="flex wrap">'+controls.join('')+'</div>'
 }
 const slots=p.slots?.filter(s=>s.at>=w.t).length||0
 let html=overview(icon('route:spaceport',D('Landing pad','着陸場'))+D('Crew and visitor pad · ','有人便・探査機の着陸場 ・ ')+
  (p.damage?D('Damaged','損傷あり'):p.paved?D('Paved','舗装済み'):D('Unpaved','未舗装'))+
  (p.guest?D(' · In use',' ・ 使用中'):D(' · Vacant',' ・ 空き'))+
  '<small>'+D('Cargo pads ','補給便の着陸場 ')+aprons.length+D(' · Upcoming movements ',' か所　発着予定 ')+slots+D('',' 件')+'</small>')+
  actions(button('port',D('Landing services','着陸場の運用')),button('driver',D('Mass driver','マスドライバー')),button('watchPort',D('View site','現地を見る')))
 if(p.work?.task==='ryugu')html+='<p class="aqua">'+leadLabel(w,D)+D(' · loading the Ryugu flight · this trip ',' がリュウグウ便に積み込み中　今回の荷物 ')+kg(p.work.kg)+'</p>'
 else if(p.work?.kind==='terminal')html+='<p class="aqua">'+leadLabel(w,D)+D(' · installation ','・据付 ')+kg(p.work.kg)+
  (p.work.taut?D(' · Limit of reel','・巻線長さ超過'):'')+(p.work.phase!=='return'&&!p.work.cargo?action('cancel',D('Return materials','資材を戻す')):'')+'</p>'
 const site=location(w)
 html+=fold('pads',D('Landing pads, guidance & cargo','着陸場の整備・誘導と荷運び'),button('earth',D('Earth desk','地球との窓口'))+'<p>'+D('Pick cargo coordinates under Supply. Sinter and lay 180 kg or reserve the same mass of lunar sheet and lay. The mining rover can fill a berm with 800 kg of soil.',
  '「補給便」で地点を指定し、180 kg を焼結・敷設。月で作った鋼板を選んだ場合は予約後に同じ画面で敷設します。土手には採掘ローバーで砂 800 kg を盛ります。')+'</p>'+
  '<div class="flex wrap">'+button('supply',D('Supply & earthworks','補給便と土工'))+
  action('steel/0',plate+D('Reserve 180 kg sheet at ','鋼板 180 kg を予約　')+site.x+' / '+site.y,w.metal.stock.plate<180)+
  action('steel/-1',plate+D('Crew pad · reserve sheet','有人用に鋼板を予約'),w.metal.stock.plate<180)+'</div>'+
  station(p,-1)+aprons.map(station).join('')+'<p class="hint">'+
  D('Use a commissioned crane within 4 m of both the ramp and the end cart. Set direct single-cart rail to timed and park an empty rover with an arm at the dock. Unlink for larger crates.',
   'ランプと終端台車から各 4 m 以内の月で作ったクレーンを接続。直通の 1 台編成を定時運転し、ドックに腕のある採掘ローバーを空荷で待機させます。100 kg を超える箱は接続を解除して採掘ローバーへ。')+'</p>')
 html+=fold('giant',D('Pads for giant landers','超大型船の着陸場'),bigPort(w,{D,button}))
 const old=reusePlan(100,w.economy),q=hydroPlan(100,w.economy),bus=rates(w)
 const liq=bus.loads.find(l=>l.id==='liquefier')
 const charge=(k,shadow)=>liquidEnergy(k,shadow).kwh.toFixed(1)+' kWh'
 let fuel='<p>'+partIcon('ice',D('Ice','氷'))+D('Ice ','回収氷 ')+kg(w.ice)+' ・ '+D('Electrolysis & liquefaction ','電解・液化 ')+((liq?.kw||0)*(liq?.fraction||0)).toFixed(2)+' / 6 kW<br>'+
  partIcon('hydrogen',D('Liquid hydrogen','液体水素'))+'LH₂　'+kg(c?.hydrogen)+' / '+COLD.hydrogen+' kg　　'+partIcon('oxygen',D('Liquid oxygen','液体酸素'))+'LO₂　'+kg(c?.oxygen)+' / '+COLD.oxygen+' kg<br><small>'+
  D('Boil-off H₂ / O₂ ','蒸発累計 H₂ / O₂ ')+kg(c?.ventH)+' / '+kg(c?.ventO)+' ・ '+D('Electrical / heat ','電力消費 / 排熱 ')+(c?.kwh||0).toFixed(1)+' / '+(c?.heat||0).toFixed(1)+' kWh</small></p>'+
  '<div class="flex wrap">'+action('liquefy',partIcon('earthCooler',itemName('earthCooler',ja))+(!w.equipment.earthCooler?D('Import ice liquefier','氷電解・液化・貯槽一式が必要'):c?.on?D('Stop liquefier','液化を停止'):D('Liquefy ice','氷から製造')),!w.equipment.earthCooler,c?.on?'sel':'hot')+
  (!p.cold?build('cold',{},null,D('Deploy shadow precooler','永久影に予冷器を配置')):D('Precooler installed','予冷器設置済み'))+button('polar',D('Mine ice','採氷'))+'</div>'+
  '<p><small>'+D('Mark a new ice cut ≥ 1.75 m from other cuts. Dispatch from the polar menu.','他の採掘点から 1.75 m 以上離して採氷点を追加。南極域から配車。')+'</small></p>'+
  '<div class="flex wrap">X '+input('x',23,-620,620,.1)+'　Y '+input('y',-12.8,-620,-2,.1)+action('survey',D('Mark cut','採氷点を指定'))+'</div>'+
  '<p><b>Δv 1.90 km/s ・ Isp 420 s</b><br>'+D('Empty ascent ','空荷上昇 ')+kg(q.up)+'　LH₂ '+kg(q.hydrogen)+' ＋ LO₂ '+kg(q.oxygen)+'<br>'+
  D('From ice · dock / shadow ','製造電力量　基地 / 永久影 ')+charge(q.up,false)+' / '+charge(q.up,true)+'<br><small>'+
  D('100 kg inbound. Methane net ','帰路貨物 100 kg。メタン缶代を引くと ')+credits(old.discount-w.economy.prices.methane)+
  D(' saved. Hydrolox saves ',' 節約。現地水素なら ')+credits(q.discount)+
  D(' before hardware and power. Earth still sends ',' 節約（設備・電力別）。下降用に地球から ')+kg(q.down)+D('.',' が必要。')+'</small></p>'
 if(p.own?.hydro)fuel+='<p class="aqua">'+D('Transferred · LH₂ ','移送済み　LH₂ ')+kg(p.own.hydrogen)+'　LO₂ '+kg(p.own.oxygen)+' / '+kg(p.own.required)+'</p>'
 const keys=['oxygen','water','metal','propellant'],names=D(['Oxygen','Water','Sheet','Propellant'],['酸素','水','鋼板','推進剤'])
 let cargo='<p>'+D('Moon orbit / Earth LEO · net Cr per kg, remaining paid demand in this 30-day period. Assumed prices.','月周回 / 地球低軌道　1 kg の手取り Cr と 30 日枠の残り需要。仮定価格。')+'</p>'
 cargo+=keys.map((k,i)=>'<div class="spread wrap"><b>'+shipmentIcon(k,names[i])+names[i]+' '+kg(orbitalStock(w,k))+'</b><small>'+['orbit','leo'].map(dest=>{
  const m=marketQuote(w,dest,k,1)
  return m.net.toFixed(4)+' × '+Math.floor(m.remaining)+' kg'
 }).join('　/　')+'</small></div>').join('')
 cargo+='<p class="hint">'+D('Excess earns nothing. LEO tug fees apply to all cargo. Load exports before refuelling.','超過分は無償。地球低軌道の曳航料は全量にかかります。販売分は給油前に積みます。')+'</p>'+
  '<div class="flex wrap"><select id="port29-key">'+keys.map((k,i)=>option(k,names[i])).join('')+'</select>'+
  '<select id="port29-dest">'+option('orbit',D('Lunar orbit','月周回'))+option('leo',D('Earth LEO','地球低軌道'))+'</select>'+input('kg',10,1,100)+' kg</div>'
 for(const [i,l] of w.landers.entries())if(vacant(w,l)){
  const id=' #'+(i+1),loaded=l.exportCargo
  if(!l.hydro)fuel+=build('retrofit',l,i,D('Convert lander','水素機に改装')+id)
  else if(!p.own){
   const required=hydroPlan(0,w.economy,loaded?.kg||0)
   fuel+=action('fuel/'+i,D('Fuel','ホース接続・給油')+id+'　'+kg(required.up))
   cargo+=loaded?'<p>'+id+'　'+names[keys.indexOf(loaded.key)]+' '+kg(loaded.kg)+'</p>':action('export/'+i,D('Load lander','販売分を積む')+id)
  }
 }
 html+=fold('fuel',D('Propellant & reuse','推進剤と再使用'),fuel)
 html+=fold('orbital',D('Orbital sales','軌道への販売'),cargo+'<p>'+D('Delivered ','引渡済み ')+kg(p.exports)+' ・ '+credits(p.exportNet||0)+'</p>')
 const locks=w.habitats.filter(h=>h.kind==='lock'&&!h.home)
 html+=fold('bridge',D('Crew bridge','乗降用の与圧通路'),'<p>'+D('5 m from ramp to outer lock. Supply air and power to the lock. A deployed bridge blocks vehicles.',
  'ランプからエアロック前まで最大 5 m。ロックを 30 kPa 以上に与圧して給電します。通路の展開中は車両が通れません。')+'</p>'+
  (g?action('arm',D('Use bridge at lock #','通路を使う・ロック #')+g.lock+'　'+(g.armed?'ON':'OFF'),g.open,g.armed?'sel':'')+'　'+g.length.toFixed(2)+' m':
   locks.map(h=>build('bridge',{lock:h.id},h.id,D('Connect to lock #','ロックに接続 #')+h.id+(bridgePlan(w,h.id)?'':' ×'))).join(''))+button('people',D('Crew flights','有人便')))
 const days=t=>(t/DAY).toFixed(2)
 const choices=aprons.map((a,i)=>a.paved?option(i,'P'+(i+1)):'').join('')+bigPads(w).map(e=>option('slab-'+e.id,D('Large pad ','大きな着陸場 ')+e.id)).join('')
 let table='<p>'+D('Earth–Moon · one way ','地球・月　片道 ')+days(SUPPLY.small.flight)+D(' days · return ',' 日　往復 ')+days(2*SUPPLY.small.flight)+D(' days plus surface stay. Next crew launch ',' 日 ＋ 滞在。次の有人発枠 ')+elapsed(nextCrewWindow(w.t,w.crew.nextWindow))+'</p>'+
  '<small>'+D('Allow 120 s between nearby movements or 15 s at 500 m or more. Overlap adds 15 percentage points to supply landing risk. Powered beacons halve the baseline.','発着間隔の目安は近場で 120 秒、500 m 以上で 15 秒。重なると補給便の着陸失敗率に 15 ポイント加算。誘導時は基本率が半減。')+'</small>'
 for(const s of [...p.slots||[]].sort((a,b)=>a.at-b.at))table+='<div class="spread '+(s.overlap?'red':'')+'"><b>'+elapsed(s.at)+'</b><span>'+({cargo:D('Supply','補給'),crew:D('Crew','有人'),guest:D('Guest','客機'),departure:D('Liftoff','離陸')})[s.kind]+' ・ '+s.x+' / '+s.y+' m '+(s.overlap?'⚠':'')+'</span></div>'
 if(p.extra)table+='<p>'+D('Second arrival ','追加便着陸 ')+elapsed(w.t+p.extra.left)+'　'+cargoList(p.extra.items)+'</p>'
 table+='<p>'+D('Repeat a booked manifest. Failed reservations skip that slot. The crew use the selected plan and weekly launch windows.','直前の補給品を同じロケットで予約。有人便は現在の計画を週単位の枠で予約。条件不足の回は欠航します。')+'</p>'+
  '<div class="flex wrap">'+D('After ','開始まで ')+input('delay',60,0,40320)+D(' min',' 分')+'　<select id="port29-days">'+[7,14,28].map(d=>option(d,d+D(' d',' 日おき'))).join('')+'</select>'+input('count',1,1,12)+D(' trips',' 回')+'</div>'+
  '<div class="flex wrap">'+(choices?'<select id="port29-route">'+choices+'</select>':'')+action('schedule/cargo',D('Schedule supply','定期補給を予約'),!choices||!p.lastFlight)+action('schedule/crew',D('Schedule crew','定期有人便を予約'))+'</div>'
 if(p.lastFlight)table+='<small>'+tierName(p.lastFlight.tier,ja)+' ・ '+cargoList(p.lastFlight.items)+'</small>'
 for(const t of p.timetable||[])table+='<p>#'+t.id+' '+(t.kind==='crew'?D('Crew','有人'):D('Supply','補給'))+'　'+(t.left?elapsed(t.next)+' × '+t.left:'')+' ・ '+D('Launched / missed ','運航 / 欠航 ')+t.launched+' / '+t.missed+
  (t.left?action('drop/'+t.id,D('Cancel remaining','以後の予約を解除')):'')+'</p>'
 return html+fold('slots',D('Flight timetable','時刻表・発着枠'),table)
}
