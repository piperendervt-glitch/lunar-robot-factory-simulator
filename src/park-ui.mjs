// The draft belongs to the desk. Only an explicit order crosses the radio.
import {parkQuote,parkStatus,parkSnapshot,parkRated} from './park.mjs'
import {parkBoxCapacity,parkKg,partsMass} from './park-parts.mjs'
import {parkMaterials,parkImports} from './park-supply.mjs'
import {parkMap} from './park-map.mjs'
import {rule,rates} from './power.mjs'
import {plan} from './sim.mjs'
import {surveyLimit} from './lola.mjs'
import {terrainState} from './terrain.mjs'
import {opticalClear} from './solar.mjs'
import {leadLabel} from './site-lead.mjs'
import {builderLabel} from './builder-berths.mjs'
import {partSource,sourceTitle,partKey,partIcon} from './production-items.mjs'
import {itemName} from './manifest.mjs'
import {metalName} from './metallurgy.mjs'
import {fold} from './panel.mjs'
import {refreshPage} from './windows.mjs'

const num=(n,d=1)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const pct=n=>num(100*n)+'%',power=n=>num(n,2)+' kW',kg=n=>num(n,2)+' kg'
const point=p=>'X '+num(p.x)+'　Y '+num(p.y)+' m'
const btn=(key,s,cls='',off=false)=>'<button type="button" data-park="'+key+'" class="'+cls+'"'+(off?' disabled':'')+'>'+s+'</button>'
const pair=(title,v,cls='')=>'<div class="spread wrap"><small>'+title+'</small><b class="'+cls+'">'+v+'</b></div>'
const tile=(title,v)=>'<div><small>'+title+'</small><b>'+v+'</b></div>'
const nameOf=(key,ja)=>partKey(key).startsWith('cargo:')?itemName(key,ja):metalName(key,ja)
const phases={
 queued:['Queued','順番待ち'],base:['Setting the feet and bins','脚と箱を据える'],fill:['Filling the bins','箱に砂を入れる'],
 mast:['Raising the mast','柱を立てる'],upper:['Hoisting the top beam','上の横桁を上げる'],lower:['Hoisting the bottom beam','下の横桁を上げる'],
 panel:['Hanging the panels','パネルをつるす'],connect:['Connecting power','送電線をつなぐ'],complete:['Complete','完成'],
 repair:['Repairing','修理中'],remove:['Removing','撤去中'],fallen:['Fallen','倒壊']
}
const issues={
 stock:['Waiting for parts','部品待ち'],rover:['Waiting for the site rover','工事担当のローバー待ち'],
 builder:['Waiting for a builder','結合ロボット待ち'],power:['Waiting for power','電力待ち'],
 site:['The foundation or rotating panels overlap another object.','脚や回転するパネルが他の物と重なります。'],
 range:['A foot lies outside the survey.','測量した範囲から脚がはみ出します。'],
 invalid:['Check the positions, count and soil mass.','位置・基数・砂の量を確認してください。'],
 route:['No path from the dock to the work site.','ドックから工事場所までの道がありません。'],
 busy:['Another job is under way.','ほかの作業が進んでいます。']
}
const partShortage=(t,ja)=>(t.missing||[]).map(k=>nameOf(k,ja)).join(' / ')
const message=(code,{D,txt})=>issues[code]?D(...issues[code]):txt(code)
const phase=(t,D)=>D(...(phases[t.fallen?'fallen':t.phase]||phases[t.ready?'complete':'queued']))

// A source switch only gates its own output. Unlike a consuming circuit
// it has no load-shedding rank, and never loses a slot to another unit.
export function parkSchedule(w,bus,D){
 const units=w.park?.units.filter(t=>t.ready)
 if(!units?.length)return ''
 const shifts={all:D('Always','終日'),day:D('Day only','昼のみ'),night:D('Night only','夜のみ'),off:D('Off','停止')}
 return '<h3>'+D('Solar park · generation shifts','太陽光発電所・発電する時間帯')+'</h3><div class="parkShifts">'+units.map(t=>{
  const id='tower'+t.id,title=D('Tracker ','追尾パネル ')+t.id
  return '<label>'+title+'<b>'+power(bus.pv[t.id]?.net)+'</b><select data-circuit="'+id+'" data-field="when" aria-label="'+title+'">'+
   Object.entries(shifts).map(([k,v])=>'<option value="'+k+'"'+(rule(w,id).when===k?' selected':'')+'>'+v+'</option>').join('')+'</select></label>'
 }).join('')+'</div>'
}

