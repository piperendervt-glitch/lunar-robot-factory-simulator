// Desk pages of the works around a pad for the giant class, and one list
// that says what such a port still lacks. All figures come from the same
// functions that later decide the landing.
import {SUPPLY} from './physics.mjs'
import {pose} from './sim.mjs'
import {bigPads,cargoSpot} from './supply.mjs'
import {DEPOT,TOWER,LIT,giantPlan,depotProduct,ships,depotUnit,returning} from './depot.mjs'
import {homeWork,shelterWork,towerWork} from './base-ui.mjs'
import {scour,slabHolds,plumeForecast,GIANT} from './deposition.mjs'
import {FIRED} from './slabs.mjs'
import {nuclearWork,nuclearNotes} from './nuclear-ui.mjs'
import {fusionKinds} from './fusion.mjs'
import {fusionWork,fusionNotes,fusionIssues} from './fusion-ui.mjs'

const number=(n,d=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const tonne=n=>number(n/1000,2)+' t'
const near=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
export const portNotes=D=>({
 ...nuclearNotes(D),...fusionNotes(D),
 depot:D('Splits ice from the base with 120 kW, cools it to liquid and fills an empty giant lander for the trip back. Within 100 m of the base and 150 m of a finished pad.',
  '基地の氷を120 kWで水素と酸素に分けて液体にし、空になった超大型の着陸船に帰りの燃料を入れます。基地から100 m以内、完成した着陸場から150 m以内に建てます。'),
 tower:D('35 m tall and airtight from the ground to the control room at 28 m. Radar and radio keep ships apart within 640 m, so close landing times stop adding risk. Build the closed way next, and people go up without a suit.',
  '高さ35 m。地上の入口から高さ28 mの管制室まで気密です。640 m以内の船をレーダーと無線で誘導し、着陸の時刻が重なっても危険が増えません。続けて通路を作ると、宇宙服なしで上がれます。'),
 passage:D('A pressurised tube 2.1 m across from a finished control tower to the nearest free door of the base, up to 80 m long. It finds its own way, with square turns round what stands there.',
  '完成した管制塔と、基地の部屋の空いている扉を結ぶ、直径2.1 mの気密の通路です。長さは80 mまで。間にある物をよけて、道筋は自動で決まります。'),
 lights:D('Twelve lamps around a finished round pad. With power they halve the chance of losing a ship at landing.',
  '完成した円い着陸場の縁に12基立てます。電力があれば、着陸で船を失う確率が半分になります。')
})
export const portIssues={
 ...fusionIssues,
 cable:['The cable reaches 1 km. Choose a site within 950 m of the base.','送電線は1 kmです。基地から950 m以内を選んでください。'],
 box:['No free ground near the base for the connection box.','基地の近くに、接続箱を置く空き地がありません。'],
 pad:['Finish a round pad of 20 m or more here with the paving machine first.','先に、近くに直径20 m以上の円い着陸場を舗装機で完成させてください。'],
 ship:['No empty giant lander stands on the pad of this plant.','この工場がつながる着陸場に、空の超大型着陸船がいません。'],
 tower:['Finish a control tower first.','先に、管制塔を完成させてください。'],
 linked:['This tower already has its way to the base.','この管制塔には、もう通路があります。'],
 base:['The base has no finished room with a free door. Build and inflate a room first.','空いた扉のある部屋が基地にありません。先に部屋を建てて膨らませてください。'],
 far:['No free door of the base within 80 m along square turns.','80 m以内に、直角に曲がってつなげる扉がありません。'],
 grade:['The ground is too steep or too uneven for the floor of the way.','地面の傾きか凹凸が大きく、通路の床を通せません。'],
 lox:['The tanks do not hold a full charge yet.','まだ1隻分の燃料がたまっていません。']
}
export function portWork(w,t,ui,{btn,line,tile,field,control}){
 const {D}=ui
 if(fusionKinds.includes(t.kind))return fusionWork(w,t,ui,{btn,line,tile,field,control})
 if(t.kind==='nuclear')return nuclearWork(w,t,ui,{btn,line,tile})
 if(t.kind==='home')return homeWork(w,t,ui,{btn,line,tile})
 if(t.kind==='shelter')return shelterWork(w,t,ui,{btn,line,tile})
 if(t.kind==='lights')return line(D('Lamps','着陸灯'),(t.lit?D('On','点灯中'):D('Off until a ship is due','船が来るまで消灯')))+line(D('Power','電力'),number(LIT,1)+' kW')
 if(t.kind==='tower'||t.kind==='passage')return towerWork(w,t,ui,{btn,line,tile})
 const need=giantPlan(0,w.economy).up,have=depotProduct(t),hours=(need-have)*depotUnit/DEPOT.kw,empty=ships(w,t).length
 return '<div class="parkMetrics">'+tile(D('One ship load','1隻分の燃料'),number(Math.min(100,have/need*100))+'%')+tile(D('Power · kW','消費電力・kW'),number(t.kw,1)+' / '+DEPOT.kw)+'</div>'+
  line(D('Hydrogen / oxygen','液体水素 / 液体酸素'),number(t.hydrogen)+' / '+number(t.oxygen)+' kg')+
  line(D('Needed for one ship','1隻に必要な量'),number(need/9)+' / '+number(need*8/9)+' kg')+
  line(D('Ice at the base','基地にある氷'),number(w.ice)+' kg')+
  (hours>0?line(D('Time left at 120 kW','120 kWでの残り日数'),number(hours/24,1)+D(' days',' 日')):'')+
  line(D('Lost by boiling off','蒸発で失った量'),number(t.ventH+t.ventO,1)+' kg')+
  (t.fill?line(D('Filling the ship','船に給油中'),t.fill.rover==null?D('Waiting for a rover to hold the hose','ホースを持つローバー待ち'):number(t.fill.kg)+' / '+number(t.fill.need)+' kg'):'')+
  '<div class="flex wrap parkSubmit">'+btn('make',t.on?D('Stop making propellant','燃料づくりを止める'):D('Make propellant','燃料をつくる'))+
  (t.fill?btn('fuelOff',D('Stop filling','給油をやめる')):btn('fuel',D('Fill the ship on the pad','着陸場の船に給油する'),'hot',!empty||have<need-1e-6))+'</div>'+
  '<small>'+D('A free rover drives out and holds the hose. A filled ship flies home on the next giant flight and lands here again, which makes that flight cheaper.',
   '給油中は、空いたローバーがホースを持って付き添います。給油した船は次の超大型便で飛び立ち、同じ場所に戻ります。その便は打ち上げ費用が安くなります。')+'</small>'
}
// A bank of soil across the line to the base, 40 m from the pad centre.
export function bermFor(p){
 const across=Math.abs(p.y)>=Math.abs(p.x),d=40
 const k=d/Math.max(1,Math.abs(across?p.y:p.x))
 return {x:Math.round((p.x-p.x*k)*10)/10,y:Math.round((p.y-p.y*k)*10)/10,width:across?44:14,height:across?14:44,rise:3,angle:35}
}
// Eight metres wide, two strips of the paver, from the rim to the base.
export function roadFor(p){
 const d=Math.hypot(p.x,p.y+13),from=p.r??p.width/2,length=Math.min(400,d-from-1)
 if(length<8)return null
 const u=-p.x/d,v=(-13-p.y)/d,s=from+1+length/2
 return {shape:'rect',x:Math.round((p.x+u*s)*10)/10,y:Math.round((p.y+v*s)*10)/10,length:Math.round(length),width:8,angle:Math.round(Math.atan2(v,u)*1800/Math.PI)/10,thick:'thin'}
}
export function portStatus(w,e){
 const site={x:e.x,y:e.y,tier:'giant'},q=plumeForecast(w,pose(w),site)
 const has=(kind,range)=>w.heavy?.some(t=>t.kind===kind&&t.ready&&near(t,e)<range)
 return {kg:q.kg,share:scour(w,site),holds:slabHolds(w,site),loss:Math.max(...Object.values(q.risk)),
  ship:w.landers.find(l=>near(l,e)<8),lights:has('lights',8),tower:has('tower',TOWER.range),
  depot:w.heavy?.some(t=>t.kind==='depot'&&t.ready&&t.pad.id===e.id),
  crane:w.heavy?.some(t=>t.kind==='crane'&&t.ready&&!t.fault&&near(t,cargoSpot(site))<24.9)}
}
export const yearly=w=>(w.port?.timetable||[]).reduce((n,t)=>n+(t.left&&t.kind==='cargo'?SUPPLY[t.tier].cargo*365*86400/t.period:0),0)
export function bigPort(w,{D,button}){
 const pads=bigPads(w),broken=(w.terrain?.slabs||[]).filter(e=>e.hurt).length
 let s='<p>'+D('A giant lander brings '+tonne(SUPPLY.giant.cargo)+' at once. On bare soil its engines throw '+tonne(GIANT.kg)+' of grains at 300 m/s, flat over the ground, so it needs a pad of its own.',
  '超大型の着陸船は一度に'+tonne(SUPPLY.giant.cargo)+'を運びます。舗装していない地面に降りると、'+tonne(GIANT.kg)+'の砂が秒速300 mで地面すれすれに飛ぶので、専用の着陸場が必要です。')+'</p>'
 if(!pads.length)s+='<p>'+D('No pad yet. Build a paving machine, then pave a circle 54 m across with a thick centre, 100 m or more from the base.',
  '着陸場はまだありません。舗装機をつくり、基地から100 m以上離れた所に、中央を厚くした直径54 mの円を舗装してください。')+'</p>'+button('heavy',D('Heavy equipment','重機'),'hot')
 for(const e of pads){
  const q=portStatus(w,e),mark=(ok,yes,no)=>'<li class="'+(ok?'aqua':'')+'">'+(ok?'✓ '+yes:'○ '+no)+'</li>'
  s+='<div class="portPad"><b>'+D('Pad ','着陸場 ')+e.id+'　X '+number(e.x)+'　Y '+number(e.y)+' m · '+D('⌀ ','直径 ')+number(e.width)+' m</b>'+
   (q.ship?'<br><small>'+(q.ship.fuelled?D('A filled ship is ready to leave.','給油の済んだ船が出発を待っています。'):D('A ship stands here.','船が止まっています。'))+'</small>':'')+
   '<ul class="plain">'+mark(q.holds,D('Centre is thick enough','中央の厚さは十分'),D('Centre too thin: it will break. '+number(FIRED.thick*100,1)+' cm needed','中央が薄く、着陸で割れます。厚さ'+number(FIRED.thick*100,1)+' cmが必要'))+
   mark(q.loss<.02,D('The base is safe from flying soil','飛ぶ砂から基地は安全'),D('Flying soil damages the base by up to '+number(q.loss*100)+'% per landing. Bank up soil towards the base','飛ぶ砂で、着陸のたびに基地の設備が最大'+number(q.loss*100)+'%傷みます。基地側に土手が必要'))+
   mark(q.lights,D('Pad lights','着陸灯'),D('No pad lights','着陸灯なし'))+mark(q.crane,D('A crane reaches the cargo','荷にクレーンが届く'),D('No crane near the cargo; rovers need about 200 trips','クレーンなし。ローバーだけだと約200往復'))+
   mark(q.depot,D('Propellant plant','推進剤工場'),D('No propellant plant; the ship cannot fly back','推進剤工場なし。船は帰れません'))+mark(q.tower,D('Control tower','管制塔'),D('No control tower','管制塔なし'))+'</ul>'+
   button('landing:slab-'+e.id,D('Land the next cargo here','次の補給便をここに降ろす'),'',!!q.ship&&!q.ship.fuelled)+'</div>'
 }
 if(broken)s+='<p class="red">'+D(broken+' broken pad(s). Pave them again.','割れた着陸場が'+broken+'か所あります。もう一度舗装してください。')+'</p>'
 const t=yearly(w)
 if(t)s+='<p>'+D('Booked timetable, per year · up to ','予約中の定期便で運べる量・1年あたり最大 ')+tonne(t)+'</p>'
 if(returning(w))s+='<p class="aqua">'+D('The next giant flight reuses the ship on the pad.','次の超大型便には、着陸場の船を再使用します。')+'</p>'
 return s+'<div class="flex wrap">'+button('heavy',D('Heavy equipment','重機'))+button('supply',D('Supply flight','補給便'))+'</div>'
}
