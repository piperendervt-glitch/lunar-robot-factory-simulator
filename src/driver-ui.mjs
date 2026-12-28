import {builderLabel} from './builder-berths.mjs'
import {pilot,driverPlan,segmentBill} from './driver-work.mjs'
import {flightDefaults,shotPlan,yearlyKg,payloadLimits,receiverCost,charger,driverRate} from './driver.mjs'
import {driverLength,driverExpansion,driverSpeed,driverSurvey} from './driver-physics.mjs'
import {driverStructure} from './driver-structure.mjs'
import {driverMap} from './driver-map.mjs'
import {task,ROBOT,receivers,siteSun,deploySeconds} from './driver-receiver.mjs'
import {bore,fitKg,frameKg} from './driver-profile.mjs'
import {surveyPlots,bindSurvey} from './driver-survey-ui.mjs'
import {townStock} from './town.mjs'
import {icon} from './icons.mjs'
import {E_SINTER} from './physics.mjs'
import {PLANT,kilnBusy} from './power.mjs'
import {routeBill,shipmentIcon} from './production-items.mjs'
import {fold,overview} from './panel.mjs'
import {blockedWork} from './route-report.mjs'

const fmt=(x,n=1)=>Number.isFinite(x)?x.toFixed(n):'—'
const trackIcon=({gap,banks,storage,switching,bore:size},D)=>icon('route:driver',D('Mass driver','マスドライバー'),{gap,banks,storage,switching,...(size>1&&{bore:size})})
const bucketIcon=(bucket,D)=>icon('route:bucket',D('Launch cart','射出台車'),{bucket})
const row=(k,v)=>'<div class="spread wrap"><small>'+k+'</small><b class="mono">'+v+'</b></div>'
const num=(name,label,value,step=1)=>'<label>'+label+' <input type="number" step="'+step+'" name="'+name+'" value="'+value+'"></label>'
const choose=(name,label,value,options)=>'<label>'+label+' <select name="'+name+'">'+Object.entries(options).map(([k,v])=>
 '<option value="'+k+'" '+(String(value)===k?'selected':'')+'>'+v+'</option>').join('')+'</select></label>'
const reason=(err,D)=>err?D(...({
 range:['Check the start, direction and entered amounts','始点・方位と入力した値を確認してください'],length:['Track too short','加速・制動の長さが不足'],
 model:['Beyond the limits of this model.','この先はモデルの範囲外です'],
 force:['More drive units needed','加速する力が足りません。蓄電と開閉器を追加してください'],
 bucket:['A larger cart is needed','大きな台車が必要です'],broken:['Repair the damaged track first','壊れた区間の修理が必要です'],
 capacity:['Not enough stored energy in a section','区間の蓄電が不足'],peak:['Not enough power in a section','区間の瞬間出力が不足'],
 stock:['Insufficient dock stock','ドックの在庫が不足'],load:['Exceeds cargo g rating','積荷の耐加速度を超過'],
 grade:['Beyond the limits of this model. Cut or pier too high.','この先はモデルの範囲外です。切土が深すぎるか、支柱が高すぎます。'],survey:['Beyond the limits of this model. Outside surveyed terrain.','この先はモデルの範囲外です。測量した地形の外です。'],
 down:['Base has fallen over','基地が転倒しています'],furnace:['A furnace is needed','焼結炉が必要です'],
 busy:['Already working','作業中'],rover:['The site rover needs an arm and must be free','工事担当の採掘ローバーに腕があり、手が空いているか確認してください'],builder:['The builder and each crate must fit on rover 01 together','結合ロボットと各箱を採掘ローバー 01 に一緒に積めるか確認してください'],
 site:['Foundation overlaps a structure','構造物と基礎が干渉'],lock:['Base offline','基地が停止しています'],
 route:['No vehicle route','経路なし'],fund:['Insufficient credit','資金不足'],missing:['Needs equipment','機材が必要']
 }[err]||[err,err])):''
const failureMode=(mode,D)=>D(...(({
  anchor:['Ground brace','地中の控え'],
  slide:['Footing slip','基礎の滑り'],tilt:['Overturning','転倒・傾き'],settlement:['Settlement','沈下'],
  uplift:['Uplift','浮き上がり'],buckling:['Pier buckling','橋脚座屈'],joint:['Pier joint','橋脚継手'],
  bending:['Bending','曲げ'],compression:['Compression','圧縮'],shear:['Shear','せん断'],tension:['Tension','引張']
 })[mode]||['Support','支え']))
const failurePhase=(phase,D)=>phase==='pulse'?D('Launch','加速'):phase==='brake'?D('Brake','制動'):D('Dead load','自重')
const section=at=>at+'–'+(at+100)+' m'
export const failure=(q,D)=>section(q.at)+' · '+failurePhase(q.phase,D)+' · '+failureMode(q.mode,D)+' · '+
 (q.stress>1&&q.stress<1.005?'＞1.00':fmt(q.stress,2))+'×'
