// A branch of the production flow. Forecasts and the local service picker
// use the last received world, never the hidden surface state.
import {builderLabel} from './builder-berths.mjs'
import {metalName,metalMass,metalQuote,recipes,METAL,panelKW} from './metallurgy.mjs'
import {rodInventory,rodKgPerMetre} from './stock-cuts.mjs'
import {itemName} from './manifest.mjs'
import {actors,localTargets,maintenanceQuote} from './maintenance.mjs'
import {incidentLabel} from './station-panel.mjs'
import {oxygenCapacity} from './industry.mjs'
import {designIntro,recipeNote,demoId,partStock,partName,exchangeParts} from './machine-ui.mjs'
import {machineSpecs,role,vitamins,exchangePart,exchangeCount} from './machines.mjs'
import {actions,fold,overview} from './panel.mjs'
import {metalGroups as groups,recipePart,partIcon,partSource,sourceTitle} from './production-items.mjs'
import {icon} from './icons.mjs'

const stages={heat:['Heat','予熱'],melt:['Smelt','溶融・電解'],cast:['Pour','鋳造'],sinter:['Sinter','焼結'],proof:['Bending test','曲げ試験'],
 extrude:['Extrude','押出'],print:['Print','積層'],cut:['Machine','切削'],service:['Transfer','移載'],
 vitrify:['Melt glass','ガラス溶融'],form:['Form','鋳込み・成形'],anneal:['Anneal','徐冷・保温'],cool:['Cool','冷却'],
 draw:['Draw fibre','繊維延伸'],weave:['Weave','製織'],refine:['Refine','精製'],coat:['Deposit','蒸着'],mount:['Mount','組付け'],
 wind:['Wind','巻線'],spin:['Spin test','回転試験'],amplify:['Gain test','増幅試験'],warm:['Heat cathodes','陰極予熱'],control:['Control trial','制御試験']}
const num=(n,d=2)=>Number(n.toFixed(d))
export const amount=(id,n)=>['lowSi','coreStrip','silicon','residue','dose','feed','iron','aluminium','titanium','wire','plate','rod','ingot','chips','tailings','oxygen','slag','spent','fiber','insulators'].includes(id)?
 (n>0&&num(n,4)===0?'&lt;0.0001':num(n,4))+' kg':'× '+num(n,4)
