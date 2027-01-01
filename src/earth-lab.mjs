// The Earth test yard: owns its own page, picture, rover and weather. It is
// never given the mission or its save, and gives nothing back to them.
import layout from './earth.css'
import {environment,weathers,conditions,soak} from './earth-env.mjs'
import {rover as standard,prototype01,limits,start,advance,attitude,speed,tipping,matrix} from './earth-rover.mjs'
import {places,lanes,ramps,surface} from './earth-yard.mjs'
import {yardView} from './earth-view.mjs'
import {recorder,sheet,sum} from './earth-log.mjs'
import {roverDesk} from './rover-desk.mjs'
import {corrected} from './rover-fit.mjs'
const KEY='lrfs-earth-yard'
const kept=()=>{try{return JSON.parse(localStorage.getItem(KEY))||{}}catch{return {}}}
const keep=v=>{try{localStorage.setItem(KEY,JSON.stringify({...kept(),...v}))}catch{}}
// Values found by tests, if what was kept still makes sense.
const ratios=v=>v&&typeof v==='object'&&Object.values(v).every(x=>Number.isFinite(x)&&x>.02&&x<50)
export const trusted=t=>t&&['measured','standin'].includes(t.kind)&&t.on&&ratios(t.factors?.rover)&&t.factors.ground&&Object.values(t.factors.ground).every(ratios)?t:null
// Only parts and values that exist, within what the sliders allow.
export const fitted=saved=>({...standard,...Object.fromEntries(Object.entries(limits).filter(([k])=>Number.isFinite(saved?.[k])).map(([k,[a,b]])=>[k,Math.min(b,Math.max(a,saved[k]))]))})
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))

