import {fold} from './panel.mjs'
import {growthReport} from './growth.mjs'
import {labels} from './machine-ui.mjs'

const normal=new Intl.NumberFormat('en-US',{maximumFractionDigits:3})
const fine=new Intl.NumberFormat('en-US',{maximumSignificantDigits:3})
const number=x=>(x>0&&x<.01?fine:normal).format(x)

export function growthPanel(w,bus,{D,button,duration}){
 const {quantities,waits,leverage,earth,local,imported,years}=growthReport(w,bus)
 const pending=D('Pending','未確定')
 const metric=(x,unit)=>Number.isFinite(x)?number(x)+unit:pending
 const days=x=>metric(x,D(' d',' 日'))
 const names=[
  D('Operational workshops','稼働可能な工場一式'),
  D('Mining rovers and builders','採掘ローバーと結合ロボット'),
  D('Moon-made solar panels, rated output','月で作った太陽電池の定格出力'),
  D('Moon-made mass installed','月で作って据え付けた質量')
 ]
 const units=[D('',' 式'),D('',' 台'),' kW',' kg']
 const columns=[D('Now','現在'),D('Measured','実測'),D('Forecast','見込み')]
 const table='<table class="growthTable"><thead><tr><th scope="col">'+D('Quantity','項目')+'</th>'+
  columns.map(c=>'<th scope="col">'+c+'</th>').join('')+'</tr></thead><tbody>'+
  quantities.map(({value,measured,forecast},i)=>'<tr><th scope="row">'+names[i]+'</th>'+
   [metric(value,units[i]),days(measured),days(forecast)].map((v,j)=>
    '<td><small>'+columns[j]+'</small>'+v+'</td>').join('')+'</tr>').join('')+'</tbody></table>'
 const reasons={
  material:D('Materials','材料待ち'),power:D('Low power','電力不足'),heat:D('Cooling limit','放熱不足'),
  outlet:D('Exit blocked','搬出口待ち'),earth:D('Parts from Earth','地球製部品待ち'),
  idle:D('No order','指示なし'),failure:D('Failure','故障')
 }
 const delays=waits.map(({id,rows})=>{
  const name=id?D('Workshop #','工場 #')+id:D('Main workshop','主工場')
  const values=rows.map(([reason,s])=>'<span>'+reasons[reason]+' <b>'+
   (duration?duration(s):metric(s,' s'))+'</b></span>').join('')
  return '<div><strong>'+name+'</strong>'+(values||D('No waits recorded','待ち時間の記録なし'))+'</div>'
 }).join('')
 const design=w.metal.design,namesByPart=labels(D)
 const tubes=['B','C','standard'].includes(design.control)?D('Triodes ','三極管 '):''
 const chosen=namesByPart[design.bearing]+D('','軸受')+' · '+tubes+namesByPart[design.control]
 return fold('growth',D('Seed factory growth · doubling times and delays','種工場の増える速さと、待ち時間'),
  '<div class="growthPanel"><h3>'+D('Expand · doubling times','増やす：倍になるまでの日数')+'</h3>'+table+
  '<small>'+D('Measured in Earth days since each quantity was at or below half its current value. Forecasts use growth since the first positive reading.',
   '実測は現在の半分以下だった最後の記録からの地球日数です。見込みは最初にゼロを超えた時からの伸びで計算します。')+'</small>'+
  '<h3>'+D('Waiting time · last 24 hours','いま足りないもの・直近 24 時間の待ち時間')+'</h3>'+
  '<div class="growthWait">'+(delays||D('No waits recorded','待ち時間の記録なし'))+'</div>'+
  '<div class="growthUses"><section><h3>'+D('Self-sufficiency','自立する')+'</h3>'+
  D('Earth parts per workshop','工場一式に必要な地球製部品')+' <b>'+metric(earth,' kg')+'</b>'+
  '<small>'+chosen+'</small>'+button('metals:11',D('Compare sleeve bearings and triode controls','すべり軸受や三極管制御の設計を比較'))+
  '</section><section><h3>'+D('Use capacity','使う')+'</h3>'+
  D('Lay a 5 km mass driver','5 km のマスドライバー敷設')+' <b>'+metric(years,D(' years',' 年'))+'</b>'+
  '<small>'+D('Continuous installation on the reference route at current power. Excludes making and shipping parts.',
   '参考ルートで今の電力を使い続けたときの工期です。部品の製造と輸送は含みません。')+'</small></section></div>'+
  '<div class="growthYield">'+D('Moon-made mass installed per kg delivered from Earth','地球からの補給 1 kg あたり、月で作って据え付けた質量')+
  ' <b>'+metric(leverage,' kg')+'</b><small>'+D('Installed ','据付 ')+metric(local,' kg')+
  ' ÷ '+D('total delivered ','到着累計 ')+metric(imported,' kg')+'</small></div></div>')
}
