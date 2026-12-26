import {builderLabel} from './builder-berths.mjs'
import {actors,actions,maintenanceQuote,cartridgeFor} from './maintenance.mjs'
import {available,efficiency,playMm,lifeLeft} from './reliability.mjs'
import {radioStatus,relayPrice,relayWindow} from './radio.mjs'
import {itemName,tierName} from './manifest.mjs'
import {metalName} from './metallurgy.mjs'

const labels={
 coldPack:['Cold damage · battery capacity halved','低温で電池の容量が半減'],coldBoard:['Frozen controller','低温で制御基板が故障'],
 refit:['Replace cold-damaged parts','低温故障の部品を交換'],mend:['Repair the chassis','車体の修理'],collision:['Collision','衝突'],
 lead:['Site rover','工事担当の変更'],line:['Lay a route','路線の敷設'],dispatchLine:['Route orders','路線への指示'],warm:['Heating before replacement','交換のため加温中'],topup:['Heating paused · recharging at the dock','加温を中断し、ドックで充電中'],
 warmth:['It cools faster than this rover can heat it. Tow it to the dock first','温めるより早く冷えます。先にドックまで牽引してください'],
 lowBattery:['Battery at 20%','電池が残り20%'],jump:['Charge on site','現地充電'],autoCharge:['Automatic recharge trips','自動退避'],roverSpec:['Rover configuration','ローバーの構成'],
 missing:['Check the arm and payload capacity','腕と荷台の容量を確認してください'],
 decision:['Fit decision card','現場判断用チップの取付'],offload:['Earth planning','地球での計算'],earthResult:['Plan received','地球から計算結果を受信'],chipFailed:['Decision chip failed','現場判断用チップが寿命に到達'],
 cartridge:['Replace from electronics stock','備蓄品で交換・較正'],town:['Construction','建築'],habitat:['Habitat','居住区'],blueprint:['Blueprint','青写真'],
 tower:['Ridge tower','尾根の発電塔'],park:['Solar park','太陽光発電所'],winter:['Seasonal stores','越冬設備'],onboardOff:['Reactor switch','船内炉の切替'],
 wheels:['Wheels','車輪'],bearings:['Bearings','軸受'],drive:['Drive','駆動部'],joints:['Joints','アーム関節'],
 blade:['Cutting edge','スコップの刃'],seals:['Seals','シール'],rail:['Rail','レール'],grip:['Gripper','把持部'],
 mesh:['Screen','網'],lining:['Lining','炉の内張り'],tracker:['Tracker','追尾機構'],board:['Electronics','電子基板'],
 surface:['Exposed face','受け面'],sieve:['Sieve','ふるい'],furnace:['Furnace','焼結炉'],rack:['Rack','計算ラック'],
 core:['Core','制御コア'],radiator:['Radiator','放熱板'],solar0:['Service array','基本電源パネル'],
 inspect:['Inspect','点検'],clean:['Brush','ブラシ清掃'],repair:['Repair','修理'],replace:['Replace','交換'],
 metal:['Process materials','材料加工'],calibrate:['Calibrate position sensor','位置センサー較正'],local:['Fit lunar part','月で作った部品を組み込む'],
 aim:['Aim mirror','鏡の照射先'],lunarOnly:['Generator breakers','発電系統の切替'],
 forge:['Sinter & replace','焼結して交換'],tow:['Tow','牽引回収'],salvage:['Strip for parts','部品取り'],shield:['Soil shielding','遮蔽土を積む'],
 print:['Sintering','焼結中'],pickup:['Collecting parts','部品の積込'],travel:['Travelling','移動中'],work:['Servicing','作業中'],return:['Return','基地に戻る'],
 down:['Base down','基地停止'],off:['Disabled','無効'],invalid:['Check tool, part and operator','対象・部品・担当の組合せを確認'],
 unavailable:['Robot offline or stripped','担当が停止中か部品取り済み'],range:['Out of reach. Move closer to the hopper','到達範囲外。ホッパーへ寄せてください'],
 busy:['Machine busy','作業中の機体です'],spares:['Insufficient spares','交換部品が不足'],feed:['Not enough sinter feed or coarse grains','焼結材または粗い粒が不足'],
 route:['No route','経路なし'],failed:['Requires a disabled mining rover','故障や電池切れで止まった採掘ローバーが対象です'],
 wearWarning:['Life below 20%','残り寿命20%以下'],failure:['Failure','故障停止'],upset:['Radiation upset','放射線による誤動作'],
 recovered:['Controller restarted','制御復帰'],particles:['Solar particle event','太陽粒子現象'],meteor:['Micrometeoroid','微小隕石の衝突'],
 chargedDust:['Charged dust deposition','明暗境界で帯電砂が付着'],launchLost:['Launch failed','打ち上げ失敗'],landingLost:['Landing failed','着陸失敗'],
 maintenanceBlocked:['Job blocked','保守を実行できず'],maintenanceCancelled:['Cancelled','保守取消'],maintained:['Service complete','保守完了'],
 linkDown:['Link lost','地球回線断'],linkUp:['Connected','地球回線復帰'],localDown:['Local link lost','月面回線断'],localUp:['Local link restored','月面回線復帰'],
 flare:['Solar flare','太陽フレア'],flareEnd:['Flare subsided','フレア収束'],commandFailed:['Command rejected','指示を実行できず'],
 collectPod:['Carry a sealed pod','密閉容器の運搬'],ryugu:['Ryugu expedition','リュウグウ遠征'],
 command:['Received','指示受信'],relay:['Orbital relay','衛星中継'],direct:['Direct','直接通信'],power:['Unpowered','電力不足'],horizon:['Below horizon','見通しなし'],
 target:['Drive','走行'],tool:['Bucket and cargo bed','バケット・荷台'],teach:['Record or repeat','お手本を記録・くり返す'],request:['Build','建設'],stop:['Stop','停止'],order:['Supply','補給便'],grade:['Grade','整地'],reactor:['Fission','原子炉'],
 configure:['Circuit','電力設定'],maintain:['Service','保守'],standby:['Standby','自動回収の切替'],steer:['Steer','操縦'],service:['Port','着陸場'],
 cancelMaintenance:['Cancel service','保守取消'],remove:['Remove','撤去'],auto:['Auto haul','自動回収'],assemble:['Assembly','増車'],lamp:['Lights','照明'],
 camera:['Camera','観測'],ice:['Ice','氷処理'],haul:['Haul','運搬'],via:['Waypoint','経由点'],retry:['Retry','再始動'],retreat:['Recall','引き戻し'],
 grid:['Feeder','連系線の操作'],driver:['Mass driver','マスドライバー'],spaceport:['Spaceport','宇宙港'],crew:['Crew','有人滞在'],eva:['Spacewalk','船外活動'],safety:['Crew safety','住民の安全'],
 factory:['Workshop','工場の指示'],productionPlan:['Production plan','生産計画'],design:['Robot design','ロボットの設計'],expandBuilders:['Builder stations','結合ロボットの増員'],
 field:['Field order','現場の指示'],operate:['Rover controls','ローバーの操作'],switch:['Switchboard','配電盤'],contact:['Relay','継電器'],waitRail:['Build after the rail','レール待ちの建設'],
 cancelPlan:['Cancel a plan','予定の取消'],retryPlan:['Retry a plan','予定の再指示'],serviceArray:['Service array','基本電源パネルの切替'],isolateBattery:['Battery isolation','蓄電池の切離し'],
 base:['Base','基地'],earth:['Earth','地球'],sun:['Sun','太陽'],terrain:['Terrain','地形遮蔽'],cycles:['cycles','回'],fraction:['area','面積比']
}
const label=(k,D)=>labels[k]?D(...labels[k]):k
const number=(x,d=2)=>Number(x.toFixed(d)).toLocaleString('en-US',{maximumFractionDigits:d})
const percent=x=>number(100*x,2)+'%'
const machine=(id,D)=>{
 if(typeof id==='string'&&id.startsWith('towerp'))return D('Solar park ','太陽光発電所 ')+id.slice(5)
 if(typeof id==='string'&&id.startsWith('towert'))return D('Ridge tower ','発電塔 ')+id.slice(6)
 const m=/^(rover|builder|cell|solar)(\d+)$/.exec(id)
 if(!m||id==='solar0')return label(id,D)
 const i=Number(m[2])
 return {rover:D('Mining rover ','採掘ローバー ')+String(i+1).padStart(2,'0'),builder:D('Builder ','結合ロボット ')+builderLabel(i),
  cell:D('Cell ','セル ')+i,solar:D('Array ','追尾パネル ')+i}[m[1]]
}
export const jobLabel=(j,D)=>machine(j.actor,D)+' → '+machine(j.target,D)+' · '+
 (j.part&&j.action==='local'?metalName(j.part,D(false,true))+' · '+D('Install','組み込み'):
  (j.part&&['replace','forge','repair'].includes(j.action)?label(j.part,D)+' ':'')+label(j.action,D))
