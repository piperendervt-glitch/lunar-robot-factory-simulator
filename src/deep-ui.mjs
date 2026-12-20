import {SUPPLY} from './physics.mjs'
import {HAB_DAY,membrane,gasLoss,atmospheres} from './habitat-physics.mjs'
import {attenuation,proofRatio,seamRate,vessel,groundReport} from './deep.mjs'
import {forecastDose,limits} from './safety-physics.mjs'
import {townQuote} from './town.mjs'
import {freight} from './supply.mjs'

const n=(v,d=1)=>Number(v||0).toFixed(d)
const row=(k,v)=>'<div class="spread wrap"><small>'+k+'</small><b class="mono">'+v+'</b></div>'
const group=s=>'<div class="flex wrap" style="gap:4px;margin:5px 0">'+s+'</div>'
const cap=s=>'<div class="cap">'+s+'</div>'
const caution=s=>'<div class="caution">'+s+'</div>'
// Same limits as the personal dosimeter. Ranges illustrate uncertainty in
// the assumptions and do not change the thresholds used by the simulation.
export function doseLimits(D){
 return row(D('Annual limit · 365 days','年間限度・365 日'),limits.annual+' mSv (125–500)')+
  row(D('Career limit · cumulative','生涯限度・累積'),limits.career+' mSv (300–1,200)')+
  '<small>'+D('Game return thresholds from memory, with assumed ranges in parentheses. These are not safety standards. A separate investigation threshold applies per flare at ',
   '帰還の目安は記憶に基づくゲーム内の仮定です。括弧は仮定の幅で、実際の安全基準には使えません。事故調査の目安は別にフレア 1 回で ')+limits.storm+' mSv'+D('.','。')+'</small>'
}
// Count whole packages on each flight. An Earth bladder is split only
// at the factory, after landing. The extension cable is made on the Moon.
export function flightsForEight(imports){
 const flights=[],{cargo,volume}=SUPPLY.small
 for(const [k,n] of [...imports].sort(([a],[b])=>freight[b].mass-freight[a].mass)){
  const item=freight[k]
  for(let i=0;i<8*n;i++){
   let slot=flights.find(s=>s.mass+item.mass<=cargo&&s.vol+item.volume<=volume&&(s[k]||0)<item.max)
   if(!slot){slot={mass:0,vol:0};flights.push(slot)}
   slot.mass+=item.mass;slot.vol+=item.volume;slot[k]=(slot[k]||0)+1
  }
 }
 return flights.length
}
export function roomTitle(h,D){
 if(h.kind==='lock')return D('Airlock','エアロック')
 if(h.kind==='tunnel')return D('Passage','連絡通路')
 return h.use==='store'?D('Chip vault','チップ備蓄庫'):h.use==='shop'?D('Seal workshop','封止材加工室'):
  h.use==='refuge'?D('Refuge','退避室'):D('Quarters','居室')
}
export function comparison(w,p,D){
 if(p.kind!=='pod')return ''
 const list=['cloth','iron'].map(shell=>{
  const a=townQuote(w,{...p,shell,use:'home',method:'',insulated:shell==='iron'&&p.insulated})
  if(!a.forecast)return
  const imports=Object.entries(a.parts).filter(([k])=>k!=='feed'&&!Object.hasOwn(w.metal.stock,k)&&Object.hasOwn(freight,k))
  const earth=imports.reduce((s,[k,num])=>s+freight[k].mass*num,0)
  const u=a.forecast,stress=membrane(u.kpa,u.radius,u.mm).stress
  const v=gasLoss(u.o+u.n,HAB_DAY,seamRate(shell))
  return [n(a.kg),n(1000*u.volume/a.kg),n(earth),flightsForEight(imports),n(a.eta/3600,2),n(1000*v,2),
   n(stress)+' / '+(shell==='cloth'?'150':n(vessel(a,u.kpa,293).strength)),
   shell==='cloth'?n(a.risk*100,0)+'%':n(vessel(a,u.kpa,100).margin)]
 })
 if(list.some(a=>!a))return ''
 const labels=[D('Installed kg','据付 kg'),D('m³/t','容積 m³/t'),D('Earth kg','地球製 kg'),D('Small launches / 8','8室分の小型便'),D('Site h','施工 h'),D('Leak g/d','漏れ g/日'),D('Load / MPa limit','応力 / 限界 MPa'),D('Tear % / cold MPa¹','破れ率 / 冷間余裕¹')]
 return '<hr>'+cap(D('Surface room · 7 m³ · prediction','地表の居室 7 m³・予測'))+
  '<table style="width:100%;text-align:right;font-size:12px"><thead><tr><th></th><th>'+D('Fabric','膨張式')+'</th><th>'+D('Fe','月で作った鉄')+'</th></tr></thead><tbody>'+
  labels.map((t,i)=>'<tr><td style="text-align:left">'+t+'</td>'+list.map(a=>'<td class="mono">'+a[i]+'</td>').join('')+'</tr>').join('')+
  '</tbody></table><small>'+D('293 K, nominal seam. ¹ Fabric deployment loss or iron margin at 100 K (MPa). Whole crates, excluding production equipment.','293 K・想定溶接。¹ 布の展開失敗率、鉄は100 Kでの強度余裕（MPa）。便数は梱包単位で試算。製造設備を除く。')+'</small>'+
  '<div class="claims"><div><b>'+D('Established on Earth','実績あり（地上で実用）')+'</b>'+D('Thin-wall analysis and leak tests','薄肉殻の応力計算・気密試験')+'</div><div><b>'+D('Check on site','自分で確かめられる')+'</b>'+D('Hold at 125% for 600 s','125%の内圧を600秒保持')+'</div><div><b>'+D('Hypothesis','仮説（未実証）')+'</b>'+D('Weld strength and transition temperature of lunar iron','月で作った鉄の継手強度・脆性遷移温度')+'</div></div>'
}
export function siteMeter(w,q,D){
 const {dig:d,report:g}=q
 return row(D('Cut / spoil / replace','掘削・搬出・戻す砂'),[d.kg,d.spoil,d.back].map(k=>n(k/1000)).join(' / ')+' t')+
  row(D('Cutter · nominal','掘削機・予測'), '4 kW · '+n(d.energy)+' kWh · '+n(d.wear*100)+'%')+
  row(D('Spoil route','搬出先'),q.hauls?'01 × '+q.hauls:D('Line hopper','輸送線ホッパー'))+
  (q.method==='adit'?geology(g,D):'')
}
function geology(g,D){
 const source=g.source==='trial'?D('Pilot bore · measured','試掘・実測'):g.source==='impact'?D('Ejecta · estimate','衝突分光・推定'):D('Untested · hypothesis','未調査・仮定')
 return row(source,n(g.lo,2)+(g.lo===g.hi?'':'–'+n(g.hi,2))+' kPa')+
  row(D('Roof demand','天盤荷重'),n(g.load,2)+' kPa')+
  (g.load>g.lo?caution(g.load>g.hi?D('Collapse predicted','崩落予測・支保不足'):D('Collapse possible. Consider a bore or shoring.','崩落の可能性。試掘・支保を検討。')):'')
}
function section(h,D){
 const d=h.depth,cut=h.method==='cut',top=34+Math.min(67,d*22)
 const text=(x,y,t,c='#c2d3dd')=>'<text x="'+x+'" y="'+y+'" fill="'+c+'">'+t+'</text>'
 return '<svg class="deepSection" role="img" aria-label="'+D('Underground cross-section','地下区画の断面')+'" viewBox="0 0 300 162" width="100%" style="background:#0e1a25;border-radius:5px;font-size:11px">'+
  '<path fill="#493f39" d="M0 30H300V162H0Z"/><path fill="#78604c" d="M0 30H300V46L238 39L186 46L95 41L0 49Z"/>'+
  '<path fill="none" stroke="#645447" d="M0 74L84 70L200 79L300 65M0 119L135 112L300 123M0 134L96 142L300 134"/>'+
  (cut?'<rect x="72" y="30" width="113" height="'+(top-30)+'" fill="#a5805c"/>':'')+
  '<path d="M0 30H300" stroke="#bfa687" stroke-width="2"/>'+
  '<path stroke="#f4ac62" stroke-width="3" fill="none" d="M169 '+(top+8)+'V21H209"/>'+
  '<path stroke="#76c8dc" stroke-width="3" fill="none" d="M178 '+(top+8)+'V25H220"/>'+
  '<path d="M197 23l29 -15 11 3 -29 15Z" fill="#77afc5"/>'+
  text(12,19,D('Surface radiator','地表放熱板'),'#8ed7e9')+
  '<rect x="73" y="'+top+'" width="110" height="53" rx="16" fill="#1d3846" stroke="#9befe4" stroke-width="3"/>'+
  text(95,top+29,n(h.kelvin)+' K','#c0fff3')+
  '<path d="M58 31V'+top+'M53 31H63M53 '+top+'H63" stroke="#f8d293"/>'+
  text(8,(top+36)/2,n(d,2)+' m','#ffda9e')+text(193,62,D('Cover','土被り'))+text(193,80,n(d*1500,0)+' kg/m²')+
  text(193,111,D('Rock','地山'))+text(193,129,n(h.wall||h.meanK)+' K')+'</svg>'
}
export function shellMeter(w,h,D,button){
 if(!h.shell)return ''
 const iron=h.shell==='iron',inspected=h.tested||h.hole
 const hull=iron&&!inspected?{...h,defect:.1,strength:120}:h
 const v=vessel(hull),p=atmospheres[h.mode].kpa*proofRatio
 const cold=vessel(hull,atmospheres[h.mode].kpa,h.wall??h.skin??w.temp)
 let html='<section class="shell30">'+cap(iron?D('Lunar Fe · beam weld','月で作った鉄・電子ビーム溶接'):D('Glass liner · Earth seals','焼結ガラス内張り・地球製封止'))+
  row(iron&&!inspected?D('Wall / assumed limit','肉厚 / 仮定強度'):D('Wall / effective limit','肉厚 / 有効強度'),h.mm+' mm · '+n(v.strength)+' MPa')+
  row(D('Stress / margin','応力 / 余裕'),n(v.stress)+' / '+n(v.margin)+' MPa')+
  (!h.on?group(button(h,'heatOnly',null,D('Preheat · inlet shut','補給弁を閉じて予熱'))):'')
 if(iron){
  html+=row(D('Si / weld flaw','Si / 有効断面欠損'),n(h.si,2)+'% · '+(h.tested||h.hole?n(h.defect*100,2)+'%':D('Untested','未検査')))+
   row(D('Proof · 125%','加圧試験・125%'),n(p,2)+' kPa · '+(h.proven?D('Passed','合格'):n(h.hold,0)+' / 600 s'))+
   '<progress style="width:100%" max="600" value="'+(h.hold||0)+'"></progress>'+
   group(button(h,'proof',null,D('Run proof test','加圧試験を開始'),'hot',!h.on||!h.tested||h.proof||h.relief||h.hole))+
   '<small>'+D('Isolate first. Test gas is vented at the end.','閉扉・気密合格後に実施。試験用の増圧分は終了後に排気。')+'</small>'
  if(cold.margin<0)html+=caution(D('Cold fracture possible at ambient temperature.','外気相当まで冷えると脆性破壊の予測。'))
 }
 if(h.method){
  const annual=forecastDose(w,h,h.depth)
  html+='<hr>'+cap(h.method==='cut'?D('Cut and cover · section','埋め戻し式・断面'):D('Adit · section','横穴・断面'))+section(h,D)+
   row(D('Surface / wall','地表 / 地山'),n(h.skin)+' / '+n(h.wall)+' K')+
   row(D('Swing · 100 K at grade','地表100 Kの振れ → 地下'),n(100*attenuation(h.depth),3)+' K')+
   row(D('Forecast per person · 365 days','1 人あたりの年間予測'),n(annual,2)+' mSv')+
   '<progress aria-label="'+D('Forecast relative to annual limit','年間限度に対する予測線量')+'" max="'+limits.annual+'" value="'+annual+'" style="width:100%"></progress>'+
   doseLimits(D)+
   row(D('Reject / net','地表放熱 / 室内収支'),n(h.radiator)+' / '+n(h.net)+' W')+
   group(button(h,'cooling',!h.cooling,h.cooling?D('Stop pump','送熱ポンプ停止'):D('Run pump','送熱ポンプ起動')))+
   row(D('Excavated / removed','掘削 / 搬出'),n(h.excavated/1000,2)+' / '+n(h.muck/1000,2)+' t')+
   row(D('Tool wear / energy','刃の摩耗 / 現場電力'),n(100*h.borerWear)+'% · '+n(h.siteKWh)+' kWh')
  if(h.method==='adit')html+=geology(groundReport(w,h),D)+row(D('Roof displacement index','崩落進行'),n(100*h.damage,2)+'%')
 }
 if(h.use==='shop')html+=group(button(h,'press',null,D('Press patch','封止材から補修材を圧着')+' · '+n(h.pressing||900,0)+' s','',h.patch||!h.blanks)+
  (!h.blanks?'<button data-key="sealDelivery:'+h.id+'"'+(w.equipment.seal>=2?'':' disabled')+'>'+D('Deliver 2 seals','封止材2枚を搬入')+'</button>':''))
 return html+'</section>'
}
