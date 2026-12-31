import {builderLabel} from './builder-berths.mjs'
import {lineQuote,stock} from './line-build.mjs'
import {routeStudy} from './mapping-works-ui.mjs'
import {stripReport} from './mapping-strip.mjs'
import {gradeLimit,boilingPoint,pipeHead} from './line-physics.mjs'
import {icon} from './icons.mjs'
import {routeBill} from './production-items.mjs'
import {inkFor,routeAt} from './line-chart.mjs'
import {gridOptions,gridInfo} from './line-grid-ui.mjs'
import {siteList} from './line-dispatch.mjs'
import {leadLabel} from './site-lead.mjs'
import {repairQuote,stripQuote} from './line-repair.mjs'

const names={road:['Sintered road','焼結舗装路'],rail:['Freight rail','貨物レール'],rope:['Ropeway','索道'],
 pipe:['Pipeline','配管'],grid:['Feeder','連系線']}
export const lineName=(kind,D)=>D(...names[kind])
const linePicture=(kind,D,o)=>{
 const {gap,battery,tension,fluid,wrap,insulated,heated,buried,overhead,ac}=o
 return icon('route:'+kind,lineName(kind,D),kind==='rail'?{gap,battery}:kind==='rope'?{tension}:
  kind==='pipe'?{fluid,wrap,insulated:!!insulated,heated,buried}:kind==='grid'?{overhead:!!overhead,ac}:undefined)
}
const reasons={
 slip:['Insufficient adhesion','粘着不足'],curve:['Curve too tight','曲率半径不足'],clearance:['Cable hits ground','索が地表に接触'],
 buckled:['Joint closes · buckling','継ぎ目が閉じ座屈'],burst:['Burst pressure exceeded','耐圧不足・破裂'],snap:['Cable breaks','索の破断'],
 frozen:['Frozen','凍結'],boiling:['Venting steam','蒸発・放出'],block:['Occupied block','閉塞待ち'],collision:['Collision','衝突'],
 head:['Insufficient pressure at crest','最高点で圧力不足'],
 clock:['Waiting for slot','定時待ち'],hopper:['Waiting for cargo','積込待ち'],link:['Computer / link down','計算機・通信停止'],
 power:['No power','停電'],empty:['Empty inlet','入口に在庫なし'],full:['Outlet full','出口満杯'],foundation:['Ground failure','地盤崩落'],
 site:['Check endpoints and obstacles','端点・障害物を確認'],switch:['Transfer blocked','積替え不可'],relay:['Contact failure','接点故障'],
 dock:['Start at the dock or a terminus','ドックまたは既設の終点から開始'],grade:['Slope or turn limit','勾配・曲率限界'],
 metal:['Missing materials','資材不足'],rover:['The site rover must be free','工事担当の採掘ローバーの手が空いていません'],builder:['Needs free builder','空き結合ロボットが必要'],
 motor:['Motor worn out','モーター摩耗'],short:['Short circuit','短絡'],break:['Open wire','断線'],charge:['Charging','充電中'],
 emptyPack:['Battery empty','電池切れ'],
 single:['Single track · two carts cannot pass','単線では台車2台がすれ違えず止まります'],
 rebuild:['Parts alone cannot fix this. Take the route up and lay it again','部品の交換では直りません。撤去して敷き直してください'],
 occupied:['Move the rover beside the cart first','先に台車のそばのローバーをどかしてください'],
 dependent:['Take up the branches first','先に枝分かれした先の路線を撤去してください'],
 loaded:['Empty the transfer bin and the line first','積替え場と路線の中身を先に空にしてください'],
 assigned:['Release the rover or crane working here first','配車とクレーンの接続を先に解除してください'],
 running:['Stop the route first','先に運転を止めてください'],busy:['Busy','作業中'],range:['Check length / input','延長・入力を確認'],furnace:['Needs furnace','焼結炉が必要']}
