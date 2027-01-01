import {icon} from './icons.mjs'
import {profiles,profileName} from './graphics.mjs'
import {MANIFEST} from './power.mjs'
import {levels,features,realism} from './realism.mjs'
import {autoDeveloper,canChooseAutoBase} from './auto-access.mjs'
import {autoOrderNotice,autoScope} from './auto-ui.mjs'
import {BASE,BAY_VOLUME,TANK,rockets,presets,items,firstQuote,outcomes,itemName,tierName} from './manifest.mjs'
import {economy,launchCost} from './economy.mjs'
import {GEO_SEED} from './geology.mjs'
import {siteLabel} from './winter-record.mjs'
import {roverCargo} from './supply.mjs'
import {windowNote} from './windows.mjs'
import {editRover,resizeRovers,flightDesigns} from './rover-ui.mjs'

const number=(n,places=0)=>Number.isFinite(n)?n.toLocaleString('en-US',{maximumFractionDigits:places}):'—'
const cr=n=>number(n,2)+' Cr'
const kg=n=>number(n,1)+' kg'
const button=(key,label,attrs='')=>`<button type="button" data-key="${key}" ${attrs}>${label}</button>`

// Side elevations share a scale and the same 17.5 m payload enclosure.
// Use the stage proportions and bands from launcher.mjs.
function vehicle(key,f){
 const s=f.scale
 const ref=id=>'url(#'+key+id+')'
 return `<svg viewBox="-10 -74 20 76" aria-hidden="true">
  <defs>
   <linearGradient id="${key}metal">
    <stop stop-color="#75879c"/><stop offset=".23" stop-color="#fff"/><stop offset=".58" stop-color="#d6e4ea"/><stop offset="1" stop-color="#50657d"/>
   </linearGradient>
   <linearGradient id="${key}shadow">
    <stop stop-color="#0b152a" stop-opacity=".24"/><stop offset=".22" stop-color="#fff" stop-opacity=".25"/><stop offset="1" stop-color="#081223" stop-opacity=".53"/>
   </linearGradient>
  </defs>
  <g transform="scale(${s})">
   <path fill="#99aaba" d="M-2.3 0l.4-2h4l.3 2h-1L1-1.5H.3L.5 0h-1l.2-1.5h-.8L-1.3 0Z"/>
   <path fill="${ref('metal')}" d="M-2.5-53h5v51h-5z"/>
   <path fill="#1a3347" d="M-2.5-52.7h5v2.4h-5zm0 19.4h5v1.3h-5zm0 5.1h5v2.6h-5zm0 24.6h5v2h-5z"/>
   <path fill="#243849" d="M-1-32h2v3.8h-2Z"/>
   <path fill="#c26532" d="M-2.5-40h5v5.6h-5z"/>
   <path fill="#ff702d" d="M-2.5-4.6h5v.9h-5zm0-24h5v.5h-5zm0-22h5v.5h-5z"/>
   <path fill="${ref('shadow')}" d="M-2.5-53h5v51h-5z"/>
   <path stroke="#6c8290" stroke-width=".18" d="M-2.5-21h5m-5 8h5m-5 4h5M1.3-27v23m-3.8-41h5"/>
   <path stroke="#d7e1ea" stroke-width=".5" d="M-2.7-52v1.4m5.4-1.4v1.4M-2.7-31v2m5.4-2v2"/>
  </g>
  <g transform="translate(0 ${-53*s})">
   <path fill="${ref('metal')}" d="M-2.6 0v-10Q-2.6-14 0-17.5Q2.6-14 2.6-10V0Z"/>
   <path fill="#f16d24" d="M-2.6-1.35h5.2v1.1h-5.2ZM-.45-16.8L0-17.5l.45.7Z"/>
   <path stroke="#536677" stroke-width=".19" d="M-2.6-5.7h5.2"/>
  </g>
 </svg>`
}

// A graphics change also comes from Settings. Keep the manifest, focus and
// partially edited fields intact when reflecting the current profile.
export function showPlanQuality(panel,quality,D){
 for(const b of panel.querySelectorAll('[data-key^="planQuality:"]')){
  const selected=b.dataset.key==='planQuality:'+quality
  b.setAttribute('aria-pressed',String(selected))
  b.classList.toggle('sel',selected)
 }
 panel.querySelector('output').textContent=profileName(quality,D)
}