export const stationEnabled=w=>!!(w.health||w.radio||w.realism.failures)
export function incidentLabel(k,D){return labels[k]?label(k,D):''}
const howOld=(age,D)=>age<60?number(age,1)+D(' s old','秒前'):number(age/60,1)+D(' min old','分前')
const error=(k,D)=>({board:D('Board requires replacement','基板は交換のみ'),core:D('No precision core','交換用コアが不足'),
 furnace:D('Furnace unavailable','炉が使用不可')})[k]||label(k,D)
export function stationSummary(w,D,button){
 if(!stationEnabled(w))return ''
 const h=Object.entries(w.health||{}).find(([,h])=>h.failed&&!h.stripped)
 const a=w.radio,q=a?.queue.length
 const signal=a?(a.mbps?a.mbps+' Mbps':D('Offline','通信断'))+' · '+howOld(w.t-a.last,D):''
 return button('station:'+(h?'health':a?'radio':'health'),(h?machine(h[0],D)+' '+label('failure',D):D('Service','保守'))+
  (signal?'　'+signal:'')+(q?'　'+D('Pending ','送信待ち ')+q:''),h||a&&!a.mbps?'alert':'')
}
const strip=(label,value)=>'<div class="spread wrap"><small>'+label+'</small><b>'+value+'</b></div>'
function choice(field,title,values,selected,name){
 return '<label>'+title+'<select data-station="'+field+'">'+values.map(v=>'<option value="'+v+'" '+(v===selected?'selected':'')+'>'+name(v)+'</option>').join('')+'</select></label>'
}
function health(w,state,{D,button,duration,elapsed}){
 const ids=Object.keys(w.health||{})
 if(!ids.length)return ''
 let {target,actor,part,action,minutes}=state
 if(!ids.includes(target))target=ids[0]
 const h=w.health[target],parts=Object.keys(h.parts)
 if(!parts.includes(part))part=h.failed||parts.sort((a,b)=>h.parts[b].wear-h.parts[a].wear)[0]||''
 const workers=actors(w).filter(id=>id!==target)
 if(!workers.includes(actor))actor=workers[0]||''
 const kinds=Object.keys(actions).filter(k=>k==='local'||k==='calibrate'||k==='decision'?false:k==='shield'?!!h.parts.board:k==='tow'||k==='salvage'||k==='jump'||k==='refit'||k==='mend'?h.kind==='rover':
  k==='cartridge'?!!cartridgeFor(part):k==='forge'?['blade','lining'].includes(part):true)
 if(!kinds.includes(action))action='inspect'
 Object.assign(state,{target,actor,part,action})
 const m=w.maintenance,job=m?.active
 const quote=maintenanceQuote(w,state)
 const status=h.stripped?label('salvage',D):h.failed?label('failure',D)+' · '+label(h.failed,D):
  h.until>w.t?label('upset',D):D('Efficiency ','作業効率 ')+percent(efficiency(w,target))
 const machineSelect=choice('target',D('Asset','対象機器'),ids,target,k=>machine(k,D)+(w.health[k].failed?' ×':''))
 const list=parts.map(k=>{
  const p=h.parts[k],u=label(p.unit,D),remaining=lifeLeft(w,target,k)
  const fmt=x=>p.unit==='fraction'?percent(x):number(x,p.unit==='τ'?4:1)+' '+u
  return '<button data-key="part:'+k+'" class="lifeRow '+(k===part?'selected ':'')+(p.wear>=.8?'limitReached':'')+'">'+
   '<span>'+label(k,D)+'</span><span><i><i style="width:'+percent(p.wear)+'"></i></i>'+percent(p.wear)+'</span><b>'+fmt(remaining)+'</b></button>'
 }).join('')
 const index=target.startsWith('rover')?Number(target.slice(5)):-1
 const lunar=index>=0?w.rovers[index]?.machine:target.startsWith('builder')?w.metal.builders[Number(target.slice(7))]:null
 const service=lunar&&!h.stripped?button('exchange:'+(index>=0?'rover:'+index:'builder:'+target.slice(7)),
  D('Drive & controller wear ','駆動・制御の交換 ')+percent(lunar.wear),lunar.wear>=.8?'hot':''):''
 const hold=index>=0?button('teachMenu',D('Record or repeat','お手本を記録・くり返す')):''
 const task=(j,i)=>'<div class="jobRow"><div><b>'+jobLabel(j,D)+'</b><br><small>'+
  (i<0?label(j.phase,D)+' '+percent(j.progress||0):'T+ '+elapsed(j.at))+'</small></div>'+
  (i<0?button('watchService',D('View','見る')):'')+button('cancelService:'+i,D('Cancel','取消'))+'</div>'
 return '<div class="stationCols"><div><div class="spread wrap">'+machineSelect+'<strong class="'+(available(w,target)?'aqua':'red')+'">'+status+'</strong></div>'+
  '<div class="lifeRow headings"><span>'+D('Part','部品')+'</span><span>'+D('Life used','寿命消費率')+'</span><span>'+D('Life left','残り寿命')+'</span></div>'+
  list+'<div class="readings">'+strip(D('Dust / play','付着量 / がた'),number(h.dust,5)+' τ　'+number(playMm(w,target))+' mm')+
  strip(D('Thermal cycles','温度変動の換算回数'),number(h.cycles,3))+
  (h.parts.board?strip(D('Dose / power on','累積線量 / 通電'),number(h.dose*1e3,4)+' mGy　'+number(h.hours)+' h')+
  strip(D('Soil cover','遮蔽土'),(h.shield||0)+' kg'):'')+
  strip(D('Last inspection','最終点検'),h.inspected?elapsed(h.inspected):'—')+
  (h.inspection&&part?strip(label(part,D)+D(' at inspection','の点検時の摩耗'),percent(h.inspection.wear[part])):'')+'</div>'+
  '<small>'+D('Estimate at current dust levels. Future thermal cycles and impacts are unknown.','現在の付着量での予測。今後の温度変動や衝突で変わります。')+'</small>'+
  (index>=0||service?'<div class="flex wrap">'+(index>=0?button('truck:'+index,D('View vehicle','機体を見る'))+hold:'')+service+'</div>':'')+'</div>'+
  '<div><h3>'+D('Plan service','保守の予定')+'</h3><div class="stationForm">'+
  choice('actor',D('Operator','担当'),workers,actor,k=>machine(k,D)+(available(w,k)?'':' ×'))+
  choice('action',D('Task','作業'),kinds,action,k=>label(k,D))+
  choice('part',D('Part','部品'),parts,part,k=>label(k,D))+
  '<label>'+D('Start in (min)','開始まで（分）')+'<input id="waitMinutes" type="number" min="0" step="any" required value="'+minutes+'"></label></div>'+
  '<div class="readings">'+strip(D('Tools at rated power, excl. travel','定格作業時間・走行別'),duration(quote.seconds))+
  strip(D('Spares / stock','交換部品 / 在庫'),quote.spares+' / '+w.spares+' kg')+
  (quote.cartridge?strip(itemName(quote.cartridge,D(false,true)),'1 / '+w.equipment[quote.cartridge]):'')+
  strip(D('Cores / stock','コア / 在庫'),quote.cores+' / '+w.cores)+
  (action==='shield'?strip(D('Required / coarse grains','必要量 / 粗い粒'),'50 / '+number(w.tailings)+' kg'):strip(D('Sinter feed / stock','焼結材 / 在庫'),quote.feed+' / '+number(w.feed)+' kg'))+'</div>'+
  '<div class="spread wrap"><small class="red" id="serviceError">'+(state.error?error(state.error,D):quote.err?error(quote.err,D):'')+'</small>'+
  button('scheduleService',D('Schedule','保守を予約'),'hot',!actor)+'</div>'+
  '<small>'+D('Checked again at start. Close to run the clock.','開始時にも再確認。画面を閉じると時計が進みます。')+'</small>'+
  '<h3>'+D('Work orders','保守予約')+' · '+((m?.queue.length||0)+Number(!!job))+'</h3>'+
  (job?task(job,-1):'')+(m?.queue||[]).map(task).join('')+
  '<small>'+D('Completed ','完了 ')+(m?.count||0)+' · '+duration(m?.seconds||0)+' · '+D('Recovered ','回収 ')+(m?.recovered||0)+' kg</small></div></div>'
}

