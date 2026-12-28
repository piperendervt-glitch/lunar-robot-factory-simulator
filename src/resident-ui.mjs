import {crewQuote,onDuty} from './crew.mjs'
import {operator,localDesk,canReopen} from './residency.mjs'
import {hazardText,instruments,recommendations,flareNotice,realisticOutcome} from './safety.mjs'
import {limits,forecastDose} from './safety-physics.mjs'
import {doseLimits} from './deep-ui.mjs'
import {readiness,residential} from './habitat.mjs'
import {shelter} from './building-space.mjs'
import {evaTargets,evaStatus} from './eva.mjs'
import {SUIT,prebreath} from './eva-physics.mjs'
import {findings} from './investigation.mjs'
import {fold,actions} from './panel.mjs'

const fmt=(v,k=1)=>Number.isFinite(v)?v.toFixed(k):'—'
const days=t=>fmt(t/86400,2)
const kg=v=>fmt(v,2)+' kg'
const item=(k,v)=>'<div class="bookLine"><span>'+k+'</span><b>'+v+'</b></div>'
const strip=(label,value,hint='')=>'<div><small>'+label+'</small><b>'+value+'</b><small>'+hint+'</small></div>'
const group=(...items)=>'<div class="residentActions">'+items.join('')+'</div>'
const card=(title,content)=>'<section><h3>'+title+'</h3>'+content+'</section>'
const small=text=>'<small>'+text+'</small>'
const warning=text=>'<p class="caution">'+text+'</p>'
const names=(D,key)=>({
 well:D('Fit','良好'),injured:D('Injured','負傷'),dead:D('Deceased','死亡'),warning:D('Forecast only','仮想の結果'),
 arrival:D('From lander','着陸機から移送中'),retire:D('Relieved crew','交代班帰還中'),boarding:D('Boarding','搭乗中'),settle:D('To quarters','居室へ移動'),
 transfer:D('To lock','エアロックへ移動'),breathe:D('Prebreathing','予備呼吸'),ready:D('At outer hatch','外扉前で待機'),
 exit:D('Exiting','退出中'),outside:D('On EVA','船外'),enter:D('Entering','入室中'),pressurize:D('Repressurizing','再加圧'),
 home:D('To quarters','居室へ移動'),return:D('Return','帰還'),inspect:D('Inspect','点検'),sample:D('Sample','採取'),
 pickup:D('Collect part','部品を受領'),replace:D('Replace','交換'),patch:D('Patch','補修'),rise:D('Stand','起き上がる'),
 calibrate:D('Calibrate','較正'),shelter:D('Shelter','退避'),resume:D('Return to quarters','居室に戻る'),watch:D('Up to the tower','管制塔へ移動')
})[key]||key

