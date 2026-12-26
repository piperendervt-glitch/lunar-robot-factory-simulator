import {builderLabel} from './builder-berths.mjs'
import {catalogStatus,isProduct,productCard} from './catalog-card.mjs'
import {partIcon,recipePart} from './production-items.mjs'
import {icon,escapeHTML,townIcon,vehicleIcon} from './icons.mjs'
import {future} from './sim.mjs'
import {shapeGuide} from './masonry-ui.mjs'
import {glossary} from './terms.mjs'
import {partCard} from './construction.mjs'
import {specs,early} from './power.mjs'
import {contracts,origin} from './contracts.mjs'
import {items,itemName} from './manifest.mjs'
import {shapes} from './masonry.mjs'
import {features} from './realism.mjs'
import {machineRoad,machineTabs} from './machine-ui.mjs'
import {role,lineIds} from './machines.mjs'
import {metalName} from './metallurgy.mjs'
import {townCards,townToken,yardCard} from './town-ui.mjs'
import {everyCell,yardOf} from './yards.mjs'
import {blueprints,buildingKinds} from './architecture.mjs'

// The table describes the surface console. Pilot controls have their own context.
export const bindings={
 'm:base':['Home','Base view','視点を基地に戻す'],'m:drive':['KeyG','Drive rover','ローバーを運転'],'m:build':['KeyQ','Build','建設'],
 catalog:['KeyC','Build menu','建設一覧'],rotate:['KeyX','Rotate direction','向きを回す'],advise:['KeyR','Find an opening','空き場所を探す'],
 place:['KeyB','Place','施工を指示'],collect:['KeyE','Start / finish digging','掘る・やめる'],unload:['KeyZ','Unload at hopper','ホッパーに降ろす'],atlas:['KeyM','Map','地図'],
 ops:['KeyF','More','運営'],production:['KeyP','Flow','生産'],fleet:['KeyL','Fleet','機体'],
 search:['Slash','Search','検索'],notices:['KeyN','Notices','知らせ'],goals:['KeyO','Long-term questions','長い目で考える'],
 earth:['KeyU','Earth','地球との窓口'],power:['KeyI','Power','電力'],guide:['KeyK','Field guide','案内'],
 sky:['KeyV','Sky & lights','星空と照明'],pilot:['KeyT','Teleoperation','遠隔操作'],
 call:['KeyY','Ask Mission Control','管制室に聞く'],
 clean:['KeyH','Hide HUD','表示切替'],lang:['KeyJ','Language','言語'],
 pause:['Space','Pause','一時停止'],slower:['BracketLeft','Slower','減速'],faster:['BracketRight','Faster','加速'],
 up:['KeyW','Forward','前進'],left:['KeyA','Left','左'],down:['KeyS','Back','後退'],right:['KeyD','Right','右']
}
// Windows that open from a key. While one of them is open its own key closes
// it and another of these keys switches to that window.
const windows=['catalog','ops','production','fleet','search','notices','goals','earth','power','guide','sky']
export function windowKey(map,open,code){
 if(windows.includes(open))return windows.find(cmd=>map[cmd]===code)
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
 if(kind==='town')return w.free&&(Object.hasOwn(buildingKinds,key)||Object.hasOwn(blueprints,key)||['pod','tunnel','lock','iron','probe'].includes(key)||
  key==='blueprint'&&!!w.blueprints[+token.split(':')[2]])
 if(!w.cells.length)return false
 if(kind==='member')return ['tie','brace','column','beam'].includes(key)
 return kind==='shape'?Object.hasOwn(shapes,key)&&(w.realism.structure||key==='frame'):
  kind==='kit'&&Object.hasOwn(specs,key)&&(w.free||early(key))&&!(key==='reactor'&&w.realism.remote)
}
export const slotToken=u=>u.town?'town:'+(u.town.kind==='pod'&&u.town.shell==='iron'?'iron':u.town.kind)+(u.town.kind==='blueprint'?':'+u.town.index:''):u.k?'kit:'+u.k:u.metal?'member:'+u.metal:'shape:'+u.shape
export function toolbar(w,u,slots,register,ui,designs=[]){
 const {D,button,name,stone}=ui
 const chosen=slotToken(u)
 return slots.map((token,i)=>{
  const [group,k]=token.split(':')
  const title=group==='town'?townToken(k,D)+(k==='blueprint'?' #'+(1+Number(token.split(':')[2])):''):group==='member'?metalName(k,ui.ja):group==='kit'?name(k):stone.name(k)
  const extra=u.mode==='build'&&(group==='kit'||group==='shape')?partCard(w,u,group,k,ui):''
  const picture=group==='town'?townIcon(w,designs[i]||{kind:k,index:+token.split(':')[2]},title):icon(token,title,group==='shape'?{h:u.h,structure:w.realism.structure,tie:u.tie}:undefined)
  return button((register?'bindSlot:':'slot:')+i,'<kbd>'+(i+1)+'</kbd><span>'+picture+title+'</span>'+extra,token===chosen?'sel':'',!register&&!permitted(w,token),title)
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
 production:['coil','fab','mill',...lineIds],power:['film','mirror','block','solar','battery','reactor','pv','reflector','insulation'],logistics:['belt','lBelt']
}
export const categoryOrder=['structure','production','power','logistics','spaceport','architecture','living','communications','maintenance','observation']
const deck={
 production:['sieve','furnace','mre','extruder','lathe','ebm','glassworks','coater','extractor','tank'],
 power:['rfc','gasTank','sandBath'],communications:['mast','rack'],maintenance:['spares','parts','anode','nozzle','crucible'],
 observation:['science','parcel'],spaceport:['earthBeacon','earthSeam','earthCollar','earthCooler','earthCold','earthHydro']
}
export function catalogEntries(w,section,{D,ja,stone,name,descriptions={}}){
 const rows=[]
 const card=(cmd,label,hint,off=false)=>{rows.push({cmd,label,hint,off,section});return ''}
 const link=(cmd,en,jp,hint,hintJa,off)=>card(cmd,D(en,jp),D(hint,hintJa),off)
 const earth=()=>link('earth','Import equipment','船上設備を手配','Delivery and fitting via base radio','基地通信で発注・搬入と据付を確認')
 for(const k of groups[section]||[])if(k!=='reactor'||!w.realism.remote)card('kit:'+k,name(k),descriptions[k]||D('Lunar machine · assemble in Production','月で作った機械・生産画面で組立'))
 if(section==='architecture'||section==='living')townCards(w,section,{D},card)
 if(section==='structure'){
  const guide=shapeGuide(D)
  for(const k of Object.keys(shapes)){
   if(k==='frame'||w.realism.structure)card('shape:'+k,stone.name(k),guide[k])
   if(k==='frame')yardCard(D,card)
  }
 }
 if(section==='spaceport'){
  link('spaceport','Spaceport','宇宙港','Pads, propellant & timetable','パッド・推進剤・時刻表')
  link('route:driver','Lay a mass driver','マスドライバーを建設','Map and profile · 100 m at a time','地図と断面図で計画・100 mずつ延伸')
  link('driver','Launch & recovery','射出と受け取り','Profile, danger area & shipments','縦断図・落下域・出荷')
  link('port','Visiting landers','着陸場の運用','Power, pumping & reuse','給電・補給・再使用')
  earth()
 }
 if(section==='structure'){
  link('member:beam','Lunar beam','月で作った梁','One 1 m member · 10 kg','1 m・10 kg')
  link('member:column','Lunar post','月で作った柱','One 1 m member · 10 kg','1 m・10 kg')
  link('member:tie','Lunar tie rods','月で作ったタイロッド','Reinforce a joint','継手を補強')
  link('member:brace','Braided ties','繊維補強タイ','Braid + sintered seats + metal ends','引張補強・焼結座と金具')
  link('metals:2','Make structural parts','金属部材を製造','Cast → extrude → machine','鋳造 → 押出 → 切削')
 }
 if(section==='production'){
  link('heavy','Heavy equipment','重機','Heavy workshop, large excavator & earthworks','重工場・大型掘削機・大きな土工')
  link('metals:0','Molten electrolysis','溶融電解炉','Coarse grains → oxygen, Fe–Si, Al, Ti','ふるいに残った粗い粒 → 酸素・鉄・アルミ・チタン')
  link('metals:1','Casting & extrusion','鋳造・押出','Ingot → rod, wire or sheet','鋳塊 → 棒・線・板')
  link('metals:5','Glass kiln','ガラス炉','Graded slag → annealed glass','スラグの組成 → 鋳込み・徐冷')
  link('metals:6','Fibre drawing','繊維の延伸','Pt nozzle → tow, cloth, ties','白金ノズル → 繊維束・織物・補強材')
  link('metals:7','Vacuum coating','真空蒸着','Silicon cells or Al mirrors','精製 Si のセル・アルミ鏡')
  link('metals:8','Motors & reducers','電動機・減速機','Wind Al and finish cast gears','アルミ線の巻線と鋳造歯車の仕上げ')
  link('metals:12','LVDT & latching relay','差動変圧器と保持型継電器','Position and independent shutdown','位置・角度と独立した非常停止')
  link('metals:13','Core memory','磁気コア制御器','Material test and alignment','材料試験から専用回路へ')
  link('metals:14','Magnetic amplifier','磁気増幅器','Furnace, charging, motor','炉・充電・モーターの電力')
  link('notebook:lvdt','Bench notes','地上で確かめる','Four low voltage experiments','低電圧の実験ノートと測定値の比較')
  link('luna','Wave plate lab','波で判定する板の実験室','Compare wave interference with a direct terrain calculation','波の重なりと地形からの直接計算を比較')
  link('metals:9','Triode racks','真空三極管の制御器','Amplify → heat a rack → drive a motor','増幅 → 架の予熱 → モーター制御')
  link('metals:10','Lunar machinery','月で作った機械','Specify components, then assemble','部品表で設計を選び組み立てる')
  link('metals:11','Replicate the factory','工場の複製','Seed factory · from sieving to assembly','次の工場に使う 12 種類の設備・ふるいから組立台まで')
  link('metals:3','Metal 3D printer','金属3Dプリンタ','Electron beam → machining','ワイヤを積層して切削仕上げ')
  link('industry','Oxygen & compute','酸素・計算','Extractor, tank and rack','抽出装置・タンク・ラック')
  earth()
 }
 if(section==='power'){
  link('solarPark','Solar park','太陽光発電所','34 m trackers · compare shade and output','高さ34 mの追尾パネル・配置と影を比較')
  link('fission','Fission site','原子炉・線量','Power line and shielding','送電と遮蔽')
  link('power','Grid','電力計画','Generation and storage','発電と蓄電')
  link('route:grid','Feeder','連系線','Lunar Al · DC / AC','月で作ったアルミ線・地表 / 架空・直流 / 交流')
 }
 if(section==='logistics'){
  link('route:road','Sintered road','焼結舗装路','Lunar feed · 8 kg/m','月で作った焼結材・8 kg/m')
  link('route:rail','Freight rail','貨物レール','Iron rails and sleepers','月で作ったレール・まくら・台車')
  link('route:rope','Ropeway','索道','Fibre and posts','玄武岩繊維・焼結支柱')
  link('route:pipe','Pipeline','配管','Water, oxygen or hydrogen','水・酸素・水素')
 }
 if(section==='logistics'){
  link('port','Visiting landers','着陸場の運用','Paving and service cable','舗装・給電ケーブル')
  link('metals:10','Build Moon-made mining rovers','月で作った採掘ローバーを製造','Mining rover and builder bills','採掘ローバー・結合ロボットの部品表')
  link('polar','Cargo routes','運搬経路','Ice and waypoints','採氷と経由地')
  earth()
 }
 if(section==='communications'){
  link('earth','Base radio','地球との窓口','Flights, contracts and relay','補給便・契約・中継')
  link('station:radio','Relay mast','月面中継マスト','Requires radio outages','通信障害の設定で有効',!w.radio)
  link('industry','Compute rack','計算機ラック','Data link capacity','帯域と売上')
 }
 if(section==='maintenance'){
  link('metals:3','Fit lunar parts','月で作った部品を組み込む','Choose worker and target','担当機と取付先を選ぶ')
  link('station:health','Maintenance','摩耗と保守','Requires equipment health','摩耗等の設定で有効',!w.health)
  link('ops','Recover debris','落下部材を回収','Use a builder in reach','アーム範囲内の結合ロボットで回収')
  earth()
 }
 if(section==='observation'){
  link('sky','Sky & lights','星空と照明','Cameras and exposure','観測視点と露出')
  link('survey','Impact survey','衝突探査地図','After an impact','上段の衝突後に利用可',!w.impacts.length)
  earth()
 }

 for(const k of deck[section]||[])card('item:'+k,itemName(k,ja),D('Check supply flights','補給便で手配'))
 return rows
}
const normalized=s=>s.normalize('NFKC').toLowerCase().trim()
export function catalogRows(w,u,section,ui,filter='all',query=''){
 const needle=normalized(query),across=needle||filter!=='all'
 const base=future(w),seen=new Set(),list=[]
 for(const category of across?categoryOrder:[section]){
  for(const row of catalogEntries(w,category,ui)){
   const {cmd,label}=row
   if(seen.has(cmd)||needle&&!normalized(label+' '+(cmd.split(':')[1]||'')).includes(needle))continue
   seen.add(cmd)
   if(isProduct(cmd)){
    Object.assign(row,catalogStatus(w,u,cmd,ui,permitted(w,cmd),base))
    if(filter==='ready'&&!row.ready||filter==='stocked'&&!row.stocked||filter==='short'&&!row.missing)continue
   }else if(filter!=='all')continue
   list.push(row)
  }
 }
 return list
}
const linkSymbol=cmd=>({earth:'earth',supply:'earth',power:'power',solarPark:'power',fission:'power',sky:'sky',rooms:'base',station:'settings',metals:'lab',survey:'goal',industry:'lab'}[cmd.split(':')[0]]||'menu')
export function catalogResults(w,u,section,ui,filter,query){
 const {D,button,ico}=ui
 const list=catalogRows(w,u,section,ui,filter,query)
 const products=list.filter(r=>r.picture&&!r.cmd.startsWith('item:')),imports=list.filter(r=>r.cmd.startsWith('item:')),links=list.filter(r=>!r.picture)
 const group=rows=>'<div class="productGrid">'+rows.map(row=>productCard(w,row,ui)).join('')+'</div>'
 return (products.length?group(products):'')+(imports.length?'<h3>'+D('From Earth','地球から運ぶ機材')+'</h3>'+group(imports):'')+
  (links.length?'<h3>'+D('Controls & workshops','操作と関連画面')+'</h3><div class="kitCards grid">'+links.map(({cmd,label,hint,off})=>
   button(cmd,ico(linkSymbol(cmd))+label+'<small>'+hint+'</small>','',off)).join('')+'</div>':'')+
  (!list.length?'<p>'+D('No matching items.','該当するものはありません。')+'</p>':'')
}
export function catalog(w,u,section,ui,filter='all',query=''){
 const {D,button}=ui
 const choices=[['all',D('All','すべて')],['stocked',D('Materials in hand','材料が揃っている物')],['short',D('Missing items','足りない物が在る物')]]
 const nav=categoryOrder.map(k=>button('category:'+k,D(...categories[k]),!query&&filter==='all'&&k===section?'sel':'')).join('')
 return '<div class="catalogTools"><input type="search" id="catalogQuery" aria-label="'+D('Find by name','名前で検索')+'" placeholder="'+D('Find across categories','全分類を名前で検索')+'" value="'+escapeHTML(query)+'">'+
  choices.map(([key,title])=>button('filterCatalog:'+key,title,key===filter?'sel':'')).join('')+'</div>'+
  '<div class="categories">'+nav+'</div><p class="catalogContext">'+
  D('Current frame #','選択中のフレーム #')+u.sel+' · '+ui.direction+' · '+u.h.toFixed(2)+' m　'+D('Search and filters cover all categories. Shift + 1–6 assigns a part.','検索・絞り込みは全分類が対象です。Shift ＋ 1〜6 で登録。')+'<span id="catalogBind" role="status"></span></p>'+
  '<div id="catalogResults">'+catalogResults(w,u,section,ui,filter,query)+'</div>'
}

// Each entry opens an existing panel or a preview. No action is issued.
const productionSteps=[
 ['iron','metals:0','Metals','金属の自給','Fit an electrolysis cell, extruder and lathe. Melt 60 kg of coarse grains.','電解炉・押出機・切削加工機を補給。ふるいに残った粗い粒 60 kg を電解します。'],
 ['lunarTie','metals:2','Tie rods','タイロッド','Cast in a sand mould, extrude a rod and machine a pair.','砂型で鋳塊を作り、押出棒から2本組を切削します。'],
 ['glass','metals:5','Glass & fibre','ガラスと繊維','Use slag from high-voltage electrolysis. Check transparency before annealing.','高電圧電解のスラグをガラス炉へ。透明度を見て徐冷し、繊維も引けます。'],
 ['lunarKW','metals:7','Lunar solar cells','月で作った太陽電池','Coat clear glass, mount the trackers, then check shadows and delivered watts.','透明板にSiを蒸着し、追尾架台に搭載。隣の影と母線への出力を確認できます。'],
 ['motor','metals:8','Motors','モーター','Check the current alloy yield before rolling laminations. Wind aluminium wire.','合金の歩留まりから必要な鋼板量を確認し、積層鉄心とアルミ巻線を作ります。'],
 ['localRover','metals:10','Moon-made mining rover','月で作った採掘ローバー','Choose a control rack and compare the bill of materials with your stock.','制御器を選び、部品表で輸入品と月で作った部品を確認。組立後に走行して検収します。'],
 ['closure','metals:11','Replicate the factory','工場の複製','Install a second electrolysis cell. Check which machines still need proving.','月で作った 2 基目の電解炉を設置。未実証の設備と閉鎖率を確認できます。'],
]
const logisticsSteps=[
 ['road','route:road','Paving','焼結舗装路','Trace a short road from the dock. Keep the return lane clear.','ドックから短い路線を予告。帰り道をふさぐ待機車は機体一覧で確認できます。'],
 ['iceLine','route:rope','Routes to ice','採氷点への物流','Plan a ropeway or a rail line. Check the grade, supports and carts.','採氷点まで索道かレールを予告。勾配・支柱・台車の部品を確認します。'],
 ['waterLine','route:pipe','Water pipe','水の配管','Check pressure, freezing and the distance from future excavations.','高低差・末端圧・凍結を予測。支柱の近くを掘ると基礎が崩れることがあります。'],
 ['gridLink','route:grid','Power link','連系線','Connect a generating tower. Check line loss and switch protection.','発電塔と母線を月で作った電線で結びます。送電損失と開閉器の保護を確認できます。'],
 ['autoTon','fleet','Automatic haulage','無人搬入','Survey the terminal and assign a mining rover. Check the last 24 hours.','終端で採掘点を調べて配車。24時間内の砂搬入量を確認します。'],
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
 ['driverTest','route:driver','First 100 m','マスドライバーの試射','Check piers and foundation reaction. Pick a builder that fits with the 130 kg erector.','高架と基礎反力を確認。敷設機130 kgと同乗できる結合ロボットを選び、100 mで試射します。'],
 ['ballistic','driver','Surface delivery','10 km先へ弾道輸送','First send a net and its robot to the predicted landing point. The robot sets it up and collects the cargo.','着地点と危険域を予測し、先に受け取りの網とロボットを送ります。網を張るのも荷物を集めるのも、現地のロボットです。'],
]
const undergroundSteps=[
 ['proof','town:iron','Pressure test','金属殻の加圧試験','Check plate thickness and welds. Preheat, leak-test and proof-test.','板厚と溶接を確認。予熱と気密試験の後に加圧試験を行えます。'],
 ['buried','town:pod','Cut and cover','埋め戻し式の地下倉庫','Choose storage, then move chips after backfilling. On battery power, 01 drains its pack waiting at a ropeway. Hauling spoil back to the dock gives it a chance to recharge.','用途を倉庫にして埋め戻した後、チップを搬入します。電池式の01は索道で搬出中も切羽で電池を消費します。採掘ローバーで搬出すればドックで毎回充電できます。'],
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
// The first unpaid step of one line of work, for a player who has said what
// they are after. The entry can point to an order or a flight instead, while
// the machine the step needs is still missing.
const tracks={metal:productionSteps,people:settlementSteps,all:path}
export function trackStep(w,name='all'){
 const step=tracks[name].find(([id])=>!w.accounts.paid[id]&&(w.crew?.enabled||!crewGoals.includes(id)))
 return step&&{id:step[0],entry:nextAction(w,step)}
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
 return '<div class="spread wrap"><b>'+profile+' · '+done+' / '+contracts.length+'</b><em>'+D('Share made on the Moon ','月で作った割合 ')+(share*100).toFixed(2)+'%</em></div>'+
  '<div class="flex wrap goalLinks">'+button('contracts',D('Earth contracts','地球の契約一覧'))+button('ledger',D('Accounts','収支'))+button('guide',D('Field guide','案内'))+button('settings',D('Realism','現実度'))+'</div>'+
  (nextSteps(w,D,button)||'<div class="nextTask"><b>'+title+'</b><p>'+hint+'</p></div>')+
  '<h3>'+D('Equipment and supplies','必要な設備と材料')+'</h3><div class="unlock">'+
  group(w.rovers.length&&w.equipment.sieve,D('Mining rover + sieve','採掘ローバー ＋ ふるい'),D('Soil → sinter feed and coarse grains','砂 → 焼結材と粗い粒'),'production')+
  group(tools,D('Starter + rails + builder + furnace','初期セル ＋ レール ＋ 結合ロボット ＋ 炉'),D('Frames → conveyor, winder, works and early power','構造 → 搬送・巻線・組立・初期電力'),tools?'m:build':'earth')+
  group(has('belt')&&has('coil')&&has('fab')&&w.equipment.parts,D('Complete workshop','生産ラインをそろえる'),
   ['belt','coil','fab'].map(k=>(has(k)?'✓ ':'○ ')+name(k)).join(' / ')+D(' + spares → mining rover',' ＋ 予備品 → 採掘ローバー'),'production')+
  group(w.free,D('Supply flights','補給便'),D('Compare the cargo mass and launch fee to bring in missing equipment.',
   '足りない設備を地球から運ぶときの重さと打ち上げ費用を確認できます。'),'earth')+
  group(w.crew?.arrivals,D('Crew, safety and EVA','人・安全・船外活動'),D('Landing pad + lock + habitat','着陸場・エアロック・居住区'),'people','firstCrew')+
  group(w.port.paved&&w.equipment.cable,D('Paving + cable','舗装 ＋ 給電ケーブル'),D('Receive and connect a guest','客機の受入・接続'),'port')+
  '</div><h3 id="metalRoad">'+D('Metals · demonstration contracts','金属の自給と実証契約')+'</h3><div class="unlock metalRoad">'+
  group(w.accounts.paid.foundry,D('Molten electrolysis','溶融レゴリス電解炉'),D('Deliver and fit the cell → 60 kg of coarse grains per charge','補給・据付 → ふるいに残った粗い粒 60 kg ずつを電解'),'metals:0','foundry')+
  group(w.accounts.paid.iron,D('First kilogram of iron','最初の鉄 1 kg'),D('O₂ + Fe–Si → mold, ingot and rod','酸素と鉄・ケイ素合金 → 砂型、鋳塊、押出棒'),'metals:1','iron')+
  group(w.accounts.paid.lunarTie,D('Lunar tie rods','月で作ったタイロッド'),D('Machine rod → reinforce a joint','棒を切削 → 継手を補強、梁と柱も製造可'),'metals:2','lunarTie')+
  group(w.accounts.paid.rolling,D('Drive on printed wheels','月で作った車輪で走行'),D('Wire → electron beam → machine, install, drive','ワイヤ → 電子ビーム造形 → 仕上げ・交換・走行'),'metals:3','rolling')+
  group(w.accounts.paid.transmit,D('Transmit through lunar Al','月で作ったアルミ線で送電'),D('High voltage → bare pair + insulators → guest or reactor','高電圧電解 → 裸線と碍子 → 客機給電・原子炉延長線'),'metals:1','transmit')+
  '</div><h3 id="glassRoad">'+D('Solar cells from sheet glass','板ガラスから太陽電池を作る')+'</h3><div class="unlock metalRoad">'+
  group(w.accounts.paid.glass,D('Anneal the first sheet','初めての板ガラス'),D('Glass kiln → cast basalt or clarify slag for cells','ガラス炉で鋳込み・徐冷。透明板には高電圧電解後のスラグを使用'),'metals:5','glass')+
  group(w.accounts.paid.fiber,D('Draw fibre','最初の繊維束'),D('Pt nozzle → tow → cloth and insulation','白金合金ノズルから引き出し、織物や断熱材へ'),'metals:6','fiber')+
  group(w.accounts.paid.firstWatt,D('First lunar watt','月で作った太陽電池で 1 W'),D('Refine silicon → deposit on clear glass → mount and wire','Si 精製 → 透明板に蒸着 → 金属架台と電線を組み、結合ロボットで設置'),'metals:7','firstWatt')+
  group(w.accounts.paid.lunarKW,D('1 kW from lunar cells','月で作った太陽電池の発電だけで 1 kW'),D('Check shadows, tracking and cable loss at the bus','追尾架台を増設。地形と隣の設備の影、送電損失を確認'),'power','lunarKW')+
  group(w.accounts.paid.iceLight,D('Light the ice site','月で作った鏡で採氷地点を照らす'),D('Deposit Al, mount the mirror and aim at the ice','鏡基板にアルミを蒸着。建設後に電力計画で永久影へ向ける'),'power','iceLight')+
  '</div>'+machineRoad(w,group,D)+
  '<h3>'+D('Logistics, settlement & launches','物流・居住・射出')+'</h3><div class="unlock metalRoad">'+
  group(w.teaching?.laps,D('Record or repeat','お手本を記録・くり返す'),D('A working rover controller can repeat a recorded route or operation.','制御器が使える採掘ローバーは、走った道と作業をお手本として覚えられます。'),'teachMenu')+
  later.map(([id,k,en,jp,a,b])=>group(w.accounts.paid[id],D(en,jp),D(a,b),k,id)).join('')+
  '</div><h3>'+D('Other services','その他の事業')+'</h3><div class="unlock">'+
  group(w.equipment.extractor&&w.equipment.tank,D('Extractor + tank','抽出装置 ＋ タンク'),D('Coarse grains or ice → propellant','粗い粒または氷 → 推進剤'),'industry')+
  group(w.equipment.rack,D('Compute rack','計算機ラック'),D('Sell computation or optimise dispatch','計算販売・運行の最適化'),'industry')+
  group(w.equipment.science,D('Spectral camera','分光カメラ'),D('Observe a targeted impact','上段の衝突を分光観測'),'sky')+'</div>'+
  '<p>'+D('Earth pays once per contract. Some offers specify which parts must come from the Moon.',
   '契約ごとに入金は 1 回です。月で作った部品が条件の契約もあります。')+'</p>'
}
export function guide(w,{D,button,profile,key}){
 const entry=(term,desc)=>'<dt>'+term+'</dt><dd>'+desc+'</dd>'
 const step=(k,t,d)=>button(k,'<b>'+t+'</b><small>'+d+'</small>')
 return '<h3>'+D('Reference by topic','分野別の手引き')+'</h3>'+
  [['Production','生産',productionSteps],['Logistics','物流',logisticsSteps],['Settlement & crew','建築・居住・住民',settlementSteps],['Spaceport & launches','宇宙港・射出',[...portSteps,orbitStep]],['Underground & control','地下・分業',undergroundSteps]].map(([en,jp,steps])=>
   '<details><summary>'+D(en,jp)+'</summary><div class="unlock">'+steps.map(([,k,a,b,c,d])=>step(k,D(a,b),D(c,d))).join('')+'</div></details>').join('')+
  '<details><summary>'+D('Rover power and recovery','ローバーの電源と救出')+'</summary>'+
   '<p>'+D('All rovers use an onboard battery. In sunlight, fitted panels can charge the parked rover. The hopper dock can also charge it from the base.',
    'どのローバーも車載電池で動きます。太陽電池があれば、日なたに停車して充電できます。ホッパー前のドックでは基地の電気でも充電できます。')+'</p>'+
   '<p>'+D('On the map, pause over a destination for a round-trip estimate. Under Fleet, select a rover to change automatic recharge trips or send another rover for recovery.',
    '地図で行き先にカーソルを置くと往復の見積もりが出ます。「機体」で各ローバーの自動退避を切り替えたり、電池が少ない機体に別のローバーを救出に送ったりできます。')+'</p>'+
   button('fleet',D('Fleet','機体'))+'</details>'+
  '<details><summary>'+D('Working conditions','作業条件')+'</summary>'+['drive','excavate','arm','structure','radio','earthOnly'].map(k=>'<p>'+(w.realism[k]?'✓ ':'○ ')+D(...features[k].name)+'<br><small>'+D(...features[k].detail)+'</small></p>').join('')+'</details>'+
  '<details><summary>'+D('Glossary','用語集')+'</summary><dl>'+glossary(D)+
  entry(D('Support / power cell','支え・給電セル'),D('An existing part carries a powered rail. Attach a new part to one of its six faces.','給電レールのある部材が支えになります。新しい部材は六つの面のどれかにつなげます。'))+
  entry(D('Safety factor','安全率'),D('Capacity divided by applied load. Below one predicts failure.','強度と作用荷重の比。1未満は破損予測です。'))+
  entry(D('Sinter feed / coarse grains','焼結材・粗い粒'),D('Sorted fractions for the furnace and the oxygen plant.','ふるい分けた炉向けの原料と、酸素抽出に使える残りの土。'))+
  entry(D('Core / spares','コア・予備品'),D('Imported precision hardware and parts. Local feed cannot replace them.','地球製の精密機器と部品。焼結材では代用できません。'))+
  entry(D('kW / kWh','kW・kWh'),D('Instantaneous power / energy generated, spent or stored.','瞬時の電力と、発電・消費・蓄電したエネルギー。'))+
  '</dl></details>'
}

export function searchImage(w,u,row){
 const {cmd,title,part}=row,[kind,type,id]=cmd.split(':')
 if(kind==='metals')return partIcon(recipePart(part),title)
 if(cmd==='town:yard')return icon('shape:frame',title,{h:1,structure:w.realism.structure})
 if(kind==='town'||kind==='kit')return icon(cmd,title)
 if(kind==='shape')return icon(cmd,title,{h:u.h,structure:w.realism.structure,tie:u.tie})
 if(kind==='item')return icon('cargo:'+type,title)
 if(kind==='inspect'){
  if(type==='rover'||type==='builder')return vehicleIcon(w,type,+id,title)
  if(type==='lander')return icon('route:lander',title)
  if(type==='equipment')return icon('cargo:'+(id==='radio'?'mast':id),title)
  if(type==='cell'){
   const c=everyCell(w).find(c=>c.id===+id)
   if(c)return c.k?icon('kit:'+c.k,title):c.metal?icon('member:'+c.metal,title):icon('shape:'+(c.shape||'frame'),title,{h:c.h,structure:w.realism.structure,tie:c.fiberTie?'fiber':c.localTie?'local':!!c.tie})
  }
 }
 return ''
}
export function searchIndex(w,{D,name,ja,stone}){
 const list=[]
 const add=(cmd,title,tag,alias='',part)=>list.push({cmd,title,tag,part,match:(title+' '+tag+' '+alias).normalize('NFKC').toLowerCase()})
 // What already stands in this world comes first, then what can be made.
 for(const [i] of w.rovers.entries())add('inspect:rover:'+i,name('rover')+' '+String(i+1).padStart(2,'0'),D('Vehicle','機体'),'rover collector '+String(i+1).padStart(2,'0')+' 回収車 '+String(i+1).padStart(2,'0'))
 for(let i=0;i<w.equipment.builder;i++)add('inspect:builder:'+i,itemName('builder',ja)+' '+builderLabel(i),D('Builder','結合ロボット'),'builder 結合機 '+builderLabel(i))
 for(const [k,n] of Object.entries(w.equipment))if(n&&items[k])add('inspect:equipment:'+k,itemName(k,ja),D('Deck','船上'),itemName(k,!ja))
 add('inspect:equipment:radio',D('Base radio','基地通信'),D('Earth','地球との窓口'))
 for(const t of w.park?.units||[])add('inspect:park:'+t.id,D('Solar park ','太陽光発電所 ')+t.id,D('Power','電力'))
 for(const t of w.heavy||[])add('inspect:heavy:'+t.id,(t.kind==='shop'?D('Heavy workshop','重工場'):D('Large excavator','大型掘削機'))+' #'+t.id,D('Heavy equipment','重機'))
 for(const [i] of w.landers.entries())add('inspect:lander:'+i,D('Lander ','着陸船 ')+(i+1),D('Logistics','物流'))
 for(const c of everyCell(w))add('inspect:cell:'+c.id,(c.k?name(c.k):stone.name(c.shape))+' #'+c.id,yardOf(w,c.id)?D('Separate frame','離れたフレーム'):D('Cell','セル'),c.k)
 for(const s of w.sites)if(s.m)add('inspect:site:'+s.id,D('Dig site','採掘点')+' #'+s.id,(s.ice?D('Ice ','氷 '):'')+Math.floor(s.m)+' kg')
 add('solarPark',D('Solar park','太陽光発電所'),D('Build','建設'),'太陽光発電所 大型パネル ソーラーパネル solar park farm 34 m')
 add('heavy',D('Heavy equipment','重機'),D('Build','建設'),'重機 重工場 大型掘削機 土工 掘削 土手 斜路 heavy workshop large excavator earthworks berm ramp')
 add('rooms:0',D('Arrival checklist','受け入れ準備 点検表'),D('Habitat','居住'))
 add('ops',D('Chip reserves','チップの備蓄'),D('More','運営'))
 for(const k of Object.keys(specs))add(permitted(w,'kit:'+k)?'kit:'+k:k==='reactor'&&w.realism.remote?'fission':'goals',name(k),D('Build','建設'),k)
 if(w.realism.structure&&w.cells.length)for(const k of Object.keys(shapes))add('shape:'+k,stone.name(k),D('Structure','構造'),k)
 for(const k of [...Object.keys(blueprints),...Object.keys(buildingKinds),'pod','tunnel','lock','yard'])
  add('town:'+k,townToken(k,D),D('Building','建築'),k)
 for(const k of Object.keys(items))add('item:'+k,itemName(k,ja),D('Cargo','品目'),itemName(k,!ja)+' '+k)
 for(const [i,[en,jp,keys]] of machineTabs.entries())for(const key of keys)
  add('metals:'+(8+i),metalName(key,ja),D(en,jp),metalName(key,!ja)+' '+key,key)
 return list
}