export async function mountYard({ja,close,graphics,progress=()=>{},pause=()=>new Promise(r=>setTimeout(r))}){
 const D=(en,jp)=>ja?jp:en
 const names={concrete:D('Concrete','コンクリート'),gravel:D('Gravel','砂利'),sand:D('Dry sand','乾いた砂'),loam:D('Sandy loam','砂まじりの土'),clay:D('Clay','粘土'),grass:D('Grass','芝'),
  bumps:D('Bumps','段差'),dune:D('Sand heap','砂山'),timber:D('Boards','板'),snow:D('Snow','雪'),regolith:D('Moon soil','月の砂'),start:D('Middle of the slab','広場の中央'),...Object.fromEntries(ramps.map(r=>['ramp'+r.angle,D(r.angle+'° ramp',r.angle+'° の坂')]))}
 const sky={clear:D('Fine','晴れ'),cloud:D('Cloudy','くもり'),rain:D('Rain','雨'),gale:D('Gale','強風'),snow:D('Snow','雪')}
 const b=(key,label,css='',title='')=>`<button data-ey="${key}" class="${css}" ${title?`title="${title}"`:''}>${label}</button>`
 const range=(group,key,label,[min,max,step],unit)=>`<label>${label}<output data-out="${group}.${key}"></output><input type="range" data-set="${group}.${key}" min="${min}" max="${max}" step="${step}" data-unit="${unit}" aria-label="${label}"></label>`
 const root=document.createElement('section');root.id='testyard';root.setAttribute('role','dialog');root.setAttribute('aria-modal','true');root.setAttribute('aria-label',D('Earth test yard','地球の試験場'))
 root.innerHTML=`<style>${layout}</style><canvas class="eyView" tabindex="0"></canvas>
 <div class="eyTop"><h2>${D('Earth test yard','地球の試験場')}</h2>
  <select data-ey="place" aria-label="${D('Set the rover down at','ローバーを置く場所')}">${Object.keys(places).map(k=>`<option value="${k}">${names[k]}</option>`).join('')}</select>
  ${b('again',D('Set down again','置き直す'),'',D('Key R','R キー'))}${b('real:stop',D('Stop','止める'),'hot')}${b('camera',D('Rover camera','車載カメラ'),'',D('Key C','C キー'))}${b('panel',D('Settings','設定'))}${b('close',D('Close','閉じる'))}</div>
 <div class="eyNote" role="status" hidden></div>
 <div class="eyGauges"><div class="eyMain">${[['speed',D('Speed','速さ')],['slip',D('Wheel slip','車輪のすべり')],['sink',D('Sinkage','沈みこみ')],['tilt',D('Tilt','傾き')],['amps',D('Current','電流')],['charge',D('Battery','電池')]].map(([k,t])=>`<div data-gauge="${k}"><small>${t}</small><b></b></div>`).join('')}</div><div class="eyLine"></div></div>
 <div class="eyStick" aria-hidden="true"><i></i></div>
 <div class="eyKeys">${D('W A S D or arrows: drive ・ drag: look around ・ wheel: zoom ・ R: set down again ・ C: rover camera','W A S D・矢印：走る　ドラッグ：見回す　ホイール：拡大　R：置き直す　C：車載カメラ')}</div>
 <aside class="eySide"><div class="eyTabs">${b('tab:sky',D('Weather & ground','天気と地面'))}${b('tab:rover',D('Rover','ローバー'))}${b('tab:log',D('Test & record','試験と記録'))}${b('tab:real',D('Real rover','実機'))}</div>
  <div class="eyPage" data-page="sky">
   <h3>${D('Weather','天気')}</h3><div class="eyRow">${Object.keys(weathers).map(k=>b('weather:'+k,sky[k])).join('')}</div>
   <h3>${D('Place','場所')}</h3><div class="eyRow">${b('on:earth',D('Earth','地球'))}${b('on:moon',D('Moon, to compare','月（比べる用）'))}</div>
   <p data-moon>${D('The same yard and rover with the Moon’s gravity, no air, and Moon soil everywhere.','同じ試験場とローバーのまま、重力を月に、空気をなしに、地面をすべて月の砂にします。')}</p>
   <div data-earth>${range('e','hour',D('Time of day','時刻'),[0,24,.25],'h')}
   ${range('e','wind',D('Wind at 10 m','風速（高さ 10 m）'),[0,45,.5],'m/s')}
   ${range('e','rain',D('Rain','雨の強さ'),[0,60,1],D('mm/h','mm/時'))}
   ${range('e','wet',D('Wetness of the ground','地面の湿り'),[0,1,.01],'%')}
   ${range('e','snow',D('Snow lying','積もった雪'),[0,.1,.005],'cm')}
   ${range('e','mean',D('Mean temperature of the day','一日の平均気温'),[-20,40,.5],'°C')}
   <div class="eyRow" style="margin-top:10px">${b('hour',D('One hour later','1 時間進める'))}${b('rake',D('Rake out the tracks','わだちをならす'))}</div>
   <p>${D('Rain soaks the top 5 cm of ground, and sunshine dries it.','雨は表面から 5 cm の土にしみこみ、日差しで乾きます。')}</p>
   <details><summary>${D('More about the day and place','日付と土地の詳しい設定')}</summary>
   ${range('e','cover',D('Cloud','雲の量'),[0,1,.05],'%')}
   ${range('e','humidity',D('Humidity','湿度'),[.1,1,.01],'%')}
   ${range('e','from',D('Wind blows from (0 north, 90 east)','風の来る方角（0 が北、90 が東）'),[0,359,1],'°')}
   ${range('e','day',D('Day of the year','1 月 1 日から数えた日数'),[1,365,1],D('days','日目'))}
   ${range('e','latitude',D('Latitude','緯度'),[-90,90,1],'°')}
   ${range('e','altitude',D('Height above the sea','標高'),[0,4000,50],'m')}</details></div>
   <h3>${D('What the rover meets','いまの条件')}</h3><table data-now></table>
  </div>
  <div class="eyPage" data-page="rover">
   <div class="eyRow">${b('prototype01',D('Use prototype 01 dimensions and rpm','試作01の寸法と回転数を使う'))}</div>
   <p>${D('Before connecting or recording, try 80 × 10 mm wheels, 110 mm between axles, 180 mm across wheel centres and 75 rpm. Other settings stay as entered.','接続や記録の前に、直径8 cm・幅1 cmの車輪、前後11 cm・左右18 cmの間隔、毎分75回転を試せます。重さや重心などは元の設定のままです。')}</p>
   ${range('p','mass',D('Mass with battery','重さ（電池こみ）'),limits.mass,'kg')}
   ${range('p','wheel',D('Wheel diameter','車輪の直径'),limits.wheel,'cm')}${range('p','width',D('Wheel width','車輪の幅'),limits.width,'cm')}
   ${range('p','base',D('Front to rear axle','前後の車軸の間隔'),limits.base,'cm')}${range('p','track',D('Left to right wheel','左右の車輪の間隔'),limits.track,'cm')}
   ${range('p','cg',D('Height of the centre of mass','重心の高さ'),limits.cg,'cm')}
   <h3>${D('Motors and battery','モーターと電池')}</h3>
   ${range('p','rpm',D('Free speed at 12 V','空回りの速さ（12 V）'),limits.rpm,D('rpm','回転/分'))}${range('p','stall',D('Stall torque, each','止まる直前の力（1 個）'),limits.stall,'N·m')}
   ${range('p','amps',D('Stall current, each','そのときの電流（1 個）'),limits.amps,'A')}${range('p','wattHours',D('Battery','電池の容量'),limits.wattHours,'Wh')}${range('p','electronics',D('Computer, camera and radio','コンピューター・カメラ・無線'),limits.electronics,'W')}
   <h3>${D('From these values','この値から分かること')}</h3><table data-parts></table>
   <div class="eyRow" style="margin-top:10px">${b('standard',D('Back to the kit','キットの値に戻す'))}${b('battery',D('Fit a charged battery','充電した電池に替える'))}</div>
  </div>
  <div class="eyPage" data-page="log">
   <h3>${D('Timed run','決まった動かし方で走る')}</h3><p>${D('Drives both sides at a fixed output for a set time. Give a real rover the same orders later and compare the records.','左右のモーターを決めた出力と秒数で動かします。あとで実機にも同じ指示を出せば、記録どうしを比べられます。')}</p>
   <div class="eyRun">${[['left',D('Left %','左 %'),60,-100,100],['right',D('Right %','右 %'),60,-100,100],['time',D('Seconds','秒数'),5,.5,600]].map(([k,t,v,min,max])=>`<label>${t}<br><input type="number" data-run="${k}" value="${v}" min="${min}" max="${max}" step="${k==='time'?.5:5}"></label>`).join('')}</div>
   <div class="eyRow" style="margin-top:10px">${b('run',D('Set down and run','置き直して走らせる'),'hot')}</div><table data-result></table>
   <h3>${D('Record','走行記録')}</h3><p>${D('Time, orders, volts, amps, wheel speeds, tilt, acceleration and position, 50 times a second.','時刻・指示・電圧・電流・車輪の回転・傾き・加速度・位置を、1 秒に 50 回記録します。')}</p>
   <div class="eyRow">${b('record',D('Start recording','記録を始める'))}${b('save',D('Save as CSV','CSV で保存'))}</div><p data-rows></p>
   <h3>${D('How far to trust this','どこまで信じられるか')}</h3><p>${D('Gravity, air and motors follow well-tested formulas. The soil formulas were measured with large vehicles, and are known to be off for wheels under about 50 cm. Until a real rover has been tested, read sand and mud as a tendency, not a prediction.','重力・空気・モーターは、よく確かめられた式です。土の式は大きな車で測ったもので、直径がおよそ 50 cm より小さい車輪ではずれることが知られています。実機で確かめるまで、砂や泥での値は傾向として見てください。')}</p>
  </div><!--real--></aside>`
 const desk=roverDesk({D,names,root,b,view:{ghost:o=>view.ghost(o)},state:()=>({env,p,spot,tuned,active:fits()}),entered:()=>{run=null;if(log.on){log.stop();rows()}view.lift()},left:()=>{view.lift();put()},
  neutral:()=>!stick?.some(Boolean)&&![...held].some(k=>!k.startsWith('Shift')),
  apply(v){tuned=v;keep({tuned});if(!desk.on)put();else dress()}})
 root.innerHTML=root.innerHTML.replace('<!--real-->',desk.html)
 const $=q=>root.querySelector(q),$$=q=>[...root.querySelectorAll(q)],canvas=$('canvas')
 document.body.append(root)
 let view
 try{view=await yardView(canvas,{graphics,name:k=>names[k],pause:part=>{progress(part);return pause()}})}
 catch(error){root.remove();throw error}
 const saved=kept()
 let env=environment('clear'),p=fitted(saved.rover),spot='start',tuned=trusted(saved.tuned)
 // Corrections hold only for the rover they were found with.
 const fits=()=>!!tuned&&Object.keys(limits).every(k=>Math.abs(tuned.on[k]-p[k])<1e-6),used=()=>fits()?corrected(p,tuned.factors.rover):p
 const dress=()=>{const {tuned:_,...bare}=env;env=fits()?{...bare,tuned:tuned.factors.ground}:bare}
 dress()
 let o=start(used(),places[spot],env),log=recorder(),run=null,alive=true,tab='sky',held=new Set,stick=null,stale=0,note='',result=null
 const eq=(q,v)=>{const n=typeof q==='string'?$(q):q;if(n.innerHTML!==v)n.innerHTML=v}
 const say=text=>{note=text;const n=$('.eyNote');n.hidden=!text;if(text)n.textContent=text}
 const f=(x,n=0)=>Number(x).toFixed(n)
 const shown={hour:v=>{const m=Math.round(v*60)%1440;return `${Math.floor(m/60)}:${String(m%60).padStart(2,'0')}`},wet:v=>f(v*100)+' %',cover:v=>f(v*100)+' %',humidity:v=>f(v*100)+' %',snow:v=>f(v*100,1)+' cm',
  wheel:v=>f(v*100,1)+' cm',width:v=>f(v*100,1)+' cm',base:v=>f(v*100)+' cm',track:v=>f(v*100)+' cm',cg:v=>f(v*100,1)+' cm'}
 function fill(){
  const design=$('[data-ey=prototype01]')
  design.disabled=!!desk.on||log.on
  design.classList.toggle('sel',Object.entries(prototype01).every(([k,x])=>Math.abs(p[k]-x)<1e-6))
  for(const n of $$('[data-set]')){const [g,k]=n.dataset.set.split('.'),v=(g==='e'?env:p)[k];if(document.activeElement!==n||!n.matches(':active'))n.value=v;$(`[data-out="${g}.${k}"]`).textContent=shown[k]?shown[k](v):+(+v).toFixed(2)+' '+n.dataset.unit}
  for(const n of $$('[data-ey^="weather:"]'))n.classList.toggle('sel',env.place==='earth'&&n.dataset.ey==='weather:'+env.weather)
  for(const n of $$('[data-ey^="on:"]'))n.classList.toggle('sel',n.dataset.ey==='on:'+env.place)
  for(const n of $$('[data-ey^="tab:"]'))n.classList.toggle('sel',n.dataset.ey==='tab:'+tab)
  for(const n of $$('[data-page]'))n.hidden=n.dataset.page!==tab
  root.classList.toggle('far',tab==='real');$('[data-moon]').hidden=env.place!=='moon';$('[data-earth]').hidden=env.place==='moon'
  $('[data-ey=camera]').classList.toggle('sel',view.onboard);$('[data-ey=panel]').classList.toggle('sel',!$('.eySide').hidden)
  root.classList.toggle('panel',!$('.eySide').hidden);$('[data-ey=place]').value=spot
  const c=conditions(env),t=tipping(p),row=list=>list.map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join('')
  eq('[data-now]',row([[D('Gravity','重力'),f(c.g,3)+' m/s²'],...(c.rho?[[D('Air density','空気の密度'),f(c.rho,3)+' kg/m³'],[D('Air pressure','気圧'),f(c.pressure/100)+' hPa'],[D('Air temperature','気温'),f(c.temperature,1)+' °C']]:[[D('Air','空気'),D('None','なし')]]),[D('Sunlight on the ground','地面に届く日差し'),f(c.light)+' W/m²'],[D('Height of the Sun','太陽の高さ'),f(Math.asin(c.sun[2])*180/Math.PI)+'°']]))
  const need=a=>p.mass*c.g*Math.sin(a*Math.PI/180)*p.wheel/8
  eq('[data-parts]',row([[D('Fastest on firm ground','固い地面での最高速度'),D('about ','約 ')+f(p.rpm/60*Math.PI*p.wheel,2)+' m/s'],[D('Weight here','ここでの重さの力'),f(p.mass*c.g,1)+' N'],
   [D('Torque for a 20° slope, each','20° の坂に要る力（1 個）'),f(need(20),3)+' N·m'],[D('Falls over sideways at','横に倒れる傾き'),f(t.side)+'°'],[D('Falls over backwards at','後ろに倒れる傾き'),f(t.back)+'°']]))
 }
 let brewing=false,wanted=false
 // A new sky takes a moment. The latest wish wins.
 async function brew(){
  wanted=true;if(brewing)return
  brewing=true
  try{while(wanted&&alive){wanted=false;await view.weather(env,()=>new Promise(r=>setTimeout(r)))}}finally{brewing=false}
 }
 function put(where=spot){spot=where;const charge=o.charge;run=null;dress();if(desk.on)desk.again(places[spot]);else o=start(used(),places[spot],env,{charge});view.lift();say('');fill()}
 function parts(change){p={...p,...change};if(desk.on)desk.leave();keep({rover:Object.fromEntries(Object.keys(limits).map(k=>[k,p[k]]))});put()}
 function act(key){
  const [cmd,v]=key.split(':')
  if(cmd==='close')return leave()
  if(cmd==='again')return put()
  if(cmd==='camera'){view.onboard=!view.onboard;return fill()}
  if(cmd==='panel'){$('.eySide').hidden=!$('.eySide').hidden;size();return fill()}
  if(cmd==='tab'){tab=v;if(v==='real'){desk.show();desk.look()}fill();return}
  if(cmd==='real')return desk.act(v)
  // These belong to the calculated rover beside you.
  if(desk.on&&['run','record'].includes(cmd))desk.leave()
  if(cmd==='weather'){const {hour,day,latitude,altitude,from,place}=env;env=environment(v,{hour,day,latitude,altitude,from,place});dress();if(env.snow)view.smooth();lay();brew();return fill()}
  if(cmd==='on'){env={...env,place:v};view.smooth();lay();brew();return fill()}
  if(cmd==='hour'){for(let i=0;i<60;i++){env.wet=soak(env,60);env.hour=(env.hour+1/60)%24}env={...env};brew();return fill()}
  if(cmd==='rake')return view.smooth()
  if(cmd==='prototype01'){if(!desk.on&&!log.on)parts(prototype01);return}
  if(cmd==='standard')return parts(standard)
  if(cmd==='battery'){o.charge=1;say('');return}
  if(cmd==='record'){if(log.on)log.stop();else log.begin(env,p);return rows()}
  if(cmd==='save')return save()
  if(cmd==='run'){
   const q=Object.fromEntries($$('[data-run]').map(n=>[n.dataset.run,clamp(Number(n.value)||0,Number(n.min),Number(n.max))]))
   for(const n of $$('[data-run]'))n.value=q[n.dataset.run]
   put();log.begin(env,p);result=null;eq('[data-result]','')
   // One second to settle on its tyres, then the orders, then coast to a stop.
   run={...q,from:1,until:1+q.time,end:2+q.time}
   if(innerWidth<=760){$('.eySide').hidden=true;size();fill()}
   return rows()
  }
 }
 // Ground that rose or fell under the rover: set it down where it stands.
 function lay(){if(desk.on){desk.again(places[spot]);view.lift();return}const a=attitude(o);if(Math.abs(o.pos[0])<18&&Math.abs(o.pos[1])<11){const c=o.charge;o=start(used(),[o.pos[0],o.pos[1],a.yaw],env,{charge:c})}else put();view.lift()}
 function rows(){
  $('[data-ey=record]').textContent=log.on?D('Stop recording','記録を止める'):D('Start recording','記録を始める');$('[data-ey=record]').classList.toggle('sel',log.on)
  $('[data-ey=save]').disabled=!log.rows.length
  $('[data-rows]').textContent=log.rows.length?D(`${log.rows.length} rows, ${f(log.rows.length/50,1)} s`,`${log.rows.length} 行、${f(log.rows.length/50,1)} 秒ぶん`):''
 }
 function save(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([sheet(log)],{type:'text/csv;charset=utf-8'}));a.download='earth-yard-'+new Date().toISOString().slice(0,19).replace(/[:T]/g,'-')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e4)}
 function orders(){
  if(run){const t=o.t;if(t>=run.end){finish();return [0,0]}return t>=run.from&&t<run.until?[run.left/100,run.right/100]:[0,0]}
  const on=(...k)=>k.some(x=>held.has(x))?1:0
  let ahead=on('KeyW','ArrowUp')-on('KeyS','ArrowDown'),turn=on('KeyD','ArrowRight')-on('KeyA','ArrowLeft')
  if(stick){ahead=stick[1];turn=stick[0]}
  if(held.has('ShiftLeft')||held.has('ShiftRight')){ahead*=.4;turn*=.55}
  return [clamp(ahead+turn*.8,-1,1),clamp(ahead-turn*.8,-1,1)]
 }
 function finish(){run=null;log.stop();result=sum(log)
  eq('[data-result]',[[D('Distance along the ground','走った距離'),f(result.way,2)+' m'],[D('Straight from start to end','はじめから終わりまでの直線'),f(result.straight,2)+' m'],[D('Turned by','向きの変化'),(Math.round(result.turned)||0)+'°'],[D('Top speed','最高の速さ'),f(result.top,2)+' m/s'],[D('Highest current','最大の電流'),f(result.amps,1)+' A'],[D('Energy used','使った電気'),f(result.energy/3.6,1)+' mWh']].map(([a,b])=>`<tr><td>${a}</td><td>${b}</td></tr>`).join(''));rows()}
 let tick=0
 // Of a far rover only its reports are known. What it cannot sense stays blank.
 function distant(){
  const {r:last,note:words,trip,off,lost,live}=desk.status(),r=live?last:null,set=(k,v,unit)=>{const n=$(`[data-gauge=${k}]`);eq(n.lastElementChild,v+`<i>${unit}</i>`);n.classList.remove('bad')}
  const tilt=r&&r.pitch!==null?Math.acos(clamp(Math.cos(r.pitch*Math.PI/180)*Math.cos(r.roll*Math.PI/180),-1,1))*180/Math.PI:null,or=(v,n)=>v===null||v===undefined?'–':f(v,n)
  set('speed',r?f(Math.abs(speed(desk.puppet)),2):'–','m/s');set('slip','–','');set('sink','–','');set('tilt',or(tilt),'°');set('amps',or(r?.amp,1),'A');set('charge',or(r?.volt,1),'V')
  eq('.eyLine',`${D('Round trip ','往復の遅れ ')}${or(r&&trip,2)} ${D('s','秒')} ・ ${D('lost ','届かない ')}${f(lost*100)} %<br>${D('Forecast off by ','予測のずれ ')}${!r||off===null?'–':f(off*1000)} mm`)
  if(words)say(words);else if(note)say('')
 }
 function readout(){
  if(desk.on)return distant()
  const up=matrix(o.q)[8],tilt=Math.acos(clamp(up,-1,1))*180/Math.PI,most=k=>Math.max(...o.wheels.map(w=>Math.abs(w[k])))
  const set=(k,v,unit,bad)=>{const n=$(`[data-gauge=${k}]`);eq(n.lastElementChild,v+`<i>${unit}</i>`);n.classList.toggle('bad',!!bad)}
  const slip=o.wheels.reduce((s,w)=>s+Math.abs(w.slip),0)/4*(Math.max(most('omega')*p.wheel/2,Math.abs(speed(o)))>.03)
  set('speed',f(Math.abs(speed(o)),2),'m/s');set('slip',f(Math.min(1,slip)*100),'%',slip>.6);set('sink',f(most('sink')*1000,1),'mm',most('sink')>p.wheel*.2);set('tilt',f(tilt),'°',tilt>Math.min(tipping(p).side,tipping(p).back)*.75);set('amps',f(o.amps,1),'A');set('charge',f(o.charge*100),'%',o.charge<.15)
  const wind=Math.hypot(...o.wind),push=Math.hypot(...o.drag)
  eq('.eyLine',`${D('Ground: ','地面：')}${names[env.place==='moon'?'regolith':env.snow>.005?'snow':surface(o.pos[0],o.pos[1])]} ・ ${f(o.volts,1)} V`+(env.place==='moon'?'<br>'+D('No air','空気なし'):`<br>${D('Wind at the rover ','ローバーの高さの風 ')}${f(wind,1)} m/s ・ ${D('push ','押す力 ')}${f(push,2)} N`))
  if(up<.25)say(D('It has fallen over. Set it down again.','倒れました。「置き直す」で起こせます。'))
  else if(o.charge<=0)say(D('The battery is empty. Fit a charged one under Rover.','電池が切れました。「ローバー」の欄で、充電した電池に替えられます。'))
  else if(Math.hypot(o.pos[0]-1,o.pos[1])>36)say(D('You are leaving the test yard.','試験場の外に出ています。'))
  else if(note)say('')
  if(log.on)rows()
 }
 let ease=0,slow=0
 const size=()=>{const w=root.clientWidth,h=root.clientHeight,n=$('.eySide'),r=n.getBoundingClientRect(),low=r.top>h*.35
  view.resize(w,h,Math.min((devicePixelRatio||1)*(graphics?.scale??100)/100,2)*[1,.75,.6][ease],n.hidden||low?0:w-r.left,n.hidden||!low?0:h-r.top)}
 // Two seconds below 30 pictures a second: draw less finely, twice at most.
 function pace(dt){
  if(dt>.25)return
  slow=dt>1/28?slow+dt:Math.max(0,slow-dt*2)
  if(slow>2&&ease<2){ease++;slow=0;view.thin([1,.55,.25][ease]);size()}
 }
 let then=performance.now(),shownAt=0
 // Slow pictures slow the yard down rather than let steps be skipped.
 function pass(dt){
  if(desk.on){
   if(env.place==='earth'){env.wet=soak(env,dt);env.hour=(env.hour+dt/3600)%24}
   desk.pass(Math.min(dt,.1),orders());if(desk.on)o=desk.puppet;return
  }
  let left=Math.min(dt,.1);const slice=.02
  while(left>1e-9){
   const d=Math.min(slice,left);left-=d
   o.command=orders()
   stale+=d
   if(env.place==='earth'){env.wet=soak(env,d);env.hour=(env.hour+d/3600)%24}
   advance(o,env,d)
   log.take(o,env)
  }
 }
 function loop(now){
  if(!alive)return
  const dt=Math.max(0,(now-then)/1000);then=now
  if(!document.hidden){pace(dt);pass(dt);view.frame(o,env,Math.min(dt,.1));if(now-shownAt>120){shownAt=now;readout()}
   if(stale>20){stale=0;if(tab==='sky')fill()}}
  tick=requestAnimationFrame(loop)
 }
 // Input
 const heard=e=>{
  if(e.code==='Escape'&&e.type==='keydown'){e.preventDefault();e.stopImmediatePropagation();leave();return}
  e.stopPropagation()
  // Focus and modifiers can change between keydown and keyup. Space can
  // always stop a remote rover, never release it or click a focused button.
  if(e.code==='Space'&&desk.on){e.preventDefault();if(e.type==='keydown')desk.stop();return}
  if(e.type==='keyup')return held.delete(e.code)
  if(e.target.matches?.('input[type=number],select')||e.ctrlKey||e.metaKey||e.altKey)return
  const drives=/^(Key[WASD]|Arrow|Shift)/.test(e.code)
  if(drives&&e.target.matches?.('input[type=range]')&&e.code.startsWith('Arrow'))return
  if(drives&&e.repeat&&!held.has(e.code))return
  if(drives){
   held.add(e.code);e.preventDefault()
   if(!e.code.startsWith('Shift')){
    if(desk.testing)desk.stop()
    if(run){run=null;log.stop();rows()}
   }
  }
  else if(!e.repeat&&e.code==='KeyR')put()
  else if(!e.repeat&&e.code==='KeyC')act('camera')
 }
 const releaseStick=()=>{stick=null;knob.style.transform=''}
 const loose=()=>{held.clear();releaseStick();desk.stop()}
 const visibility=()=>{if(document.hidden)loose()}
 document.addEventListener('visibilitychange',visibility)
 window.addEventListener('keydown',heard,true);window.addEventListener('keyup',heard,true);window.addEventListener('blur',loose);window.addEventListener('resize',size)
 root.addEventListener('click',e=>{const n=e.target.closest('button[data-ey]');if(n){act(n.dataset.ey);if(e.detail)n.blur()}})
 root.addEventListener('change',e=>{
  if(e.target.dataset.ey==='place'){put(e.target.value);e.target.blur();return}
  if(e.target.matches('[data-real-file]')){desk.open([...e.target.files]);e.target.value='';return}
  if(e.target.dataset.real||e.target.dataset.hand)return desk.input(e.target)
  if(e.target.dataset.set?.startsWith('e.')){if(['snow'].includes(e.target.dataset.set.slice(2)))lay();brew()}
 })
 root.addEventListener('input',e=>{
  if(e.target.dataset.hand||e.target.type==='range'&&e.target.dataset.real)return desk.input(e.target)
  const d=e.target.dataset.set;if(!d)return
  const [g,k]=d.split('.'),v=Number(e.target.value)
  if(g==='p')return parts({[k]:v})
  env={...env,[k]:v};view.light(env);fill()
 })
 // Looking around. Nothing else ever turns the view.
 const fingers=new Map;let gap=0
 canvas.addEventListener('pointerdown',e=>{canvas.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);gap=0;canvas.focus({preventScroll:true})})
 canvas.addEventListener('pointermove',e=>{
  const was=fingers.get(e.pointerId);if(!was)return
  if(fingers.size===1){view.look.yaw-=(e.clientX-was[0])*.0055;view.look.pitch=clamp(view.look.pitch+(e.clientY-was[1])*.0045,.02,1.5)}
  fingers.set(e.pointerId,[e.clientX,e.clientY])
  if(fingers.size===2){const [a,b]=[...fingers.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)view.look.dist=clamp(view.look.dist*gap/d,.35,24);gap=d}
 })
 for(const k of ['pointerup','pointercancel'])canvas.addEventListener(k,e=>{fingers.delete(e.pointerId);gap=0})
 canvas.addEventListener('wheel',e=>{e.preventDefault();view.look.dist=clamp(view.look.dist*Math.exp(clamp(e.deltaY,-120,120)*.0012),.35,24)},{passive:false})
 const pad=$('.eyStick'),knob=pad.firstElementChild
 const move=e=>{const r=pad.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/(R*.8),y=(r.top+R-e.clientY)/(R*.8);const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}stick=[Math.abs(x)<.12?0:x,Math.abs(y)<.12?0:y];if(run){run=null;log.stop();rows()}knob.style.transform=`translate(${x*R*.6}px,${-y*R*.6}px)`}
 pad.addEventListener('pointerdown',e=>{pad.setPointerCapture(e.pointerId);move(e);if(desk.testing)desk.stop()});pad.addEventListener('pointermove',e=>{if(stick)move(e)})
 for(const k of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(k,releaseStick)
 function leave(){
  if(!alive)return
  alive=false;cancelAnimationFrame(tick)
  document.removeEventListener('visibilitychange',visibility)
  window.removeEventListener('keydown',heard,true);window.removeEventListener('keyup',heard,true);window.removeEventListener('blur',loose);window.removeEventListener('resize',size)
  desk.dispose();view.dispose();root.remove();close()
 }
 // The panel would hide a small screen.
 if(innerWidth<900||innerHeight<560)$('.eySide').hidden=true
 size();fill();rows();desk.show()
 await view.weather(env,part=>{progress(part);return pause()})
 view.frame(o,env,0);progress(1);canvas.focus({preventScroll:true})
 then=performance.now();tick=requestAnimationFrame(loop)
 const lab={leave}
 // Live values for the browser test.
 if(__QA__)Object.defineProperties(lab,Object.getOwnPropertyDescriptors({act,view,desk,get used(){return used()},get tuned(){return tuned},get rover(){return o},get env(){return env},set env(v){env=v;view.light(v);fill()},get log(){return log},get run(){return run},get result(){return result},pass(dt){for(let t=0;t<dt-1e-9;t+=.1){pass(Math.min(.1,dt-t));view.frame(o,env,Math.min(.1,dt-t))}readout()},freeze(){cancelAnimationFrame(tick)}}))
 return lab
}
