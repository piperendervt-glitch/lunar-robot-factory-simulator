import {glossary} from './terms.mjs'
import {specs,early} from './power.mjs'
import {contracts,origin} from './contracts.mjs'
import {items,itemName} from './manifest.mjs'
import {shapes} from './masonry.mjs'
import {features} from './realism.mjs'
import {machineRoad,machineTabs} from './machine-ui.mjs'
import {role} from './machines.mjs'
import {metalName} from './metallurgy.mjs'
import {townCards,townToken} from './town-ui.mjs'
import {blueprints,buildingKinds} from './architecture.mjs'

// The table describes the surface console. Pilot controls have their own context.
export const bindings={
 'm:base':['Home','Base view','基地に戻る'],'m:drive':['KeyG','Drive 01','01を運転'],'m:build':['KeyQ','Build','建設'],
 catalog:['KeyC','Build menu','建設一覧'],rotate:['KeyX','Rotate face','面を回す'],advise:['KeyR','Suggest','候補'],
 place:['KeyB','Place','施工を指示'],collect:['KeyE','Lift / lower tool','掘削具の上げ下げ'],
 ops:['KeyF','Operations','運営'],production:['KeyP','Production','生産'],fleet:['KeyL','Fleet','機体'],
 search:['Slash','Search','検索'],notices:['KeyN','Notices','知らせ'],goals:['KeyO','Goals','目標'],
 earth:['KeyU','Earth','地球との窓口'],power:['KeyI','Power','電力'],guide:['KeyK','Field guide','手引き'],
 sky:['KeyV','Sky & lights','星空と照明'],pilot:['KeyT','Teleoperation','遠隔操作'],
 clean:['KeyH','Hide HUD','表示切替'],lang:['KeyJ','Language','言語'],
 pause:['Space','Pause','一時停止'],slower:['BracketLeft','Slower','減速'],faster:['BracketRight','Faster','加速'],
 up:['KeyW','Forward','前進'],left:['KeyA','Left','左'],down:['KeyS','Back','後退'],right:['KeyD','Right','右']
}
export const defaults=Object.fromEntries(Object.entries(bindings).map(([k,[code]])=>[k,code]))
export const keyText=k=>({BracketLeft:'[',BracketRight:']',Slash:'/',Comma:',',Period:'.',Minus:'-',Equal:'='}[k]||k.replace(/^Key/,''))
export function rebind(map,cmd,code){
 if(!Object.hasOwn(defaults,cmd)||!/^(Key[A-Z]|Space|Home|End|PageUp|PageDown|BracketLeft|BracketRight|Slash|Comma|Period|Minus|Equal|Backquote|Backslash|Semicolon|Quote)$/.test(code))return null
 const other=Object.keys(map).find(k=>map[k]===code)
 return {...map,...(other?{[other]:map[cmd]}:{}),[cmd]:code}
}
export function panBy(az,distance,seconds,x,y){
 const length=Math.hypot(x,y)
 if(!length)return {x:0,y:0}
 const d=distance*seconds*.55/length
 return {x:d*(x*Math.cos(az)-y*Math.sin(az)),y:d*(x*Math.sin(az)+y*Math.cos(az))}
}
export const nextFace=dir=>[2,3,1,0,5,4][dir]
export const defaultBar=['shape:frame','kit:belt','kit:coil','kit:fab','kit:film','kit:block']
export function permitted(w,token){
 const [kind,key]=token.split(':')
 if(kind==='town')return w.free&&(Object.hasOwn(buildingKinds,key)||Object.hasOwn(blueprints,key)||['pod','tunnel','lock'].includes(key)||
  key==='blueprint'&&!!w.blueprints[+token.split(':')[2]])
 if(!w.cells.length)return false
 return kind==='shape'?Object.hasOwn(shapes,key)&&(w.realism.structure||key==='frame'):
  kind==='kit'&&Object.hasOwn(specs,key)&&(w.free||early(key))&&!(key==='reactor'&&w.realism.remote)
}
export function toolbar(w,u,slots,register,{D,button,name,stone}){
 const chosen=u.town?'town:'+u.town.kind+(u.town.kind==='blueprint'?':'+u.town.index:''):u.k?'kit:'+u.k:'shape:'+u.shape
 return slots.map((token,i)=>{
  const [group,k]=token.split(':')
  const title=group==='town'?townToken(k,D)+(k==='blueprint'?' #'+(1+Number(token.split(':')[2])):''):group==='kit'?name(k):stone.name(k)
  return button((register?'bindSlot:':'slot:')+i,'<kbd>'+(i+1)+'</kbd><span>'+title+'</span>',token===chosen?'sel':'',!register&&!permitted(w,token),title)
 }).join('')
}
export function keyPanel(map,selected,{D,button}){
 return '<p>'+D('Choose an action and press a key. Occupied keys swap. Esc cancels. Numbers 1–6, arrows and pilot inputs stay fixed.',
  '操作を選びキーを押します。重複時は交換。Esc で取消。数字 1〜6、矢印、遠隔操縦中のキーは固定です。')+'</p>'+
  '<div class="keyGrid">'+Object.entries(bindings).map(([k,[,en,jp]])=>
   button('rebind:'+k,D(en,jp)+'<kbd>'+ (selected===k?'…':keyText(map[k]))+'</kbd>',selected===k?'sel':'')).join('')+'</div>'+
  '<div class="spread"><small id="keyError" role="alert"></small>'+button('defaults',D('Restore keys','キーを初期化'))+'</div>'
}