export const metalStage=(j,D)=>{
 if(j.cut&&j.stage==='melt')return D('Remelt offcuts','短い棒を再溶解')
 if(j.proof&&j.stage==='mount')return D('Lock the two profiles','左右の形材をかみ合わせる')
 if(j.proof&&j.stage==='extrude')return D('Form profile ','形材を圧延 ')+(j.steps[j.index-1]?.stage==='extrude'?2:1)+'/2'
 if(j.cut&&j.stage==='cut')return D('Machine blank ','素材を切削 ')+(j.steps[j.index-1]?.stage==='cut'?2:1)+'/2'
 return D(...stages[j.stage])
}
export function metalFlow(w,bus,ui){
 const {D,button,ja,duration,metalTab=0}=ui
 const m=w.metal,e=w.equipment,r=bus.metal,j=m.job
 const name=id=>({silicon:D('Purified Si','精製 Si'),fiber:D('Fibre tow','繊維束'),dose:D('Dopant stock','装填材'),
  triode:D('Tested triode','増幅試験済み三極管'),insulators:D('Glass insulators','ガラス碍子材'),
  cable:D('Al pair · 100 m','月で作った電線 100 m'),nozzle:itemName('nozzle',ja),crucible:itemName('crucible',ja)})[id]||partName(id,ja)
 const material=(key,n,recipe,shortages)=>{
  const dissolved=recipe==='silicon'&&key==='iron'
  const label=dissolved?D('Si in alloy','合金中 Si'):name(key)
  const have=dissolved?Math.min(m.alloySi,m.stock.iron):partStock(w,key)
  const content=partIcon(key,label)+'<span>'+label+' <b>'+amount(key,n)+'</b></span>'
  if(!recipe||n<=have+1e-12)return '<div class="ingredient">'+content+'</div>'
  const cmd=partSource(key)
  const source=sourceTitle(cmd,D),deficit=amount(key,n-have)
  ;(shortages[source]??=[]).push(label+' '+deficit)
  return button(cmd,content+'<small>'+D('Short by ','不足 ')+deficit+' · '+source+' ›</small>','ingredient short')
 }
 const batch=id=>partIcon(recipePart(id),name(recipePart(id)))+metalName(id,ja)
 const job=j?batch(j.id)+'　'+metalStage(j,D)+' '+num(100*j.p,1)+'%':m.last?
  D('Last batch · ','完了済み　')+batch(m.last):D('Idle','指示待ち')
 const item=(title,n)=>'<span>'+title+' <b>'+n+'</b></span>'
 const factory=metalTab>=8,optical=metalTab>=5&&!factory
 const consumables=['anode','dopant','nozzle','crucible','controller','harness',...Object.keys(vitamins)]
 const chip=k=>button(e[k]&&!consumables.includes(k)?'metalView:'+k:'item:'+k,icon('cargo:'+k,itemName(k,ja))+(e[k]?'✓ ':'＋ ')+itemName(k,ja)+(consumables.includes(k)?' × '+e[k]:''),
  e[k]?'sel':'',!e[k]&&!w.free)
 const entry=([en,jp],i)=>button('metals:'+i,D(en,jp),i===metalTab?'sel':'')
 const group=groups[metalTab]||groups[0]
 const cards=group[2].map(id=>{
  const q=metalQuote(w,id)
  const missing=q.machines.filter(k=>!e[k])
  if((id==='winding'||recipes[id].element)&&!w.cells.some(c=>role(c.k)==='coil'))missing.push('coil')
  if(id==='lBuilder'&&!e.rails)missing.push('rails')
  const tools=missing.map(k=>{
   const coil=k==='coil',title=coil?ui.name(k):itemName(k,ja)
   return button(coil?'category:production':'item:'+k,icon((coil?'kit:':'cargo:')+k,title)+
    '<span>'+title+' · '+(coil?D('Build','建設'):D('Earth','地球から補給'))+' ›</span>')
  }).join('')
  const card=recipes[id],tests=[]
  if(!m.amplified&&(card.rack||card.element&&card.steps.some(s=>s.stage==='warm')))
   tests.push(button(partSource('triode'),partIcon('triode',name('triode'))+D('Gain test required ›','増幅試験が必要 ›')))
  if(!q.motorId&&(card.rack||id.startsWith('rackCore')))
   tests.push(button(partSource('motor'),partIcon('motor',name('motor'))+D('Test motor required ›','試験用モーターが必要 ›')))
  const issue=({down:D('Offline','基地停止'),busy:D('Other work active','他の作業中'),missing:D('Equipment missing','設備が不足'),
   slag:D('Slag bin full','スラグの排出が必要'),anode:D('Replace anode','電極交換が必要'),feed:D('Insufficient local material','月で作った原料が不足'),
   metal:D('Need materials','材料待ち'),spares:D('Earth parts needed','地球製の部品が不足'),
   slots:D('No free slot','空き枠なし'),blocked:D('Clear the bay','搬出口を空ける'),lock:D('Base offline','基地が停止しています'),
   impure:factory?D('Check material test or Si level','材料試験と Si 量を確認'):D('Too much Fe / Ti','鉄・チタン過多'),nozzle:D('Replace nozzle','ノズル交換が必要'),crucible:D('Replace crucible','るつぼ交換が必要'),
   invalid:factory?D('Direct control needs a lunar pickup','直接制御には差動変圧器が必要'):D('Outside print envelope','造形範囲外')})[q.err]||(q.err&&ui.txt?.(q.err))
  const size=card.size?card.size.map(v=>1000*v).join(' × ')+' mm':''
  const timing=duration?duration(q.seconds):Math.round(q.seconds)+' s'
  const empty=!q.input.chips&&id==='remelt'||!q.input.slag&&id==='dump'
  const part=recipePart(id),shortages={}
  const input=Object.entries(q.input).map(([key,n])=>material(key,n,id,shortages)).join('')
  const products=Object.entries(q.output).filter(([,n])=>n>0||id==='remelt')
  const result=card.switchboard?D('Wired at dock','ドックに据付・結線'):consumables.includes(id)?D('New tool fitted','新品に交換'):D('Dock bin','ドック置き場')
  const output=products.map(([key,n])=>material(key,n)).join('')||result
  const rate=empty?'':'<small>'+num(q.kw)+' kW · '+timing+'</small>'
  const preview='<template>'+partIcon(part,name(part))+'<b>'+D(card.en,card.ja)+'</b>'+rate+
   '<div>→ '+(id==='steelTest'?D('If passed · ','合格時　'):'')+(products.map(([k,n])=>name(k)+' '+amount(k,n)).join(' · ')||result)+'</div>'+
   (missing.length?'<small class="short">'+D('Equipment needed','必要な設備')+' · '+
    missing.map(k=>k==='coil'?ui.name(k)+D(' (Build)','（建設）'):itemName(k,ja)+D(' (Earth)','（地球から補給）')).join(' · ')+'</small>':'')+
   (Object.keys(shortages).length?Object.entries(shortages).map(([source,list])=>
    '<small class="short">'+D('Short · ','不足 · ')+source+' → '+list.join(' / ')+'</small>').join(''):
    '<small>'+D('Inputs','必要な材料')+' · '+Object.entries(q.input).map(([k,n])=>name(k)+' '+amount(k,n)).join(' · ')+'</small>')+
   (issue&&!missing.length?'<small>'+issue+'</small>':'')+'</template>'
  return '<article id="recipe-'+id+'" tabindex="0"><div class="recipeHead">'+partIcon(part,name(part))+
   '<b>'+(ja?card.ja:card.en)+(Object.hasOwn(m.stock,part)?'<small>'+D('Stock ','在庫 ')+amount(part,m.stock[part])+'</small>':'')+'</b></div>'+
   '<div class="recipeInput">'+input+'</div><div class="recipeOutput"><b>→ '+(id==='steelTest'?D('If passed','合格時'):D('Output','出来る物'))+'</b>'+output+'</div>'+
   (tools||tests.length?'<div class="missingTools"><small>'+D('Equipment needed','必要な設備')+'</small>'+tools+tests.join('')+'</div>':'')+
   (factory?recipeNote(w,id,ui):'')+
   (!factory&&q.transmission!=null&&(id!=='glass'||m.slag>=q.input.slag)?'<small>'+D('Transmission ','透過率 ')+num(100*q.transmission,2)+'%</small>':'')+
   (q.anneal?'<small>'+card.mm+' mm · '+D('Hold ','徐冷保温 ')+q.anneal.seconds+' s × '+num(q.anneal.kw,3)+' kW</small>':'')+
   (id==='silicon'?'<small>'+D('Requires 0.45 kg dissolved Si','合金中に Si 0.45 kg が必要')+'</small>':'')+
   (id==='pv'||id==='sailPV'?'<small>'+D('6 m² · nominal 4.5% before losses','6 m²・効率は損失前 4.5% と仮定')+'</small>':'')+
   (size?'<small>'+size+'</small>':'')+
   (id==='rod'?'<small>'+D('One bar','棒 1 本')+' · '+num(q.output.rod/rodKgPerMetre,3)+' m · '+rodKgPerMetre+' kg/m</small>':'')+
   (q.cut?'<small>'+D('Two blanks of ','素材 2 本 × ')+num(q.cut.blank)+' kg'+
    (q.cut.recast?' · '+D('Remelt short lengths ','短尺材を再溶解 ')+num(q.cut.recast)+' kg':'')+
    (q.proof?' · '+D('Lock and test at ','組立後に曲げ試験 ')+q.proof.load+' N':'')+'</small>':'')+
   (id==='melt'||id==='deep'?'<small>'+(id==='melt'?'1.5':'2.5')+' kWh/kg '+D('+ warmup & hold','＋ 昇温・保温')+'</small>':'')+
   rate+
   (factory&&demoId(id)&&(m.stock[id]||m.job?.id===id||m.interlock?.part===id||m.regulator?.part===id)?button('metalView:'+id,D('View test bench','試験台を見る')):'')+
   (machineSpecs[id]&&m.stock[id]?button('bill:stock:'+id,D('Inspect stock & install','在庫の詳細と設置')+' × '+m.stock[id],'sel'):'')+
   button('metal:'+id,issue||D('Start batch','1 回製造'),issue?'':'hot',!!q.err)+preview+'</article>'
 }).join('')
 const stock=Object.entries(m.stock).filter(([,n])=>n>1e-9).map(([id,n])=>item(partIcon(id,name(id))+name(id),amount(id,n))).join('')
 const {bins,bulk}=rodInventory(m)
 const bars=bins.map(b=>num(b.kg/rodKgPerMetre,3)+' m × '+b.count)
 if(bulk>1e-9)bars.push(D('Unknown lengths ','長さ不明 ')+num(bulk)+' kg')
 const heat=r?.body||0
 const winder=j?.stage==='wind'&&!m.paused?bus.loads?.find(l=>l.kind==='coil'&&l.work!=null):null
 const winding=j?.stage==='wind'&&!m.paused?'<div class="prod-tools"><b>'+
  (winder?D('Winding · cell #','巻線中・セル #')+winder.id.slice(4):
    !w.cells.some(c=>role(c.k)==='coil')?D('Install a winder','巻線機を設置してください'):
    bus.loads?.some(l=>l.kind==='coil'&&l.enabled)?D('Check foundry power','電解・機械製造の給電を確認'):
    D('All winders are off','すべての巻線機が OFF'))+'</b>'+
  button('schedule',D('Power schedule','電力の時間割'))+'</div>':''
 const route=factory?[
  D('Select a core process → wind Al on a winder → spin test. Cast, cut and finish the reducer gears.',
    '鉄心の工程を選択 → 巻線機でアルミ線を巻く → 回転試験。減速機の歯車を鋳造・切削し、歯面を仕上げます。'),
  D('Glass insulators → single-tube gain test → controller rack. Keep one motor in stock for the driven test.',
    'ガラス碍子 → 単管の増幅試験 → 制御器の架。制御試験用にモーターを 1 基在庫に残してください。'),
  D('Choose drives and control. Mining rovers leave the bay, builders occupy a rail slot. Install other machines on a frame.',
    '駆動と制御を選びます。採掘ローバーは格納庫から出庫、結合ロボットはレールに据付。ほかの機械はセルに設置します。'),
  D('Assemble a second machine → send a builder from the dock → check power priorities and available capacity.',
    '2 基目を組立 → 結合ロボットがドックから運んで設置 → 給電の優先度と生産能力を確認。'),
  D('Wind → measure → wire the furnace trip','巻線 → 位置検出 → 焼結炉の非常停止を配線'),
  D('Choose ferrite or test a lunar blank → align a motor','輸入フェライトまたは材料試験に合格した鉄心 → モーターの位置合わせ'),
  D('Make a converter → mount on the dock → select a load','変換器とリアクトルを製造 → ドックに据付 → 制御する負荷を選択')
 ][metalTab-8]:optical?
  D('Deep electrolysis → clarify slag → anneal glass　/　Pt nozzle → tow → cloth',
    '高電圧電解 → スラグの脱鉄・脱チタン → 透明板の徐冷　／　白金ノズル → 繊維束 → 織物')+'<br>'+
  D('Refine Si before casting → deposit on glass → wire and mount. Use dark glass for front-surface mirrors.',
    '鋳塊を作る前に Si を精製 → ガラスに蒸着 → 配線・架台組立。表面鏡には暗い玄武岩質板を使用。'):
  D('Coarse grains → Fe–Si → mold + cast → rod → machine tie rods','粗い粒 → 鉄・ケイ素電解 → 砂型と鋳塊 → 棒 → タイロッド切削')+'<br>'+
  D('Ingot → wire → electron beam → finish → wheel set','鋳塊 → ワイヤ → 電子ビーム積層 → 切削仕上げ → 車輪一式')
 const machines=factory?[
  ['mre','extruder','lathe','glassworks','bearing','lubricant','finishKit','tester'],
  ['glassworks','lathe','cathode'],
  ['chip','driver','sensor','seal','cameraKit','pack'],
  ['chip','driver','sensor','seal','lining','electrode','nozzle'],
  ['chip','contactKit','extruder','lathe','glassworks'],['tester','ferrite','chip'],['inverterKit','driver','bearing']
 ][metalTab-8]:optical?['glassworks','coater','nozzle','crucible','dopant','controller','harness']:['mre','extruder','lathe','ebm','anode']
 const elements=metalTab>=12
 const tests=metalTab===12?[[D('Position measurement','位置の測定'),m.sensed],[D('Furnace cutoff','焼結炉の非常停止'),m.tripped]]:
  metalTab===13?[[D('Motor alignment','モーターの位置合わせ'),m.coreAligned]]:metalTab===14?[[D('Power control','電力の調節'),m.regulated]]:[]
 const testStatus=tests.map(([label,done])=>label+(done?D(' completed',' 済み'):D(' not yet tested',' 未実施'))).join('　')
 const experiment=metalTab===12?'lvdt':metalTab===13?'core':'amp'
 return '<section id="metalFlow">'+
  overview('<b>'+D(...group)+'</b>'+(testStatus?'<small>'+testStatus+'</small>':'')+
   '<small>'+D('Production line · ','製造ライン ・ ')+job+'</small>'+
   (elements?'<small>'+route+'</small>':''))+
  actions(elements?button('notebook:'+experiment,D('Open bench notebook','実験ノートを開く')):button('port',D('Sell sheet / oxygen','鋼板・酸素を販売')),
   button('goals',D('Long-term questions','長い目で考える')),button('supply',D('Plan supply flight','補給便を計画')))+
  fold('branch',D('Choose a product group','加工する材料・機械を選ぶ'),'<div class="prod-tools"><div>'+groups.map(entry).join('')+
   (elements?button('port',D('Sell sheet / oxygen','鋼板・酸素を販売')):'')+'</div></div>')+
  '<details class="panelFold" data-section="tools"><summary>'+D('Tools, stock and power','設備・材料の在庫と電力')+'</summary>'+
  (elements?'':'<div class="metal-route">'+route+'</div>')+
  '<div class="prod-tools"><div>'+machines.map(chip).join('')+'</div></div>'+
  (!e.mre?'<p>'+D('One medium flight can carry the cell, extruder and machine tool. Mining rover arms fit each set at the hopper.',
   '中型便 1 回で電解炉・押出機・切削機を運べます。採掘ローバーがホッパーで据え付けます。')+'</p>':'')+
  '<div class="prod-stock">'+item(partIcon('tailings',name('tailings'))+D('Coarse grains','粗い粒'),num(w.tailings)+' kg')+item('Fe',num(w.tailingsFe)+'%')+
  item('Ti',num(w.tailingsOre/2)+'%')+item(partIcon('feed',name('feed'))+D('Moon-made sinter feed','月で作った焼結材'),num(w.feed-w.packedFeed)+' kg')+
  item(partIcon('oxygen',name('oxygen'))+'O₂',num(w.oxygen)+' / '+oxygenCapacity(w)+' kg')+'</div>'+
  (stock?'<div class="prod-stock">'+stock+'</div>':'')+
  (bars.length?'<small>'+D('Rod lengths','棒の長さ')+'　'+bars.join(' · ')+'</small>':'')+
  (m.lastProof?'<small>'+D('Last bend test','直近の曲げ試験')+'　'+name(m.lastProof.id)+' · '+m.lastProof.load+' N · '+
    (m.lastProof.pass?D('Passed','合格'):D('Rejected for remelt','不合格・再溶解へ'))+'</small>':'')+
  (m.ready?'<div class="prod-tools"><strong>'+partIcon(m.ready.id,name(m.ready.id))+name(m.ready.id)+'　'+(m.ready.id==='lRover'?
    D('Ready to roll. Clear the bay.','出庫待ち。搬出口を空けてください。'):
    D('Waiting for a clear rail slot. Finish work and release manual control.','据付待ち。作業の終了後に遠隔操作を解除してください。'))+
   '</strong><div>'+button('fleet',D('Fleet','配車'))+'</div></div>':'')+
  '<small>'+D('The oxygen plant draws from the same coarse grains. Anode gas exceeding tank space vents to vacuum. Heating and plate cooling change the rated times shown.',
  '酸素抽出装置と粗い粒を共用。タンクに収まらない酸素は放出します。時間は定格時の目安で、予熱と造形台の放熱で変わります。')+'</small>'+
  (e.mre?'<div class="prod-tools"><strong>'+job+' · '+num(r?.kw||0)+' kW</strong><div>'+
   (j?button('metal:pause',m.paused?D('Resume','再開'):D('Pause','中断')):'')+
   button('metal:hold',D('Keep hot','保温')+(m.hold?' ON':' OFF'),m.hold?'sel':'')+'</div></div>'+
   '<div class="prod-stock">'+item(D('Bath','炉内'),Math.round(m.T-273.15)+' °C')+item(D('Platen','造形台'),Math.round(m.bed)+' K')+
   item(D('Anode','陽極残量'),num(100*m.anode)+'%')+item(D('Slag','スラグ'),num(m.slag)+' / '+METAL.slag+' kg')+
   item(D('Panel','放熱板'),num(r?.panel||0)+' / '+num(r?.rejection??panelKW)+' kW')+'</div>'+
   '<small>'+D('Heat input / leak ','加熱 / 熱損失 ')+num(heat)+' / '+num(r?.loss||0)+' kW　'+D('Cycles ','熱サイクル ')+num(m.cycles)+
   D(' · total energy ',' ・ 累計電力量 ')+num(m.energy.electric/3.6e6)+' kWh　'+D('O₂ vented ','O₂ 放出 ')+num(m.vented)+' kg　'+
   D('Dock slag / spent molds ','排出済みスラグ / 使用済み型 ')+num(m.dumped)+' / '+m.spent+' kg</small>':'')+
  (optical?'<div class="prod-stock">'+(e.glassworks?item(D('Glass','ガラス'),Math.round(m.glassT)+' K'):'')+item(D('Slag Fe / Ti','スラグ中 Fe / Ti'),num(m.slagFe)+' / '+num(m.slagTi)+' kg')+
   item(D('Alloy Si','合金中 Si'),num(m.alloySi,3)+' kg')+(e.glassworks?item(D('Pt nozzle','白金ノズル'),num(m.nozzle*100)+'%'):'')+
   (e.coater?item(D('Crucible','るつぼ'),num(m.crucible*100)+'%'):'')+item(D('Glass heater','ガラス保温・再加熱'),num(r?.reheat||0,3)+' kW')+'</div>':'')+
  (j?.stage==='control'?'<div class="prod-stock">'+item(D('Control commands','制御指令'),j.commands||0)+item(D('Motor turns','モーター回転数'),num(j.turns||0))+'</div>':'')+
  winding+'</details>'+(factory?fold('design',elements?D('Test circuits & controls','試験回路と制御'):D('Design and parts','設計と部品'),designIntro(w,ui)):'')+
  '<details class="panelFold" data-section="make"><summary>'+D('Materials, time and manufacturing orders','必要な材料と時間・製造の指示')+
   '<span class="recipePreview">'+[...new Set(group[2].map(recipePart))].map(k=>'<span>'+partIcon(k,name(k))+'<span>'+name(k)+'</span></span>').join('')+'</span></summary>'+
  '<div class="metal-recipes'+(factory?' machineRecipes':'')+'" data-tab="'+metalTab+'">'+cards+'</div><p><small>'+(factory?D(
   'Check input stocks and the circuit schedule. The reported times assume rated power. Power commutation uses imported electronics.',
   '材料の在庫と電力の時間割を確認してください。表示時間は定格時の目安。転流には地球製の電力変換器を使います。'):optical?D('One transfer arm and power circuit. The polar vacuum replaces a chamber. The builder delivers finished sets from the dock.',
  '電解炉の移載アーム・回路を共用。月面の真空を利用し蒸着容器を省きます。完成品はドックから結合ロボットが運搬。'):
  D('Printer · 600 × 600 × 400 mm. Up to 2 kg/h. Radiation limits deposition at 900 K. Returns go to remelt.',
  '造形範囲 600 × 600 × 400 mm、最大 2 kg/h。900 K で放射冷却に応じて減速。切りくずは再溶解できます。'))+'</small></p>'+
  '</details>'+fold('install',D('Installation & replacements','設置と部品の交換'),mounts(w,{D,ja,button,duration}))+'</section>'
}
function mounts(w,{D,ja,button,duration}){
 const title=id=>id.startsWith('builder')?D('Builder ','結合ロボット ')+builderLabel(+id.slice(7)):
  id.startsWith('rover')?D('Mining rover ','採掘ローバー ')+(Number(id.slice(5))+1):id==='tank'?D('Tank','タンク'):D('Radiator','放熱板')
 const rows=[]
 const active=w.maintenance?.active
 const service=actors(w).map(id=>{
  const builder=id.startsWith('builder'),index=Number(id.slice(builder?7:5))
  const b=builder?w.metal.builders[index]:w.rovers[index].machine
  if(!b||w.health?.[id]?.stripped)return ''
  const part=exchangePart(b)
  return button('exchange:'+(builder?'builder:':'rover:')+index,
   partIcon(part,metalName(part,ja))+title(id)+' · '+num(100*b.wear)+'% · '+metalName(part,ja)+' × '+exchangeCount(b,part)+' ›',b.wear>=.8?'hot':'')
 }).join('')
 if(active?.action==='local')rows.push('<p>'+title(active.actor)+' → '+title(active.target)+'　'+metalName(active.part,ja)+
  '　'+num(100*active.progress)+'% '+button('cancelFit:'+active.number,D('Cancel','中止'))+'</p>')
 for(const [part,n] of Object.entries(w.metal.stock)){
  if(n<1||exchangeParts.includes(part))continue
  if(machineSpecs[part]||['pv','reflector','insulation'].includes(part)){
   rows.push(button('kit:'+part,partIcon(part,metalName(part,ja))+metalName(part,ja)+' × '+n+' → '+D('Build','設置')))
   continue
  }
  if(['beam','column','tie','brace'].includes(part)){
   rows.push(button('member:'+part,partIcon(part,metalName(part,ja))+metalName(part,ja)+' → '+D('Construction','建設'),'',!w.cells.length))
   continue
  }
  if(part==='cable'){
   rows.push(button('port',partIcon(part,metalName(part,ja))+D('Al line → guest','月で作ったアルミ線で客機に給電する'))+(w.realism.remote&&!w.fission?.ready&&!w.fission?.extension?button('fission',D('Extend HV line','高圧線延長')):''))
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
  rows.push('<div class="prod-tools"><b>'+partIcon(part,metalName(part,ja))+label+'</b><select aria-label="'+label+'" id="fit-'+part+'">'+options.join('')+'</select>'+
   button('fitMetal:'+part,D('Install','組み込む'),'',!!active||!options.some(s=>!s.includes('disabled')))+'</div>')
 }
 return (service?'<div class="prod-tools"><b>'+D('Lunar vehicle service','月で作った機体の駆動・制御部品を交換する')+'</b><div>'+service+'</div></div>':'')+
  '<div class="prod-tools"><b>'+D('Fit lunar parts','月で作った部品を取り付ける')+'</b><div>'+button('fleet',D('Fleet','配車'))+button('category:structure',D('Structure','構造'))+'</div></div>'+
  '<small>'+D('Park the target by the hopper. Choose worker → target. Reuse Earth bearings, motors, electronics and seals. The shell needs a tank with valves.',
  'ホッパーに対象を停車し、担当機 → 取付先を選びます。軸受・モーター・電子部品・シールは地球製を再使用。タンク殻には弁付きの輸入タンクが必要です。')+'</small>'+
  rows.join('')
}
