// A draft stays on the desk. Only the explicit dispatch buttons send work
// to the Moon. Recompute the bill and live readings from the latest report.
import {heavyEstimate,heavyDock,approach,destination} from './heavy-work.mjs'
import {chargePoint} from './heavy.mjs'
import {heavyClearance,clearancePanel,routeWarning} from './heavy-clearance.mjs'
import {heavyQuote,heavyImports,heavyName} from './heavy-build.mjs'
import {SHOP,kitKg,shopKit,shopLoss} from './heavy-shop.mjs'
import {METAL,splitCharge,singleRate} from './metallurgy.mjs'
import {heavyMap} from './heavy-map.mjs'
import {refreshPage} from './windows.mjs'
import {terrainState,inField} from './terrain.mjs'
import {machine as specOf,fixed,cabled} from './heavy-spec.mjs'
import {portNotes,portIssues,portWork,bermFor} from './port-works-ui.mjs'
import {bigPads} from './supply.mjs'
import {nuclearFields,nuclearForecast,waysTable} from './nuclear-ui.mjs'
import {fusionKinds} from './fusion.mjs'
import {fusionForecast,fusionOrder,fusionState} from './fusion-ui.mjs'
import {machineNames as kinds,machineName as machine} from './heavy-names.mjs'
import {baseNotes,baseIssues,basePhases,basePlaces,placeAt,baseCommand} from './base-ui.mjs'
import {giantUI,giantPhases,giantIssues,giantNotes,giantTask,giantControls,isGiant} from './giant-ui.mjs'

const number=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const kg=n=>number(n)+' kg',energy=n=>number(n)+' kWh',pct=n=>number(n*100)+'%'
const point=p=>'X '+number(p.x)+'　Y '+number(p.y)+' m'
const location=p=>p&&Number.isFinite(p.x)&&Number.isFinite(p.y)
const btn=(k,title,cls='',off=false)=>'<button type="button" data-heavy="'+k+'" class="'+cls+'"'+(off?' disabled':'')+'>'+title+'</button>'
const line=(k,v,cls='')=>'<div class="spread wrap heavyLine"><small>'+k+'</small><b class="'+cls+'">'+v+'</b></div>'
const tile=(title,v)=>'<div><small>'+title+'</small><b>'+v+'</b></div>'
const phases={
 ...giantPhases,...basePhases,
 queued:['Waiting for assembly','組み立て待ち'],assemble:['Assembling','組み立て中'],ready:['Idle','待機中'],
 approach:['Approaching cut','掘る位置へ移動中'],cut:['Digging','掘削中'],haul:['Hauling soil','砂を運搬中'],
 dump:['Unloading','砂を降ろす'],return:['Returning','戻る'],charge:['Charging','充電中'],
 drive:['Manual control','手動運転'],go:['Driving','走行中'],inspect:['Inspecting','点検中'],blocked:['Stopped','停止中'],ballast:['Moving ballast','重しを移動中'],
 smelt:['Electrolysis','電解中'],roll:['Forming parts','部材を加工中']
}
const issues={
 ...giantIssues,...portIssues,...baseIssues,
 cold:['The equipment is too cold.','機体が冷えすぎています。'],
 broken:['Inspect and repair the machine first.','機体を点検・修理してください。'],
 empty:['Battery depleted.','電池が切れました。'],
 full:['The destination is full.','砂を降ろす場所がいっぱいです。'],
 collision:['Collision · repair needed','衝突・修理が必要です。'],
 rock:['Stopped before a rock too high for the wheels to cross.','車輪で越えられない岩の手前で止まりました。'],
 wear:['Worn out · repair needed','摩耗・修理が必要です。'],
 feed:['Not enough soil at the source.','運び出す砂が足りません。'],
 anode:['Replace the electrodes or reduce the charge.','電極を交換するか、炉に入れる砂を減らしてください。'],
 metal:['Make enough metal in the furnace first.','炉で作る金属が足りません。'],
 range:['Check the survey boundary or distance to the connection.','測量の範囲と接続箱までの距離を確認してください。'],
 route:['No route to the site. Check slopes and clearances.','現場に通じる道がありません。傾斜と道幅を確認してください。'],
 site:['The site overlaps another object or the ground is unsuitable.','ほかの物と重なるか、地面が建設に向きません。'],
 invalid:['Check the position, dimensions and quantities.','位置、寸法、数量を確認してください。'],
 missing:['Check the selected machine, stock and load.','選んだ機体と在庫、荷を確認してください。'],
 rover:['Waiting for a site rover','工事担当のローバー待ち'],builder:['Waiting for a builder','結合ロボット待ち'],
 busy:['Another job is in progress.','ほかの作業が進んでいます。'],stock:['Waiting for parts','部品待ち'],
 power:['Waiting for power','電力待ち'],charge:['No charging point in range.','充電できる範囲を外れています。']
}
const message=(code,{D,txt})=>issues[code]?D(...issues[code]):txt(code)
function status(t,D){
 if(t.fault&&t.phase!=='inspect')return D('Fault','故障')
 if(t.paused)return D('Paused','一時停止')
 if(t.charging)return D('Charging','充電中')
 if(t.kind==='nuclear'&&t.ready)return D(...(t.core==='on'?['Running','運転中']:t.core==='starting'?['Starting','起動中']:['Stopped','停止中']))
 if(fusionKinds.includes(t.kind)&&t.ready)return D(...fusionState(t))
 const key=t.kind==='shop'&&t.job?t.job.work:t.phase
 return D(...(phases[key]||phases.ready))+(!t.ready?' '+pct(t.progress):t.kind==='shop'&&t.job?' '+pct(t.job.p):'')
}

