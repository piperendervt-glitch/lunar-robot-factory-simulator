// First flight. Unlike a supply pod, the factory has a fixed dry hull
// and uses its own axial and belly engines for every launcher class.
import {FIRST_ROCKETS,firstMission} from './physics.mjs'
import {vitaminNames} from './vitamins.mjs'
import {townFields} from './town-cargo.mjs'
import {MANIFEST,PLANT,START_CARGO,frameMass,kits,specs} from './power.mjs'
import {freight,packing} from './supply.mjs'
import {roverModel} from './rover.mjs'
import {economy,launchCost} from './economy.mjs'
import {REACTOR,doseRate,separation} from './reactor.mjs'

export const BAY_VOLUME=7,TANK=5650
export const BASE={mass:MANIFEST.hull+MANIFEST.propulsion+MANIFEST.doors+MANIFEST.services}
export const rockets=FIRST_ROCKETS
const names={
 reactor:['Fission + 600 m high-voltage cable','核分裂電源・高圧線600 m'],solar:['Tracking solar panel · 6 m²','追尾パネル 6 m²'],
 battery:['Battery · 20 kWh','蓄電池 20 kWh'],film:['Solar film','薄膜太陽電池'],mirror:['Mirror & drive','鏡の反射膜・駆動部'],
 sieve:['Sieve & hopper','ふるい・ホッパー'],furnace:['Sintering furnace','焼結炉'],rails:['Rails & hoist','レール・昇降機'],
 starter:['Starter frame','最初のフレーム'],builder:['Builder','結合ロボット'],rover:['Mining rover','採掘ローバー'],
 parts:['Workshop spares','工場・採掘ローバー予備品'],feed:['Sinter feed · 1 kg','焼結材 1 kg'],core:['Precision core','精密機器（コア）'],
 science:['Spectral camera','分光カメラ'],
 cable:['Service cable','給電ケーブル'],
 extractor:['Oxygen plant','酸素抽出装置'],
 tank:['Cryogenic tanks','極低温タンク'],
 rfc:['Regenerative fuel cell','再生型燃料電池'],
 gasTank:['H₂ + O₂ pressure vessels','水素・酸素高圧タンク対'],
 sandBath:['Molten regolith store','溶融蓄熱槽'],
 methane:['Methane canister','メタン容器'],
 rack:['Compute rack','計算機ラック'],
 parcel:['Client dosimeter','請負品・線量計'],
 spares:['Replacement parts','交換部品一式'],
 tie:['Steel tie rods (pair)','鋼製タイロッド 2本組'],
 mast:['Local relay mast','月面中継マスト'],
 mre:['Molten regolith cell & foundry','溶融レゴリス電解炉・鋳造機'],
 extruder:['Extrusion & wire mill','押出・伸線機'],
 ebm:['Wire electron-beam printer','電子ビーム金属3Dプリンタ'],
 lathe:['Compact machine tool','小型切削加工機'],
 anode:['Replacement inert anode','交換用不活性陽極'],
 glassworks:['Glass kiln & Pt drawing head','ガラス炉・徐冷炉・白金延伸ヘッド'],
 coater:['Silicon refiner & vacuum source','Si 精製・真空蒸着装置'],
 nozzle:['Spare Pt alloy nozzle','交換用白金合金ノズル'],
 crucible:['Spare source crucible','交換用蒸着るつぼ'],
 dopant:['Dopant pack','ドーパント 1 kg'],
 controller:['Tracker controller & drives','追尾制御器・駆動部'],
 harness:['Precision wiring & connectors','精密配線・端子'],
 ...vitaminNames,...townFields((kg,m3,cr,en,ja)=>[en,ja])
}
export const itemName=(key,ja)=>names[key][ja?1:0]
export const tierName=(key,ja)=>({
 small:['Small','小型'],medium:['Medium','中型'],large:['Large','大型'],heavy:['Heavy','特大型'],giant:['Giant','超大型']
})[key][ja?1:0]
export const items=Object.fromEntries(Object.keys(names).map(k=>[k,freight[k]]))
const standard={reactor:1,battery:1,...START_CARGO,sieve:1,furnace:1,rails:1,starter:1,builder:2,rover:1,parts:1,core:1}
export const presets={
 standard:{tier:'heavy',items:standard},
 minimum:{tier:'medium',items:{}},
 power:{tier:'large',items:{...standard,reactor:0,solar:2,battery:3,builder:1,mirror:1}}
}

