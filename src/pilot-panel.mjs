import {benchmark} from './telemetry-lab.mjs'
import {propagation} from './remote-clock.mjs'
import {fold,overview} from './panel.mjs'

const number=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'—'
const selected=(v,k)=>v===k?'sel':''
const names=D=>({rover:D('Mining rover 01','採掘ローバー 01'),builder:D('Builder','結合ロボット'),
 hold:D('Last observation','最後の観測位置'),linear:D('Constant velocity','等速の予測'),twin:D('Physics model','物理計算による予測'),learn:D('Adaptive model','観測で補正した予測'),
 flat:D('Level','平地'),slope:D('Slope','斜面'),soft:D('Soft soil','軟弱土'),dig:D('Excavation','掘削'),tenon:D('Tenon','ほぞ'),tip:D('Tipping','転倒'),fall:D('Falling','落下'),
 force:D('Contact','接触力'),tilt:D('Tilt','傾斜'),loss:D('Link loss','通信断')})
const modes=D=>({A:D('Raw','遅延映像'),B:D('Predict','予測'),C:D('Spread','不確かさ'),D:D('Waypoint','経由地')})
export function pilotSettings(w,p,{D,button}){
 const a=names(D),ref=p.reflex,standard=w.realism.preset==='standard'
 const check=(name,text,on,off=false)=>'<label><input type="checkbox" name="'+name+'" '+(on?'checked ':'')+(off?'disabled':'')+'>'+text+'</label>'
 const choice=(name,text,pairs)=>'<label>'+text+'<select name="'+name+'">'+Object.entries(pairs).map(([k,label])=>'<option value="'+k+'" '+(p[name]===k?'selected':'')+'>'+label+'</option>').join('')+'</select></label>'
 const field=(name,text,v,min,max,step)=>'<label>'+text+'<input type="number" name="'+name+'" value="'+v+'" min="'+min+'" max="'+max+'" step="'+step+'" required></label>'
 return '<form id="pilotSetup"><div class="pilFields">'+choice('kind',D('Camera','機体カメラ'),{rover:a.rover,builder:a.builder})+
 choice('model',D('Predictor','予測器'),{hold:a.hold,linear:a.linear,twin:a.twin,learn:a.learn})+
 choice('path',D('Range','通信距離'),{near:D('Moon · near','月・近地点'),moon:D('Moon · mean','月・平均'),far:D('Moon · far','月・遠地点'),mars:D('Mars equivalent','火星相当')})+
 field('minutes',D('Mars · min per leg','火星・片道 分'),p.minutes,3,22,1)+
 field('relay',D('Relay only · s / leg','中継時のみ 秒/片道'),p.relay,0,60,.01)+
 field('processing',D('Processing · s / leg','地上処理 秒/片道'),p.processing,0,60,.01)+'</div>'+
 '<div class="pilChecks">'+check('delay',D('Signal delay','通信遅延'),p.delay,!standard)+'<b id="roundTrip"></b></div>'+
 '<h3>'+D('Onboard stops','機体側の停止条件')+'</h3><small>'+D('Zero disables each limit. Tilt needs a powered rack for the mining rover or the rail core.','0 で無効。傾斜判定には採掘ローバーは稼働中のラック、結合ロボットはレール側コアが必要です。')+(!w.equipment.rack?D(' No rack installed.',' ラック未搭載。'):'')+'</small>'+
 '<div class="pilFields">'+field('force',D('Contact · N','接触力 N'),ref.force,0,10000,1)+field('tilt',D('Tilt · °','傾斜 °'),ref.tilt,0,90,.1)+
 check('loss',D('Stop at signal loss','通信断で止まる'),ref.loss)+field('spacing',D('Waypoint · m','経由地間隔 m'),p.spacing,.1,4.5,.1)+'</div>'+
 '<div class="pilChecks">'+check('smooth',D('Smooth corrections','ずれを滑らかに補正'),p.smooth)+check('vignette',D('Narrow VR field','VR 視野を狭める'),p.vignette)+'</div>'+
 '<p class="hint">'+D('W/S drive · A/D turn · R/F retract/lower · E dig or grip. For assembly, submit a job in Build, hold E to grip and seat, W to carry and S to return. Entering takes manual control on arrival.',
 'W/S 前後・A/D 旋回・R/F 上下・E 長押しで掘削。結合は建設で発注し、E 把持 → W 運搬 → E 締結 → S 帰還。指令到着時に手動へ切り替わります。')+'</p>'+
 '<div class="row">'+button('lab:errors',D('Trials','比較実験'))+button('pilotApply',p.active?D('Send settings','設定を送信'):D('Take control','操縦を開始'),'hot')+'</div></form>'
}
export function pilotValues(form,p){
 const value=k=>form.elements[k].value,checked=k=>form.elements[k].checked
 return {delay:checked('delay'),path:value('path'),kind:value('kind'),model:value('model'),minutes:+value('minutes'),
  processing:+value('processing'),relay:+value('relay'),spacing:+value('spacing'),
  smooth:checked('smooth'),vignette:checked('vignette'),
  reflex:{force:+value('force'),tilt:+value('tilt'),loss:checked('loss')}}
}
export function bindPilot(form,p,D){
 const update=()=>{
  const q=pilotValues(form,p)
  form.elements.minutes.disabled=q.path!=='mars'
  document.getElementById('roundTrip').textContent=D('RTT ','往復 ')+number(2*propagation(q),3)+' s'+(q.relay?D(' · relay ','・中継 ')+number(2*propagation(q,true),3)+' s':'')
 }
 form.oninput=update
 form.onsubmit=e=>e.preventDefault()
 update()
}
const residual=(e,D)=>e?number(e.cm)+' cm　'+number(e.deg)+'°　'+number(e.px,1)+' px　'+D('Contact ','接触 ')+number(e.seconds)+' s':'—'
export function pilotHUD(p,f,{D,button,html,stereo}){
 const a=names(D),o=f.obs,estimate=p.mode==='C'||p.mode==='B'
 const style=estimate?D('PREDICTION','予測'):p.mode==='D'?D('STOP AT WAYPOINT','経由地で停止'):D('RECEIVED','受信映像')
 const fault={busy:D('Vehicle busy','他の作業中'),missing:D('Hardware missing','機体未搭載'),down:D('No power','電源断')}
 html('pilStatus','<small>FPV　/　'+a[p.kind]+'</small><b class="'+(estimate?'aqua':'')+'">'+style+(estimate?'　+'+number(f.horizon,3)+' s':'')+'</b>')
 html('pilModes',Object.entries(modes(D)).map(([k,v])=>button('viewMode:'+k,k+'　'+v,selected(k,p.mode))).join(''))
 html('pilTools',button('pilot',D('Setup','設定'))+button('lab:errors',D('Metrics','計測'))+button('stereo',D('Stereo','両眼'),stereo?'sel':'')+button('xr','VR')+button('leavePilot','×','',false,D('Exit','終了')))
 html('pilLink','<b>'+D('One way ','片道 ')+number(f.delay,3)+' s　/　RTT '+number(2*f.delay,3)+' s</b><br>'+
 (o?D('Frame age ','観測から ')+number(f.age)+' s　'+o.camera.width+' × '+o.camera.height+'　'+number(o.fps,1)+' Hz':D('Waiting for a frame','受信待ち'))+
 '<br>'+D('Awaiting acknowledgement ','応答待ち ')+f.pending+
 (!f.online&&o?'<br><em>'+D('Stale observation','更新途絶・最終観測')+'</em>':'')+
 (p.path==='mars'&&p.delay?'<br><em>'+D('Mars · use D for plans','火星相当・計画指示は D')+'</em>':'')+
 (f.prediction?.state.coarse?'<br><em>'+D('Long horizon · approximate','長時間の概算')+'</em>':''))
 html('pilOptions',estimate?button('overlay',p.overlay?D('Overlay','重ね合わせ'):D('Full estimate','推定全景'),'sel')+button('cycleModel',a[p.model]):'')
 html('pilStop',!o||p.fault||o.stopped?'<div id="pilAlert">'+(fault[p.fault]||(!o?D('ACQUIRING SIGNAL','機体からの映像を待っています'):D('REFLEX STOP　','反射で停止　')+a[o.stopped]+button('resumePilot',D('Release','解除'))))+'</div>':'')
 let data=''
 if(o){
  const prediction=f.prediction
  const band=Math.max(...prediction.samples.map(s=>Math.hypot(s.x-prediction.state.x,s.y-prediction.state.y)))
  const contact=prediction.contact?.map(t=>number(t-o.t)).join(' – ')
  data+='<div class="pilError"><b>'+D('Prediction residual','予測と観測のずれ')+'</b><br>'+residual(f.error,D)+
   (f.recovery&&o.t-f.recovery.t<15?'<br><em>'+D('Reacquired ','再受信 ')+residual(f.recovery.error,D)+'</em>':'')+
   (p.mode==='C'?'<br><b>'+D('Spread ','位置の幅 ')+'± '+number(100*band)+' cm</b>　'+D('Contact ','接触 ')+(contact?'+'+contact+' s':'—'):'')+
   (estimate&&p.model==='learn'?'<br>'+D('Thrust gain ','駆動力係数 ')+number(prediction.gain,3):'')+'</div>'
  const tool=o.spec?.width===0?D('No bucket','バケットなし'):D('Arm ','腕 ')+number(100*o.arm,1)+' cm'
  data+='<div class="pilReadings"><span>'+D('Measured','観測')+'</span> '+number(o.v,3)+' m/s　'+number(o.a*180/Math.PI,1)+'°　'+number(o.current,1)+' A　'+tool+'　'+number(o.force,0)+' N　'+number(o.load,1)+(o.spec?' / '+o.spec.cap:'')+' kg　'+o.phase+'</div>'
 }
 html('pilData',data)
}
export function pilotControls(p,{D,button,paused,speed}){
 const hold=(key,label)=>'<button data-hold="Key'+key+'">'+key+' '+label+'</button>'
 const bucket=p.kind==='rover'&&p.history?.at(-1)?.spec?.width!==0
 return (p.mode==='D'?button('waypoint',D('Advance ','前進 ')+p.spacing+' m','hot')+button('brake',D('Stop','停止')):hold('W','↑')+hold('S','↓'))+
  (p.kind==='rover'?hold('A','↶')+hold('D','↷'):'')+
  (bucket?hold('R',D('Lift','上げ'))+hold('F',D('Lower','下げ'))+hold('E',D('Dig','掘る')):
   p.kind==='builder'?hold('E',D('Grip / seat','把持・締結')):'')+
 button('pause',paused?'▶':'Ⅱ')+button('pilSpeed',speed+'×')+button('leavePilot',D('Back to base','基地へ'))
}