export function heavyImportNotes(w,draft,D){
 const bill=heavyImports(w,draft?.parts),notes={}
 if(bill)for(const [key,r] of Object.entries(bill.rows)){
  const n=number(bill.ordered?r.short:r.need),s=number(r.stock),t=number(r.transit)
  notes[key]=(bill.ordered?D('Heavy equipment · need '+n+' more','重機の残りの工事に あと '+n+' 個'):
   D('Heavy equipment plan · '+n+' needed','重機の計画に '+n+' 個'))+
   D(' ('+s+' in stock, '+t+' in transit)','（在庫 '+s+'、輸送中 '+t+'）')
 }
 return notes
}

function materials(rows,{D,ja}){
 const heads=[D('Part','部品'),D('Need','必要'),D('Stock','在庫'),D('In transit','輸送中'),D('Short','不足')]
 return '<div class="parkTable heavyBill"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+'</tr></thead><tbody>'+
  Object.entries(rows).map(([k,r])=>'<tr><td>'+heavyName(k,ja)+'</td>'+
   [r.need,r.stock,r.transit,r.short].map((v,i)=>'<td data-label="'+heads[i+1]+'"'+(i===3&&v?' class="red"':'')+'>'+number(v,2)+'</td>').join('')+
  '</tr>').join('')+'</tbody></table></div>'
}
const field=(k,label,v,min,max)=>'<label>'+label+'<input type="number" required step="any" name="'+k+'" value="'+(v??'')+'"'+
 (min==null?'':' min="'+min+'"')+(max==null?'':' max="'+max+'"')+'></label>'
const choice=(k,label,v,choices)=>'<label>'+label+'<select name="'+k+'">'+Object.entries(choices).map(([id,title])=>
 '<option value="'+id+'"'+(String(v)===id?' selected':'')+'>'+title+'</option>').join('')+'</select></label>'
