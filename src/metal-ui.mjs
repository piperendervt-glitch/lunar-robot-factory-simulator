// A branch of the production flow. Forecasts and the local service picker
// use the last received world, never the hidden surface state.
import {metalName,metalMass,metalQuote,recipes,METAL,panelKW} from './metallurgy.mjs'
import {itemName} from './manifest.mjs'
import {actors,localTargets,maintenanceQuote} from './maintenance.mjs'
import {incidentLabel} from './station-panel.mjs'
import {oxygenCapacity} from './industry.mjs'

const groups=[
 ['Smelting','電解',['melt','deep','dump','anode','remelt']],
 ['Stock','鋳造・成形',['mold','ingot','rod','wire','plate','cable']],
 ['Construction','建設',['tie','beam','column','rail','wedge','bolt']],
 ['Vehicles','機体・工具',['wheel','link','frame','gear','blade','tool']],
 ['Plant','プラント',['radiator','shell']]
]
const stages={heat:['Heat','予熱'],melt:['Smelt','溶融・電解'],cast:['Pour','鋳造'],sinter:['Sinter','焼結'],
 extrude:['Extrude','押出'],print:['Print','積層'],cut:['Machine','切削'],service:['Transfer','移載']}
const num=(n,d=2)=>Number(n.toFixed(d))
const amount=(id,n)=>['feed','iron','aluminium','titanium','wire','plate','rod','ingot','chips','tailings','oxygen','slag','spent'].includes(id)?
 num(n,3)+' kg':'× '+n