export function parkImportNotes(w,draft,D){
 const bill=parkImports(w,draft?.parts),notes={}
 if(bill)for(const [key,row] of Object.entries(bill.rows)){
  const n=num(bill.ordered?row.short:row.need),m=num(row.stock),k=num(row.transit)
  notes[key]=(bill.ordered?D('Solar park · need '+n+' more','発電所の残りの工事に あと '+n+' 個'):
   D('Solar park plan · '+n+' needed','発電所の計画に '+n+' 個'))+
   D(' ('+m+' in stock, '+k+' in transit)','（在庫 '+m+'、輸送中 '+k+'）')
 }
 return notes
}

function materials(rows,{D,ja,button}){
 const heads=[D('Part','部品'),D('Need','必要'),D('Stock','在庫'),D('In transit','輸送中'),'kg',D('Get parts','調達')]
 const body=Object.entries(rows).map(([key,{need,stock,transit,short}])=>{
  const label=nameOf(key,ja),source=partSource(key)
  return '<tr><td>'+partIcon(key,label)+label+'</td>'+
   [num(need),num(stock),num(transit),num(need*parkKg(key),2)].map((n,i)=>
    '<td data-label="'+heads[i+1]+'"'+(i===1&&short?' class="red"':'')+'>'+n+'</td>').join('')+
   '<td>'+button(source,sourceTitle(source,D)+' ›')+'</td></tr>'
 })
 return '<div class="parkTable"><table><thead><tr>'+heads.map(h=>'<th>'+h+'</th>').join('')+
  '</tr></thead><tbody>'+body.join('')+'</tbody></table></div>'
}
const shortages=rows=>Object.values(rows).filter(r=>r.short).length

function chart(y,D){
 const peak=Math.max(.01,...y.curve),v=[...y.curve,y.curve[0]]
 const path=v.map((p,i)=>(i?'L':'M')+(360*i/(v.length-1)).toFixed(1)+' '+(88-81*p/peak).toFixed(1)).join('')
 const label=D('Delivered power by Sun direction','太陽の方位と届く電力')
 return '<div class="spread wrap"><b>'+label+'</b><small>0 – '+power(peak)+'</small></div>'+
  '<svg role="img" aria-label="'+label+'" viewBox="0 0 360 88" preserveAspectRatio="none">'+
  '<path stroke="#ffffff38" d="M0 7H360M0 47H360M90 0V88M180 0V88M270 0V88"/>'+
  '<path fill="#ffc45828" stroke="#ffd073" vector-effect="non-scaling-stroke" d="'+path+'V88H0Z"/><path data-ray stroke="#9dedfc"/></svg>'+
  '<div class="spread"><small>N 0°</small><small>E 90°</small><small>S 180°</small><small>W 270°</small><small>N 360°</small></div>'+
  '<input type="range" data-bearing min="0" max="360" step="2" aria-label="'+D('Sun direction','太陽の方位')+'">'+
  '<div class="spread wrap"><output></output>'+btn('now',D('Current sun','いまの太陽'))+'</div>'+
  '<small>'+D('Slide to see the shadows at 1.5° elevation.','つまみを動かすと、太陽の高さ 1.5° で影を比べられます。')+'</small>'
}

function annual(y,D){
 return '<div class="parkMetrics">'+tile(D('Mean over one year','1年の平均'),power(y.mean))+
  tile(D('Lowest day · day ','最も少ない日・')+y.day+D('','日目'),power(y.worst))+'</div>'+
  '<b>'+D('Yearly loss to shade','影で失う割合・年間')+'</b><div class="parkLoss">'+
   [[D('Terrain','地形'),y.terrain],[D('Other panels','隣のパネル'),y.mutual],[D('Other objects','ほかの物'),y.other]].map(([label,n])=>
    '<div>'+label+' <b>'+pct(n)+'</b></div>').join('')+'</div>'+
  '<small>'+D('Daily averages from the estimate time, with clean cells. Includes drive and dedicated line losses.',
   '試算時点からの日平均です。新品のセルで、追尾に使う電力と専用線での損失を引いています。')+'</small>'
}

