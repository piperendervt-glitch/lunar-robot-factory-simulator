import {SERVICE as S,lineLoss,serviceQuote,reusePlan,padSlope} from './services.mjs'
import {rates} from './power.mjs'
import {leadLabel} from './site-lead.mjs'
import {hydroPlan} from './port-physics.mjs'
import {icon} from './icons.mjs'

const messages={
 down:['Base offline','基地停止中'],
 occupied:['Pad or umbilical in use','着陸場かケーブルを使用中'],
 unpaved:['Pave the site first','先に舗装が必要'],
 damaged:['Impact damage · service out','衝突で舗装が損傷・提供停止'],
 steep:['Slope above the 20% landing limit','着陸許容勾配 20% を超過'],
 clear:['Move the rover off the pad','採掘ローバーを着陸場の外へ'],
 busy:['Equipment in use','作業中'],
 furnace:['A furnace is needed','焼結炉が必要'],
 feed:['Need 180 kg of sinter feed','焼結材 180 kg が必要'],
 site:['Site or route blocked','着陸場か経路に障害物あり'],
 rover:['Park the site rover empty with its arm available','腕のある工事担当の採掘ローバーを空荷で停車してください'],
 bucket:['The site rover needs a bucket to dig','工事担当の採掘ローバーに掘削用のバケットが必要です'],
 payload:['This load exceeds the site rover’s payload limit','工事担当の採掘ローバーの荷台に積める重さを超えます'],
 cable:['Import a power cable','給電ケーブルを輸入'],
 pod:['Need an empty small supply lander within reach','ケーブルの届く空の小型補給機が必要'],
 methane:['Import one methane canister','メタン缶を 1 本輸入'],
 lox:['Insufficient liquid oxygen','液体酸素が不足'],
 steel:['Need 6 kg of sheet','鋼板が 6 kg 必要'],
 localLine:['Make a bare line set','裸線と碍子を製造してください'],
 notReady:['Not ready','準備未完了']
}
export const serviceError=(key,D)=>D(...(messages[key]||['Unavailable','利用不可']))

