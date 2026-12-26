import {SITES} from './lola-data.mjs'
import {lead,leadLabel} from './site-lead.mjs'
import {terrainState} from './terrain.mjs'
import {workerSource} from './worker-source.mjs'
import {drawWinterMap} from './winter-map.mjs'
import {towerQuote,towerYear} from './ridge.mjs'
import {bathTemperature,fuelKwh,defaultAssumptions} from './winter-plant.mjs'
import {axes,archive,siteLabel,buildID} from './winter-record.mjs'
import {nuclear,inventory} from './winter-trial.mjs'
import {rates,plan} from './sim.mjs'
import {powerChange,switchState} from './energy.mjs'
import {levels,realism} from './realism.mjs'
import {fold,overview} from './panel.mjs'
import {icon} from './icons.mjs'
import {partIcon,partSource} from './production-items.mjs'

const num=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const pct=n=>num(n*100,2)+'%'
const btn=(id,label,cls='',off=false)=>'<button type="button" class="'+cls+'" data-winter="'+id+'" '+(off?'disabled':'')+'>'+label+'</button>'
const row=(...a)=>'<div class="polarRow">'+a.join('')+'</div>'
const tile=(title,value,cls='')=>'<div class="polarTile '+cls+'"><small>'+title+'</small><strong>'+value+'</strong></div>'
const table=(head,rows)=>'<div class="polarScroll"><table><thead><tr>'+head.map(s=>'<th>'+s+'</th>').join('')+
 '</tr></thead><tbody>'+rows.map(a=>'<tr>'+a.map(s=>'<td>'+s+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
const variants=[],settings={...defaultAssumptions}
let grid,selected=0,plane=0,layer='light',worker,progress,error=''
const tower={x:18,y:-54,height:6,extra:1}
const active=state=>state?'sel':''
const value=(k,n)=>k==='pv'||k==='roundTrip'?pct(n):'×'+num(n,2)
const tag=(q,D)=>q.kind==='actual'?D('Run','実走'):q.kind==='replay'?D('Replay','再現'):D('Forecast','試算')
const time=(s,D)=>s==null?'—':'T+'+Math.floor(s/86400)+D('d ','日 ')+new Date(s*1000).toISOString().slice(11,19)
function profile(flags,D){
 const defaults=realism(flags.preset)
 return D(...levels[flags.preset])+(JSON.stringify(flags)!==JSON.stringify(defaults)?' *':'')
}
function shortfall(q,D){
 const labels={base:D('Receiver offline','基地通信の電源断'),heater:D('Heating interrupted','保温が中断'),
  tip:D('Overturned','転倒'),nuclear:D('Reactor online','原子炉稼働'),contact:D('No contact for one period','1区間連絡なし')}
 return q.loss?labels[q.loss.reason]+'　'+time(q.loss.t,D):D('No critical interruption observed','必須回路の中断なし')
}
function traces(q,D){
 if(!q.points?.length)return ''
 const plot=(title,lines,unit)=>{
  const top=Math.max(.01,...q.points.flatMap(p=>lines.map(([k])=>p[k])))
  const trace=([k,label,color])=>'<polyline fill="none" stroke="'+color+'" stroke-width="1.8" points="'+
   q.points.map(p=>(p.days/365.25*765+48).toFixed(2)+','+(64-57*p[k]/top).toFixed(2)).join(' ')+'"/>'
  return '<div class="winterPlot">'+row('<b>'+title+' · '+unit+'</b>',...lines.map(([,label,c])=>'<span style="color:'+c+'">━ '+label+'</span>'))+
   '<svg viewBox="0 0 818 69" role="img" aria-label="'+title+'"><path stroke="#29394b" d="M48 7H813 M48 35H813 M48 64H813 M239 5V64 M431 5V64 M622 5V64"/>'+
   '<g fill="#a6bfd1" font-size="12" text-anchor="end"><text x="42" y="14">'+num(top)+'</text><text x="42" y="64">0</text></g>'+lines.map(trace).join('')+'</svg></div>'
 }
 return '<div class="winterTraces">'+plot(D('Daily mean','日平均'),[['gen',D('Supply','発電'),'#64efcc'],['used',D('Delivered','消費'),'#ffba69']],'kW')+
  plot(D('Reserves','蓄え'),[['store',D('Battery','電池'),'#67b9ff'],['heat',D('Heat','蓄熱'),'#ff9569'],['fuel',D('Gas → power','ガス発電分'),'#b7e981']],'kWh')+
  plot(D('Temperature','温度'),[['temp',D('Surface','地表'),'#dfaffe']],'K')+
  '<div class="polarAxis"><span>0</span><span>91</span><span>183</span><span>274</span><span>365 '+D('d','日')+'</span></div></div>'
}
function summary(q,D){
 return row(tile(D('First deficit','最初の不足'),time(q.first,D)),tile(D('Unserved','累積不足'),num(q.missing,2)+' kWh',q.missing?'red':'aqua'),
  tile(D('Minimum battery','最低残量'),num(q.lowest,2)+' kWh'),tile(D('Received link','通信可能'),num(q.contact)+' h'))+
  '<p>'+shortfall(q,D)+'　·　'+num(q.generated)+' / '+num(q.used)+' kWh '+D('generated / used','発電 / 消費')+'</p>'+traces(q,D)
}
function mapPanel(D,preview){
 return row(...Object.entries({light:D('Annual sunlight','年間日照率'),dark:D('Longest night','最長日陰'),psr:D('Permanent shadow','永久影と氷'),height:D('Elevation','地形')})
  .map(([k,v])=>btn('map:'+k,v,active(layer===k))),preview?'':btn('park',D('Solar park','太陽光発電所')))+
  '<div class="winterAtlas"><canvas></canvas><div><h3>'+D('Candidate sites','敷地候補')+'</h3>'+
  table([D('Site','候補'),D('Sun','日照'),D('Dark','日陰'),D('Earth','地球'),D('Ice direct','氷直線')],SITES.map((s,i)=>[
   (i?'':'● ')+s.name,pct(s.light),num(s.dark)+' h',pct(s.earth),num(Math.hypot(s.ice.x,s.ice.y),0)+' m']))+
  SITES.map(s=>'<p><b>'+s.name+'</b>　'+num(-s.lat,4)+'° S　'+num(-s.lon,4)+'° W<br>'+num(s.height)+' m · '+D('Landing ','着陸 ')+pct(s.grade)+' · '+D('Route ','走路 ')+num(s.route.distance,0)+' m / '+pct(s.route.grade)+'</p>').join('')+
  '<small>'+D('A has the gentlest ice route. Only A is playable. Table at 0.3 m on the original DEM, sampled every 5 min.',
  '採氷走路の最大勾配が最も小さいAを採用。実走はAのみ。表の日照は原地形上0.3 mで5分ごとに計算。')+'</small></div></div>'+
  '<small>'+D('NASA LRO / LOLA · 20 m. Smaller features and ice grades are simulated. Terrain beyond 87.5° S is omitted.',
   'NASA LRO / LOLA・20 m 格子。地図は地表を1時間ごとに集計。実走は設置高・機体遮蔽と20 m未満の作り物の起伏も含みます。氷は仮定。南緯87.5°以遠の山は対象外です。')+'</small>'
}
function plantPanel(w,D,preview){
 const b=w.winter,e=w.equipment,bus=rates(w),r=bus.winter||{}
 const land=w.terrain.estimated?{...w,terrain:terrainState()}:w
 const q=towerQuote(land,tower,plan)
 const y=q.parts?towerYear(land,tower):{}
 const towerPicture=t=>icon('route:tower',D('Ridge array','尾根の発電塔'),{height:t.height})
 const parts=Object.entries(q.parts||{}).map(([k,n])=>{
  const name=({pv:D('PV','セル'),column:D('Column','柱'),beam:D('Beam','梁'),cable:D('Cable 100 m','線 100 m')})[k]
  const stock=w.metal.stock[k],label=partIcon(k,name)+name
  const source=stock<n&&!preview?btn('jump:'+partSource(k),label+' ›'):label
  return [source,n,stock<n?stock+' <small class="red">'+D('Short by ','不足 ')+(n-stock)+'</small>':stock]
 })
 const modes={off:D('Hold','保管'),charge:D('Charge surplus','余剰で充填'),discharge:D('Discharge','放出'),cycle:D('Both','充填と放出')}
 const switches=(key,off)=>row(...Object.entries(modes).map(([id,label])=>btn('mode:'+key+':'+id,label,active(b[key]===id),preview||off)))+
  (off||preview?'':Object.entries(modes).filter(([id])=>id!==b[key]).map(([id,label])=>
   powerChange(bus,{...w,winter:{...b,[key]:id}},D,label)).join(''))
 const cause={length:D('Reel too short','ケーブル不足'),metal:D('Missing parts','月で作った部材不足'),site:D('Check site','敷地を確認'),rover:D('Mining rover unavailable','採掘ローバーが使用中・未設置'),grade:D('Too steep','傾斜超過'),route:D('No route','経路なし')}
 return '<div class="winterSplit"><div><h3>'+partIcon('rfc',D('Regenerative fuel cell','再生型燃料電池'))+D('Regenerative fuel cell','再生型燃料電池')+' × '+e.rfc+'</h3>'+
  row(tile(partIcon('water',D('Water','水'))+D('Water loop','循環水'),num(b.water,3)+' kg'),tile(partIcon('gasTank',D('Pressure vessel pairs','高圧タンク対'))+'H₂ / O₂',num(b.gas/9,2)+' / '+num(8*b.gas/9,2)+' kg'),tile(D('Usable','発電可能'),num(fuelKwh(w))+' kWh'))+
  '<p>'+D('Pressure vessel pairs','高圧タンク対')+' × '+e.gasTank+' · '+num(b.gas)+' / '+18*e.gasTank+' kg　'+partIcon('ice',D('Ice','氷'))+D('Ice','氷')+' '+num(w.ice,2)+' kg<br>'+
  D('Electrolysis / output','電解 / 発電')+' '+num(r.charge||0,3)+' / '+num(r.output||0,3)+' kW · '+D('Leak','漏れ')+' '+num(b.leaked,3)+' kg</p>'+
  switches('fuel',!e.rfc||!e.gasTank)+row(btn('recover',(b.recover?'✓ ':'')+D('Reuse waste heat','排熱を保温に使う'),active(b.recover),preview||!e.rfc||!e.gasTank),
  '<small>'+num(1000*(r.recovery||0))+' W</small>')+
  '<small>'+D('Bring ice to the hopper. The oxygen plant has first claim in ice mode. The closed loop uses dedicated pressure vessels.',
   '氷を掘ったら、ホッパーの近くで荷を降ろします。抽出装置の氷モードが優先です。循環系は専用の高圧容器を使います。')+'</small>'+
  '<h3>'+partIcon('sandBath',D('Molten regolith','溶融蓄熱槽'))+D('Molten regolith','溶融蓄熱槽')+' × '+e.sandBath+'</h3>'+
  '<p>'+num(b.bathKg)+' / 120 kg　'+num(b.bathKwh)+' kWh　'+num(bathTemperature(w),0)+' K　'+D('Coarse grains','粗い粒')+' '+num(w.tailings)+' kg</p>'+
  switches('sand',!e.sandBath)+'<small>'+D('The auger takes coarse grains from the sieve when the oxygen plant is not reserving them. Discharge feeds heaters only.',
   'ふるいに残った粗い粒のうち、抽出装置が使わない分をスクリューで運び入れます。放熱は保温専用です。')+'</small></div>'+
  '<div><h3 class="routeName">'+towerPicture(tower)+D('Ridge array · ','尾根の発電塔・')+leadLabel(w,D)+'</h3><div id="towerPlan">'+
  [['x','X m',-610,610],['y','Y m',-610,-32],['height',D('Height m','高さ m'),1,10],['extra',D('Extra reels','追加巻数'),0,6]]
   .map(([k,label,min,max])=>'<label>'+label+'<input data-tower="'+k+'" type="number" min="'+min+'" max="'+max+'" value="'+tower[k]+'" required></label>').join('')+'</div>'+
  row(btn('probe',D('Check horizon','日照と経路を計算')),btn('tower',D('Deploy','建設を指示'),'hot',preview||!!q.err))+
  row(tile(D('Sunlight','年間日照率'),pct(y.lit)),tile(D('Longest shade','最長日陰'),num(y.darkHours)+' h'),tile(D('Line','必要線長'),num(q.required)+' m'))+
  '<p>'+D('Load','積載')+' '+num(q.kg)+' kg　'+D('Grade','勾配')+' '+pct(q.grade)+'　<em>'+(cause[q.err]||q.err||D('Ready','発注可能'))+'</em></p>'+
  table([D('Lunar parts','月で作った部材'),D('Required','必要'),D('Stock','在庫')],parts)+
  (w.terrain.estimated?'<small>'+D('Estimate from preflight survey. ','着陸前の地形で推定。')+'</small>':'')+
  '<small>'+D('One 100 m line comes with the tracker. The actual reel pays out along the driven route. Each tower needs its own tracker.',
    '追尾器には100 mの線が付属。敷設量は実際の走路で決まります。塔ごとに追尾器が必要です。')+'</small>'+
  b.towers.map(t=>row('<b>'+towerPicture(t)+t.id+'　'+t.height+' m</b>',num(t.length)+' m',t.ready?btn('locate:'+t.id,D('View','見る')):t.phase,
   t.ready?btn('switch:'+t.id,w.policy['tower'+t.id]?.when==='off'?D('Connect','接続'):D('Isolate','切離')):'')+
   (t.ready&&!preview?powerChange(bus,switchState(w,'tower'+t.id,w.policy['tower'+t.id]?.when==='off'),D,D('After switching','切替後')):'')).join('')+
  (lead(w)?.service==='tower'&&lead(w).stalled?btn('recall',D('Rewind line','線を巻き取り基地に戻る')):'')+'</div></div>'+
  (preview?'':row(btn('jump:polar',D('Ice & routes','採氷と経路')),btn('jump:schedule',D('Shifts','時間割')),btn('jump:earth',D('Resupply','補給')),btn('jump:production',D('Production','生産'))))
}
function gridPanel(D){
 const labels={pv:D('Lunar PV efficiency','月で作った太陽電池効率'),aging:D('Degradation','劣化'),roundTrip:D('Round trip','往復効率'),heatLoss:D('Heat loss','蓄熱損失')}
 const field=k=>'<label>'+labels[k]+'<output>'+value(k,settings[k])+'</output><input type="range" min="0" max="4" step="1" value="'+axes[k].indexOf(settings[k])+'" data-assumption="'+k+'"></label>'
 let result=''
 if(grid){
  const {x,y,cells}=grid
  const worst=Math.max(1,...cells.map(c=>c.missing))
  result='<b>'+labels[y]+' ↓　 /　'+labels[x]+' →</b><div class="winterCells"><i></i>'+axes[x].map(a=>'<b>'+value(x,a)+'</b>').join('')+
   cells.map((c,i)=>(i%5?'':'<b>'+value(y,c.b)+'</b>')+'<button type="button" data-winter="point:'+i+'" class="'+(c.ok?'pass':'fail')+
    '" style="--loss:'+Math.sqrt(c.missing/worst)+'" title="'+shortfall(c,D)+'">'+(c.ok?'✓ ':'× ')+num(c.missing,0)+'</button>').join('')+
   '</div><small>'+D('✓ Critical circuits covered · × interrupted. Unmet kWh for all loads. Select a point for a full forecast.','✓ 必須回路を維持　× 中断。数値は全回路の不足 kWh。マスを押すとその条件で1年を詳しく試算します。')+'</small>'
 }
 return '<div class="winterSplit"><div><h3>'+D('Assumptions · forecasts only','試算の仮定')+'</h3><div class="winterRanges">'+Object.keys(axes).map(field).join('')+'</div>'+
  row(btn('plane:0',D('PV × fuel','セル × 往復'),active(!plane)),btn('plane:1',D('Age × heat','劣化 × 損失'),active(plane)))+
  row(btn('grid',D('Test 25 combinations','25通りを試算'),'hot',!!worker),btn('reset',D('Defaults','既定値')))+
  '<small>'+D('Static layout. Parked vehicles, no new construction or deliveries. Up to 30 min steps. Includes dose and panel fatigue, omits new failures. Check a point with the year forecast.',
   '配置を固定し、車両は駐車、建設と新規搬入は停止。最大30分刻みで線量とセルの熱疲労を含め、新たな故障を省略します。選んだ仮定は年間試算で確認できます。')+'</small></div><div><h3>'+D('Feasibility region','成り立つ領域')+'</h3>'+
  (result||'<p>'+D('Choose two axes. Other values stay at the slider settings.','横軸と縦軸の組を選び、残りの2項目はスライダーの値に固定します。')+'</p>')+'</div></div>'
}

import {yearlyKg} from './driver.mjs'
import {returnedCarbon} from './ryugu.mjs'
import {chipRecord} from './compute-ui.mjs'
function challenge(w,D,preview){
 const q=w.trial,off=nuclear(w),busy=q&&!q.done
 return '<div class="winterSplit"><div><h3>'+D('Winter without a reactor','原子炉なしで冬を越す')+'</h3>'+
  '<p>'+D('Record your base for 365.25 Earth days, starting whenever you like. A forecast only estimates how it may fare.',
   '好きな時点から 365.25 地球日、基地が動き続けられるかを記録できます。見通しの試算と、実際に基地で起きたことを分けて記録します。')+'</p>'+
  fold('conditions',D('What the record covers','記録する条件と給電の目安'),
  '<ol>'+[D('Survive · no reactor, full receiver and heater power, no overturn. Make contact in each twelfth of the year.',
   '基地の維持　原子炉を使わず、基地通信と保温に全量給電。転倒せず、年を12等分した各区間に通信可能な時間がある。'),
   D('Produce · also use at least 1 kWh of productive work in each period.','生産　各区間でふるい・焼結・組立・抽出・金属加工などの有効仕事を合計1 kWh以上。'),
   D('Expand · also increase the number of frames, towers and vehicles in every period.','拡大　各区間でセル枠・完成した塔・採掘ローバーの合計数を純増させる。')].map(s=>'<li>'+s+'</li>').join('')+'</ol>'+
  '<small>'+D('Natural blackouts are allowed. Choose shifts, build arrays, store heat or reserve gas. The selected realism and overrides stay with the record.',
   '地形やフレアによる通信の途切れは許容します。時間割、発電塔、蓄熱、ガス備蓄が役立ちます。記録には現実度と個別設定が残ります。')+'</small>')+'</div>'+
  '<div><h3>'+D('Live base','月面の基地')+' · '+profile(w.realism,D)+'</h3>'+
  row(tile(D('Reactor','原子炉'),off?D('Online','稼働中'):D('Inactive','稼働なし'),off?'red':'aqua'),
   tile(D('Days','経過日'),q?num(Math.min(365.25,(w.t-q.start/30)/86400),2)+' / 365.25':'—'))+
  (q?'<p>'+(q.pending?D('Awaiting station report.','基地からの報告を待っています。'):shortfall(q,D))+'</p>':'')+
  (preview?'<p>'+D('After landing, open Annual projects in Operations to start recording.','着陸後に運営の「年間の取り組み」で記録を始められます。')+'</p>':
   row(busy?btn('warp',q.waiting?D('Wait at 10,000×','10,000倍で受信を待つ'):D('Finish year without alert stops','通知で止めずに年末まで早送り'),'hot'):btn('start',q?D('Start another year','次の1年を記録'):D('Start recording','記録を開始'),'hot',off||w.tip),
   w.realism.remote&&w.equipment.reactor?btn('jump:fission',D('Reactor','原子炉')):off||w.onboardOff?btn('off',off?D('Stop onboard generator','船内発電機を止める'):D('Restart onboard generator','船内発電機を再起動')):'',
   q?btn('tab:records',D('Records','記録')):''))+
  (!preview&&!w.realism.remote&&(off||w.onboardOff)?
   powerChange(rates(w),{...w,onboardOff:!w.onboardOff},D,D('After switching the reactor','炉の切替後')):'')+
  (q?.done?'<p>'+D('Export before starting another run.','次の計測を始める前に記録を書き出してください。')+'</p>':'')+
  '</div></div>'+fold('annualLaunch',D('Annual exports · mass driver','マスドライバーの年間射出量'),'<p>'+D('Annual reference target · 1,000 t','年間の目安 1,000 t')+'</p>'+
  '<p>'+D('Escape payload in the last 365 days','直近365日間に脱出軌道へ射出した正味貨物')+'　'+num(yearlyKg(w)/1000,3)+' t　'+
  D('Best','最高')+' '+num((w.driver?.best||0)/1000,3)+' t '+(w.driver?.best>=1e6?'✓':'')+'</p>'+
  (preview?'':btn('jump:driver',D('Launch plan','射出計画'))))+
  fold('annualChip',D('Annual chip consumption','地球製チップの年間消費量'),
  '<p>'+chipRecord(w,D)+'</p><small>'+D('Rolling 365 days. Counts 25 g chips and 50 g controllers on issue or loss. No target is set.',
   '直近365日の計算チップ 25 g と半導体制御器 50 g の使用・劣化を集計。完成品の内蔵分は除外。目標値は未設定です。')+'</small>'+
  (preview?'':btn('jump:ops',D('Operations','運営'))))+
  fold('ryuguCarbon',D('Return 100 kg of carbon from Ryugu to the Moon','リュウグウから炭素 100 kg を月へ持ち帰る'),
   '<p>'+D('Total carbon landed on the Moon','月面に届いた炭素の累計')+'　'+num(returnedCarbon(w),4)+' / 100 kg '+(returnedCarbon(w)>=100?'✓':'')+'</p>'+
   '<small>'+D('Counts the carbon in sealed pods at landing. There is no equipment to use the contents yet.',
    '着陸した時点で密閉容器の中の炭素を数えます。中身を使う設備はまだ世界にありません。')+'</small>'+
   (preview?'':btn('jump:ryugu',D('Expedition plan','遠征計画'))))
}
function compare(D){
 if(!variants.length)return ''
 return table([D('Plan','案'),D('Mode','現実度'),D('Mass kg','質量 kg'),D('Earth kg','地球 kg'),D('Local','月で作った割合'),'Cr',
  D('Margin kWh','余裕 kWh'),D('Deficit kWh','不足 kWh')],variants.map((q,i)=>{
  const b=q.before
  return [btn('select:'+i,(i+1)+' · '+tag(q,D),active(i===selected)),profile(q.realism,D),
   num(b.mass),num(b.earth),pct(b.share),num(b.cost,2),num(q.missing?-q.missing:q.lowest),num(q.missing)]
 }))
}
function forecast(w,D){
 const q=variants[selected],a=q?.settings||settings,b=inventory(w)
 return row(btn('annual',D('Simulate one year','1年を試算'),'hot',!!worker||!!w.tip),
  '<small>'+D('Current loadout','現在の構成')+'　'+num(b.mass)+' kg　·　'+num(b.cost,2)+' Cr</small>',variants.length?btn('clear',D('Clear comparisons','比較をクリア')):'')+
  (q?'<div class="spread wrap"><h3>'+D('Plan ','案 ')+(selected+1)+'　'+tag(q,D)+' · '+time(q.start/30,D)+'</h3>'+
    '<small>'+D('Solar efficiency ','太陽電池の効率 ')+pct(a.pv)+'　'+D('Aging','劣化')+' ×'+a.aging+D('　Fuel cell cycle ','　燃料電池の往復効率 ')+pct(a.roundTrip)+'　'+D('Heat loss','熱損失')+' ×'+a.heatLoss+'</small></div>'+
    summary(q,D)+compare(D)+
    '<small>'+D('Margin is the minimum battery reserve or the negative unserved energy. Compare by changing cargo, installed hardware or shifts and simulating again.',
     '余裕は最低蓄電量、不足した案は累積不足の負値です。貨物・設置機器・時間割を変えて再試算すると比較できます。')+'</small>'+
    (q.missing?'<p>'+D('Review shifts at the first shortfall. Check whether a ridge remains lit there before laying cable.','最初に不足した日の時間割を確認し、その間に発電できる場所を地図と塔の見積もりで探せます。')+'</p>':''):
   '<p>'+D('Run the same clock on a private copy for one year with no new orders. Change the manifest or load schedule and run again to compare. The live mission stays paused.',
    '現在の構成を複製し、追加指示なしで1年を計算します。積み荷や時間割を変えて再試算すると、各案を並べて比較できます。実際の基地は停止したままです。')+'</p>')+
  (w.terrain.estimated?'<p>'+D('Earth view uses the last downlink and the preflight terrain. Live positions, ground edits and pending transmissions may differ.',
    '地球管制では最終受信データと着陸前の地形で推定します。機体位置・地形の改変・未着の指示などで実走と差が出ます。')+'</p>':'')
}
function records(w,D){
 const q=w.trial,p=variants.findLast(a=>a.kind==='replay')
 return row(btn('export',D('Export run · Markdown + JSON','実走を書き出す · Markdown＋JSON'),'hot',!q?.done),
  btn('import',D('Load and replay','読み込んで再現'),'',!!worker),'<input type="file" id="winterFile" accept=".md,.json" hidden>')+
  '<p>'+D('One local file with the bill, daily averages, starting state and inputs. Replay checks the recorded result and adds it to comparisons. No upload.',
   '部品表、日別集計、開始状態、操作を1ファイルに保存します。再現結果は記録と照合し、案の比較に追加します。外部送信はありません。')+'</p>'+
  (p?'<h3>'+D('Replay','再現')+'　'+(p.identical?D('Exact match','完全一致'):p.rounded?D('Matched within rounding (≤ 10⁻⁸)','丸め誤差内で一致（10⁻⁸以下）'):D('Differences detected','相違あり'))+'</h3>'+btn('select:'+variants.indexOf(p),D('Compare','比較へ')):'')+
  (q?.done?'<h3>'+D('Surface run','実走')+'　'+D(['Unmet','Survival','Production','Expansion'],['未達','生存','生産','拡大'])[q.level]+' · '+profile(w.realism,D)+'</h3>'+
   row(tile(D('Earth mass','地球から'),num(q.before.earth)+' kg'),tile(D('Local share','月で作った割合'),pct(q.before.share)),
    tile(D('Spending','費用'),num(q.before.cost)+' Cr'),tile(D('Recording','記録日数'),'365.25 d'))+summary(q,D):
   '<p>'+D('A completed surface year is required for export.','1年の実走を終えると書き出せます。')+'</p>')
}
export function mountWinter(root,w,{ja,tab='task',preview=false,seed,dispatch,begin,warp,issue,download}){
 // A new sheet may represent a different manifest, time or mission.
 worker?.terminate()
 worker=null;grid=null;error=''
 const D=(a,b)=>ja?b:a
 const tabs={task:D('Annual projects','年間の取り組み'),map:D('Solar atlas','日照地図'),plant:D('Storage & towers','貯蔵と発電塔'),forecast:D('Winter outlook','越冬の見通し'),grid:D('Compare assumptions','仮定を比べる'),records:D('Records','記録')}
 const find=s=>root.querySelector(s)
 function render(){
  const body=tab==='task'?challenge(w,D,preview):tab==='map'?mapPanel(D,preview):tab==='plant'?plantPanel(w,D,preview):
   tab==='grid'?gridPanel(D):tab==='records'?records(w,D):forecast(w,D)
  const options='<div class="polarBar">'+Object.entries(tabs).map(([k,v])=>btn('tab:'+k,v,active(k===tab))).join('')+'</div>'
  const conditions=fold('survey',D('Location & calculation details','地点と計算の詳細'),
   '<div class="spread wrap polarMeta"><small>LOLA　/　'+siteLabel()+'</small><small>'+D('Version ','版 ')+buildID+D(' · Random seed ','　乱数の初期値 ')+seed+'</small></div>')
  root.innerHTML=overview('<b>'+tabs[tab]+'</b>　'+D('Stored at base ','基地の蓄電 ')+num(w.store)+' kWh　'+D('Generation ','発電 ')+num(w.gen)+' kW')+
   '<div id="winterState" role="status"></div>'+
   (!preview&&['forecast','task'].includes(tab)?body+fold('winterTabs',D('Winter outlook, sunlight, storage & records','越冬の見通し・日照地図・貯蔵と記録'),options):options+body)+conditions
  status()
  if(tab==='map')drawWinterMap(find('canvas'),layer,ja,w)
 }
 function status(){
  const el=find('#winterState')
  if(el)el.innerHTML=worker?row('<progress value="'+progress+'" max="1"></progress>',pct(progress),btn('cancel',D('Cancel','中断'))):error
 }
 function run(experiment,text){
  if(worker)return
  progress=0;error=''
  const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
  const task=worker=new Worker(url)
  URL.revokeObjectURL(url)
  function stop(){
   task.terminate()
   worker=null
  }
  task.onerror=e=>{if(worker!==task)return;stop();error=D('Calculation failed','計算に失敗しました');render()}
  task.onmessage=({data})=>{
   if(worker!==task)return
   if(data.fraction!=null){progress=data.fraction;status();return}
   stop()
   if(data.error)error=D('Check the save version and input.','保存版と入力データを確認してください。')
   else if(experiment==='grid')grid=data.result
   else{
    variants.push(data.result);selected=variants.length-1
    if(experiment!=='import')tab='forecast'
   }
   if(root.isConnected)render()
  }
  task.postMessage({experiment,world:text?null:{...w,journal:null,trial:null},settings,seed,text,x:plane?'aging':'pv',y:plane?'heatLoss':'roundTrip'})
  render()
 }
 const towerInputs=()=>[...root.querySelectorAll('[data-tower]')]
 root.oninput=e=>{
  const k=e.target.dataset.assumption
  if(k){
   settings[k]=axes[k][+e.target.value]
   e.target.parentNode.querySelector('output').textContent=value(k,settings[k])
  }
  if(e.target.dataset.tower)find('[data-winter="tower"]').disabled=true
 }
 root.onchange=async e=>{
  if(e.target.dataset.assumption){
   grid=null;render();find('[data-assumption="'+e.target.dataset.assumption+'"]').focus()
  }
  if(e.target.id==='winterFile'&&e.target.files[0])run('import',await e.target.files[0].text())
 }
 root.onclick=e=>{
  e.stopPropagation()
  const key=e.target.closest('[data-winter]')?.dataset.winter
  if(!key)return
  const [k,a,b]=key.split(':')
  error=''
  if(k==='tab')tab=a
  if(k==='map')layer=a
  if(k==='start')return begin()
  if(k==='warp')return warp()
  if(k==='jump')return dispatch(key.slice('jump:'.length))
  if(k==='park'){
   const {x,y}=find('canvas').dataset
   return dispatch(x==null?'solarPark':'solarPark:map:'+x+':'+y)
  }
  if(k==='locate')return dispatch('locate:tower:'+a)
  if(k==='off')return issue('onboardOff',[!w.onboardOff])
  if(k==='recover')return issue('winter',['recover',!w.winter.recover])
  if(k==='mode')return issue('winter',[a,b])
  if(k==='switch')return issue('configure',['tower'+a,1,w.policy['tower'+a]?.when==='off'?'all':'off'])
  if(k==='recall')return issue('tower',['recall'],0)
  if(k==='tower')return issue('tower',[{...tower}],0)
  if(k==='probe'){
   if(towerInputs().some(input=>!input.reportValidity()))return
   for(const input of towerInputs())tower[input.dataset.tower]=input.valueAsNumber
  }
  if(k==='point'){
   const c=grid.cells[+a]
   Object.assign(settings,grid.settings,{[grid.x]:c.a,[grid.y]:c.b})
   return run('annual')
  }
  if(k==='annual'||k==='grid')return run(k)
  if(k==='cancel'){worker?.terminate();worker=null}
  if(k==='reset'){Object.assign(settings,defaultAssumptions);grid=null}
  if(k==='plane'){plane=+a;grid=null}
  if(k==='select'){selected=+a;tab='forecast'}
  if(k==='clear'){variants.length=0;selected=0}
  if(k==='import')return find('#winterFile').click()
  if(k==='export'){
   const link=document.createElement('a')
   link.href=URL.createObjectURL(new Blob([archive(download())],{type:'text/markdown;charset=utf-8'}))
   link.download='winter-'+seed+'-'+w.trial.start+'.md'
   link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),1000)
   error=D('Local Markdown file prepared.','ローカルの Markdown ファイルを作成しました。')
  }
  render()
 }
 render()
}