const xy=(p,D,prefix='')=>field(prefix+'x',D('X · east (m)','X・東 (m)'),p.x)+field(prefix+'y',D('Y · north (m)','Y・北 (m)'),p.y)
const days=(s,D)=>number(s/86400,2)+D(' d',' 日')
function production(w,t,d,ui){
 const {D}=ui,s=t.stock
 const material=d.material==='feed'?Math.max(0,w.feed-w.packedFeed):w.tailings
 return '<div class="parkMetrics">'+tile(D('Furnace · K','炉の温度・K'),number(t.T,0))+tile(D('Power · kW','消費電力・kW'),number(t.kw))+'</div>'+
  line(D('Base stock available','基地で使える量'),kg(material))+
  line(D('Workshop · soil / on order','重工場・砂 / 運搬指示済み'),kg(t.soil)+' / '+kg(t.feedOrder||0))+
  '<div class="parkFields">'+choice('material',D('From the base','基地の原料'),d.material,{tailings:D('Coarse grains','ふるいに残った粗い粒'),feed:D('Lunar sinter feed','月で作った焼結材')})+
  field('kg',D('Soil (kg)','砂 (kg)'),d.kg,0)+btn('feed',D('Haul from base','基地から運ぶ'))+
  btn('smelt',D('Start electrolysis','電解を始める'),'hot')+'</div>'+
  (t.job?line(D('Current batch / progress','処理中の量 / 進み具合'),kg(t.job.kg)+' / '+pct(t.job.p)):'')+
  line(D('Metal / oxygen / slag','金属 / 酸素 / 残りかす'),[s.iron,t.oxygen,t.slag].map(kg).join(' / '))+
  line(D('Electrode left / radiator','電極の残り / 放熱板'),pct(t.anode)+' / '+number(SHOP.panel)+' m²')+
  '<div class="flex wrap parkSubmit">'+btn('pause',t.paused?D('Resume','再開'):D('Pause','一時停止'),'',!t.job)+
  btn('refit',D('Replace electrodes','電極を交換'))+ui.button('power',D('Power','電力'))+'</div>'+
  '<h3>'+D('Roll and weld parts','圧延と溶接')+'</h3><div class="parkFields">'+choice('kit',D('One set for','部材一式の用途'),d.kit,kinds(D))+
  btn('roll',D('Make parts','部材を作る'),'hot')+'</div>'+
  line(D('Metal needed','必要な金属'),kg(kitKg(shopKit(d.kit))))+
  line(D('Beams / plates / boxes','梁 / 板 / 箱'),[s.beam,s.plate,s.box].map(v=>number(v)).join(' / '))+
  line(D('Wheel / drum segments','車輪 / ドラムの部材'),number(s.wheel)+' / '+number(s.drum))+
  '<small>'+D('Counts are 20 kg sections. Select this workshop as the source under Build.',
   '数は20 kgの分割部材ごとです。「作る」でこの重工場を部材の出所に選びます。')+'</small>'
}
function workTarget(w,t,cut,fill,dump){
 if(!t.load)return cut&&approach(cut)
 return fill?approach(fill):destination(w,dump)
}
function service(w,t,d,room,{D,button}){
 const port=chargePoint(w,t)
 const j=t.job,works=w.terrain.works
 const next=j&&workTarget(w,t,works?.[j.cut],works?.[j.fill],j)
 return '<div class="parkMetrics">'+tile(D('Battery','電池'),energy(t.kwh))+tile(D('Load','積載'),kg(t.load))+'</div>'+
  (next?routeWarning(w,t,room,next,D,D('Resume work','作業を再開')):'')+
  '<div class="flex wrap parkSubmit">'+btn('dig',D('Plan earthworks','土工を指示'),'hot')+button('heavyDrive:'+t.id,D('Drive','自分で運転'),'main',!!t.fault)+
  btn('stop',D('Stop','止める'))+btn('resume',D('Resume work','作業を再開'),'',!t.job)+'</div>'+
  (t.job||t.last?line(D('Round trips','運んだ回数'),number((t.job||t.last).trips)):'')+
  line(D('Dug / placed','掘った量 / 降ろした量'),kg(t.cutKg)+' / '+kg(t.placedKg))+
  line(D('Speed / sinkage','速度 / 車輪の沈み'),number(t.v,2)+' m/s / '+number(t.sink*1000)+' mm')+
  line(D('Time worked / dust','稼働時間 / ほこり'),number(t.hours,2)+' h / '+pct(t.dust))+
  line(D('Wear / temperature / dose','摩耗 / 温度 / 線量'),pct(t.wear)+' / '+number(t.inside)+' K / '+number(t.dose,3)+' Gy')+
  line(D('Ballast / capacity','重し / 上限'),kg(t.ballast)+' / 8,000 kg')+
  '<div class="parkFields">'+field('ballast',D('Move soil (kg)','移す砂 (kg)'),d.ballast,0,8000)+btn('add',D('Drums → ballast','ドラムから重しへ'))+
  btn('remove',D('Ballast → drums','重しからドラムへ'))+btn('inspect',D('Inspect','点検'))+'</div>'+
  '<small>'+D('For inspection, park a free rover within 4 m of the centre. Repairs need 2 kg of spares and a nearby charging point.',
   '点検には空いたローバーを機体の中心から4 m以内に止めます。故障の修理には予備品2 kgと充電できる場所が必要です。')+'</small>'+
  line(D('Connection / power','接続先 / 充電電力'),(port==='base'?D('Base','基地'):port||'—')+' / '+number(t.chargeKW||0)+' kW')+
  '<small>'+D('Up to 60 kW within 15 m of the base or a solar park connection.','基地か発電所の接続箱から15 m以内で最大60 kW。')+'</small>'+
  routeWarning(w,t,room,heavyDock,D,D('Drive to base','基地へ移動'))+
  '<div class="flex wrap parkSubmit">'+btn('charge',t.charging?D('Disconnect','接続を外す'):D('Connect here','ここで充電'))+
  btn('goBase',D('Drive to base','基地へ移動')+' · '+point(heavyDock))+btn('go',D('Drive to map point','地図で行き先を選ぶ'))+'</div>'
}
function workForm(w,p,D){
 const d=p.dump,choices={berm:D('Berm','土手'),rect:D('Fill a rectangle','長方形に盛る')}
 for(const t of w.heavy||[])if(t.ready&&t.kind==='shop')choices['shop:'+t.id]=machine(t,D)
 for(const t of w.heavy||[])if(t.ready&&t.kind==='crane'&&!t.fault)choices['crane:'+t.id]=machine(t,D)+D(' · soil box',' ・重しの箱')
 for(const t of w.heavy||[])if(t.ready&&t.kind==='shelter'&&!t.closed)choices['shelter:'+t.id]=machine(t,D)
 for(const t of w.heavy||[])if(t.ready&&(t.kind==='heliumMill'||t.kind==='fusionPlant'))choices['pile:'+t.id]=machine(t,D)
 for(const t of w.park?.units||[])if(t.ready&&!t.fallen)choices['park:'+t.id]=D('Solar park bin ','発電所の箱 ')+t.id
 return '<div class="parkFields">'+choice('shape',D('Cut shape','掘る形'),p.shape,{circle:D('Circle','円'),rect:D('Rectangle','長方形'),ramp:D('Ramp · deeper north','斜路・北ほど深く')})+
  field('depth',D('Depth below surface (m)','地表からの深さ (m)'),p.depth,0,20)+xy(p,D)+
  field('width',p.shape==='circle'?D('Diameter (m)','直径 (m)'):D('East–west (m)','東西 (m)'),p.width,.5,200)+
  (p.shape==='circle'?'':field('height',D('North–south (m)','南北 (m)'),p.height,.5,200))+'</div>'+
  '<div class="parkFields">'+choice('destination',D('Unload at','砂を降ろす場所'),p.destination,choices)+
  (choices[p.destination]&&!p.destination.includes(':')?field('dump.rise',D('Height (m)','盛る高さ (m)'),d.rise,0,20)+xy(d,D,'dump.')+
   field('dump.width',D('East–west (m)','東西 (m)'),d.width,.5,200)+field('dump.height',D('North–south (m)','南北 (m)'),d.height,.5,200)+
   field('dump.angle',D('Side slope (°)','斜面の角度 (°)'),d.angle,.1,35):'')+'</div>'+
  '<label class="heavyCheck"><input type="checkbox" name="recharge"'+(p.recharge?' checked':'')+'>'+D('Recharge on each trip','往復ごとに充電する')+'</label>'+
  (p.recharge?'<small>'+D('If within 15 m of a charging point at receipt, return there. Otherwise return to ',
   '指示を受けた場所が充電できる範囲（15 m以内）ならそこへ、範囲外なら次の位置へ戻ります。')+point(heavyDock)+'</small>':'')
}
function proposal(p,id){
 const {shape,x,y,width,depth,recharge}=p,[kind,key]=p.destination.split(':')
 const dump=kind==='shop'?{shop:+key}:kind==='crane'?{crane:+key}:kind==='shelter'?{shelter:+key}:kind==='pile'?{pile:+key}:kind==='park'?{park:key}:{...p.dump,shape:kind}
 return {work:'dig',id,shape,x,y,width,height:shape==='circle'?width:p.height,depth,dump,recharge}
}
function forecast(q,{D},t,cut){
 const short=q.kg>q.capacity
 return '<div class="parkMetrics">'+tile(D('Soil to move','運ぶ砂'),kg(q.kg))+tile(D('Round trips','往復回数'),number(q.trips))+'</div>'+
  line(D('One way / depth','片道 / 掘る深さ'),number(q.distance)+' m / '+number(q.depth,2)+' m')+
  line(D('Time / energy','日数 / 電力量'),days(q.seconds,D)+' / '+energy(q.kwh))+
  (Number.isFinite(q.capacity)?line(D('Destination capacity','降ろせる量'),kg(q.capacity),short?'red':''):'')+
  (short?'<p class="red">'+D('Not enough room for the whole cut.','すべての砂を降ろすには場所が足りません。')+'</p>':'')+
  (!cut.recharge&&t.kwh<q.kwh?'<p class="red">'+D('This job exceeds the current battery charge.','いまの電池の残りでは最後まで運べません。')+'</p>':'')+
  '<small>'+D('Estimate only. Allow time for slopes, charging and stops.','概算です。傾斜、充電、停止で日数が変わります。')+'</small>'
}

