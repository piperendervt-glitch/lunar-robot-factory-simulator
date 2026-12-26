// The same station packet supplies the route estimate and power desk.
import {transfer} from './line-grid.mjs'
import {leadLabel} from './site-lead.mjs'
import {rates} from './power.mjs'
import {powerChange} from './energy.mjs'
import {SOLAR} from './physics.mjs'
import {parkRated} from './park.mjs'

const watts=kw=>(kw*1000).toFixed(1)+' W'
const row=(name,value)=>'<div class="spread"><span>'+name+'</span><b class="mono">'+value+'</b></div>'
const label=(id,ja)=>id==='fission'?(ja?'原子炉':'Reactor'):String(id).startsWith('yard')?(ja?'離れたフレーム ':'Separate frame ')+String(id).slice(4):
 String(id).startsWith('p')?(ja?'太陽光発電所 ':'Solar park ')+id:(ja?'発電塔 ':'Tower ')+id

export function gridOptions(o,ja){
 const check=(id,en,jp)=>'<label><input type="checkbox" name="'+id+'"'+(o[id]?' checked':'')+'> '+(ja?jp:en)+'</label>'
 return '<div class="row">'+check('overhead','3 m poles','架空線 3 m')+
  check('protect','Fe trip relay','鉄接点の保護継電器')+'</div><div class="row">'+
  check('ac','AC transformers','交流・変圧器一対')+
  '<select name="volt" aria-label="'+(ja?'交流電圧':'AC voltage')+'"><option value="1000">1 kV</option>'+
  '<option value="2000"'+(Number(o.volt)===2000?' selected':'')+'>2 kV</option></select></div>'+
  '<small>'+(ja?'地表置き・直流が初期値。ドックから 5 m 以内と発電塔・原子炉・離れたフレーム・発電所の接続点から 3 m 以内を結びます。発電所の接続点は各基の北 7 m、直流 2 kV。完成時に専用線から切り替えます。':
   'Surface DC by default. Link within 5 m of the dock and 3 m of a tower, reactor, separate frame or park connection. Park connections sit 7 m north of each tracker at 2 kV DC. On completion, transfer from the dedicated pair.')+'</small>'
}

