import {pilot,driverPlan} from './driver-work.mjs'
import {flightDefaults,shotPlan,yearlyKg,payloadLimits,receiverCost,charger} from './driver.mjs'
import {driverLength,driverExpansion} from './driver-physics.mjs'
import {driverMap} from './driver-map.mjs'
import {transfer} from './line-grid.mjs'
import {dock} from './realism.mjs'
import {townStock} from './town.mjs'
import {townCargo} from './town-cargo.mjs'
import {metalName} from './metallurgy.mjs'
import {fold,overview} from './panel.mjs'

const fmt=(x,n=1)=>Number.isFinite(x)?x.toFixed(n):'—'
const row=(k,v)=>'<div class="spread wrap"><small>'+k+'</small><b class="mono">'+v+'</b></div>'
const num=(name,label,value,step=1)=>'<label>'+label+' <input type="number" step="'+step+'" name="'+name+'" value="'+value+'"></label>'
const choose=(name,label,value,options)=>'<label>'+label+' <select name="'+name+'">'+Object.entries(options).map(([k,v])=>
 '<option value="'+k+'" '+(String(value)===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
const reason=(err,D)=>err?D(...({
 range:['Check range, direction and elevation','距離・方位・仰角を確認'],length:['Track too short','加速・制動の長さが不足'],
 capacity:['Pulse bank capacity exceeded','区間の蓄電容量を超過'],peak:['Switch limit exceeded','開閉器の瞬時電力を超過'],
 stock:['Insufficient dock stock','ドックの在庫が不足'],load:['Exceeds cargo g rating','積荷の耐加速度を超過'],
 grade:['Too deep or tall','掘割・高架限界超過'],survey:['Beyond the survey','測量範囲外'],
 busy:['Already working','作業中'],rover:['Rover 01 needs an arm and must be free','腕のある採掘ローバー 01 が作業できる状態か確認してください'],builder:['The builder and each crate must fit on rover 01 together','結合ロボットと各箱を採掘ローバー 01 に一緒に積めるか確認してください'],
 site:['Foundation overlaps a structure','構造物と基礎が干渉'],lock:['Base offline','基地が停止しています'],
 route:['No vehicle route','経路なし'],fund:['Insufficient credit','資金不足'],missing:['Needs equipment','機材が必要']
 }[err]||[err,err])):''
function strength(q,D){
 if(!q)return ''
 const mode=D(...({
  slide:['Footing slip','基礎の滑り'],tilt:['Overturning','転倒・傾き'],settlement:['Settlement','沈下'],
  uplift:['Uplift','浮き上がり'],buckling:['Pier buckling','橋脚座屈'],joint:['Pier joint','橋脚継手'],
  bending:['Bending','曲げ'],compression:['Compression','圧縮'],shear:['Shear','せん断'],tension:['Tension','引張']
 })[q.mode])
 const phase=q.phase==='pulse'?D('Launch','加速'):q.phase==='brake'?D('Brake','制動'):D('Dead load','自重')
 const load=q.stress>0?fmt(1/q.stress,q.stress>100?5:2):'—'
 const kN=x=>fmt(x/1000,2)
 return '<div class="driverStrength"><b class="'+(q.stress>1?'red':'')+'">'+
  D('Structural forecast','構造予測')+'　'+D('Safety factor ','安全率 ')+load+' · '+mode+
  (q.stress>1?D(' · Over limit','・限界超過'):'')+'</b><div class="driverData">'+
  row(D('Critical stage','最大負荷区間'),q.at+'–'+(q.at+100)+' m · '+phase)+
  row(D('Highest pier / stress','最高橋脚 / 最大応力'),fmt(q.high)+' m / '+fmt(q.mpa,2)+' MPa')+
  row(D('Settlement / tilt','沈下 / 傾き'),fmt(q.settlement*1000,1)+' mm / '+(q.unstable?D('Unstable','支持喪失'):fmt(q.tilt,2)+'°'))+
  row(D('Euler load ratio','座屈負荷率'),fmt(q.buckling*100)+'%')+
  (q.pulse?row(D('Base recoil · launch / brake','基礎の水平反力・加速 / 制動'),kN(q.pulse.horizontal)+' / '+kN(q.brake.horizontal)+' kN')+
   row(D('Added vertical load · down +','鉛直追加荷重・下向き＋'),kN(q.pulse.down)+' / '+kN(q.brake.down)+' kN'):'')+'</div>'+
  '<small>'+D('Static estimate only. Loads shared by ten footings per stage.','1区間の基礎10か所で分担する静的な予測。施工や射出は自動停止しません。')+'</small></div>'
}
export function alignment(draft){
 const [p,b]=draft.points
 const a={...pilot,...draft.options}
 if(p){
  a.x=Math.round(p.x);a.y=Math.round(p.y)
  if(b)a.az=(Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI+360)%360
 }
 return a
}
export function driverEditor(w,draft,ui){
 const {D,ja,button,duration}=ui
 const a=alignment(draft),q=driverPlan(w,a),l=w.driver||a
 const title=D('Mass driver','マスドライバー')
 const joint=driverExpansion(q.length||100,250,l.gap)
 let html='<div class="spread"><h2>'+title+'</h2>'+button('routeCancel','×')+'</div>'+
  '<p>'+D('Pick a head within 30 m of the dock, then a bearing. Each lift extends 100 m.','ドックから30 m以内で起点、次に方位をクリック。1区間100 mずつ延伸。')+'</p>'+
  '<div class="routeOpts driverFields">'+(!w.driver?
   num('x','X',a.x)+num('y','Y',a.y)+num('az',D('Bearing °','方位 °'),fmt(a.az,3),.01)+num('pitch',D('Elevation °','仰角 °'),a.pitch,.1)+
   choose('switching',D('Switch','開閉'),a.switching,{silicon:D('Semiconductor','半導体'),local:D('Rotary + magnetic','回転機＋磁気増幅')})+
   choose('storage',D('Storage','蓄電'),a.storage,{flywheel:D('Flywheel','フライホイール'),capacitor:D('Capacitors','コンデンサ')})+
   num('banks',D('Banks / 100 m','蓄電組 / 区間'),a.banks)+num('feeds',D('8 kW feeds','8 kW 給電系統'),a.feeds)+num('gap',D('Gap mm','継目 mm'),a.gap):
   '<b>'+l.length+' m　'+fmt(l.az)+'° / '+l.pitch+'°</b>')+
   choose('who',D('Builder','結合ロボット'),a.who??-1,{'-1':D('Auto','自動'),...Object.fromEntries(
    Array.from({length:w.equipment.builder},(_,i)=>[i,(i?'B':'A')+' · '+(w.metal.builders[i]?.mass||60)+' kg']))})+
   '<label><input type="checkbox" name="local" '+(a.local?'checked':'')+'>'+D('Lunar guides & coils','月で作った案内軌道・コイル')+'</label></div>'
 if(q.seg){
  const s=q.seg
  html+=row(D('Cut / fill','切土 / 盛土'),fmt(s.cut)+' / '+fmt(s.fill)+' m³')+
   row(D('Piers / sinter','橋脚 / 現地焼結'),fmt(s.pier)+' m / '+fmt(s.base/1000,2)+' t')+
   strength(q.structure,D)+
   row(D('Expansion at Δ250 K','伸び Δ250 K'),fmt(joint.metres,3)+' m'+(joint.buckled?D(' · buckle','・座屈') :''))+
   row(D('Haul / trips','機材 / 往復'),fmt(s.kg)+' kg / '+q.trips+D(' runs','便'))+
   row(D('Work / rated ETA','工事 / 定格工期'),fmt(s.work,0)+' kWh · '+duration(q.eta+s.work*600+s.trips*(120+(q.length-50)*4)))+
   '<div class="routeBill">'+Object.entries(q.parts).map(([k,n])=>'<span class="'+(q.missing.includes(k)?'red':'')+'">'+
    (townCargo[k]?.[ja?4:3]||metalName(k,ja))+' '+n+' / '+fmt(townStock(w,k),0)+'</span>').join('')+'</div>'
 }
 html+='<div class="caution">'+reason(q.err,D)+'</div><div class="flex wrap">'+button('routeUndo',D('Undo','元に戻す'))+
  button('routeLay',D('Build 100 m','100 m 施工'),'hot',!!q.err)+button('driverMap',D('Survey','方位図'))+button('earth',D('Order','調達'))+'</div>'
 return {html,preview:{...q,kind:'driver',waypoints:draft.points}}
}
const phase=(v,D)=>D(...({
 hold:['Awaiting launch','出発待ち'],
 deliver:['Stocking','資材搬入'],out:['Outbound','搬送中'],lay:['Sinter & lay','焼結・敷設'],back:['Returning','敷設機帰還'],
 load:['Loading','装填'],charge:['Charging','充電'],pulse:['Launching','加速'],brake:['Braking','制動'],return:['Recovering','回収']
 }[v]||['Ready','待機']))
export function driverPanel(w,values,ui,preview){
 const {D,button,credits,duration}=ui
 const d=w.driver,o={...flightDefaults,...values}
 const remote=w.terrain.estimated,report=d?.forecast
 const matched=report&&Object.keys(flightDefaults).every(k=>o[k]===report.options[k])
 const q=d?.length?(remote&&matched?report.q:shotPlan(w,o)):null
 const a=q?.prediction?.nominal
 const title=D('Mass driver','マスドライバー')
 const l=preview||d||pilot
 const site=button('route:driver',D('Build / extend','建設・延伸'))+(d?button('watchDriver',D('View site','現地を見る')):'')+button('spaceport',D('Spaceport','宇宙港'))
 let html=overview('<b>'+title+'　'+(preview?D('Plan ','計画 ')+l.length+' m':!d?.length&&!d?.job?D('Not built','未建設'):
  D('Track length ','走路 ')+(d.length||0)+' m　'+phase(d?.job?.phase||d?.shot?.phase,D))+'</b>'+
  (!d?.length?'<small>'+D('An electric track accelerates cargo. A 100 m section allows a captive test. The map shows a possible alignment.','電力で荷物を加速する走路です。100 m で試射できます。地図には計画例を表示します。')+'</small>':''))
 if(!d?.length||preview){
  if(d?.job)html+=row(D('Crew / train','採掘ローバー / 敷設機'),(w.lineWork?.trip||0)+' / '+(w.lineWork?.trips||0)+'　'+d.job.trip+' / '+d.job.trips)
  return html+'<div class="mainActions">'+site+'</div>'+fold('alignment',D('Map and track length','地形図と必要な走路の長さ'),driverMap(w,l,null,ui)+'<p>'+D('At 30 g, escape requires 9.63 km plus braking. People travel by lander.','脱出には 30 g で 9.63 km に加え制動路が必要です。人は着陸機で移動します。')+'</p>')
 }
 const labels={test:D('Captive test','保持試射'),surface:D('Surface','弾道輸送'),orbit:D('Lunar orbit','月周回'),l1:'L1',escape:D('Escape','脱出'),asteroid:D('Asteroid transfer','小惑星移行')}
 const goods={feed:D('Sinter feed','焼結材'),oxygen:'O₂',water:'H₂O',metal:D('Sheet','金属板'),propellant:'H₂ + O₂',motor:D('Motor','モーター'),lBuilder:D('Builder','月で作った結合ロボット'),lRover:D('Mining rover','月で作った採掘ローバー')}
 html+=fold('site',D('Construction and site','建設と現地の確認'),'<div class="mainActions">'+site+'</div>')+
  '<p>'+D('Target ','目標 ')+labels[o.target]+D('　Cargo ','　積み荷 ')+goods[o.key]+' '+o.kg+' kg</p>'+
  '<details class="panelFold" data-section="shot"><summary>'+D('Cargo, destination and acceleration','積み荷・行き先と加速の指定')+'</summary>'+
  '<div class="driverFields" id="shotPlan">'+choose('target',D('Target','目標'),o.target,labels)+
  choose('key',D('Cargo','積荷'),o.key,goods)+num('kg',D('Mass kg','質量 kg'),o.kg,.5)+num('g',D('Acceleration g','加速度 g'),o.g)+
  (o.target==='surface'?num('range',D('Range m','距離 m'),o.range):'')+num('seconds',D('Period s','周期 s'),o.seconds)+'</div>'
 if(remote)html+='<div class="flex wrap">'+button('shot:predict',D('Request site prediction','現地に予測を照会'))+
  '<small>'+(matched?D('Report at ','予測受信　T＋')+duration(report.t):D('Flat estimate. Site checks on reception.','地形未観測。平面で概算し受信時に再判定。'))+'</small></div>'
 html+='</details>'
 if(q.hazards?.length)html+='<p class="caution">'+D('In the firing line or fall zone','射線・落下域に施設あり')+'　'+q.hazards.map(p=>'('+fmt(p.x)+', '+fmt(p.y)+') m').join('　')+'</p>'
 if(a){
  const p=q.prediction
  const hop=Math.hypot(d.x-dock.x,d.y-dock.y)
  const power=(kw,n=1)=>n*transfer(kw/n,hop+d.length,5000).net
  const fastest=(80+hop/.25)*.5/power(.5)+q.energy*3600/power(charger(d),d.feeds)+q.cycle
  const blocked=o.target==='surface'&&(!a.impact||a.err||Math.abs(a.range-q.range)>1)
  html+=fold('prediction',D('Speed, energy and strength','速度・電力量と強度の予測'),'<div class="driverData">'+row(D('Release','射出速度'),fmt(q.speed,2)+' m/s')+
   row(D('Drive + brake','加速 ＋ 制動'),fmt(q.length)+' + '+fmt(q.brake)+' m')+
   row(D('Stage / bank','区間 / 蓄電'),fmt(q.stage,3)+' / '+2*d.banks+' kWh')+
   row(D('Energy / heat','電力積算 / 排熱'),fmt(q.energy,3)+' / '+fmt(q.heat,3)+' kWh')+
   row(D('Peak / average','瞬時 / 平均'),fmt(q.peak/1000,2)+' MW / '+fmt(q.average,2)+' kW')+
   row(D('Minimum cycle at rated input','定格での最短周期'),duration(fastest))+
   row(D('Heat / cooling','計画排熱 / 放熱能力'),fmt(q.heatKW,2)+' / '+fmt(.01*d.length,2)+' kW')+
   row(D('Charger / recovery','充電上限 / 回収'),fmt(charger(d))+' kW / '+duration(q.cycle))+'</div>'+
   strength(q.structure,D)+
   row(D('Expansion for 250 K rise','温度が 250 K 上がったときの伸び'),fmt(q.thermal.metres,2)+' m')+
   row(D('Velocity / azimuth / elevation error','速度・方位・仰角の誤差'),'±'+fmt(p.dv,3)+' m/s　±'+fmt(p.dAz,3)+'°　±'+fmt(p.dPitch,3)+'°　→ '+fmt(p.miss)+' m'))
  if(q.structure?.stress>1)html+='<p class="caution">'+D('The track may fail under this load.','この荷重では走路が壊れる恐れがあります。')+'</p>'
  if(q.thermal.buckled)html+='<p class="caution">'+D('Heating may buckle the track.','熱で走路が曲がる恐れがあります。')+'</p>'
  if(blocked)html+='<p class="caution">'+D('Terrain or guideway intercepts the trajectory before the target.','地形・走路と干渉し指定地点に届きません。')+'</p>'
  if(q.seconds<fastest||q.heatKW>.01*d.length)html+='<p class="caution">'+D('Requested period exceeds handling, power or cooling capacity.','指定周期では搬送・電力・放熱のいずれかが不足します。')+'</p>'
  if(q.err)html+='<b class="caution">'+reason(q.err,D)+'</b>'
  html+='<div class="flex wrap">'+button('shot:fire',D('Fire once','1 発射出'),'hot',!!q.err)+
   (d.repeat?button('shot:stop',D('End series','定期射出停止')):button('shot:repeat',D('Repeat','定期射出'),'',!!q.err))+
   (o.target==='test'?'':button('shot:receiver',(o.target==='surface'?D('Land net','制動網を送る'):D('Hire catcher','捕集船を契約'))+'　'+credits(receiverCost(w,o.target)),'',!!(o.target==='surface'?blocked||d.delivery:d.customers[o.target])))+
   '</div>'
  html+=fold('map',D('Flight and landing map','飛行と着地点の地図'),driverMap(w,d,remote&&!matched?(d.shot||d.last):q,ui))
  if(o.target==='surface')html+=row(D('Receiver · 10 m stroke','制動網・制動長 10 m'),fmt(a.arrival)+' m/s　'+
   (d.delivery?duration(d.delivery.arrival-w.t):!d.net?D('No net','未設置'):q.catchable?D('In range','捕集圏内'):D('Will miss','捕集圏外')))
  if(!['surface','test'].includes(o.target)){
   const c=d.customers[o.target]
   html+=row(D('Capture','捕集'),!c?D('No contract','未契約'):c.ready>w.t?duration(c.ready-w.t):D('On station','配置済み'))+
    '<p>'+D('A single impulse leaves the launch point on the trajectory. A ship must capture the payload before its return.','単発加速では軌道が射出点を通ります。再落下する前に捕集船が必要です。')+
    '　'+D('Perilune','近月点高度')+' '+fmt(a.perilune/1000,2)+' km　'+(a.capture?duration(a.time):D('Intercept unavailable','捕集点に届きません'))+'</p>'
   if(a.returnFlight)html+=row(D('Uncaught · returns in','捕集失敗時の再落下まで'),duration(a.returnFlight.time))
   if(q.sale&&!q.sale.err)html+=row(D('Sale / demand left','売上見込 / 残需要'),credits(q.sale.net)+' / '+fmt(q.sale.remaining,0)+' kg')
  }
 }else html+='<p class="caution">'+reason(q.err,D)+'</p>'
 if(d.job)html+=row(D('Extending · cart runs','延伸・敷設機往復'),d.job.trip+' / '+d.job.trips)
 for(const n of [...d.depots||[],d.net])if(n)html+=row(D('Depot','受取所')+' · '+fmt(n.range,0)+' m',
  Object.entries(n.cargo).map(([k,v])=>goods[k]+' '+fmt(v)+' kg').join(' / ')||'—')
 if(d.result)html+=row(D('Last handoff','直近の受け取り'),(d.result.caught?D('Caught','捕集'):D('Lost','喪失'))+' · '+goods[d.result.key]+' '+fmt(d.result.net)+' kg · '+credits(d.result.revenue))
 if(d.flying?.length)html+=row(D('In flight / next arrival','飛行中 / 次の到着'),d.flying.length+' · '+duration(Math.min(...d.flying.map(f=>f.due))-w.t))
 if(d.blocked)html+='<p class="caution">'+reason(d.blocked,D)+'</p>'
 html+=fold('history',D('Usage, shipping and records','使用量と輸送・記録'),'<div class="driverData">'+row(D('Used / hot','消費積算 / 残熱'),fmt(d.energy)+' / '+fmt(d.hot)+' kWh')+
  row(D('Received / lost','受領 / 損失'),fmt(d.received)+' / '+fmt(d.lost)+' kg')+
  row(D('Escape in 365 days','365日間の脱出量'),fmt(yearlyKg(w)/1000,3)+' / 1,000 t')+'</div>'+
  '<p>'+D('Trial uses sinter feed. Sealed liquids need a 1 kg flight tank. Machines ship whole.','試射は焼結材を保持。液体には密閉缶 1 kg が必要。機材は一式単位。')+
  '　'+D('Rating','積荷の上限')+' '+payloadLimits[o.key]+' g　'+D('At 3 g people would need','人は 3 g で')+' '+fmt(driverLength(2380,3)/1000)+' km'+D(' to escape. Use a lander.',' 必要なため着陸機を使用。')+'</p>'+
  '<div class="flex wrap">'+button('shot:reserve',d.robot?goods[d.robot.id]:d.reserve?D('Cancel robot hold','発送保留を解除'):D('Hold next lunar robot','次の月で作ったロボットを発送用に保留'),d.reserve?'sel':'',!!d.robot)+button('winter:task',D('Annual projects','年間の取り組み'))+'</div>')
 return html
}
