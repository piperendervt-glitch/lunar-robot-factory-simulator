import {lineIds} from './machines.mjs'
import {metalName} from './metallurgy.mjs'
import {metalStage} from './metal-ui.mjs'
import {partName} from './machine-ui.mjs'
import {availableSet,factoryQuote} from './factories.mjs'
import {planProduct,planStock,shortage} from './production-plan.mjs'
import {metalGroups,recipePart,partIcon} from './production-items.mjs'
import {fold} from './panel.mjs'
import {sidings} from './builder-berths.mjs'
import {seedArt,seedGuide} from './seed-guide.mjs'

const n=value=>Number(value.toFixed(2))
const label=(id,D)=>id?D('Workshop #','工場 #')+id:D('Main workshop','主工場')
const issues=D=>({missing:D('Equipment missing','設備が足りない'),metal:D('Materials short','材料が足りない'),feed:D('Moon-made feed short','月で作った焼結材が足りない'),
 spares:D('Earth parts short','地球製の部品が足りない'),slag:D('Slag bin full: empty it first','スラグが満杯（先に排出）'),anode:D('Replace the anode first','電極の交換が先'),
 nozzle:D('Replace the nozzle first','ノズルの交換が先'),crucible:D('Replace the crucible first','るつぼの交換が先'),busy:D('Working','作業中'),slots:D('No free rail berth','待機区画が空いていない'),
 lock:D('Hoist unavailable','搬出口を使えない'),blocked:D('Exit blocked','搬出口がふさがっている'),impure:D('Alloy not suitable','合金の成分が合わない'),
 invalid:D('Not possible with this design','今の設計では作れない'),down:D('Base stopped','基地が停止中')})