function warning(q,D,launch=false){
 return q?.stress>1?'<div class="caution">'+D('Expected to break','壊れる見込み')+'　'+failure(q.first||q,D)+
  (launch?D(' · You will lose the cargo and cart.','　破損すると積み荷と台車を失います。'):'')+'</div>':''
}
function strength(q,D){
 if(!q)return ''
 const mode=failureMode(q.mode,D),phase=failurePhase(q.phase,D)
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
  row(D('Vertical acceleration from curves','縦の曲がりによる加速'),fmt(q.curve,2)+' m/s²')+
  row(D('Combined acceleration on cargo','積み荷にかかる合成加速度'),fmt(q.payloadG,2)+' g')+
  '<small>'+D('Static approximation. Overloaded supports fail during construction or launch.','静的な近似です。限界を超えた支えは工事中や射出時に壊れます。')+'</small></div>'
}
// Inner width of the shell and the length a sinter load of 1.5 t/m³ takes.
export const parcel=(kg,size)=>({width:.36*size,length:kg/(1500*Math.PI*(.18*size)**2)})
const parcelRow=(q,line,D)=>{
 if(!q?.kg)return ''
 const p=parcel(q.kg,bore(line))
 return row(D('Parcel in the rail · width × length','線路に入る荷物・太さ × 長さ'),fmt(p.width,2)+' × '+fmt(p.length,1)+' m')+
  (p.length>8*p.width?'<small>'+D('Long and thin for this rail. A wider rail makes the parcel shorter.','この線路では細長い荷物になります。太い線路なら短くまとまります。')+'</small>':'')
}
export function alignment(draft){
 const [p,b]=draft.points
 const a={...pilot,...draft.options}
 if(!a.follow){delete a.rc;delete a.levelAt}
 if(p){
  a.x=Math.round(p.x);a.y=Math.round(p.y)
  if(b)a.az=(Math.atan2(b.x-a.x,b.y-a.y)*180/Math.PI+360)%360
 }
 return a
}
export function driverDraft(w){
 const d=w.driver,last=d?.sections.at(-1)
 return {kind:'driver',points:[],options:{feeds:last?.feeds??d?.feeds??1,banks:last?.banks??d?.banks??1,
  supports:last?.supports??d?.supports??2,fillHeight:last?.fillHeight??d?.fillHeight??1},
  selected:d?.length||0,metres:Math.max(300,(d?.length||0)+100)}
}
// The player explicitly selects a work order. Changing the targeted stage
// reads the installed counts; incrementing a field quotes the difference.
export function driverWork(w,draft,work,at=0){
 const d=w.driver,seg=work==='extend'?d?.sections.at(-1):d?.sections[at/100]
 draft.selected=work==='extend'?d?.length||0:at
 Object.assign(draft.options,{work,at,feeds:seg?.feeds??d?.feeds??1,banks:seg?.banks??d?.banks??1,supports:seg?.supports??d?.supports??2,
  fillHeight:seg?.fillHeight??d?.fillHeight??1,bucket:d?.bucket||10})
 if(work==='extend')delete draft.options.work
}
export function driverWorkTime(q,change=false,renew=false,at=0){
 const s=q.seg
 return q.eta+s.work*600/bore(q.line)**2+s.trips*(120+(change?0:renew?at+50:q.length-50)*4)
}
export function driverEditor(w,draft,ui,full=false){
 const {D,ja,button,duration}=ui
 const a=alignment(draft),q=driverPlan(w,a),l=w.driver||a
 const joint=driverExpansion(q.length||100,250,l.gap)
 const size=bore(l),frame=frameKg(l),feedKW=8*size**2
 const change=a.work==='bucket',renew=a.work==='repair'||a.work==='upgrade'
 const actions={extend:D('Extend by 100 m','100 m 延ばす'),upgrade:D('Add equipment','設備を増やす'),repair:D('Repair','修理する'),bucket:D('Replace cart','台車を替える')}
 const title=actions[a.work]||(l.length?actions.extend:D('Build 100 m','100 m 施工'))
 const seg=renew&&l.sections?.[a.at/100]
 const picture=change?bucketIcon(a.bucket,D):trackIcon(q.line||l,D)
 let html=full?'<b class="routeName">'+picture+title+'</b>':'<div class="spread"><h2 class="routeName">'+picture+D('Mass driver','マスドライバー')+'</h2>'+button('routeCancel','×')+'</div>'+
  button('driverMap',D('Plan on map & profile','地図と断面図で計画'),'main')
 html+='<p>'+(!w.driver?D('Pick a start within 30 m of the dock, at Y ≤ −'+(4+size)+' m. Then pick a direction.','ドックから30 m以内、Y が −'+(4+size)+' m 以下で始点を選び、次に方位を選びます。'):
  D('Built ','建設済み ')+l.length+' m　'+fmt(l.az,2)+'° / '+l.pitch+'°')+'</p>'+
  '<div class="routeOpts driverFields">'+(!w.driver?
   num('x','X',a.x)+num('y','Y',a.y)+num('az',D('Bearing °','方位 °'),fmt(a.az,3),.01)+num('pitch',D('Start angle °','初めの傾き °'),a.pitch,.01)+
   '<label><input type="checkbox" name="follow" '+(a.follow?'checked':'')+'>'+D('Follow terrain','地形に沿わせる')+'</label>'+
   (a.follow?num('rc',D('Minimum bend radius m','最小曲率半径 m'),a.rc??9000,100)+
    num('levelAt',D('Level at m (0 to skip)','水平に戻す位置 m（0で指定なし）'),a.levelAt??0,100):'')+
   choose('switching',D('Switch','開閉'),a.switching,{silicon:D('Semiconductor','半導体'),local:D('Rotary + magnetic','回転機＋磁気増幅')})+
   choose('storage',D('Storage','蓄電'),a.storage,{flywheel:D('Flywheel','フライホイール'),capacitor:D('Capacitors','コンデンサ')})+
   num('gap',D('Gap mm','継ぎ目 mm'),a.gap)+num('bore',D('Rail size (1 = 0.7 m bore)','線路の太さ（1 で内径 0.7 m）'),a.bore??1):
   l.length?choose('work',D('Task','作業'),a.work||'extend',actions):'')+
   (renew?choose('at',D('Section','区間'),a.at,Object.fromEntries(l.sections.map((s,i)=>[100*i,section(100*i)+(s.broken?D(' · Broken','・破損'):'')]))):'')+
   (!a.work||a.work==='repair'?num('fillHeight',D('Fill up to, m','盛土にする高さ m'),a.fillHeight??1,.1):'')+
   (change?num('bucket',D('New cart kg','新しい台車 kg'),a.bucket??l.bucket??frame):
    num('feeds',fmt(feedKW,0)+D(' kW feeds',' kW 給電系統'),a.feeds)+num('banks',D('Bank sets / 100 m','蓄電・出力の組数'),a.banks)+
    num('supports',D('Supports / 100 m','支えの組数'),a.supports??1))+
   choose('who',D('Builder','結合ロボット'),a.who??-1,{'-1':D('Auto','自動'),...Object.fromEntries(
    Array.from({length:w.equipment.builder},(_,i)=>[i,builderLabel(i)+' · '+(w.metal.builders[i]?.mass||60)+' kg']))})+
   (change||a.work==='upgrade'?'':'<label><input type="checkbox" name="local" '+(a.local?'checked':'')+'>'+D('Lunar guides & coils','月で作った案内軌道・コイル')+'</label>')+'</div>'
 if(w.lineWork?.plan?.kind==='driver')html+=blockedWork(w,D,button)
 if(seg)html+='<small>'+D('Enter totals. Installed · feeds / banks / supports ','工事後の合計を指定。現在の給電 / 蓄電・出力 / 支え ')+
  (seg.feeds??l.feeds??1)+' / '+(seg.banks??l.banks)+' / '+(seg.supports??1)+'</small>'
 if(!w.driver)html+='<small>'+D('Bore '+fmt(.7*size)+' m, bed '+2*size+' m wide, for cargo of up to about '+fmt(fitKg(l),0)+' kg at a time. A rail twice as wide takes 8 times the load, about 4 times the parts and power for the work. The size cannot be changed later.',
  '内径 '+fmt(.7*size)+' m、路盤の幅 '+2*size+' m。1 回に約 '+fmt(fitKg(l),0)+' kg までの荷物に向きます。太さを 2 倍にすると荷物は 8 倍、部材と工事の電力は約 4 倍になります。太さは後から変えられません。')+'</small>'
 if(!w.driver)html+='<small>'+D('The first order fixes the route and buries a conveyor from the dock to its start. Each order covers 100 m.','最初の発注で線形が決まり、ドックから始点まで地下搬送機も埋めます。工事は100 mずつです。')+'</small>'
 if(!change)html+='<small>'+D('Add feeds in every section. The connected section with the fewest feeds sets the limit.',
  '給電は後から各区間に追加できます。つながった区間のうち、最も少ない系統数が上限です。')+'</small>'
 const issue=!w.driver&&(a.pitch< -5||a.pitch>45)?reason('model',D)+D(' Start angle must be from −5° to 45°.','初めの傾きは −5～45° です。'):
  !w.driver&&![1,2,3,4,5].includes(a.gap)?D('Choose a joint gap of 1 to 5 whole millimetres.','継ぎ目は 1～5 mm の整数で指定します。'):
  !w.driver&&!(Number.isSafeInteger(size)&&size>=1)?D('Rail size must be a whole number from 1.','線路の太さは 1 以上の整数で指定します。'):
  a.follow&&(a.rc<1000||a.levelAt<0||a.levelAt%100)?reason('model',D)+D(' Use a radius of at least 1,000 m and a levelling distance in 100 m steps.','半径は 1,000 m 以上、水平に戻す位置は 0 m 以上の 100 m 刻みで指定します。'):
  q.err!=='range'?reason(q.err,D):change?D('Enter a different cart mass of at least '+frame+' kg.','今と異なる '+frame+' kg 以上の台車を指定してください。'):
  a.work==='upgrade'?D('Select intact track and increase at least one count.','壊れていない区間を選び、組数を増やしてください。'):
  a.work==='repair'?D('Select damaged track. Keep or raise the fill height.','壊れた区間を選択し、盛土にする高さを元の値以上にしてください。'):reason(q.err,D)
 html+=warning(q.structure,D)+'<div class="caution">'+issue+'</div><div class="flex wrap">'+
  (w.driver?'':button('routeUndo',D('Undo','元に戻す'),'',!draft.points.length))+
  button('routeLay',title,'hot',!!q.err)+button('earth',D('Order','調達'))+'</div>'
 if(q.seg){
  const s=q.seg
  const eta=driverWorkTime(q,change,renew,a.at)
  html+=row(D('Equipment / trips','機材 / 往復'),fmt(s.kg)+' kg / '+(q.trips??'—')+D(' runs','便'))+
   row(D('Work / rated time','工事 / 定格工期'),fmt(s.work,0)+' kWh · '+duration(eta))+
   (q.feeders?row(D('Buried conveyor from the dock','ドックからの地下搬送機'),fmt(q.feeders.reduce((n,m)=>n+m.length,0))+' m · '+q.feeders.length+D(' sections',' 本')+(q.line.bends?' · '+q.line.bends.length+D(' corners around obstacles',' か所で曲げて障害物を避けます'):'')):'')+
   (change?'':row(D('Cut / fill','切土 / 盛土'),fmt(s.cut)+' / '+fmt(s.fill)+' m³')+
    row(D('Piers / sinter','支柱 / 現地焼結'),fmt(s.pier)+' m / '+fmt(s.base/1000,2)+' t'))+
   fold('worksStructure',D('Support details','支えの詳細'),strength(q.structure,D)+
    row(D('Expansion at Δ250 K','伸び Δ250 K'),fmt(joint.metres,3)+' m'+(joint.buckled?D(' · buckle','・座屈') :'')))
 }
 if(q.parts&&Object.keys(q.parts).length)html+='<small>'+D('Parts · needed / in stock','部材・必要数 / 在庫')+'</small>'+
  routeBill(w,q,townStock,n=>fmt(n,Number.isInteger(n)?0:2),ui)
 return {html,preview:{...q,kind:'driver',waypoints:draft.points}}
}
const targets=D=>({test:D('Test · cargo comes back','試射（荷物は戻ります）'),surface:D('Surface','弾道輸送'),orbit:D('Lunar orbit','月周回'),l1:'L1',escape:D('Escape','脱出'),asteroid:D('Asteroid transfer','小惑星移行')})
// The robot at the landing point, in words. It works from its own panel.
export function receiverState(w,n,{D,duration}){
 const t=task(n),r=n.robot
 if(!t)return n.units===0?D('No net','網なし'):D('Ready to catch','受け取れます')
 const left=duration(t.seconds-(r?.done||0))
 const dark=r&&r.kwh<=1e-9&&ROBOT.panel*siteSun(w,n)<ROBOT.kw
 return (t.kind==='deploy'?D('Its robot is setting up the net · ','現地のロボットが網を張っています　あと '):
  D('Its robot is bringing cargo in from the net · ','現地のロボットが網から荷物を運び込み中　あと '))+left+
  (dark?D(' · waiting for sunlight',' ・日光を待っています'):'')
}
const targetFields=(o,D)=>choose('target',D('Target','目標'),o.target,targets(D))+
 (o.target==='surface'?num('range',D('Range m','距離 m'),o.range):num('speed',D('Speed m/s','速さ m/s'),o.speed??driverSpeed[o.target],.1))+
 num('kg',D('Cargo kg','積み荷 kg'),o.kg,.5)+num('g',D('Acceleration g','加速 g'),o.g,.1)
