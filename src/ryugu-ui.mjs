import {DAY,SYNODIC,windows,transfer,ryuguSky,maxAu} from './ryugu-orbit.mjs'
import {launchQuote,returnedCarbon,defaultSite,returnClear} from './ryugu.mjs'
import {cruiseLoad,cruisePower,expeditionPlan,payloadCapacity,podBudget,trim} from './ryugu-flight.mjs'
import {fold} from './panel.mjs'
import {forces,products,surfacePower,RYUGU} from './ryugu-surface.mjs'
import {itemName} from './manifest.mjs'
import {pressureCase} from './habitat-physics.mjs'
import {diet} from './safety-physics.mjs'
import {orbitalStock} from './orbit-market.mjs'

const n=(v,d=1)=>Number.isFinite(v)?v.toFixed(d):'—'
const line=(label,value)=>'<div class="bookLine"><span>'+label+'</span><b>'+value+'</b></div>'
const group=body=>'<div class="flex wrap">'+body+'</div>'
const metric=(label,val)=>'<div><small>'+label+'</small><b>'+val+'</b></div>'
const field=(k,label,v,min,max)=>'<label>'+label+'<input type="number" name="'+k+'" min="'+min+'" max="'+max+'" value="'+v+'"></label>'
const input=(k,label,b)=>'<label><input type="checkbox" name="'+k+'" '+(b?'checked':'')+'>'+label+'</label>'
const errors={
 stock:['Missing hardware','機材不足'],load:['Acceleration above rating','機体の耐加速度を超過'],lox:['Insufficient lunar propellant','月で作った液体酸素と液体水素が不足'],
 payload:['Load exceeds the capacity of mining rover 01.','採掘ローバー 01 の最大積載量を超えています。'],
 pod:['Fuel and disconnect an empty small hydrolox lander. Disable reuse.','空の小型着陸機を改装・給油しホース回収。再使用を解除'],
 rover:['Mining rover 01 must be available','採掘ローバー 01 の空きが必要です'],stage:['Upper stage lost or beyond capacity','上段の輸送限界または喪失'],
 invalid:['Check the dates, duration, fuel and landing coordinates.','日付、飛行日数、燃料と着地点の座標を確認してください。'],
 late:['Missed epoch or too little lead time','準備日数不足・時刻超過'],orbit:['No transfer solution','軌道解なし'],
 escape:['Escaped','反跳で脱出'],warm:['Cooling lost','保冷限界超過'],intercept:['Missed the upper stage','上段との合流失敗'],
 descent:['Descent failed or landing site blocked','降下失敗・着地点閉塞'],tracker:['Tracker worn out','追尾系の寿命'],drive:['Actuator failed','駆動系故障'],
 chip:['Processor failed','チップ故障'],battery:['Battery empty','電池切れ'],state:['Plan rejected on receipt','受信時の状態で計画を実行できません'],
 missing:['Build the launcher first','マスドライバー未建設'],length:['Rail too short','射出路の長さ不足'],capacity:['Bank capacity exceeded','区間蓄電量不足'],peak:['Pulse limit exceeded','ピーク出力不足']
}
const reason=(k,{D,txt})=>errors[k]?D(...errors[k]):txt(k)||k
export {reason as ryuguError}
const labels={
 missed:['Load delayed','装填遅れ'],
 preparing:['Preparing','出発準備'],out:['Outbound','往路飛行'],back:['Returning','帰還中'],home:['Landed on Moon','月面到着'],lost:['Mission lost','喪失'],
 hover:['Hovering','滞空'],descent:['Descending','降下'],landed:['In contact','接地'],grip:['Grappling','把持'],fixed:['Anchored','固定済み'],
 hop:['Hopping','跳躍'],mine:['Collecting','採掘'],heat:['Heating','加熱'],failed:['Offline','故障']
}
export function phaseName(m,D){
 return m?D(...labels[m.phase==='surface'?m.surface.phase:m.phase]):D('Plan a mission','遠征計画')
}
export function ryuguLink(w,{button,D}){
 const m=w.ryuguReport?.mission
 return fold('ryugu',D('Ryugu','リュウグウ')+'　'+phaseName(m,D),
  button('ryugu',D('Expedition plan and status','遠征計画と状況'))+
  (m?'<p>'+D('Returned carbon','月に届いた炭素')+'　'+n(returnedCarbon(w),4)+' / 100 kg</p>':''))
}
export function viewLinks({button,D}){
 return button('ryView:ryugu',D('Robot / pod','機体'))+button('ryView:ryuguBody',D('Whole body','全景'))+button('ryView:ryuguSky',D('Sun & Earth','太陽と地球'))
}
export function newDraft(t){
 const day=Math.ceil(t/DAY+4)
 return {day,days:300,route:'lander',reserve:35,gear:true,mirror:true,g:90,brace:false,backDay:day+360,backDays:300,grams:0,...defaultSite}
}
function yieldBox(p,D){
 const nitrogen=pressureCase('pod','mix').n
 return '<div class="ryMetrics">'+metric('H₂O',n(p.water,3)+' kg')+metric('C',n(p.carbon,3)+' kg')+
  metric('N',n(p.nitrogen,4)+' kg')+metric('S',n(p.sulfur,3)+' kg')+'</div><small>'+
  D('Element equivalents in sealed gases. Before purification, ','密閉した化合物中の元素換算。精製前で 70 kPa 居室 1 室の窒素 ')+
  (D(false,true)?n(nitrogen,2)+' kg の '+n(100*p.nitrogen/nitrogen,2)+' %、水は1人 '+n(p.water/diet.water,2)+' 日分。樹脂・食料用の原料候補。':
   n(100*p.nitrogen/nitrogen,2)+' % of '+n(nitrogen,2)+' kg N₂ per 70 kPa room and '+n(p.water/diet.water,2)+' person-days of water. Potential feed for polymers and food.')+'</small>'
}
function table(w,draft,back,from,ui){
 const {D,button}=ui
 const day=back?draft.backDay:draft.day,days=back?draft.backDays:draft.days
 const list=windows(from,back)
 const head=D('Departure day','出発日')+'　'+D('Flight days','飛行日数')
 const row=a=>{
  const t=a.start/DAY,dv=a.dv/1000
  return button('ryPick:'+t+','+a.days+','+Number(back),
   '<span>'+t+'</span><span>'+a.days+'</span><i><b style="width:'+Math.min(100,dv*5)+'%"></b></i><strong>'+n(dv,2)+'</strong>',
   day===t&&days===a.days?'sel':'')
 }
 return '<h3>'+D('Transfer windows','出発窓')+'　<small>'+D('Synodic period','会合周期')+' '+n(SYNODIC/DAY,0)+D(' d',' 日')+'</small></h3>'+
  '<div class="spread"><small>'+head+'</small><small>Δv　km/s</small></div><div class="ryWindows">'+
  list.map(row).join('')+'</div><small>'+D('Local minima sampled every ~100 days. Ideal impulses at the surface. Select a row or enter dates.','約100日ごとの探索で得た候補。月面瞬発換算。行を選択、または日数を直接入力。')+'</small>'
}
function outbound(w,d,ui){
 const {D,button,ja,credits,elapsed}=ui,q=launchQuote(w,d),rail=d.route==='driver'
 const name=k=>k==='lBuilder'?D('Moon-made builder','月で作った結合ロボット'):k==='pv'?D('New Moon-made solar panel','月で作った新品の太陽電池'):k==='reflector'?D('New Moon-made mirror','月で作った新品の鏡'):itemName(k,ja)
 let html=group(button('ryRoute:lander',D('Lander + upper stage','着陸機 ＋ 上段'),!rail?'sel':'')+
  button('ryRoute:driver',D('Mass driver','マスドライバー'),rail?'sel':''))
 html+='<div class="ryFields">'+field('day',D('Transfer day','遷移開始日'),d.day,0,1e6)+field('days',D('Flight days','飛行日数'),d.days,60,730)+
  field('reserve',D('Pod fuel kg','帰還燃料 kg'),d.reserve,0,100)+(rail?field('g','g',d.g,1,300):'')+'</div>'+
  group(input('gear',D('Claw','把持爪'),d.gear)+input('mirror',D('Solar oven','太陽炉'),d.mirror)+(rail?input('brace',D('Reinforce to 120 g','120 g 補強'),d.brace):''))
 if(!q.out)return html+'<p class="caution">'+reason(q.err,ui)+'</p>'
 const {out,shot,upper}=q
 html+='<div class="ryMetrics">'+metric(D('Arrive','到着日'),n(out.end/DAY,0))+metric(D('Stack','搭載'),n(q.mass,2)+' kg')+
  metric('Δv',n(out.dv/1000,2)+' km/s')+metric(D('Upper stage','上段便'),upper.tier?credits(upper.fee):'—')+'</div>'+
  line(D('Leave Moon · T+','月出発　T＋'),elapsed(q.start))+
  line(rail?D('Guide + brake','加速 ＋ 制動'):D('Lunar ascent','月面上昇'),rail?n(shot.length,0)+' + '+n(shot.brake,0)+' m · '+q.g+' / '+q.rating+' g':'1,900 m/s · '+n(q.ascent)+' kg')+
  line(D('Upper burn + trim + match','上段噴射 ＋ 修正 ＋ 会合'),n(q.injection,0)+' + '+trim+' + '+n(out.arrival,0)+' m/s')+
  line(D('Lunar H₂/O₂ · tank / need','月で作った水素と酸素　貯槽 / 必要'),n(orbitalStock(w,'propellant'))+' / '+n(q.fuel)+' kg')
 if(shot)html+=line(D('Charge / peak','充電 / ピーク'),n(shot.energy)+' kWh · '+n(shot.peak/1000)+' MW')+
  (shot.structure?line(D('Predicted support load / limit','予測支持荷重 / 限界'),n(shot.structure.stress,2)+' ×'):'')+
  (shot.prediction&&!shot.prediction.nominal.capture?'<p class="caution">'+D('No intercept. Budget assumes a clear path.','公称軌道では合流できません。費用と時刻は障害物なしの仮定。')+'</p>':
   w.terrain.estimated?'<small>'+D('Terrain clearance and supports unverified.','地形との干渉・支持強度は未確認。')+'</small>':'')
 html+='<small>'+D('Moon-made builder 78 kg + solar panel 28 kg','月で作った結合ロボット 78 kg ＋ 太陽電池 28 kg')+(d.mirror?D(' + mirror 19 kg',' ＋ 鏡 19 kg'):'')+
  D(' · Earth kit ','　地球製 ')+n(q.imports,3)+' kg · '+D('hover 2 kg','滞空 2 kg')+'</small>'
 if(q.err)html+='<p class="caution">'+reason(q.err,ui)+(q.need.length?'　'+q.need.map(name).join(' / '):'')+'</p>'
 return html+group(button('ryDo:launch',D('Book upper stage & load','上段を発注して装填'),'hot',!!q.err)+
  button('ryDo:hold',w.ryuguHold?D('Cancel hold','取り置きを解除'):D('Hold next Moon-made builder','月で次に作る結合ロボットを取り置く'),w.ryuguHold?'sel':'',!!w.ryuguRobot||w.driver?.robot?.id==='lBuilder'))+
  '<details data-section="ryParts"><summary>'+D('Mass and supply path','質量内訳と調達先')+'</summary><p>'+
  Object.keys(q.parts).map(k=>name(k)).join('、')+'<br>'+D('Earth launch to meet stack · dry 100 kg / delivery burn ','地球から上段を別送　乾燥 100 kg / 配置用 ')+n(upper.positioning)+
  D(' kg / transfer fuel ',' kg / 遷移用 ')+n(upper.fuel)+' kg · TLI '+n(upper.tli)+' kg<br>'+
  D('Cruise minimum PV / draw','航行中の最低発電 / 負荷')+' '+n(q.minimumWatts)+' / '+cruiseLoad+' W<br>'+
  D('Reserve a builder before production ends. Order the kit and chip from Earth. Leave the solar panel and mirror at the dock. Supply ice to the spaceport liquefier.','結合ロボットは製造完了前に取り置きを指定します。キットとチップは地球から補給。月で作った太陽電池と鏡は未設置のまま、宇宙港の液化設備には氷を供給します。')+'</p>'+
  group(button('production',D('Production','生産'))+button('supply',D('Order','調達'))+button('spaceport',D('Spaceport','宇宙港'))+button('driver',D('Mass driver','射出設備')))+'</details>'
}
function returnPlan(w,d,m,p,ui){
 const {D,button}=ui
 const a=transfer(d.backDay*DAY,d.backDays,true),reserve=m?.reserve??d.reserve
 let html='<div class="ryFields">'+field('backDay',D('Depart day','離脱日'),d.backDay,0,1e6)+field('backDays',D('Flight days','飛行日数'),d.backDays,60,730)+
  field('grams',D('Sample g · 0 = all','試料 g（0で全量）'),d.grams,0,5000)+'</div>'+
  '<div class="ryFields">'+field('x',D('Landing X · m','月着地点 X m'),d.x,-610,610)+field('y',D('Landing Y · m','月着地点 Y m'),d.y,-610,-6)+'</div>'
 if(w.terrain.estimated)html+='<small>'+D('Landing clearance unverified','着地点の障害物・傾斜は未確認')+'</small>'
 else if(!returnClear(w,{x:d.x,y:d.y}))html+='<p class="caution">'+D('Landing site is currently obstructed or unsuitable.','現在、その地点では障害物・傾斜などで降下できません。')+'</p>'
 if(!a)return html+reason('orbit',ui)
 const sample=d.grams/1000||p.cargo
 const available=sample<=p.cargo
 if(available)p=Object.fromEntries(['water','carbon','nitrogen','sulfur','cargo'].map(k=>[k,p[k]*sample/p.cargo]))
 const cap=payloadCapacity(reserve,a.dv),fuel=podBudget(p.cargo,a.dv)
 html+=line(D('Escape + capture + descent','離脱 ＋ 捕獲 ＋ 降下'),n(a.departure,0)+' + '+n(a.capture,0)+' + 1900 m/s')+
  line(D('Lunar landing · day','月着陸日'),n(a.end/DAY,0))+line(D('Fuel incl. 50 m/s trim','燃料（修正 50 m/s 込み）'),n(fuel,2)+' / '+n(reserve,2)+' kg')+
  line(D('Sealed products / capacity','密閉試料 / 輸送上限'),n(p.cargo,3)+' / '+n(Math.max(0,cap),3)+' kg')+
  line(D('Minimum PV / draw','最低発電 / 負荷'),n(cruisePower(maxAu(a)))+' / '+cruiseLoad+' W')+
  (available?'':'<p class="caution">'+D('Not enough sample.','指定した試料の量がありません。')+'</p>')+
  (p.cargo>cap?'<p class="caution">'+D('Insufficient fuel.','帰還燃料不足。')+'</p>':'')+
  '<h3>'+(m?.sample||m?.surface?.cargo?D('Payload','持ち帰り見込み'):D('Forecast · one batch','採掘1回分の予測'))+'</h3>'+yieldBox(p,D)
 if(m?.phase==='surface')html+=group(button('ryDo:return',D('Transmit return plan','帰還計画を送信'),'hot',!!w.ryuguReport.pending||!m.surface.cargo))
 return html
}
function status(w,m,d,ui){
 const {D,button,elapsed}=ui,r=w.ryuguReport,s=m.surface
 if(m.phase==='missed'){
  const q=expeditionPlan(w,{...m,day:d.day,days:d.days})
  return '<p>'+D('Cargo remains booked. A new upper stage is required.','機材は引当済み。装填状況を確認して新しい上段を手配してください。')+'</p>'+
   '<div class="ryFields">'+field('day',D('Epoch','遷移開始日'),d.day,0,1e6)+field('days',D('Duration','飛行日数'),d.days,60,730)+'</div>'+
   (q.err?reason(q.err,ui):button('ryDo:rebook',D('Rebook','再発注')+' '+ui.credits(q.upper.fee),'hot'))
 }
 const reception=t=>{
  const link=ryuguSky(t)
  return Math.ceil(t+link.delay+8192/link.bps)
 }
 const target=m.phase==='out'?reception(m.out.end):m.phase==='preparing'?m.out.start:m.phase==='back'?m.back.end:
  m.phase==='surface'?(r.pending?reception(r.pending.due):m.back?reception(m.back.start):null):null
 let html=group((m.phase==='home'?button('ryHome',D('Landed pod','着地点を見る')):['preparing','lost'].includes(m.phase)?'':viewLinks(ui))+
  (target>w.t?button('ryWarp:'+target,D('Fast-forward to event','予定まで早送り'),'hot'):''))
 if(target)html+=line(D('Next epoch · T+','次の予定　T＋'),elapsed(target))
 if(m.failure||m.reject)html+='<p class="caution">'+reason(m.failure||m.reject,ui)+'</p>'
 if(m.phase==='preparing')return html+line(D('Departure from Moon','月出発'),elapsed(m.start))+
  line(D('Upper stage ETA','上段の合流準備'),elapsed(m.upper.arrival))+
  line(D('Payload / lunar fuel','機材込み / 月産燃料'),n(m.mass,3)+' / '+n(m.fuel,3)+' kg')
 const sky=ryuguSky(w.t,m.phase==='out'?m.out:m.phase==='back'?m.back:null)
 if(m.phase!=='home'&&m.phase!=='lost')html+=line(D('One way / data rate','片道 / 帯域'),n(sky.delay,0)+' s · '+n(sky.bps/1000,2)+' kb/s')
 if(m.sample)return html+yieldBox(m.sample,D)+line(D('Pod burn','帰還用燃料'),n(m.spent,3)+' kg')+
  line(D('Departure & trim / capture / descent','離脱・修正 / 捕獲 / 降下'),[m.burns.departure,m.burns.capture,m.burns.descent].map(v=>n(v,2)).join(' / ')+' kg')
 if(!s)return html+line(D('Duration / solar distance','飛行日数 / 日心距離'),m.out.days+' d · '+n(sky.au,3)+' au')+
  line(D('Flight time remaining','会合まで'),elapsed(Math.max(0,m.out.end-w.t)))
 const f=forces(s),p=surfacePower(s)
 html+=line(D('Measured · T+','計測時刻　T＋'),elapsed(r.t))+
  line(D('Altitude / lateral position','高度 / 水平位置'),n(s.z,3)+' / '+n(s.x,2)+' m')+
  line(D('Hold / cutting reaction','保持力 / 採掘の反力'),n(f.hold,3)+' / '+n(f.reaction,3)+' N')+
  line(D('Attitude fuel / claw','姿勢制御剤 / 把持爪'),n(s.fuel,3)+' kg · '+(s.gear?D('Fitted','あり'):D('None','なし')))+
  line(D('PV / mirror potential / battery','発電 / 集光見込 / 電池'),n(p.solar,0)+' / '+n(p.beam,0)+' W · '+n(s.battery/3.6e6,2)+' kWh')+
  line(D('Internal temperature','機内温度'),n(s.inside,1)+' K')+
  line(D('Raw / scattered / residue','回収 / 飛散 / 残渣'),n(s.raw,2)+' / '+n(s.scattered,2)+' / '+n(s.residue,2)+' kg')+
  line(D('Retort / sensible + release','炉温 / 昇温・分解'),n(s.temperature,0)+' K · '+n((s.sensibleJ+s.chemicalJ)/1e6,2)+' MJ')+
  line(D('Tracker wear / chip dose','追尾摩耗 / 被ばく'),n(s.trackerWear*100)+' % · '+n(s.dose,3)+' Gy')
 if(m.phase!=='surface')return html
 const actions={touch:['Soft contact','微速接触'],slam:['Fast · 1 m/s','高速接触 1 m/s'],grip:['Grip','固定'],hop:['Hop','跳躍'],release:['Release','解除'],mine:['Collect','採掘'],heat:['Heat','加熱']}
 const allowed={hover:['touch','slam'],fixed:['mine','heat','release'],landed:['grip','hop','mine']}
 html+='<h3>'+D('Transmit a plan','作業計画を送信')+'</h3><small>'+D('Onboard reflexes and local decisions. No joystick.','反射・現場判断は機上チップで実行。直接操縦不可。')+'</small>'+
  group(Object.entries(actions).map(([k,v])=>button('ryDo:'+k,D(...v),'',!!r.pending||!allowed[s.phase]?.includes(k))).join(''))+
  (r.pending?'<p>'+D('Awaiting acknowledgement · predicted arrival ','応答待ち　到達予測 ')+elapsed(r.pending.due)+'</p>':'')
 return html+yieldBox(s,D)
}
export function expeditionDesk(w,d,tab,ui){
 const {D,button,elapsed}=ui,m=w.ryuguReport?.mission
 const active=m&&!['lost','home'].includes(m.phase),back=tab==='back',ops=tab==='status'&&m
 const p=active&&(m.sample||m.surface?.cargo&&m.surface)||products(18)
 const arrival=active?m.out.end:(d.day+d.days)*DAY
 const left=ops?status(w,m,d,ui):back?returnPlan(w,d,active?m:null,p,ui):outbound(w,d,ui)
 const right=ops&&m.phase!=='missed'?'<h3>'+D('Mission record','遠征の記録')+'</h3>'+
  line(D('Transfer / arrival','遷移 / 会合'),n(m.out.start/DAY,0)+' → '+n(m.out.end/DAY,0)+' d')+
  line(D('Upper stage Δv','上段 Δv'),n(m.upper.dv,0)+' m/s')+line(D('Launch mass','搭載質量'),n(m.mass,3)+' kg')+
  line(D('Return fuel','帰還燃料'),n(m.reserve,2)+' kg')+
  line(D('Returned carbon','月に届いた炭素'),n(returnedCarbon(w),4)+' / 100 kg')+
  (m.back?line(D('Return window','帰還予定'),n(m.back.start/DAY,0)+' → '+n(m.back.end/DAY,0)+' d')+
   line(D('Lunar site','月着地点'),m.back.site.x+' / '+m.back.site.y+' m'):'')+
  '<p>'+D('The lunar base continues during warp. Routine alert stops are skipped until the scheduled epoch.','早送り中も月の基地は稼働。予定まで通常の通知では停止しません。')+'</p>'+
  group(button('ryTab:back',D('Return windows','帰還窓を見る'))+button('winter:task',D('Annual projects','年間の取り組み'))):
  table(w,d,back,back?Math.max(w.t+DAY,arrival+DAY):w.t+4*DAY,ui)
 return '<div class="ryDesk"><div class="spread wrap">'+group(button('ryExit',D('Earth desk','地球へ'))+button('ryTab:out',D('Outbound','往路'),!back&&!ops?'sel':'',active)+
  button('ryTab:back',D('Return','復路'),back?'sel':'')+button('ryTab:status',D('Status','状況'),ops?'sel':'',!m))+
  '<small>T＋ '+elapsed(w.t)+'　'+phaseName(m,D)+'</small></div>'+
  '<div class="rySplit"><section>'+left+'</section><section>'+right+'</section></div>'+
  '<small>'+D('Demonstrated · orbit and returned samples. Hypotheses · synthetic epoch, engineering and yield.','実績あり　軌道・試料分析　　仮説　仮想暦・機材・収率')+
  '　'+D('Gravity','重力')+' '+n(RYUGU.g*1000,3)+' mm/s² · '+D('Escape','脱出')+' '+n(RYUGU.escape,3)+' m/s</small>'+
  '<details data-section="ryAssumptions"><summary>'+D('Assumptions and yield per batch','仮定と1回の回収見込み')+'</summary><p>'+
  D('Synthetic terrain, not a survey. Two-body transfer, Earth patched at lunar distance. Plane changes omitted. Real operations may need more fuel.','手続き生成で実測の地形ではない。太陽二体軌道を月距離で地球双曲線に接続。面変更を省いた下限。')+
  D(' Without sunlight, heating can exhaust the battery.',' 日照不足で加熱中に電池が尽きるおそれがあります。')+'</p>'+yieldBox(products(18),D)+
  '<p>'+D('One batch cannot pay for the flight from material value alone.','1回分の資源では輸送費に見合いません。')+'</p></details></div>'
}