export function planner(element,ja,handlers){
 const D=(en,jp)=>ja?jp:en
 const get=id=>element.querySelector('#'+id)
 const title=(n,en,jp)=>`<h2><span>${n}</span> ${D(en,jp)}</h2>`
 let tier=presets.standard.tier
 let settings=realism(),details=false,seed=GEO_SEED,designs=[],autoBase=false,autoOrders=false
 function automation(){
  const eligible=canChooseAutoBase(settings.preset)
  if(!eligible)autoBase=false
  if(!autoBase)autoOrders=false
  get('planAutomation').hidden=!eligible
  get('planAutoBase').disabled=!eligible
  get('planAutoBase').checked=autoBase
  get('planOrderChoice').hidden=!autoBase
  get('planAutoOrders').disabled=!autoBase
  get('planAutoOrders').checked=autoOrders
  get('planAutoScope').textContent=autoScope(D,autoOrders)
 }
 function configureRover(index){
  if(!designs[index])return
  const sheet=document.createElement('dialog')
  sheet.className='modal roverSheet'
  sheet.setAttribute('aria-labelledby','roverTitle')
  sheet.innerHTML='<div class="spread"><h2 id="roverTitle">'+D('Configure rover ','ローバーの構成 ')+String(index+1).padStart(2,'0')+'</h2>'+
   button('cancel',D('Back','戻る'))+'</div><div id="roverEditor"></div>'
  element.parentNode.append(sheet)
  sheet.onclose=()=>sheet.remove()
  sheet.onkeydown=e=>e.stopPropagation()
  sheet.querySelector('button').onclick=()=>sheet.close()
  const cargo=values()
  editRover(sheet.querySelector('#roverEditor'),{D,list:designs,index,realism:settings,economy:economy(settings),
   advice(spec){
    if(!cargo.rover)return D('No rover in the manifest.','積み荷にローバーが含まれていません。')
    const q=firstQuote(tier,cargo,settings,spec)
    if(q.errors.includes('mass')||q.errors.includes('tank')){
     const moveParts=cargo.parts&&!firstQuote(tier,{...cargo,parts:0},settings,spec).errors.length
     return D('Too heavy for this launch. ','この便の質量上限を超えます。')+(moveParts?
      D('The load would fit if you moved the workshop spares to a supply flight.','工場・採掘ローバー予備品を補給便に回すと収まります。'):
      D('Review the other cargo or launch vehicle.','ほかの積み荷や打ち上げ機を確認してください。'))
    }
    if(q.errors.includes('volume'))return D('Not enough cargo space.','貨物室の容積を超えます。')
   },
   apply(list){designs=list;update();sheet.close()}})
  sheet.showModal()
 }
 function options(){
  const active=realism(settings.preset)
  const custom=settings.residents===false||Object.keys(features).some(key=>settings[key]!==active[key])
  const labels={
   intro:D('Fast handling · frame joints · onboard battery','高速作業・継手定格・車載電池'),
   standard:D('Member stress · wear & servicing · onboard battery','部材応力・摩耗と保守・車載電池'),
   realistic:D('Wear · outages · space environment · supply losses (first flight exempt)','摩耗・通信障害・宇宙環境・補給失敗（初便は成功）')
  }
  get('levels').innerHTML=`<b>${D('Realism','現実度')}</b><div class="buttons">`+
   Object.entries(levels).map(([k,label])=>button('level:'+k,D(...label),
    `aria-pressed="${settings.preset===k}" class="${settings.preset===k?'sel':''}"`)).join('')+
   '</div><span>'+(custom?D(...levels[settings.preset])+D(' · custom','を調整中'):labels[settings.preset])+'<small id="planEconomy"></small></span>'+
   button('details',D('Customize rules','ルールを調整')+(details?' ▴':' ▾'),`aria-expanded="${details}" aria-controls="features"`)
  automation()
  const sliders=[
   ['budget',D('Initial budget','初期資金'),D('Funds before launch','出発前に使える資金')],
   ['income',D('Income','収入'),D('Contracts, services, oxygen and compute','契約・客機サービス・酸素・計算の売上')],
   ['price',D('Prices','価格'),D('Lander, goods, launch fees and reuse discounts','船体・品目・打ち上げ費・再使用の値引き')]
  ].map(([key,label,detail])=>
   `<label for="mult-${key}"><b>${label}</b><output for="mult-${key}"></output>
    <input type="range" id="mult-${key}" data-multiplier="${key}" aria-label="${label}"
     min="0.1" max="3" step="0.05" value="${settings.multipliers[key]}">
    <small>${detail}</small></label>`).join('')
  const panel=get('features')
  panel.hidden=!details
  panel.innerHTML='<div class="spread wrap">'+button('roverDetails',D('Configure rover 01','ローバーの構成 01'),designs.length?'':'disabled')+
   '<span>'+D('Battery and dock charging apply at all levels.','どの現実度でも車載電池を使い、ドックで充電できます。')+'</span></div><div id="multipliers">'+sliders+'</div><div class="spread"><p>'+
   D('1× uses the selected preset. Changing a multiplier marks your score as “Adjusted”.',
    '1倍が選択中の現実度の既定値です。倍率を変えると得点に「調整あり」と記録します。')+'</p>'+
   '<span>'+D('World seed','世界の種')+' <input type="number" min="0" max="4294967295" step="1" id="planSeed" required value="'+seed+'"></span>'+
   button('resetEconomy',D('Reset to 1×','倍率を戻す'))+'</div>'+
   Object.entries(features).map(([key,f])=>
   `<label><input type="checkbox" data-feature="${key}" ${settings[key]?'checked':''}>
   <b>${D(...f.name)}</b><small>${D(...f.detail)}</small></label>`).join('')+
   '<p>'+D('Check to use the realistic setting. Unchecked items use Intro. The choice is saved at launch.','オンは現実の設定、オフは入門の設定です。出発時の選択を保存します。')+'</p>'+
   '<label><input id="robotsOnly" type="checkbox" '+(settings.residents===false?'checked':'')+'><b>'+D('Robots only','ロボット専用')+'</b><small>'+
   D('Disable residents and personal incidents. You can change this in Settings.','住民と人的事故を無効にします。出発後は設定で切り替えられます。')+'</small></label>'+
   '<label><input id="liveWindows" type="checkbox" '+(handlers.windows.running?'checked':'')+'><b>'+D('Keep time running while a window is open','画面を開いている間も時間を進める')+'</b><small>'+
   windowNote(D)+D(' You can change this in Settings.','出発後は設定で切り替えられます。')+'</small></label>'
  showEconomy()
 }
 function showEconomy(){
  const e=economy(settings)
  get('planEconomy').innerHTML=(e.adjusted?'<em>'+D('Adjusted','調整あり')+'</em>':'')+
   '<span>'+D('Budget ','初期資金 ')+cr(e.budget)+'</span>'+
   '<span>'+D('Mining rover contract ','採掘ローバー組立契約 ')+'+'+cr(e.contracts.robot)+'</span>'+
   '<span>'+D('Small launch ','小型打ち上げ ')+cr(launchCost(rockets.small,e))+'</span>'
  for(const input of get('multipliers').querySelectorAll('input')){
   const value='×'+input.valueAsNumber.toFixed(2)
   input.previousElementSibling.value=value
   input.setAttribute('aria-valuetext',value)
  }
  for(const b of get('rockets').children){
   const key=b.dataset.key.split(':')[1]
   b.querySelector('strong').textContent=cr(launchCost(rockets[key],e))
  }
  get('basic').querySelector('strong').textContent=cr(e.prices.base)
  for(const item of get('loadout').querySelectorAll('[data-price]')){
   item.textContent=number(e.prices[item.dataset.price],6)
   item.classList.toggle('precise',item.textContent.length>7)
  }
 }
 function render(values){
  const choices=Object.entries(rockets).map(([key,f])=>button('rocket:'+key,
   `${vehicle(key,f)}<b>${tierName(key,ja)}</b><small>${number(f.tli)} kg</small><strong></strong>`,
   `title="${number(17.5+53*f.scale,1)} m · TLI ${number(f.tli,3)} kg"`)).join('')
  const basic=[
   ['Hull & legs','船体・脚',MANIFEST.hull],
   ['Engines & tanks','推進系・タンク',MANIFEST.propulsion],
   ['Cargo doors & plumbing','貨物扉・配管',MANIFEST.doors],
   ['Controls, radio & 1 kW PV','制御・通信・昼間電源 1 kW',MANIFEST.services]
  ].map(([en,jp,m])=>`<div class="spread"><span>${D(en,jp)}</span><b>${kg(m)}</b></div>`).join('')
  const rows=Object.entries(items).map(([k,item])=>{
   const name=itemName(k,ja)
   const max=Number.isFinite(item.max)?`max="${item.max}"`:''
   return `<div class="planRow">
    <label for="first-${k}">${icon('cargo:'+k,name,k==='rover'?designs[0]:undefined)}${name}${k==='tie'?'<small id="tieRequirement">'+D(' (requires member stress)','（部材の応力が必要）')+'</small>':''}</label>
    <span${k==='rover'?' id="firstMass"':''}>${number(item.mass,2)}</span><span data-price="${k}"></span>
    <div class="quantity">
     ${button('minus:'+k,'−',`aria-label="${name} −"`)}
     <input type="number" id="first-${k}" name="${k}" min="0" ${max} step="1" inputmode="numeric" required>
     ${button('plus:'+k,'+',`aria-label="${name} +"`)}
    </div>
   </div>`
  }).join('')
  element.lang=ja?'ja':'en'
  element.innerHTML=`<div id="planBody">
   ${handlers.unavailable?'<p class="caution" role="alert">'+D('Cannot resume save v'+handlers.unavailable+'. Open it in its original version.','保存版 '+handlers.unavailable+' は移行できません。保存した版で開いてください。')+(handlers.unavailable<22?D(' Terrain predates the polar survey.',' 地形が南極の測量データへの切り替え前です。'):'')+'</p>':''}
   <div class="planHead">
    <div>
     <div class="cap">${D('SOUTH POLE','月の南極')} · ${siteLabel()}</div>
     <h1>${D('Plan your first flight','最初の便の計画')}</h1>
    </div>
    <div id="presets" class="buttons">
     <small>${D('Loadout','積み荷')}</small>
     ${button('preset:standard',D('Standard','標準'))}
     ${button('preset:minimum',D('Minimum','最小'))}
     ${button('preset:power',D('Solar','太陽光重視'))}
    </div>
    <div class="planControls">${button('home',D('Back','戻る'))}${button('settings','⚙','aria-label="'+D('Settings','設定')+'"')}</div>
   </div>
   <div id="planGraphics" role="group" aria-labelledby="planGraphicsTitle">
    <b id="planGraphicsTitle">${D('Graphics','画質')}</b>
    <div class="buttons">${['auto',...profiles].map(k=>button('planQuality:'+k,profileName(k,D),handlers.fallback?'disabled':'')).join('')}</div>
    <small>${handlers.fallback?D('2D map only. WebGL 2 and HDR required.','地図表示のみ。WebGL 2 と HDR が必要です。'):D('From liftoff to the lunar surface','打ち上げから月面まで適用')}</small>
    <output aria-live="polite"></output>
   </div>
   <div id="levels"></div>
   <div id="planAutomation" hidden>
    <label>
     <input type="checkbox" id="planAutoBase">
     <b>${D('Automatic progress','自動進行モード')}${autoDeveloper?D(' (developer build)','（開発者版）'):''}</b>
     <small>${D('Start mining at 1,000× after landing. Build a rover, a metal workshop and a gantry to assemble the base. Stop or resume below the clock. ','着陸後、1,000×で採掘を始めます。ローバー、金属加工設備、門型クレーンを順に整えて基地を建設します。時計の下で停止・再開できます。')}<span id="planAutoScope"></span></small>
    </label>
    <label id="planOrderChoice" hidden>
     <input type="checkbox" id="planAutoOrders" disabled>
     <b>${D('Allow automatic supply orders','補給便の自動発注を許可')}</b>
     <small>${autoOrderNotice(D)}</small>
    </label>
   </div>
   <div id="features" hidden></div>
   <div id="planGrid">
    <section>
     ${title('01','Launch vehicle','打ち上げ機')}
     <small>${D('Trans-lunar injection limit & launch fee','月遷移軌道への投入上限と打ち上げ費用')}</small>
     <div id="rockets">${choices}</div>
     <div id="basic">
      <h3>${D('Required lander','着陸船の基本構成')}<strong></strong></h3>
      ${basic}
      <div class="spread"><b>${D('Base mass','基本質量')}</b><b>${kg(BASE.mass)}</b></div>
     </div>
    </section>
    <section>
     <div class="spread">${title('02','Cargo','積み荷')}${button('equipment',D('Service equipment ↓','サービス機器へ ↓'))}</div>
     <div class="planDesign" id="firstDesign"></div>
     <div class="planRow planUnits"><span>${D('Per unit','1点あたり')}</span><span>kg</span><span>Cr</span><span>${D('Quantity','数量')}</span></div>
     <div id="loadout">${rows}</div>
    </section>
    <section id="briefing">
     <div>${title('03','Flight profile','飛行計算')}<div id="limits"></div></div>
     <div>${title('04','Surface outlook','着陸後の見通し')}${button('winter',D('Annual projects · Winter outlook','年間の取り組み・越冬の見通し'),'class="sel"')}<div id="outcomes"></div></div>
    </section>
   </div>
  </div>
  <div id="checkout">
   <div class="planBill">
    <div id="planErrors" role="alert"></div>
    <div id="planCost" aria-live="polite"></div>
    ${button('launch',D('Start game','ゲーム開始')+' <span>→</span>','class="hot"')}
   </div>
  </div>`
  showPlanQuality(get('planGraphics'),handlers.quality,D)
  options()
  setValues(values)
 }
 const inputs=()=>element.querySelectorAll('#loadout input')
 function setValues(values){
  for(const input of inputs())input.value=values[input.name]??0
  update()
 }
 const values=()=>Object.fromEntries([...inputs()].map(i=>[i.name,i.valueAsNumber]))
 function update(){
  const quantities=values()
  get('tieRequirement').hidden=settings.structure
  const overflow=resizeRovers(designs,quantities.rover)
  const q=firstQuote(tier,quantities,settings,overflow?undefined:designs),f=rockets[tier],e=q.economy
  get('firstDesign').innerHTML=flightDesigns(designs,e,D,button,'configureRover',overflow)
  element.querySelector('[data-key="roverDetails"]').disabled=!!overflow||!designs.length
  const vehicle=roverCargo(overflow?undefined:designs[0],e)
  get('firstMass').textContent=designs.length>1?'—':number(vehicle.mass,2)
  element.querySelector('[data-price="rover"]').textContent=designs.length>1?'—':number(vehicle.price,2)
  for(const b of get('presets').querySelectorAll('button')){
   const preset=presets[b.dataset.key.split(':')[1]]
   const selected=preset.tier===tier&&Object.keys(quantities).every(k=>quantities[k]===(preset.items[k]||0))
   b.classList.toggle('sel',selected)
   b.setAttribute('aria-pressed',selected)
  }
  for(const b of get('rockets').children){
   const key=b.dataset.key.split(':')[1]
   b.classList.toggle('sel',key===tier)
   b.setAttribute('aria-pressed',key===tier)
   b.querySelector('small').classList.toggle('red',q.wet>rockets[key].tli)
  }
  for(const input of inputs()){
   const n=quantities[input.name]
   input.previousElementSibling.disabled=n===0
   input.nextElementSibling.disabled=n>=items[input.name].max
   input.closest('.planRow').classList.toggle('packed',n>0)
  }
  const exceeds=k=>k===overflow||q.errors.includes(k)
  const meter=(key,label,n,limit,unit,digits)=>`
   <div class="flightLimit ${exceeds(key)?'red':''}">
    <div class="spread"><span>${label}</span><b>${number(n,digits)} / ${number(limit,digits)} ${unit}</b></div>
    <div class="limit"><div style="width:${Math.min(100,100*n/limit)||0}%"></div></div>
   </div>`
  const reading=(label,value)=>`<div><small>${label}</small><b>${value}</b></div>`
  get('limits').innerHTML=`
   <div class="spread"><span>${D('Cargo','積み荷')}</span><b>${kg(q.mass)}</b></div>
   <div class="spread"><span>${D('Touchdown mass','接地質量')}</span><b>${kg(q.landed)}</b></div>
   ${meter('volume',D('Cargo bay','貨物室'),q.volume,BAY_VOLUME,'m³',3)}
   ${meter('tank',D('Propellant','推進剤'),q.prop,TANK,'kg',1)}
   <div class="burns">
    ${reading(D('Orbit burns','月周回・離脱'),kg(q.axial))}
    ${reading(D('Descent','降下'),kg(q.belly))}
    ${reading(D('Trim','姿勢制御'),kg(q.trim))}
   </div>
   ${meter('mass',D('Wet lander · TLI','発射時の着陸船'),q.wet,f.tli,'kg',1)}`
  get('outcomes').innerHTML=outcomes(quantities,ja,settings,overflow?undefined:designs).map(o=>
   `<div><b class="${o.ok?'aqua':'caution'}">${o.ok?'✓':'△'} ${o.label}</b><span>${o.detail}</span></div>`).join('')
  get('planCost').innerHTML=[
   reading(D('Initial budget','初期資金'),cr(e.budget)),
   reading(D('Launch fee','打ち上げ費用'),cr(launchCost(f,e))),
   reading(D('Lander','基本構成'),cr(e.prices.base)),
   reading(D('Cargo','積み荷'),cr(q.goods)),
   reading(D('Total','合計'),cr(q.total)),
   reading(D('Carryover','月面への持ち越し'),cr(q.remaining))
  ].join('')
  get('planCost').lastElementChild.className=exceeds('fund')?'red':'aqua'
  const warnings={
   invalid:D('Enter whole numbers of zero or more.','数量は0以上の整数で入力してください'),
   slots:D('No more mounting slots','取付数の上限超過'),
   mass:D('TLI overload','投入上限超過')+' +'+kg(q.wet-f.tli),
   volume:D('Cargo bay overfilled','貨物室の容積超過'),
   tank:D('Tank capacity exceeded','タンク容量超過'),
   fund:D('Over budget','予算超過')+' +'+cr(-q.remaining),
   flight:D('No viable trajectory','飛行が成立しません')
  }
  get('planErrors').textContent=overflow?warnings[overflow]:q.errors.map(k=>warnings[k]).join('　/　')
  element.querySelector('[data-key="winter"]').disabled=!!q.errors.length||!get('planSeed').validity.valid
  element.querySelector('[data-key="launch"]').disabled=!!q.errors.length||!get('planSeed').validity.valid
 }
 element.oninput=e=>{
  e.stopPropagation()
  const {feature:k,multiplier}=e.target.dataset
  if(e.target.id==='planAutoBase'){autoBase=e.target.checked;automation();return}
  if(e.target.id==='planAutoOrders'){autoOrders=autoBase&&e.target.checked;automation();return}
  if(e.target.id==='liveWindows'){handlers.windows.set(e.target.checked);return}
  if(e.target.id==='planSeed'&&e.target.validity.valid)seed=e.target.valueAsNumber
  if(e.target.id==='robotsOnly'){
   settings.residents=!e.target.checked;options();update();get('robotsOnly').focus({preventScroll:true})
  }else if(k){settings[k]=e.target.checked;options();update();get('features').querySelector('[data-feature="'+k+'"]').focus({preventScroll:true})}
  else{
   if(multiplier){settings.multipliers[multiplier]=e.target.valueAsNumber;showEconomy()}
   update()
  }
 }
 element.onclick=e=>{
  e.stopPropagation()
  const b=e.target.closest('button')
  if(!b)return
  const [cmd,k]=b.dataset.key.split(':')
  if(cmd==='planQuality')handlers.chooseQuality(k)
  else if(cmd==='level'){settings=realism(k);options();update()}
  else if(cmd==='resetEconomy'){settings.multipliers=realism(settings.preset).multipliers;options();update()}
  else if(cmd==='details'){details=!details;options()}
  else if(cmd==='configureRover'||cmd==='roverDetails')configureRover(Number(k||0))
  else if(cmd==='copyRover'){
   resizeRovers(designs,designs.length+1,designs[+k])
   get('first-rover').value=designs.length
   update()
  }
  else if(cmd==='equipment')get('first-science').scrollIntoView({block:'start'})
  else if(cmd==='winter')handlers.winter({tier,items:values(),realism:settings,seed,roverSpecs:designs.slice()})
  else if(cmd==='launch'){
   const plan={tier,items:values(),realism:settings,seed,roverSpecs:designs.slice()}
   if(autoBase&&canChooseAutoBase(settings.preset)){
    plan.autoBase=true
    plan.autoOrders=autoOrders
   }
   if(!firstQuote(tier,plan.items,settings,designs).errors.length)handlers.launch(plan)
  }else if(cmd==='home')handlers.home()
  else if(cmd==='settings')handlers.settings(()=>{ja=!ja;render(values())})
  else if(cmd==='lang'){
   ja=!ja;handlers.language(ja)
   render(values())
  }else if(cmd==='preset'){
   tier=presets[k].tier
   setValues(presets[k].items)
  }else if(cmd==='rocket'){
   tier=k
   update()
  }else{
   const input=get('first-'+k)
   input.value=Math.max(0,Math.trunc(input.valueAsNumber||0)+(cmd==='plus'?1:-1))
   update()
  }
 }
 render(presets.standard.items)
}
