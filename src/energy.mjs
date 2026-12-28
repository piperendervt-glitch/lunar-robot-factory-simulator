// Electrical instruments read the displayed station state, including in
// Earth-only mode. A hypothetical switch must never enqueue a command.
import {builderLabel} from './builder-berths.mjs'
import {rates,rule,specs,PLANT} from './power.mjs'
import {CHARGER,EFF,plugged,docked,packPower} from './realism.mjs'
import {capacity as packCapacity} from './rover.mjs'
import {metalName} from './metallurgy.mjs'
import {itemName} from './manifest.mjs'
import {RACK_KW,EXTRACT_KW} from './industry.mjs'

export const balanceKW=r=>r.gen-r.draw
export function batteryClock(store,capacity,net){
 const energy=Math.min(capacity,store)
 if(!capacity)return {state:'absent'}
 if(net<0)return energy?{state:'discharge',hours:energy/-net}:{state:'empty'}
 if(net>0)return energy<capacity?{state:'charge',hours:(capacity-energy)/net}:{state:'full'}
 return {state:'steady'}
}
export function measuredBus(w){
 const sources=[]
 const r=rates(w,w.sun,w.temp,0,sources)
 const loads=r.loads.map(l=>({...l,used:l.kw*l.fraction}))
 const vehicles=w.rovers.map((v,i)=>{
  const circuit=loads.find(l=>l.id==='rover'+i),bus=circuit.used
  const light=r.lights.rovers[i],capacity=packCapacity(v),stored=v.kwh??capacity,solar=light.solar||0
  const donor=v.jumpIn!=null&&stored<capacity?r.lights.rovers[v.jumpIn]:null
  const transfer=donor?CHARGER*EFF*donor.supply:0
  const net=packPower({...v,aux:light.aux},light.supply,i===w.camera,light.standby,light.charger,solar,light.backup)+transfer
  const charging=plugged(v)&&stored<capacity
  const input=charging?(light.charger==null?CHARGER:r.regulated.kw)*circuit.fraction:0
  return {circuit,bus,mode:!docked(v)?'pack':input?'charge':'dock',input,net,stored,capacity,solar,transfer,donor:v.jumpIn,
   clock:batteryClock(stored,capacity,net)}
 })
 const used=loads.reduce((s,l)=>s+l.used,0)
 loads.sort((a,b)=>b.used-a.used)
 sources.sort((a,b)=>b.kw-a.kw)
 const net=balanceKW(r)
 return {r,sources,loads,vehicles,used,net,clock:batteryClock(w.store,r.cap,net)}
}

// After the bank empties, the solver can change a relay pulse or mirror
// credit. Re-evaluate the full allocation before naming affected circuits.
export function shedLoads(w,r){
 if(balanceKW(r)>=0)return []
 const dry=w.store?rates({...w,store:0}):r
 return dry.loads.filter(l=>l.kw>0&&l.fraction<1).sort((a,b)=>a.rank-b.rank)
}
export function switchState(w,id,on){
 return {...w,policy:{...w.policy,[id]:{rank:rule(w,id).rank,when:on?'all':'off'}}}
}