export const categories={
 structure:['Structure','構造'],production:['Production','生産'],power:['Power','電力'],logistics:['Logistics','物流'],
 communications:['Comms','通信'],maintenance:['Service','保守'],observation:['Survey','観測'],
 architecture:['Building','建築'],living:['Habitat','居住'],spaceport:['Spaceport','宇宙港']
}
const groups={
 production:['coil','fab','mill'],power:['film','mirror','block','solar','battery','reactor','pv','reflector','insulation'],logistics:['belt','lBelt']
}
export function catalog(w,u,section,kit,catalogShapes,{D,button,ico}){
 const link=(key,en,ja,hint,hintJa,off=false)=>button(key,D(en,ja)+'<small>'+D(hint,hintJa)+'</small>','',off)
 const earth=()=>link('earth','Import equipment','船上設備を手配','Delivery and fitting via base radio','基地通信で発注・搬入と据付を確認')
 const nav=['structure','production','power','logistics','spaceport','architecture','living','communications','maintenance','observation']
  .map(k=>button('category:'+k,D(...categories[k]),k===section?'sel':'')).join('')
 let cards=(groups[section]||[]).filter(k=>k!=='reactor'||!w.realism.remote).map(kit).join('')
 if(section==='architecture'||section==='living')cards=townCards(w,section,{D,button})
 if(section==='spaceport')cards=link('spaceport','Spaceport','宇宙港','Pads, propellant & timetable','パッド・推進剤・時刻表')+
  link('route:driver','Lay a mass driver','マスドライバーを建設','Straight alignment · 100 m at a time','直線を指定・100 m 単位で延伸')+
  link('driver','Launch & recovery','射出と受け取り','Profile, danger area & shipments','縦断図・落下域・出荷')+
  link('port','Visiting landers','着陸場の運用','Power, pumping & reuse','給電・補給・再使用')+earth()
 if(section==='structure'){
  if(w.realism.structure)cards=catalogShapes()
  else cards=link('shape:frame','Open frame','中空フレーム','Intro · adjustable height, joint limit','入門・高さ調整と継手定格')
 }
 if(section==='structure')cards+='<div class="grid kitCards">'+
  link('member:beam','Lunar beam','月産梁','One 1 m member · 10 kg','1 m・10 kg　残り '+w.metal.stock.beam)+
  link('member:column','Lunar post','月産柱','One 1 m member · 10 kg','1 m・10 kg　残り '+w.metal.stock.column)+
  link('member:tie','Lunar tie rods','月産タイロッド','Reinforce a joint','継手を補強　残り '+w.metal.stock.tie)+
  link('member:brace','Braided ties','繊維補強タイ','Braid + sintered seats + metal ends','引張補強・焼結座と金具　残り '+w.metal.stock.brace)+
  link('metals:2','Make structural parts','金属部材を製造','Cast → extrude → machine','鋳造 → 押出 → 切削')+'</div>'
 if(section==='production')cards+=link('metals:0','Molten electrolysis','溶融電解炉','Rejects → oxygen, Fe–Si, Al, Ti','ふるい残渣 → 酸素・鉄・アルミ・チタン')+
  link('metals:1','Casting & extrusion','鋳造・押出','Ingot → rod, wire or sheet','鋳塊 → 棒・線・板')+
  link('metals:5','Glass kiln','ガラス炉','Graded slag → annealed glass','スラグの組成 → 鋳込み・徐冷')+
  link('metals:6','Fibre drawing','繊維の延伸','Pt nozzle → tow, cloth, ties','白金ノズル → 繊維束・織物・補強材')+
  link('metals:7','Vacuum coating','真空蒸着','Silicon cells or Al mirrors','精製 Si のセル・アルミ鏡')+
  link('metals:8','Motors & reducers','電動機・減速機','Wind Al and finish cast gears','アルミ線の巻線と鋳造歯車の仕上げ')+
  link('metals:12','LVDT & latching relay','差動変圧器と保持型継電器','Position and independent shutdown','位置・角度と独立した非常停止')+
  link('metals:13','Core memory','磁気コア制御器','Material test and alignment','材料試験から専用回路へ')+
  link('metals:14','Magnetic amplifier','磁気増幅器','Furnace, charging, motor','炉・充電・モーターの電力')+
  link('notebook:lvdt','Bench notes','地上で確かめる','Four low voltage experiments','低電圧の実験ノートと測定値の比較')+
  link('metals:9','Triode racks','真空三極管の制御器','Amplify → heat a rack → drive a motor','増幅 → 架の予熱 → モーター制御')+
  link('metals:10','Lunar machinery','月産機械','Specify components, then assemble','部品表で設計を選び組み立てる')+
  link('metals:11','Replicate the factory','工場の複製','Furnaces, foundry and printer','電解炉・鋳造機・プリンタ・ガラス炉')+
  ['lBelt','lCoil','lLathe','lMre','lCast','lEbm','lGlass'].map(kit).join('')+
  link('metals:3','Metal 3D printer','金属3Dプリンタ','Electron beam → machining','ワイヤを積層して切削仕上げ')+link('industry','Oxygen & compute','酸素・計算','Extractor, tank and rack','抽出装置・タンク・ラック')+earth()
 if(section==='power')cards+=link('fission','Fission site','原子炉・線量','Power line and shielding','送電と遮蔽')+link('power','Grid','電力計画','Generation and storage','発電と蓄電')+
  link('route:grid','Feeder','連系線','Lunar Al · DC / AC','月産アルミ線・地表 / 架空・直流 / 交流')
 if(section==='logistics')cards=link('route:road','Sintered road','焼結舗装路','Lunar feed · 8 kg/m','月産焼結材・8 kg/m')+
  link('route:rail','Freight rail','貨物レール','Iron rails and sleepers','月産レール・まくら・台車')+
  link('route:rope','Ropeway','索道','Fibre and posts','玄武岩繊維・焼結支柱')+
  link('route:pipe','Pipeline','配管','Water, oxygen or hydrogen','水・酸素・水素')+cards
 if(section==='logistics')cards+=link('port','Visiting landers','着陸場の運用','Paving and service cable','舗装・給電ケーブル')+
  link('metals:10','Build lunar collectors','月産の回収車を製造','Collector and builder bills','回収車・結合機の部品表')+
  link('polar','Cargo routes','運搬経路','Ice and waypoints','採氷と経由地')+earth()
 if(section==='communications')cards+=link('earth','Base radio','地球との窓口','Flights, contracts and relay','補給便・契約・中継')+
  link('station:radio','Relay mast','月面中継マスト','Requires radio outages','通信障害の設定で有効',!w.radio)+link('industry','Compute rack','計算機ラック','Data link capacity','帯域と売上')
 if(section==='maintenance')cards+=link('metals:3','Fit lunar parts','月産品を組み込む','Choose worker and target','担当機と取付先を選ぶ')+link('station:health','Maintenance','摩耗と保守','Requires equipment health','摩耗等の設定で有効',!w.health)+
  link('ops','Recover debris','落下部材を回収','Use a builder in reach','アーム範囲内の結合機で回収')+earth()
 if(section==='observation')cards+=link('sky','Sky & lights','星空と照明','Cameras and exposure','観測視点と露出')+
  link('survey','Impact survey','衝突探査地図','After an impact','上段の衝突後に利用可',!w.impacts.length)+earth()
 return '<div class="categories">'+nav+'</div>'+(section==='structure'&&w.realism.structure?cards:'<div class="grid kitCards">'+cards+'</div>')+
  '<p class="hint">'+ico('cell')+' '+D('Kits mount on the grid. Deck equipment must be delivered and fitted. Assign the current preview with Assign or Shift and 1–6.',
  '設備はセルに設置。船上機器は輸送と据え付けが必要です。「登録」または Shift と 1〜6 で今の予告を登録します。')+'</p>'
}