function oreEstimate(kgMetal,source,D){
 const primary=kgMetal/splitCharge(1,14,0).iron
 const power=source?SHOP.kw:METAL.heater
 const hours=source?primary*SHOP.meltJ/(power-shopLoss(SHOP.hot))/3.6e6:primary/singleRate
 return '<h3>'+D('If making all metal from soil','金属をすべて砂から作る場合')+'</h3>'+
  line(D('Soil / furnace','砂 / 炉の出力'),kg(primary)+' / '+power+' kW')+
  line(D('Electrolysis / energy','電解の日数 / 電力量'),days(hours*3600,D)+' / '+energy(power*hours))+
  '<small>'+D('One hot furnace at full power, 14% iron in the soil. Excludes forming and transport.',
   '鉄を14%含む砂で、熱い炉1台を定格で使った場合です。部材の加工と運搬を除きます。')+'</small>'
}

// Care and travel are the same for every machine on this running gear.
function giantCare(w,t,room,{D}){
 const port=chargePoint(w,t),kw=specOf(t).charge
 return line(D('Speed / sinkage','速度 / 車輪の沈み'),number(t.v,2)+' m/s / '+number(t.sink*1000)+' mm')+
  line(D('Wear / temperature / dose','摩耗 / 温度 / 線量'),pct(t.wear)+' / '+number(t.inside)+' K / '+number(t.dose,3)+' Gy')+
  line(D('Connection / power','接続先 / 充電電力'),(port==='base'?D('Base','基地'):port||'—')+' / '+number(t.chargeKW||0)+' kW')+
  '<small>'+D('Up to '+kw+' kW within 15 m of the base or a solar park connection. To inspect or repair, park a free rover within 4 m. A fallen machine takes 12 kg of spares and 4 hours.',
   '基地か発電所の接続箱から15 m以内で最大'+kw+' kW。点検と修理には、空いたローバーを4 m以内に止めます。倒れた機体を起こすには予備品12 kgと4時間が必要です。')+'</small>'+
  routeWarning(w,t,room,heavyDock,D,D('Drive to base','基地へ移動'))+
  '<div class="flex wrap parkSubmit">'+btn('inspect',t.fault?D('Repair','修理'):D('Inspect','点検'))+btn('charge',t.charging?D('Disconnect','接続を外す'):D('Connect here','ここで充電'))+
  btn('goBase',D('Drive to base','基地へ移動'))+btn('go',D('Drive to map point','地図で行き先を選ぶ'))+'</div>'
}