function workReport(w,t,bus,confirm,ui){
 const {D,button,ja}=ui,id='tower'+t.id,h=w.health?.[id],p=bus.pv[t.id]
 const s=parkStatus(w,t),status=h?.failed?D('Fault','故障'):phase(t,D)
 const a=t.cell==='earth',missing=partShortage(t,ja)
 const job=w.lineWork?.park&&w.lineWork.id===t.id?w.lineWork:null
 const assigned=w.park.job?.id===t.id?w.park.job:w.park.queue?.find(j=>j.id===t.id)
 const removing=assigned?.withdraw||assigned?.work==='remove'
 const waiting=removing?D('Removal ordered','撤去を指示済み'):assigned?.work==='repair'?D('Repair ordered','修理を指示済み'):''
 const supply=job&&bus.loads.find(l=>l.id==='parkBuild')
 const activity=job&&({dock:D('Returning to dock','ドックへ戻る'),load:D('Loading','積み込む'),deliver:D('Hauling','運ぶ'),return:D('Returning','基地へ戻る'),
  assemble:D('At work','作業中')+' · '+pct(t.progress)})[job.phase]
 return '<div class="spread wrap"><b>'+t.id+' · '+status+'</b>'+button('locate:park:'+t.id,D('View','位置を見る'))+'</div>'+
  '<small>'+point(t)+' · '+D(a?'Earth':'Moon',a?'地球製':'月製')+'</small>'+
  (t.wait?'<div class="red">'+message(t.wait,ui)+' '+missing+'</div>':'')+
  (waiting?'<div class="aqua">'+waiting+'</div>':'')+
  (activity?pair(leadLabel(w,D)+' + '+D('Builder ','結合ロボット ')+builderLabel(job.who),activity):'')+
  (supply?pair(D('Site power · from base','基地からの工事用電力'),power(supply.kw*supply.fraction)):'')+
  pair(D('Delivered now','いま届く電力'),power(p?.net||0))+
  pair(D('Mast stages / panels','柱の段数 / パネル'),(t.stages||0)+' / '+(a?20:16)+'　·　'+(t.panels||0)+' / 40')+
  pair(D('Soil in bins / planned','箱の砂 / 計画'),kg(t.soil||0)+' / '+kg(t.targetSoil))+
  pair(D('Parts · installed / waiting on site','部品・据え付け済み / 現場に仮置き'),kg(t.installedKg||0)+' / '+kg(partsMass(t.staged||{})))+
  pair(D('Trips / site energy','運んだ回数 / 現場の電力量'),num(t.runs||0)+D(' / ',' 回 / ')+num(t.siteKWh||0,2)+' kWh')+
  (!t.fallen?pair(D('Tilt / stability factor','傾き / 転倒への余裕'),num(s.tilt,2)+'° / '+num(s.margin,2)):'')+
  (t.ready?pair(D('Shade · terrain / panels / other','影・地形 / 隣のパネル / その他'),[p.terrain,p.mutual,p.other].map(pct).join(' / '))+
   pair(D('Dose / dust loss','線量 / ほこりの損失'),num(t.pvDose||0,3)+' Gy / '+pct(1-opticalClear(t.plantDust)))+
   pair(D('Cable / line loss','電線 / 送電損失'),num(t.metres)+' m / '+power(p?.loss||0)):'')+
  '<div class="flex wrap">'+(h?button('asset:'+id,D('Inspect & clean','点検と清掃')):'')+
  (t.ready?button('schedule',D('Shifts','時間割'))+(!waiting?btn('repair',D('Repair · 1 plate','修理・板 1 枚')):''):'')+
  (removing?'':confirm===t.id?btn('confirm',D('Confirm removal','撤去を決定'),'hot')+btn('keep',D('Cancel','やめる')):
    btn('remove',t.fallen?D('Recover parts','部品を回収'):D('Remove','撤去')))+
  (t.wait==='stock'?(t.missing||[]).map(k=>button(partSource(k),nameOf(k,ja)+' ›')).join(''):'')+'</div>'
}

