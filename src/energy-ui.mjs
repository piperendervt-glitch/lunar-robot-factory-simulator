import {builderLabel} from './builder-berths.mjs'
import {future,outlook,suggestedBuilder} from './sim.mjs'
import {specs,rates,rule} from './power.mjs'
import {yardLine} from './yards.mjs'
import {powerHistory} from './production-ui.mjs'
import {measuredBus,curtailed,num,powerChange,loadLabel,switchState} from './energy.mjs'
export {powerChange,loadLabel,circuitPreview} from './energy.mjs'

export function switchPower(w,kind,D){
 const after=kind==='assembly'?{...w,assembly:!w.assembly}:switchState(w,kind,true)
 return powerChange(rates(w),after,D)
}

const stateName={
 absent:['No bank installed','蓄電池なし'],steady:['No net change','収支均衡'],
 empty:['Empty','空'],full:['Full','満充電'],charge:['Full in ','満充電まで '],discharge:['Empty in ','空になるまで ']
}
function eta(clock,D){
 const hours=clock.hours
 return D(...stateName[clock.state])+(hours==null?'':hours<.001?'< 0.001 h':num(hours)+' h')
}
const sourceNames={
 onboard:['Onboard generator','船内発電機'],service:['Service array','船内用太陽電池'],array:['Deck array','機体パネル'],
 solar:['Tracking array','追尾式パネル'],film:['Solar film','薄膜太陽電池'],reactor:['Fission unit','小型核分裂電源'],
 fission:['Remote reactor','遠隔原子炉'],pv:['Lunar PV','月で作った太陽電池'],tower:['Ridge PV','発電塔'],rfc:['Fuel cell','燃料電池'],
 nuclear:['Fission reactor','核分裂炉'],fusion:['Fusion plant (hypothesis)','核融合の発電炉（仮説）'],
 yard:['Separate frame','離れたフレーム'],park:['Solar park','太陽光発電所']
}
function pathName(w,r,src,D){
 const dark=D('Isolated','切離'),remote=src.kind==='fission',park=src.kind==='park',tower=src.kind==='tower'||park
 if(src.kind==='yard'){
  const l=yardLine(w,{id:src.id})
  return D('Feeder #','連系線 #')+l.id+' · '+num(r.feeders[l.id].amps)+' A'
 }
 if(src.kind==='fusion')return w.lunarOnly?dark:src.kw?'AC 3 kV · 1 km':D('Offline','停止')
 if(src.kind==='nuclear'){
  const t=w.heavy.find(t=>t.id===src.id)
  return w.lunarOnly?dark:t.core==='on'?'AC 3 kV · 1 km':t.core==='starting'?D('Starting ','起動中 ')+Math.floor(100*t.start)+'%':D('Offline','停止')
 }
 if(w.lunarOnly&&!['pv','tower','rfc'].includes(src.kind)&&!(park&&w.park.units.find(t=>t.id===src.id)?.cell==='moon'))return dark
 if(park&&rule(w,'tower'+src.id).when==='off')return dark
 if(['reactor','onboard'].includes(src.kind)&&w.onboardOff)return D('Offline','停止')
 if(remote&&!w.fission?.ready)return D('Not installed','未設置')
 if(remote&&!w.fission.running)return D('Offline','停止')
 if(!remote&&!tower)return D('Direct','直結')
 const l=w.lines?.find(l=>l.ready&&l.kind==='grid'&&l.source===(remote?'fission':src.id))
 if(!l||l.grid.mode==='bypass'&&!l.grid.burned)return D('Dedicated pair','専用線')+(park?' · 2 kV':'')
 const g=l.grid,q=r.feeders[l.id]
 const broken=g.burned||l.fault==='break'||l.fault==='short'
 const state=broken?D('Fault','故障'):g.mode==='open'||!q.coil.enabled||g.relay&&!g.relay.closed?dark:
  (l.options.ac?'AC ':'DC ')+g.volt+' V'
 return D('Feeder #','連系線 #')+l.id+' · '+state
}