const status=(a,D)=>a?reasons[a]?D(...reasons[a]):a:''
const fmt=(v,n=1)=>Number(v||0).toFixed(n)
const xy=p=>fmt(p.x)+', '+fmt(p.y)
const stat=(label,v)=>'<div class="spread wrap"><small>'+label+'</small><b class="mono">'+v+'</b></div>'
const actions=s=>'<div class="flex wrap">'+s+'</div>'
function pressureRows(l,D){
 if(!l.head&&!Number.isFinite(l.points[0].z))return ''
 return ['out','in'].map(dir=>{
  const out=dir==='out',q=l.head?.[dir]||pipeHead(l,out)
  const drop=1000*(l.options.pressure-q.exit)
  const risk=q.blocked?'head':q.max>l.tube.limit+1e-10?'burst':''
  return stat((out?D('From base','基地→末端'):D('To base','末端→基地'))+D(' · drop / min / max','　圧力損失 / 最低 / 最高'),
   [drop,q.min*1000,q.max*1000].map(v=>fmt(v,2)).join(' / ')+' kPa')+
   (risk?'<small class="caution">'+status(risk,D)+'</small>':'')
 }).join('')
}
export function lineEditor(w,d,{D,ja,button,duration}){
 const {kind,points,options:o}=d
 const pick=(key,label)=>button('routePoint:'+key,label)
 const stations=(w.park?.units||[]).filter(t=>t.ready)
 const park=stations.length>4?
  '<label>'+D('Solar park ','太陽光発電所 ')+'<select id="routePark">'+stations.map(t=>
   '<option value="'+t.id+'">'+t.id+' · '+xy(t)+'</option>').join('')+'</select></label>'+pick('solarPark',D('Add point','経由点に追加')):
  stations.map(t=>pick(t.id,D('Park ','発電所 ')+t.id)).join('')
 const check=(k,title)=>'<label><input type="checkbox" name="'+k+'" '+(o[k]?'checked':'')+'> '+title+'</label>'
 const choose=(k,label,values)=>'<label>'+label+' <select name="'+k+'">'+values.map(([v,s])=>
  '<option value="'+v+'" '+(String(o[k])===String(v)?'selected':'')+'>'+s+'</option>').join('')+'</select></label>'
 const values=x=>x.map(n=>[n,n])
 let opts=''
 if(kind==='grid')opts=gridOptions(o,ja)
 if(kind==='rail')opts=choose('gap',D('Joint mm','継目 mm'),values([4,3,2,1,0]))+
  choose('mu','μ',values([.18,.1,.25]))+choose('count',D('Carts','台車'),values([1,2]))+
  check('signals',D('Relay blocks','継電器閉塞'))+check('battery',D('Pack instead of live rail','第三軌条から車載電池へ'))
 if(kind==='rope')opts=choose('tension',D('Horizontal N','水平張力 N'),values([1200,600,1800,2400]))
 if(kind==='pipe')opts=choose('fluid',D('Fluid','流体'),[['water','H₂O'],['oxygen','O₂'],['hydrogen','H₂']])+
  choose('pressure','MPa',values([.5,.01,.05,1,5,10,30]))+choose('wall',D('Wall mm','肉厚 mm'),values([.25,.1,.5,1,2]))+
  check('wrap',D('Fibre wrap','繊維巻き'))+check('insulated',D('Blanket','保温材'))+check('heated',D('Heat trace','加熱線'))+check('buried',D('Buried','埋設'))
 if(kind==='rail'||kind==='rope')opts+=check('core',D('Core memory · full loads','磁気コア・満載発車'))
 opts+=choose('trip',D('Limit per run','1往復の施工長'),[[600,D('Payload limit','積載上限')],[200,'200 m'],[100,'100 m'],[40,'40 m'],[10,'10 m']])
 const study=(w.realism?.rough||w.mapping)&&['road','rail','grid'].includes(kind)?stripReport(w,points,kind,o.mu):null
 const q=points.length>=2&&!study?.unknown?lineQuote(w,kind,points,o,study?.samples):null
 let html='<div class="spread"><h2 class="routeName">'+linePicture(kind,D,o)+lineName(kind,D)+'</h2>'+button('routeCancel','×')+'</div>'+
  '<p>'+D('Click the ground in order. The last point is the terminus.','地面を順にクリック。最後の点が終点です。')+'</p>'+
  actions(pick('dock',D('Dock','ドック'))+pick('near',D('Near ice','近い氷'))+pick('ice',D('Ice 296 m','採氷点 296 m'))+
   pick('port',D('Pad','着陸場'))+(w.fission?pick('reactor',D('Reactor','原子炉')):'')+
   w.winter.towers.filter(t=>t.ready).map(t=>pick(t.id,D('Tower ','塔 ')+t.id)).join('')+
   park+
   w.lines.filter(a=>a.ready&&a.hopper).map(a=>pick('stop'+a.id,'↳ #'+a.id)).join('')+
   (kind==='grid'?(w.yards||[]).filter(y=>!y.tip).map(y=>pick('yard'+y.id,D('Separate frame ','離れたフレーム ')+y.id)).join(''):''))+
  '<div class="routeXY"><input type="number" step=".1" aria-label="X" id="routeX" placeholder="X">'+
  '<input type="number" step=".1" aria-label="Y" id="routeY" placeholder="Y">'+pick('coords','＋')+
  button('routeUndo','↶','',!points.length,D('Remove last','末尾を削除'))+'</div>'+
  '<small class="mono">'+points.map(xy).join(' → ')+'</small><div class="routeOpts">'+opts+'</div>'
 if(study)html+=routeStudy(w,d,study,{D,button})
 if(q?.length){
  html+='<hr>'+stat(D('Length / max grade','延長 / 最大勾配'),fmt(q.length)+' m · '+(w.terrain.estimated&&!study?'?':fmt(q.grade*100)+'%'))+
   stat(D('Payload / trips','総質量 / 運搬'),fmt(q.kg)+' kg · '+q.trips+D(' trips',' 往復'))+
   stat(D('Nominal time','工期の目安'),duration(q.seconds))+
   (q.joules?stat(D('Firing','焼結'),fmt(q.joules/3.6e6,2)+' kWh'):'')
  if(kind==='rail'||kind==='road')html+=stat(D('Limit / radius','勾配限界 / 曲率半径'),fmt(100*(q.joint?gradeLimit(q.options.mu):.2))+'% · '+(q.radius>=1e5?'∞':fmt(q.radius))+' m')
  if(q.joint)html+=stat('ΔL · 250 K',fmt(q.joint.mm,2)+' mm')+'<small>'+D('Bare third rail can short under charged dust.','裸の第三軌条は帯電砂で短絡します。')+'</small>'
  if(q.tube)html+=stat(D('Required / limit','送出端の必要厚 / 耐圧'),fmt(q.tube.required,3)+' mm · '+fmt(q.tube.limit)+' MPa')+pressureRows(q,D)
  if(q.tube&&q.options.fluid==='water')html+=stat(D('Freeze / boil at inlet','送出端の凝固点 / 沸点'),'273.15 K / '+
   (q.options.pressure>=22.064?'—':fmt(boilingPoint(q.options.pressure))+' K'))
  if(kind==='rope')html+=stat(D('Peak tension / sag','最大張力 / 垂れ'),fmt(Math.max(...q.spans.map(a=>a.tension)),0)+' N · '+fmt(Math.max(...q.spans.map(a=>a.sag)),2)+' m')
  if(kind==='grid')html+=gridInfo(w,q,ja)
  html+=routeBill(w,q,stock,n=>fmt(n,2),{D,button,ja})+
   '<small>'+D('Need / stock · ','必要量 / 在庫　')+leadLabel(w,D)+D(' + builder ','＋結合ロボット ')+(q.builder==null?'—':builderLabel(q.builder))+'</small>'
 }
 if(q?.err||q?.warn)html+='<div class="caution">'+[q.err,q.warn].filter(Boolean).map(a=>status(a,D)).join(' · ')+'</div>'
 if(w.terrain.estimated)html+='<small>'+D('Unsampled terrain. Checked on receipt.','未観測の地形は平面で概算。指示到着時に再判定。')+'</small>'
 html+=actions(button('routeLay',D('Lay route','敷設を指示'),'hot',!q||!!q.err)+button('fleet',D('Fleet','機体')))
 return {html,preview:q?.points?.length?q:{waypoints:points}}
}