export function mountPark(root,world,draft,ui,{issue,task,workerSource}){
 const {D,button,duration,elapsed}=ui,find=s=>root.querySelector(s),view=draft.view??={x:0,y:0,span:480}
 const o=draft.layout??={az:90,spacing:60,count:1,rows:1,gap:60,cell:'moon'}
 const points=draft.points??=[]
 let w,land,q,tracking,confirm=false,trial,year,worker
 let free=!!draft.free,manage=!!draft.selected
 const named=k=>find('[name="'+k+'"]')
 const field=(k,text,min,max,step='any')=>'<label>'+text+'<input type="number" name="'+k+'" value="'+(o[k]??'')+'" step="'+step+'"'+
  (min==null?'':' min="'+min+'"')+(max==null?'':' max="'+max+'"')+(k==='soil'?' placeholder="'+D('Design','設計量')+'"':' required')+'></label>'
 root.innerHTML='<div class="spread wrap parkNav"><div class="flex wrap">'+btn('rows',D('In rows','列で並べる'))+btn('free',D('One at a time','1基ずつ置く'))+
  btn('list',D('Work & service','工事と管理'))+'</div><b id="parkLive"></b></div>'+
  '<div class="parkSplit"><div><div class="spread wrap parkTools"><div class="flex wrap">'+btn('in','＋')+btn('out','−')+
  btn('base',D('Base','基地'))+btn('fit',D('Fit all','全体を見る'))+'</div><small id="parkCursor"></small></div>'+
  '<canvas aria-label="'+D('Solar park layout','太陽光発電所の配置図')+'"></canvas><div id="parkStep" class="aqua"></div>'+
  '<small>'+D('Drag to pan · wheel to zoom. Blue marks your plan, gold marks orders. Dark bands show panel shadows on the ground. Purple marks mutual shade.',
   'ドラッグで移動、ホイールで拡大・縮小。水色が計画、黄が注文済み。黒い帯は地面に落ちる影、紫は隣の影に入る割合です。')+'</small>'+
  '<div id="parkPlot"></div></div><div>'+
  '<div id="parkForm"><div class="parkFields">'+
  '<label>'+D('Cells','太陽電池')+'<select name="cell">'+['moon','earth'].map(k=>'<option value="'+k+'"'+(o.cell===k?' selected':'')+'>'+
   (k==='moon'?D('Moon','月製'):D('Earth','地球製'))+' · '+power(parkRated(k,world.winter.assumptions.pv))+'</option>').join('')+'</select></label>'+
  field('soil',D('Soil kg / unit','砂 kg / 基'),0,parkBoxCapacity)+
  '</div><div id="parkGrid" class="parkFields">'+field('count',D('Units per row','1列の基数'),1,256,1)+field('spacing',D('Spacing m','間隔 m'),0)+
  field('rows',D('Rows','列の数'),1,256,1)+field('gap',D('Row spacing m','列の間隔 m'),0)+
  field('x',D('First X · east m','始点 X・東 m'))+field('y',D('First Y · north m','始点 Y・北 m'))+
  field('az',D('Bearing ° from north','北から時計回り °'))+'<div>'+btn('direction',D('Pick direction','向きを選ぶ'))+'</div></div>'+
  '<div id="parkPoints" class="flex wrap">'+btn('undo',D('Undo last point','末尾を戻す'))+btn('clear',D('Clear points','点を消す'))+'</div>'+
  '<small>'+D('34 m tower · 12 × 20 m panel. Blank uses the design soil mass. Set 0 for empty bins.','高さ34 m、受光面12 × 20 m。砂は空欄なら設計量、0なら空の箱です。')+'</small>'+
  '<div id="parkQuote"></div><div id="parkYear"></div><div class="flex wrap parkSubmit">'+btn('routes',D('Check routes','道を調べる'))+
  btn('annual',D('Estimate one year','1年を試算'))+btn('order',D('Order construction','工事を指示'),'hot')+'</div></div>'+
  '<div id="parkWork"><label>'+D('Ordered trackers','注文した追尾パネル')+'<select name="unit"></select></label><div id="parkReport"></div></div>'+
  '<div id="parkNotice" role="status"></div></div></div><div id="parkBill"></div>'+
  '<div class="flex wrap parkNav">'+button('power',D('Power','電力'))+button('winter:map',D('Solar atlas','日照地図'))+
  button('fleet',D('Fleet','機体と配車'))+button('supply',D('Supply flight','補給便'))+'</div>'
 const input=k=>find('[data-park="'+k+'"]')
 const notice=(msg='',bad=false)=>{const el=find('#parkNotice');el.className=bad?'red':'aqua';el.textContent=msg}
 const options=()=>free?{cell:o.cell,soil:o.soil,points:points.map(p=>({...p}))}:{...o}
 const full=()=>free?points.length>256:o.count*o.rows>256
 const placed=()=>free?points.length>0:o.x!=null&&o.y!=null
 const map=parkMap(find('canvas'),view,{D,
  pick(p,t){
   if(t){draft.selected=t.id;setMode('list');return}
   if(manage)return
   if(free){
    if(points.length>=256)return notice(limit(),true)
    points.push(p)
   }else if(tracking&&placed()){
    if(o.x===p.x&&o.y===p.y)return
    o.az=Math.round(((Math.atan2(p.x-o.x,p.y-o.y)*180/Math.PI+360)%360)*10)/10
    named('az').value=o.az;tracking=false
   }else{
    o.x=p.x;o.y=p.y;named('x').value=p.x;named('y').value=p.y;tracking=true
   }
   estimate()
  },
  task(p,e){notice(task(p,e),true)},
  cursor(p){find('#parkCursor').textContent=point(p);return !manage&&!free&&tracking}
 })
 function instructions(){
  find('#parkStep').textContent=manage?D('Select a tracker on the map or in the list.','地図か一覧で調べるパネルを選びます。'):
   free?D('Click to add one tracker.','押した場所に1基ずつ追加します。'):
   tracking?D('Now click in the direction of the row.','次に、列を延ばす向きを押します。'):D('Click the first position, then the direction.','地図で始点を押し、次に向きを押します。')
 }
 function updateMap(){map.update(land,!manage&&q?q.units:[],draft.selected,trial)}
 const limit=()=>D('Estimate up to 256 trackers at once. Additional orders may follow.','1回の試算は256基までです。続けて追加できます。')
 function cancel(){worker?.terminate();worker=null}
 // Separate from the running world worker. Cancelling a forecast cannot
 // interrupt construction or let a late result replace the next layout.
 function run(experiment,done){
  cancel()
  const url=URL.createObjectURL(new Blob([workerSource],{type:'text/javascript'}))
  const job=worker=new Worker(url),start=w.t
  URL.revokeObjectURL(url)
  input('annual').disabled=input('routes').disabled=true
  const fail=()=>{
   if(job!==worker)return
   cancel();input('annual').disabled=input('routes').disabled=false
   notice(D('The estimate failed. Check the layout.','試算できませんでした。配置を確認してください。'),true)
  }
  job.onerror=fail
  job.onmessage=({data})=>{
   if(job!==worker)return
   if(data.error)return fail()
   cancel();input('annual').disabled=input('routes').disabled=false
   done(data.result,start)
  }
  job.postMessage({experiment,world:{...land,journal:null,trial:null},units:q.units,options:options()})
 }
 function estimate(check=false,result=null){
  cancel();notice()
  find('#parkPlot').innerHTML=find('#parkYear').innerHTML=''
  year=null;trial=null
  const fields=[...root.querySelectorAll('#parkForm input')].filter(n=>!free||n.name==='soil')
  const limitM=Math.SQRT2*surveyLimit
  const outside=!free&&(Math.abs(o.x)>limitM||Math.abs(o.y)>limitM||o.spacing*(o.count-1)>2*limitM||o.gap*(o.rows-1)>2*limitM)
  const valid=!outside&&!full()&&placed()&&fields.every(n=>n.validity.valid)
  q=valid?result||parkQuote(land,options(),check?plan:undefined):null
  draft.parts=q&&!['invalid','range'].includes(q.err)?q.parts:null
  if(full())notice(limit(),true)
  else if(outside)notice(message('range',ui),true)
  else if(!valid&&placed())notice(message('invalid',ui),true)
  input('direction').disabled=!placed()
  input('undo').disabled=input('clear').disabled=!points.length
  input('order').disabled=!q||!!q.err
  input('routes').disabled=!q||['invalid','range'].includes(q.err)
  input('annual').disabled=!q||['invalid','range'].includes(q.err)
  instructions();updateMap()
  find('#parkQuote').innerHTML='';find('#parkBill').innerHTML=''
  if(!q)return
  const wrong=q.units.findIndex(t=>t.err),units=q.units
  if(q.err)notice((wrong<0?'':'#'+(wrong+1)+' · ')+message(q.err,ui),true)
  if(q.err==='invalid'||q.err==='range')return
  find('#parkQuote').innerHTML='<div class="parkMetrics">'+tile(D('Rated at completion','完成時の定格'),power(q.rated))+
   tile(D('With current sunlight','今の光なら届く電力'),'<span id="parkNow">'+power(q.now)+'</span>')+'</div>'+
   pair(D('Trackers / parts','基数 / 部品の重さ'),units.length+D(' / ',' 基 / ')+kg(q.kg))+
   pair(D('Delivery runs / time','運ぶ回数 / 工期'),num(q.trips)+D(' / ',' 回 / ')+duration(q.seconds))+
   pair(D('Soil / loss at rated output','砂 / 定格時の送電損失'),kg(q.soil)+' / '+power(q.loss))+
   pair(D('Lowest stability factor · goal 1.5','転倒への余裕・最小値（目標1.5）'),num(q.margin,2),q.margin<1.5?'red':'aqua')+
   '<small>'+leadLabel(w,D)+' · '+(check?D('Route estimate','経路で試算'):D('Straight-line estimate','直線で概算'))+
   D(' · excludes waits.','・待ち時間を除きます。')+'</small>'
  const {rows}=parkMaterials(w,q.parts),shortage=shortages(rows)
  const details=units.map((t,i)=>{
   const s=parkStatus(w,t)
   return '<div class="parkUnit"><b>#'+(i+1)+'</b> '+point(t)+' · '+num(s.tilt,2)+'° · '+kg(t.targetSoil)+' · '+num(t.required)+' m · '+
    num(s.moment/1000)+' kN·m · ×'+num(s.margin,2)+(t.err?' <span class="red">'+message(t.err,ui)+'</span>':'')+'</div>'
  }).join('')
  find('#parkBill').innerHTML=fold('parkParts',D('Parts & stock','部品と在庫')+'<span id="parkMissing">'+(shortage?D(' · missing items ','・足りない品目 ')+shortage:'')+'</span>'+
   D(' · from Earth ','・地球から ')+kg(units.reduce((n,t)=>n+t.imported,0)),materials(rows,ui))+
   fold('parkStability',D('Stability at 0.15 g and line length','水平 0.15 g での転倒への余裕と線の長さ'),
    '<p>'+D('The stability factor divides the restoring moment by the overturning moment. The 0.15 g load is a design check. No tremor is scheduled.',
     '脚と重さで押さえる力のモーメントを、横から倒すモーメントで割ります。0.15 g は設計用の荷重です。月震は起きません。')+'</p>'+
    '<small>'+D('Location · tilt · soil · cable run · overturning moment · stability factor',
     '位置・傾き・砂・電線の必要長・転倒モーメント・余裕')+'</small>'+details)
 }
 function setMode(mode){
  cancel()
  manage=mode==='list'
  if(!manage){draft.free=free=mode==='free';draft.selected=null}
  tracking=confirm=false
  for(const k of ['rows','free','list'])input(k).classList.toggle('sel',k===mode)
  find('#parkForm').hidden=manage;find('#parkWork').hidden=!manage
  find('#parkGrid').hidden=free;find('#parkPoints').hidden=!free
  find('#parkPlot').hidden=manage
  if(manage){trial=null;notice();instructions();refresh(w)}
  else estimate()
 }
 function slider(actual=false){
  const el=find('[data-bearing]')
  if(!el||!year)return
  if(actual)el.value=2*Math.round(((w.sun.az*180/Math.PI+360)%360)/2)
  const az=el.valueAsNumber
  find('[data-ray]').setAttribute('d','M'+az+' 0V88')
  find('#parkPlot output').textContent=az+'° · '+power(year.curve[az/2%year.curve.length])+' · '+D('at 1.5°','高さ1.5°')
  trial=actual?null:az;updateMap()
 }
 function refresh(current){
  w=current;land=w.terrain.estimated?{...w,terrain:terrainState()}:w
  const units=w.park?.units||[],ready=units.filter(t=>t.ready),bus=units.length?rates(w):null
  const sum=ready.reduce((kw,t)=>kw+(bus.pv[t.id]?.net||0),0)
  find('#parkLive').textContent=D('Built ','完成 ')+ready.length+' / '+units.length+D(' · now ',' 基　現在 ')+power(sum)
  if(manage){
   const box=named('unit'),t=units.find(t=>t.id===draft.selected)||units.find(t=>t.wait)||units[0]
   const labels=units.map(p=>'<option value="'+p.id+'">'+p.id+' · '+phase(p,D)+' · '+point(p)+'</option>').join('')
   if(box.innerHTML!==labels)box.innerHTML=labels
   box.disabled=!t;box.value=draft.selected=t?.id||''
   const next=document.createElement('div');next.id='parkReport'
   next.innerHTML=t?workReport(w,t,bus,confirm,ui):D('No construction orders yet.','まだ工事を指示していません。')
   refreshPage(find('#parkReport'),next)
   const rows=parkMaterials(w)?.rows,bill=find('#parkBill')
   if(rows&&Object.keys(rows).length){
    const all=document.createElement('div');all.id='parkBill'
    all.innerHTML='<h3>'+D('Remaining parts & stock · all orders','残りの部品と在庫・発注済みの全基')+'</h3>'+materials(rows,ui)
    refreshPage(bill,all)
   }else bill.replaceChildren()
  }else if(q&&find('#parkNow')){
   find('#parkNow').textContent=power(parkSnapshot(land,q.units,w.sun).net)
   const bill=find('[data-section="parkParts"]')
   if(bill){
    const {rows}=parkMaterials(w,q.parts),shortage=shortages(rows)
    find('#parkMissing').textContent=shortage?D(' · missing items ','・足りない品目 ')+shortage:''
    const next=document.createElement('div');next.innerHTML=materials(rows,ui)
    refreshPage(bill.querySelector('.parkTable'),next.firstElementChild)
   }
  }
  updateMap()
 }
 function send(options){
  const before=w.park?.units.length||0,{err,w:next}=issue(options)
  if(err){notice(message(err,ui),true);return}
  w=next
  if(!options.work){
   draft.selected=w.park?.units[before]?.id
   draft.parts=null
   points.length=0;delete o.x;delete o.y;named('x').value=named('y').value=''
  }
  setMode('list');notice(D('Order sent.','指示を送りました。'))
 }
 root.onclick=e=>{
  const k=e.target.closest('[data-park]')?.dataset.park
  if(!k)return
  if(['rows','free','list'].includes(k))return setMode(k)
  if(k==='in'||k==='out')return map.zoom(k==='in'?.5:2)
  if(k==='base'){Object.assign(view,{x:0,y:0,span:480});updateMap();return}
  if(k==='fit'){
   const sites=manage?w.park?.units:q?.units
   if(!sites?.length)return
   const x=sites.map(t=>t.x),y=sites.map(t=>t.y)
   const minX=Math.min(...x),minY=Math.min(...y),maxX=Math.max(...x),maxY=Math.max(...y)
   Object.assign(view,{x:(minX+maxX)/2,y:(minY+maxY)/2,span:Math.min(35000,Math.max(maxX-minX,maxY-minY)*1.2+55)})
   updateMap();return
  }
  if(k==='direction'){tracking=true;instructions();return}
  if(k==='undo'||k==='clear'){if(k==='undo')points.pop();else points.length=0;estimate();return}
  if(k==='routes'){
   if(q.units.length===1)return estimate(true)
   notice(D('Checking routes…','経路を計算中…'))
   return run('parkRoute',result=>estimate(true,result))
  }
  if(k==='now')return slider(true)
  if(k==='annual'){
   notice(D('Estimating sunlight…','日照を計算中…'))
   return run('parkYear',(result,start)=>{
    year=result
    find('#parkYear').innerHTML=annual(year,D)
    find('#parkPlot').innerHTML=chart(year,D)
    notice(D('Estimate at ','試算時点 ')+elapsed(start));slider(true)
   })
  }
  if(k==='order')return send(options())
  if(k==='repair'||k==='confirm'&&confirm===draft.selected)return send({work:k==='repair'?'repair':'remove',id:draft.selected})
  if(k==='remove'||k==='keep'){confirm=k==='remove'&&draft.selected;refresh(w)}
 }
 root.oninput=e=>{
  if(e.target.hasAttribute('data-bearing'))return slider(false)
  if(!e.target.closest('#parkForm'))return
  const n=e.target
  if(n.name==='cell')o.cell=n.value
  else if(!n.value)delete o[n.name]
  else o[n.name]=n.valueAsNumber
  if(n.name==='az')tracking=false
  estimate()
 }
 root.onchange=e=>{
  if(e.target===named('unit')){draft.selected=e.target.value;confirm=false;notice();refresh(w)}
 }
 refresh(world)
 setMode(manage?'list':free?'free':'rows')
 if(world.terrain.estimated)find('#parkLive').insertAdjacentHTML('afterend','<small>'+D('Last report · preflight terrain estimate','最終受信時点・着陸前の地形で試算')+'</small>')
 return {refresh,dispose(){cancel();map.dispose()}}
}