export function servicePanel(w,{D,button,credits,remaining}){
 const p=w.port,g=p.guest,j=p.work,bus=rates(w)
 const price=k=>w.economy.service[k].toLocaleString('en-US',{maximumFractionDigits:6})
 const kw=id=>{
  const l=bus.loads.find(a=>a.id===id)
  return l?l.kw*l.fraction:0
 }
 const action=(id,label,cls='')=>{
  const err=serviceQuote(w,id)
  const key={lay:'route:spaceport',pave:'cargo:feed',steel:'metal:plate',sell:'metal:oxygen',connect:'cargo:cable',localLine:'metal:cable',reuse:'route:lander'}[id]
  return button('service:'+id,icon(key,label)+label+(err?'<small>'+serviceError(err,D)+'</small>':''),cls,!!err)
 }
 const watch=button('watchPort',D('View pad','着陸場を見る'))
 const group=s=>'<div class="grid">'+s+'</div>'
 let html='<div class="spread wrap"><b>'+icon('route:spaceport',D('Landing pad','着陸場'))+D('Landing pad · ','着陸場 ・ ')+
  (p.damage?D('Damaged','損傷あり'):p.paved?D('Paved','舗装済み'):D('Unpaved','未舗装'))+
  (g?D(' · In use',' ・ 使用中'):D(' · Vacant',' ・ 空き'))+'</b>'+watch+'</div>'
 if(p.damage)html+='<p class="red">'+serviceError('damaged',D)+'　'+D('Slope ','勾配 ')+(100*padSlope(w)).toFixed(1)+'%<br>'+
  (g?D('Emergency oxygen is unpaid. Release the craft before repaving.','退避用の酸素補給は無償です。客機の出発後に再舗装できます。'):
   D('Repave at grades up to 20%.','勾配 20% 以下なら再舗装できます。'))+'</p>'
 if(j){
  const work={lay:D('Laying tiles','舗装'),freightLay:D('Paving cargo pad','補給場の舗装'),berm:D('Building berm','土手工事'),
   terminal:D('Spaceport installation','宇宙港の工事'),steel:D('Delivering steel','鋼材を運搬'),connect:D('Plugging in','接続'),disconnect:D('Removing the line','ケーブル回収'),reuse:D('Fitting the hose','ホース接続')}
  html+='<p class="aqua">'+(j.phase==='print'?D('Sintering tiles','舗装材を焼結中')+'　'+(bus.print?
   remaining(j.joules/(bus.print*1000)):D('No power','電力なし')):
   leadLabel(w,D)+D(' · ','・')+work[j.kind]+(j.kind==='lay'?'　'+p.tiles+' / 9':'')+
   (j.phase==='return'?D(' · Returning','・基地に戻っています'):''))+'</p>'
  if(j.kind==='connect'||j.kind==='reuse'){
   if(j.taut)html+='<p class="red">'+D('End of reel','ケーブルの長さが限界に達しました')+'</p>'
   html+=action('recall',D('Recall mining rover and cable','接続を中止して採掘ローバーを戻す'))
  }
 }
 if(!g?.crew&&(!p.paved||p.damage&&!g)&&!j)html+=p.ready?action('lay',D('Lay tiles · ','')+leadLabel(w,D)+D('',' で敷設'),'hot'):
  action('pave',D('Sinter pad · 180 kg','舗装材を焼結・180 kg'),'hot')
 if(!g){
  html+='<details class="panelFold" data-section="guest"><summary>'+D('Survey lander · fees and departure','探査機の料金と出発の条件')+'</summary><p>'+D('Survey lander · Up to 30 Earth days','地質探査機・最長 30 地球日')+'<br><small>'+
   D('Landing ','着陸 ')+price('landing')+' Cr · '+D('Power ','給電 ')+price('perKwh')+' Cr/kWh · '+
   D('Data ','通信 ')+price('perGb')+' Cr/GB · '+D('Full service bonus ','全項目の提供で ')+price('perDay')+D(' Cr/day.',' Cr/日を加算。')+
   D(' Requires 1 kW, 2 Mbps and 0.5 kW of heat at night. Missing service loses fees.',' 1 kW・2 Mbps、夜は保温に 0.5 kW。提供できない分は減額。')+'</small></p>'+
   '<p>'+D('Service payments end 30 days after touchdown. The visitor occupies the pad until you supply 50 kg of liquid oxygen, unplug the line and clear it for launch. Oxygen can still be sold after the lease.',
    '着陸から 30 地球日で滞在・給電・通信の料金は終了。客機は残り、液体酸素 50 kg を補給してケーブルを外し、出発を許可するまで次の客を受け入れられません。期間後も酸素は販売できます。')+'</p>'
  html+='</details>'
  if(p.paved&&!j)html+=action('book',D('Accept visitor · 3 days to touchdown','受注・約 3 日後に着陸'),'hot')
 }else if(g.crew)html+='<p class="aqua">'+D('Crew flight · ','有人便・')+
  (g.left?D('Touchdown in ','着陸まで ')+remaining(g.left):g.departure?D('Lifting off','離陸中'):
   D('Return vehicle parked. See Residents & safety in Operations.','帰還機が駐機中。運営の「居住と安全」で操作できます。'))+'</p>'
 else if(g.left)html+='<p>'+D('Visitor lands in ','探査機の着陸まで ')+remaining(g.left)+'</p>'
 else if(g.departure)html+='<p>'+D('Lifting off','離陸中')+'</p>'
 else{
  const left=g.arrived+S.duration-w.t
  html+='<p><em>'+(left>0?D('Service left ','提供期間の残り ')+remaining(left):D('Lease ended · departure requires 50 kg of O₂','滞在契約終了・出発には酸素 50 kg が必要'))+'</em>　'+
   (g.connected?D('Cable connected','給電ケーブル接続済み'):D('Disconnected','未接続'))+'<br>'+
   (p.localLine?D('Al loss ','月で作った線損失 ')+(1000*lineLoss(p)).toFixed(3)+' W　':'')+D('Power ','給電 ')+kw('guestPower').toFixed(2)+' kW　'+D('Link ','回線 ')+bus.guestMbps+' Mbps　'+
   D('Heat ','保温 ')+kw('guestHeat').toFixed(2)+' kW</p>'
  if(!j&&!p.pumping&&p.receiver!=='own'){
   html+='<details class="panelFold" data-section="customer"><summary>'+D('Supply the visitor or clear departure','探査機への給電・補給と出発許可')+'</summary>'+group((g.connected?action('disconnect',D('Unplug · Mining rover 01','採掘ローバー 01 で切断')):
    action('connect',D('Connect · ','')+leadLabel(w,D)+D('',' で接続'),'hot')+
    action('localLine',D('Connect · lunar Al + Earth hose','月で作ったアルミ線と輸入ホースで接続')))+
    action('steel',D('Deliver 6 kg sheet · ','鋼板 6 kg を搬入・')+price('steel')+' Cr/kg')+
    (g.oxygen<S.sale?action('sell',p.damage?D('Donate emergency O₂','退避用酸素を無償補給'):D('Sell O₂ · ','酸素を補給・')+price('perKg')+' Cr/kg',g.connected?'hot':''):
     action('depart',D('Clear for launch','出発を許可'))))+'</details>'
  }
 }
 html+='<details class="panelFold" data-section="receipts"><summary>'+D('Total paid ','受取累計 ')+credits(p.earned)+'</summary><p><small>'+
   p.visits+D(' visits · ',' 回着陸・')+p.kwh.toFixed(2)+' kWh・'+p.gb.toFixed(2)+' GB・'+
   p.days.toFixed(2)+D(' paid days · ',' 日分・')+p.sold.toFixed(2)+' kg O₂ · '+(p.steel||0)+' kg '+D('sheet','鋼板')+'<br>'+
   D('Reduced service ','減額対象 ')+(p.shortfall/3600).toFixed(2)+' h</small></p>'
 const hydro=p.own?.hydro
 const trip=hydro?hydroPlan(100,w.economy,p.own.exportCargo?.kg||0):reusePlan(100,w.economy)
 html+='</details><details class="panelFold" data-section="fuel"><summary>'+D('Propellant & reuse','推進剤の補給と再使用')+'</summary><p>'+
  D('Tank ','貯蔵 ')+w.oxygen.toFixed(2)+' kg O₂　'+D('Sale ','販売 ')+price('perKg')+' Cr/kg　'+D('Hose ','送液 ')+(kw('guestPump')/S.pump*S.flow*1000).toFixed(1)+' g/s<br>'+
  (g&&!g.crew?D('Visitor ','探査機 ')+g.oxygen.toFixed(2)+' / '+S.sale+' kg　':'')+
  D('Own ship ','自便 ')+(p.own?.oxygen||0).toFixed(2)+' / '+trip.oxygen.toFixed(2)+' kg'+
  (hydro?'　LH₂ '+p.own.hydrogen.toFixed(2)+' / '+trip.hydrogen.toFixed(2)+' kg':
   p.own?'　CH₄ '+(p.own.methane||0).toFixed(2)+' / '+trip.methane.toFixed(2)+' kg':'')+'</p>'
 if(!j){
  if(p.pumping)html+=action('pause',D('Stop transfer','移送を停止'))
  else if(p.receiver==='own')html+=p.own.ready?action('disconnect',D('Retrieve hose · ','')+leadLabel(w,D)+D('',' でホース回収'),'hot'):
   action('resume',D('Resume transfer','移送を再開'),'hot')
  else if(p.own?.ready)html+=action('fly',D('Reuse on next small flight','次の小型便で再使用')+(p.reuse?'　ON':'　OFF'),p.reuse?'sel':'')
  else html+=action('reuse',D('Fuel empty lander · ','')+leadLabel(w,D)+D('',' で空の小型機に補給'))
 }
 return html+'<p class="hint">'+(hydro?D('Local H₂ and O₂ for ascent. With 100 kg inbound, Earth supplies ','上昇用は月で作った水素と酸素。帰路貨物 100 kg の場合、地球から下降用に '):
  D('Methane option. Use lunar O₂ and one imported canister. With 100 kg of cargo, Earth supplies ','メタン方式では月で作った酸素と輸入メタン缶 1 本を使用。貨物 100 kg の例で、地球から下降用に '))+
  trip.down.toFixed(1)+D(' kg for descent. Launch savings ',' kg を送り、打ち上げ費を ')+credits(trip.discount)+
  (hydro?D(' before hardware and power.',' 節約（設備・電力別）。'):D(' before canister cost.',' 節約（缶代別）。'))+'</p></details>'
}