let trials
export function metrics(p,tab,{D,button}){
 const a=names(D),results=trials??=benchmark(554)
 const tabs={errors:D('Prediction errors','予測のずれ'),tasks:D('Driving trials','走行の比較'),live:D('Current run','今回の操作')}
 const navbar='<div class="mainActions">'+Object.entries(tabs).map(([k,label])=>button('lab:'+k,label,selected(k,tab))).join('')+'</div>'
 const units=[D('Position','位置')+' cm',D('Pose','姿勢')+' °',D('Contact','接触')+' s',D('Image','画像')+' px']
 const pair=x=>x?number(x[0])+' / '+number(x[1]):'—'
 const headings=[D('Scene','場面'),D('Model','予測器'),...units,D('Miss','不一致')]
 const table=(titles,rows)=>'<div class="pilTable"><table><thead><tr>'+titles.map(t=>'<th>'+t+'</th>').join('')+
  '</tr></thead><tbody>'+rows.map(row=>'<tr>'+row.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>'
 const pre='<p class="hint">'
 const seed=D('Simulated trials.','月面での動きを模擬した比較です。')
 if(tab==='tasks')return navbar+pre+seed+' '+D('Drive 4.5 m. Same action rule in each display. D sends a distance, then waits. Time includes receipt of the stop.','4.5 m 前進。各表示で同じ判断規則を使い、D は距離を送って待機します。所要時間は停止の受信まで。')+'</p>'+
  table([D('One way','片道')+' s',D('Mode','表示'),D('Trials','試行'),D('Time','時間')+' s',D('Failures','失敗'),D('Accidents','接触事故')],
   results.tasks.map(r=>[number(r.delay,3),r.delay?r.mode+'　'+modes(D)[r.mode]:D('No delay','遅延なし'),r.n,number(r.time),r.failures,r.accidents]))
 if(tab==='live')return navbar+pre+D('Received samples only. A dash means no matched event or feature.','受信済みの観測だけで照合します。対応する接触や特徴点がない欄は — です。')+'</p>'+
  (p.errors.length?table(['t / s',D('View','表示'),D('Model','予測器'),D('Ahead','予測長')+' s',...units],p.errors.slice().reverse().map(r=>
   [number(r.t),r.mode,a[r.model],number(r.horizon),...[r.cm,r.deg,r.seconds,r.px].map(v=>number(v))])):D('No matched samples yet.','照合できる観測はまだありません。'))
 const flat=results.errors.filter(r=>r.scene==='flat'&&r.cm)
 return overview(D('How far is the displayed position from the rover when commands arrive?','通信に時間がかかると、画面の位置と実際の位置にどのくらいずれが出るかを比べます。')+
  '<small>'+D('Simulated on level ground · average position error','平地の模擬試験 ・ 位置のずれの平均')+'</small>')+
  flat.map(r=>'<div class="bookLine"><span>'+a[r.model]+'</span><b>'+number(r.cm[0])+' cm</b></div>').join('')+navbar+
  fold('measurements',D('All scenes & methods','すべての場面と測り方'),pre+seed+' <b>'+D('Mean / 95th percentile','平均 / 95 % 値')+'</b>　'+D('Unpaired contacts count as misses. — means no pair.','片方だけの接触は不一致。対応がない欄は —。')+'</p>'+
   table(headings,results.errors.map(r=>[a[r.scene],a[r.model],pair(r.cm),pair(r.deg),pair(r.seconds),pair(r.px),r.misses+' / '+r.n])))
}
