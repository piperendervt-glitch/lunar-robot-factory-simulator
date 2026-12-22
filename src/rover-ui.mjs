import {roverModel,roverSpec,roverPreview,roverPresets,CHARGE_EFF,DISCHARGE_EFF,CELL_EFF,PACK_WH_KG} from './rover.mjs'
import {roverCargo,flights} from './supply.mjs'
import {BAY_VOLUME} from './manifest.mjs'
import {parkedHours,RECEIVER,PACK_LIMIT,BOARD_LIMIT} from './rover.mjs'
import {roverSolar} from './rover-field.mjs'
import {fieldSample} from './traverse.mjs'
import {durationLabel} from './rover-readout.mjs'
import {init} from './sim.mjs'
import {assemblyWork} from './realism.mjs'
import {kits,specs} from './power.mjs'
import {icon} from './icons.mjs'

const num=(n,d=2)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:d}):'—'
const kg=m=>num(m)+' kg'
const lineWatts=kits.reduce((sum,k)=>sum+specs[k].kw*1000,0)
const flightNumber=i=>String(i+1).padStart(2,'0')

// Guard the number of editors created from a typed quantity using the
// largest physical hold and the smallest chassis. The actual flight
// quote still checks each selected design against the chosen vehicle.
const hold=Math.max(BAY_VOLUME,...Object.values(flights).map(f=>f.volume))
const smallest=roverModel({size:'small'}).volume
const fits=n=>n*smallest<=hold
export function resizeRovers(list,n,copy){
 if(!Number.isSafeInteger(n)||n<0)return
 if(!fits(n))return 'volume'
 if(n<list.length)list.length=n
 while(list.length<n)list.push(roverSpec(copy))
}
export function flightDesigns(list,economy,D,button,key,overflow){
 if(overflow)return '<small class="red">'+D('Even the smallest rovers would not fit. Totals use standard rovers.',
  '小型の機体でも貨物室に入りません。合計は標準機で計算しています。')+'</small>'
 if(!list.length)return '<small>'+D('Set the rover quantity below to configure each one.','下の欄で採掘ローバーの台数を増やすと、1 台ずつ構成を選べます。')+'</small>'
 return list.map((s,i)=>{
  const {mass,volume,price}=roverCargo(s,economy)
  const title=D('Rover ','採掘ローバー ')+flightNumber(i)
  return '<div class="flightDesign">'+button(i?key+':'+i:key,icon('cargo:rover',title,s)+D('Configure rover ','ローバーの構成 ')+flightNumber(i))+
   '<small>'+D('Tray ','荷台 ')+kg(s.cap)+' · '+s.pack+' kWh<br>'+kg(mass)+' · '+num(volume)+' m³ · '+num(price)+' Cr</small>'+
   (fits(list.length+1)?button('copyRover:'+i,D('+ Copy','＋ 同じ構成')):'')+'</div>'
 }).join('')
}

