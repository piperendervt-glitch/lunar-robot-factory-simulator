import {steelRecipes,steelQuote} from './steel.mjs'
import {motor} from './drives.mjs'
import {partIcon} from './production-items.mjs'

// Only the last completed destructive test reveals magnetic properties.
// A newly formed, untested lot carries the shop dimensions and yield.
export function steelPanel(w,D){
 const m=w.metal,lot=m.steelLots?.laminations?.[0],test=m.steelTest
 const n=(v,d=2)=>Number(v.toFixed(d))
 const metric=(name,value)=>'<span><small>'+name+'</small><b>'+value+'</b></span>'
 const label=l=>D(steelRecipes[l.route].en,steelRecipes[l.route].ja)
 const specification=l=>label(l)+' · Si '+n(l.si)+'% · '+n(l.mm,3)+' mm · '+
  D('cracked ','割れ ')+n(100*l.crack)+'%'
 const stock=D('Next blank','次の素材')+'　'+(lot?specification(lot):D('Awaiting fabrication','製造待ち'))
 const routes=['rollCore','blendCore','chillCore','laminations'].map(id=>{
  const {blank,input}=steelQuote(m,id)
  const known=blank&&['lowSi','iron','plate'].every(k=>!input[k]||m.stock[k]>1e-9)
  const result=known?specification(blank):label({route:id})+' · '+D('Awaiting feedstock','原料待ち')
  return '<div>'+result+'</div>'
 }).join('')
 const assay=test?'<b>'+D('Last test · ','直近の材料試験　')+({
  pulse:D('Pulse readout','パルスで読出し可'),integral:D('Integrate flux','磁束の積分で読出し可'),
  fail:D('Unsuitable for memory','記憶には使用不可')
 })[test.grade]+'</b><small>　'+specification(test)+'</small><div class="driveStats">'+
  metric(D('Coercivity','保磁力'),n(test.hc)+' A/m')+
  metric(D('Squareness','角形比'),n(test.squareness,3))+
  metric(D('Loss · 100 Hz','鉄損・100 Hz'),n(test.loss)+' W/kg')+
  metric(D('Reversal','反転時間'),test.seconds?n(test.seconds*1000)+' ms':D('No reversal','反転せず'))+
  metric(D('Sense pulse','検出電圧'),n(test.volts*1000,1)+' mV')+
  metric(D('Time integral','電圧の時間積分'),n(test.integral,3)+' V·ms')+'</div>':
  '<b>'+D('Magnetic properties unknown','磁気特性は未測定')+'</b>'
 const measured=['motor','motorSlide'].map(id=>{
  const unit=m.steelLots?.[id]?.[0]
  if(!unit)return ''
  const p=motor(id==='motor'?'earth':'slide',1,unit)
  return '<small>'+partIcon(id,D('Tested motor','試運転済みモーター'))+D('Tested motor','試運転済み')+' · '+(id==='motor'?D('rolling','転がり'):D('sleeve','すべり'))+
   '　'+label(unit)+' · '+n(p.input,1)+' W → '+n(p.output,1)+' W · η '+n(100*p.efficiency)+'% · '+n(p.hours,1)+' h</small>'
 }).join('')
 return '<section id="steelTest"><h3>'+D('Fe–Si · choose a process','鉄心の工程選択と材料試験')+'</h3>'+
  '<small>'+D('Hypothesis · A standard melt can exceed 6.5% Si. Choose low-Si electrolysis, blend four parts of low-Si billet with one of hot alloy, or skip rolling with chill casting or powder pressing.',
   '仮説（未実証）　通常の電解では Si が 6.5% を超え、圧延で割れるおそれがあります。低 Si 電解、低 Si 鋳塊と溶湯を 4 対 1 で混ぜる温間圧延、圧延を省く急冷鋳造・粉末焼結から選べます。')+'</small>'+
  '<div class="prod-stock">'+
  metric(partIcon('iron',D('Fe–Si','鉄・ケイ素合金'))+D('Bath Si','溶湯の Si'),m.stock.iron>1e-9?n(100*m.alloySi/m.stock.iron)+'%':'—')+
  metric(partIcon('lowSi',D('Low-Si billet','低 Si 鋳塊'))+D('Billet Si','低 Si 鋳塊の Si'),m.stock.lowSi>1e-9&&m.steelSi?.lowSi!=null?n(m.steelSi.lowSi)+'%':'—')+
  metric(partIcon('coreStrip',D('Tested stock','試験済み鉄心材'))+D('Tested stock','試験済み鉄心材'),n((m.stock.coreStrip||0)*1000,1)+' g')+'</div>'+
  '<details><summary>'+D('Forecast · effective gauge and cracked fraction','工程別の予測・実効板厚と割れ率')+'</summary>'+routes+'</details>'+
  '<p>'+stock+'</p>'+assay+
  '<small>'+D('Use the first blank in a motor or sacrifice it to test three rings. A pass reserves 24 g for one rack. Remelt the rest, or all 4 kg on failure. Use the reserved set before testing another.',
   '先頭の素材をモーターに使うか、切削して環状コア 3 個を試験。合格なら制御架 1 台分の 24 g を確保し、残りは切りくずへ。不合格なら 4 kg 全量を再溶解できます。試験済みの組を使い切ると次を測れます。')+'</small>'+measured+'</section>'
}
