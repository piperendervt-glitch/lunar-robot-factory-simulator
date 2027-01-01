import {installedLocal} from './switchboard.mjs'
import {shelter} from './building-space.mjs'
import {protectedStock} from './chip-store.mjs'
import {readiness} from './habitat.mjs'
import {metalMass} from './metallurgy.mjs'
import {replication} from './machines.mjs'
import {PLANT,MANIFEST,specs,frameMass} from './power.mjs'
import {everyCell} from './yards.mjs'

// Stock transferred from the Earth-made workshop set. Reels have their own inventory.
export const spareMass=k=>!k||specs[k].imported||specs[k].lunar?0:specs[k].mass-specs[k].print-specs[k].core*MANIFEST.core
export const newAccounts=(cargo,landed,adjusted)=>({
 imported:landed-60*(cargo.methane||0),freight:0,adjusted,paid:{},online:0,night:null
})

// Imported construction stock stays in the denominator even if lost.
// Only material in commissioned lunar hardware is on the local side.
export function origin(w){
 let local=w.port?.paved?w.port.localKg||0:0
 local+=(w.port?.installedLocal||0)+(w.driver?.local||0)
 for(const pad of w.aprons||[])if(pad.paved&&!pad.damage)local+=pad.localKg
 local+=w.workshop?.local||0
 local+=w.fission?.shield||0
 local+=w.winter?.bathKg||0
 for(const p of w.buildings||[])if(!p.broken)local+=p.local||0
 for(const h of w.habitats||[])if(!h.broken)local+=h.local||0
 for(const l of w.lines||[])if(l.ready)local+=l.local
 for(const t of w.winter?.towers||[])if(t.ready)local+=t.kg-3.05
 for(const t of w.park?.units||[])if(t.ready)local+=t.kg-t.imported+t.soil
 const parts=record=>Object.keys(record||{}).reduce((n,k)=>n+(record[k]?metalMass[k]:0),0)
 local+=parts(w.metal?.installed)+installedLocal(w.metal)
 for(const [i,b] of Object.entries(w.metal?.builders||{}))if(!w.lost.includes(Number(i)))local+=b.local
 for(const [id,p] of Object.entries(w.metal?.builderParts||{}))if(!w.lost.includes(Number(id.slice(7))))local+=parts(p)
 if(w.port?.localLine&&w.port.guest?.connected)local+=metalMass.cable
 if(w.fission?.ready&&w.fission.extension)local+=Math.max(0,w.fission.length-600)*metalMass.cable/100
 local+=(w.health?.core?.shield||0)+(w.health?.rack?.shield||0)
 for(const c of everyCell(w)){
  local+=(c.cost||0)-(c.packedFeed||0)+(c.localTie?metalMass.tie:0)+(c.metal?metalMass[c.metal]:0)
  if(c.k)local+=specs[c.k].print-(c.devicePacked||0)
  if(specs[c.k]?.lunar)local+=c.machine?.local??(metalMass[c.k]-(c.k==='pv'?3.05:c.k==='reflector'?3:0))
 }
 local+=w.health?.furnace?.localPart||0
 for(const [i,r] of w.rovers.entries()){
  const h=w.health?.['rover'+i]
  if(!h?.stripped)local+=(r.local||0)+(h?.localPart||0)+parts(r.metal)
 }
 const earth=w.accounts.imported
 return {local,earth,adjusted:w.accounts.adjusted,share:local/(earth+local)}
}