function wiring(w,m,D,label,guided){
 const node=(title,detail,value)=>'<div class="energy-node"><span>'+title+'<small>'+detail+'</small></span><b>'+num(value)+' kW</b></div>'
 const supply=m.sources.map(src=>node(D(...sourceNames[src.kind])+(src.id==null?'':' #'+src.id),
  pathName(w,m.r,src,D),src.kw)).join('')
 const rank=D(['Low','Normal','High'],['低','標準','高'])
 const demand=m.loads.filter(l=>!guided||l.kw||l.kind==='furnace').map(l=>{
  const vehicle=l.kind==='rover'?m.vehicles[+l.id.slice(5)]:null
  const status=!l.enabled?D('Off','停止'):vehicle?.mode==='pack'?D('On battery','車載電池'):
   !l.kw?D('Idle','待機'):l.fraction<1?D('Limited ','制限 ')+Math.floor(l.fraction*100)+'%':
   D('Priority ','優先度')+rank[l.rank]
  const charger=vehicle?.mode==='charge'?D(' · charger ','・充電器 ')+num(vehicle.input)+' kW':''
  return node(label(l),status+charger,l.used)
 }).join('')
 const packs=m.vehicles.map(v=>{
  const name=label(v.circuit)
  const path=v.bus>0?D('Base power via dock ','ドックで基地から給電 ')+num(v.bus)+' kW':
   v.transfer>0?D('On-site charging by rover ','現地充電 ・ 採掘ローバー ')+String(v.donor+1).padStart(2,'0')+D('',' から'):
   v.mode==='pack'?D('Onboard power','車載電源'):D('Docked · no base draw','ドックに停車中・基地からの受電なし')
  const net=v.stored>=v.capacity&&v.net>0?0:v.net
  return '<div>'+name+'　'+path+'<small>'+D('Battery ','車載電池 ')+num(v.stored)+' / '+v.capacity+' kWh　'+
   D('Solar ','発電 ')+Math.round(v.solar)+' W　'+
   (net?(net>0?D('Charging ','充電 '):D('Discharge ','放電 '))+num(Math.abs(net))+' kW　':'')+eta(v.clock,D)+'</small></div>'
 }).join('')
 return '<h3>'+D('Power connections · net at the bus','配線図・基地に届く電力')+'</h3>'+
  '<div class="energy-wiring"><div><strong>'+D('Sources','発電源')+'</strong><div>'+supply+'</div></div>'+
  '<b>'+D('Base bus','基地母線')+(m.r.cap?' ↔ '+D('Storage','蓄電池'):'')+'</b>'+
  '<div><strong>'+D('Loads · largest first','消費する設備・多い順')+'</strong><div>'+demand+'</div></div></div>'+
  (!guided&&packs?'<div class="energy-packs">'+packs+'<small>'+
   D('Rovers use onboard batteries and solar panels. The hopper dock can supply base power.',
    'ローバーは車載電池と搭載した太陽電池で動きます。ホッパー前のドックでは基地の電気を使えます。')+'</small></div>':'')
}

function chart(series,now,forecast,D){
 const past=[...powerHistory(series,now.t),now],ahead=[now,...forecast]
 const plot=(unit,keys)=>{
  const peak=[...past,...ahead].reduce((p,v)=>Math.max(p,...keys.map(([k])=>v[k])),0)
  const draw=(points,key,actual)=>'<path class="energy-'+key+'" vector-effect="non-scaling-stroke" d="'+points.map((p,i)=>{
   const move=!i||actual&&p.t-points[i-1].t>600
   const x=(p.t-now.t)/86400*500+500,y=96-92*(peak?p[key]/peak:0)
   return (move?'M':'L')+x.toFixed(2)+' '+y.toFixed(2)
  }).join('')+'"/>'
  const legend=keys.map(([key,title])=>'<span class="energy-'+key+'">'+title+'</span>').join('')
  return '<div class="energy-legend">'+legend+'<small>0 – '+num(peak)+' '+unit+'</small></div>'+
   '<svg viewBox="0 0 1000 100" preserveAspectRatio="none" role="img" aria-label="'+keys.map(k=>k[1]).join(' / ')+' '+unit+'">'+
   '<rect x="500" width="500" height="100" fill="#ffbe4210"/>'+
   '<path d="M0 50H1000M250 0V100M750 0V100" stroke="#ffffff30"/><path d="M500 0V100" stroke="#ffffffa0" stroke-width="3"/>'+
   keys.map(([k])=>draw(past,k,true)+draw(ahead,k,false)).join('')+'</svg>'
 }
 return '<div class="energy-chart">'+plot('kW',[['gen',D('Generation','発電')],['used',D('Consumption','実消費')]])+
  plot('kWh',[['store',D('Stored energy','蓄電')]])+
  '<div class="energy-axis"><span>'+D('Past 24 h','過去 24 h')+'</span><b>'+D('Now','現在')+'</b><span>'+D('Next 24 h','予測 24 h')+'</span></div>'+
  '<small>'+D('This session only. Gaps mark missing reports.','過去は今回の記録のみ。空白は未観測。')+'</small></div>'
}

