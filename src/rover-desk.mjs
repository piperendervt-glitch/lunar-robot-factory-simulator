// The page "Real rover" of the test yard: driving one that is far away, timed
// tests of it, and what the tests change in the calculation. The far rover is
// either the practice one behind a slow link inside this page, or a real one
// behind the bridge of serve-vr.mjs --rover. Both are treated alike.
import {places,height} from './earth-yard.mjs'
import {start,shape,matrix} from './earth-rover.mjs'
import {environment,conditions} from './earth-env.mjs'
import {ORDERS,QUIET,wire,clamp,lengthOf} from './rover-link.mjs'
import {onboard} from './rover-onboard.mjs'
import {operator} from './rover-remote.mjs'
import {standin} from './rover-standin.mjs'
import {record,write,read} from './rover-record.mjs'
import {fit,glance,replay,problems} from './rover-fit.mjs'
const grounds=['concrete','gravel','sand','loam','clay','grass'],AWAY=500
// Runs that between them show motors, battery, grip and rolling.
const programmes={straight:[[.4,.4,2],[1,1,2]],turn:[[.8,.2,2.5]],even:[[.7,.7,2.5]],calm:[[.6,.6,3]],hook:[[.3,.9,2.5]]}
const save=(text,name)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}
// Yaw, then nose up, then left side down, in degrees but for the yaw.
function attitudeOf(yaw,pitch,roll){
 const a=yaw/2,b=-(pitch||0)*Math.PI/360,c=-(roll||0)*Math.PI/360,[ca,sa,cb,sb,cc,sc]=[Math.cos(a),Math.sin(a),Math.cos(b),Math.sin(b),Math.cos(c),Math.sin(c)]
 return [ca*cb*sc-sa*sb*cc,ca*sb*cc+sa*cb*sc,sa*cb*cc-ca*sb*sc,ca*cb*cc+sa*sb*sc]
}
export function roverDesk({D,names,root,state,view,b,entered,left,apply,neutral}){
 const $=q=>root.querySelector(q),f=(x,n=0)=>x===null||x===undefined||!Number.isFinite(x)?'–':Number(x).toFixed(n)
 const label={straight:D('Straight, 40 % then 100 %','まっすぐ 40 % → 100 %'),turn:D('Turn, 80 % and 20 %','曲がる 左 80 %・右 20 %'),even:D('Straight, 70 %','まっすぐ 70 %'),calm:D('Straight, 60 %','まっすぐ 60 %'),hook:D('Turn, 30 % and 90 %','曲がる 左 30 %・右 90 %')}
 const slide=(key,text,min,max,step,value)=>`<label>${text}<output data-rout="${key}"></output><input type="range" data-real="${key}" min="${min}" max="${max}" step="${step}" value="${value}" aria-label="${text}"></label>`
 const field=(key,text,min,max,step,value)=>`<label>${text}<br><input type="number" data-real="${key}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
 const html=`<div class="eyPage" data-page="real">
  <h3>${D('Drive from far away','離れた場所から運転する')}</h3>
  <p>${D('No real rover exists yet. The practice one is calculated, but its parts and ground differ from the values you entered, and it is reached over a slow link.','実機はまだありません。練習機は計算で動く代役です。部品と地面が設定の値と少し違い、遅れのある通信の向こうにいます。')}</p>
  <div class="eyRow">${b('real:practice',D('Practice rover','練習機につなぐ'))}${b('real:linked',D('Real rover','実機につなぐ'))}</div>
  <p data-real-link></p>
  <div data-real-slow>${slide('trip',D('Delay, there and back','往復の遅れ'),.04,3,.02,.6)}${slide('loss',D('Messages lost','届かない割合'),0,.5,.01,.02)}</div>
  <div class="eyRow" style="margin-top:10px">${b('real:stop',D('Stop (Space)','止める（スペース）'),'hot')}${b('real:forecast',D('Show it ahead of the delay','遅れを先回りして表示'))}</div>
  <p>${D('Solid: where the rover will be when your order arrives, a forecast. Faint: what it last reported. The scenery is this yard, not the real place.','濃い機体は、いまの操作が届くときの位置の予測です。薄い機体は、最後に届いた報告の位置です。景色はこの試験場のもので、実機のいる場所ではありません。')}</p>
  <h3>${D('Timed test','決まった動かし方の試験')}</h3>
  <div class="eyRun eyTwo"><label>${D('Ground','地面')}<br><select data-real="ground">${grounds.map(k=>`<option value="${k}">${names[k]}</option>`).join('')}</select></label><label>${D('Orders','動かし方')}<br><select data-real="programme">${Object.keys(programmes).map(k=>`<option value="${k}">${label[k]}</option>`).join('')}</select></label>
  ${field('slope',D('Slope up, °','上り坂 °'),-30,30,1,0)}${field('wet',D('Wetness, %','湿り %'),0,100,5,0)}</div>
  <p data-real-room></p>
  <div class="eyRow">${b('real:run',D('Run the test','試験を始める'),'hot')}</div>
  <h3>${D('Results','試験の結果')}</h3>
  <p>${D('Measure the distance with a tape and type it in: wheels that slip cannot tell it. Keep some runs for checking. They have no say in the values found.','距離は巻尺で測って入れてください。すべった分は車輪の回転では分かりません。何本かは「確かめ用」に残します。値を求めるときには使いません。')}</p>
  <div data-real-list></div>
  <div class="eyRow" style="margin-top:8px">${b('real:load',D('Open CSV files','CSV を読み込む'))}</div><input type="file" data-real-file accept=".csv,text/csv" multiple hidden>
  <p data-real-say role="status"></p>
  <h3>${D('Correct the calculation','計算の値を直す')}</h3>
  <div class="eyRow">${b('real:fit',D('Find the values','結果から値を求める'))}</div>
  <table data-real-found></table><p data-real-verdict></p>
  <div class="eyRow">${b('real:apply',D('Use them in the calculation','計算に反映する'),'hot')}${b('real:undo',D('Back to the entered values','反映をやめる'))}</div>
 </div>`
 let mode=null,op=null,far=null,link=null,clock=0,next=0,base=[0,0,0],puppet=null,faint=null,ahead=true,held=false,run=null,runs=[],result=null,busy=0,bridge=null,number=0,slip=null,message='',gone=false
 // Only a reply to this desk, to this rover start and to the current
 // stop/resume request can unlock its controls.
 let hail='',armed=false,first=null,arrival=-Infinity
 const value=k=>{const n=$(`[data-real=${k}]`);return n.type==='number'||n.type==='range'?clamp(Number(n.value)||0,Number(n.min),Number(n.max)):n.value}
 const now=()=>mode==='linked'?performance.now()/1000:clock
 const testOf=()=>({ground:value('ground'),slope:value('slope'),wet:value('wet')/100,steps:programmes[value('programme')]})
 function connect(kind,place,field,stayStopped=false){
  const {env,p}=state();link?.close();link=null
  base=[place[0],place[1],place[2]*Math.PI/180];mode=kind;held=stayStopped;slip=null;next=0;gone=false
  armed=false;first=null;arrival=-Infinity;run=null
  hail=Math.random().toString(36).slice(2,12)
  op=operator({...p,hail})
  if(kind==='practice'){
   clock=0
   const real=standin({p,e:field?environment('clear',{wind:0,wet:field.wet,field}):{...env},place:field?[0,0,0]:place})
   far={real,field,on:onboard({hardware:real,nonce:'practice'+ ++number,wheel:p.wheel,track:p.track,g:conditions(real.env).g}),line:wire({seed:number})};tune()
  }else{
   far=null;const stream=link=new EventSource('/rover/stream')
   stream.onerror=()=>{if(link===stream){gone=true;if(op.latest)stop()}}
   stream.onopen=()=>{if(link===stream)gone=false}
   stream.onmessage=e=>{if(link===stream){try{take(JSON.parse(e.data),now())}catch{stop()}}}
  }
  puppet=start(p,place,{});faint=start(p,place,{});entered();show()
 }
 function tune(){if(!far)return;const t=value('trip');far.line.there=t*.4;far.line.back=t*.55;far.line.jitter=t*.05;far.line.loss=value('loss')}
 function leave(){if(!mode)return;mode=null;link?.close();link=null;far=null;op=null;run=null;view.ghost(null);left();show()}
 const current=t=>!!op&&!gone&&t-arrival<QUIET&&first!==null&&op.latest?.hail===hail&&op.latest.ack>=first
 const rested=()=>!op.latest.p.some(Boolean)&&neutral()
 const canResume=()=>held&&current(now())&&op.latest.state==='stopped'&&rested()
 const source=()=>mode==='practice'?'standin':op?.latest?.kind
 const canTest=()=>mode&&!busy&&!held&&!run&&armed&&current(now())&&op.latest.state==='ready'&&rested()&&['measured','standin'].includes(source())
 function send(t,stick,plan){
  if(gone)return
  const m=op.order({l:stick[0],r:stick[1],go:!held,stop:held,run:plan},t)
  if(!m)return
  first??=m.s
  if(far)far.line.send('there',m,t)
  else fetch('/rover/order',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(m)}).catch(()=>{})
 }
 function stop(){
  if(!mode||held)return
  held=true;armed=false;first=null
  if(run){run=null;tell(words.incomplete)}
  // A hidden page may not get another animation frame.
  send(now(),[0,0],null)
  controls()
 }
 function take(message,t){
  // Check the gap before the next report can hide it. The first round
  // trip, including on the slow practice link, is entirely at zero power.
  if(armed&&t-arrival>=QUIET)stop()
  const old=op.latest,r=op.take(message,t);if(!r)return
  arrival=t
  if(old&&old.n!==r.n){first=null;stop();return}
  if(armed&&(!current(t)||r.state==='stopped'||r.state==='idle'))return stop()
  if(!armed&&!held&&current(t)&&r.state==='ready'&&rested())armed=true
  if(!armed||!run)return
  if(source()!==run.rec.kind||r.run&&r.run.id!==run.id)return stop()
  run.rec.take(r,run.id)
  if(r.run?.id===run.id)run.began=true
  // The last sample alone does not confirm the rover finished the test.
  if(run.began&&!r.run&&r.state==='ready'){
   const {rec,from}=run,whole=rec.whole;run=null
   if(!whole||rec.rows.length<20)tell(words.incomplete)
   else{
    if(from&&far){const at=far.real.truth.pos;rec.hand.distance=Math.round(Math.hypot(...at.map((v,i)=>v-from[i]))*100)/100}
    runs.push({rec,use:runs.length%3===2?'check':'fit'});result=null
    tell(from?D('Done. The distance was read off the practice rover, to the centimetre.','終わりました。練習機なので、距離は巻尺のかわりに cm 単位で入れてあります。'):D('Done. Now measure the distance and type it in.','終わりました。距離を測って入れてください。'))
   }
   show()
  }
 }
 function tell(text){message=text;const n=$('[data-real-say]');if(n)n.textContent=text}
 // Puts a body of the picture where numbers say it is.
 function pose(o,x,y,yaw,r,u,dt){
  const c=Math.cos(base[2]),s=Math.sin(base[2]);o.q=attitudeOf(yaw+base[2],r?.pitch,r?.roll)
  const m=matrix(o.q),px=base[0]+x*c-y*s,py=base[1]+x*s+y*c
  const pz=Math.max(...o.wheels.map(w=>{const [a,b,z]=w.at;return height(px+m[0]*a+m[1]*b+m[2]*z,py+m[3]*a+m[4]*b+m[5]*z)+o.s.r-(m[6]*a+m[7]*b+m[8]*z)}))
  o.pos=[px,py,pz];const v=(u[0]+u[1])/2;o.vel=[v*m[0],v*m[3],v*m[6]]
  o.wheels.forEach((w,i)=>{w.omega=u[i%2]/o.s.r;w.angle+=w.omega*dt;w.load=1;w.ground='concrete';w.slip=0})
 }
 function pass(dt,stick){
  if(!mode)return
  let left=dt
  do{
   const d=mode==='practice'?Math.min(.01,left):0;left-=d||left;clock+=d
   const t=now()
   if(far)for(const m of far.line.take('back',t))if(op)take(m.message,m.at)
   if(!op)return
   if(armed&&!current(t)||run&&!neutral())stop()
   if(t>=next){
    next=Math.max(next+1/ORDERS,t)
    const free=armed&&!run?stick:[0,0]
    // It rests for a second first, so that its gyroscope can settle.
    if(armed&&run&&op.latest.state==='ready')run.ready??=t
    const give=armed&&run&&(run.began||t-run.ready>1.2)
    send(t,free,give?{id:run.id,steps:run.rec.test.steps}:null)
   }
   if(far){
    for(const m of far.line.take('there',t))far.on.receive(m.message,m.at+AWAY)
    if(!far.field){const {env}=state();Object.assign(far.real.env,env,{tuned:far.real.env.tuned})}
    far.real.advance(d);const r=far.on.tick(t+AWAY);if(r)far.line.send('back',r,t)
    if(run&&!run.from&&far.on.state==='run')run.from=[...far.real.truth.pos]
   }
  }while(left>1e-9)
  const t=now(),r=op.latest,s=op.forecast(t);if(!r)return
  const old=[0,1].map(i=>((r.rpm[i]??0)+(r.rpm[i+2]??0))/2/60*Math.PI*state().p.wheel)
  if(r.kind==='bench'){
   pose(puppet,0,0,0,r,old,dt);view.ghost(null);return
  }
  pose(faint,...r.odo,r,old,dt)
  if(ahead&&s){
   // A report corrects the forecast. Let the picture slide there in 0.1 s.
   const k=Math.exp(-dt/.1),go=(s.u[0]+s.u[1])/2*dt,was=slip
   slip={x:s.x,y:s.y,yaw:s.yaw}
   if(was){
    const x=was.x+go*Math.cos(s.yaw)-s.x,y=was.y+go*Math.sin(s.yaw)-s.y,yaw=was.yaw+(s.u[1]-s.u[0])*op.model.bend*dt-s.yaw
    if(Math.hypot(x,y)<.5&&Math.abs(yaw)<.7)slip={x:s.x+x*k,y:s.y+y*k,yaw:s.yaw+yaw*k}
   }
   pose(puppet,slip.x,slip.y,slip.yaw,r,s.u,dt)
  }else{slip=null;pose(puppet,...r.odo,r,old,dt)}
  view.ghost(ahead&&s?faint:null)
 }
 function status(){
  const t=now(),s=op.status(t),r=op.latest
  controls()
  const live=s.live&&t-arrival<QUIET&&!gone
  const note=gone?D('The bridge does not answer. Another page may be driving.','橋渡しの窓が応えません。別の画面で運転中かもしれません。')
   :held&&!canResume()?D('Stop requested. Release the controls and wait for zero output.','停止を要求中です。操作を離し、左右の出力がゼロになるのを待ってください。')
   :held?D('Zero command confirmed. Press “Move again” to continue.','左右の出力指令がゼロになりました。「再開」でまた動かせます。')
   :!armed?D('Release the controls and wait for the rover to reply.','操作を離して、ローバーからの応答を待ってください。')
   :run?D('Test under way. Touching the stick ends it.','試験中です。操作すると中止します。'):''
  return {r,note,trip:s.trip,off:s.off,lost:s.lost,live}
 }
 const parts={rpm:D('Free speed of the motors','空回りの速さ'),stall:D('Stall torque','止まる直前の力'),amps:D('Stall current','そのときの電流'),idle:D('Current when free','空回りの電流'),inner:D('Resistance inside the battery','電池の内部抵抗'),mu:D('Friction of the tyres','タイヤの摩擦'),roll:D('Rolling resistance','転がりにくさ'),stiff:D('Firmness of the soil','土のかたさ'),friction:D('Friction inside the soil','土どうしの摩擦'),cohesion:D('Cohesion of the soil','土の粘り')}
 const name=(rec,i)=>`${i+1}. ${names[rec.test.ground]} ・ ${label[Object.keys(programmes).find(k=>JSON.stringify(programmes[k])===JSON.stringify(rec.test.steps))]||D('own orders','別の動かし方')}${rec.test.slope?` ・ ${rec.test.slope}°`:''}`
 function controls(){
  for(const n of root.querySelectorAll('[data-ey="real:stop"]')){
   const top=!!n.closest('.eyTop'),label=held?(top?D('Move again','再開'):D('Move again','また動かせるようにする')):top||matchMedia('(pointer:coarse)').matches?D('Stop','止める'):D('Stop (Space)','止める（スペース）')
   n.disabled=!mode||held&&!canResume();n.hidden=top&&!mode;n.classList.toggle('hot',!held);n.classList.toggle('sel',held)
   if(n.textContent!==label)n.textContent=label
  }
  $('[data-ey="real:run"]').disabled=!canTest()
  const forecast=$('[data-ey="real:forecast"]')
  forecast.disabled=source()==='bench'
  forecast.classList.toggle('sel',ahead&&!forecast.disabled)
  forecast.setAttribute('aria-pressed',ahead&&!forecast.disabled)
  if(mode==='linked'){
   const label=source()==='bench'?D('Bench test. Wheel readings only. Forecast, timed runs and calibration are unavailable.','台上試験です。車輪の回転を表示します。先読み、定時試験、台上の値による補正はできません。')
    :source()==='standin'?D('Connected to a practice rover.','接続先は練習機です。')
    :source()==='measured'?D('Connected to a real rover.','接続先は実機です。')
    :D('Waiting to identify the rover before testing.','機体の種類が分かるまで、試験を始められません。')
   const line=$('[data-real-link]');if(line.textContent!==label)line.textContent=label
  }
 }
 function show(){
  const here=location.protocol.startsWith('http')&&bridge
  $('[data-ey="real:practice"]').textContent=mode==='practice'?D('Leave the practice rover','練習機との接続を切る'):D('Practice rover','練習機につなぐ')
  $('[data-ey="real:linked"]').textContent=mode==='linked'?D('Leave the real rover','実機との接続を切る'):D('Real rover','実機につなぐ')
  $('[data-ey="real:practice"]').classList.toggle('sel',mode==='practice');$('[data-ey="real:linked"]').classList.toggle('sel',mode==='linked')
  $('[data-ey="real:linked"]').disabled=!here
  $('[data-real-link]').textContent=here?'':D('A real rover can be reached once the game is opened with start-rover-desk.cmd.','実機につなぐには、start-rover-desk.cmd からゲームを開きます。')
  $('[data-real-slow]').hidden=mode==='linked'
  controls()
  for(const k of ['trip','loss'])$(`[data-rout=${k}]`).textContent=k==='trip'?f(value(k),2)+D(' s',' 秒'):f(value(k)*100)+' %'
  $('[data-real-list]').innerHTML=runs.map(({rec,use},i)=>`<div class="eyTest"><b>${name(rec,i)}</b>${b('real:use.'+i,use==='fit'?D('To learn from','求める用'):D('To check','確かめ用'),use==='check'?'sel':'')}${b('real:save.'+i,'CSV')}${b('real:drop.'+i,D('Remove','外す'))}<label>${D('Distance, m','距離 m')} <input type="number" step=".01" data-hand="${i}.distance" value="${rec.hand.distance??''}"></label><label>${D('Turned left, °','左への向きの変化 °')} <input type="number" step="1" data-hand="${i}.turned" value="${rec.hand.turned??''}" placeholder="${D('sensor','センサー')}"></label></div>`).join('')||`<p>${D('No tests yet.','まだありません。')}</p>`
  $('[data-ey="real:fit"]').disabled=!runs.some(r=>r.use==='fit')||!!busy
  const row=(...c)=>`<tr>${c.map(v=>`<td>${v}</td>`).join('')}</tr>`
  if(result&&!result.views)result.views=runs.map(({rec},i)=>({i,use:runs[i].use,real:glance(rec),was:glance(rec,{}),is:glance(rec,result.factors)}))
  $('[data-real-found]').innerHTML=!result?'':result.found.map(q=>row((q.of==='rover'?'':names[q.of]+D(': ','：'))+parts[q.key],q.clear?'×'+f(q.factor,2)+` <small>(${f(q.low,2)}–${f(q.high,2)})</small>`:`<small>${D('not settled by these tests','この試験では決まらない')}</small>`)).join('')+
   result.views.map(v=>row(D('Test ','試験 ')+(v.i+1)+(v.use==='check'?D(', to check','・確かめ用'):'')+`<br><small>${D('measured / before / after','実測 / 直す前 / 直した後')}</small>`,`${v.real.distance===null?'':[v.real,v.was,v.is].map(g=>f(g.distance,2)).join(' / ')+' m<br>'}${[v.real,v.was,v.is].map(g=>f(g.amps,2)).join(' / ')} A`)).join('')
  const {tuned,active}=state()
  const verdict=!result?'':!result.check?D('There is no run to check with. Set one or more to “to check” and find the values again.','確かめ用の結果がありません。1 本以上を「確かめ用」にして、もう一度求めてください。'):result.good?D(`The runs kept for checking now differ ${f(Math.sqrt(result.check.before/result.check.after),1)} times less.`,`確かめ用の結果とのずれが、${f(Math.sqrt(result.check.before/result.check.after),1)} 分の 1 になりました。`):D('The runs kept for checking did not come closer, so the values are not used.','確かめ用の結果とのずれが十分に減らないので、反映できません。')
  $('[data-real-verdict]').textContent=[verdict,tuned?(active?(tuned.kind==='standin'?D('In use: values from the practice rover, not from a real one.','いま反映中：練習機の試験から求めた値です。実機の値ではありません。'):D('In use: values from real tests.','いま反映中：実機の試験から求めた値です。')):D('Values were found for a rover with other parts, so they rest.','部品の値が試験のときと違うので、求めた値は使っていません。')):''].filter(Boolean).join(' ')
  $('[data-ey="real:apply"]').disabled=!result?.good||!!busy;$('[data-ey="real:undo"]').disabled=!tuned
  $('[data-real-say]').textContent=message
  room()
 }
 // How much free ground the test needs, by the calculation.
 function room(){
  const {p}=state(),test=testOf(),rec={test,rover:p,rows:[],hand:{}}
  const g=replay(rec,{},{volt:null,amp:null,series:[]})
  $('[data-real-room]').textContent=D(`By the calculation it ends ${f(g.distance,1)} m from the start, after ${f(lengthOf(test.steps),1)} s. Keep twice that free.`,`計算では ${f(lengthOf(test.steps),1)} 秒で、はじめの場所から ${f(g.distance,1)} m の所まで進みます。まわりはその 2 倍あけてください。`)
 }
 const words={format:D('not a rover test','ローバーの試験の記録ではありません'),test:D('its test is not readable','試験の条件が読めません'),hand:D('its measurements are out of range','手で測った値が範囲の外です'),rover:D('its rover is out of range','機体の値が範囲の外です'),columns:D('its columns are missing','列の名前がありません'),rows:D('its rows are damaged','行がこわれています'),
  incomplete:D('The test was interrupted or is incomplete. It is not in the list.','試験の記録が途中で終わっているため、一覧に入れていません。'),
  mixed:D('Practice and real tests cannot be used together.','練習機と実機の結果は、いっしょに使えません。'),rovers:D('The tests were made with differently built rovers.','機体の値が違う試験がまざっています。'),none:D('No test to learn from.','求める用の結果がありません。')}
 async function find(){
  const bad=problems(runs.map(r=>r.rec));if(bad)return tell(words[bad])
  busy=1;result=null;show();const mine=runs.map(r=>({...r}))
  try{
   let shown=0
   const got=await fit(mine,{progress:q=>{if(performance.now()-shown>200){shown=performance.now();tell(D(`Calculating… ${f(q*100)} %`,`計算しています… ${f(q*100)} %`))}},pause:()=>new Promise((ok,no)=>setTimeout(()=>gone===null?no(Error('closed')):ok()))})
   // Tests changed meanwhile: the answer belongs to another question.
   if(mine.length===runs.length&&mine.every((r,i)=>r.rec===runs[i].rec&&r.use===runs[i].use))result=got
   tell('')
  }catch(error){if(gone===null)return;tell(words[error.code]||D('It could not be calculated.','計算できませんでした。'));if(!error.code)console.error(error)}
  finally{busy=0;if(gone!==null)show()}
 }
 function act(key){
  const [cmd,i]=key.split('.')
  if(cmd==='practice'||cmd==='linked'){if(mode===cmd)return leave();leaveQuietly();return connect(cmd,places[state().spot])}
  if(cmd==='stop'){
   if(!held)return stop()
   if(canResume()){held=false;first=null;controls()}
   return
  }
  if(cmd==='forecast'){ahead=!ahead;return show()}
  if(cmd==='run'){
   if(!canTest())return
   const test=testOf(),{p}=state(),kind=source()
   // The practice rover is carried to an even ground of that kind.
   if(mode==='practice')connect('practice',places[test.ground],{...test})
   run={id:Date.now(),rec:record({kind,test,rover:p}),began:false,from:null};tell('');return show()
  }
  if(cmd==='use'){runs[i].use=runs[i].use==='fit'?'check':'fit';result=null;return show()}
  if(cmd==='drop'){runs.splice(i,1);result=null;return show()}
  if(cmd==='save')return save(write(runs[i].rec),`rover-test-${Number(i)+1}-${runs[i].rec.test.ground}.csv`)
  if(cmd==='load')return $('[data-real-file]').click()
  if(cmd==='fit')return busy||find()
  if(cmd==='apply'&&result?.good){apply({kind:result.kind,on:result.rover,factors:result.factors});return show()}
  if(cmd==='undo'){apply(null);return show()}
 }
 function leaveQuietly(){link?.close();link=null;far=null;run=null}
 async function open(files){
  const bad=[]
  for(const file of files){try{if(file.size>2e7)throw Object.assign(Error(),{code:'rows'});const rec=read(await file.text());runs.push({rec,use:runs.length%3===2?'check':'fit'})}catch(error){bad.push(file.name+D(': ','：')+(words[error.code]||error.message))}}
  result=null;message=bad.join(' ');show()
 }
 return {html,act,pass,status,show,leave,open,tune,
  get on(){return !!mode},get mode(){return mode},get puppet(){return puppet},get faint(){return faint},get testing(){return !!run},get runs(){return runs},get result(){return result},get far(){return far},get op(){return op},get busy(){return !!busy},
  // Set down again: the practice rover is carried, a real one only renumbered.
  again(place){if(mode==='practice')connect('practice',place,null,held);else if(op?.latest){const [x,y,yaw]=op.latest.odo,a=place[2]*Math.PI/180-yaw;base=[place[0]-x*Math.cos(a)+y*Math.sin(a),place[1]-x*Math.sin(a)-y*Math.cos(a),a]}},
  input(n){if(n.dataset.hand){const [i,k]=n.dataset.hand.split('.'),v=n.value===''?null:Number(n.value);runs[i].rec.hand[k]=Number.isFinite(v)?v:null;if(result){result=null;for(const q of ['found','verdict'])$(`[data-real-${q}]`).textContent='';$('[data-ey="real:apply"]').disabled=true}return}
   if(['trip','loss'].includes(n.dataset.real)){tune();show()}else if(n.dataset.real)room()},
  async look(){
   if(!location.protocol.startsWith('http'))return
   try{const r=await fetch('/rover/');bridge=r.ok&&(await r.json()).rover===true}catch{bridge=false}
   if(gone!==null)show()
  },
  stop,dispose(){gone=null;link?.close();link=null;mode=null}}
}