export const sifted=w=>Math.max(0,w.delivered-w.raw)
export const contracts=[
 {id:'sieve',label:['Sieve 60 kg of lunar soil','掘った砂を 60 kg ふるい分ける'],
  done:w=>sifted(w)>=frameMass(1)/PLANT.yield-1e-6},
 {id:'frame',label:['Join a frame using only Moon-made sinter feed','月で作った焼結材だけでセルを作り結合する'],
  done:w=>everyCell(w).some(c=>c.id&&c.cost>=frameMass(.3)&&!c.packedFeed)},
 {id:'robot',label:['Assemble a mining rover with 60 kg of lunar parts','月で作った部品 60 kg で採掘ローバーを組み立てる'],
  done:w=>w.rovers.some(r=>r.local===PLANT.kit)},
 {id:'pad',label:['Pave a landing pad','着陸場に焼結材を敷設する'],done:w=>w.port?.paved||w.aprons?.some(p=>p.paved&&!p.damage)},
 {id:'oxygen',label:['Extract 1 kg of oxygen','酸素を累計 1 kg 抽出する'],done:w=>w.oxygenMade>=1},
 {id:'night',label:['Keep base and heaters powered from dusk to dawn','日没から日の出まで基本負荷と保温に全量給電する'],
  done:w=>w.accounts.night==='complete'},
 {id:'survey',label:['Record an impact spectrum','分光カメラで衝突噴煙を観測する'],
  done:w=>w.impacts.some(h=>h.observation?.layers?.length)},
 {id:'parcel',label:['Mount the client’s passive dosimeter','商用貨物の受動線量計を据え付ける'],
  done:w=>w.equipment.parcel},
 {id:'foundry',label:['Land a molten regolith cell','溶融レゴリス電解炉を月面に届ける'],done:w=>w.equipment.mre||w.landers.some(l=>l.items.mre)},
 {id:'iron',label:['Recover 1 kg of Fe in alloy','合金中の鉄を 1 kg 回収する'],done:w=>w.metal.ironMade>=1-1e-9},
 {id:'lunarTie',label:['Finish a lunar tie rod pair','月でタイロッドを 1 組作る'],done:w=>w.metal.tiesMade>0},
 {id:'rolling',label:['Refit a mining rover with lunar wheels and drive it','月で作った車輪を採掘ローバーに取り付けて走らせる'],done:w=>w.metal.rolled},
 {id:'transmit',label:['Use lunar aluminium to power a guest or extend a reactor line','月で作ったアルミ線で客機に給電するか遠隔炉の延長線で送電する'],done:w=>w.metal.transmitted},
 {id:'glass',label:['Anneal a glass sheet','最初の板ガラスを徐冷する'],done:w=>w.metal.glassMade>0},
 {id:'fiber',label:['Draw a first bundle of fibre','最初の繊維束を引く'],done:w=>w.metal.fiberMade>0},
 {id:'firstWatt',label:['Deliver 1 W from lunar cells','月で作った太陽電池で母線に 1 W を送る'],done:w=>w.lunar>=.001},
 {id:'lunarKW',label:['Deliver 1 kW from lunar cells alone','月で作った太陽電池の発電だけで 1 kW を送る'],done:w=>w.lunar>=1},
 {id:'iceLight',label:['Illuminate the ice site with a lunar mirror','月で作った鏡で永久影の採氷地点を照らす'],done:w=>w.iceBeam>0},
 {id:'motor',label:['Run a lunar motor','月で作ったモーターを回す'],done:w=>w.metal.spun},
 {id:'triode',label:['Amplify with an open triode','開放三極管で増幅する'],done:w=>w.metal.amplified},
 {id:'control',label:['Run a motor under triode control','三極管の制御器でモーターを回す'],done:w=>w.metal.controlled},
 {id:'localRover',label:['Drive a mining rover over 50% lunar by mass','月で作った部品が重さで 50% を超える採掘ローバーを走らせる'],
  done:w=>w.metal.proven?.lRover&&w.rovers.some(r=>r.travelled&&r.machine?.share>.5)},
 {id:'secondMre',label:['Install a second electrolysis cell made on the Moon','月で作った 2 基目の電解炉を据え付ける'],
  done:w=>w.equipment.mre&&w.metal.proven?.lMre&&w.cells.some(c=>c.k==='lMre'&&c.machine)},
 {id:'closure',label:['Reach 90% replication closure','工場の閉鎖率90%に到達する'],
  done:w=>w.metal.proven?.lMre&&replication(w).closure>=.9},
 {id:'sense',label:['Measure a position with an LVDT','差動変圧器で位置を測る'],done:w=>w.metal.sensed},
 {id:'trip',label:['Trip a live furnace by relay alone','継電器だけで通電中の炉を非常停止'],done:w=>w.metal.tripped},
 {id:'align',label:['Align a motor with magnetic memory','磁気コア制御器で位置合わせ'],done:w=>w.metal.coreAligned},
 {id:'regulate',label:['Throttle furnace heat magnetically','磁気増幅器で炉の加熱電力を調節'],done:w=>w.metal.regulated},
 {id:'coldDrive',label:['Drive on core control with no heaters','ヒーター電力ゼロの磁気コア制御器で採掘ローバーを走行'],
  done:w=>w.rovers.some(r=>r.travelled&&r.machine?.design.control.startsWith('core')&&r.machine.heater===0)},
 {id:'road',label:['Sinter a road','最初の舗装路を焼結する'],done:w=>w.lines?.some(l=>l.kind==='road'&&l.ready)},
 {id:'iceLine',label:['Commission rail or ropeway to ice','採氷点までレールか索道を開通させる'],
  done:w=>w.lines?.some(l=>l.ready&&l.iceSite&&l.carts.length&&!l.fault)},
 {id:'waterLine',label:['Commission a water pipe','水の配管を敷設する'],
  done:w=>w.lines?.some(l=>l.ready&&l.kind==='pipe'&&l.options.fluid==='water'&&!l.fault)},
 {id:'gridLink',label:['Feed the bus from a tower via lunar wire','月で作った電線で発電塔を連系し送電する'],
  done:w=>w.lines?.some(l=>l.kind==='grid'&&l.source&&l.source!=='fission'&&l.delivered>0)},
 {id:'autoTon',label:['Automatically deliver 1 t of raw soil in 24 h','砂 1 t を24時間以内に無人搬入する'],
  done:w=>w.haulDay?.length&&w.haulDay.reduce((n,h)=>n+(w.t-h.t<=86400?h.kg:0),0)>=1000-1e-8},
 {id:'hangar',label:['Complete a hangar','格納庫を完成する'],
  done:w=>w.buildings?.some(p=>p.kind==='door'&&shelter(w,p)?.hangar)},
 {id:'stockpile',label:['Store chips under regolith','遮蔽つき倉庫に計算チップを備蓄する'],
  done:w=>protectedStock(w)},
 {id:'airtight',label:['Pass a room leak test','膨張式モジュールの気密試験に合格する'],
  done:w=>w.habitats?.some(h=>h.kind==='pod'&&!h.shell&&h.tested)},
 {id:'town',label:['Link three rooms and a passage','3室と通路を連結する'],
  done:w=>w.habitats?.length>=4&&readiness(w).town},
 {id:'ready',label:['Clear the arrival checklist','受け入れ準備の全項目を満たす'],
  done:w=>readiness(w).ready},
 {id:'firstCrew',label:['Receive the first crew','最初の有人便を迎える'],done:w=>w.crew?.arrivals>0},
 {id:'safeMonth',label:['Host a crew for 30 incident-free days','30 日間の無事故滞在'],
  done:w=>w.crew?.quiet>=30*86400},
 {id:'sheltered',label:['Weather a particle event in the refuge','太陽フレアを退避室でしのぐ'],
  done:w=>w.crew?.flareSafe},
 {id:'suitService',label:['Replace a part on EVA','船外活動で部品を交換する'],
  done:w=>w.crew?.replacements>0},
 {id:'rotation',label:['Maintain four residents for a year','常駐 4 人で 1 年を過ごす'],
  done:w=>w.crew?.permanent>=365*86400},
 {id:'cleanPad',label:['Land on pavement without ejecta','舗装パッドに無飛散で着陸'],done:w=>w.port?.cleanLandings>0},
 {id:'hydroReuse',label:['Refly on lunar hydrogen and oxygen','月で作った水素・酸素で着陸機を再使用'],done:w=>w.port?.hydroReused>0},
 {id:'driverTest',label:['Run and recover a bucket on the first 100 m','最初の100 mで試射しバケットを回収'],done:w=>w.driver?.tested},
 {id:'ballistic',label:['Catch a delivery at least 10 km away','弾道輸送で10 km先へ届ける'],done:w=>w.driver?.delivered},
 {id:'orbital',label:['Launch at lunar orbital speed','周回速度で打ち出す'],done:w=>w.driver?.orbital},
 {id:'proof',label:['Proof-test a lunar iron shell','月で作った金属殻の加圧試験に合格'],
  done:w=>w.habitats?.some(h=>h.shell==='iron'&&h.proven)},
 {id:'buried',label:['Transfer chips to a cut-and-cover store','埋め戻した地下倉庫にチップを搬入'],
  done:w=>w.chipStore?.vault.some(p=>p.key==='processor')&&
   w.habitats.some(h=>h.method==='cut'&&h.use==='store'&&!h.broken&&h.replaced>0&&h.x===w.chipStore.x&&h.y===w.chipStore.y)},
 {id:'deepYear',label:['House four in an adit for a year','横穴の地下居住区に4人が1年'],
  done:w=>w.crew?.deepStay>=365*86400},
 {id:'division',label:['Ride out a link failure with three control layers','3層の分業で通信障害を乗り切る'],
  done:w=>w.offload?.survived>0},
 ...Object.entries({
  ryLaunch:['Send a Moon-built robot to Ryugu','月で作ったロボットをリュウグウへ送り出す'],
  ryArrival:['Arrive at Ryugu','リュウグウに到着する'],
  ryGrip:['Hold the spacecraft in place by gripping a rock','岩をつかんで機体を固定する'],
  ryWater:['Extract water on Ryugu','リュウグウで水を取り出す'],
  ryReturn:['Send samples back to the Moon','試料を載せて月へ出発する']
 }).map(([id,label])=>({id,label,done:w=>w.ryuguLog?.[id]}))
]
export const contractIncome=w=>Object.values(w.accounts.paid).reduce((n,p)=>n+p.cr,0)

// A replay of a partial interval replaces the uptime from its saved origin.
// Post receipts only at boundaries, after physical delivery / installation.
export function account(w,s,tick,daylight){
 const a=w.accounts
 s.online??=a.online
 const live=s.rates.loads.find(l=>l.id==='base').fraction===1
 a.online=s.online+(live?tick-s.start:0)
 if(daylight&&!w.sun.vis)a.night='started'
 if(!daylight&&a.night==='started'){
  if(!live||w.cells.length&&s.rates.loads.find(l=>l.id==='heater').fraction<1)a.night='failed'
  else if(w.sun.vis)a.night='complete'
 }
 if(tick!==s.end)return
 for(const c of contracts)if(!a.paid[c.id]&&c.done(w)){
  const cr=w.economy.contracts[c.id]*(w.crew?.trust??1)
  a.paid[c.id]={cr,t:w.t}
  w.credits+=cr
  a.latest=c.id
 }
}