function liveLoads(m,D,label,guided){
 // Keep every active load in the totals. A cold furnace still has a row
 // during training so its user can tell that it is drawing nothing.
 const row=(name,kw,focus)=>'<div'+(focus?' class="energy-focus"':'')+'><span>'+name+'</span><b>'+num(kw)+' kW</b></div>'
 const park=m.sources.reduce((kw,s)=>kw+(s.kind==='park'?s.kw:0),0)
 const sources=(park?row(D(...sourceNames.park),park):'')+
  m.sources.filter(s=>s.kw>0&&s.kind!=='park').map(s=>row(D(...sourceNames[s.kind])+(s.id==null?'':' #'+s.id),s.kw)).join('')
 const loads=m.loads.filter(l=>l.kw>0||guided&&l.kind==='furnace').map(l=>row(label(l),l.used,guided&&l.kind==='furnace')).join('')
 return '<div class="energy-live"><div><h3>'+D('Supplying power','発電中')+'</h3>'+(sources||D('No output','発電なし'))+'</div>'+
  '<div><h3>'+D('Using power','消費する設備')+'</h3>'+(loads||D('No demand','需要なし'))+'</div></div>'
}

export function powerPanel(w,r,series,{D,elapsed,label=l=>loadLabel(l,D),guided=false},f){
 if(!f?.trace)f=outlook(w,true)
 const m=measuredBus(w),night=f.night
 const tile=(name,kw,text,warning=false)=>'<div'+(warning?' class="energy-alert"':'')+'><span>'+name+'</span><b>'+num(kw)+
  ' <span>kW</span></b><small>'+text+'</small></div>'
 const now={t:w.t,gen:r.gen,used:m.used,store:w.store}
 const shortage=night.unmet>1e-9
 const tabs=[['now',D('Now','いま')],['day',D('24 hours','24 時間')],['wiring',D('Wiring','配線')]]
 return '<section class="energy"><div class="powerTabs" role="radiogroup" aria-label="'+D('Power view','電力の表示')+'">'+
  tabs.map(([id,text])=>'<label><input type="radio" name="powerTab" value="'+id+'"'+(id==='now'?' checked':'')+'>'+text+'</label>').join('')+'</div>'+
  '<div class="energy-now">'+
  '<div class="energy-stats">'+tile(D('Base generation','基地の発電'),r.gen,D('After transmission losses','送電損失を除く'))+
  tile(D('Base consumption','基地の消費'),m.used,D('Demand ','需要 ')+num(r.draw)+' kW',r.grid<1)+
  tile(m.net<0?D('Generation shortfall','発電の不足'):D('Spare generation','発電の余り'),Math.abs(m.net),D('Generation − demand','発電と需要の差'),m.net<0)+
  '<div><span>'+D('Stored at base','基地の蓄電')+'</span><b>'+num(w.store)+' <span>kWh</span></b><small>'+
  D('Capacity ','容量 ')+num(r.cap)+' kWh</small></div></div>'+
  '<div class="energy-clock">'+D('At current demand and generation','今の発電と需要が続く場合')+'　<b>'+eta(m.clock,D)+'</b></div>'+
  curtailed(w,r,D,label)+liveLoads(m,D,label,guided)+'</div>'+
  '<div class="energy-horizon">'+chart(series,now,f.trace,D)+
  '<div><b>'+D('Base sunlight','基地の日照')+'　'+(w.sun.vis?num(w.sun.vis*100)+'%':D('Dark','日陰'))+'</b>'+
  '<small>'+D('Next darkness ','次に暗くなる時刻 ')+elapsed(w.t+f.seconds)+'</small>'+
  '<small>'+D('Next sunrise ','次に明るくなる時刻 ')+elapsed(night.end)+'</small>'+
  (guided?'':'<b class="'+(shortage?'energy-alert':'energy-ok')+'">'+(shortage?
   D('Night shortfall ','越夜に不足 ')+num(night.unmet)+' kWh':D('Through the night · ','越夜可・夜明けに ')+num(night.store)+' kWh')+'</b>')+
  '<small>'+D('Estimate with this layout and shifts. Park vehicles, finish queued batches, no new deliveries or builds.',
   '現在の配置・時間割で試算。車両は待機、投入済み工程は完了。新設・補給を除く。')+'</small>'+
  (w.terrain.estimated?'<small>'+D('Based on the last station report.','最後に受信した基地報告による推定。')+'</small>':'')+'</div></div>'+
  '<div class="energy-connections">'+wiring(w,m,D,label,guided)+'</div>'+
  (guided?'<p class="energy-guide">'+D('Find the furnace in Now. Compare generation and consumption, then close with × or Esc.',
   '「いま」で焼結炉の消費を探し、基地の発電と消費を比べます。確認したら × か Esc で閉じます。')+'</p>':'')+'</section>'
}

