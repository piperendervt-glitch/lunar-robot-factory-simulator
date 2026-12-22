import {lineIds} from './machines.mjs'
import {metalName} from './metallurgy.mjs'
import {metalStage} from './metal-ui.mjs'
import {availableSet,factoryQuote} from './factories.mjs'
import {planProduct,planStock} from './production-plan.mjs'
import {metalGroups} from './production-items.mjs'
import {fold} from './panel.mjs'
import {sidings} from './builder-berths.mjs'

const n=value=>Number(value.toFixed(2))
const label=(id,D)=>id?D('Workshop #','工場 #')+id:D('Main workshop','主工場')
function assembly(w,{D,button,ja}){
 const next=availableSet(w),count=Object.values(next).filter(Boolean).length
 const rows=lineIds.map(k=>{
  const choices=w.cells.filter(c=>c.k===k&&c.machine&&!c.factory)
  return '<label><span>'+metalName(k,ja).replace(/^(Moon-made |月で作った)/,'')+'</span>'+
   (choices.length?'<select data-unit="'+k+'">'+choices.map(c=>'<option value="'+c.id+'"'+(next[k]===c.id?' selected':'')+'>#'+c.id+'</option>').join('')+'</select>':
   button('metals:'+(lineIds.indexOf(k)<3?10:11)+':'+k,D('Make or install','製造・設置')) )+'</label>'
 }).join('')
 return fold('connect',D('Assign installed machines','一式に使う設備を選ぶ')+' · '+count+' / '+lineIds.length,
  '<p>'+D('Choose one of each on the connected frames. Assigned machines leave the main workshop. Work starts only with an order.',
   'つながった区画から各 1 台を選びます。独立させた設備は主工場の応援から外れます。仕事は指示を出したときだけ始まります。')+'</p>'+
  '<div class="seedUnits">'+rows+'</div>'+button('factory:connect:0',D('Run as a separate workshop','独立した工場にする'),'',count!==lineIds.length))
}
const weighed=new Set(['iron','aluminium','titanium','lowSi','coreStrip','ingot','rod','wire','plate','fiber','insulators','silicon','dose'])
function planEditor(w,f,{D,button,ja}){
 const id=f?.id||0,plan=f?f.schedule:w.productionPlan,rows=plan?.rows||[]
 const key=(action,i)=>'productionPlan:'+action+':'+id+(i==null?'':':'+i)
 const robot=k=>k==='lRover'||k==='lBuilder'
 const unit=k=>weighed.has(k)?'kg':robot(k)?D('in fleet','台'):D('units','個')
 const reason=plan?.paused?D('Plan paused','計画停止中'):({
  material:D('Waiting for materials or equipment','材料・設備待ち'),earth:D('Waiting for Earth parts','地球製部品待ち'),
  outlet:D('Waiting for space','搬出口・置き場待ち'),failure:D('Equipment failure','故障')
 })[plan?.reason]
 const title=recipe=>{
  const k=planProduct(recipe)
  if(robot(k))return metalName(recipe,ja)+D(' · includes Earth units','・地球製を含む総台数')
  return metalName(recipe,ja)+(k===recipe?'':' → '+metalName(k,ja))
 }
 const choices=metalGroups.map(([en,jp,ids])=>{
  const options=ids.filter(planProduct).map(recipe=>
   '<option value="'+recipe+'">'+title(recipe)+' ('+unit(planProduct(recipe))+')</option>').join('')
  return options?'<optgroup label="'+D(en,jp)+'">'+options+'</optgroup>':''
 }).join('')
 const list=rows.map(({recipe,target},i)=>{
  const stock=planStock(w,f,recipe)
  const name=title(recipe)
  return '<li id="plan-row-'+id+'-'+i+'"><b>'+(i+1)+'</b><div>'+name+'<small>'+
   (robot(recipe)?D('Fleet / target ','台数 / 目標 '):D('Stock / target ','在庫 / 目標 '))+
   Number(stock.toPrecision(6))+' / '+target+' '+unit(planProduct(recipe))+'</small></div>'+
   '<div class="flex wrap">'+button(key('up',i),'↑','',!i,D('Raise priority of ','優先順を上げる　')+name)+
   button(key('down',i),'↓','',i===rows.length-1,D('Lower priority of ','優先順を下げる　')+name)+
   button(key('select',i),D('Edit','編集'))+button(key('remove',i),D('Remove','削除'))+'</div></li>'
 }).join('')
 return '<section class="seedPlan"><div class="spread wrap"><strong>'+D('Production plan','生産計画')+
  (reason?' · '+reason:'')+'</strong>'+
  (rows.length||plan?.paused?button(key('pause'),plan.paused?D('Resume plan','計画を再開'):D('Pause plan','計画を停止'),plan.paused?'sel':''):
   '<small>'+D('No repeat orders','繰り返しの指示なし')+'</small>')+'</div>'+
  '<small>'+D('Refill stock in priority order, skipping rows without supplies. Pausing the plan lets the current batch finish.',
    '在庫が目標を下回り、材料がそろった品目を上から順に作ります。計画を止めても作業中の 1 件は続きます。')+'</small>'+
  (list?'<ol>'+list+'</ol>':'')+
  '<div class="planFields"><label>'+D('Product','品目')+'<select id="plan-recipe-'+id+'">'+choices+'</select></label>'+
  '<label>'+D('Stock target','目標在庫')+'<input id="plan-target-'+id+'" type="number" step="any" min="0" value="1" required></label>'+
  '<span id="plan-add-'+id+'">'+button(key('add'),D('Add row','行を追加'))+'</span>'+
  '<span id="plan-edit-'+id+'" class="flex wrap" hidden><b></b>'+button(key('edit'),D('Apply','変更を反映'))+
  button(key('cancel'),D('Cancel','取り消す'))+'</span></div>'+
  '<span role="status" class="red" id="plan-notice-'+id+'"></span></section>'
}
function workshop(w,f,r,ui){
 const {D,ja,button}=ui,id=f?.id||0,m=f?.metal||w.metal,j=m.job
 const cmd='factory:order:'+id+':'
 const status=f?.transfer?D('Transferring materials','材料を移載中'):j?metalStage(j,D)+' '+n(j.p*100)+'%':''
 const title=label(id,D)
 const waiting=m.ready?metalName(m.ready.id,ja)+D(' · Waiting for space',' ・ 搬出口・置き場待ち'):D('Idle','待機中')
 const summary='<header><strong>'+title+'</strong><b>'+(j?metalName(j.id,ja)+' · '+status:waiting)+'</b></header>'+
  '<small>'+n(r?.kw||0)+' kW · '+D('Bath ','浴温 ')+n(m.T)+' K · Fe–Si '+n(m.stock.iron)+' kg · '+D('Slag ','スラグ ')+n(m.slag)+' kg · '+
  D('Anode ','電極残量 ')+n(100*m.anode)+'% · '+D('Nozzle ','ノズル残量 ')+n(100*m.nozzle)+'% · '+D('Radiator ','放熱板 ')+n(r?.panel||0)+' kW</small>'
 const choices=j?'<option value="'+j.id+'">'+metalName(j.id,ja)+'</option>':
  metalGroups.map(([en,jp,ids])=>'<optgroup label="'+D(en,jp)+'">'+ids.map(k=>{
  const q=factoryQuote(w,f,k)
  const reason=({missing:D('Equipment','設備不足'),metal:D('Materials','材料不足'),feed:D('Feed','原料不足'),spares:D('Earth parts','地球製部品不足'),
   slag:D('Slag full','スラグ満杯'),anode:D('Anode','電極交換'),nozzle:D('Nozzle','ノズル交換'),busy:D('Busy','作業中'),
   slots:D('No rail berth','待機区画不足'),lock:D('Hoist unavailable','搬出口を使用できません')})[q.err]
  return '<option value="'+k+'">'+metalName(k,ja)+(reason?' · '+reason:'')+'</option>'
 }).join('')+'</optgroup>').join('')
 return '<article class="seedStation" id="station-'+id+'">'+summary+
  '<div>'+button(cmd+'pause',m.paused?D('Resume','再開'):D('Pause','一時停止'),m.paused?'sel':'',!j)+
  button(cmd+'hold',m.hold?D('Stop heating','保温を切る'):D('Keep bath hot','浴を保温'),m.hold?'sel':'')+
  (f?button('factory:assist:'+id,D('Return to main','主工場の応援に戻す'),'',!!j||!!m.ready||m.hold||!!f.schedule?.rows.length):'')+'</div>'+
  '<div><select aria-label="'+title+'" id="batch-'+id+'"'+(j?' disabled':'')+'>'+choices+'</select>'+
  button('factory:once:'+id,D('Make once','1 回製造'),'',!!j)+'</div>'+planEditor(w,f,ui)+'</article>'
}
export function factoryPanel(w,bus,ui){
 const {D,button}=ui
 return fold('seed',D('Seed factories','種工場')+' · '+D('Independent orders','工場ごとの指示'),
  '<div id="seedDesk"><small>'+D('Solid materials are shared. Molten iron and slag stay in their own furnace. Workshop numbers identify the transfer arm.',
   '固体の在庫は共用です。溶けた鉄とスラグは各炉に残ります。工場番号は移載腕の区画番号です。')+'</small>'+
   button('metals:11',D('Machine list and bills','設備一覧と部品表'))+assembly(w,ui)+
   (w.equipment.builder>=2?'<div>'+button('expandBuilders',D('Use empty rail ends for new builders','結合ロボットを空きレールに増設'),w.metal.expandBuilders?'sel':'')+
    '<small>'+D('Free sidings ','待機区画の空き ')+sidings(w).length+
    (w.metal.expandBuilders?D(' · Add to fleet',' ・ 増設優先'):D(' · Replace Earth or worn units first',' ・ 地球製か寿命に達した機体の交換を優先'))+'</small></div>':'')+
   workshop(w,null,bus.metal,ui)+
   (w.factories||[]).map((f,i)=>workshop(w,f,bus.factories?.[i],ui)).join('')+'</div>')
}