export function mountHeavy(root,world,draft,ui,{issue,task}){
 const {D,button}=ui,find=s=>root.querySelector(s)
 const view=draft.view??={x:0,y:0,span:100}
 const build=draft.build??={work:'build',kind:'shop',source:0}
 const cut=draft.cut??={shape:'circle',width:20,height:20,depth:1,destination:'berm',recharge:false,
  dump:{width:40,height:14,rise:1.5,angle:35}}
 const go=draft.go??={work:'go'}
 const control=draft.control??={kg:1000,kit:'excavator',ballast:1000,material:'tailings'}
 const giant=giantUI(ui,{btn,line,tile,choice,field,xy})
 const modes={build:D('Build','作る'),list:D('Fleet & workshop','一覧と操業'),dig:D('Earthworks','土工の指示')}
 let w,land,t,units,quote,quoteKey,mode=draft.mode||'build',select='cut'
 root.innerHTML='<div class="spread wrap parkNav"><div class="flex wrap">'+Object.entries(modes).map(([k,v])=>btn(k,v)).join('')+
  '</div><b id="heavyCount"></b></div><div id="heavyNotice" role="status"></div>'+
  '<div class="parkSplit"><div><div class="spread wrap parkTools"><div class="flex wrap">'+btn('in','＋')+btn('out','−')+btn('base',D('Base','基地'))+
  btn('centre',D('Selected unit','選んだ機体'))+'</div><small id="heavyPoint"></small></div>'+
  '<canvas aria-label="'+D('Construction and earthworks map','組み立て場所と土工の地図')+'"></canvas>'+
  '<div id="heavyStep" class="aqua"></div><small>'+D('Drag to pan. Use the wheel to zoom.','ドラッグで移動、ホイールで拡大・縮小。')+
  (world.terrain.estimated?D(' Preflight relief, last received positions.',' 着陸前の地形と最後に受信した位置です。'):'')+'</small>'+
  '<div id="heavyTools" class="flex wrap parkSubmit"></div><div id="heavyList"></div></div>'+
  '<div id="heavyPanel"></div></div>'+
  '<div id="heavyParts"></div><div class="flex wrap parkNav">'+button('supply',D('Supply flight','補給便'))+
  button('metals:0',D('Base metalworks','基地の金属加工'))+button('solarPark',D('Solar park','太陽光発電所'))+
  button('fleet',D('Fleet','機体と物流'))+'</div>'
 const input=k=>find('[data-heavy="'+k+'"]')
 function note(text='',bad=false){
  const el=find('#heavyNotice');el.textContent=text;el.className=bad?'red':'aqua'
 }
 function replace(id,html){
  const live=find('#'+id)
  if(!html){live.replaceChildren();return}
  const next=live.cloneNode(false);next.innerHTML=html
  refreshPage(live,next)
 }
 const map=heavyMap(find('canvas'),view,{D,
  cursor(p){find('#heavyPoint').textContent=point(p)},
  task(p,e){note(task(p,e),true)},
  pick(p,hit,park){
   note()
   if(mode==='build')Object.assign(build,p)
   else if(mode==='list'){
    if(hit){draft.selected=hit.id;refresh(w)}
    return
   }else if(mode==='go')Object.assign(go,p)
   else if(mode==='task')giant.pick(draft,t,p)
   else if(select==='cut'){Object.assign(cut,p);select='edge'}
   else if(select==='edge'&&location(cut)){
    const dx=Math.abs(p.x-cut.x),dy=Math.abs(p.y-cut.y)
    if(cut.shape==='circle')cut.width=Math.round(20*Math.hypot(dx,dy))/10
    else{cut.width=Math.round(20*dx)/10;cut.height=Math.round(20*dy)/10}
    select='dump'
   }else if(select==='dump'){
    if(park?.ready&&!park.fallen)cut.destination='park:'+park.id
    else if(hit?.ready&&(hit.kind==='heliumMill'||hit.kind==='fusionPlant'))cut.destination='pile:'+hit.id
    else if(hit?.ready&&(hit.kind==='shop'||hit.kind==='crane'||hit.kind==='shelter'&&!hit.closed))cut.destination=hit.kind+':'+hit.id
    else{
     if(cut.destination.includes(':'))cut.destination='berm'
     Object.assign(cut.dump,p)
    }
   }
   // A deliberate map choice supersedes numbers typed into the same fields.
   find('#heavyPanel').replaceChildren()
   refresh(w)
  }
 })
 const active=()=>units.find(p=>p.id===draft.selected)
 const selectedKind=()=>mode==='dig'?units.filter(t=>t.kind==='excavator'&&t.ready):
  mode==='go'?units.filter(t=>!fixed(t)&&t.ready):mode==='task'?units.filter(t=>isGiant(t)&&t.kind!=='cruiser'&&t.ready):units
 function setMode(k){
  draft.mode=mode=k;select='cut';note()
  find('#heavyPanel').replaceChildren()
  refresh(w)
 }
 function refresh(current){
  w=current;land=w.terrain.estimated?{...w,terrain:terrainState()}:w
  units=w.heavy||[]
  const choices=selectedKind()
  t=choices.find(p=>p.id===draft.selected)||choices[0]
  if(t)draft.selected=t.id
  for(const k of Object.keys(modes))input(k).classList.toggle('sel',k===(mode==='go'||mode==='task'?'list':mode))
  input('centre').disabled=!t
  find('#heavyCount').textContent=D('Ready ','完成 ')+units.filter(p=>p.ready).length+' / '+units.length
  const step=find('#heavyStep')
  let panel='',bill='',tools='',list='',layout,room
  if(mode==='build'){
   step.textContent=D('Click the centre of the assembly site.','地図で組み立て場所の中心を押します。')
   const shop=build.kind==='shop',sources={0:D('Base metalworks','基地の金属加工')}
   for(const unit of units)if(unit.kind==='shop'&&unit.ready)sources[unit.id]=machine(unit,D)
   const placed=location(build)
   const q=heavyQuote(land,{...build,x:build.x??0,y:build.y??0})
   draft.parts=q.parts
   if(placed)layout=q.at?{...build,...q.at}:build
   // A site hundreds of metres away: show it together with the base.
   if(placed&&cabled(build)&&Math.max(Math.abs(build.x-view.x),2*Math.abs(build.y-view.y))>view.span*.5)
    Object.assign(view,{x:build.x/2,y:build.y/2,span:Math.max(100,1.35*Math.abs(build.x),2.7*Math.abs(build.y))})
   panel='<div class="parkFields">'+choice('kind',D('Build one','作る物'),build.kind,kinds(D))+choice('source',D('Metal parts from','部材の出所'),build.source,sources)+xy(build,D)+(build.kind==='nuclear'?nuclearFields(build,q.at,D,{choice,field}):'')+'</div>'+(build.kind==='nuclear'&&placed?'<div class="flex wrap parkSubmit">'+btn('aimBase',D('Point the shield at the base','遮蔽を基地に向ける'),'',build.angle==null)+'</div>':'')+basePlaces(w,build,ui,{btn})+
    '<small>'+(baseNotes(D)[build.kind]||giantNotes(D)[build.kind]||portNotes(D)[build.kind]||D(shop?'18 × 12 m floor, 8 m high. 200 kW furnace. Up to 100 m of cable from the base.':
      '10 × 4.5 m. Two drums carry 12 t. A heavy workshop can make the parts faster.',
     shop?'床は東西18 m、南北12 m、高さ8 m。電解炉は200 kW、基地からの電線は100 mまでです。':
      '長さ10 m、幅4.5 m。前後のドラムで12 t運びます。重工場があると部材を早く作れます。'))+'</small>'
   if(q.parts){
    panel+='<div class="parkMetrics">'+tile(D('From Earth','地球から'),kg(q.imported))+tile(D('Parts cost','輸入品の代金'),number(q.cr,2)+' Cr')+'</div>'+
     line(D('Lunar metal','月の金属'),kg(q.kg-q.imported))+
     line(D('Trips / site time','運ぶ回数 / 工期'),placed?number(q.trips)+' / '+days(q.eta,D):'—')+
     line(D('Construction energy','工事の電力量'),placed?energy(q.kwh):'—')+
     '<small>'+D('Excludes launch fees and time waiting for parts and power.','打ち上げ費用、部品と電力の待ち時間を除きます。')+'</small>'
    if(build.kind==='nuclear')panel+=nuclearForecast(w,q,placed,ui,{line,tile})
    if(build.kind==='fusionPlant')panel+=fusionForecast(w,q,placed,ui,{btn,line,tile})
    bill=(build.kind==='nuclear'?waysTable(q.at?.cycle,D):'')+oreEstimate(q.kg-q.imported,build.source,D)+'<h3>'+D('Parts and stock','部品と在庫')+'</h3>'+materials(q.rows,ui)
   }
   if(placed&&q.err)panel+='<div class="red">'+message(q.err,ui)+'</div>'
   if(placed&&!q.err&&!fixed(build)){
    room=heavyClearance(w,build)
    panel+=clearancePanel(w,build,room,D)
   }
   panel+='<div class="flex wrap parkSubmit">'+btn('order',D('Order construction','組み立てを指示'),'hot',!placed||!!q.err)+
    button('supply',D('Order imports','輸入品を手配'))+'</div>'
  }else{
   step.textContent=D('Select a unit on the map or in the list.','地図か一覧で機体を選びます。')
   list=choices.map(a=>btn('unit:'+a.id,'<b>'+machine(a,D)+' · '+status(a,D)+'</b><small>'+point(a)+
    (a.ready&&!fixed(a)?' · '+energy(a.kwh)+(a.kind==='excavator'?' · '+kg(a.load):a.hang?' · '+kg(a.hang.kg):''):'')+'</small>',a===t?'sel':'')).join('')+(mode==='list'&&w.pallets?.length?'<h3>'+D('Decks and nets','荷台と網')+'</h3>'+giant.stock(w):'')
   if(!t){
    panel='<p>'+D(mode==='list'?'No orders yet.':'A completed excavator is needed to send orders.',
      mode==='list'?'まだ注文はありません。':'指示を送るには完成した大型掘削機が必要です。')+'</p>'+btn('build',D('Choose what to build','作る物を選ぶ'),'hot')
   }else{
    panel='<div class="spread wrap"><b>'+machine(t,D)+'</b>'+button('heavyView:'+t.id,D('View','位置を見る'))+'</div>'+
     line(status(t,D),point(t))+(t.wait?'<div class="red">'+message(t.wait,ui)+'</div>':'')
    if(t.ready&&!fixed(t)){
     room=heavyClearance(w,t)
     panel+=clearancePanel(w,t,room,D)
    }
    if(mode==='list'){
     if(!t.ready){
      panel+=line(D('Installed','据え付け済み'),kg(t.installedKg||0))+'<p>'+D('A rover carries parts and a builder assembles them outdoors.','ローバーが部材を運び、結合ロボットが屋外で組み立てます。')+'</p>'
      if(t.phase==='queued'){
       const plan=heavyQuote(land,t)
       bill='<h3>'+D('Parts and stock','部品と在庫')+'</h3>'+materials(plan.rows,ui)
      }else{
       const imports=heavyImports(w)
       if(imports)bill='<h3>'+D('Remaining imports · all orders','残りの輸入品・全件')+'</h3>'+materials(imports.rows,ui)
      }
     }else panel+=t.kind==='shop'?production(w,t,control,ui):fixed(t)?portWork(w,t,ui,{btn,line,tile,field,control}):isGiant(t)?giant.service(w,t,draft,code=>message(code,ui))+giantCare(w,t,room,ui):service(w,t,control,room,ui)
    }else if(mode==='task'){
     step.textContent=giantTask(t,D)
     const f=giant.form(land,t,draft,code=>message(code,ui))
     panel+=f.html;layout=f.plan
    }else if(mode==='go'){
     step.textContent=D('Click a destination.','地図で行き先を押します。')
     layout={...go,id:t.id}
     if(location(go))panel+=routeWarning(w,t,room,go,D,D('Drive here','ここへ移動'))
     panel+='<div class="parkFields">'+xy(go,D)+btn('move',D('Drive here','ここへ移動'),'hot',!location(go))+btn('list',D('Back','一覧へ'))+'</div>'
    }else{
     const texts={cut:D('1 · Click the centre of the cut.','1 · 掘る範囲の中心を押します。'),
      edge:cut.shape==='circle'?D('2 · Click the rim.','2 · 円の縁を押します。'):D('2 · Click a corner.','2 · 長方形の角を押します。'),
      dump:D('3 · Click the centre of the fill, a workshop or a solar park bin.','3 · 盛る範囲の中心か、重工場・発電所の箱を押します。')}
     step.textContent=texts[select]
     tools=[['cut',D('1 Centre','1 中心')],['edge',D('2 Edge','2 端')],['dump',D('3 Unload','3 降ろす場所')]].map(([k,v])=>
      btn('select:'+k,v,k===select?'sel':'',k==='edge'&&!location(cut))).join('')
     layout=proposal(cut,t.id)
     const placed=location(layout)&&(location(layout.dump)||!layout.dump.shape)
     const outside=[layout,layout.dump].some(p=>location(p)&&!inField(p.x,p.y))
     // Avoid integrating a large face again for every clock refresh.
     // Only a bin or a workshop can change capacity during a draft.
     const key=JSON.stringify(layout)
     if(key!==quoteKey||!layout.dump.shape){
      quoteKey=key
      quote=placed?outside?{err:'range'}:heavyEstimate(land,layout):null
     }
     const q=quote
     panel+=(bigPads(land).length?'<div class="flex wrap parkSubmit">'+bigPads(land).map(e=>btn('berm:'+e.id,D('Bank for pad ','土手を着陸場の基地側に・')+e.id)).join('')+'</div>':'')+workForm(w,cut,D)+(q?.err?'<div class="red">'+message(q.err,ui)+'</div>':q?forecast(q,ui,t,cut):'')+
      (q&&!q.err?routeWarning(w,t,room,workTarget(w,t,q.cut,q.fill,layout.dump),D,D('First leg','最初の移動')):'')+
      '<div class="flex wrap parkSubmit">'+btn('start',D('Send work order','土工を指示'),'hot',!q||!!q.err)+btn('list',D('Back to fleet','一覧へ'))+'</div>'
    }
   }
  }
  replace('heavyPanel',panel);replace('heavyTools',tools);replace('heavyList',list);replace('heavyParts',bill)
  map.update(land,layout,t,room)
 }
 root.oninput=e=>{
  const n=e.target
  if(!n.name)return
  const obj=mode==='build'?build:mode==='go'?go:mode==='dig'?cut:mode==='task'?draft.giant:n.name==='h'?draft.giantControl:control
  const [key,part]=n.name.split('.')
  const value=n.type==='checkbox'?n.checked:n.type==='number'?n.value===''?undefined:n.valueAsNumber:key==='source'?+n.value:n.value
  if(part)obj[key][part]=value
  else obj[key]=value
  note();refresh(w)
 }
 root.onclick=e=>{
  const token=e.target.closest('[data-heavy]')?.dataset.heavy
  if(!token)return
  const [k,v]=token.split(':')
  if(k==='in'||k==='out')return map.zoom(k==='in'?.5:2)
  if(k==='base'||k==='centre'){
   const p=k==='centre'&&t?t:{x:0,y:0}
   Object.assign(view,{x:p.x,y:p.y});refresh(w);return
  }
  if(k==='unit'){draft.selected=+v;note();refresh(w);return}
  if(k==='select'){select=v;refresh(w);return}
  if(k==='aimBase'){delete build.angle;find('#heavyPanel').replaceChildren();refresh(w);return}
  if(k in modes||k==='go'||k==='task')return setMode(k)
  const id=active()?.id
  let p
  if(k==='order')p={...build}
  else if(k==='start')p=proposal(cut,id)
  else if(k==='move')p={...go,id}
  else if(k==='goBase')p={work:'go',id,...heavyDock}
  else if(k==='add'||k==='remove')p={work:'ballast',id,kg:(k==='add'?1:-1)*control.ballast}
  else if(k==='feed')p={work:k,id,kg:control.kg,material:control.material}
  else if(k==='smelt')p={work:k,id,kg:control.kg}
  else if(k==='roll')p={work:k,id,kind:control.kit}
  else if(k==='charge')p={work:k,id,off:!!t.charging}
  else if(['stop','inspect','resume','pause','refit','make','fuel','react','quench'].includes(k))p={work:k,id}
  else if(k==='fuelOff')p={work:'fuel',id,off:true}
  else if(k==='berm'){
   const e=bigPads(w).find(e=>e.id===+v)
   if(!e)return
   cut.destination='berm';Object.assign(cut.dump,bermFor(e))
   note(D('Now choose where to dig the soil.','次に、砂を掘る場所を地図で選びます。'));find('#heavyPanel').replaceChildren();select='cut'
   return refresh(w)
  }
  else if(k==='padPreset'||k==='roadPreset'){
   giant.preset(token,w,t,draft)
   find('#heavyPanel').replaceChildren()
   return refresh(w)
  }else if(k==='link'&&mode!=='build'){
   Object.assign(build,placeAt(w,token),{kind:'passage'});Object.assign(view,{x:build.x,y:build.y})
   find('#heavyPanel').replaceChildren()
   return setMode('build')
  }else if(k==='beside'||k==='over'||k==='link'){
   Object.assign(build,placeAt(w,token));Object.assign(view,{x:build.x,y:build.y})
   find('#heavyPanel').replaceChildren()
   return refresh(w)
  }else if(k==='soilFor'||k==='pileFor'){
   cut.destination=(k==='soilFor'?'shelter:':'pile:')+v
   setMode('dig');note(D('Choose where to dig the soil.','砂を掘る場所を地図で選びます。'))
   return
  }else p=fusionOrder(token,t,control,w)||t&&baseCommand(token,t)||(t&&isGiant(t)?giant.command(token,t,draft):null)
  if(!p)return
  if(['order','start','move','add','remove','feed','smelt','giant','height','shot'].includes(k)){
   const bad=find('#heavyPanel input:invalid')
   if(bad)return bad.reportValidity()
  }
  const {err,w:next}=issue(p)
  if(err)return note(message(err,ui),true)
  w=next
  if(k==='order'){
   draft.parts=null;draft.selected=w.heavy?.at(-1)?.id
   delete build.x;delete build.y;delete build.angle
  }
  if(['start','move','order','giant'].includes(k))setMode('list')
  else refresh(w)
  note(D('Order sent.','指示を送りました。'))
 }
 refresh(world)
 return {refresh,dispose:map.dispose}
}

