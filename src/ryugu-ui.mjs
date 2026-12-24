import {DAY,windows,transfer,ryuguSky,maxAu} from './ryugu-orbit.mjs'
import {launchQuote,returnedCarbon,defaultSite,returnClear,delivery} from './ryugu.mjs'
import {cruiseLoad,cruisePower,expeditionPlan,payloadCapacity,podBudget,trim} from './ryugu-flight.mjs'
import {craftDraft,craftLoad,launchBraces} from './ryugu-craft.mjs'
import {craftEstimate,arrivalSun} from './ryugu-estimate.mjs'
import {craftDesk,craftManifest} from './ryugu-craft-ui.mjs'
import {directLimit,lunarLimit} from './ryugu-direct.mjs'
import {warpButtons} from './ryugu-clock.mjs'
import {podInventory} from './ryugu-pods.mjs'
import {fold} from './panel.mjs'
import {products} from './ryugu-surface.mjs'
import {WORLD} from './ryugu-world.mjs'
import {itemName,tierName} from './manifest.mjs'
import {FIRST_ROCKETS} from './physics.mjs'
import {orbitalStock} from './orbit-market.mjs'
import {launchCost} from './economy.mjs'

const n=(v,d=1)=>Number.isFinite(v)?v.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—'
const line=(label,value)=>'<div class="bookLine"><span>'+label+'</span><b>'+value+'</b></div>'
const group=body=>'<div class="flex wrap">'+body+'</div>'
const metric=(label,val)=>'<div><small>'+label+'</small><b>'+val+'</b></div>'
const field=(k,label,v,min,max)=>'<label>'+label+'<input type="number" name="'+k+'" min="'+min+'"'+
 (max==null?'':' max="'+max+'"')+(k==='g'?' step="any"':'')+' value="'+(v??'')+'"></label>'