// Each entry opens an existing panel or a preview. No action is issued.
const productionSteps=[
 ['iron','metals:0','Metals','金属の自給','Fit an electrolysis cell, extruder and lathe. Melt 60 kg of tailings.','電解炉・押出機・切削加工機を補給。ふるい残渣60 kgを電解します。'],
 ['lunarTie','metals:2','Tie rods','タイロッド','Cast in a sand mould, extrude a rod and machine a pair.','砂型で鋳塊を作り、押出棒から2本組を切削します。'],
 ['glass','metals:5','Glass & fibre','ガラスと繊維','Use slag from high-voltage electrolysis. Check transparency before annealing.','高電圧電解のスラグをガラス炉へ。透明度を見て徐冷し、繊維も引けます。'],
 ['lunarKW','metals:7','Lunar solar cells','月産の太陽電池','Coat clear glass, mount the trackers, then check shadows and delivered watts.','透明板にSiを蒸着し、追尾架台に搭載。隣の影と母線への出力を確認できます。'],
 ['motor','metals:8','Motors','モーター','Check the current alloy yield before rolling laminations. Wind aluminium wire.','合金の歩留まりから必要な鋼板量を確認し、積層鉄心とアルミ巻線を作ります。'],
 ['localRover','metals:10','Lunar collector','月産の回収車','Choose a control rack and compare the bill of materials with your stock.','制御器を選び、部品表で輸入品と月産品を確認。組立後に走行して検収します。'],
 ['closure','metals:11','Replicate the factory','工場の複製','Install a second electrolysis cell. Check which machines still need proving.','月産の2基目の電解炉を設置。未実証の設備と閉鎖率を確認できます。'],
]
const logisticsSteps=[
 ['road','route:road','Paving','焼結舗装路','Trace a short road from the dock. Keep the return lane clear.','ドックから短い路線を予告。帰り道をふさぐ待機車は機体一覧で確認できます。'],
 ['iceLine','route:rope','Routes to ice','採氷点への物流','Plan a ropeway or a rail line. Check the grade, supports and carts.','採氷点まで索道かレールを予告。勾配・支柱・台車の部品を確認します。'],
 ['waterLine','route:pipe','Water pipe','水の配管','Check pressure, freezing and the distance from future excavations.','高低差・末端圧・凍結を予測。支柱の近くを掘ると基礎が崩れることがあります。'],
 ['gridLink','route:grid','Power link','連系線','Connect a generating tower. Check line loss and switch protection.','発電塔と母線を月産電線で結びます。送電損失と開閉器の保護を確認できます。'],
 ['autoTon','fleet','Automatic haulage','無人搬入','Survey the terminal and assign a collector. Check the last 24 hours.','終端で採掘点を調べて配車。24時間内の原土搬入量を確認します。'],
]
const settlementSteps=[
 ['hangar','town:hangar','Hangar','格納庫','Check roof load and keep the visitor pad and delivery lanes clear.','屋根荷重と搬入路を確認。客機用の着陸場の周囲にも空きを残せます。'],
 ['stockpile','town:store','Shielded store','遮蔽つき倉庫','Cover the store and move imported chips into it.','倉庫の上に覆土し、地球から届いたチップを搬入します。'],
 ['airtight','town:pod','Leak test','居住区の気密試験','Fit a pod and dock. Check the atmosphere, oxygen and seal patches.','膨張式モジュールと接続枠を用意。酸素・補修材を確かめて気密試験へ。'],
 ['town','category:living','Connect rooms','居住区の連結','Connect three rooms, a passage and an airlock. Keep an exit clear.','3室と通路をつなぎ、エアロックの外側に移送路を確保します。'],
 ['ready','rooms:0','Arrival checklist','受け入れ準備','Review pressure, shielding, oxygen, water and escape routes.','圧力・遮蔽・酸素・水・退避経路を点検表で確認できます。'],
 ['firstCrew','people','Crew flight','有人便','Choose a stay and compare supplies, shifts and return capacity.','人数と日数を選び、備蓄・交代勤務・帰還手段を照合します。'],
 ['safeMonth','safety','A month on the Moon','無事故滞在','Monitor the air and dose. Choose when to inspect and shelter.','空気と線量の推移を見て、点検と退避の時期を決めます。'],
 ['sheltered','safety','Storm refuge','フレア時の退避','Check the forecast and the route to the refuge before a storm.','粒子線の予報と退避室までの経路を確認できます。'],
 ['suitService','suits','EVA service','船外活動','Check suit reserves and select a replacement part and a return route.','宇宙服の残量と帰路を確認し、交換する部品を選びます。'],
]
const portSteps=[
 ['cleanPad','spaceport','Spaceport','宇宙港','Pave and seal the pad. Check the footprint of the incoming flight.','着陸場を舗装・封止。飛来する機体の噴射範囲を確認します。'],
 ['hydroReuse','spaceport','Refly a lander','着陸機の再使用','Mine ice, electrolyse, liquefy and refuel a converted vehicle.','採氷・電解・液化の電力と蒸発量を確認し、改装した機体へ移送します。'],
 ['driverTest','route:driver','First 100 m','マスドライバーの試射','Check piers and foundation reaction. Pick a builder that fits with the 130 kg erector.','高架と基礎反力を確認。敷設機130 kgと同乗できる結合機を選び、100 mで試射します。'],
 ['ballistic','driver','Surface delivery','10 km先へ弾道輸送','Deploy a receiver at the predicted landing point before firing.','着地点と危険域を予測し、射出前に受取地点へ制動網を運びます。'],
]
const undergroundSteps=[
 ['proof','town:iron','Pressure test','金属殻の加圧試験','Check plate thickness and welds. Preheat, leak-test and proof-test.','板厚と溶接を確認。予熱と気密試験の後に加圧試験を行えます。'],
 ['buried','town:pod','Cut and cover','埋め戻し式の地下倉庫','Choose storage, then move chips after backfilling. On battery power, 01 drains its pack waiting at a ropeway. Hauling spoil back to the dock gives it a chance to recharge.','用途を倉庫にして埋め戻した後、チップを搬入します。電池式の01は索道で搬出中も切羽で電池を消費します。回収車で搬出すればドックで毎回充電できます。'],
 ['deepYear','category:living','A year underground','横穴での通年居住','Probe the face. Check roof support, cooling, locks and relief flights for four.','切羽を試掘し、支保・排熱・出入口と4人分の交代便を確認します。'],
 ['division','ops','Control during outages','通信障害と分業','Check the responsibilities of Earth, the base and each vehicle.','地球・基地・機体の3層で通信断の間も続けられる作業を確認します。'],
]
const orbitStep=['orbital','driver','Orbital speed','周回速度への射出','Compare acceleration, braking distance, stored energy and payload limits.','積荷の許容加速度、制動距離、必要な蓄電量を比べられます。']
const later=[...logisticsSteps,...settlementSteps,...portSteps,...undergroundSteps,orbitStep]
const path=[...productionSteps,...later]
const crewGoals=['firstCrew','safeMonth','sheltered','suitService','rotation','deepYear','division']
function nextAction(w,step){
 const id=step[0]
 if(id==='firstCrew'&&w.crew.flight)return [id,'people','Incoming crew','有人便の到着予定','Check the landing site and the route to the lock.','着陸予定とエアロックまでの移送路を確認できます。']
 if(id==='deepYear'&&w.habitats.some(h=>h.method==='adit')){
  if(w.crew.people.length)return [id,'people','A year underground','横穴での通年居住','Check occupancy, relief flights and remaining supplies.','4人の滞在日数、交代便と備蓄の残りを確認できます。']
  return [id,'rooms:0','Adit checklist','横穴の受け入れ準備','Review pressure tests, heat rejection and access for the crew shuttle.','気密試験・排熱・着陸場から出入口への移送路を確認できます。']
 }
 const kit={iron:'mre',glass:'glassworks',lunarKW:'coater',airtight:'earthPod'}[id]
 if(!kit||w.equipment[kit]||w.unpacked?.[kit]||w.landers.some(l=>l.items?.[kit])||w.rovers.some(r=>r.freight?.[kit]))return step
 if(id==='airtight'&&w.habitats.some(h=>!h.shell&&h.kind==='pod'))return step
 if(w.order?.items?.[kit])return ['flight','earth','Equipment in flight','輸送中の設備','Check arrival time and a clear unloading route.','到着予定と荷下ろし経路を確認できます。',kit]
 if(id==='iron')return ['delivery','earth','Supply flight','金属設備の補給','One medium flight fits the extruder, machine tool and cell.','中型便なら押出機・切削加工機と同じ便に載せられます。',kit]
 return ['delivery','earth','Supply flight','補給便','Check flight costs and the unloading route.','費用と荷下ろし経路を確認できます。',kit]
}
export const allContractsPaid=w=>contracts.every(c=>w.accounts.paid[c.id])
export function suggestions(w){
 if(!w.free||w.tip)return []
 const paid=w.accounts.paid
 const pending=id=>!paid[id]&&(w.crew?.enabled||!crewGoals.includes(id))
 const primary=path.find(([id])=>pending(id))
 const choices=[]
 if(w.rovers.some(r=>r.waitDock||r.stalled))choices.push(['dock','fleet','Dock access','ドックの通行','Check the queue and move parked vehicles clear of the approach.','荷下ろし待ちと駐車位置を確認し、帰路を空けられます。'])
 if(w.grid<1)choices.push(['power','power','Power shortfall','電力不足','Review generation, storage and load priorities.','発電量、蓄電残量と負荷の優先度を比較できます。'])
 if(primary)choices.push(nextAction(w,primary))
 if(w.driver?.tested&&!paid.orbital&&primary?.[0]!=='orbital')choices.push(orbitStep)
 if(w.crew?.people.length&&!paid.rotation)choices.push(['rotation','people','Crew rotation','交代便','Check the next window before the current ship expires.','滞在中の機体の使用期限と次の出発枠を確認できます。'])
 if(!primary&&!choices.length){
  const optional=contracts.find(c=>pending(c.id))
  if(optional)choices.push([optional.id,'contracts','Open contract','未達の契約',...optional.label])
 }
 return choices.slice(0,3)
}
function nextSteps(w,D,button){
 const options=suggestions(w)
 if(!options.length)return ''
 return '<details class="nextOptions" open><summary>'+D('Possible next steps','次にできること')+'</summary><div class="unlock">'+
  options.map(([,key,en,jp,a,b,kit])=>button(key,'<b>'+D(en,jp)+'</b><small>'+D(a,b)+(kit?' · '+itemName(kit,D(false,true)):'')+'</small>')).join('')+'</div></details>'
}
export function goals(w,title,hint,{D,button,name,profile}){
 const done=Object.keys(w.accounts.paid).length
 const {share}=origin(w),has=k=>w.cells.some(c=>role(c.k)===k),tools=['starter','builder','rails','furnace'].every(k=>w.equipment[k])
 const group=(ok,label,info,key,id)=>button(key,'<b>'+(ok?'✓ ':'○ ')+label+'</b><small>'+info+'</small>'+
  (id?'<strong>＋'+Number((w.accounts.paid[id]?.cr??w.economy.contracts[id]*(w.crew?.trust??1)).toFixed(2))+' Cr</strong>':''),ok?'met':'')
 return '<div class="spread wrap"><b>'+profile+' · '+done+' / '+contracts.length+'</b><em>'+D('Lunar share ','月産比率 ')+(share*100).toFixed(2)+'%</em></div>'+
  '<div class="flex wrap goalLinks">'+button('contracts',D('Contracts','達成契約'))+button('ledger',D('Accounts','収支'))+button('guide',D('Field guide','手引き'))+button('settings',D('Realism','現実度'))+'</div>'+
  (nextSteps(w,D,button)||'<div class="nextTask"><b>'+title+'</b><p>'+hint+'</p></div>')+
  '<h3>'+D('Equipment & unlocks','設備と解放条件')+'</h3><div class="unlock">'+
  group(w.rovers.length&&w.equipment.sieve,D('Collector + sieve','回収車 ＋ ふるい'),D('Soil → feed and tailings','原土 → 焼結材と残渣'),'production')+
  group(tools,D('Starter + rails + builder + furnace','初期セル ＋ レール ＋ 結合機 ＋ 炉'),D('Frames → conveyor, winder, works and early power','構造 → 搬送・巻線・組立・初期電力'),tools?'m:build':'earth')+
  group(has('belt')&&has('coil')&&has('fab')&&w.equipment.parts,D('Complete workshop','生産ラインをそろえる'),
   ['belt','coil','fab'].map(k=>(has(k)?'✓ ':'○ ')+name(k)).join(' / ')+D(' + spares → collector',' ＋ 予備品 → 回収車'),'production')+
  group(w.free,D('Free construction','自由建設'),D('First collector built or incomplete starting line → flights, additional production, tracking PV, storage, sieve and local fission where supported.',
   '初号車完成または初便の工場一式不足 → 補給便・任意増車・追尾・蓄電・追加ふるい・入門のセル炉。'),'earth')+
  group(w.crew?.arrivals,D('Crew, safety and EVA','人・安全・船外活動'),D('Landing pad + lock + habitat','着陸場・エアロック・居住区'),'people','firstCrew')+
  group(w.port.paved&&w.equipment.cable,D('Paving + cable','舗装 ＋ 給電ケーブル'),D('Receive and connect a guest','客機の受入・接続'),'port')+
  '</div><h3 id="metalRoad">'+D('Metals · demonstration contracts','金属の自給と実証契約')+'</h3><div class="unlock metalRoad">'+
  group(w.accounts.paid.foundry,D('Molten electrolysis','溶融レゴリス電解炉'),D('Deliver and fit the cell → 60 kg rejects per charge','補給・据付 → ふるい残渣 60 kg ずつを電解'),'metals:0','foundry')+
  group(w.accounts.paid.iron,D('First kilogram of iron','最初の鉄 1 kg'),D('O₂ + Fe–Si → mold, ingot and rod','酸素と鉄・ケイ素合金 → 砂型、鋳塊、押出棒'),'metals:1','iron')+
  group(w.accounts.paid.lunarTie,D('Lunar tie rods','月産タイロッド'),D('Machine rod → reinforce a joint','棒を切削 → 継手を補強、梁と柱も製造可'),'metals:2','lunarTie')+
  group(w.accounts.paid.rolling,D('Drive on printed wheels','月産車輪で走行'),D('Wire → electron beam → machine, install, drive','ワイヤ → 電子ビーム造形 → 仕上げ・交換・走行'),'metals:3','rolling')+
  group(w.accounts.paid.transmit,D('Transmit through lunar Al','月産アルミ線で送電'),D('High voltage → bare pair + insulators → guest or reactor','高電圧電解 → 裸線と碍子 → 客機給電・原子炉延長線'),'metals:1','transmit')+
  '</div><h3 id="glassRoad">'+D('From glass to lunar power','板ガラスから月産発電へ')+'</h3><div class="unlock metalRoad">'+
  group(w.accounts.paid.glass,D('Anneal the first sheet','初めての板ガラス'),D('Glass kiln → cast basalt or clarify slag for cells','ガラス炉で鋳込み・徐冷。透明板には高電圧電解後のスラグを使用'),'metals:5','glass')+
  group(w.accounts.paid.fiber,D('Draw fibre','最初の繊維束'),D('Pt nozzle → tow → cloth and insulation','白金合金ノズルから引き出し、織物や断熱材へ'),'metals:6','fiber')+
  group(w.accounts.paid.firstWatt,D('First lunar watt','月産セルで 1 W'),D('Refine silicon → deposit on clear glass → mount and wire','Si 精製 → 透明板に蒸着 → 金属架台と電線を組み、結合機で設置'),'metals:7','firstWatt')+
  group(w.accounts.paid.lunarKW,D('1 kW from lunar cells','月産の発電だけで 1 kW'),D('Check shadows, tracking and cable loss at the bus','追尾架台を増設。地形と隣の設備の影、送電損失を確認'),'power','lunarKW')+
  group(w.accounts.paid.iceLight,D('Light the ice site','月産の鏡で採氷地点を照らす'),D('Deposit Al, mount the mirror and aim at the ice','鏡基板にアルミを蒸着。建設後に電力計画で永久影へ向ける'),'power','iceLight')+
  '</div>'+machineRoad(w,group,D)+
  '<h3>'+D('Logistics, settlement & launches','物流・居住・射出')+'</h3><div class="unlock metalRoad">'+
  group(w.teaching?.laps,D('Teach & repeat','教示と再生'),D('Record a haul with 01. Join a lunar frame before assigning a repeat.','01 の往復を記録。月産セルの結合後に再生を指示します。'),'teachMenu')+
  later.map(([id,k,en,jp,a,b])=>group(w.accounts.paid[id],D(en,jp),D(a,b),k,id)).join('')+
  '</div><h3>'+D('Other services','その他の事業')+'</h3><div class="unlock">'+
  group(w.equipment.extractor&&w.equipment.tank,D('Extractor + tank','抽出装置 ＋ タンク'),D('Tailings or ice → propellant','残渣または氷 → 推進剤'),'industry')+
  group(w.equipment.rack,D('Compute rack','計算機ラック'),D('Sell computation or optimise dispatch','計算販売・運行の最適化'),'industry')+
  group(w.equipment.science,D('Spectral camera','分光カメラ'),D('Observe a targeted impact','上段の衝突を分光観測'),'sky')+'</div>'+
  '<p>'+D('Contracts pay once. Local origin affects payment and score. Construction unlocks depend on hardware and the first build.',
   '契約の入金は各1回。月産の条件は検収と得点に関わります。設備の利用は搭載品と初号車の完成で決まります。')+'</p>'
}
export function guide(w,{D,button,profile,key}){
 const entry=(term,desc)=>'<dt>'+term+'</dt><dd>'+desc+'</dd>'
 const step=(k,t,d)=>button(k,'<b>'+t+'</b><small>'+d+'</small>')
 return nextSteps(w,D,button)+'<div class="spread"><b>'+D('First 30 minutes','最初の30分')+' · '+profile+'</b>'+button('keys',D('Controls','操作キー'))+'</div>'+
  '<p>'+D('Follow your equipment and stock. Fast-forward changes how far you get. Panels pause the clock.','装備と在庫に合わせて進めます。早送りで進み方は変わります。一覧画面では時計も止まります。')+'</p>'+
  '<div class="unlock">'+
  step('earth',D('01　Check the manifest','01　搭載品を確認'),D('Missing a collector or deck equipment? Check the launch record and plan a delivery.','回収車や船上機器がなければ打ち上げ記録から不足を確認し、補給を計画します。'))+
  step(w.realism.remote&&w.equipment.reactor?'fission':'power',D('02　Check power','02　電源を確認'),(w.realism.remote?D('A packed reactor must be hauled by 01, connected and started. Check the cable loss and dose first.',
   '梱包した炉は01が搬出し、接続後に起動指示が必要です。送電損失と線量の予測を確認できます。'):D('An onboard reactor starts with the base. Check storage and shadows if using solar.',
   '搭載炉は着陸時から給電。太陽光を使う場合は蓄電と影を確認します。'))+(w.radio?D(' · Allow for command delay.',' ・ 指示の伝搬時間も見込みます。'):''))+
  step('m:drive',D('03　Drive and dig','03　走行・掘削・投入'),D('Choose ground, lower the tool, drive forward and lift. At H, align the bin and tip. Turn the sieve on.','地面を指定し、具を下ろして前進。具を上げて H まで運び、向きを合わせて荷を空けたら、ふるいを起動。'))+
  step('production',D('04　Collect feed','04　焼結材をためる'),D('60 kg of dry soil supplies 30 kg of feed for one 1 m frame. Watch power and delays.','乾いた砂 60 kg から高さ 1 m の部材に使う焼結材 30 kg が取れます。電力と遅延も確認。'))+
  step(w.cells.length?'m:build':'earth',D('05　Extend the rail','05　レールを延長'),D('Select the anchor, face and height. Check the four feet and tilt. Confirm each join with ','接合元・面・高さを選び4脚と傾きを予測。1個ごとに確定 ')+key('place')+D('. A lower frame can clear a mound.','。盛り上がりには低い部材も試せます。'))+
  step('teachMenu',D('06　Repeat a haul','06　往復を教える'),D('Record a full trip by 01, then save and assign it. Check the next pass for ruts.','01 の往復を記録し、投入後に保存して再生。掘った跡に注意してください。'))+
  step('ops',D('07　Build from the far end','07　奥から設備を設置'),D('Conveyor, winder, works. Leave 60 kg feed and 120 kg parts. Start assembly in Operations. Machines block passage.','搬送・巻線・組立を設置。焼結材 60 kg、部品 120 kg を残し「運営」で増車を指示。設備上は通行不可。'))+
  step('polar',D('08　Send a cargo vehicle','08　補給品を引き取りに行く'),D('Choose one trip or repeat for arriving cargo. Keep the lane by the intake clear.','貨物の回収は「1往復」か「往復」を指示します。投入口の前を空けてください。'))+'</div>'+
  '<h3>'+D('After the first collector','初号車の完成後')+'</h3>'+
  [['Production','生産',productionSteps],['Logistics','物流',logisticsSteps],['Settlement & crew','建築・居住・住民',settlementSteps],['Spaceport & launches','宇宙港・射出',[...portSteps,orbitStep]],['Underground & control','地下・分業',undergroundSteps]].map(([en,jp,steps])=>
   '<details><summary>'+D(en,jp)+'</summary><div class="unlock">'+steps.map(([,k,a,b,c,d])=>step(k,D(a,b),D(c,d))).join('')+'</div></details>').join('')+
  '<details><summary>'+D('Working conditions','作業条件')+'</summary>'+['drive','excavate','arm','battery','structure','radio','earthOnly'].map(k=>'<p>'+(w.realism[k]?'✓ ':'○ ')+D(...features[k].name)+'<br><small>'+D(...features[k].detail)+'</small></p>').join('')+'</details>'+
  '<h3>'+D('Glossary','用語集')+'</h3><dl>'+glossary(D)+
  entry(D('Anchor / cell','接合元・セル'),D('An existing support and its powered rail. Attach to one of six faces.','設置済みの支持部材と給電レール。6面から接続を選びます。'))+
  entry(D('Safety factor','安全率'),D('Capacity divided by applied load. Below one predicts failure.','強度と作用荷重の比。1未満は破損予測です。'))+
  entry(D('Feed / tailings','焼結材・残渣'),D('Sorted fractions for the furnace and the oxygen plant.','ふるい分けた炉向けの原料と、酸素抽出に使える残りの土。'))+
  entry(D('Core / spares','コア・予備品'),D('Imported precision hardware and parts. Local feed cannot replace them.','地球製の精密機器と部品。焼結材では代用できません。'))+
  entry(D('kW / kWh','kW・kWh'),D('Instantaneous power / energy generated, spent or stored.','瞬時の電力と、発電・消費・蓄電したエネルギー。'))+
  ''+'</dl>'
}