const table=(labels,rows)=>'<div class="railRows"><table><thead><tr>'+labels.map(t=>'<th>'+t+'</th>').join('')+
 '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(t=>'<td>'+t+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
function throughput(w,d,q,D){
 if(!q?.energy)return ''
 const row=kw=>{
  const r=driverRate(w,d,q,kw)
  return [fmt(kw),fmt(q.net),fmt(q.speed),fmt(r.charge/60,2),fmt(r.cycle/60),fmt(r.perDay),fmt(r.energyDay)]
 }
 const generation=Math.max(0,w.gen||0)
 const powers=[generation,...[10,100,1000].filter(p=>Math.abs(p-generation)>.05)]
 const title=q.err||q.overload||q.structure?.first?
  D('If the equipment and supplies are ready','必要な設備と物資が揃った場合の試算'):D('Launch estimate','射出の見込み')
 return '<div class="spread wrap"><b>'+title+'</b><small>'+D('Track ','全長 ')+d.length+' m　'+D('Storage ','蓄電 ')+fmt(q.capacity)+' kWh　'+D('Charge limit ','給電 ')+fmt(charger(d))+' kW</small></div>'+
  table([D('Power','発電')+' kW',D('Load','積み荷')+' kg',D('Speed','速さ')+' m/s',D('Charge min','充電 分'),D('Interval min','間隔 分'),D('kg/day','kg/日'),D('Power alone kg/day','発電だけ kg/日')],powers.map(row))+
  '<small>'+D('Top row uses current generation. Other rows compare constant output. All power goes to the driver. Assumes the track and cart can take the load. Excludes cooling waits, other loads and missed catches.',
  '先頭は今の発電、以下は発電を変えた場合。全電力を回し、設備が荷重に耐えると仮定した試算です。放熱待ち、ほかの消費、受け取り失敗は含みません。')+
  (q.target==='test'?D(' Tests return the cargo. Here kg/day is the mass tested, with none shipped.','試射では 1 日に試せる重さを示します。積み荷を回収するので輸送量は 0 kg です。'):'')+'</small>'
}
function stages(q,D){
 if(!q?.stages?.length)return ''
 const demand=(v,b,n=1)=>'<span class="'+(v>b?'red':'')+'">'+fmt(v,n)+' / '+fmt(b,n)+'</span>'
 return fold('driverStages',D('Each 100 m · needed / installed','100 m ごとの必要量と設備の能力'),
  table([D('Section','区間'),D('Stored energy','蓄電')+' kWh',D('Power','出力')+' MW',D('Force','力')+' kN',D('Support load','支えの負荷'),D('Vertical','縦の加速')+' m/s²'],
   q.stages.map(s=>{
    const r=q.structure?.rows?.[s.at/100]
    return [section(s.at),demand(s.energy,2*s.banks,3),demand(s.peak/1000,s.peakLimit/1000),demand(s.force/1000,s.forceLimit/1000),
     '<span class="'+(r?.stress>1?'red':'')+'">'+fmt(100*r?.stress)+'%</span>',fmt(r?.curve,2)]
   })))
 }