// Both launch manifests and the lunar assembly line edit a private draft.
// Applying the latter issues a command and never changes a vehicle in use.
export function editRover(host,{D,spec,list,index=0,realism,economy,world,site,reference,advice,apply}){
 let draft=roverSpec(list?list[index]:spec)
 const scene=site??world??init()
 const at=reference??{x:-1+1.7*(site?0:index),y:-3.6,a:-Math.PI/2}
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
   '<button type="button" data-fit="'+k+'">'+icon('cargo:rover',t,roverPresets[k])+t+'</button>').join('')+
  '<button type="button" data-fit="default">'+D('Restore default','既定に戻す')+'</button></div>'+
  '<div class="roverGrid"><div><div class="roverFields">'+fields.map(field).join('')+'</div>'+
  '<div class="roverOptions">'+Object.entries(equipment).map(([k,t])=>
   '<label><input type="checkbox" name="'+k+'">'+t+'</label>').join('')+'</div>'+
  '<small class="roverHint"></small><small class="roverAdvice red" role="status"></small></div>'+
  '<div class="roverSummary" aria-live="polite"></div></div>'+
  '<div class="roverApply"><small>'+(world?
   D('Applies to the next build. Order assembly from Operations.','次に組み立てる機体に適用します。組み立ての指示は「運営」から出してください。'):
   D('Rover ','この便のローバー ')+flightNumber(index)+(list?.length>1?
    '<br><label><input type="checkbox" data-all> '+D('Apply to all rovers on this flight','この便の全機に適用する')+'</label>':''))+
  '</small><button type="button" class="hot" data-apply>'+D('Use this design','この構成を使う')+'</button></div>'
 const summary=host.querySelector('.roverSummary')
 const all=host.querySelector('[data-all]')
 const selection=()=>list?list.map((s,i)=>(i===index||all?.checked)?roverSpec(draft):s):draft
 const row=(label,value)=>'<div class="roverValue"><span>'+label+'</span><b>'+value+'</b></div>'
 const stock=(key,label,need,available)=>row(icon('cargo:'+key,label)+label,kg(need)+' <small>'+
  D('stock ','在庫 ')+kg(available)+'</small>'+(available<need?'<small class="red"> '+D('short by ','不足 ')+kg(need-available)+'</small>':''))
 function update(){
  const model=roverModel(draft),p=roverPreview(draft,realism.drive)
  const {mass,volume,price}=roverCargo(draft,economy)
  for(const b of host.querySelectorAll('[data-fit]')){
   const preset=roverSpec(roverPresets[b.dataset.fit])
   b.setAttribute('aria-pressed',Object.keys(preset).every(k=>draft[k]===preset[k]))
  }
  for(const input of host.querySelectorAll('[name]')){
   const k=input.name
   if(input.type==='checkbox')input.checked=draft[k]
   else{
    if(k==='cap')for(const opt of input.options)opt.disabled=roverSpec({...draft,cap:+opt.value}).cap!==+opt.value
    input.disabled=k==='panels'&&draft.mount!=='side'||k==='area'&&draft.mount==='none'
    input.value=input.disabled?'':draft[k]
   }
  }
  const hints=[]
  if(!draft.heater)hints.push(D('Without a heater the battery can be damaged even while charged.','保温なしでは残量があっても冷えて電池が傷みます。'))
  if(!draft.width)hints.push(D('No bucket for digging.','バケットがないため掘れません。'))
  if(!draft.arm)hints.push(D('Without an arm this rover cannot collect supply crates or charge another rover.','腕がないため補給便の箱を積み込めず、別のローバーへの現地充電もできません。'))
  if(draft.mount==='none')hints.push(D('Recharge at the hopper dock.','充電にはホッパー前のドックを使います。'))
  if(!draft.camera)hints.push(D('Without a camera the rover drives more slowly and has no onboard view for teleoperation.','カメラがないため走行速度が落ち、車載映像を使う遠隔操縦はできません。'))
  if(!draft.relay)hints.push(D('Direct radio only.','通信は直接接続のみです。'))
  host.querySelector('.roverHint').textContent=hints.join(' ')
  host.querySelector('.roverAdvice').textContent=advice?.(selection())||''
  const details=summary.querySelector('details')?.open
  const probe={x:at.x,y:at.y,a:at.a,spec:draft},sample=fieldSample(scene,probe)
  const here=scene.terrain.estimated||at.stale?D('No reading','未受信'):
   durationLabel(parkedHours(model,model.pack,sample.kelvin,roverSolar(scene,probe,scene.sun),sample.heatLoss),D)
  summary.innerHTML='<div class="roverTotals">'+icon('cargo:rover',D('Rover','採掘ローバー'),draft)+'<div>'+
   row(D('Rover mass','機体の総質量'),kg(mass))+row(D('Payload per trip','1 往復で運べる量'),kg(draft.cap))+'</div></div>'+
   row(D('Level speed · full','平地の速さ（満載）'),num(p.speed,3)+' m/s')+
   row(D('Grade limit · full','登れる勾配（満載）'),num(p.grade*100,1)+'%')+
   row(D('100 m out and back','片道 100 m の往復'),num(p.wh)+' Wh')+
   row(D('Power in sunlight','日なたでの発電'),num(p.solar,1)+' W')+
   row(D('Driving in shade','日陰で走れる時間'),num(p.hours,1)+' h')+
   row(D('Parked in darkness','暗所での待機時間'),num(p.dark,1)+' h')+
   row(reference?D('At selected rover','選択中の機体の位置で待機'):D('At landing site','着陸地点で待機'),here)+
   (world?stock('feed',D('Sinter feed','焼結材'),model.kit,world.feed)+stock('spares',D('Imported parts','地球製の交換部品'),model.parts,world.spares)+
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
   row(D('Standby (assumed)','待機電力（仮定）'),RECEIVER+' W')+
   row(D('Insulated area (assumed)','断熱面積（仮定）'),num(model.skin,3)+' m²')+
   row(D('Cold limits (assumed) · battery / board','耐寒下限（仮定）電池 / 基板'),PACK_LIMIT+' / '+BOARD_LIMIT+' K')+
   '<small>'+D('Wheel estimates use a full tray. Trip energy excludes digging, unloading and sunlight. Solar output assumes clean panels, 2° elevation and 45° off the rear. Shade driving uses 80 K. Parked estimates assume a full battery, lights and camera off, no dock, 293 K inside and either 78 K darkness or unchanged local conditions. Cold damage halves capacity and can stop the controller.',
    '車輪は満載時、往復の電力量は掘削・荷降ろし・発電を除きます。発電は砂の付着なし、太陽高度 2°・真後ろから 45°。日陰走行は 80 K。待機は満充電、照明とカメラは切、ドックなし、機内 293 K で暗所 78 K またはその地点の日照と地表温度が続く仮定です。下限を下回ると電池は容量が半分になり、基板は故障します。')+'</small>'+
   '</details>'
 }
 host.oninput=e=>{
  const {name,value,type,checked}=e.target
  const setting=type==='checkbox'?checked:typeof draft[name]==='number'?+value:value
  if(name)draft=roverSpec({...draft,[name]:setting})
  update()
 }
 host.onclick=e=>{
  const b=e.target.closest('button')
  if(!b)return
  if(b.dataset.fit){draft=roverSpec(roverPresets[b.dataset.fit]);update()}
  else if(b.hasAttribute('data-apply'))apply(selection())
 }
 update()
}