const labels={
 site30:['Excavator / beam','坑内工事・電子ビーム'],habitat:['Life support','居住区・環境維持'],
 base:['Base services','基地基本負荷'],heater:['Heaters','保温ヒーター'],sieve:['Sieve','ふるい分け'],
 trip:['Trip winding','継電器・非常停止巻線'],furnace:['Sintering furnace','焼結炉'],
 yardHeat:['Yard heaters','離れたフレームの保温'],
 holdCoil:['Heater relay','保温用継電器'],field:['Field decision cards','現場制御チップ'],
 metal:['Foundry, glass & machine shop','電解・ガラス・蒸着・機械製造'],radio:['Earth link','地球通信'],
 guestPower:['Client power','客機への給電'],guestHeat:['Client heater','客機の保温'],guestPump:['Propellant pump','燃料ポンプ'],
 expedition:['Expedition cryocooler','遠征用冷凍機'],
 driver:['Mass driver','マスドライバー'],liquefier:['Spaceport · ice liquefier','宇宙港・液化設備'],beacon:['Landing lights & radio','誘導灯と電波標識'],
 road:['Sintered road','焼結舗装路'],rail:['Freight rail','貨物レール'],rope:['Ropeway','索道'],pipe:['Pipeline','配管'],grid:['Feeder relay','連系線・継電器'],
 pv:['Lunar PV','月で作った太陽電池'],mirror:['Solar furnace mirror','太陽炉の集光鏡'],reflector:['Lunar mirror','月で作った反射鏡'],
 belt:['Conveyor','搬送ベルト'],coil:['Coil winder','コイル巻線機'],fab:['Robot works','ロボット組立機'],mill:['Extra sieve','追加ふるい分け機']
}
export function loadLabel({id,kind},D){
 if(kind==='shop')return D('Heavy shop','重工場')+' #'+id.slice(4)
 if(kind==='heavyCharge')return D('Heavy equipment charger','重機の充電器')+' #'+id.slice(11)
 if(kind==='depot')return D('Propellant plant','推進剤工場')+' #'+id.slice(5)
 if(kind==='filler')return D('Propellant plant · filling pump','推進剤工場・給油ポンプ')+' #'+id.slice(6)
 if(kind==='nuclear')return D('Reactor start-up','原子炉の起動')+' #'+id.slice(7)
 if(kind==='fusionLab')return D('Fusion laboratory','核融合の実験装置')+' #'+id.slice(9)
 if(kind==='heliumMill')return D('Helium-3 mill','ヘリウム3の採取工場')+' #'+id.slice(10)
 if(kind==='fusionPlant')return D('Fusion plant start-up (hypothesis)','核融合の発電炉の起動（仮説）')+' #'+id.slice(11)
 if(kind==='tower')return D('Control tower','管制塔')+' #'+id.slice(5)
 if(kind==='padLights')return D('Pad lights','着陸灯')+' #'+id.slice(9)
 if(kind==='printer')return D('Shell printing crane','殻を焼くクレーン')+' #'+id.slice(7)
 if(kind==='paver')return D('Paving machine','舗装機')+' #'+id.slice(5)
 if(id==='parkBuild')return D('Solar park · builder and winch','太陽光発電所・結合ロボットと巻き上げ機')
 if(kind==='builder')return D('Builder ','結合ロボット ')+builderLabel(+id.slice(7))
 if(kind==='rover')return D('Mining rover ','採掘ローバー ')+String(1+Number(id.slice(5))).padStart(2,'0')
 const ja=D(false,true)
 if(['science','rfc','sandBath','extractor','rack'].includes(kind))return itemName(kind,ja)
 const title=labels[kind]?D(...labels[kind]):metalName(kind,ja)
 return title+(/^(line|grid|cell)/.test(id)?' #'+id.slice(4):'')
}

export const num=n=>Number(n.toFixed(3)).toString()
const signed=n=>(Number(num(n))>0?'+':'')+num(n)
const ranks=D=>D(['low','normal','high'],['低','標準','高'])
export function curtailed(w,r,D,label=l=>loadLabel(l,D)){
 const loads=shedLoads(w,r)
 if(!loads.length)return ''
 const first=loads[0].rank
 const names=loads.filter(l=>l.rank===first).map(l=>label(l)+' '+Math.floor(100*l.fraction)+'%')
 return '<span class="energy-alert">'+D('First cut when empty · ','蓄電切れで先に制限・優先度')+ranks(D)[first]+'　'+names.join(' / ')+'</span>'
}
export function powerChange(before,after,D,lead='',next=rates(after)){
 const delta=next.draw-before.draw,gen=next.gen-before.gen
 const change=(Math.abs(delta)>=.0005||Math.abs(gen)<.0005?D('demand ','需要 ')+signed(delta)+' kW ':'')+
  (Math.abs(gen)>=.0005?D('generation ','発電 ')+signed(gen)+' kW ':'')
 return '<small class="energy-preview">'+lead+' '+change+D(' · spare ','・余り ')+num(balanceKW(before))+
  ' → '+num(balanceKW(next))+' kW'+curtailed(after,next,D)+'</small>'
}
export function circuitPreview(w,bus,l,{D}){
 const after=switchState(w,l.id,!l.enabled)
 const rated=({sieve:PLANT.sieve,furnace:PLANT.print,rack:RACK_KW,extractor:EXTRACT_KW})[l.kind]??specs[l.kind]?.kw
 const hint=rated>0?D('Rated ','定格 ')+num(rated)+' kW · ':''
 return powerChange(bus,after,D,hint+(l.enabled?D('If off','停止時'):D('If enabled','終日に変更時')))
}