// Separate mutually exclusive phases. The same firing job is not billed
// again while the carriage travels or when the module goes into service.
export function buildPower(w,q,D,who=-1,stages=[]){
 if(!q.dest||q.err&&!['stock','spares','cargo','cores','metal'].includes(q.err))return ''
 if(who<0)who=suggestedBuilder(w)
 if(who>=w.equipment.builder||w.lost.includes(who))return '<span class="energy-alert">'+D('Assign an available builder.','使用できる結合ロボットを選択してください。')+'</span>'
 const before=rates(w)
 if(q.yard!=null){
  const live=!!yardLine(w,{id:q.yard}),rated=specs[q.k]?.kw
  return '<div class="energy-build">'+(q.cost?(()=>{
   const state={...w,feed:Math.max(0,w.feed-q.cost)},after={...state,lineWork:{town:true,phase:'print',left:1,plan:{},bays:[],who}}
   const l=rates(after).loads.find(v=>v.id==='furnace')
   stages.push({id:'furnace',kw:l?.kw||0,blocked:!l?.enabled,limited:l?.fraction<1})
   return powerChange(before,after,D,D('Sintering','焼結中'))
  })():'')+(!q.k?'':'<small>'+(live?D('Joins the base supply through the power link.','連系線を通して基地とつながります。'):
   D('Not connected to the base yet. Lay a power link to this frame to use it.','まだ基地と電線がつながっていません。使うには、このフレームまで連系線を敷きます。'))+
   (rated<0?' '+D('Rated ','定格 ')+num(-rated)+' kW':'')+'</small>')+'</div>'
 }
 const coat=q.k==='film'?w.rolledDust?.at(-1):q.k==='mirror'?w.mirrorDust?.at(-1):null
 const job={...q,who,p:1,phase:'grip',dest:{...q.dest,id:q.k?q.id:w.uid},
  ...w.metal?.returns?.[q.k]?.at(-1),...(Array.isArray(coat)?{plantDust:coat}:coat)}
 const state={...w,feed:Math.max(0,w.feed-q.cost)}
 const assigned={...future(state),jobs:[job]}
 const installed={...future(assigned),jobs:[]}
 const stage=(when,after,id)=>{
  const next=rates(after),l=id&&next.loads.find(v=>v.id===id)
  const blocked=id&&(!l?.enabled||id==='furnace'&&!next.print||id.startsWith('builder')&&!next.builder)
  if(id)stages.push({id,kw:l?.kw||0,blocked,limited:l?.fraction<1,discharge:next.draw>next.gen})
  return powerChange(before,after,D,when,next)+(blocked?'<span class="energy-alert">'+D('Check power, schedule and faults.','給電・時間割・故障を確認')+'</span>':'')
 }
 const rated=specs[q.k]?.kw
 return '<div class="energy-build">'+(q.cost?stage(D('Sintering','焼結中'),{...state,jobs:[...w.jobs,{...job,p:0,phase:'print'}]},'furnace'):'')+
  stage(D('Builder ','結合ロボット ')+builderLabel(who),assigned,'builder'+who)+
  stage(D('Installed','設置後')+(rated>0?D(' · rated ','・定格 ')+num(rated)+' kW':''),installed)+'</div>'
}