const warn=s=>s?'<p class="caution">'+s+'</p>':''
const errors={
 directTank:['The arrival burn needs more than the upper stage can hold (1,800 kg).','到着時に速度を合わせる燃料が、上段のタンクに入る 1,800 kg を超えます。'],
 returnFuel:['There was not enough fuel for the return flight.','帰りの燃料が足りませんでした。'],
 stock:['Parts missing at the lunar dock','月の倉庫に足りない物'],load:['Acceleration exceeds the frame rating. Check the cradle and acceleration.','加速に機体が耐えられません。射出用の補強台と加速度を確認してください。'],
 lox:['The lunar tanks lack oxygen and hydrogen.','月の貯槽の酸素と水素が足りません。'],
 payload:['One load exceeds the capacity of the site rover.','1 回の荷物が工事担当の採掘ローバーの最大積載量を超えています。'],
 pod:['No small lander is ready yet. Convert an empty one to hydrogen, refuel, stow the hose and cancel reuse.','使える小型着陸機がまだ在りません。空の機体を水素用に改装し、給油後にホースを回収して、再使用の予約を外します。'],
 rover:['The site rover needs an arm and an empty tray. Check its current task.','工事担当の採掘ローバーに腕が必要です。作業と荷台の空きを確認してください。'],
 stage:['The upper stage cannot carry this load on these dates.','この日程では上段ロケットに積める燃料か、打ち上げられる重さを超えます。'],
 launchFailed:['Launch from Earth failed.','地球からの打ち上げに失敗しました。'],
 mass:['This spacecraft is too heavy for this flight.','この便には機体が重すぎます。'],
 fund:['There is not enough money to place this order.','発注に必要な資金が足りません。'],
 busy:['Another mission or loading job is in progress.','別の遠征か積み込みが進行中です。'],
 builder:['A builder is needed to load the mass driver.','マスドライバーへの積み込みに結合ロボットが必要です。'],
 site:['No route to the loading point.','積み込み場所まで走れる道がありません。'],
 invalid:['Check the load, landing site and dates. A flight takes 60–730 whole days.','機材と着地点、日付を確認してください。飛行日数は 60〜730 日の整数です。'],
 late:['Departure has passed or there is too little time to prepare.','出発時刻を過ぎたか、準備が間に合いません。'],
 orbit:['No path connects these positions in the chosen time.','この日数で 2 つの位置を結べる経路がありません。'],
 cold:['The circuit board failed in the cold.','冷えて基板が故障しました。'],escape:['The spacecraft flew off into space.','機体が宇宙へ飛び去りました。'],
 warm:['Cooling was insufficient for too long.','冷却が追いつかず、燃料を保冷できなくなりました。'],intercept:['The upper stage missed the payload.','荷物が上段ロケットに届きませんでした。'],
 descent:['The landing failed or the site was blocked.','降下に失敗したか、着地点がふさがっていました。'],
 tracker:['The solar tracker wore out.','太陽電池を太陽へ向ける装置が摩耗しました。'],drive:['The drive failed.','駆動部が故障しました。'],
 chip:['The control chip failed.','制御用チップが故障しました。'],battery:['The battery ran out.','電池が切れました。'],
 state:['The spacecraft could not carry out the plan on receipt. Check grip and sample mass.','計画が届いた時の状態では実行できません。岩をつかんでいるか、試料があるか確認してください。'],
 down:['Check the base and power to its radio.','基地の状態と通信機への給電を確認してください。'],
 missing:['No mass driver yet. It needs a guideway, power and storage.','マスドライバーはまだ在りません。射出路、電源と蓄電設備が必要です。'],
 length:['The guideway is too short for acceleration and braking.','加速と制動に必要な射出路の長さが足りません。'],
 capacity:['The rail sections cannot store enough electricity.','射出路の各区間に蓄えられる電力が足りません。'],
 peak:['The switches cannot supply enough power at once.','開閉器が一度に流せる電力を超えています。'],
 force:['The installed coils cannot push or brake this mass.','この重さの加速か制動には、区間のコイルが足りません。'],
 bucket:['The sled is missing or too small. Fit a larger one at the rail head.','台車がないか、小さすぎます。射出路の始点で台車を交換してください。'],
 broken:['A broken section needs repairs.','射出路に壊れた区間があります。修理が必要です。'],
 railLoss:['The supports broke. The spacecraft and sled were lost.','射出路の支えが壊れ、機体と台車を失いました。'],
 model:['This is outside the model’s range.','この先はモデルの範囲外です。'],
 range:['Check the acceleration and payload.','加速の設定と荷物の重さを確認してください。']
}
const reason=(k,{D,txt})=>errors[k]?D(...errors[k]):txt(k)
export {reason as ryuguError}
const labels={
 missed:['Loading ran late','積み込みが間に合いませんでした'],
 preparing:['Preparing to leave','出発準備中'],out:['Flying to Ryugu','リュウグウへ飛行中'],back:['Returning to the Moon','月へ帰還中'],home:['Landed on the Moon','月に到着'],lost:['Spacecraft lost','機体を失いました'],
 hover:['Waiting above Ryugu','上空で待機中'],descent:['Descending','地表へ降下中'],landed:['On the ground','地表に着きました'],grip:['Gripping a rock','岩をつかむ途中'],fixed:['Holding a rock','岩をつかんでいます'],wait:['Waiting','待機中'],drive:['Spinning the wheels','車輪を回しています'],
 hop:['In flight','飛行中'],mine:['Digging','掘っています'],heat:['Heating','加熱中'],failed:['Offline','故障']
}
export function phaseName(m,D){
 return m?D(...labels[m.phase==='surface'?m.surface.phase:m.phase]):D('Plan a flight','行き方と機体')
}
export function ryuguLink(w,{button,D}){
 const m=w.ryuguReport?.mission
 return fold('ryugu',D('Ryugu','リュウグウ')+'　'+phaseName(m,D),
  button('ryugu',D('Plan a flight or check status','行き方と遠征の状況'))+
  (m?'<p>'+D('Carbon delivered to the Moon','月に届いた炭素')+'　'+n(returnedCarbon(w),4)+' / 100 kg</p>':''))
}
export function viewLinks({button,D}){
 return button('ryView:ryuguMap',D('Map · M','地図 M'))+button('ryView:ryugu',D('Close up','近くで見る'))+button('ryView:ryuguBody',D('All of Ryugu','全景'))+button('ryView:ryuguSky',D('Sun & Earth','太陽と地球'))
}
export function newDraft(t){
 const day=Math.ceil(t/DAY+4)
 // The largest launcher gives a diagnostic ceiling if no flight is possible.
 return {day,days:300,route:'lander',tier:'heavy',autoTier:true,...craftDraft(),g:90,brace:true,backDay:null,backDays:300,grams:0,...defaultSite}
}
// Resolve the displayed choice before quoting, comparing or sending. Never
// replace a manual selection, even when a heavier spacecraft won't fit.
export function launcherOptions(w,d){
 const {out,mass}=launchQuote(w,{...d,route:'earth'})
 const rows=Object.entries(FIRST_ROCKETS).map(([tier,rocket])=>({
  tier,cost:launchCost(rocket,w.economy),...out&&directLimit(out,tier)
 }))
 const best=rows.filter(a=>a.limit>=mass).sort((a,b)=>a.cost-b.cost)[0]
 return {rows,mass,best,tier:d.autoTier?best?.tier??'heavy':d.tier}
}
function launcherChoice(d,{rows,best,mass,tier},{D,button,ja,credits}){
 const choices=rows.map(a=>button('ryTier:'+a.tier,tierName(a.tier,ja)+' · '+
  (a.limit!=null?n(a.limit,0)+' kg · ':'')+credits(a.cost),tier===a.tier?'sel':'')).join('')
 const choice=best?D(tierName(best.tier,ja)+' has the lowest launch price for '+n(mass,3)+' kg on these dates.',
  'この日程で '+n(mass,3)+' kg を運べる中で、打ち上げ料金が最も安いのは'+tierName(best.tier,ja)+'です。'):
  D('No launcher can deliver this spacecraft on these dates.','この日程で機体を届けられるロケットがありません。')
 const tank=rows[0].tank
 const capped=rows.filter(a=>a.ideal>=tank).map(a=>tierName(a.tier,ja))
 const why=capped.length?D(capped.join(' and ')+' · The upper stage can carry only 1,800 kg of fuel for braking at arrival. That limits the spacecraft to '+n(tank,1)+' kg.',
  capped.join('・')+'は到着時の減速に使う上段のタンクに、燃料が 1,800 kg までしか入りません。機体の上限は '+n(tank,1)+' kg です。'):''
 return group(choices)+(d.autoTier?'':button('ryTier:auto',D('Restore lowest price','最安の選択に戻す')))+
  '<small>'+choice+' '+D('Earth-built parts. Buttons show payload limit and launch price only.','地球製の部品を購入します。ボタンの数字は機体の上限と打ち上げだけの料金です。')+'</small>'+
  (why?'<small>'+why+'</small>':'')
}
const routes={lander:['Lunar lander + upper stage','月の着陸機と上段ロケット'],driver:['Mass driver + upper stage','マスドライバーと上段ロケット'],earth:['Direct from Earth','地球から直接送る']}
const name=(k,{D,ja})=>k==='lBuilder'?D('Moon-made builder','月で作った結合ロボット'):k==='lRover'?D('Moon-made rover','月で作った採掘ローバー'):k==='pv'?D('Unused lunar solar panel','月で作った新品の太陽電池'):k==='reflector'?D('Unused lunar mirror','月で作った新品の鏡'):itemName(k,ja)
function shortages(q,ui){
 const {D}=ui
 const missing=q.need?.map(k=>name(k,ui)).join(' / ')
 const failure=q.shot?.structure?.first,impact=q.shot?.prediction&&!q.shot.prediction.nominal.capture
 const warning=failure?D('Supports predicted to fail at ','支えが壊れる見込み　')+n(failure.at,0)+' m · '+n(failure.stress,2)+' ×':
  impact?D('Predicted to miss the upper stage.','予測では上段ロケットと合流できません。'):''
 return (q.err?reason(q.err,ui):D('Ready to book','予約できます'))+(warning?'　'+warning:'')+
  (missing?(q.err==='stock'?'　':'　'+reason('stock',ui)+'　')+missing:'')
}
const date=(day,D)=>D('Day ','')+n(day,0)+D('',' 日目')
export function ryuguGuide(w,ui){
 const {D,button,duration}=ui,m=w.ryuguReport?.mission
 const active=m&&!['lost','home'].includes(m.phase)
 const sample=newDraft(w.t),examples=windows(w.t+4*DAY)
 // A comparison only. Never assign the example to the player's draft.
 const a=active?m.out:examples.find(leg=>{
  const draft={...sample,route:'earth',day:leg.start/DAY,days:leg.days}
  return !launchQuote(w,{...draft,tier:launcherOptions(w,draft).tier}).err
 })||examples[0]
 const d={...newDraft(w.t),day:a.start/DAY,days:a.days}
 if(!active)d.tier=launcherOptions(w,d).tier
 return fold('ryGuide',D('Ryugu · flights, radio and equipment','リュウグウ　行き方・通信・必要な物'),
 '<p>'+D('Ryugu is an asteroid orbiting the Sun near Earth’s orbit. Its gravity is so weak that digging can push a machine off the ground.','リュウグウは地球の軌道の近くで太陽を回る小惑星です。重力がとても弱く、掘る反動でも機体が浮きます。')+'</p>'+
 line(active?D('This flight','この便'):D('Example with the initial load','既定の機体での例'),date(d.day,D)+D(' · one way ',' 発・片道 ')+d.days+D(' days',' 日'))+
 line(D('Radio delay each way on arrival','到着時の電波の遅れ（片道）'),duration(ryuguSky(a.end).delay))+
 (m&&!['home','lost'].includes(m.phase)?'<p>'+phaseName(m,D)+'</p>':Object.entries(routes).map(([route,label])=>
  '<p><b>'+D(...label)+'</b>　'+shortages(launchQuote(w,{...d,route}),ui)+'</p>').join(''))+
 '<p>'+D('On the map you can choose a landing point, jump, hold a rock, dig and heat a sealed bag with sunlight. Send your own sequence of work. The return flight carries sealed samples to a place you choose on the Moon.','地図で降りる所と跳ぶ先を選べます。岩をつかんで地面を掘り、袋を閉じて太陽の熱で水や気体を取り出せます。作業は自分で並べて送ります。帰りは月面で選んだ場所へ密閉容器を届けられます。')+'</p>'+
 button('ryugu',D('Explore flights to Ryugu','リュウグウへの行き方を見る'),'hot'))
}
function yieldBox(p,D){
 return '<div class="ryMetrics">'+metric(D('Water','水'),n(p.water,3)+' kg')+metric(D('Carbon','炭素'),n(p.carbon,4)+' kg')+
  metric(D('Nitrogen','窒素'),n(p.nitrogen,4)+' kg')+metric(D('Sulfur','硫黄'),n(p.sulfur,4)+' kg')+'</div><small>'+
  D('Carbon, nitrogen and sulfur are bound in the sealed gases.','炭素、窒素、硫黄は密閉した気体に含まれる量です。')+'</small>'
}
function table(d,back,from,{D,button},direct=false){
 const list=windows(from,back,direct)
 return '<h3>'+D('Other dates · select a row','日程の候補　行を押して選ぶ')+'</h3><div class="spread"><small>'+D('Departure / days in flight','出発日 / 飛行日数')+'</small><small>'+D('Required speed change (km/s)','必要な速度の変化（km/s）')+'</small></div><div class="ryWindows">'+list.map(a=>{
  const t=a.start/DAY,dv=a.dv/1000
  return button('ryPick:'+t+','+a.days+','+Number(back),
   '<span>'+t+'</span><span>'+a.days+'</span><i><b style="width:'+Math.min(100,dv*5)+'%"></b></i><strong>'+n(dv,2)+'　›</strong>',
   (back?d.backDay:d.day)===t&&(back?d.backDays:d.days)===a.days?'sel':'')
 }).join('')+'</div><small>'+D('One candidate per roughly 100 days. For lunar departures the comparison uses a single burn at the surface. Correction fuel is separate.','約 100 日ごとに探した候補です。月発の比較では地表で一度に加速すると仮定。途中で経路を直す燃料は別です。')+'</small>'
}
function charts(d,back,budget,{D},direct){
 const budgetData=JSON.stringify(budget).replaceAll('"','&quot;')
 const label=back?D('Return fuel','帰りに必要な燃料'):direct?D('Payload at Ryugu','届けられる質量'):D('Upper-stage propellant','上段に必要な燃料')
 return '<div class="ryPlots"><section><h3>'+D('Looking down on the Sun','太陽を中心に上から見た位置')+'　<output id="ryEpochText"></output></h3>'+
 '<canvas id="ryOrbit" aria-label="'+D('Solar orbits and selected route','天体の軌道と選んだ経路')+'"></canvas>'+
 '<div class="ryNav"><button data-epoch="now">'+D('Now','いま')+'</button><input aria-label="'+D('Preview date','図の日付')+'" type="range" id="ryEpoch" step="1"><button data-epoch="start">'+D('Leave','出発')+'</button><button data-epoch="end">'+D('Arrive','到着')+'</button></div>'+
 '<small>'+D('Click the gold flight path to preview a date. Left drag to pan, middle or Alt + left drag to rotate, wheel to zoom.',
 '黄色の飛行経路を押すと、その日の位置を確認できます。左ドラッグで移動、中または Alt＋左ドラッグで回転、ホイールで拡大縮小。')+'</small>'+
 '<button data-orbit-reset>'+D('Reset view','視点を戻す')+'</button></section>'+
 '<section><h3>'+D('Flight days ↑　Departure day →','縦は飛行日数　横は出発日')+'　<output id="ryCursor"></output></h3>'+
 '<canvas id="ryDates" data-budget="'+budgetData+'" aria-label="'+label+'"></canvas>'+
 '<div class="spread wrap"><small>'+label+' (kg)　'+(direct?D('More','多い'):D('Less','少ない'))+' <i class="ryScale"></i> '+(direct?D('Less','少ない'):D('More','多い'))+'</small><button data-fit>'+D('Wider range','広く見る')+'</button></div>'+
 '<small>'+D('Click to pick a date. White circles mark candidates. Gray means too early or no path. Left drag to pan, wheel or pinch to zoom.','押して日程を選びます。白い丸は候補、灰色は準備が間に合わないか経路がない日です。左ドラッグで移動、ホイールかピンチで拡大縮小。')+'</small></section></div>'
}
function dateInput(d,back,D){
 return '<div class="ryFields">'+field(back?'backDay':'day',D('Departure day','出発日'),back?d.backDay:d.day,0,1e6)+
  field(back?'backDays':'days',D('Flight days','飛行日数'),back?d.backDays:d.days,60,730)+'</div>'
}
const backArc=d=>Number.isInteger(d.backDay)&&d.backDay>=0&&d.backDay<=1e6&&Number.isInteger(d.backDays)&&d.backDays>=60&&d.backDays<=730?transfer(d.backDay*DAY,d.backDays,true):null
function outbound(w,d,ui){
 const {D,button,ja,credits,elapsed}=ui,direct=d.route==='earth',rail=d.route==='driver'
 const launchers=launcherOptions(w,d)
 d={...d,tier:launchers.tier}
 const all=Object.keys(routes).map(route=>{
  const a=launchQuote(w,{...d,route})
  if(a.out)a.limit??=lunarLimit(a,w)
  return a
 })
 const q=all[Object.keys(routes).indexOf(d.route)],{out,upper,shot}=q
 const back=backArc(d),load=craftLoad(d)
 const range=table(d,false,w.t+4*DAY,ui,direct)
 const options=group(Object.entries(routes).map(([k,label])=>button('ryRoute:'+k,D(...label),d.route===k?'sel':'')).join(''))
 const propulsion=direct?launcherChoice(d,launchers,ui):
  rail?'<div class="ryFields">'+field('g',D('Acceleration · g','加速（地球の重力の何倍か）'),d.g,0)+
   field('braces',D('Launch cradles · 12 kg each','射出用の補強台（1 台 12 kg）'),d.braces??launchBraces(d),0)+'</div>'+
   '<small>'+D('Assumption · 30 g for the frame, plus 90 g per cradle from Earth. Include the load from bends.',
    '仮定　機体は 30 g まで。地球から取り寄せた補強台 1 台ごとに 90 g 増えます。曲がる所でかかる力も含めます。')+'</small>':''
 const jump=group(button('ryScroll:craft',D('Choose hardware ↓','機体を選ぶ ↓'))+button('ryScroll:compare',D('Compare routes ↓','経路を比べる ↓'))+
  button('ryScroll:quote',D('Check costs & order ↓','費用と発注 ↓')))
 const top=options+propulsion+jump+charts(d,false,{mass:load.mass||1,tier:d.tier,match:upper?.match??927.8964,
  speed:rail&&out?q.interceptSpeed:0},ui,direct)
 const compare='<section class="ryCompare"><h3>'+D('Same dates and settings · choose a route','同じ日程と構成で比べる　経路を選択')+'</h3>'+
  all.map((a,i)=>{
   const k=Object.keys(routes)[i],cap=a.limit??0
   const p=craftEstimate({...d,route:k},back)
   const usable=a.out&&!a.err&&a.mass<=cap+1e-6&&(!back||back.start>a.out.end)
   const summary='<strong>'+D(...routes[k])+'</strong><span>'+D('Limit ','上限 ')+n(cap,1)+' kg</span><span>'+
    (a.upper?.tier?credits(a.upper.fee):'—')+'</span><span>'+D('Arrive ','到着 ')+(a.out?date(a.out.end/DAY,D):'—')+'</span><span>'+
    D('Sample ','試料 ')+(usable?n(p.cargo,3)+' kg':'—')+'</span><small>'+shortages(a,ui)+'</small>'
   return button('ryRoute:'+k,summary,k===d.route?'sel':'')
  }).join('')+'<small>'+D('Limits include spacecraft fuel. Lunar prices cover a new upper stage. Direct prices include hardware. Return estimate uses your dates or, for comparison, day 1,887 + 250 days.','上限は機体の燃料込みです。月発の費用は今回注文する上段便、地球発は機体込みです。試料は選んだ復路、未選択なら比較用の 1,887 日目発・250 日で予測します。')+'</small></section>'
 let html=dateInput(d,false,D)
 if(out){
  const p=arrivalSun(out.end,q.kit,w.winter?.assumptions)
  html+='<div class="ryMetrics">'+metric(D('Arrival','到着日'),date(out.end/DAY,D))+metric(D('Spacecraft','送り出す機体'),n(q.mass,3)+' kg')+
   metric(D('Payload limit','届けられる上限'),n(q.limit)+' kg')+metric(D('Cost now','今回の費用'),upper.tier?credits(upper.fee):'—')+'</div>'+
   line(D('Distance from Sun on arrival','到着時の太陽からの距離'),n(p.au*149.5978707,1)+D(' million km',' 百万 km'))+
   line(D('Solar power above the equator on arrival','到着時の発電見込み（赤道上空）'),n(p.watts,0)+' W')+
   line(D('Daylight peak / daylight average','昼の最大 / 昼の平均'),n(p.peak,0)+' / '+n(p.mean,0)+' W')+
   line(D('Night per rotation','1 自転のうち夜の長さ'),n(p.night/3600,2)+' / '+n(p.period/3600,2)+D(' h',' 時間'))+
   '<small>'+D('Estimated for the first rotation at 0° longitude, 20 m above the equator. Night starts when the Sun drops below the local horizon.',
    '到着から 1 自転、赤道の経度 0°、上空 20 m での予測です。太陽の高さが 0° 以下の時間を夜とします。')+'</small>'+
   line(D('Upper-stage propellant','上段ロケットの燃料'),n(upper.fuel+upper.positioning)+' kg')+
   (!direct?line(D('Lunar propellant · stored / needed','月の推進剤　貯槽 / 必要量'),n(orbitalStock(w,'propellant'))+' / '+n(q.fuel)+' kg'):'')+
   (shot?.total?line(D('Rail · built / needed','射出路　現在 / 必要な長さ'),n(w.driver?.length||0,0)+' / '+n(shot.total,0)+' m'):'')
 }
 if(rail){
  const stress=shot?.structure?.stress
  if(shot?.speed)html+=line(D('Spacecraft load / rating','機体にかかる加速 / 耐えられる加速'),n(shot.payloadG,2)+' / '+n(q.rating,0)+' g')+
   line(D('Sled mass · fitted / needed','台車の重さ　現在 / 必要'),n(w.driver?.length?shot.bucket:0,0)+' / '+n(shot.requiredBucket,0)+' kg')
  if(stress!=null)html+=line(D('Support load ÷ limit','支えにかかる力 / 限界'),n(stress,2)+' ×')+
   (stress>1?warn(D('The rail supports are predicted to fail. Firing could cost you the spacecraft and sled.','射出路の支えが、予測では耐えられません。このまま射出すると機体と台車を失うおそれがあります。')):'')
  else if(w.driver?.length&&w.terrain.estimated)html+=warn(D('The limit excludes support strength and terrain. Check the lunar survey.','上限には支えの強さと地形を含めていません。月の測量結果を確認してください。'))
  if(shot?.prediction&&!shot.prediction.nominal.capture)html+=warn(D('Predicted to miss the upper stage.','予測では上段ロケットと合流できません。'))
 }
 if(q.err)html+=warn(shortages(q,ui))
 if(d.route==='lander'&&!w.port.own?.hydro&&q.err!=='pod')html+=warn(reason('pod',ui))
 if(!direct&&q.fuel>orbitalStock(w,'propellant')&&q.err!=='lox')html+=warn(reason('lox',ui))
 html+=group(button('ryDo:launch',direct?D('Buy and book launch','機体を購入して打ち上げを予約'):D('Order upper stage & start loading','上段を発注して積み込む'),'hot',!!q.err)+
  (!direct?button('ryDo:hold',w.ryuguHold?D('Cancel hold','取り置きを解除'):load.base==='lRover'?D('Reserve the next lunar rover','月で次に作る採掘ローバーを取り置く'):D('Reserve the next lunar builder','月で次に作る結合ロボットを取り置く'),w.ryuguHold?'sel':'',!!w.ryuguRobot||w.driver?.robot?.id===load.base):''))
 if(out)html+='<details data-section="ryParts"><summary>'+D('Details · flight, energy and supply','詳細　飛行・電力・調達先')+'</summary>'+
  line(D('Lift-off','離陸または射出'),elapsed(q.start))+
  line(D('Required speed change (Δv) · injection + correction + matching','必要な速度の変化（Δv）　出発 ＋ 補正 ＋ 到着'),[q.injection,trim,out.arrival].map(v=>n(v,0)).join(' + ')+' m/s')+
   (direct?line(D('After injection / after matching incl. stage','出発直後 / 到着時の上段込み理論値'),n(q.wet)+' / '+n(q.after)+' kg')+
    line(D('Spacecraft alone · rocket limit / 1,800 kg tank limit','機体のみ　ロケットの上限 / 燃料 1,800 kg の上限'),n(q.ideal)+' / '+n(q.tank)+' kg')+
    line(D('Launcher limits before tank cap','上段タンクの制限を掛ける前の上限'),launchers.rows.map(a=>tierName(a.tier,ja)+' '+n(a.ideal)+' kg').join(' / ')):
   rail?line(D('Energy / peak power','電力量 / 最大電力'),n(shot?.energy)+' kWh / '+n(shot?.peak/1000)+' MW'):
   line(D('Lunar ascent including initial fill','月面からの上昇（給油済みの分を含む）'),'1,900 m/s · '+n(q.ascent)+' kg'))+
  line(D('Stage · empty / positioning fuel','上段　本体 / 合流用の燃料'),n(upper.dry)+' / '+n(upper.positioning)+' kg')+
  line(D('Least cruise power / demand','飛行中の最低発電 / 消費電力'),n(q.minimumWatts)+' / '+cruiseLoad+' W')+
  (!direct?'<p>'+D('Reserve the machine before production finishes. Order instruments and a chip from Earth. Keep unused panels and mirrors in store. The spaceport uses ice and electricity to make propellant.','製造が終わる前に機体を取り置きます。装備とチップは地球から補給し、月で作った太陽電池と鏡は未設置のまま残します。宇宙港の液化設備は氷と電力を使います。')+'</p>'+
  group(button('production',D('Production','生産'))+button('supply',D('Order supplies','調達'))+button('spaceport',D('Spaceport','宇宙港'))+button('driver',D('Mass driver','射出設備'))):'')+'</details>'
 return top+'<div class="rySplit"><section>'+html+'</section><section>'+range+'</section></div>'+compare+
  craftDesk(w,d,ui,out,back,q)+group(button('ryScroll:quote',D('Check costs & order ↑','費用と発注 ↑'))+button('ryScroll:plot',D('Change dates ↑','日程を変える ↑')))
}
function returnPlan(w,d,m,ui){
 const {D,button}=ui,a=backArc(d),s=m?.surface,kit=m?.kit||craftLoad(d).kit
 const reserve=m?.reserve??d.reserve,arrival=m?m.out.end:(d.day+d.days)*DAY
 const p=m?.sample||s?.cargo&&s||products(Math.min(kit?.bag??18,kit?.oven??18))
 const sample=d.grams/1000||p.cargo
 const empty=d.backDay==null
 let html=empty?'<p class="ryPrompt">'+D('Choose a departure day from the chart or table below.','下の表か図から出発日を選んでください。')+'</p>':''
 if(a)html+=group(button('ryScroll:site',D('Choose landing site ↓','着地点を選ぶ ↓'))+
  button('ryScroll:quote',D('Check the return flight ↓','帰りの見込み ↓')))
 html+=charts(d,true,{sample,kit:{podDry:kit?.podDry,radio:kit?.radio},reserve},ui,false)
 let left=dateInput(d,true,D)
 if(!empty&&!a)left+=warn(reason('invalid',ui))
 if(a){
  const cap=Math.max(0,payloadCapacity(reserve,a.dv,kit)),fuel=podBudget(sample,a.dv,kit)
  const early=a.start<=arrival||a.start<delivery(w.t,1,kit)
  const sky=ryuguSky(a.end,a)
  left+='<div class="ryMetrics">'+metric(D('Moon arrival','月に着く日'),date(a.end/DAY,D))+metric(D('Sample limit','持ち帰れる上限'),n(cap,3)+' kg')+
   metric(D('Fuel needed / loaded','燃料　必要 / 搭載'),n(fuel,2)+' / '+n(reserve,2)+' kg')+'</div>'+
   line(D('Sample / extra cost','試料 / 追加費用'),n(sample,3)+' kg / 0 Cr')+
   line(D('Distance from Sun / power at arrival','到着時の太陽からの距離 / 発電'),n(sky.au*149.5978707)+' '+D('million km','百万 km')+' / '+n(cruisePower(sky.au))+' W')+
   line(D('Least power / demand','最低発電 / 消費電力'),n(cruisePower(maxAu(a)))+' / '+cruiseLoad+' W')+
   (early?warn(D('The craft or your instructions will not arrive in time.','機体の到着か計画の受信が間に合いません。')):'')+
   (sample>p.cargo?warn(D('Not enough collected sample.','指定した量の試料がありません。')):'')+
   (sample>cap?warn(D('Not enough fuel for this amount.','この重さの試料を運ぶ燃料が足りません。')):'')+
   '<details data-section="ryBack"><summary>'+D('Details · speed change and contents','詳細　必要な速度の変化と中身')+'</summary>'+
   line(D('Departure + correction + capture + descent (Δv)','出発 ＋ 補正 ＋ 月周回 ＋ 降下（Δv）'),[a.departure,trim,a.capture,a.descent].map(v=>n(v,0)).join(' + ')+' m/s')+
   '<small>'+(!s?.cargo?D('One batch assumed','採掘 1 回分の仮定'):D('Selected portion','選んだ分'))+'</small>'+
   yieldBox(Object.fromEntries(['water','carbon','nitrogen','sulfur'].map(k=>[k,p[k]*Math.min(1,sample/p.cargo)])),D)+'</details>'
 }
 const right=table(d,true,Math.max(w.t+DAY,arrival+DAY),ui)
 html+='<div class="rySplit"><section>'+left+'</section><section>'+right+'</section></div>'
 if(!a)return html
 return html+'<div class="rySplit"><section><h3>'+D('Click a lunar landing site','月面で降ろす所を押す')+'　<output id="ryLocation"></output></h3><canvas id="rySite" aria-label="'+D('Lunar landing map','月の着地点の地図')+'"></canvas>'+
  '<small>'+D('Blue points are landers. Left drag to pan, middle or Alt + left drag to rotate, wheel or pinch to zoom. The site is checked again on arrival.',
  '青い点は着陸機です。左ドラッグで移動、中または Alt＋左ドラッグで回転、ホイールかピンチで拡大縮小。着く時にも障害物と傾斜を調べます。')+'</small>'+
  '<button data-site-reset>'+D('Reset view','視点を戻す')+'</button></section><section>'+
  '<div class="ryFields">'+field('x',D('East · m','東へ m'),d.x,-610,610)+field('y',D('North · m','北へ m'),d.y,-610,-6)+field('grams',D('Sample g · 0 for all','試料 g（0 で全量）'),d.grams,0,(kit?.pod||5)*1000)+'</div>'+
  (w.terrain.estimated?warn(D('Ground conditions unverified.','傾斜と障害物は未確認です。')):!returnClear(w,d)?warn(D('Blocked or too steep at present.','いまは障害物か急な傾斜があります。')):'')+
  (m?.phase==='surface'?(!s.cargo||!s.fixed?warn(D('The spacecraft needs a sealed sample and a grip on a rock to leave.','出発には密閉した試料が必要です。機体が岩をつかんでいる時に出発できます。')):'')+
  button('ryDo:return',D('Send return plan','帰りの計画を送る'),'hot',!!w.ryuguReport.pending||!s.cargo):'')+'</section></div>'
}
export function shapeReport(s,D){
 if(s?.releasedRock)return '<small>'+D('Shape updated. Released rock #','地形の更新で岩 #')+
  s.releasedRock+D(' because it is now part of the terrain.',' が地形に含まれたため、爪を放しました。')+'</small>'
 if(s?.raised)return '<small>'+D('The new ground covered the spacecraft. Moved it to 20 m above the surface.',
  '地形の更新で機体が地面に埋まったため、上空 20 m に移しました。')+'</small>'
 return ''
}
function status(w,m,d,ui){
 const {D,button,elapsed}=ui,r=w.ryuguReport,s=m.surface
 if(m.phase==='missed'){
  const q=expeditionPlan(w,{...m,day:d.day,days:d.days})
  return '<p>'+D('The payload remains on the Moon. Check loading and choose a new departure for another upper stage.','荷物は月に残っています。積み込みを確認し、別の上段の出発日を選べます。')+'</p>'+
   dateInput(d,false,D)+(q.err?reason(q.err,ui):button('ryDo:rebook',D('Order another stage','上段を再発注')+' '+ui.credits(q.upper.fee),'hot'))+table(d,false,w.t+4*DAY,ui)
 }
 let html='<h3>'+phaseName(m,D)+'</h3>'+shapeReport(s,D)
 const pending=r.pending
 if(pending)html+='<p class="ryPrompt">'+(pending.action==='return'?D('Return plan sent.','帰りの計画を送りました。'):D('Plan sent.','計画を送りました。'))+
  D(' It reaches the spacecraft at ',' 機体に届くのは ')+elapsed(pending.due)+D('. The spacecraft will check it then.',' です。到着時の状態で実行できるか確かめ、返信します。')+'</p>'
 if(m.failure||m.reject)html+=warn(reason((m.failure||m.reject)==='lox'?'returnFuel':m.failure||m.reject,ui))
 if(m.broken)html+=line(D('Section start / load ÷ limit','壊れた区間の始点 / 限界の何倍か'),n(m.broken.at,0)+' m / '+n(m.broken.stress,2)+' ×')
 if(m.phase==='preparing'){
  html+='<p class="ryPrompt">'+D('Booked. What happens next','予約しました。これから起きること')+'</p><p>'+
   (m.route==='earth'?D('An Earth launch crew prepares the purchased spacecraft and rocket.','地球の打ち上げ担当が購入した機体とロケットを準備します。'):m.route==='driver'?D('The rail head hoist loads equipment and fuel in batches of up to 100 kg. Base power charges each section.','始点の巻上機が機材と燃料を 100 kg 以内に分けて台車に載せます。基地の電力を区間ごとに蓄えます。'):
   D('The site rover carries the hardware and fuel in three trips. The upper stage comes from Earth.','工事担当の採掘ローバーが機材と燃料を 3 回に分けて運びます。上段ロケットは地球から届きます。'))+'</p>'+
   line(D('Lift-off','離陸または射出'),elapsed(m.start))+line(D('Departure for Ryugu','リュウグウへの出発'),elapsed(m.out.start))+
   '<small>'+D('Choose a time below to advance the clock.','下の時刻を押すと、その予定まで早送りします。')+'</small>'
 }
 if(m.phase==='surface')html+=line(D('Bulk density from mass and volume','質量と体積から求めたかさ密度'),n(WORLD.density,1)+' kg/m³')+
  '<p>'+D('On the map, click a destination to descend or jump. Right-click a rock to grip it or the ground to dig. Arrange the work before sending it.','地図で行き先を押すと、降りる場所や跳ぶ先を選べます。岩を右クリックするとつかみ、地面なら掘る作業が計画に入ります。順番を決めてから送れます。')+'</p>'
 if(!['preparing','lost','home'].includes(m.phase))html+=group(viewLinks(ui))
 html+=warpButtons(w,ui)
 if(m.phase==='surface')html+=group(button('ryTab:back',D('Plan the return','帰りの計画を立てる')))
 if(m.phase==='lost'||m.phase==='home')return html
 const sky=ryuguSky(w.t,m.phase==='out'?m.out:m.phase==='back'?m.back:null)
 if(m.phase!=='preparing')html+=line(D('Radio delay each way / data rate','電波の遅れ（片道）/ 通信速度'),n(sky.delay,0)+' s · '+n(sky.bps*(m.kit?.radio??1)/1000,2)+' kb/s')
 if(m.sample)return html+yieldBox(m.sample,D)+line(D('Return propellant','帰りに使う燃料'),n(m.spent,3)+' kg')
 if(!s)return html+line(D('Time until arrival','到着まで'),elapsed(Math.max(0,m.out.end-w.t)))
 return html+line(D('Last report','最後の報告'),ui.duration(w.t-r.t)+D(' ago','前'))+
  line(D('Latitude / longitude','緯度 / 経度'),n(s.lat,3)+'° / '+n(s.lon,3)+'°')+
  line(D('Bag / sealed sample','袋の中 / 帰す試料'),n(s.raw,2)+' / '+n(s.cargo,3)+' kg')+
  line(D('Jet fuel / battery','噴射用燃料 / 電池'),n(s.fuel,4)+' kg · '+n(s.battery/3600,1)+' Wh')+yieldBox(s,D)
}
export function expeditionDesk(w,d,tab,ui){
 const {D,button,elapsed}=ui,m=w.ryuguReport?.mission
 const relay=d.relay
 const sent=relay?'<p class="ryPrompt">'+D('Request sent to the Moon. ','月の通信局へ送りました。')+
  (relay.receive?D('Estimated receipt if the link stays clear and the queue is empty · ','通信が続き、順番待ちがなければ月に届くのは ')+elapsed(relay.receive)+
   (relay.action==='return'?D(' · At Ryugu after forwarding · ','　月から転送されて機体に届くのは ')+elapsed(delivery(relay.receive,1,m?.kit)):''):
   D('Waiting for radio contact.','電波が届くのを待っています。'))+
  D(' Advance time to receive a reply.',' 時間を進めると、受け付けたかどうかの返事が届きます。')+'</p>':''
 const active=m&&!['lost','home'].includes(m.phase),back=tab==='back',ops=tab==='status'&&m
 const body=ops?'<div class="rySplit"><section>'+status(w,m,d,ui)+'</section><section><h3>'+D('Flight record','遠征の記録')+'</h3>'+
  line(D('Route','経路'),D(...routes[m.route]))+
  line(D('Departure / arrival','出発 / 到着'),date(m.out.start/DAY,D)+' → '+date(m.out.end/DAY,D))+
  line(D('Mass sent','送り出す質量'),n(m.mass,3)+' kg')+line(D('Return fuel','帰りの燃料'),n(m.reserve,2)+' kg')+
  line(D('Carbon delivered to the Moon','月に届いた炭素'),n(returnedCarbon(w),4)+' / 100 kg')+
  (m.back?line(D('Return flight','帰りの予定'),date(m.back.start/DAY,D)+' → '+date(m.back.end/DAY,D))+
   line(D('Lunar landing site','月の着地点'),m.back.site.x+' / '+m.back.site.y+' m'):'')+
  craftManifest(m,ui)+button('winter:task',D('Annual projects','年間の取り組み'))+'</section></div>'+podInventory(w,ui):
  back?returnPlan(w,d,active?m:null,ui):outbound(w,d,ui)
 return '<div class="ryDesk"><div class="spread wrap">'+group(button('ryExit',D('Earth desk','地球との窓口'))+button('ryTab:out',D('Outbound','往路'),!back&&!ops?'sel':'',active)+
  button('ryTab:back',D('Return','復路'),back?'sel':'')+button('ryTab:status',D('Status','状況'),ops?'sel':'',!m))+
  '<small>'+elapsed(w.t)+(ops&&m.phase!=='missed'?'':'　'+phaseName(m,D))+'</small></div>'+
  (d.issue?warn(reason(d.issue,ui)):'')+sent+
  body+'<small class="ryBasis">'+D('Measured · orbit, shape model (~11 m) and sample composition. Assumed · dates, smaller rocks and pebbles, equipment and yield. Long-term liquid hydrogen cooling remains unverified on every route.','実測　軌道の概数・形状モデル（約11 m）・試料の分析　　仮定　日付・細かな岩と小石・機材・回収率。どの経路でも液体水素を長期間保冷できるかは未検証です。')+'</small></div>'
}