export function gridInfo(w,l,ja,bus){
 const D=(a,b)=>ja?b:a,g=l.grid
 if(!g)return ''
 const r=g.relay,ac=l.options.ac?g.volt:1000
 const unit=w.park?.units.find(t=>t.id===l.source)
 const rated=l.source==='fission'?10:unit?parkRated(unit.cell,w.winter.assumptions.pv):SOLAR*6*w.winter.assumptions.pv/1000-.008
 // Quotations use measured material only in the operating circuit. The
 // bench comparison always uses the same nominal core at both voltages.
 const dcQ=transfer(rated,g.metres,g.dc),acQ=transfer(rated,g.metres,ac,true)
 const actual=l.options.ac?acQ:dcQ
 // Towers and the reactor came with a pair of their own. A yard did not.
 const own=!String(l.source).startsWith('yard')
 let html='<small>'+D('Pair ','往復線の片道 ')+g.metres.toFixed(1)+' m · '+actual.ohms.toFixed(3)+' Ω · '+
  (l.options.overhead?D('Max sag ','最大の垂れ ')+g.maxSag.toFixed(2)+' m':D('Surface','地表置き'))+'</small>'
 if(!l.source)return html
 html+=row(label(l.source,ja)+' → '+D('main bus','母線'),(l.options.ac?'AC ':'DC ')+g.volt+' V')
 if(!l.ready){
  html+='<small>'+D('Rated input · reference cores','定格入力・基準鉄心での試算')+' '+watts(rated)+'</small>'+
   row('DC '+g.dc+' V · '+D('net / line heat','受電 / 線損'),watts(dcQ.net)+' / '+watts(dcQ.line))+
   row('AC '+ac+' V · '+D('net / line heat','受電 / 線損'),watts(acQ.net)+' / '+watts(acQ.line))+
   row(D('Transformers / conversion','変圧器 / 変換器の発熱'),watts(acQ.core+acQ.winding)+' / '+watts(acQ.conversion))+
   '<small>'+D('AC input limited to 8 kW. Two converters need Earth parts.','交流は入力 8 kW まで。変換器 2 台に輸入部品が必要。')+'</small>'
  if(actual.amps>12.5)html+='<p class="caution">'+D('Overcurrent','過電流')+' '+actual.amps.toFixed(1)+' A > 12.5 A</p>'
  if(!r)html+='<p class="caution">'+D('Unprotected. A short can destroy the source switch.','無保護。短絡時は送端の開閉器が焼損するおそれ。')+'</p>'
  return html
 }
 const before=bus||rates(w),q=before.feeders?.[l.id]
 if(!q)return html
 const action=(id,en,jp,on=false)=>'<button data-key="grid:'+l.id+':'+id+'"'+(on?' class="sel"':'')+'>'+D(en,jp)+'</button>'
 const bad=[l.fault==='short'&&D('Short','短絡'),l.fault==='break'&&D('Broken','断線'),
  q.overload&&D('Overcurrent','過電流'),g.burned&&D('Switch burned out','開閉器焼損'),r?.failure&&D('Relay stuck','接点故障')].filter(Boolean)
 if(bad.length)html+='<p class="caution">'+bad.join(' · ')+(Number.isFinite(l.faultAt)?' '+l.faultAt.toFixed(1)+' m':'')+'</p>'
 html+=row(D('Sent / delivered','送電 / 受電'),watts(q.sent)+' / '+watts(q.net))+
  row(D('Current / line heat','電流 / 線損'),q.amps.toFixed(2)+' A / '+watts(q.line))+
  (l.options.ac?row(D('Core / winding / converter','鉄損 / 巻線損 / 変換損'),[q.core,q.winding,q.conversion].map(watts).join(' / ')):'')+
  row(D('Received / heat','積算受電 / 発熱'),[l.delivered||0,g.heat].map(x=>x.toFixed(3)).join(' / ')+' kWh')+
  '<div class="row">'+action('connect','Feeder','連系線',g.mode==='connect')+action('open','Isolate','切離',g.mode==='open')+
  (own?action('bypass','Dedicated pair','専用線に戻す',g.mode==='bypass'):'')+'</div>'
 const work=w.lineWork?.replace&&w.lineWork.id===l.id?w.lineWork:null
 for(const [mode,label] of [['connect',D('Feeder','連系線')],['open',D('Isolate','切離')],['bypass',D('Dedicated pair','専用線')]]){
  if(mode===g.mode||mode==='bypass'&&!own||work&&work.phase!=='return'&&mode!=='open')continue
  const lines=w.lines.map(a=>a.id===l.id?{...a,grid:{...g,mode}}:a)
  html+=powerChange(before,{...w,lines},D,label)
 }
 if(work){
  const back=work.phase==='return'
  html+='<small>'+(work.fix&&work.fix!=='burned'?D('Cable repair','電線の修理'):D('Switch replacement','開閉器交換'))+' · '+
   (back?D('Returning','帰還中'):leadLabel(w,D)+D(' + builder at work',' と結合ロボットが作業中'))+'</small>'
  if(!back)html+='<button data-key="dispatchLine:'+l.id+':recall:0">'+D('Recall and cancel','撤収して取消')+'</button>'
 }else if(g.burned){
  html+='<small>'+D('Isolate first. The site rover and a builder need one lunar Fe relay. Stock ',
   '電源を切って工事担当の採掘ローバーと結合ロボットで交換します。月で作った鉄接点の継電器が 1 台必要です。在庫 ')+w.metal.stock.relayFe+
   D('. Repair cable faults separately.',' 台。短絡・断線は別に修理します。')+'</small>'
  if(g.mode==='open')html+='<div class="row">'+action('replace','Replace switch','開閉器を交換')+'</div>'
 }
 if(r)html+='<small>'+D('Relay','保護継電器')+' · '+(r.pending?D('Pulse queued','通電待ち'):r.closed?D('Closed','閉路'):D('Open','開路'))+
  ' · '+r.J.toFixed(4)+' J</small><div class="row">'+(r.armed?action('disarm','Disable trip','保護を解除'):action('arm','Enable trip','保護を有効化'))+
  (r.closed?action('reset','Trip','遮断'):action('set','Restore power','再び通電する'))+'</div>'
 return html
}

export function gridOverview(w,bus,ja){
 const D=(a,b)=>ja?b:a,lines=(w.lines||[]).filter(l=>l.kind==='grid'&&l.ready)
 if(!lines.length&&!w.winter?.towers?.some(t=>t.ready)&&!w.park?.units.some(t=>t.ready))return ''
 const power=k=>bus.loads.filter(l=>l.kind===k).reduce((sum,l)=>sum+l.kw*l.fraction,0)
 const rows=[...w.winter.towers,...(w.park?.units||[])].filter(t=>t.ready).map(t=>row(label(t.id,ja),watts(bus.pv[t.id]?.net||0))).join('')
 const pv=w.cells.reduce((n,c)=>n+(c.k==='pv'?bus.pv[c.id].net:0),0)
 return '<h3>'+D('Main bus · delivered power','基地母線・受電と負荷')+'</h3><div class="powerLines">'+rows+
  row(D('Lunar cells','月で作った太陽電池'),watts(pv))+
  row(D('Fuel cell / electrolysis','燃料電池 / 電解・融解'),watts(bus.winter?.output||0)+' / '+watts(power('rfc')))+
  row(D('Remote reactor','遠隔原子炉'),watts((bus.fission?.net||0)*(1-(w.damage||0))))+
  row(D('Sintering furnace / metal plant','焼結炉 / 金属設備'),watts(power('furnace'))+' / '+watts(power('metal')))+'</div>'+
  lines.map(l=>'<h3>'+D('Feeder','連系線')+' #'+l.id+'</h3>'+gridInfo(w,l,ja,bus)).join('')
}
