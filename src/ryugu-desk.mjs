// One inspector and one unsent draft. The live simulation is never
// consulted here. Even the vehicle pose starts at the received report.
import {nearby,jumps,lightAt,thruster,positionAt} from './ryugu-world.mjs'
import {forecast,estimate,forces,surfacePower,available,validOrder} from './ryugu-surface.mjs'
import {delivery} from './ryugu.mjs'
import {phaseName,shapeReport} from './ryugu-ui.mjs'
import {warpButtons} from './ryugu-clock.mjs'

const n=(x,d=1)=>Number.isFinite(x)?x.toFixed(d):'—'
const coords=p=>n(p.lat,3)+'° / '+n(p.lon,3)+'°'
const actionText={
 touch:['Descend straight down','真下に降りる'],grip:['Grip rock','岩をつかむ'],release:['Release rock','岩を放す'],
 mine:['Dig','掘る'],seal:['Close bag','袋を閉じる'],open:['Open bag','袋を開ける'],heat:['Heat','加熱する'],
 hop:['Jump','脚で跳ぶ'],jet:['Use jets','噴射で動く'],drive:['Spin wheels','車輪を回す'],wait:['Wait','待つ']
}
const reasons={
 removed:['Rock now part of terrain','地形に含まれた岩です'],
 air:['Too high to dig','地面に届きません'],busy:['Still working','作業中です'],ground:['Already on the ground','すでに地面にいます'],
 legs:['Jumping needs legs in contact with the ground','跳ぶには脚が地面に触れている必要があります'],held:['Rock still held','岩をつかんだままです'],battery:['Not enough battery power','電池の残量が足りません'],
 loose:['No rock held','岩をつかんでいません'],claw:['The claw must be free and the robot on the ground','つかむには、地面に降りて空いた爪を使います'],far:['Out of arm’s reach','腕が届きません'],
 closed:['Open the bag to dig','袋が閉じていると掘れません'],empty:['No material','材料がありません'],full:['Material in bag or waste bin full','袋にがれきが残っているか、かす入れが満杯です'],
 pending:['Beyond the forecast','予測できる期間を超えています'],time:['Heating time ran out','加熱の時間が足りません'],vent:['Gas escaped','気体が逃げました'],recoil:['Lifted by recoil','反動で浮きました'],
 slip:['Wheels spun without traction','車輪が空回りしました'],limited:['Partial collection','一部だけ掘れました'],escape:['Escapes into space','宇宙へ飛び去ります'],
 cold:['Electronics failed in the cold','冷えて基板が故障'],invalid:['Check values and the 64-task limit','入力値と作業の数（64 件まで）を確認してください'],fuel:['Tank empty','燃料切れ'],
 tracker:['Worn solar drive','太陽電池の駆動部が故障'],chip:['Chip failed','チップ故障'],drive:['Drive failed','駆動部が故障']
}
function taskResult(k,action,D){
 if(k==='legs'&&action==='drive')return D('The wheels need ground contact and time to turn','車輪を回すには、地面に降りて回す時間を指定します')
 if(k==='empty'&&action==='heat')return D('The bag has no rubble to heat','袋に加熱するがれきがありません')
 if(k==='empty'&&action==='mine')return D('No rubble left here','ここに掘れるがれきは残っていません')
 return k?D(...(reasons[k]||['Stopped','停止'])):D('Done','完了')
}
export function workNotice(e,D){
 const detail=e.action?'#'+e.seq+' '+D(...(actionText[e.action]||['Operation','作業']))+' · '+
  taskResult(e.reason,e.action,D):phaseName({phase:e.phase},D)
 return D('Ryugu · ','リュウグウ · ')+detail
}
// `easy` is the side with whole jobs: `on()` when it is chosen, `tabs()` and
// `html(w)` its content, `stamp()` what makes it out of date.
export function workDesk(root,menu,{D,button,send,note,duration,refresh,ui,easy}){
 let orders=[],selected=true,target,choices=[],report,t=0,now,preview,stamp,mission,log=false,tab='tools',rev=0
 const fields={kg:20,temperature:900,minutes:1440,watts:0,wait:30,east:.02,north:0,up:.04,speed:.02,rim:.5,drive:10}
 const label=a=>D(...(actionText[a]||['Operation','作業']))
 const reason=(k,action)=>taskResult(k,action,D)
 const addButton=(a,s=label(a))=>button('ryAdd:'+a,s)
 const field=(id,text,step='any')=>'<label>'+text+'<input type="number" name="'+id+'" value="'+fields[id]+'" step="'+step+'"></label>'
 const row=(a,b)=>'<div class="ryPair"><span>'+a+'</span><b>'+b+'</b></div>'
 const group=a=>'<div class="ryGroup">'+a+'</div>'
 const title=o=>label(o.action)+(o.id!=null?' #'+o.id:'')+(o.kg?' '+o.kg+' kg':'')+(o.point?' · '+coords(o.point):'')+
  (o.seconds?' '+duration(o.seconds):'')+(o.temperature?' · '+o.temperature+' K · '+o.watts+' W':'')+
  (o.east!=null?' '+[o.east,o.north,o.up].map(x=>n(x,3)).join('/')+' m/s':'')
 function arcText(a){
  const first=a.first?D('First contact ','最初に触れる所 ')+coords(a.first)+' · '+duration(a.first.seconds)+'<br>':''
  const impacts=D('Bounces ','跳ね返り ')+a.bounces+D('',' 回')
  if(a.escape)return first+'<strong>'+reason('escape')+'</strong> · '+impacts
  return first+(a.pending?D('Still flying after 3 days','3日後も飛行中'):D('Stop ','止まる所 ')+coords(a.end))+
   ' · '+duration(a.seconds)+'<br>'+impacts+'<br>'+
   D('Max above ground or rock directly below ','真下の地面・岩から最大 ')+n(a.maxHeight)+' m'+
   (a.maxRadial==null?'':'<br>'+D('Max above launch ground level ','出発点の地面を基準に最大 ')+n(a.maxRadial)+' m')
 }
 function schedule(w){
  const {elapsed}=ui(),r=w.ryuguReport
  if(!r.schedule?.length&&!r.pending)return ''
  const rows=(r.schedule||[]).map(q=>{
   const status=q.reported?D('Reported','実績')+' · '+reason(q.reason,q.action):D('Planned','予定')
   const sameDay=Math.floor(q.start/86400)===Math.floor(q.end/86400)
   const times=q.end==null?D('Time unknown','時刻は未定'):elapsed(q.start)+' → '+(sameDay?elapsed(q.end).slice(-8):elapsed(q.end))
   return '<div data-ry-step="'+q.seq+'" data-reported="'+!!q.reported+'">'+
    row('#'+q.seq+' '+label(q.action),status)+'<small>'+times+'</small></div>'
  }).join('')
  return '<div class="ryTitle">'+D('Sent plan','送信した計画')+'</div>'+
   (r.pending?'<small>'+D('Reaches the robot at ','機体に届く予定　')+elapsed(r.pending.due)+'</small>':'')+
   '<div class="rySchedule">'+rows+'</div>'+warpButtons(w,ui())
 }
 function update(w){
  const r=w.ryuguReport
  if(!r?.mission.surface||r.mission.phase!=='surface'){
   root.hidden=menu.hidden=true;now=null;return
  }
  if(mission!==r.mission.id){reset();mission=r.mission.id}
  t=w.t;report=r
  const id=[r.t,Math.floor(t/2),rev,r.pending?.due,D('en','ja'),ui().pauseAtEvent,easy?.stamp()].join('/')
  if(id===stamp)return
  now=estimate(r,t)
  if(root.matches(':active')||root.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return
  stamp=id
  const s=r.mission.surface
  if(easy?.on()){
   const previous=root.scrollTop
   preview=null;menu.hidden=true
   root.innerHTML=group('<b>'+D('Robot 01','機体 01')+'</b>'+button('ryHide','×','ryShut',false,D('Close','閉じる')))+easy.tabs()+easy.html(w)
   root.scrollTop=previous
   root.hidden=!selected
   return
  }
  const due=Math.max(delivery(t,orders.length,r.mission.kit),r.sent?.at(-1)?.due+1/30||0)
  preview=forecast(r,due,orders)
  const age=n((t-r.t)/60),p=surfacePower(now),sun=lightAt(now,t)
  const phase=q=>phaseName({phase:'surface',surface:q},D)
  const place=q=>coords(q)+' · '+n(q.z,2)+' m'
  const telemetry='<div class="ryRead">'+row(D('Last report · '+age+' min ago','最後の報告 · '+age+' 分前'),phase(s))+
   '<small>'+place(s)+' · '+n(s.battery/3600,0)+' Wh</small>'+shapeReport(s,D)+'</div>'+
   row(D('Now · estimated','いまの推定'),now.phase===s.phase?D('Unchanged','変化なし'):phase(now))+'<b>'+place(now)+'</b>'+
   '<small>'+D('Latitude / longitude · height above local ground','緯度 / 経度 · 真下の地面・岩からの高さ')+'</small>'+
   row(D('Sun angle / ground temperature','太陽の高さ / 地表の温度'),n(p.elevation*180/Math.PI)+'° · '+n(sun.temperature,0)+' K')+
   row(D('Solar power / charge left','発電 / 電池の残り'),n(p.solar,0)+' W · '+n(now.battery/3600,0)+' Wh')+
   row(D('Bag / sealed pod','袋の中 / 密閉容器の中'),n(now.raw,2)+' / '+n(now.cargo,3)+' kg')+
   (s.blackout?'<strong>'+reason('battery')+'</strong>':'')
  const end=preview.end
  const actions=group(addButton('touch')+addButton('release')+addButton('drive'))+
   group(field('kg',D('Dig kg','掘る量 kg'))+addButton('mine',D('Dig here','足元を掘る'))+addButton('seal')+addButton('open'))+
   group(field('temperature',D('Target K','目標温度 K'))+field('minutes',D('Limit min','上限 分'))+field('watts',D('Heater W','電熱 W'))+addButton('heat'))+
   '<small>'+D('250–900 K · 0–500 W. At 900 K gases escape unless the bag is closed. 0 W uses the mirror alone.','250〜900 K、0〜500 W。900 K で気体が出ます。袋が開いていると逃げます。0 W なら鏡だけ。')+'</small>'+
   group(field('wait',D('Wait min','時間 分'))+addButton('wait'))
  const move='<small>'+D('Speed in each direction, m/s. Use negatives for west, south or down.','方向ごとの速さ m/s。西・南・下はマイナスです。')+'</small>'+
   group(field('east',D('East','東'))+field('north',D('North','北'))+field('up',D('Up','上')))+
   group(addButton('hop')+addButton('jet'))+group(field('speed',D('Down m/s','下降 m/s'))+addButton('touch'))+
   group(field('rim',D('Wheel m/s','車輪 m/s'))+field('drive',D('Seconds','秒'))+addButton('drive'))
  const rocks=nearby(end,end.kit.reach)
  const details=row(D('Inside / oven','機内 / 炉'),n(now.inside,0)+' / '+n(now.temperature,0)+' K')+
   row(D('Mass / jet fuel','重さ / 噴射用燃料'),n(now.mass,2)+' / '+n(now.fuel,4)+' kg')+
   row(D('Bag / spilled','袋 / 飛び散った量'),(now.closed?D('Closed','閉'):D('Open','開'))+' · '+n(now.scattered,2)+' kg')+
   row(D('Waste / vented','かす / 逃げた気体'),n(now.residue,2)+' / '+n(now.vented,3)+' kg')+
   row(D('Carbon / water','炭素 / 水'),n(now.carbon,4)+' / '+n(now.water,3)+' kg')+
   row(D('Grip / recoil','支える力 / 掘る反動'),n(forces(now).hold,2)+' / '+n(forces(now).reaction,2)+' N')+
   row(D('Rock held','つかんだ岩'),now.fixed?'#'+now.rock:'—')+
   '<small>'+D('Left drag to pan, middle or Alt + left drag to rotate, wheel to zoom. Right-click rock or ground to add work. Send the plan to start it.',
    '左ドラッグで移動、中または Alt＋左ドラッグで回転、ホイールで拡大縮小。岩や地面を右クリックすると計画に作業を追加します。実行には送信が必要です。')+'</small>'
  const queue=orders.map((o,i)=>{
   const q=preview.rows[i]
   return '<li><div>'+button('ryUp:'+i,D('Move up','上へ'),'',i===0)+button('ryDown:'+i,D('Move down','下へ'),'',i===orders.length-1)+button('ryRemove:'+i,D('Remove','取り消す'))+
    '<b>'+(i+1)+' '+title(o)+'</b></div><small>'+duration(q.seconds)+' · '+(q.seconds?n(q.energy/q.seconds,1)+' W · ':'')+n(q.energy/3600,3)+' Wh · '+
    D('left ','残り ')+n(q.battery/3600,1)+' Wh'+(q.fuel?' · −'+n(q.fuel*1000,2)+' g':'')+'</small>'+
    (q.arc?'<small>'+arcText(q.arc)+'</small>':'')+(q.reason&&!(q.reason==='escape'&&q.arc?.escape)?'<strong>'+reason(q.reason,o.action)+'</strong>':'')+'</li>'
  }).join('')
  const recent=s.results.slice().reverse().map(q=>row('#'+q.seq+' '+label(q.action),reason(q.reason,q.action)+' · '+duration(q.seconds))+
   '<small>'+ui().elapsed(q.t)+(q.arc?'<br>'+arcText(q.arc):'')+'</small>').join('')
  const plan='<div class="ryTitle">'+D('Draft · forecast','送る前の計画と予測')+'　'+orders.length+'</div>'+
   (orders.length?'<ol>'+queue+'</ol>':'<small>'+D('Select a destination, or add actions in any order.','地図で行き先を選ぶか、好きな順に作業を加えます。')+'</small>')+
   (orders.length?row(D('After work · bag / pod','作業後の袋 / 密閉容器の中'),n(end.raw,2)+' / '+n(end.cargo,3)+' kg'):'')+
   group(button('rySend',D('Send plan','計画を送る'),'hot',!orders.length)+
    '<small>'+D('One way ','片道 ')+duration(due-t)+'</small>')+
   (s.job&&!r.schedule?row(D('On robot','機体の予定'),[s.job.order,...s.queue].map(o=>label(o.action)).join(' → ')):'')
  const previous=root.scrollTop
  const scroll=root.querySelector('.rySchedule')?.scrollTop||0
  root.hidden=false
  root.innerHTML=(easy?.tabs()||'')+group(button('rySelect',(selected?'◉ ':'○ ')+D('Robot 01','機体 01'),selected?'sel':'')+
   button('ryLog',D('Reports','届いた報告')+' '+s.sequence,log?'sel':'')+
   (orders.length?button('ryPlan',D('Plan ','計画 ')+orders.length+' ↓','hot'):'')+button('ryHide','×'))+
   telemetry+(log?recent:schedule(w)+group(Object.entries({tools:D('Work','作業'),fly:D('Move','移動'),state:D('Equipment','機体の状態')}).map(([k,v])=>button('ryTools:'+k,v,k===tab?'sel':'')).join(''))+
    (tab==='state'?details:tab==='fly'?move:
     '<small>'+D('At the end of this plan · rubble ','計画の終点で掘れる量 ')+n(available(end).kg)+' kg</small>'+
     group(rocks.map(b=>addButton('grip-'+b.id,D('Grip ','つかむ ')+'#'+b.id+' · '+n(b.mass/1000)+' t')).join('')||
      '<small>'+D('No rock within 4 m','4 m 以内に岩はありません')+'</small>')+actions)+plan)
  root.scrollTop=previous
  const panel=root.querySelector('.rySchedule')
  if(panel)panel.scrollTop=scroll
  root.hidden=!selected
 }
 function add(o){
  if(!validOrder(o)||orders.length>=64){note(reason('invalid'));return}
  orders.push(o);selected=true;log=false;menu.hidden=true;choices=[]
 }
 function pick(hit){
  if(!now)return
  const {kind,lat,lon,x,y,id,right}=hit
  if(easy?.on()){
   if(kind==='robot'){selected=true;rev++;refresh()}
   else if(right)note(D('Choose “Detailed controls” to plan each move yourself.','自分で動きを計画するには「詳細操作」を選んでください。'))
   return
  }
  if(right&&!selected){note(D('Select the robot first.','まず機体を選んでください。'));return}
  if(right&&kind==='robot'){note(D('Choose a rock or the ground.','岩か地面を選んでください。'));return}
  if(kind==='robot'){
   selected=true;menu.hidden=true;tab='state';log=false
  }else if(right){
   add(kind==='rock'?{action:'grip',id}:{action:'mine',kg:fields.kg,point:{lat,lon}})
  }else if(selected){
   const s=preview.end
   target={lat,lon}
   const opts={mass:s.mass,mirror:s.kit.mirror,area:s.kit.panel}
   choices=jumps(s,target,s.at,opts)
   const fuel=a=>n(thruster(a.velocity,s.mass,s.fuel).burn*1000,2)+' g'
   menu.innerHTML='<b>'+D('Plan a move here','ここへの移動を計画する')+'　'+coords(target)+'</b><small>'+
    D('Rubble ','掘れる量 ')+n(available(s,target).kg)+' kg'+(kind==='rock'?' · '+D('Rock','岩')+' #'+id:'')+'</small>'+
    (choices.map((a,i)=>'<section><b>'+([D('Low arc','低く'),D('High arc','高く')][i])+' · '+D('Stops off target by ','止まる所のずれ ')+n(a.miss,2)+' m</b>'+
     '<small>'+arcText(a)+'</small>'+group((s.z>0?'':button('ryJump:'+i,D('Jump ','脚で跳ぶ ')+n(a.energy,2)+' J'))+
      button('ryJet:'+i,D('Jet ','噴射 ')+fuel(a)))+'</section>').join('')||'<small>'+D('No path found','届く跳び方が見つかりません')+'</small>')+
    group((kind==='rock'?addButton('grip-'+id,D('Grip','つかむ')):button('ryMineHere',D('Dig here','ここを掘る')))+button('ryCancel',D('Cancel','取り消し')))
   menu.hidden=false
   menu.style.left=Math.max(5,Math.min(x,innerWidth-root.offsetWidth-menu.offsetWidth-18))+'px'
   menu.style.top=Math.max(6,Math.min(y,innerHeight-menu.offsetHeight-10))+'px'
  }
  rev++;refresh()
 }
 function act(cmd,value){
  const i=+value
  if(cmd==='ryAdd'){
   const [action,id]=value.split('-')
   const {kg,temperature,minutes,watts,wait,east,north,up,speed,rim,drive}=fields
   const params={grip:{id:+id},mine:{kg},touch:{speed},heat:{temperature,seconds:minutes*60,watts},
    wait:{seconds:wait*60},jet:{east,north,up},hop:{east,north,up},drive:{speed:rim,seconds:drive}}
   add({action,...params[action]})
  }else if(cmd==='ryMineHere'&&target)add({action:'mine',kg:fields.kg,point:{...target}})
  else if(cmd==='ryJump'||cmd==='ryJet')add({action:cmd==='ryJump'?'hop':'jet',...choices[i].velocity,target})
  else if(cmd==='ryTools'){tab=value;log=false}
  else if(cmd==='ryPlan'){log=false;root.scrollTop=root.scrollHeight}
  else if(cmd==='rySend'){
   if(orders.length&&send(orders)){orders=[];target=null;root.scrollTop=0}
  }else if(cmd==='rySelect'){selected=true;log=false}
  else if(cmd==='ryLog')log=!log
  else if(cmd==='ryUp'||cmd==='ryDown'){
   const j=i+(cmd==='ryUp'?-1:1)
   if(orders[j])[orders[i],orders[j]]=[orders[j],orders[i]]
  }else if(cmd==='ryRemove'){
   orders.splice(i,1);target=orders.findLast(o=>o.target)?.target
  }
  else if(cmd==='ryHide'){selected=false;menu.hidden=true}
  else if(cmd==='ryCancel'){menu.hidden=true;choices=[];target=null}
  else return false
  rev++;return true
 }
 root.addEventListener('input',e=>{
  if(Object.hasOwn(fields,e.target.name))fields[e.target.name]=e.target.valueAsNumber
 })
 function hide(){root.hidden=menu.hidden=true;stamp=null;now=null}
 function reset(){hide();orders=[];choices=[];selected=true;now=target=report=preview=null;tab='tools';log=false;mission=null}
 return {update,hide,reset,act,escape(){return !menu.hidden?act('ryCancel'):selected&&act('ryHide')},
  display(m,t){
   // Interpolate the predicted orbit for display, including at 1× between
   // the equipment's ten-second energy samples. No live poses cross the link.
   // A powered descent goes on at its set speed between two panel updates;
   // without this it drops in steps when time runs fast.
   const s=now?.flight?{...now,...positionAt(now.flight,t-now.flight.start)}:
    now?.phase==='descent'?{...now,z:Math.max(0,now.z+now.vz*(t-now.at))}:now
   const sent=m.phase==='surface'?report?.schedule?.filter(o=>o.path):null
   const path=choices[0]?.path||preview?.path||(!sent?.length&&now?.flight?.path)
   return {selected,path,target,sent,pick,panelWidth:innerWidth>620?root.offsetWidth:0,panelHeight:root.offsetHeight,
    mission:s&&m.phase==='surface'?{...m,surface:s}:m}
  }}
}
