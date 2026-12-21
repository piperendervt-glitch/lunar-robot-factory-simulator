import {builderLabel} from './builder-berths.mjs'
import {annualChips,cardWear,earthQuote,localReflex,tasks,usable} from './offload.mjs'
import {haulLines} from './compute-orders.mjs'
import {actors} from './maintenance.mjs'
import {rates} from './power.mjs'
import {available} from './reliability.mjs'
import {origin} from './contracts.mjs'
import {labels} from './machine-ui.mjs'

const num=(v,d=1)=>Number.isFinite(v)?Number(v.toFixed(d)):'—'
const number=i=>String(i+1).padStart(2,'0')
const part=(label,detail)=>'<span><small>'+label+'</small><b>'+detail+'</b></span>'
const row=(...a)=>'<div class="flex wrap">'+a.join('')+'</div>'
const choice=(id,label,options)=>'<select id="'+id+'" aria-label="'+label+'">'+options.map(([k,s])=>'<option value="'+k+'">'+s+'</option>').join('')+'</select>'

export const chipRecord=(w,D)=>w.chipStore?.since==null?D('No recorded use','消費記録なし'):
 D('Issued or lost in ','消費・劣化　直近 ')+num(Math.min(365,Math.max(0,w.t-w.chipStore.since)/86400),2)+D(' d',' 日')+'　'+annualChips(w)+' g'

function answer(key,p,D){
 if(key==='route')return !p.site?D('No reachable site','到達可能な地点なし'):
  D('Mining rover ','採掘ローバー ')+number(p.rover)+' → #'+p.site+'　'+num(p.length,2)+' m / '+num(p.kg)+' kg'
 if(key==='image')return D('Objects ','物体 ')+p.objects+(p.nearest==null?'':D(' · nearest ','・最短 ')+num(p.nearest,2)+' m')+
  D(' · steep samples ','・勾配20%超 ')+p.slopes+'/'+p.pairs
 if(key==='timetable')return '#'+p.id+'　'+num(p.rate*3600)+' kg/h → '+p.period+' s'
 const terms=labels(D)
 const sensor=p.sensor==='earth'?D('Earth encoder','地球製センサー'):terms[p.sensor]
 return D('Moon-made mining rover ','月で作った採掘ローバー ')+terms[p.control]+' / '+sensor+' · '+num(100*p.share)+'% · '+num(p.watts)+' W · '+
  num(p.hours)+' h · '+(p.invalid?D('Incompatible','検出器が不適合'):D('Missing parts ','不足品目 ')+p.missing)
}