// The survey is independent of an order. Only the quoted work at right
// changes the world, even when previewing a multi-kilometre extension.
export function driverSurveyPanel(w,draft,values,ui){
 const {D}=ui,order=driverEditor(w,draft,ui,true),a=alignment(draft),d=w.driver
 const {target,kg,g,braces,speed,range}={...flightDefaults,...values}
 const o={target,kg,g,braces,...(target==='surface'?{range}:{speed})}
 const line={customers:{},...(d||a),fillHeight:a.fillHeight,bucket:a.work==='bucket'?a.bucket:(d?.bucket??frameKg(d||a))}
 if(a.work==='repair')line.sections=d.sections.map((s,i)=>i*100===a.at?{...s,fillHeight:a.fillHeight}:s)
 const survey=driverSurvey(w,line,draft.metres)
 const sections=line.sections=survey.segments.map((s,i)=>{
  const prev=d?.sections[i]
  if(prev)return order.preview.result&&order.preview.at===100*i?order.preview.result:prev
  return segmentBill(s,{...line,feeds:a.feeds,banks:a.banks,supports:a.supports},i===0,a.local)
 })
 line.length=survey.length
 if(line.switching==='local'){
  line.rotaryKW=0
  for(const s of sections){
   if(s.broken)break
   const pairs=s.pairs||[]
   line.rotaryKW+=pairs.reduce((a,b)=>a+b.limit/1000,0)+.35*((s.banks??line.banks)-pairs.length)
  }
 }
 const q=line.length?shotPlan({...w,driver:line},o):null
 const structure=q?.structure??driverStructure(w,line,sections,null)
 const at=draft.selected??0,r=structure?.rows?.[at/100],s=sections[at/100]
 const selected=s?row(section(at),D('Support load ','支えの負荷 ')+fmt(100*r?.stress)+' % · '+D('Pier ','支柱 ')+fmt(s.column??(s.pier?s.high:0))+' m'):''
 const html='<div class="railDraft"><div>'+surveyPlots(w,draft,ui)+'</div><aside>'+
  '<div class="driverFields"><label>'+D('Survey length m','測量する長さ m')+' <input type="number" step="100" value="'+draft.metres+'" id="railMetres"></label></div>'+
  '<div class="caution">'+reason(survey.err,D)+'</div>'+
  selected+(w.terrain.estimated?'<p>'+D('Site report required. The unobserved ground is shown as flat.','未観測地形は平面で仮計算。現地で確認が必要です。')+'</p>':
   row(D('Survey · cut / fill','測量区間の切土 / 盛土'),fmt(survey.cut,0)+' / '+fmt(survey.fill,0)+' m³'))+
  '<h3>'+D('Work order','発注する工事')+'</h3>'+order.html+'</aside></div>'+
  '<h3>'+D('Preview a launch of sinter feed on this route','この線形で焼結材の射出を試算')+'</h3>'+
  '<div class="driverFields" id="shotPlan">'+targetFields(o,D)+num('braces',D('Braces','補強台'),o.braces)+'</div>'+
  warning(structure,D,!!q?.structure)+(q?.err?'<p class="caution">'+reason(q.err,D)+'</p>':'')+
  (q?.overload?'<p class="caution">'+D('Existing receivers cannot catch this shipment.','現在の受け手ではこの荷物を受け取れません。')+'</p>':'')+
  (q?.total?row(D('Required length / cart','必要な長さ / 台車の重さ'),fmt(q.total)+' m / '+fmt(q.requiredBucket,0)+' kg'):'')+
  parcelRow(q,line,D)+throughput(w,line,q,D)+stages(q,D)+fold('surveyStrength',D('Structure details','構造の詳細'),strength(structure,D))
 return {html,bind(root,refresh){
  bindSurvey(root,w,draft,{line,survey,structure},ui,refresh,at=>{
   const s=d?.sections[at/100]
   if(s)driverWork(w,draft,s.broken?'repair':'upgrade',at)
   else if(d)driverWork(w,draft,'extend')
   else draft.metres=at+100
  })
 }}
}
const phase=(v,D)=>D(...({
 hold:['Awaiting launch','出発待ち'],
 deliver:['Stocking','資材搬入'],out:['Outbound','搬送中'],lay:['Sinter & lay','焼結・敷設'],back:['Returning','敷設機帰還'],
 cask:['Firing the shell','容器を焼成'],load:['Loading','積み込み'],charge:['Charging','充電'],pulse:['Launching','加速'],brake:['Braking','制動'],return:['Recovering','回収']
 }[v]||['Ready','待機']))