function radio(w,{D,button,duration,elapsed}){
 const a=radioStatus(w),pass=relayWindow(w),q=w.radio.queue
 const seen=ok=>'<span class="'+(ok?'aqua':'red')+'">'+(ok?D('Visible','見通しあり'):D('Masked','遮蔽'))+'</span>'
 const span=pass?elapsed(w.t+pass.rise)+' – '+elapsed(w.t+pass.set):'—'
 const path=a.mbps?label(a.route,D):D('Offline','通信断')+' · '+label(a.route,D)
 return '<div class="stationCols"><div><h3>'+D('Earth link','地球回線')+'</h3><div class="readings">'+
  strip(path,a.mbps+' Mbps')+strip(D('Last telemetry','最終受信データ'),howOld(a.age,D))+
  strip(D('Round trip','往復遅延'),a.mbps?number(2*a.delay)+' s':'—')+strip(D('Direct / Earth altitude','直接通信 / 地球高度'),seen(a.direct)+'　'+number(w.sun.earthEl*180/Math.PI,1)+'°')+'</div>'+
  '<h3>'+D('Orbital relay','中継衛星')+'</h3><div class="readings">'+strip(D('Polar orbit / altitude','極軌道 / 衛星仰角'),seen(a.relay)+'　'+number(a.elevation*180/Math.PI,1)+'°')+
  strip(D('Period / capacity','周期 / 容量'),duration(a.period)+' · 4 Mbps')+strip(D('Visibility window','見通せる時間帯'),span)+'</div>'+
  (a.owned?'<b class="aqua">'+D('Service active','中継サービス契約済み')+'</b>':button('buyRelay',D('Subscribe · ','中継を契約　')+number(relayPrice(w))+' Cr','hot',w.credits<relayPrice(w)))+
  '<p>'+D('Terrestrial purchase. Visibility requires both legs. Flares interrupt both routes.','地球側で契約します。両区間の見通しが必要です。フレア中は両回線とも停止します。')+'</p></div>'+
  '<div><h3>'+D('Pending commands','送信待ちの指示')+' · '+q.length+'</h3>'+
  (q.length?q.map(c=>'<div class="jobRow"><b>'+label(c.cmd,D)+(c.rover!=null?' · '+machine('rover'+c.rover,D):'')+'</b><small>'+elapsed(c.sent)+'　'+
   (c.stage==='flight'?D('In flight','伝送中'):c.stage==='local'?D('Local hold','月面待機'):D('Queued','送信待ち'))+'</small></div>').join(''):'<small>'+D('No pending commands','待機中の指示はありません')+'</small>')+
  '<h3>'+D('Surface network','月面回線')+'</h3><div class="readings">'+strip(D('Relay mast','中継マスト'),w.equipment.mast?'+4 m':D('Not installed','未設置'))+
  a.local.map((ok,i)=>strip(machine('rover'+i,D),seen(ok))).join('')+'</div><small>'+
  D('Onboard controllers finish received orders. Rack control needs a local link. Cutting base power also cuts command reception.','車載制御は受領済みの作業を継続。ラック制御には月面回線が必要です。基地基本負荷を切ると管制指示も届きません。')+'</small></div></div>'
}
import {failure as railFailure} from './driver-ui.mjs'
import {routeReport} from './route-report.mjs'
function history(w,state,ui){
 const {D,button,elapsed,ja,txt,ryuguError}=ui
 const archive=w.history.filter(e=>state.all||e.type!=='command').reverse()
 const start=Math.min(state.page*20,Math.max(0,Math.floor((archive.length-1)/20)*20))
 return '<div class="spread wrap">'+button('showCommands',D('Command receipts','指示の受信記録'),state.all?'sel':'')+
  '<small>'+archive.length+' · '+D('Seed ','種 ')+w.seed+'</small><div class="buttons">'+button('page:-1','←','',!start)+button('page:1','→','',start+20>=archive.length)+'</div></div>'+
  (archive.length?archive.slice(start,start+20).map(e=>{
   const {type,id,detail,value}=e
   if(type==='stalled'&&e.x!=null)return '<div class="logLine"><small>'+elapsed(e.t)+'</small><b class="red">'+routeReport(e,D)+'</b></div>'
   if(type==='broken'&&id==='driver')return '<div class="logLine"><small>'+elapsed(e.t)+'</small><b class="red">'+D('Broken rail','レール破損')+'</b><span>'+railFailure(e,D)+'</span></div>'
   const flight=type==='launchLost'||type==='landingLost'
   const reason=flight?'−'+number(value)+' Cr · '+Object.entries(e.cargo).filter(([,n])=>n).map(([k,n])=>itemName(k,ja)+' × '+n).join('　'):
    type==='commandFailed'&&id==='ryugu'&&ryuguError?ryuguError(detail,ui):
    type==='commandFailed'&&id==='collectPod'&&txt?txt(detail):
    type==='meteor'?(detail==='large'?D('Major','大損傷'):D('Small','小損傷'))+' · −'+percent(value):
    type==='particles'||type==='upset'?number(value*1000,4)+' mGy':
    type==='chargedDust'?value.toExponential(2)+' τ':type==='maintained'?jobLabel(e,D)+' · '+number(value,1)+' s':
    type==='maintenanceBlocked'?error(detail,D):type==='relay'?'−'+number(value)+' Cr':label(detail,D)
   return '<div class="logLine"><small class="mono">'+elapsed(e.t)+'</small><b class="'+(flight||type==='failure'?'red':'aqua')+'">'+label(type,D)+'</b><span>'+
    (flight?tierName(id,ja)+' #'+detail:machine(id,D))+'</span><span>'+reason+'</span></div>'
  }).join(''):'<p>'+D('No events yet.','まだ記録はありません。')+'</p>')
}
export function stationPanel(w,state,ui){
 const {D,button}=ui,tabs={health:w.health&&D('Condition','摩耗と保守'),radio:w.radio&&D('Links','通信と中継'),history:D('Log','出来事の記録')}
 if(!tabs[state.tab])state.tab=w.health?'health':w.radio?'radio':'history'
 return '<div id="station"><nav class="row">'+Object.entries(tabs).filter(([,name])=>name).map(([k,name])=>button('station:'+k,name,state.tab===k?'sel':'')).join('')+
  '</nav>'+(state.tab==='radio'?radio(w,ui):state.tab==='history'?history(w,state,ui):health(w,state,ui))+'</div>'
}