export const metalStage=(j,D)=>D(...stages[j.stage])
export function metalFlow(w,bus,{D,button,ja,duration,metalTab=0}){
 const m=w.metal,e=w.equipment,r=bus.metal,j=m.job
 const name=id=>metalName(id,ja)
 const material=a=>Object.entries(a).filter(([,n])=>n>0).map(([id,n])=>name(id)+' '+amount(id,n)).join(' · ')
 const job=j?name(j.id)+'　'+metalStage(j,D)+' '+num(100*j.p,1)+'%':m.last?
  D('Last batch · ','完了済み　')+name(m.last):D('Idle','指示待ち')
 const item=(title,n)=>'<span>'+title+' <b>'+n+'</b></span>'
 const chip=k=>button(e[k]&&k!=='anode'?'metalView:'+k:'item:'+k,(e[k]?'✓ ':'＋ ')+itemName(k,ja),
  e[k]?'sel':'',!e[k]&&!w.free)
 const entry=([en,jp],i)=>button('metals:'+i,D(en,jp),i===metalTab?'sel':'')
 const group=groups[metalTab]||groups[0]
 const cards=group[2].map(id=>{
  const q=metalQuote(w,id)
  const missing=q.machines.filter(k=>!e[k]).map(k=>itemName(k,ja)).join(' · ')
  const issue=({down:D('Offline','基地停止'),busy:D('Arm occupied','他の工程で使用中'),missing:D('Need ','必要　')+missing,
   slag:D('Slag bin full','スラグの排出が必要'),anode:D('Replace anode','電極交換が必要'),feed:D('Insufficient local material','月産原料が不足'),
   metal:D('Insufficient stock','材料不足'),spares:D('Import anode','交換電極を輸入'),invalid:D('Outside print envelope','造形範囲外')})[q.err]
  const card=recipes[id],size=card.size?card.size.map(v=>1000*v).join(' × ')+' mm':''
  const timing=duration?duration(q.seconds):Math.round(q.seconds)+' s'
  const empty=!q.input.chips&&id==='remelt'||!q.input.slag&&id==='dump'
  const input=empty?name(id==='remelt'?'chips':'slag')+' 0 kg':material(q.input)
  const output=id==='remelt'?name('iron')+(empty?'':' '+amount('iron',q.output.iron)):
   material(q.output)||(id==='anode'?D('New anode','新品電極'):D('Dock bin','ドック置き場'))
  return '<article><b>'+(ja?card.ja:card.en)+'</b><small>'+input+'</small>'+
   '<span>→ '+output+'</span>'+
   (size?'<small>'+size+'</small>':'')+
   (id==='melt'||id==='deep'?'<small>'+(id==='melt'?'1.5':'2.5')+' kWh/kg '+D('+ warmup & hold','＋ 昇温・保温')+'</small>':'')+
   (empty?'':'<small>'+num(q.kw)+' kW · '+timing+'</small>')+
   button('metal:'+id,issue||D('Start batch','1 回製造'),issue?'':'hot',!!q.err)+'</article>'
 }).join('')
 const stock=Object.entries(m.stock).filter(([,n])=>n>1e-9).map(([id,n])=>item(name(id),amount(id,n))).join('')
 const heat=r?.body||0
 return '<section id="metalFlow"><div class="prod-tools"><b>'+D('Metals · sieve rejects','金属加工　ふるい残渣から製造')+'</b>'+
  '<div>'+button('port',D('Sell sheet / oxygen','鋼板・酸素を販売'))+button('goals',D('Unlocks','解放条件'))+'</div></div>'+
  '<div class="metal-route">'+D('Rejects → Fe–Si → mold + cast → rod → machine tie rods','残渣 → 鉄・ケイ素電解 → 砂型と鋳塊 → 棒 → タイロッド切削')+'<br>'+
  D('Ingot → wire → electron beam → finish → wheel set','鋳塊 → ワイヤ → 電子ビーム積層 → 切削仕上げ → 車輪一式')+'</div>'+
  '<div class="prod-tools"><div>'+['mre','extruder','lathe','ebm','anode'].map(chip).join('')+'</div></div>'+
  (!e.mre?'<p>'+D('After your first collector, one medium flight can carry the cell, extruder and machine tool. Collector arms fit each set at the intake.',
   '初号車完成後に、中型便 1 回で電解炉・押出機・切削機を運べます。回収車が投入口で据え付けます。')+'</p>':'')+
  '<div class="prod-stock">'+item(D('Rejects','残渣'),num(w.tailings)+' kg')+item('Fe',num(w.tailingsFe)+'%')+
  item('Ti',num(w.tailingsOre/2)+'%')+item(D('Local feed','月産焼結材'),num(w.feed-w.packedFeed)+' kg')+
  item('O₂',num(w.oxygen)+' / '+oxygenCapacity(w)+' kg')+'</div>'+
  (stock?'<div class="prod-stock">'+stock+'</div>':'')+
  '<small>'+D('The oxygen plant shares the reject bin. Anode gas exceeding tank space vents to vacuum. Heating and plate cooling change the rated times shown.',
  '酸素抽出装置と残渣を共用。タンクに収まらない酸素は放出します。時間は定格時の目安で、予熱と造形台の放熱で変わります。')+'</small>'+
  (e.mre?'<div class="prod-tools"><strong>'+job+' · '+num(r?.kw||0)+' kW</strong><div>'+
   (j?button('metal:pause',m.paused?D('Resume','再開'):D('Pause','中断')):'')+
   button('metal:hold',D('Keep hot','保温')+(m.hold?' ON':' OFF'),m.hold?'sel':'')+'</div></div>'+
   '<div class="prod-stock">'+item(D('Bath','炉内'),Math.round(m.T-273.15)+' °C')+item(D('Platen','造形台'),Math.round(m.bed)+' K')+
   item(D('Anode','陽極残量'),num(100*m.anode)+'%')+item(D('Slag','スラグ'),num(m.slag)+' / '+METAL.slag+' kg')+
   item(D('Panel','放熱板'),num(r?.panel||0)+' / '+num(panelKW)+' kW')+'</div>'+
   '<small>'+D('Heat input / leak ','加熱 / 熱損失 ')+num(heat)+' / '+num(r?.loss||0)+' kW　'+D('Cycles ','熱サイクル ')+num(m.cycles)+
   D(' · total energy ',' ・ 累計電力量 ')+num(m.energy.electric/3.6e6)+' kWh　'+D('O₂ vented ','O₂ 放出 ')+num(m.vented)+' kg　'+
   D('Dock slag / spent molds ','排出済みスラグ / 使用済み型 ')+num(m.dumped)+' / '+m.spent+' kg</small>':'')+
  '<div class="prod-tools"><div>'+groups.map(entry).join('')+'</div></div>'+
  '<div class="metal-recipes">'+cards+'</div><p><small>'+D('Printer · 600 × 600 × 400 mm. Up to 2 kg/h. Radiation limits deposition at 900 K. Returns go to remelt.',
  '造形範囲 600 × 600 × 400 mm、最大 2 kg/h。900 K で放射冷却に応じて減速。切りくずは再溶解できます。')+'</small></p>'+
  mounts(w,{D,ja,button,duration})+'</section>'
}
function mounts(w,{D,ja,button,duration}){
 const title=id=>id.startsWith('builder')?D('Builder ','結合機 ')+(id==='builder0'?'A':'B'):
  id.startsWith('rover')?D('Collector ','回収車 ')+(Number(id.slice(5))+1):id==='tank'?D('Tank','タンク'):D('Radiator','放熱板')
 const rows=[]
 const active=w.maintenance?.active
 if(active?.action==='local')rows.push('<p>'+title(active.actor)+' → '+title(active.target)+'　'+metalName(active.part,ja)+
  '　'+num(100*active.progress)+'% '+button('cancelFit:'+active.number,D('Cancel','中止'))+'</p>')
 for(const [part,n] of Object.entries(w.metal.stock)){
  if(n<1)continue
  if(['beam','column','tie'].includes(part)){
   rows.push(button('member:'+part,metalName(part,ja)+' → '+D('Construction','建設'),'',!w.cells.length))
   continue
  }
  if(part==='cable'){
   rows.push(button('port',D('Al line → guest','月産線で客機に給電'))+(w.realism.remote&&!w.fission?.ready&&!w.fission?.extension?button('fission',D('Extend HV line','高圧線延長')):''))
   continue
  }
  const targets=localTargets(w,part)
  if(!targets.length)continue
  const options=[]
  for(const target of targets)for(const actor of actors(w)){
   if(actor===target)continue
   const q=maintenanceQuote(w,{action:'local',part,actor,target})
   const label=title(actor)+' → '+title(target)+'　'+(q.err?incidentLabel(q.err,D)||q.err:duration?.(q.seconds)||Math.round(q.seconds)+' s')
   options.push('<option '+(q.err?'disabled ':'')+'value="'+actor+':'+target+'">'+label+'</option>')
  }
  const label=metalName(part,ja)+' · '+metalMass[part]+' kg'
  rows.push('<div class="prod-tools"><b>'+label+'</b><select aria-label="'+label+'" id="fit-'+part+'">'+options.join('')+'</select>'+
   button('fitMetal:'+part,D('Install','組み込む'),'',!!active||!options.some(s=>!s.includes('disabled')))+'</div>')
 }
 return '<div class="prod-tools"><b>'+D('Fit lunar parts','月産品の組み込み')+'</b><div>'+button('fleet',D('Fleet','配車'))+button('category:structure',D('Structure','構造'))+'</div></div>'+
  '<small>'+D('Park the target by the intake. Choose worker → target. Reuse Earth bearings, motors, electronics and seals. The shell needs a tank with valves.',
  '投入口に対象を停車し、担当機 → 取付先を選びます。軸受・モーター・電子部品・シールは地球製を再使用。タンク殻には弁付きの輸入タンクが必要です。')+'</small>'+
  rows.join('')
}