// Who has the pack in hand, and what a waiting shot is waiting for.
function shotPhase(w,s,D){
 if(s?.phase==='cask')return kilnBusy(w)?D('Waiting for the furnace','焼結炉が空くのを待機'):D('Furnace is firing the shell','焼結炉で容器を焼成中')
 if(s?.phase==='return')return s.target==='test'?D('Cart is bringing the cargo back','荷物を載せた台車が戻っています'):D('Empty cart is coming back','空の台車が戻っています')
 if(s?.phase==='load')return s.who==null?D('Waiting for a free builder to load','積み込む結合ロボットの手が空くのを待機'):
  D('Builder '+builderLabel(s.who)+' is loading','結合ロボット '+builderLabel(s.who)+' が積み込み中')
 return phase(s?.phase,D)
}
export function driverPanel(w,values,ui,preview){
 const {D,button,credits,duration}=ui
 const d=w.driver,o={...flightDefaults,...values}
 const remote=w.terrain.estimated,report=d?.forecast
 const matched=report&&[...Object.keys(flightDefaults),'speed'].every(k=>o[k]===report.options[k])
 const q=d?.length?(remote&&matched?report.q:shotPlan(w,o)):null
 const a=q?.prediction?.nominal
 const title=D('Mass driver','マスドライバー')
 const l=preview||d||pilot
 const site=button('route:driver',D('Build, extend or repair','建設・延伸・修理'))+(d?button('watchDriver',D('View site','現地を見る')):'')+button('spaceport',D('Spaceport','宇宙港'))
 let html=overview('<b class="routeName">'+trackIcon(l,D)+title+'　'+(preview?D('Plan ','計画 ')+l.length+' m':!d?.length&&!d?.job?D('Not built','未建設'):
  D('Track length ','走路 ')+(d.length||0)+' m　'+(d?.job?phase(d.job.phase,D):shotPhase(w,d?.shot,D)))+'</b>'+
  (!d?.length?'<small>'+D('An electric track accelerates cargo. A 100 m section allows a test that brings the cargo back. The map shows a possible alignment.','電力で荷物を加速する走路です。100 m で試射できます。地図には計画例を表示します。')+'</small>':''))
 if(w.lineWork?.plan?.kind==='driver')html+=blockedWork(w,D,button)
 if(!d?.length||preview){
  if(d?.job)html+=row(D('Crew / train','採掘ローバー / 敷設機'),(w.lineWork?.trip||0)+' / '+(w.lineWork?.trips||0)+'　'+d.job.trip+' / '+d.job.trips)
  return html+'<div class="mainActions">'+site+'</div>'+fold('alignment',D('Map and track length','地形図と必要な走路の長さ'),driverMap(w,l,null,ui)+'<p>'+D('At 30 g, escape requires 9.63 km plus braking. People travel by lander.','脱出には 30 g で 9.63 km に加え制動路が必要です。人は着陸機で移動します。')+'</p>')
 }
 const labels=targets(D)
 const goods={feed:D('Sinter feed','焼結材'),oxygen:'O₂',water:'H₂O',metal:D('Sheet','金属板'),propellant:'H₂ + O₂',motor:D('Motor','モーター'),lBuilder:D('Builder','月で作った結合ロボット'),lRover:D('Mining rover','月で作った採掘ローバー')}
 if(d.legacyRisk)html+='<p class="caution">'+D('Under the previous save’s conditions this track is expected to break at the next launch.','保存時の条件では次の射出で壊れる見込みです。')+'</p>'
 for(const [i,s] of d.sections.entries())if(s.broken)html+='<p class="caution">'+section(i*100)+'　'+D('Broken · needs repair','破損・修理が必要')+'</p>'
 if(d.failures?.length)html+=fold('breaks',D('Failures','破損の記録'),d.failures.slice().reverse().map(f=>row(duration(f.t),failure(f,D))).join(''))
 html+='<div class="mainActions">'+site+'</div>'+
  (d.tested&&!d.delivered&&!d.orbital?'<p class="aqua">'+D('The test worked. From now on the cargo flies to its target and only the empty cart comes back.','試射は成功しました。次からは荷物が行き先へ飛び、戻るのは空の台車だけです。')+'</p>':'')+
  '<p>'+D('Target ','目標 ')+labels[o.target]+D('　Cargo ','　積み荷 ')+shipmentIcon(o.key,goods[o.key])+goods[o.key]+' '+(q.net??o.kg)+' kg</p>'+
  '<details class="panelFold" data-section="shot"><summary>'+D('Cargo, destination and acceleration','積み荷・行き先と加速の指定')+'</summary>'+
  '<div class="driverFields" id="shotPlan">'+targetFields(o,D)+
  (o.target==='test'?'':choose('key',D('Cargo','積み荷'),o.key,goods))+num('seconds',D('Period s','周期 s'),o.seconds)+
  num('braces',D('Braces','補強台'),o.braces)+(o.target==='test'?'':num('receiverUnits',D('Receiver sets to add','追加する受け手の組数'),o.receiverUnits))+'</div>'+
  '<small>'+icon('cargo:launchBrace',D('Brace','補強台'))+D('Each brace adds 12 kg and raises the cargo rating by 90 g. Available ','補強台 1 台につき 12 kg 増え、耐加速が 90 g 上がります。在庫 ')+(w.equipment.launchBrace??0)+'</small>'
 html+='</details>'
 if(remote)html+='<div class="flex wrap">'+button('shot:predict',D('Request site prediction','現地に予測を照会'))+
  '<small>'+(matched?D('Report at ','予測受信　T＋')+duration(report.t):D('Flat estimate. Request a site prediction to check the supports.','地形未観測。平面で概算しています。支えの強さは現地に予測を照会してください。'))+'</small></div>'
 if(q.hazards?.length)html+='<p class="caution">'+D('In the firing line or fall zone','射線・落下域に施設あり')+'　'+q.hazards.map(p=>'('+fmt(p.x)+', '+fmt(p.y)+') m').join('　')+'</p>'
 if(a){
  const p=q.prediction,shell=!(d.casks||[]).some(m=>Math.abs(m-q.cask)<1e-6)
  const rate=driverRate(w,d,q,charger(d)),fastest=rate.cycle
  const ship=d.customers[o.target],incoming=ship?.incoming??ship
  const blocked=o.target==='surface'&&(!a.impact||a.err||Math.abs(a.range-q.range)>1)
  html+=throughput(w,d,q,D)+
   row(bucketIcon(q.bucket,D)+D('Cart · needed / installed','台車の重さ・必要 / 現在'),fmt(q.requiredBucket,0)+' / '+fmt(q.bucket,0)+' kg')+
   parcelRow(q,d,D)+
   (q.cask?row(D('Shell for the cargo','積み荷を包む容器'),fmt(q.cask,2)+' kg · '+(shell?D('Fired from sinter feed in ','焼結材から焼く ')+duration(q.cask*E_SINTER/(1000*PLANT.print)):
     D('Reuses the one from the test','試射で戻った容器を再使用'))):'')+
   row(D('Loading · builder, conveyor and hoist','積み込み・結合ロボットと地下搬送機、巻上機'),q.lifts+D(' trips · ',' 便 · ')+duration(rate.load))+
   (o.target==='test'?'':row(D('Packed / receiver now','梱包後 / 現在の受取能力'),fmt(q.kg)+' / '+fmt(q.receiverKg)+' kg'))+
   fold('prediction',D('Speed, energy and strength','速度・電力量と強度の予測'),'<div class="driverData">'+row(D('Release','射出速度'),fmt(q.speed,2)+' m/s')+
   row(D('Drive + brake','加速 ＋ 制動'),fmt(q.length)+' + '+fmt(q.brake)+' m')+
   row(D('Peak section energy','1 区間の消費の最大値'),fmt(q.stage,3)+' kWh')+
   row(D('Cargo acceleration / rating','積み荷の加速 / 耐えられる加速'),fmt(q.payloadG,2)+' / '+fmt(q.rating)+' g')+
   row(D('Energy / heat','電力積算 / 排熱'),fmt(q.energy,3)+' / '+fmt(q.heat,3)+' kWh')+
   row(D('Peak / average','瞬時 / 平均'),fmt(q.peak/1000,2)+' MW / '+fmt(q.average,2)+' kW')+
   row(D('Minimum cycle at rated input','定格での最短周期'),duration(fastest))+
   row(D('Heat / cooling','計画排熱 / 放熱能力'),fmt(q.heatKW,2)+' / '+fmt(.01*d.length,2)+' kW')+
   row(D('Charger / recovery','充電上限 / 回収'),fmt(charger(d))+' kW / '+duration(q.cycle))+'</div>'+
   strength(q.structure,D)+
   row(D('Expansion for 250 K rise','温度が 250 K 上がったときの伸び'),fmt(q.thermal.metres,2)+' m')+
   row(D('Velocity / azimuth / elevation error','速度・方位・仰角の誤差'),'±'+fmt(p.dv,3)+' m/s　±'+fmt(p.dAz,3)+'°　±'+fmt(p.dPitch,3)+'°　→ '+fmt(p.miss)+' m'))
  html+=stages(q,D)+warning(q.structure,D,true)
  if(q.overload)html+='<p class="caution">'+(q.clearing?D('The net there is not ready for this cargo yet. If you launch now, the cargo will be lost.','向こうの網がまだ空いていません。いま撃つと荷物を失います。ロボットの作業が終わるまで待ちましょう。'):D('With the receivers now in place, this cargo will be lost. Each set handles 300 kg.','現在の受け手では荷物を失います。網・捕集船は 1 組 300 kg まで受け取れます。'))+'</p>'
  if(q.thermal.buckled)html+='<p class="caution">'+D('Heating may buckle the track.','熱で走路が曲がる恐れがあります。')+'</p>'
  if(blocked)html+='<p class="caution">'+D('Terrain or guideway intercepts the trajectory before the target.','地形・走路と干渉し指定地点に届きません。')+'</p>'
  if(q.seconds<fastest||q.heatKW>.01*d.length)html+='<p class="caution">'+D('Requested period exceeds handling, power or cooling capacity.','指定周期では搬送・電力・放熱のいずれかが不足します。')+'</p>'
  if(q.err)html+='<b class="caution">'+(q.err==='builder'?D('A builder is needed to load the cargo','積み込みに結合ロボットが必要です'):reason(q.err,D))+'</b>'
  html+='<div class="flex wrap">'+button('shot:fire',D('Fire once','1 発射出'),'hot',!!q.err)+
   (d.repeat?button('shot:stop',D('End series','定期射出停止')):button('shot:repeat',D('Repeat','定期射出'),'',!!q.err))+
   (o.target==='test'?'':button('shot:receiver',(o.target==='surface'?D('Send net and robot','受け取りの網とロボットを送る'):D('Hire catcher','捕集船を契約'))+' × '+o.receiverUnits+'　'+credits(receiverCost(w,o.target,o.receiverUnits)),'',!!(o.target==='surface'?blocked||d.delivery:incoming?.ready>w.t)))+
   '</div>'
  html+=fold('map',D('Flight and landing map','飛行と着地点の地図'),driverMap(w,d,remote&&!matched?(d.shot||d.last):q,ui))
  if(o.target==='surface')html+=row(D('Receiving net · 10 m stroke','受け取りの網・10 m で止める'),fmt(a.arrival)+' m/s　'+
   (d.delivery?D('Lander arrives in ','着陸機の到着まで ')+duration(d.delivery.arrival-w.t):!d.net?D('No net','未設置'):q.catchable?D('In range','捕集圏内'):q.receiverKg?D('Will miss','捕集圏外'):D('Not ready','準備中')))+
   (!d.net&&!d.delivery?'<small>'+D('A lander brings the net, its masts and a robot. The robot sets the net up in about '+Math.round(deploySeconds/3600)+' hours, then brings each parcel in to the store beside it.',
    '着陸機が網と支柱、ロボット 1 台を運びます。ロボットが約 '+Math.round(deploySeconds/3600)+' 時間で網を張り、届いた荷物を横の置き場へ運び込みます。')+'</small>':'')
  if(!['surface','test'].includes(o.target)){
   html+=row(D('Capture','捕集'),!ship?D('No contract','未契約'):incoming.ready>w.t?duration(incoming.ready-w.t):D('On station','配置済み'))+
    '<p>'+D('A single impulse leaves the launch point on the trajectory. A ship must capture the payload before its return.','単発加速では軌道が射出点を通ります。再落下する前に捕集船が必要です。')+
    '　'+D('Perilune','近月点高度')+' '+fmt(a.perilune/1000,2)+' km　'+(a.capture?duration(a.time):D('Intercept unavailable','捕集点に届きません'))+'</p>'
   if(a.returnFlight)html+=row(D('Uncaught · returns in','捕集失敗時の再落下まで'),duration(a.returnFlight.time))
   if(q.sale&&!q.sale.err)html+=row(D('Sale / demand left','売上見込 / 残需要'),credits(q.sale.net)+' / '+fmt(q.sale.remaining,0)+' kg')
  }
 }else html+='<p class="caution">'+reason(q.err,D)+'</p>'
 if(d.job)html+=row(D('Construction · cart runs','工事・敷設機往復'),d.job.trip+' / '+d.job.trips)
 for(const [i,n] of receivers(d).entries())html+='<div class="receiverSite">'+row(D('Receiving site','受け取り場所')+' · '+fmt(n.range,0)+' m',
  (n.units??1)*300+' kg　'+receiverState(w,n,ui))+row(D('In its store','置き場の荷物'),
  Object.entries(n.cargo).map(([k,v])=>shipmentIcon(k,goods[k])+goods[k]+' '+fmt(v)+' kg').join(' / ')||'—')+
  (n.waiting?.length?row(D('Still in the net','網の中'),n.waiting.length+D(' parcels',' 個')):'')+
  button('watchReceiver:'+i,D('View receiving site','受け取り場所を見る'))+'</div>'
 if(d.result)html+=row(D('Last handoff','直近の受け取り'),(d.result.caught?D('Caught','捕集'):D('Lost','喪失'))+' · '+goods[d.result.key]+' '+fmt(d.result.net)+' kg · '+credits(d.result.revenue))
 if(d.flying?.length)html+=row(D('In flight / next arrival','飛行中 / 次の到着'),d.flying.length+' · '+duration(Math.min(...d.flying.map(f=>f.due))-w.t))
 if(d.repeat?.wait&&!d.shot)html+='<p class="muted">'+D('The series is waiting for the net to be cleared.','向こうの網が空くのを待って、次を撃ちます。')+'</p>'
 if(d.blocked)html+='<p class="caution">'+reason(d.blocked,D)+'</p>'
 html+=fold('history',D('Usage, shipping and records','使用量と輸送・記録'),'<div class="driverData">'+row(D('Used / hot','消費積算 / 残熱'),fmt(d.energy)+' / '+fmt(d.hot)+' kWh')+
  row(D('Received / lost','受領 / 損失'),fmt(d.received)+' / '+fmt(d.lost)+' kg')+
  row(D('Escape in 365 days','365日間の脱出量'),fmt(yearlyKg(w)/1000,3)+' / 1,000 t')+'</div>'+
  '<p>'+D('Trial uses sinter feed. Sealed liquids need a 1 kg flight tank. Machines ship whole.','試射は焼結材を保持。液体には密閉缶 1 kg が必要。機材は一式単位。')+
  '　'+D('Unbraced rating','補強前の耐加速')+' '+payloadLimits[o.key]+' g　'+D('At 3 g people would need','人は 3 g で')+' '+fmt(driverLength(2380,3)/1000)+' km'+D(' to escape. Use a lander.',' 必要なため着陸機を使用。')+'</p>'+
  '<div class="flex wrap">'+button('shot:reserve',d.robot?shipmentIcon(d.robot.id,goods[d.robot.id])+goods[d.robot.id]:d.reserve?D('Cancel robot hold','発送保留を解除'):D('Hold next lunar robot','次の月で作ったロボットを発送用に保留'),d.reserve?'sel':'',!!d.robot)+button('winter:task',D('Annual projects','年間の取り組み'))+'</div>')
 return html
}