export function firstQuote(tier,quantities,settings,roverSpec){
 const e=economy(settings)
 const {mass,volume,goods,valid}=packing(quantities,e,roverSpec)
 const rocket=Object.hasOwn(rockets,tier)&&rockets[tier]
 const errors=[],landed=BASE.mass+mass,total=e.prices.base+goods+(rocket?launchCost(rocket,e):0),remaining=e.budget-total
 const f=firstMission(rocket?tier:'heavy',landed)
 const {wet,trim}=f,prop=wet-landed,axial=f.captureBurn.mass-f.descent.mass,belly=f.descent.mass-landed
 if(!valid||!rocket)errors.push('invalid')
 if(valid&&Object.keys(items).some(k=>quantities[k]>items[k].max))errors.push('slots')
 if(rocket&&wet>rocket.tli)errors.push('mass')
 if(volume>BAY_VOLUME)errors.push('volume')
 if(prop>TANK)errors.push('tank')
 if(remaining<0)errors.push('fund')
 if(!errors.length&&!f.valid)errors.push('flight')
 return {mass,volume,goods,landed,wet,trim,prop,axial,belly,total,remaining,errors,economy:e}
}

// The loadout can support a full production line when these tools are present.
const buildTools=e=>!!(e.rails&&e.starter&&e.builder)
// The legacy training sequence drives the first vehicle. The player's
// production outlook, by contrast, can use any equipped rover.
const firstRover=spec=>roverModel(Array.isArray(spec)?spec[0]:spec)
export const canTrain=(e,roverSpec)=>!!(e.rover&&firstRover(roverSpec).width&&e.sieve&&e.furnace&&buildTools(e)&&e.parts)
const frame=frameMass(.3)
const lineFeed=kits.reduce((sum,key)=>sum+specs[key].print,3*frame+PLANT.kit)
export function outcomes(e,ja,settings={},roverSpec){
 const d=(a,b)=>ja?b:a
 const vehicle=e.rover>0,designs=Array.isArray(roverSpec)?roverSpec:[roverSpec]
 const mining=vehicle&&designs.some(s=>roverModel(s).width>0),local=mining&&e.sieve>0
 const tools=buildTools(e)
 const sinter=e.furnace&&tools&&(local||e.feed>=frame)
 const assemble=sinter&&e.parts&&(local||e.feed>=lineFeed)
 const store=(e.battery||0)*PLANT.store
 const distance=separation(REACTOR),dose=doseRate(distance)*1e6
 const lead=firstRover(roverSpec)
 const deploy=vehicle&&lead.arm&&lead.cap>=REACTOR.kg
 const night=!e.reactor?d('Storage alone ≤ '+store+' h at 1 kW','蓄電のみで基本負荷を最大 '+store+' 時間'):
  !settings.remote?d('10 kW onboard · irradiation omitted','船内10 kW・被ばく省略'):
  (deploy?d('Deploy via Power','電力計画で設置'):
   d('Rover 01 needs an arm and a tray for '+REACTOR.kg+' kg','設置には 01 に腕と '+REACTOR.kg+' kg 以上の荷台が必要'))+
  ' · '+distance+' m / '+dose+' µGy/h'
 return [
  {label:d('Mining','採掘'),ok:mining,detail:!vehicle?d('No mining rover','採掘ローバーなし'):!mining?
   d('No bucket · transport only','バケットなし・運搬専用'):local?
   d('Can refine regolith','ふるいで焼結材に加工可'):d('Can dig, no sieve','採掘可・ふるいなし')},
  {label:d('Sintering','焼結'),ok:!!sinter,detail:!e.furnace?d('No furnace','焼結炉なし'):!tools?
   d('No builder or rail path','結合ロボット・レール・初期セルが必要'):!sinter?d('Need 18.8 kg for a frame','セルには焼結材 18.8 kg 以上が必要'):
   local?d('Can make sinter feed','現地で焼結材を作れます'):d('Packed sinter feed only','持参した焼結材のみ')},
  {label:d('Assembly','組立'),ok:!!assemble,detail:!e.builder?d('No builder','結合ロボットなし'):
   !tools?d('Needs rails and starter','レール・初期セルが必要'):!e.parts?d('Missing spares','予備品なし'):
   assemble?d('Build the line first','生産ライン建設後に可能'):d('Needs a furnace and sinter feed','炉と十分な焼結材が必要')},
  {label:d('Night','越夜'),ok:!!e.reactor&&(!settings.remote||deploy),detail:night}
 ]
}