export function settingsHTML(w,{D,button},brief){
 const c=w.crew
 if(!c)return ''
 const busy=!!(c.people.length||c.flight||c.ship||c.transfer||c.eva||w.landers?.some(l=>l.crew&&l.departure))
 return group(button('residents:enable',D('People & incidents','住民と事故')+' '+(c.enabled?'ON':'OFF'),c.enabled?'sel':'',busy),
  button('brief',D('Short reports','簡易報告')+' '+(brief?'ON':'OFF'),brief?'sel':''))+
  (busy?small(D('Switch to robots only after returning the crew.','帰還後にロボット専用へ変更できます。')):'')
}
export function crewSummary(w,{D,button}){
 const c=w.crew
 if(!c)return ''
 return group(button('people',D('Residents','滞在人数')+'　'+c.people.length+D('',' 人')),button('safety',D('Warnings','警告')+'　'+c.warnings.length+D('',' 件'),c.warnings.length?'hot':''),
  button('suits',D('Spacewalk','船外活動')),button('inquiry',D('Reports','調査報告書')+'　'+c.reports.length+D('',' 件')))+
  small(c.enabled?D('Incident-free days ','無事故滞在 ')+days(c.quiet)+D(' d · Trust ',' 日　信頼 ')+fmt(c.trust*100,0)+'%':D('Robots only','ロボット専用'))
}
function checklist(w,plan,{D,button}){
 const q=crewQuote(w,plan),a=readiness(w,{...plan,...q}),here=readiness(w,{...plan,recycle:false})
 const labels={trial:D('30 days unattended','無人で30日'),town:D('Connected habitat','連結'),pressure:D('Pressure','気密'),climate:D('Climate','空調'),
  shield:a.long?D('2 m or underground','砂 2 m 級か地下'):D('Cover ≥ 12.5 cm','遮蔽 12.5 cm 以上'),
  space:D('Quarters','寝台容積'),dose:a.long?D('Annual dose','年間線量'):D('Stay dose','滞在線量'),
  proof:D('Proof tests','加圧試験'),cooling:D('Cooling circuit','放熱経路'),rock:D('Ground support forecast','地山・支保の予測下限'),
  air:D('Air','空気'),water:D('Water','水'),escape:D('Refuge','退避先'),radio:D('Link','通信'),food:D('Food','食料'),supply:D('Pod valves','補給弁')}
 return '<div class="residentChecks">'+Object.entries(a.checks).map(([k,v])=>'<span class="'+(v?'aqua':'red')+'">'+(v?'✓ ':'○ ')+(labels[k]||k)+'</span>').join('')+'</div>'+
  item(D('Capacity estimate / requested','推奨人数 / 希望'),q.capacity+' / '+plan.count)+
  item(D('Stay / year per person','滞在中 / 年間の予測線量（1 人）'),fmt(a.projected)+' / '+fmt(a.annual)+' mSv')+
  small(D('Use ≥ 12.5 cm everywhere. Over 30 days, plan for 2 m of cover or underground rooms. Verify roof strength.',
   '全区画に砂 12.5 cm 以上。30 日超は居室と退避室に砂 2 m 級または地下が目安です。盛る前に屋根の強度を確認してください。'))+
  (!w.crew.people.length?doseLimits(D):'')+
  item(D('Current stores · air / water / food (d)','現地備蓄　空気 / 水 / 食料（日）'),[here.airDays,here.waterDays,here.foodDays].map(n=>fmt(n)).join(' / '))+
  item(D('Incoming O₂ / water / food (kg)','到着予定　酸素 / 水 / 食料（kg）'),[q.oxygen,q.water,q.food].map(n=>fmt(n)).join(' / '))+
  item(D('Landing site','着陸地点'),(q.port?D('Port','客機枠'):D('Freight pad','補給枠'))+'　('+fmt(q.x)+', '+fmt(q.y)+') m')+
  (q.port?'':small(D('Choose the relief pad on the Earth supply screen.','交代便の位置は「地球」の補給画面で指定できます。')))+
  item(D('Landing mass / stores','着陸質量 / 補給品'),kg(q.kg)+' / '+kg(q.cargo))+
  item(D('Next window / transit','次の窓まで / 飛行'),[q.wait,q.flight].map(v=>fmt(v/86400,2)).join(' / ')+D(' d',' 日'))+
  item(D('Flight & equipment','有人便・搭載品'),fmt(q.cost,2)+' Cr')+
  (!a.ready||q.capacity<plan.count?warning(D('Review deficiencies. The launch order does not enforce this checklist.','不足を確認してください。点検表は発注を制限しません。')):'')+
  (q.err?small(D('Order unavailable · ','発注条件　')+flightError(q.err,D)):'')
}
export const flightError=(key,D)=>({
 range:D('Move closer to the equipment or parts hatch','対象または部品受領口に近づいてください'),
 spares:D('Insufficient spares','交換部品が不足しています'),grade:D('Fell on a slope','斜面で転倒しました'),
 unavailable:D('No crew member can take this task','担当可能な住民がいません'),
 suspended:D('Flights suspended','有人便の停止中'),mass:D('Landed mass exceeds 4,200 kg','着陸質量 4,200 kg 超過'),
 occupied:D('Pad in use','着陸場を使用中'),steep:D('Pad too steep','勾配超過'),clear:D('Move the mining rover off the pad','着陸場から採掘ローバーを移動してください'),
 missing:D('Check the pad, equipment and connecting lock','着陸場・機材・接続したエアロックを確認'),
 site:D('No approach to the lock or landing site','着陸地点かエアロックへの経路を確認'),
 pad:D('Prepare the landing pad','着陸場を整備してください'),fund:D('Insufficient funds','予算不足'),
 stock:D('No supplies','在庫がありません'),busy:D('Operation in progress','作業中です'),
 state:D('Check the current stage and equipment','工程と設備状態を確認してください'),
 invalid:D('Check inputs','入力を確認してください'),power:D('No power','給電なし'),
 lock:D('Check the airlock','エアロックを確認'),blocked:D('Route blocked','通行不可')
})[key]||key
function booking(w,ui,plan){
 const {D,button}=ui
 const field=(key,title,min,max)=>'<label>'+title+'<input name="'+key+'" type="number" required min="'+min+'" max="'+max+'" value="'+plan[key]+'"></label>'
 const check=(key,title)=>'<label><input type="checkbox" name="'+key+'" '+(plan[key]?'checked':'')+'> '+title+'</label>'
 const options=w.habitats.filter(h=>h.kind==='lock').map(h=>'<option value="'+h.id+'" '+(h.id===plan.lock?'selected':'')+'>#'+h.id+'</option>').join('')
 return '<div class="residentGrid">'+card(D('Earth crew flight','地球発の有人便'),'<form id="crewPlan"><div class="crewFields">'+
  field('count',D('People','人数'),2,4)+field('days',D('Days','滞在日数'),1,120)+field('shift',D('Duty h/day','勤務 h/日'),1,24)+
  '<label>'+D('Entry lock','入域口')+'<select name="lock"><option value="0">'+D('First','先頭')+'</option>'+options+'</select></label></div>'+
  check('backup',D('Backup cartridges, seals & reserves','予備の吸着器・シール・予備食等'))+check('recycle',D('Water recovery unit','排水再生装置'))+'</form>'+
  small(D('One window every seven days. For a rotation, order relief before reserves run low.','打ち上げ窓は 7 日ごと。交代便は備蓄が尽きる前に発注します。'))+
  group(button('residents:plan',D('Save plan','計画を保存')),button('residents:book',D('Book flight','有人便を発注'),'hot'),button('port',D('Landing pad','着陸場')),button('supply',D('Supplies','補給')),button('rooms',D('Habitat','居住区'))))+
  card(D('Preflight estimate','受け入れの見通し'),'<div id="crewEstimate">'+checklist(w,plan,ui)+'</div>')+'</div>'
}
export function readPlan(form){
 const p={}
 for(const input of form.elements)p[input.name]=input.type==='checkbox'?input.checked:Number(input.value)
 return p
}
export function bindPlan(w,ui){
 const f=document.getElementById('crewPlan')
 if(!f)return
 f.onsubmit=e=>e.preventDefault()
 f.oninput=()=>{if(f.checkValidity())document.getElementById('crewEstimate').innerHTML=checklist(w,readPlan(f),ui)}
}
function people(w,ui){
 const {D,button,elapsed,duration}=ui,c=w.crew,ship=c.ship
 const sections=c.people.map(p=>{
  const location=c.eva?.person===p.id?names(D,c.eva.phase):p.room?'#'+p.room:D('In transit','移動中')
  return '<tr><td>'+p.name+' '+small(p.role)+'</td><td>'+location+'</td><td>'+names(D,p.health)+(p.needsReturn?D(' · return','・要帰還'):'')+'</td><td>'+
   (p.shift===24?'24':p.start+'–'+((p.start+p.shift)%24||24))+' h '+(onDuty(w,p)?D('On','勤務'):D('Off','休息'))+'</td><td>'+fmt(100*p.fatigue,0)+'%</td><td>'+fmt(p.annual,2)+' / '+fmt(p.dose,2)+'</td></tr>'
 }).join('')
 const duties=c.people.length?'<div class="crewTable"><table><thead><tr>'+[D('Name / role','氏名・役割'),D('Location','場所'),D('Health','健康'),
  D('Shift','勤務'),D('Fatigue','疲労'),D('Year / career mSv','年内 / 生涯 mSv')].map(t=>'<th>'+t+'</th>').join('')+'</tr></thead><tbody>'+sections+'</tbody></table></div>'+
  doseLimits(D)+
  item(D('Food / O₂ / water','食料 / 酸素 / 水'),[c.food,c.oxygen,c.water].map(kg).join('　'))+
  group(...[8,12,16,24].map(h=>button('residents:shift:'+h,h+' h',c.people[0].shift===h?'sel':'')),
   button('residents:local',D('Local controls','現地管制')+' '+(localDesk(w)?'ON':'OFF'),localDesk(w)?'sel':'',!operator(w)&&!c.local),
   button('pilot',D('Pilot','操縦')),button('residents:serviceShip',D('Service return ship','帰還船を整備'))):''
 const reports=actions(button('rooms:0',D('Habitat checklist','居住区の点検表')),
  button('safety',D('Safety warnings ','安全の警告 ')+c.warnings.length+D('',' 件'),c.warnings.length?'hot':''),
  c.people.length?button('residents:return',D('Emergency return','緊急帰還'),'hot'):button('inquiry',D('Reports','調査報告書')))
 return '<div class="highlights">'+strip(D('Residents','滞在人数'),c.people.length+' / 4'+D('',' 人'),D('4-person days ','4 人常駐 ')+days(c.permanent)+D(' d',' 日'))+
  strip(D('Return craft','帰還船'),ship?.available?D('Ready','待機'):D('Absent','なし'),ship?'T + '+elapsed(ship.arrived):'')+
  strip(D('Research','研究収入'),fmt(c.research,2)+' Cr',D('Arrivals ','到着便 ')+c.arrivals+D('',' 便'))+'</div>'+
  (!w.habitats.length?'<p>'+D('There are no rooms yet. Check the habitat requirements before planning a crew flight.','まだ居住区がありません。点検表で住民を迎えるために必要な設備を確認できます。')+'</p>':'')+
  reports+
  (w.habitats.some(h=>h.method==='adit')?item(D('Four housed in adits','横穴での4人常駐'),days(c.deepStay||0)+' / 365 '+D('d','日')):'')+
  (c.transfer?item(D('Transfer','移動'),names(D,c.transfer.kind)+' · '+duration(c.transfer.left)):'')+
  (c.transfer?.blocked?group(button('residents:retry',D('Retry transfer','移送を再試行'),'hot'),
    c.transfer.kind==='arrival'&&!c.transfer.path?button('residents:abort',D('Abort from cabin','機内から帰還')):''):'')+
  (ship?item(D('Ship service due','帰還船の整備期限'),elapsed(ship.due)+' · '+ship.kits+D(' kits',' キット')):'')+
  (c.flight?item(D('Crew flight arrives','有人便の到着'),elapsed(c.flight.arrival)):'')+
  fold('duty',D('Crew, shifts and stores','住民・勤務と備蓄'),duties)+
  (!c.flight&&!c.withdrawn?fold('booking',D('Plan a crew flight and check readiness','有人便の計画と受け入れの見通し'),booking(w,ui,c.plan)):'')+
  fold('visit',D('Lander and rooms','着陸機と部屋を見る'),ship||c.flight?group(button('watchCrew',D('View lander','着陸機を見る')), ...w.habitats.filter(h=>h.kind==='pod'&&h.inflate>=1).map(h=>button('walk:'+h.id,D('Visit room #','部屋を見る #')+h.id))):'')
}
function alerts(w,ui,statusOnly=false){
 const {D,ja,button,duration}=ui,c=w.crew
 const event=statusOnly||w.terrain.estimated?null:flareNotice(w)
 return (event?warning((event.active?D('Particle event ends in ','太陽粒子の通過まで '):D('Particle arrival in ','太陽粒子の到達まで '))+duration(event.left)):'')+
  c.warnings.filter((e,i,arr)=>!statusOnly&&(e.key==='limit'||arr.findIndex(a=>a.key===e.key&&a.room===e.room)===i)).map(e=>{
   const d=hazardText(e.key,ja)
   const p=e.key==='limit'&&c.people.find(p=>p.id===e.person)
   const value=p?p.name+'　'+D('Year ','年内 ')+fmt(p.annual,2)+' / '+D('Career ','生涯 ')+fmt(p.dose,2)+' mSv':
    ['fatigue','scrubber','seam','evaDust'].includes(e.key)?fmt(100*e.value,0)+'%':
    d.unit==='s'&&e.value>0?duration(e.value):fmt(e.value,2)+' '+d.unit
   return '<div class="sign28"><b>'+(e.room?'#'+e.room+'　':'')+d.name+'　'+value+'</b>　'+d.action+'</div>'
  }).join('')+
  (c.suspended?warning(c.withdrawn?D('Funding withdrawn. No further human missions.','資金提供者が撤退し、以後の有人便は終了しました。'):
    D('Crew flights suspended · ','有人便休止　')+(w.t<c.holdUntil?D('Production hold ','生産停止残り ')+duration(c.holdUntil-w.t):D('Review pending','再開審査待ち'))):'')
}
function safety(w,ui){
 const {D,button,duration}=ui,c=w.crew
 const rooms=w.habitats||[]
 const channels=rooms.map(h=>{
  const m=instruments(w,h)
  const op=(action,label,disabled)=>button('protection:'+action+':'+h.id,label,'',disabled)
  return '<div class="room28"><div class="spread"><b>#'+h.id+'　'+fmt(h.pressure,2)+' kPa</b><em>'+fmt(h.kelvin)+' K　'+fmt(h.kw,2)+' kW</em></div>'+
   item('O₂ / CO₂',fmt(m.o2,2)+' / '+fmt(m.co2,3)+' kPa')+
   item(D('Leak / time to 12 kPa O₂','漏れ / O₂ 12 kPa まで'),fmt(m.leak,4)+' g/s · '+(Number.isFinite(m.seconds)?duration(m.seconds):'—'))+
   item(D('Seal / scrubber wear','継ぎ目 / 吸着器の消耗'),fmt(m.wear*100)+'% / '+fmt(m.scrubber*100)+'%')+
   item(D('Fire index / annual dose','火災指数 / 年間線量'),(m.fire?D('Fire · ','火災 '):'')+'×'+fmt(m.fireIndex,2)+' / '+fmt(m.annual)+' mSv')+
   (h.depth>0?item(D('Depth / annual limit used','土被り / 年間限度に占める割合'),fmt(h.depth,2)+' m / '+fmt(100*m.annual/limits.annual)+'%'):'')+
   group(button('rooms:'+h.id,D('Hatches','扉・隔離')),op('inspect',h.inspection?duration(h.inspection):D('Service','点検・整備'),!!h.inspection),
    op('backup',D('Backup','予備へ')),op('extinguish',D('Extinguish','消火'),!!h.agentUsed),op('vent',h.vent?D('Seal','排気停止'):D('Vent','排気')))+
    small(h.checkedAt!=null?D('Last check ','最終点検 ')+duration(w.t-h.checkedAt)+D(' ago','前'):D('No service record','点検記録なし'))+'</div>'
 }).join('')
 return '<div class="highlights">'+strip(D('Incident-free','無事故滞在'),days(c.quiet)+D(' d',' 日'),D('Trust ','信頼 ')+fmt(c.trust*100,0)+'%')+
  strip(D('Paid compensation','補償支出'),fmt(c.compensation||0,2)+' Cr',D('Investigations ','調査 ')+(c.cases||0))+
  strip(D('Backup / spares','予備吸着器 / 部材'),c.backup+' / '+c.spares,D('Water recovery ','水回収率 ')+fmt(c.recycle*100,0)+'%')+'</div>'+
  alerts(w,ui)+group(...rooms.filter(residential).sort((a,b)=>Number(b.use==='refuge')-Number(a.use==='refuge')).map(h=>
   button('residents:shelter:'+h.id,(h.use==='refuge'?D('Refuge #','退避室 #'):D('Shelter #','退避 #'))+h.id+' · '+fmt(100*(shelter(w,h)?.sand||0))+' cm')),
   button('residents:resume',D('Return to quarters','退避を解除')),button('residents:return',D('Emergency return','緊急帰還'),'hot'))+
  small(D('Predictions omit makeup gas. Close connecting hatches to isolate a leak. Service needs a crew member and seal kit or a preloaded patch.','減圧予測は補充なし。隔離は「扉・隔離」で内扉を閉鎖。点検には作業者と部材、または搭載済み補修材が必要。'))+
  '<div class="residentGrid">'+channels+'</div>'+
  (rooms.length?card(D('Thickness and dose · annual forecast','遮蔽厚と年間線量の予測')+' #'+rooms[0].id,group(...[0,.125,.25,.5,1,2,3].map(s=>small(s*100+' cm　'+fmt(forecastDose(w,rooms[0],s))+' mSv')))+
  small(D('Includes expected particle events. For stays over 30 days, plan 2 m or underground quarters.',
   'フレアの期待値を含む。30 日超は砂 2 m 級または地下。'))+doseLimits(D)):'')+
  group(button('inquiry',D('Corrective actions','勧告の実施状況')),button('stopOptions',D('Playback alerts','早送りの設定')))
}
function reportSections(w,r,ui,brief){
 const {D,ja,elapsed}=ui
 const headline=(r.room?D('Compartment #','区画 #')+r.room:D('Field','船外'))+'　'+hazardText(r.key,ja).name+
  '　'+r.name+D(' · ',' さん　')+r.role+'　'+names(D,r.outcome)
 const status=r.outcome==='warning'?
  D('Realistic outcome under the same conditions · ','同じ条件で現実設定なら')+names(D,realisticOutcome(r.key))+D('. Intro · no personal harm.','の危険。入門のため人的被害なし。'):
  (recommendations(w,r)?D('Verified','対策を確認'):D('Action pending','対策未確認'))+'　'+D('Compensation ','補償 ')+fmt(r.compensation,2)+
  ' Cr　'+D('Hold until ','操業停止期限 ')+'T + '+elapsed(r.until)
 const body=findings(r,ui)
 return [['',headline],...(brief?[body[1],body.at(-1)]:body),['',status]]
}
export function reportText(w,r,ui,brief=false){
 return reportSections(w,r,ui,brief).map(([title,body])=>title?title+'　'+body:body)
}
function inquiry(w,ui,brief){
 const {D,button}=ui,c=w.crew
 return group(button('brief',brief?D('Full report','詳細表示'):D('Short report','簡易表示')),
  button('protection:review',D('Verify and reopen','勧告を照合して再開'),'hot',!canReopen(w)))+
  alerts(w,ui,true)+
  (c.suspended&&!c.withdrawn?small(D('When the production hold expires, verify every outstanding recommendation. Crew flights remain suspended pending review.',
   '操業停止期限の後、今回の勧告すべての実施を確認して有人便を再開します。')):'')+
  (c.reports.length?c.reports.map((r,i)=>'<article class="inquiry"><div class="cap">'+D('Investigation report ','事故調査報告書 ')+String(i+1).padStart(3,'0')+'　/　'+ui.elapsed(r.t)+'</div>'+
   reportSections(w,r,ui,brief).map(([title,line],j)=>j?'<p>'+(title?'<strong>'+title+'</strong> ':'')+line+'</p>':'<h3>'+line+'</h3>').join('')+'</article>').reverse().join(''):
  '<p>'+D('No reports on file.','事故の記録はありません。')+'</p>')
}
export function evaButtons(w,{D,button},short=false){
 const c=w.crew,e=c.eva
 if(!e){
  const charging=w.habitats.find(h=>h.id===c.lock)?.suitKW
  return group(button('suit:prepare',D('Suit up','着替え・予備呼吸'),'hot'),
   c.suit?button('suit:charge',charging?D('Stop refill','補充を停止'):D('Refill','充電・補充')):'',
   c.suit&&c.suits?button('suit:fresh',D('Use new suit','次回は新品を使用'),c.fresh?'sel':''):'')
 }
 const b=k=>button('suit:'+k,k==='pickup'&&e.part?D('Return part','部品返却'):names(D,k))
 if(e.phase==='pressurize')return group(button('suit:return',D('Open inner hatch early','再加圧を待たず内扉を開ける')))
 if(e.phase!=='outside')return group(e.phase==='ready'?button('suit:exit',D('Open and exit','外扉を開けて出る'),'hot'):'',
  ['ready','breathe','transfer'].includes(e.phase)?b('return'):'')
 const actions=e.fallen?['rise']:short?['inspect','sample',e.part?'replace':'pickup','patch']:['inspect','sample','pickup','replace','calibrate','patch']
 return group(...actions.map(b),button('suit:visor',D('Visor','日よけ')),
  b('return'),short?button('suits',D('Tasks','作業指示')):button('helmet',D('First person','一人称へ'),'hot'))
}
function suits(w,ui){
 const {D,button,duration}=ui,c=w.crew,e=c.eva,s=evaStatus(w)
 const out=e?.phase==='outside'
 const targets=out?evaTargets(w):[]
 const t=e?.task
 const stage=t?.action==='replace'?[D('Gauge mount','取付部を測定'),D('Clamp spare','交換品を保持'),D('Seat and tighten','装着・締付')][t.stage]:''
 const machine=id=>id.startsWith('rover')?D('Mining rover ','採掘ローバー ')+String(Number(id.slice(5))+1).padStart(2,'0'):
  id.startsWith('habitat')?D('Room ','区画 ')+id.slice(7):id
 const part=k=>({blade:D('Blade','刃'),wheels:D('Wheel','車輪'),bearings:D('Bearing','軸受'),drive:D('Drive','駆動'),
  joints:D('Joint','関節'),seals:D('Seal','シール'),mesh:D('Screen','網'),lining:D('Lining','内張り'),
  tracker:D('Tracker','追尾機構'),surface:D('Surface','受け面')})[k]||k
 const supplies=s.suit?item(D('O₂ / power / coolant','酸素 / 電池 / 冷却水'),kg(s.suit.oxygen)+' · '+fmt(s.suit.kwh,3)+' kWh · '+kg(s.suit.water)):''
 return '<div class="highlights">'+strip(D('Suit','与圧服'),SUIT.pressure+' kPa',SUIT.kg+' kg　O₂')+
  strip(D('Status','状態'),e?names(D,e.phase):D('Stowed','収納中'),e?duration(t?.left||s.left||0):D('Sealed sets ','未開封 ')+c.suits)+
  strip(D('Replacements','部品交換'),c.replacements,e?stage||names(D,t?.action||e.auto||''):D('On site','現地作業'))+'</div>'+
  supplies+(e?item(D('Time left / walk back','残り時間 / 帰路徒歩'),duration(s.remaining)+' / '+duration(s.back))+
    item(D('Speed / grip / damage','速度 / 握力 / 損傷'),fmt(s.speed,2)+' m/s　'+fmt(s.grip)+' N　'+fmt(100*e.suit.damage)+'%')+
    (out?item(D('Depot / nearby / carried','部品庫まで / 近傍 / 運搬中'),fmt(s.depot)+' m　'+(machine(s.target)||'—')+'　'+(e.part?part(e.part.part):kg(e.sample))):'')+
    (e.inspection?item(D('Inspection · wear','点検・摩耗率'),machine(e.inspection.target)+'　'+fmt(100*e.inspection.wear)+'%'):'')+
    (e.phase==='pressurize'?warning(D('Opening early mixes air with the next room.','再加圧前に開けると、隣の区画も減圧します。')):'')+
    (e.error?warning(flightError(e.error,D)):''):'')+
  evaButtons(w,ui)+
  (out?card(D('Delegate field work','船外作業を任せる'),group(button('suit:assign:sample',D('Collect soil','土の採取')),button('suit:assign:inspect',D('Inspection','点検')),
   button('suit:stop',D('Cancel task','移動・作業を中断')))+targets.map((t,i)=>item(machine(t.target)+' · '+part(t.part)+' '+kg(t.kg),group(
    e.part?'':button('suit:pickup:'+i,D('Pick up','受領')),button('suit:assign:'+i,D('Delegate replacement','交換を依頼'))))).join('')):'')+
  card(D('Procedure','作業手順'),small(D('Prebreathe at the lock, open the hatch, walk to the depot, pick up a part and carry it to the machine. Order the return separately.',
   '空気室で予備呼吸後に外扉を開け、ドックで部品を受領し対象まで歩いて交換。帰路は別に指示してください。'))+
    item(D('Prebreathing · air / mix / O₂','予備呼吸　空気 / 混合 / 酸素'),['air','mix','oxygen'].map(m=>fmt(prebreath(m)/60,0)).join(' / ')+D(' min',' 分'))+
    small(D('WASD or left stick to walk. Drag to look. V visor · R return · Esc leave view. Seated VR supports position steps.','WASD または左スティックで移動、ドラッグで視線。V 日よけ、R 帰還、Esc 視点終了。着座 VR は段階移動表示に対応。')))
}
export function residentPanel(w,tab,ui,brief){
 const {D,button}=ui,c=w.crew
 const tabs={people:D('People','人'),safety:D('Safety','安全'),suits:D('Spacewalk','船外活動'),inquiry:D('Reports','調査報告書')}
 const header='<div class="financeNav">'+Object.entries(tabs).map(([k,t])=>button(k,t,tab===k?'sel':'')).join('')+'</div>'
 const policy={
  intro:D('Warnings with counterfactual findings only.','入門　警告と、放置した場合の予測を記録。'),
  standard:D('Enhanced rescue equipment limits harm to injury. Emergency return is available.','標準　救命設備の性能を高く仮定し、負傷まで。緊急帰還を指示できます。'),
  realistic:D('Limited rescue capacity. Unresolved hazards can be fatal.','現実　救命能力には限界があり、危険を放置すると死亡に至る場合があります。')
 }
 return '<div class="residents">'+(tab==='people'?'':header)+(tab==='inquiry'?inquiry(w,ui,brief):!c.enabled?settingsHTML(w,ui,brief):
  tab==='safety'?safety(w,ui):tab==='suits'?suits(w,ui):people(w,ui))+
  (tab==='people'?fold('crewTabs',D('Spacewalks, safety and reports','船外活動・安全と調査報告書'),header):'')+
  '<p class="hint">'+policy[w.realism.preset]+'</p><div id="residentError" role="status" class="red"></div></div>'
}