// Quote as if the workshop were free, so that a plan made while it works
// still shows which materials are at hand.
const idle=o=>o.metal.job?{...o,metal:{...o.metal,job:null}}:o
const freeQuote=(w,f,k)=>f?factoryQuote(w,idle(f),k):factoryQuote(idle(w),null,k)
const minutes=(seconds,{D,duration})=>duration?D('about ','約 ')+duration(Math.max(60,Math.round(seconds/60)*60)):''
// Simple products with stock on hand. Each workshop is offered another one,
// so that two of them can be tried side by side.
const simple=['mold','bolt','cable','brace','cloth','wedge']
// What can be started now comes first, the quickest at the top. The rest
// keeps its usual groups with the reason beside each item.
function products(w,f,ids,title,ui){
 const {D,ja}=ui,reason=issues(D),ready=[],groups=metalGroups.map(([en,jp,list])=>{
  const rest=list.filter(ids).map(k=>{
   const {err,seconds}=freeQuote(w,f,k)
   if(!err){ready.push([k,seconds]);return ''}
   return '<option value="'+k+'">'+title(k)+' · '+(reason[err]||D('Not now','今は作れない'))+'</option>'
  }).join('')
  return rest?'<optgroup label="'+D(en,jp)+'">'+rest+'</optgroup>':''
 }).join('')
 ready.sort((a,b)=>a[1]-b[1])
 const offers=simple.filter(k=>ready.some(a=>a[0]===k)),turn=f?w.factories.indexOf(f)+1:0
 const first=offers[turn%(offers.length||1)]
 return (ready.length?'<optgroup label="'+D('Ready to make now','いま作れる物')+'">'+ready.map(([k,seconds])=>
  '<option value="'+k+'"'+(k===first?' selected':'')+'>'+title(k)+' · '+minutes(seconds,ui)+'</option>').join('')+'</optgroup>':'')+groups
}
// What goes in, what comes out and how long it takes for the selected job.
const loose=new Set(['feed','tailings','chips','slag','spent','residue','oxygen'])
export function orderPreview(w,f,id,ui){
 const {D,ja,duration}=ui
 const q=factoryQuote(w,f,id),item=([k,v])=>'<span>'+partIcon(k,partName(k,ja))+partName(k,ja)+' <b>'+Number(v.toPrecision(3))+' '+(loose.has(k)?'kg':unit(k,D))+'</b></span>'
 const used=Object.entries(q.input||{}).filter(a=>a[1]>1e-9),made=Object.entries(q.output||{}).filter(a=>a[1]>1e-9)
 const part=recipePart(id)
 return '<div class="seedFlow">'+(used.map(item).join('')||'<span>'+D('No materials','材料なし')+'</span>')+'<i>→</i>'+
  (made.map(item).join('')||'<span>'+partIcon(part,metalName(id,ja))+metalName(id,ja)+'</span>')+
  (q.seconds&&duration?'<small>'+minutes(q.seconds,ui)+D(' at full power','（電力が足りている時）')+'</small>':'')+'</div>'+
  (q.err&&q.err!=='busy'?'<small class="red">'+(issues(D)[q.err]||D('Cannot be made now','今は作れません'))+'</small>':'')
}
function assembly(w,{D,button,ja,seed}){
 const next=availableSet(w),count=Object.values(next).filter(Boolean).length
 const rows=lineIds.map(k=>{
  const choices=w.cells.filter(c=>c.k===k&&c.machine&&!c.factory)
  return '<label><span>'+metalName(k,ja).replace(/^(Moon-made |月で作った)/,'')+'</span>'+
   (choices.length?'<select data-unit="'+k+'">'+choices.map(c=>'<option value="'+c.id+'"'+(next[k]===c.id?' selected':'')+'>#'+c.id+'</option>').join('')+'</select>':
   button('metals:'+(lineIds.indexOf(k)<3?10:11)+':'+k,D('Make or install','製造・設置')) )+'</label>'
 }).join('')
 const more=count===lineIds.length?D('The set is complete.','一式そろっています。'):
  D((lineIds.length-count)+' kinds are still missing.','あと '+(lineIds.length-count)+' 種類です。')
 return fold('connect',D('Add a workshop: assign installed machines','新しい工場に使う設備を選ぶ')+' · '+count+' / '+lineIds.length,
  '<div class="seedSet"><p>'+D('One of each of the 12 Moon-made machines can become a separate workshop. The main workshop stays as it is. A new workshop does nothing until you give it a job. ',
   '月で作った 12 種類の設備を 1 台ずつ使うと、独立した工場にできます。主工場は今のまま残ります。分けただけでは動き出さず、仕事を頼むと動きます。')+'<b>'+more+'</b></p>'+
   (seed?.hidden?'':seedArt('set',D('Twelve machines become one workshop','12 台の設備が、1 つの工場になる')))+'</div>'+
  '<div class="seedUnits">'+rows+'</div>'+button('factory:connect:0',D('Run as a separate workshop','独立した工場にする'),count===lineIds.length?'hot':'',count!==lineIds.length))
}
const weighed=new Set(['iron','aluminium','titanium','lowSi','coreStrip','ingot','rod','wire','plate','fiber','insulators','silicon','dose'])
const robot=k=>k==='lRover'||k==='lBuilder'
const unit=(k,D)=>weighed.has(k)?'kg':robot(k)?D('in fleet','台'):D('pcs','個')
export const planNow=(w,f,recipe,{D})=>D('In the store now: ','倉庫にいま ')+Number(planStock(w,f,recipe).toPrecision(6))+' '+unit(planProduct(recipe),D)
function planEditor(w,f,ui){
 const {D,button,ja,seed}=ui,id=f?.id||0,plan=f?f.schedule:w.productionPlan,rows=plan?.rows||[],job=(f||w).metal.job
 const others=[w,...w.factories||[]].filter(a=>a!==(f||w)&&a.metal.job).map(a=>planProduct(a.metal.job.id))
 const key=(action,i)=>'productionPlan:'+action+':'+id+(i==null?'':':'+i)
 const title=recipe=>{
  const k=planProduct(recipe)
  if(robot(k))return metalName(recipe,ja)+D(' · includes Earth units','・地球製を含む総台数')
  return metalName(recipe,ja)+(k===recipe?'':' → '+metalName(k,ja))
 }
 const waits={material:D('Waiting for materials or equipment','材料か設備を待っています'),earth:D('Waiting for Earth parts','地球製の部品を待っています'),
  outlet:D('Waiting for space','置き場か搬出口が空くのを待っています'),failure:D('Equipment failure','設備の故障で止まっています')}
 const list=rows.map(({recipe,target},i)=>{
  const have=planStock(w,f,recipe),name=title(recipe),k=planProduct(recipe),{err}=freeQuote(w,f,recipe)
  const state=have>=target-1e-12?D('Enough in stock','足りています'):plan.paused?D('Plan paused','計画を止めています'):
   job&&planProduct(job.id)===k?D('Being made','作っています'):k!=='iron'&&others.includes(k)?D('Another workshop is making it','ほかの工場が作っています'):
   err?waits[shortage(err)]:D('Next in line','順番を待っています')
  return '<li id="plan-row-'+id+'-'+i+'"><b>'+(i+1)+'</b><div>'+partIcon(k,name)+name+
   '<div class="seedLevel"><i style="width:'+Math.min(100,100*have/target).toFixed(1)+'%"></i></div><small>'+
   (robot(recipe)?D('Fleet ','いまの台数 '):D('In stock ','いま '))+Number(have.toPrecision(6))+' / '+D('target ','目標 ')+target+' '+unit(k,D)+' · '+state+'</small></div>'+
   '<div class="flex wrap">'+button(key('up',i),'↑','',!i,D('Raise priority of ','優先順を上げる　')+name)+
   button(key('down',i),'↓','',i===rows.length-1,D('Lower priority of ','優先順を下げる　')+name)+
   button(key('select',i),D('Edit','編集'))+button(key('remove',i),D('Remove','削除'))+'</div></li>'
 }).join('')
 return '<section class="seedPlan"><div class="seedSet"><div><strong>'+D('Production plan','生産計画')+'</strong>'+
  '<p>'+D('Make more until the store holds the number you choose, and again whenever it drops. Rows are checked from the top. A row without materials is skipped.',
    '決めた数になるまで作り、減ったらまた作ります。上の行から順に調べ、材料が足りない行は飛ばします。')+'</p>'+
  (rows.length||plan?.paused?button(key('pause'),plan.paused?D('Resume plan','計画を再開'):D('Pause plan','計画を止める'),plan.paused?'sel':'')+
   (job?'<small>'+D('Pausing lets the current job finish.','止めても、作業中の 1 件は最後まで続きます。')+'</small>':''):'')+'</div>'+
  (list||seed?.hidden?'':seedArt('stock',D('An empty place on the shelf is refilled by the furnace','棚の空いた所を、炉が作り足して埋める')))+'</div>'+
  (list?'<ol>'+list+'</ol>':'')+
  '<div class="planFields"><label>'+D('Product','作る物')+'<select id="plan-recipe-'+id+'">'+products(w,f,planProduct,k=>title(k)+' ('+unit(planProduct(k),D)+')',ui)+'</select></label>'+
  '<label>'+D('Keep this many','この数まで')+'<input id="plan-target-'+id+'" type="number" step="any" min="0" value="1" required></label>'+
  '<span id="plan-add-'+id+'">'+button(key('add'),D('Add to plan','計画に加える'))+'</span>'+
  '<span id="plan-edit-'+id+'" class="flex wrap" hidden><b></b>'+button(key('edit'),D('Apply','変更を反映'))+
  button(key('cancel'),D('Cancel','取り消す'))+'</span></div><small id="plan-now-'+id+'"></small>'+
  '<span role="status" class="red" id="plan-notice-'+id+'"></span></section>'
}
function workshop(w,f,r,ui){
 const {D,ja,button}=ui,id=f?.id||0,m=f?.metal||w.metal,j=m.job
 const cmd='factory:order:'+id+':',title=label(id,D)
 const state=j?metalName(j.id,ja)+' · '+(m.paused?D('Paused','一時停止中'):f?.transfer?D('Carrying materials in','材料を運び込み中'):metalStage(j,D)+' '+Math.floor(j.p*100)+'%'):
  m.ready?metalName(m.ready.id,ja)+D(' · Waiting for space',' ・ 置き場か搬出口が空くのを待っています'):
  D('Idle · give it a job to start it','待機中 ・ 仕事を頼むと動きます')
 const choices=j?'<option value="'+j.id+'">'+metalName(j.id,ja)+'</option>':products(w,f,()=>true,k=>metalName(k,ja),ui)
 return '<article class="seedStation" id="station-'+id+'"><header><strong>'+title+'</strong>'+(f?button('jump:cell:'+id,D('Show me','場所を見る')):'')+'<b class="'+(j&&!m.paused?'run':'idle')+'">'+state+'</b></header>'+
  (j?'<div class="seedLevel"><i style="width:'+(100*j.p).toFixed(1)+'%"></i></div>'+(ui.liveWindows?'':'<small>'+D('Time stands still while this page is open. Close it to let the work go on.','この画面を開いている間、時間は止まっています。閉じると作業が進みます。')+'</small>'):'')+
  '<div class="seedOrder"><label>'+D('What to make','作る物')+'<select aria-label="'+title+'" id="batch-'+id+'"'+(j?' disabled':'')+'>'+choices+'</select></label>'+
  (j?button(cmd+'pause',m.paused?D('Resume','再開'):D('Pause','一時停止'),m.paused?'sel':''):button('factory:once:'+id,D('Make once','1 回だけ作る'),'hot'))+'</div>'+
  '<output id="order-'+id+'"></output>'+planEditor(w,f,ui)+
  fold('more-'+id,D('Furnace readings and controls','炉の状態と細かい操作'),
   '<small>'+n(r?.kw||0)+' kW · '+D('Bath ','炉の温度 ')+n(m.T)+' K · Fe–Si '+n(m.stock.iron)+' kg · '+D('Slag ','スラグ ')+n(m.slag)+' kg · '+
   D('Anode ','電極の残り ')+n(100*m.anode)+'% · '+D('Nozzle ','ノズルの残り ')+n(100*m.nozzle)+'% · '+D('Radiator ','放熱板 ')+n(r?.panel||0)+' kW</small>'+
   '<div class="seedMore">'+button(cmd+'hold',m.hold?D('Let the furnace cool','炉を冷ます'):D('Keep the furnace hot','炉を熱いまま保つ'),m.hold?'sel':'')+
   (f?button('factory:assist:'+id,D('Return to main','主工場に戻す'),'',!!j||!!m.ready||m.hold||!!f.schedule?.rows.length):'')+'</div>')+'</article>'
}
export function factoryPanel(w,bus,ui){
 const {D,button,seed}=ui
 return fold('seed',D('Seed factories','工場を増やす')+' · '+D('Add workshops, give each its own work','工場ごとに別々の仕事を頼む'),
  '<div id="seedDesk">'+seedGuide(w,seed||{seen:new Set()},ui)+assembly(w,ui)+
   workshop(w,null,bus.metal,ui)+
   (w.factories||[]).map((f,i)=>workshop(w,f,bus.factories?.[i],ui)).join('')+
   fold('seedRules',D('Details: shared stock, furnaces and builders','細かい決まり：共用の倉庫、炉、結合ロボット'),
    '<small>'+D('Solid materials are shared. Molten iron and slag stay in their own furnace. Workshop numbers identify the transfer arm.',
    '固体の在庫は共用です。溶けた鉄とスラグは各炉に残ります。工場番号は移載腕の区画番号です。')+'</small>'+
    button('metals:11',D('Machine list and bills','設備一覧と部品表'))+
    (w.equipment.builder>=2?'<div>'+button('expandBuilders',D('Use empty rail ends for new builders','結合ロボットを空きレールに増設'),w.metal.expandBuilders?'sel':'')+
     '<small>'+D('Free sidings ','待機区画の空き ')+sidings(w).length+
     (w.metal.expandBuilders?D(' · Add to fleet',' ・ 増設優先'):D(' · Replace Earth or worn units first',' ・ 地球製か寿命に達した機体の交換を優先'))+'</small></div>':''))+'</div>')
}