export function searchIndex(w,{D,name,ja,stone}){
 const list=[]
 const add=(cmd,title,tag,alias='')=>list.push({cmd,title,tag,match:(title+' '+tag+' '+alias).normalize('NFKC').toLowerCase()})
 for(const k of [...Object.keys(blueprints),...Object.keys(buildingKinds),'pod','tunnel','lock'])
  add('town:'+k,townToken(k,D),D('Building','建築'),k)
 add('rooms:0',D('Arrival checklist','受け入れ準備 点検表'),D('Habitat','居住'))
 add('ops',D('Chip reserves','チップの備蓄'),D('Operations','運営'))
 for(const [i] of w.rovers.entries())add('inspect:rover:'+i,name('rover')+' '+String(i+1).padStart(2,'0'),D('Vehicle','機体'),'rover collector 回収車')
 for(let i=0;i<w.equipment.builder;i++)add('inspect:builder:'+i,itemName('builder',ja)+' '+(i?'B':'A'),D('Builder','結合機'),'builder 結合')
 add('inspect:equipment:radio',D('Base radio','基地通信'),D('Earth','地球との窓口'))
 for(const c of w.cells)add('inspect:cell:'+c.id,(c.k?name(c.k):stone.name(c.shape))+' #'+c.id,D('Cell','セル'),c.k)
 for(const [k,n] of Object.entries(w.equipment))if(n&&items[k])add('inspect:equipment:'+k,itemName(k,ja),D('Deck','船上'),itemName(k,!ja))
 for(const s of w.sites)if(s.m)add('inspect:site:'+s.id,D('Dig site','採掘点')+' #'+s.id,(s.ice?D('Ice ','氷 '):'')+Math.floor(s.m)+' kg')
 for(const [i] of w.landers.entries())add('inspect:lander:'+i,D('Lander ','着陸機 ')+(i+1),D('Logistics','物流'))
 for(const k of Object.keys(specs))add(permitted(w,'kit:'+k)?'kit:'+k:k==='reactor'&&w.realism.remote?'fission':'goals',name(k),D('Build','建設'),k)
 if(w.realism.structure&&w.cells.length)for(const k of Object.keys(shapes))add('shape:'+k,stone.name(k),D('Structure','構造'),k)
 for(const k of Object.keys(items))add('item:'+k,itemName(k,ja),D('Cargo','品目'),itemName(k,!ja)+' '+k)
 for(const [i,[en,jp,keys]] of machineTabs.entries())for(const key of keys)
  add('metals:'+(8+i),metalName(key,ja),D(en,jp),metalName(key,!ja)+' '+key)
 return list
}
