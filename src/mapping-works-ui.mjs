import {stripReport,alternative} from './mapping-strip.mjs'
import {feedPlan} from './mapping-feed.mjs'
import {ICE_BASIN} from './terrain.mjs'

const demo=[{x:12,y:1},{x:32,y:1}]
// Start outside the unloading berth, inside the 15 m base charging area.
const ice=[{x:10,y:-10},ICE_BASIN]
const fmt=x=>Number(x.toFixed(2))
const watts=x=>x>0&&x<.0001?fmt(1e6*x)+' mW':fmt(1000*x)+' W'
const methods=['surface','poles','buried']
const names={
 surface:['Surface','地表'],poles:['On poles','電柱'],buried:['Buried','埋設'],
 traffic:['Crossing traffic','通過待ち'],shadow:['No line of sight','見通しなし'],
 power:['Power unavailable','電力不足'],route:['Slope or rock ahead','前方に急坂か岩'],
 drill:['Drilling','穴掘り'],lay:['Laying','敷設中'],reload:['Restocking','補給へ'],
 out:['Returning to site','現場へ移動中'],return:['Returning to base','基地へ帰還中']
}
const name=(key,D)=>names[key]?D(...names[key]):''
const action=(key,label,off=false)=>'<button type="button" data-map="works:'+key+'"'+(off?' disabled':'')+'>'+label+'</button>'
const controls=html=>'<div class="gmControls">'+html+'</div>'
function bill(w,points,D,make){
 const plan=feedPlan(points,'poles')
 if(!plan||Math.hypot(points[0].x,points[0].y)>15)return '<small>'+D('Start within 15 m of base. Cart capacity is 1 km.','始点は基地から 15 m 以内。電線の車は 1 km まで運べます。')+'</small>'
 const reason=plan.length>120?D('Poles can relay service calls along this route.','120 m を超えるので、整備要請を中継できる電柱を推奨します。'):
  D('For a quick connection, use a surface cable. Poles also monitor the ground.','急ぐ場合は地表、地面の見張りを兼ねる場合は電柱を推奨します。')
 return '<small>'+reason+'<br>'+D('Cable cart + ','電線の車と ')+plan.parts.surveyWire+D(' reels. Choose a method to start.',' 巻。敷き方を選ぶと工事を始めます。')+'</small>'+
  controls(methods.map(key=>{
   const q=feedPlan(points,key)
   const missing=Object.entries(q.parts).some(([k,n])=>!(w.equipment[k]>=n))
   const info=key==='poles'?q.poles.length+D(' posts',' 本'):key==='buried'?fmt(q.soil)+' kg':''
   return make(key,[name(key,D),info,fmt(q.seconds/3600)+' h',missing?D('Needs cargo','機材不足'):''].filter(Boolean).join(' · '),missing)
  }).join(''))
}
export function routeStudy(w,d,q,{D,button}){
 const {points,kind,options}=d
 let text=D('Surveyed / unknown','測量済み ／ 未測量')+'　'+fmt(q.known)+' / '+fmt(q.unknown)+' m'
 if(q.unknown)text+='<small>'+D('Survey the full width to estimate grade, rocks and earthworks.','幅全体を測ると最大勾配・岩・土量が分かります。')+'</small>'
 else{
  text+='<small>'+D('Steepest ','最大勾配 ')+fmt(q.grade*100)+' % · '+q.rocks+D(' rocks',' 個の岩')+
   '<br>'+D('Cut / fill ','切土 ／ 盛土 ')+fmt(q.cut)+' / '+fmt(q.fill)+' kg</small>'
  const bend=alternative(w,points,kind,options.mu)
  if(bend)text+=button('routeStudy:bend',D('Use detour','迂回案を採用')+' · '+bend.report.rocks+D(' rocks',' 個の岩')+' · '+fmt(bend.report.cut)+' kg')
  if(kind!=='grid'&&q.work.length){
   const i=q.work.reduce((a,p,j)=>p.cut>q.work[a].cut?j:a,0),p=q.work[i]
   if(p.cut)text+=button('routeStudy:grade:'+i,D('Review largest cut','最大の切土を整地画面で確認')+' · '+fmt(p.cut)+' kg')
  }
  if(kind==='grid')text+=q.obstructed||q.grade>q.limit?'<small>'+D('A rock or slope blocks the cart. Revise the route.','岩か急坂で電線の車が通れません。道筋を修正してください。')+'</small>':
   bill(w,points,D,(k,s,off)=>button('routeStudy:'+k,s,'',off))
 }
 return '<div class="gmStudy">'+text+button('routeStudy:strip',D('Survey this route · 20 m wide','この道筋を測る・幅 20 m'))+'</div>'
}
export function worksOrder(token,w){
 const [,op,key,value]=token.split(':'),id=+key
 if(op==='strip')return {do:op,points:key==='ice'?ice:demo}
 if(op==='feed')return {do:op,points:w.mapping.areas.find(a=>a.id===id)?.strip,method:value}
 if(op==='cut')return {do:op,id,index:+value}
 return {do:op,id}
}
export function worksPanel(w,D,trial,button){
 const m=w.mapping
 if(!m)return ''
 const strips=m.areas.filter(a=>a.strip)
 let html='<details data-section="gmGrid"><summary>'+D('Routes and power','道路・線路・送電')+'</summary>'+
  '<small>'+D('Survey a 20 m strip, review it, then approve construction. A broken line calls for service.',
  '幅 20 m を測り、道筋を確認してから工事を指示します。断線時は整備を呼びます。')+'</small>'+
  controls((trial?action('strip:demo',D('Survey the east test line · 20 m','東の試験区間を測る・20 m')):'')+
   action('strip:ice',D('Survey from base to ice','基地から氷まで測る'))+
   button('route:grid',D('Choose a route','道筋を指定')))
 for(const a of strips){
  const q=stripReport(w,a.strip,'grid')
  html+='<div class="gmUnit"><b>'+D('Route ','道筋 ')+a.id+' · '+fmt(q.length)+' m</b><small>'+
   (q.unknown?D('Unknown ','未測量 ')+fmt(q.unknown)+' m':D('Maximum grade ','最大勾配 ')+fmt(100*q.grade)+' % · '+q.rocks+D(' rocks',' 個の岩'))+'</small>'
  if(a.t==null){
   const stopped=m.worms.find(t=>t.area===a.id&&t.why==='radio')
   html+='<small>'+(stopped?D('Radio shadow. Place a tower on surveyed ground to resume.','電波が途切れました。測った場所に中継塔を置くと再開できます。'):
    D('Both passes must finish before construction.','往復の測量後に敷き方を選べます。'))+'</small>'
   if(stopped&&stopped.task==='survey')html+=action('bypass:'+stopped.id,D('Back up and try a detour','少し下がって電波の陰を迂回'))
  }else if(q.unknown)html+='<small>'+D('There are gaps. Survey the missing section or change the route.','測り残しがあります。足りない区間を測るか、道筋を修正してください。')+'</small>'
  else if(q.obstructed)html+='<small>'+D('A rock blocks the cable cart. Revise the route.','電線の車が岩を越えられません。道筋を修正してください。')+'</small>'
  else html+=(q.grade<=q.limit?bill(w,a.strip,D,(key,s,off)=>action('feed:'+a.id+':'+key,s,off)):
   '<small>'+D('Over 12°. Review a detour.','12 度を超えます。道筋を見直してください。')+'</small>')
  html+=controls(button('routeReuse:road:'+a.id,D('Road estimate','道路の下調べ'))+
   button('routeReuse:rail:'+a.id,D('Rail estimate','線路の下調べ'))+
   button('routeReuse:grid:'+a.id,D('Revise route','道筋を修正')))+'</div>'
 }
 for(const f of m.feeds||[]){
  const state=f.open?D('Open circuit','断線'):!f.on?D('Off','停止中'):!f.ready?name(f.rig.phase,D):
   !f.sent?D('No power','無給電'):D('Connected','接続済み')
  const robot=m.tenders?.find(t=>t.job?.id===f.id)
  const link=f.through?D('Link up','通信あり'):D('Link down','通信断')
  const why=f.open?(robot?D('Service dispatched','整備出動中'):!f.auto?D('Monitoring paused','自動整備停止中'):
   !f.call?D('Waiting for radio contact','通信待ち'):!m.tenders?.length?D('No service robot','整備車なし'):
   !m.tenders.some(t=>t.parts+w.spares>=2)?D('Waiting for 2 kg of spares','部品 2 kg 待ち'):D('Service requested','整備要請中')):name(f.why,D)
  html+='<div class="gmUnit" data-section="gmUnit'+f.id+'"><b>#'+f.id+' · '+name(f.method,D)+' · '+state+'</b><small>'+
   fmt(f.built)+' / '+fmt(f.length)+' m · '+f.posts.length+D(' poles',' 本')+' · '+fmt(f.dug)+' kg<br>'+
   D('Received / loss ','受電 ／ 損失 ')+watts(f.net)+' / '+watts(f.loss)+' · '+fmt(f.delivered)+' kWh<br>'+
   (f.ready?link+(f.posts.length?' · '+D('Lowest reserve ','予備電池の最低値 ')+fmt(Math.min(...f.posts.map(p=>p.wh)))+' Wh':'')+'<br>':'')+
   (f.open?D('Fault at ','断線地点 ')+Math.round(f.fault.x)+', '+Math.round(f.fault.y)+' m · '+D('Neighbours ','通信可能な隣局 ')+(f.margin||0)+'<br>':'')+
   D('Repairs ','修理 ')+f.repairs+D('',' 回')+'　'+why+'</small>'+
   controls(button('surveyView:feed:'+f.id,D('View in 3D','立体で見る'))+
   action('switch:'+f.id,f.on?D('Switch off','停止'):D('Resume','再開'))+
   action('monitor:'+f.id,f.auto?D('Pause service','自動整備を止める'):D('Enable service','自動整備を再開'))+
   (trial&&f.ready&&!f.open?action('cut:'+f.id+':'+Math.floor(f.posts.length/2),D('Simulate a break','試しに断線させる')):''))+'</div>'
 }
 const l=m.laser
 html+='<h3>'+D('Laser backup','予備のレーザー送電')+'</h3><small>'+
  D('Select a receiver. A clear path is required. Wired power has priority.','受電先を選びます。遮られると停止し、電線の復旧後は電線を優先します。')+
  (l?.on?'<br>#'+l.id+' · '+watts(l.input||0)+' → '+watts(l.net||0)+' '+(l.why?name(l.why,D):
    !l.input?D('Standby','待機中'):D('Receiver heat ','受光器の発熱 ')+watts(3*l.net)):'')+'</small>'+
  controls([...m.worms,...m.pillars].map(t=>action('beam:'+t.id,(t.cars?D('Train','ミミズ'):D('Tower','塔'))+' #'+t.id,!l&&!(w.equipment.beamKit>0))).join('')+
   (l?.on?action('beam:0',D('Stop laser','レーザーを停止')):''))+'</details>'
 const making=m.tenders?.some(t=>t.fabricate)
 return html+'<details data-section="gmBuild"><summary>'+D('Build a survey car on the Moon','月で測量車を作る')+'</summary><small>'+
  D('At base the service arm uses 3 kg of plate and one imported drive kit. Allow 30 min.','基地の整備車が金属板 3 kg と地球製の駆動部 1 組を使って 30 分で組み立てます。')+
  '<br>'+D('Plate / kits ','金属板 ／ 駆動部 ')+fmt(w.metal?.stock.plate||0)+' kg / '+(w.equipment.carDrive||0)+'</small>'+
  action('assemble',making?D('Assembling','組立中'):D('Assemble one car','1 台作る'),making||!(w.equipment.carDrive>=1&&w.metal?.stock.plate>=3))+'</details>'
}
