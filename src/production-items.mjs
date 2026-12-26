// The shop quotes operations. Several operations yield the same stock item,
// and a replacement or wiring job has no separate output in the inventory.
import {metalMass,metalName,recipes} from './metallurgy.mjs'
import {items,itemName} from './manifest.mjs'
import {coreIds} from './elements.mjs'
import {gearIds,rackIds,machineIds} from './machines.mjs'
import {icon} from './icons.mjs'

export const machineTabs=[
 ['Drives','駆動',['lowSi','rollCore','blendCore','chillCore','laminations','steelTest','winding','motor','motorSlide',...gearIds,'hardware']],
 ['Triodes','三極管',['insulators','triode',...Object.values(rackIds)]],
 ['Machines','機械組立',machineIds.slice(0,5)],
 ['Replication','工場複製',machineIds.slice(5)],
 ['Sensors & relays','検出・継電器',['lvdtChip','lvdtTube','lvdtMag','relayFe','relayEarth','fitFe','fitEarth','fitHeater']],
 ['Core control','コア制御',Object.values(coreIds)],
 ['Magnetic power','磁気増幅',['inverter','rotary','fitInverter','fitRotary']]
]
export const metalGroups=[
 ['Smelting','電解',['melt','deep','dump','anode','remelt']],
 ['Stock','鋳造・成形',['mold','ingot','rod','wire','plate','cable']],
 ['Construction','建設',['tie','beam','column','rail','wedge','bolt']],
 ['Vehicles','機体・工具',['wheel','link','frame','gear','blade','tool']],
 ['Plant','プラント',['radiator','shell']],
 ['Glass','ガラス',['glass','darkGlass','glassBlock','lens','blank']],
 ['Fibre','繊維',['fiber','glassFiber','cloth','brace','insulation','jacket','shellWrap','nozzle']],
 ['Vacuum coating','真空蒸着',['silicon','dose','pv','sailPV','reflector','crucible']],
 ...machineTabs
]
const products={rollCore:'laminations',blendCore:'laminations',chillCore:'laminations',steelTest:'coreStrip',
 melt:'iron',deep:'aluminium',remelt:'iron',dump:'slag',glassFiber:'fiber',jacket:'cable'}
export const recipePart=id=>recipes[id].part||products[id]||id
// Cable and ties are available from both sources. These recipes consume
// the Moon-made versions. Packed feed cannot be used in the metal shop.
export const partKey=k=>(Object.hasOwn(items,k)&&!Object.hasOwn(metalMass,k)?'cargo:':'metal:')+k
export const partIcon=(k,title)=>icon(partKey(k),title)

const tabs=new Map(metalGroups.flatMap(([, ,ids],i)=>ids.map(k=>[k,i])))
const sources={iron:'melt',aluminium:'deep',titanium:'deep',slag:'deep',coreStrip:'steelTest'}
export function partSource(k){
 if(k==='feed'||k==='tailings')return 'production'
 if(partKey(k).startsWith('cargo:'))return 'item:'+k
 const recipe=sources[k]||k
 return tabs.has(recipe)?'metals:'+tabs.get(recipe)+':'+recipe:'production'
}
export const sourceTitle=(cmd,D)=>cmd==='production'?D('Production · sieve','生産・ふるい'):
 cmd.startsWith('item:')?D('Earth','地球から補給'):D('Production','生産')

// The rail, pipe and launcher editors already quote the bill, including
// the stock tolerance. Use their decisions for both the wording and links.
export function routeBill(w,q,getStock,format,{D,button,ja}){
 return '<div class="routeBill">'+Object.entries(q.parts).map(([k,n])=>{
  const label=partKey(k).startsWith('cargo:')&&k!=='feed'?itemName(k,ja):metalName(k,ja)
  const have=getStock(w,k)
  const value=partIcon(k,label)+label+' '+format(n)+' / '+format(have)
  if(!q.missing?.includes(k))return '<span>'+value+'</span>'
  const cmd=partSource(k)
  return button(cmd,'<span>'+value+'<small class="red">'+D('Short by ','不足 ')+format(n-have)+' · '+sourceTitle(cmd,D)+' ›</small></span>')
 }).join('')+'</div>'
}

export function shipmentIcon(k,title){
 if(k==='propellant')return icon('metal:hydrogen','H₂')+icon('metal:oxygen','O₂')
 return partIcon(k==='metal'?'plate':k,title)
}