import {blockedWork} from './route-report.mjs'
export function lineStatus(w,l,{D,ja,button},bus){
 const rate=l.delivered*3600/Math.max(1,w.t-l.commissioned),unit=l.grid?' kWh':' kg'
 const why=status(l.fault||l.blocked,D)
 let html=stat('#'+l.id+' · '+xy(l.points.at(-1)),fmt(l.built)+' / '+fmt(l.length)+' m')
 if(!l.ready){
  const j=l.paused||w.lineWork
  if(!l.paused&&j?.id===l.id)html+=blockedWork(w,D,button)
  if(l.strip)return html+stat(D('Work','施工'),l.paused?D('Paused','中断中'):j?.phase==='recall'?D('Returning','撤収中'):D('Taking up · trip ','撤去中・運搬 ')+(j?.trip||0))+
   stat(D('Returned to dock','ドックに回収済み'),fmt(j?.stored)+' / '+fmt(l.kg)+' kg')
  return html+stat(D('Work','施工'),l.paused?D('Paused','中断中'):j?.phase==='recall'?D('Returning','撤収中'):
   j?.phase==='print'?D('Firing','焼結中')+' '+fmt(j.left/1e6)+' MJ':
   D('Trip ','運搬 ')+(j?.trip||0)+' / '+l.trips)+stat(D('At dock / installed','ドック / 据付済み'),fmt(j?.stored)+' / '+fmt(j?.installed)+' kg')
 }
 if(l.grid)return html+gridInfo(w,l,ja,bus)
 if(why)html+='<small class="caution">'+why+'</small>'
 if(l.kind==='road')return html+stat(D('Firing','焼結'),fmt(l.sinterKwh,2)+' kWh')
 html+=stat(D('Delivered / mean','搬入 / 平均'),fmt(l.delivered,2)+unit+' · '+fmt(rate,2)+unit+'/h')+
  stat(D('Power used / heat','消費電力積算 / 排熱'),fmt(l.energy,3)+' / '+fmt(l.heat,3)+' kWh')
 if(l.hopper){
  html+=stat(D('Transfer bin / sites','積替 / 採掘点'),fmt(l.hopper.kg)+' kg · '+siteList(w,l).length)+
   l.carts.map((c,i)=>stat(icon(l.kind==='rope'?'route:gondola':'route:cart',D('Cart','台車'),{battery:l.options.battery})+
    D('Cart ','台車 ')+(i+1)+(c.dir>0?' →':' ←'),fmt(c.s)+' m · '+fmt(c.load)+' kg'+
    (l.options.battery?' · '+fmt(c.kwh,2)+' kWh':''))).join('')
  if(l.queue)html+='<small class="caution">'+(l.queue==='site'?D('Survey another patch','次の採掘点を指定'):D('Transfer bin full','積替え場満杯'))+'</small>'
 }else html+=pressureRows(l,D)+stat('K',fmt(Math.min(...l.temperatures))+' – '+fmt(Math.max(...l.temperatures)))+
  stat(D('Line / remote header','管内 / 末端槽'),fmt(l.transit,4)+' / '+fmt(l.tank,4)+' kg')+
  stat(D('Leaks / vapour','漏れ / 蒸発'),fmt(l.leaked,6)+' / '+fmt(l.vented,4)+' kg')+
  (l.options.fluid==='water'?stat(D('Ice sublimated','凍結後の昇華'),fmt((l.sublimed||0)*1e6,3)+' mg'):'')
 return html
}
// Repairs and removal are orders to the same crew that lays routes.
function upkeep(w,l,ui){
 const {D,button,ja}=ui
 if(!l.ready)return ''
 const order=(k,label,q,main='')=>button('dispatchLine:'+l.id+':'+k+':0',label,main,!!q.err)
 const why=q=>q.err?' <small class="caution">'+status(q.err,D)+'</small>':''
 const crew=leadLabel(w,D)+D(' + builder','＋結合ロボット')
 let html=''
 if(w.lineWork?.replace&&w.lineWork.id===l.id){
  if(l.grid)return ''
  const back=w.lineWork.phase==='return'
  return '<div>'+D('Repair · ','修理 ・ ')+(back?D('Returning','帰還中'):w.lineWork.phase==='print'?D('Firing','焼結中'):crew+D(' at work','が作業中'))+'</div>'+
   (back?'':actions(button('dispatchLine:'+l.id+':recall:0',D('Recall and cancel','撤収して取消'))))
 }
 if(l.fault){
  const q=repairQuote(w,l)
  html+=q.err==='rebuild'?why(q):'<small>'+D('Repair by ','修理の担当　')+crew+'</small>'+
   (Object.keys(q.parts).length?routeBill(w,q,stock,n=>fmt(n,2),{D,button,ja}):'')+
   actions(order('repair',D('Repair','修理する'),q,'hot')+why(q))
 }
 const idle=l.fault||(l.grid?l.grid.mode!=='connect':l.mode==='off')
 if(idle){
  const q=stripQuote(w,l)
  html+=actions(order('strip',D('Take up and recover parts','撤去して部品を回収'),q)+why(q))+
   '<small>'+fmt(q.kg)+' kg · '+q.trips+D(' trips by ',' 往復　')+crew+
   (q.lost?D('. Soil or water left inside is lost.','　中に残った砂や水は失われます。'):'')+'</small>'
 }
 return html
}
function controls(w,l,{D,button}){
 const set=(k,v,label,on,off=false)=>button('dispatchLine:'+l.id+':'+k+':'+v,label,on?'sel':'',off)
 if(!l.ready)return l.paused?set('resume',0,D('Resume laying','敷設を再開'),false):
  set('recall',0,D('Recall and pause','撤収して中断'),false,['print','recall'].includes(w.lineWork?.phase))
 if(!l.drive)return ''
 const mode=(k,label,off)=>set('mode',k,label,l.mode===k,off)
 let h=mode('off',D('Stop','停止'))
 if(l.hopper){
  const i=w.rovers.findIndex(r=>r.haul===l.id)
  h+=mode('timed',D('Timed','定時'))+mode('full',D('Full · core','満載・コア'),!l.options.core)+mode('optimize',D('Rack + link','最適化・通信'),!w.equipment.rack)
  h+=[60,300,900].map(s=>set('period',s,s/60+D(' min','分'),s===(l.period||300))).join('')
  if(l.options.signals)h+=set('signals',!!l.bypass,D('Blocks','閉塞'),!l.bypass)
  if(l.parent)h+=set('switch',!!l.disconnected,D('Switch to ','分岐接続 #')+l.parent,!l.disconnected)
  h+=set('survey',0,D('Survey soil','砂を探す'))+set('ice',0,D('Survey ice','採氷点を探す'))+
   (i<0?w.rovers.map((r,j)=>set('collect',j,D('Assign ','配車 ')+(j+1),false,!!r.service)).join(''):set('collect',-1,D('Release ','配車解除 ')+(i+1),true))
  return actions(h)+'<small>'+D('Choose a deposit and a mining rover. A core card enables full loads. Optimization needs a powered rack and Earth contact.',
   '採掘点を探し、採掘ローバーを配車。満載運行には磁気コア、最適化には給電中の計算機と地球回線が必要です。')+'</small>'
 }
 h+=mode('out',D('From base','基地→末端'))+mode('in',D('To base','末端→基地'))
 if(l.options.fluid==='water')h+=mode('rfc',D('To fuel cell','燃料電池へ'),!w.equipment.rfc)
 if(l.options.heated)h+=mode('heat',D('Preheat','予熱'))+set('heater',l.heater===false,D('Trace','加熱線'),l.heater!==false)
 return actions(h)+'<small>'+D('Return water can be melted from ice in a transfer bin within 2 m.','末端から2 m以内の積替え場に氷があれば、復路の水を融解。')+'</small>'
}
function routeMap(w,D){
 const points=w.lines.flatMap(l=>l.corners||l.points)
 const xs=points.map(p=>p.x),ys=points.map(p=>p.y)
 const left=Math.min(...xs),right=Math.max(...xs),north=Math.max(...ys),south=Math.min(...ys)
 const scale=Math.min(405/Math.max(1,right-left),194/Math.max(1,north-south))
 const X=p=>249+(p.x-(left+right)/2)*scale,Y=p=>130-(p.y-(north+south)/2)*scale
 const dot=(p,r,col)=>'<circle cx="'+X(p)+'" cy="'+Y(p)+'" r="'+r+'" fill="'+col+'" stroke="#101c29" stroke-width="1.5"/>'
 const label=(x,y,t,col='#b1c7db')=>'<text x="'+x+'" y="'+y+'" fill="'+col+'">'+t+'</text>'
 const paths=[],icons=[],legend=[]
 const unit=10**Math.floor(Math.log10(110/scale))
 const bar=unit*scale
 let y=42
 for(const l of w.lines){
  const color=inkFor(l),k='data-key="locate:line:'+l.id+'"',p=l.corners||l.points
  const path=p.map(a=>fmt(X(a))+','+fmt(Y(a))).join(' ')
  paths.push('<g '+k+'><polyline fill="none" points="'+path+'" stroke="'+color+'" stroke-width="3" '+
   (l.ready?'':'stroke-dasharray="5 4"')+'/><polyline fill="none" points="'+path+'" stroke="transparent" stroke-width="12"/></g>')
  const tip=p.at(-1)
  const together=w.lines.filter(b=>Math.hypot(X(b.points.at(-1))-X(tip),Y(b.points.at(-1))-Y(tip))<24)
  const index=together.indexOf(l)
  icons.push('<g '+k+'>'+dot(tip,5,color)+label(X(tip)+(l.kind==='road'?-24:8),Y(tip)+4+17*index,'#'+l.id,color)+'</g>')
  for(const c of l.carts)icons.push(dot(routeAt(p,c.s),5,'#fff'))
  legend.push('<g '+k+'><path d="M528 '+y+'h24" stroke="'+color+'" stroke-width="3"/>'+
   label(561,y+4,lineName(l.kind,D)+'  #'+l.id,color)+label(699,y+4,fmt(l.length)+' m')+
   label(561,y+21,l.fault?status(l.fault,D):!l.ready?fmt(l.built)+' m':l.grid?fmt(l.delivered,3)+' kWh':
    l.hopper||l.tube?fmt(l.delivered,2)+' kg  '+status(l.blocked,D):D('Paved','舗装済み'))+'</g>')
  y+=46
 }
 const h=Math.max(270,y)
 for(const r of w.rovers)if(X(r)>9&&X(r)<485&&Y(r)>12&&Y(r)<239)icons.push(dot(r,4,'#72e1db'))
 return '<svg class="lineMap" viewBox="0 0 816 '+h+'" role="img" aria-label="'+D('Logistics map','物流の地図')+'">'+
  '<defs><pattern id="lineGrid" patternUnits="userSpaceOnUse" width="32" height="32"><path d="M0 32V0H32" stroke="#314251" fill="none"/></pattern></defs>'+
  '<rect width="504" height="270" fill="url(#lineGrid)"/><path d="M504 0V270" stroke="#304858"/>'+
  label(15,22,'↑ N')+label(52,22,D('Logistics map','物流の地図'))+paths.join('')+icons.join('')+
  '<path d="M18 247v5h'+bar+'v-5" fill="none" stroke="white"/>'+label(24+bar,254,unit+' m')+
  label(275,253,D('● Mining rover','● 採掘ローバー'),'#72e1db')+label(401,253,D('● Cart','● 台車'),'white')+
  label(528,19,D('Routes · select to locate','区間を選択して移動'))+legend.join('')+'</svg>'
}
export function network(w,ui,dispatch=false,bus){
 const {button,D}=ui
 if(!w.lines?.length)return ''
 const total=w.haulDay.filter(a=>w.t-a.t<=86400).reduce((m,a)=>m+a.kg,0)
 return '<h3>'+D('Routes · soil in 24 h','輸送区間・24時間の砂')+'　'+fmt(total)+' / 1,000 kg</h3>'+
  (dispatch?routeMap(w,D):'')+'<div class="fleetRows">'+
  w.lines.map(l=>'<article style="border-left:3px solid '+inkFor(l)+'"><div class="spread"><b class="routeName">'+linePicture(l.kind,D,l.options)+lineName(l.kind,D)+'</b>'+
   button('locate:line:'+l.id,D('Locate','位置へ'))+'</div>'+lineStatus(w,l,ui,bus)+(dispatch?controls(w,l,ui)+upkeep(w,l,ui):'')+'</article>').join('')+
  '</div>'+actions(button(dispatch?'category:logistics':'fleet',dispatch?D('Extend routes','物流設備を建設'):D('Dispatch','配車へ'))+button('schedule',D('Shifts','時間割')))
}
export function lineFocus(l){
 if(!l?.points?.length)return null
 const p=routeAt(l.points,l.carts[0]?.s??l.built*.5)
 p.z+=l.kind==='rope'?3:l.options?.overhead?1.5:.25
 return p
}

