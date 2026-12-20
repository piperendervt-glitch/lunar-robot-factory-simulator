import {roverModel,roverSpec,roverPreview,roverPresets,CHARGE_EFF,DISCHARGE_EFF,CELL_EFF,PACK_WH_KG} from './rover.mjs'
import {roverCargo} from './supply.mjs'
import {assemblyWork} from './realism.mjs'
import {kits,specs} from './power.mjs'

const num=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const kg=m=>num(m)+' kg'
const lineWatts=kits.reduce((sum,k)=>sum+specs[k].kw*1000,0)

// Both launch manifests and the lunar assembly line edit a private draft.
// Applying the latter issues a command and never changes a vehicle in use.
export function editRover(host,{D,spec,realism,economy,world,advice,apply}){
 let draft=roverSpec(spec)
 const none=D('None','なし')
 const presetNames={near:D('Local mining','近場で採掘'),ice:D('Long trips & ice','遠出・氷取り'),haul:D('Transport','運搬')}
 const sizes={small:D('Small','小'),medium:D('Medium','中'),large:D('Large','大')}
 const mounts={none,side:D('Upright on sides','側面に立てる'),top:D('Upward','上向き'),track:D('Sun-tracking mast','追尾マスト')}
 const fields=[
  ['size',D('Chassis','車体の大きさ'),sizes],
  ['cap',D('Tray capacity','荷台の容量'),[100,150,200,250,300],' kg'],
  ['width',D('Bucket width','バケットの幅'),[0,.4,.6,.8],' m'],
  ['pmax',D('Motor rating','モーターの定格'),[300,500,800],' W'],
  ['pack',D('Battery','電池の容量'),[.6,1.2,2.4,5.42],' kWh'],
  ['mount',D('Solar panels','太陽電池の取り付け方'),mounts],
  ['panels',D('Side panels','側面の枚数'),[1,2,3],D('',' 枚')],
  ['area',D('Area per panel','1 枚の面積'),[.2,.4,.6],' m²']
 ]
 const equipment={relay:D('Radio relay','通信の中継'),camera:D('Camera','カメラ'),lamps:D('Lights','照明'),
  heater:D('Heater','保温'),arm:D('Robot arm','ロボット腕')}
 const option=(value,label)=>'<option value="'+value+'">'+label+'</option>'
 const field=([key,label,values,units])=>'<label>'+label+'<select name="'+key+'">'+
  (Array.isArray(values)?values.map(v=>option(v,v?v+units:none)):Object.entries(values).map(([v,t])=>option(v,t))).join('')+
  '</select></label>'
 host.className='roverEditor'
 host.innerHTML='<div class="roverChoices">'+Object.entries(presetNames).map(([k,t])=>
   '<button type="button" data-fit="'+k+'">'+t+'</button>').join('')+
  '<button type="button" data-fit="default">'+D('Restore default','既定に戻す')+'</button></div>'+
  '<div class="roverGrid"><div><div class="roverFields">'+fields.map(field).join('')+'</div>'+
  '<div class="roverOptions">'+Object.entries(equipment).map(([k,t])=>
   '<label><input type="checkbox" name="'+k+'">'+t+'</label>').join('')+'</div>'+
  '<small class="roverHint"></small><small class="roverAdvice red" role="status"></small></div>'+
  '<div class="roverSummary" aria-live="polite"></div></div>'+
  '<div class="roverApply"><small>'+(world?
   D('Applies to the next build. Order assembly from Operations.','次に組み立てる機体に適用します。組み立ての指示は「運営」から出してください。'):
   D('Applies to every rover on this flight. Set the quantity in the manifest.','この便の全機に適用します。台数は積み荷の欄で指定してください。'))+
  '</small><button type="button" class="hot" data-apply>'+D('Use this design','この構成を使う')+'</button></div>'
 const summary=host.querySelector('.roverSummary')
 const row=(label,value)=>'<div class="roverValue"><span>'+label+'</span><b>'+value+'</b></div>'
 const stock=(label,need,available)=>row(label,kg(need)+' <small class="'+(available<need?'red':'')+'">'+
  D('stock ','在庫 ')+kg(available)+'</small>')
 function update(){
  const model=roverModel(draft),p=roverPreview(draft,realism.drive)
  const {mass,volume,price}=roverCargo(draft,economy)
  for(const b of host.querySelectorAll('[data-fit]')){
   const preset=roverSpec(roverPresets[b.dataset.fit])
   b.setAttribute('aria-pressed',b.dataset.fit!=='default'&&Object.keys(preset).every(k=>draft[k]===preset[k]))
  }
  for(const input of host.querySelectorAll('select,input')){
   const k=input.name
   if(input.type==='checkbox')input.checked=draft[k]
   else{
    if(k==='cap')for(const opt of input.options)opt.disabled=roverSpec({...draft,cap:+opt.value}).cap!==+opt.value
    input.disabled=k==='panels'&&draft.mount!=='side'||k==='area'&&draft.mount==='none'
    input.value=input.disabled?'':draft[k]
   }
  }
  const hints=[]
  if(!draft.width)hints.push(D('No bucket for digging.','バケットがないため掘れません。'))
  if(!draft.arm)hints.push(D('Without an arm this rover cannot collect supply crates or charge another rover.','腕がないため補給便の箱を積み込めず、別のローバーへの現地充電もできません。'))
  if(draft.mount==='none')hints.push(D('Recharge at the hopper dock.','充電にはホッパー前のドックを使います。'))
  if(!draft.camera)hints.push(D('Without a camera the rover drives more slowly and has no onboard view for teleoperation.','カメラがないため走行速度が落ち、車載映像を使う遠隔操縦はできません。'))
  if(!draft.relay)hints.push(D('Direct radio only.','通信は直接接続のみです。'))
  host.querySelector('.roverHint').textContent=hints.join(' ')
  host.querySelector('.roverAdvice').textContent=advice?.(draft)||''
  const details=summary.querySelector('details')?.open
  summary.innerHTML='<div class="roverTotals">'+
   row(D('Rover mass','機体の総質量'),kg(mass))+row(D('Payload per trip','1 往復で運べる量'),kg(draft.cap))+'</div>'+
   row(D('Level speed · full','平地の速さ（満載）'),num(p.speed,3)+' m/s')+
   row(D('Grade limit · full','登れる勾配（満載）'),num(p.grade*100,1)+'%')+
   row(D('100 m out and back','片道 100 m の往復'),num(p.wh)+' Wh')+
   row(D('Power in sunlight','日なたでの発電'),num(p.solar,1)+' W')+
   row(D('Driving in shade','日陰で走れる時間'),num(p.hours,1)+' h')+
   row(D('Parked in darkness','暗所での待機時間'),num(p.dark,1)+' h')+
   (world?stock(D('Sinter feed','焼結材'),model.kit,world.feed)+stock(D('Imported parts','地球製の交換部品'),model.parts,world.spares)+
    row(D('Assembly · one line','1 ラインの組立時間'),num(assemblyWork({roverSpec:draft},model.kit)/lineWatts/3600)+' h'):
    row(D('Packed volume','積み込み容積'),num(volume,3)+' m³')+row(D('Price per rover','機体 1 台の価格'),num(price)+' Cr'))+
   '<small>'+D('Estimates for level driving, empty out and full back. Solar output assumes low Sun from the rear quarter.',
    '往復は平地を空荷で出て、満載で戻る目安です。発電は斜め後ろから低い太陽が当たる場合です。')+'</small>'+
   '<details'+(details?' open':'')+'><summary>'+D('Details and assumptions','詳細と仮定')+'</summary>'+
   row(D('Gross mass when full','満載時の総質量'),kg(mass+draft.cap))+
   row(D('Wheel diameter × width','車輪の径 × 幅'),num(model.D*1000)+' × '+num(model.b*1000)+' mm')+
   row(D('Ground pressure','接地圧'),num(p.pressure/1000)+' kPa')+
   row(D('Sinkage','沈み込み'),num(p.sink*1000)+' mm')+
   row(D('Total panel area','太陽電池の合計面積'),num(model.area*model.panels)+' m²')+
   row(D('Panel efficiency','太陽電池の効率'),num(100*CELL_EFF)+'%')+
   row(D('Battery mass','電池の質量'),kg(1000*draft.pack/PACK_WH_KG))+
   row(D('Assumed specific energy','重さあたりの容量（仮定）'),PACK_WH_KG+' Wh/kg')+
   row(D('Charge / discharge efficiency','充電効率 / 放電効率'),num(100*CHARGE_EFF)+'% / '+num(100*DISCHARGE_EFF)+'%')+
   '<small>'+D('Wheel estimates are for a full tray. The grade is the traction limit. Trip energy excludes digging, unloading and sunlight. Solar output uses clean panels and a Sun elevation of 2°, 45° off the rear. Shade assumes 80 K and a full battery, with controls and any installed heater on while waiting for cargo, lamps off.',
    '車輪の値は満載時、勾配は車輪が地面を押せる限界です。往復の電力量は掘削・荷降ろし・発電を除きます。発電は砂の付着なし、太陽高度 2°・真後ろから 45° で計算。日陰は 80 K、満充電で、荷待ち中は制御器と搭載した保温器を動かし、照明を切る仮定です。')+'</small>'+
   '</details>'
 }
 host.oninput=e=>{
  const {name,value,type,checked}=e.target
  const setting=type==='checkbox'?checked:typeof draft[name]==='number'?+value:value
  draft=roverSpec({...draft,[name]:setting})
  update()
 }
 host.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.fit){draft=roverSpec(roverPresets[b.dataset.fit]);update()}
  else if(b.hasAttribute('data-apply'))apply(draft)
 }
 update()
}
