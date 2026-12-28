// Desk pages of the crewed base: the home, the printed shell, the crane
// with its sintering head, and the crew rover. Forecasts come from the same
// functions that later decide what happens.
import {printQuote} from './crane-work.mjs'
import {HEAD,HEAP,HOME,SHELL,shellBill,shellDone,shellHeight,shellSand,printing,shellOver} from './shelter.mjs'
import {roomsOf,trialDays} from './home.mjs'
import {homes} from './heavy-build.mjs'
import {CRUISER} from './heavy-spec.mjs'
import {towers,wayOf} from './tower.mjs'
import {TOWER} from './depot.mjs'
import {kwhPerMetre} from './cruiser.mjs'

const number=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const tonne=n=>number(n/1000,1)+' t'
export const baseNotes=D=>({
 home:D('A home for 2 to 4 people, the size of NASA’s reference habitat: 4.4 and 6.5 m across, 8 m high, built of lunar iron by robots. It joins at 10 m to the next one.',
  '2〜4人が暮らす家です。NASAの検討例と同じ直径4.4 mと6.5 m、高さ8 mを、ロボットが月の鉄で建てます。10 m間隔で並べると通路でつながります。'),
 shelter:D('Frames and conveyor for a 3 m thick shell of fired soil over a row of homes. Cranes then print it, for hundreds of days, against radiation and meteorites.',
  '並んだ家を厚さ3 mの焼いた砂の殻で覆うための、入口の枠とコンベヤです。そのあとクレーンが何百日もかけて殻を焼き、放射線と隕石を防ぎます。'),
 cruiser:D('Carries a crew of two between the landing pad and the home in a pressurised cabin. 120 kWh, 1.5 m/s.',
  '与圧した車内に2人を乗せて、着陸場と家のあいだを走ります。電池は120 kWh、速さは秒速1.5 mです。')
})
export const baseIssues={
 homes:['Place it over a finished home.','完成した家を中心に選んでください。'],
 slope:['The ground here slopes more than 5°.','地面の傾きが5°を超えています。'],
 head:['Fit the printing head to the crane first.','先に、クレーンへ焼結の頭を取り付けてください。']
}
export const basePhases={
 print:['Printing the shell','殻を焼いています'],queue:['Waiting beside a full heap','砂の山が満杯で待っています'],crew:['Carrying the crew','人を乗せています']
}
const names={gate:['Ground floor','1階・入口'],shaft:['Stair and lift','階段とリフト'],cab:['Control room','管制室'],passage:['Closed way','通路'],lock:['Airlock','エアロック'],floor1:['Ground floor · work','1階・仕事場'],floor2:['Second floor · water, exercise, refuge','2階・水まわり、運動、避難'],floor3:['Third floor · cabins, table, medical','3階・個室、食卓、医療']}
const roomLines=(rooms,D,line)=>rooms.map(h=>line(roomTitle(h,D),number(h.pressure,1)+' kPa · '+number(h.kelvin-273.15,0)+' °C · '+number(h.kw,1)+' kW',h.on&&h.tested&&h.pressure<60?'red':'')).join('')
export const roomTitle=(h,D)=>D(...names[h.room])
export const shelters=w=>(w.heavy||[]).filter(t=>t.kind==='shelter'&&t.ready)