export function divisionHTML(w,{D,button}){
 const o=w.offload||{},j=o.job,b=w.metal.thermostat
 const bus=rates(w),c=bus.control,field=bus.loads.find(l=>l.id==='field')
 const preview=bus.carrier!=null?bus:rates({...w,offload:{...o,job:{phase:'up'}}})
 const link=preview.freeMbps||0,heat=bus.loads.find(l=>l.id==='heater')
 const i=o.rover??o.results?.route?.rover??0,r=w.rovers[i],m=r?.machine
 const cards=o.cards||[],split=o.mode==='split'
 const status=o.mode?split?D('Cached plan','月面に計画を保持'):D('Earth dependent','地球依存'):D('Original controllers','既設制御')
 const title={route:D('Route','経路計画'),image:D('Image','画像理解'),timetable:D('Timetable','最適時刻表'),design:D('Design review','設計検証')}
 const stages={up:D('Sending','送信中'),out:D('Moon → Earth','月 → 地球'),solve:D('Solving','地球で計算中'),down:D('Receiving','受信中'),back:D('Earth → Moon','地球 → 月')}
 const ready=c?.rover?D('Running','稼働可'):c?D('Procedure paused','手順停止'):D('Standby','待機')
 const units=w.rovers.map((r,i)=>[i,D('Mining rover ','採掘ローバー ')+number(i)+(r.damage?D(' · damaged','・損傷あり'):'')])
 const transport=haulLines(w).map(l=>[l.id,'#'+l.id])
 const tools=actors(w).sort().map(id=>[id,id.startsWith('rover')?D('Mining rover ','採掘ローバー ')+number(+id.slice(5)):D('Builder ','結合ロボット ')+builderLabel(+id.slice(7))])
 const working=w.maintenance?.active
 const tin=(slot,key,name)=>{
  const card=cards[slot]
  const state=!card?D('Empty','空き'):usable(card)?num(100*cardWear(card.hours,card.dose),2)+'%':D('Failed','停止')
  return button('mountCard:'+key,name+' · '+state,'',!tools.length||!w.equipment.processor||!!working)
 }
 let h='<details id="compute30" '+(j||o.mode||o.results||o.cards?'open':'')+'><summary>'+
  D('Three control layers','計算の分業')+'　'+status+'　·　'+num(link,2)+' Mbit/s</summary>'
 h+='<div class="layer30">'+part(D('01　Reflex · local','01　反射・位置合わせ'),(!r?'—':localReflex(m)?D('Moon-made ','月で作った')+labels(D)[m.design.control]:D('Earth controller','地球製制御器'))+
   (!r||available(w,'rover'+i)?'':' ×')+'　'+(b?D('Heat relay ','保温・月で作った接点 '):D('Heat ','保温 '))+num(1000*heat.kw*heat.fraction)+' W')+
  part(D('02　Decisions · field','02　現場判断・障害物回避'),ready+'　'+num(1000*(field?field.kw*field.fraction:0))+' W')+
  part(D('03　Planning · Earth','03　計画・地球'),(!preview.earthMbps?D('Blackout','回線断'):j?stages[j.phase]:D('Ready','接続可'))+'　'+num(link,2)+' Mbit/s')+'</div>'
 h+='<div class="split30"><div><h3>'+D('Field controller · 25 g / slot','現場制御　1 枚 25 g')+'</h3>'+
  '<small>'+D('Choose an arm to fit or replace each chip. % is wear.','取付・交換を担当する機体を選択。% は消耗率。')+'</small>'+
  row(choice('cardArm',D('Technician','取付担当'),tools),tin(0,'field',D('Field','判断用')),tin(1,'cache',D('Cache','保持用')))+
  '<small>'+D('Dock ','基地在庫 ')+w.equipment.processor+D(' chips',' 枚')+(working?.action==='decision'?' · '+D('Fitting','取付中')+' '+working.actor:'')+'</small>'+
  '<h3>'+D('Use received route · one round trip','受信した経路で 1 往復')+'</h3>'+
  row(button('offload:split',D('2 chips · cached','2 枚・通信断でも続行'),split?'sel':'',!!o.trip||!usable(cards[0])||!usable(cards[1])||!o.results?.route?.site),
   button('offload:lean',D('1 chip · live','1 枚・地球依存'),o.mode==='lean'?'sel':'',!!o.trip||!usable(cards[0])||!o.results?.route?.site),
   o.mode?button('offload:native',D('Original controls','既設制御に戻す')):'')+
  '<p>'+D('Controls the assigned mining rover, assembly line and builder placement. A lost field layer stalls procedures. Heating and wired trips are independent.',
   '対象車の自動走行、増車、結合ロボットの施工を分業へ移します。現場判断を失うと手順は中断。保温と非常停止は独立して働きます。')+'</p>'+
  row(button('metals:12',D('Wire lunar contacts','月で作った接点を製造・結線')),
   b?button('heatRelay:'+(b.closed?'reset':'set'),D('Heater · ','保温・')+(b.closed?D('Turn off','電源を切る'):D('Turn on','電源を入れる')),'',!!b.failure):'',
   button('schedule',D('Shifts','給電設定')))+
  '<small>'+D('Use lunar positioning or the heater contact while hauling through a blackout. Close the heater circuit after wiring.',
   '月で作った位置制御器か保温用の接点を使い、回線断中に運搬を続けて復旧を迎えます。保温用の接点は、つないだ後に電源を入れます。')+'</small>'+
  (w.rovers.some(r=>r.damage)?'<p>'+D('The three-layer contract requires an undamaged mining rover. A damaged vehicle can still run but does not qualify.',
   '「3層の分業」は損傷のない採掘ローバーが条件です。損傷車が運搬を続けても契約には数えません。')+'</p>':'')+
  (o.survived?'<p class="aqua">✓ '+D('Survived blackout','通信障害を乗り切った')+'</p>':'')+'</div><div>'
 h+='<h3>'+D('Request Earth compute · prepaid','地球に計算を依頼　前払い')+'</h3>'+
  row(choice('planRover',D('Route target','経路の対象'),units),transport.length?choice('planLine',D('Rail or ropeway','路線'),transport):'',
   button('earthCamera',D('Camera 01','カメラ 01')+' '+(w.camera===0?'OFF':'ON'),'',!units.length))+
  '<div class="opsLinks">'+Object.keys(tasks).map(key=>{
   const q=earthQuote(key,link,w.economy.multipliers.price,preview.carrier)
   return button('offload:'+key,title[key]+'<small>'+num(q.ticks/30,2)+' s / '+num(q.total,5)+' Cr</small>',
    j?.key===key?'sel':'',!link||!!j||w.credits<q.total||key==='route'&&!units.length||key==='image'&&w.camera!==0||key==='timetable'&&!transport.length)
  }).join('')+'</div>'+
  '<small>'+D('Round trip estimates include transmission and processing. Timetables need a line with recorded ore intake. Cancellation is nonrefundable.',
   '予測は伝送・計算を含む往復。時刻表には砂の受入記録がある路線が必要です。中止時の返金はありません。')+'</small>'
 if(j)h+=row('<b>'+title[j.key]+'　'+stages[j.phase]+'</b>',button('offload:cancel',D('Cancel','中止')))
 for(const [key,p] of Object.entries(o.results||{}))h+='<p><b>'+title[key]+'　</b>'+answer(key,p,D)+
  '<small>　'+D('Age ','受信後 ')+num(w.t-p.received)+' s</small>'+
  (key==='timetable'?button('offload:schedule',D('Apply','定時運行に適用')):'')+'</p>'
 return h+'</div></div><div class="spread wrap"><small>'+D('Recorded · Data ','実績　通信 ')+num(o.linkCost||0,6)+D(' Cr · compute ',' Cr・計算 ')+num(o.cpuCost||0,4)+' Cr　'+
  D('Share made on the Moon ','月で作った割合 ')+num(100*origin(w).share,4)+'%　'+chipRecord(w,D)+'</small>'+button('winter:task',D('Annual projects','年間の取り組み'))+'</div></details>'
}