export function heavyDriving(w,t,cab,{D,button,key}){
 const action=(k,title,sel=false)=>button('heavyTool:'+k,title,sel?'sel':'')
 const spin=cab.spin,blink=cab.lift!==t.lift||spin!==t.spin
 return clearancePanel(w,t,heavyClearance(w,t),D)+
  (t.wait==='rock'?'<div class="red">'+D(...issues.rock)+'</div>':'')+
  '<div class="heavyControls"><span class="mono">'+machine(t,D)+' · '+status(t,D)+' · '+number(t.v,2)+' m/s · '+energy(t.kwh)+(isGiant(t)?'':' · '+kg(t.load))+
  ' · '+['up','left','down','right'].map(key).join('')+D(' to drive','で運転')+
  (isGiant(t)?'':spin>0&&cab.lift?D(' · Lower the drums to dig',' ・ 掘るにはドラムを下ろします'):blink?D(' · awaiting response',' ・ 応答待ち'):'')+'</span>'+
  (isGiant(t)?giantControls(t,cab,{D,key,number},action):action('lift',cab.lift?D('Lower drums','ドラムを下ろす'):D('Raise drums','ドラムを上げる'))+
  action('dig',key('collect')+' '+D('Dig','掘る'),spin>0)+action('dump',key('unload')+' '+D('Unload','降ろす'),spin<0)+
  action('idle',D('Stop drums','回転を止める'),!spin))+action('ahead',D('Look ahead','正面を見る'))+
  button('heavyExit',D('End drive','運転を終える'),'main')+'</div>'
}