export function homeWork(w,t,{D,button},{btn,line,tile}){
 const rooms=roomsOf(w,t),on=rooms.some(h=>h.on),days=trialDays(w,t),cover=shellOver(w,t.x,t.y)
 const people=w.crew?.people.filter(p=>rooms.some(h=>h.id===p.room||h.id===p.home)).length||0
 return '<div class="parkMetrics">'+tile(D('Days in good order with nobody inside','無人で正常だった日数'),number(days,1)+' / '+HOME.trial/86400)+tile(D('People','住む人'),number(people)+' / 4')+'</div>'+
  '<div class="flex wrap parkSubmit">'+btn(on?'lifeOff':'lifeOn',on?D('Stop air and heating','空気と暖房を止める'):D('Start air and heating','空気と暖房を入れる'),on?'':'hot')+
  button('residents',D('Plan a crew flight','人の便を計画する'),'',t.proved==null)+'</div>'+
  (t.proved!=null?'<p class="aqua">'+D('Thirty days without a fault. People can move in.','30日間、故障なく動きました。人が住めます。')+'</p>':
   '<p>'+D('Air, warmth and pressure must hold for 30 days before people move in. The count restarts if a room fails.',
    '空気と暖かさと気圧が30日続けば、人が住めます。どこかの部屋で異常が出ると、数え直します。')+'</p>')+
  roomLines(rooms,D,line)+
  line(D('Roof over it','覆い'),cover?D('3 m of fired and loose soil','焼いた砂とゆるい砂 3 m'):D('none yet · radiation comes through','まだありません・放射線が通ります'),cover?'aqua':'')
}
// Desk of the control tower and of the closed way to it.
export function towerWork(w,t,{D,button},{btn,line,tile}){
 const way=t.kind==='passage'?t:wayOf(w,t),tower=t.kind==='passage'?w.heavy.find(o=>o.id===t.tower):t
 const rooms=(w.habitats||[]).filter(h=>h.home&&(h.home===tower?.id||h.home===way?.id)),on=rooms.some(h=>h.on)
 const air=btn(on?'lifeOff':'lifeOn',on?D('Stop air and heating','空気と暖房を止める'):D('Start air and heating','空気と暖房を入れる'),on?'':'hot')
 if(t===way)return line(D('Length','長さ'),number(t.metres)+' m')+line(D('Leads to','つなぐ部屋'),D('Room #','部屋 #')+t.to+' ↔ '+D('Tower #','管制塔 #')+t.tower)+roomLines(rooms.filter(h=>h.home===t.id),D,line)+
  '<p>'+D('Its air switch is on the page of the tower.','空気の入り切りは、管制塔の画面でまとめて行います。')+'</p>'+btn('unit:'+t.tower,D('Open the tower','管制塔の画面へ'))
 const cab=rooms.find(h=>h.room==='cab'),up=(w.crew?.people||[]).filter(p=>p.room===cab?.id&&p.health!=='dead'),warm=rooms.length&&rooms.every(h=>h.tested&&h.pressure>=60)
 return '<div class="parkMetrics">'+tile(D('Radar','レーダー'),t.lit?D('Working','稼働中'):D('No power','電力なし'))+tile(D('Range','届く範囲'),TOWER.range+' m')+'</div>'+
  line(D('Power of the radar','レーダーの電力'),TOWER.kw+' kW')+
  line(D('On watch','見張りの人'),up.length?up.map(p=>p.name||'#'+p.id).join('、'):D('nobody','いません'),up.length?'aqua':'')+
  (way?line(D('Way to the base','基地への通路'),way.ready?number(way.metres)+' m · '+D('open','完成'):D('Under construction','組み立て中'),way.ready?'aqua':''):
   '<p>'+D('Join it to the base so that people can walk over without a suit.','基地と通路でつなぐと、宇宙服を着ずに歩いて行けます。')+'</p>')+
  roomLines(rooms,D,line)+
  '<div class="flex wrap parkSubmit">'+(way?'':btn('link:'+t.id,D('Plan a way to the base','基地への通路を計画'),on?'hot':''))+air+
  (up.length?button('residents:resume',D('Call the watch back','見張りを部屋に戻す')):button('residents:watch:'+t.id,D('Send a person on watch','見張りを1人上げる'),'',!warm||!way?.ready||!w.crew?.people.length))+'</div>'+
  '<small>'+D('The radar works without people. With a person in a warm control room, ships are guided by eye and radio even when the radar has no power.',
   'レーダーは無人で働きます。暖かい管制室に人がいれば、レーダーが止まっても目視と無線で船を誘導できます。')+'</small>'
}
export function shelterWork(w,t,{D},{btn,line,tile}){
 const bill=shellBill(t.units),done=shellDone(t),cranes=w.heavy.filter(c=>c.kind==='crane'&&c.print?.shelter===t.id),kw=cranes.filter(printing).reduce((s,c)=>s+(c.feedKW||c.kw||0),0)
 if(t.closed)return '<div class="parkMetrics">'+tile(D('Shell','殻'),D('Closed','完成'))+tile(D('Electricity used','使った電力量'),number(t.kwh/1000)+' MWh')+'</div>'+
  line(D('Fired / loose soil','焼いた砂 / 詰めた砂'),tonne(t.printed)+' / '+tonne(t.filled))+line(D('Hexagonal tiles','六角形のタイル'),number(t.tiles))+
  line(D('Shields like','遮る力'),number(shellSand,1)+D(' m of loose soil',' mのゆるい砂と同じ'))
 return '<div class="parkMetrics">'+tile(D('Shell','殻の進み具合'),number(done*100,1)+'%')+tile(D('Height','高さ'),t.stretches.map((_,i)=>number(shellHeight(t,i),1)).join(' / ')+' m / 13')+'</div>'+
  line(D('Soil on the heap','山に積んだ砂'),tonne(t.soil)+' / '+tonne(HEAP),t.soil?'':'red')+
  line(D('Still to bring','これから運ぶ砂'),tonne(Math.max(0,bill.soil-t.printed-t.filled-t.soil)))+
  line(D('Fired / loose soil','焼いた砂 / 詰めた砂'),tonne(t.printed)+' / '+tonne(bill.print)+' · '+tonne(t.filled)+' / '+tonne(bill.fill))+
  line(D('Electricity','電力量'),number(t.kwh/1000)+' / '+number(bill.kwh/1000)+' MWh')+
  line(D('Printing now','いま焼いている機体'),cranes.length?cranes.map(c=>D('Crane','クレーン')+' #'+c.id).join('、')+' · '+number(kw)+' kW':D('none','なし'),cranes.length?'':'red')+
  '<p>'+D('1 · Send an excavator: unload at this shell. 2 · Fit the printing head to a crane and start it from the crane’s page.',
   '1・大型掘削機の「土工の指示」で、砂を降ろす場所にこの殻を選びます。2・クレーンの画面で焼結の頭を取り付け、焼き始めます。')+'</p>'+
  '<div class="flex wrap parkSubmit">'+btn('soilFor:'+t.id,D('Bring soil here','ここに砂を運ぶ'),'hot')+cranes.concat(w.heavy.filter(c=>c.kind==='crane'&&c.ready&&!cranes.includes(c))).map(c=>btn('unit:'+c.id,D('Crane','クレーン')+' #'+c.id)).join('')+'</div>'
}
export function printPanel(w,t,{D},{btn,line},message){
 const open=shelters(w).filter(e=>!e.closed)
 if(!t.head){
  if(!open.length)return ''
  const short=Object.entries(HEAD.parts).filter(([k,n])=>w.equipment[k]<n)
  return '<h3>'+D('Print a shell','殻を焼く')+'</h3><p>'+D('The head weighs '+tonne(HEAD.kg)+' and needs 7 microwave sources and a cable reel.','焼結の頭は'+tonne(HEAD.kg)+'。マイクロ波源7個と電線リール1個を使います。')+'</p>'+
   btn('head',t.refit?D('Being fitted','取り付け中'):D('Fit the printing head','焼結の頭を取り付ける'),'hot',!!t.refit||!!short.length)+(short.length&&!t.refit?'<small class="red">'+D('Parts are missing. Order them on a supply flight.','部品が足りません。補給便で取り寄せてください。')+'</small>':'')
 }
 let s=line(D('Printing head','焼結の頭'),D('fitted','取り付け済み')+' · '+tonne(t.head))
 const now=t.print&&w.heavy.find(e=>e.id===t.print.shelter)
 if(now){
  const q=now.stretches[t.print.at],part={print:D('walls','壁'),tile:D('tiles','タイル'),fill:D('filling','砂詰め')}[q.part]
  s+=line(D('Course','段'),number(q.course+1)+' / '+SHELL.courses+' · '+part)+line(D('Power at the head','頭に届く電力'),number(t.kw,1)+' / '+HEAD.kw+' kW')+
   (q.part!=='tile'&&!now.soil?'<div class="red">'+D('No soil on the heap. Waiting.','山に砂がなく、待っています。')+'</div>':'')+btn('unprint',D('Stop printing','焼くのをやめる'))
 }else for(const e of open){
  const q=printQuote(w,t,{shelter:e.id})
  s+='<h3>'+D('Shell','殻')+' #'+e.id+'</h3>'
  if(q.margin!=null)s+=line(D('Holding ÷ tipping moment','支える力 ÷ 倒す力'),number(q.margin,2)+(q.margin<1?D(' · tips over',' ・倒れます'):q.margin<1.33?D(' · little margin',' ・余裕が少ない'):D(' · stable',' ・安定')),q.margin<1?'red':q.margin<1.33?'hot':'')+
   line(D('Soil in the tail box / advised','箱の砂 / 必要な量'),tonne(t.ballast)+' / '+(q.ballast.ok?tonne(q.ballast.kg):'—'))+
   line(D('Days with '+q.heads+' crane(s) at 120 kW','クレーン'+q.heads+'台、120 kWでの日数'),number(q.seconds/86400)+D(' days',' 日'))+
   line(D('Electricity left','残りの電力量'),number(q.kwh/1000)+' MWh')+
   (q.margin<1?'<div class="heavyAlert red">'+D('The crane will fall over while it prints. Fill its box first.','このままでは、焼いている途中でクレーンが倒れます。先に後ろの箱へ砂を入れてください。')+'</div>':'')
  s+=btn('print:'+e.id,D('Start printing','焼き始める'),'hot',!!q.err)+(q.err?'<small class="red">'+message(q.err)+'</small>':'')
 }
 return s
}
export function cruiserWork(w,t,{D,button},{btn,line,tile}){
 const j=w.crew?.transfer,range=Math.max(0,t.kwh-.1*CRUISER.pack)*.95/(kwhPerMetre()+3/3600/CRUISER.speed)
 return '<div class="parkMetrics">'+tile(D('Battery','電池'),number(t.kwh)+' / '+CRUISER.pack+' kWh')+tile(D('Reach on this charge','この電池で走れる距離'),number(range/1000,1)+' km')+'</div>'+
  (j?.cruiser===t.id?line(D('Crew ride','人の送迎'),j.wait?D('Waiting for the way to clear','道が空くのを待っています'):number(j.left/60)+D(' min left',' 分で到着')):
   '<p>'+D('It fetches a crew by itself when they land for a home, and takes them back. Keep it charged.','家に住む人が着陸すると自動で迎えに行き、帰りも送ります。充電しておいてください。')+'</p>')+
  '<div class="flex wrap parkSubmit">'+button('heavyDrive:'+t.id,D('Drive','自分で運転'),'main',!!t.fault||t.phase==='crew')+btn('stop',D('Stop','止める'),'',t.phase==='crew')+button('residents',D('Crew flights','人の便'))+'</div>'
}
// Ready places beside a home, or over a row.
export function basePlaces(w,build,{D},{btn}){
 const list=homes(w)
 if(build.kind==='passage'){
  const free=towers(w).filter(t=>t.ready&&!wayOf(w,t))
  return free.length?'<div class="flex wrap parkSubmit">'+free.map(t=>btn('link:'+t.id,D('From tower ','管制塔から ')+'#'+t.id)).join('')+'</div>':''
 }
 if(build.kind==='home'){
  const free=list.flatMap(t=>[-1,1].filter(s=>!list.some(o=>o.y===t.y&&o.x===t.x+s*HOME.pitch)).map(s=>btn('beside:'+t.id+':'+s,(s<0?D('West of ','西隣・家 '):D('East of ','東隣・家 '))+'#'+t.id)))
  return free.length?'<div class="flex wrap parkSubmit">'+free.join('')+'</div>':''
 }
 if(build.kind!=='shelter')return ''
 const ready=list.filter(t=>t.ready&&!shelters(w).some(e=>e.homes?.includes(t.id))&&!list.some(o=>o.y===t.y&&o.x===t.x-HOME.pitch))
 return ready.length?'<div class="flex wrap parkSubmit">'+ready.map(t=>btn('over:'+t.id,D('Over home ','家を覆う ')+'#'+t.id)).join('')+'</div>':''
}
export function placeAt(w,token){
 const [k,id,s]=token.split(':'),t=k==='link'?w.heavy.find(t=>t.id===+id):homes(w).find(t=>t.id===+id)
 return t&&(k==='beside'?{x:t.x+s*HOME.pitch,y:t.y}:{x:t.x,y:t.y})
}
export function baseCommand(token,t){
 const [k,v]=token.split(':')
 if(k==='lifeOn'||k==='lifeOff')return {work:'life',id:t.id,on:k==='lifeOn'}
 if(k==='head')return {work:'head',id:t.id}
 if(k==='print')return {work:'print',id:t.id,shelter:+v}
 if(k==='unprint')return {work:'unprint',id:t.id}
}
