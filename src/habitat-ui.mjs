import {roomTitle as homeRoom} from './base-ui.mjs'
import {instruments} from './safety.mjs'
import {habitatDose,habitatQuote,readiness} from './habitat.mjs'
import {HAB_DAY,MIN_COVER,TEST_SECONDS,gasLoss,humidity,leakRate,membrane,pressureCase,shells} from './habitat-physics.mjs'
import {shelter} from './building-space.mjs'
import {townCargo} from './town-cargo.mjs'
import {roomTitle,shellMeter} from './deep-ui.mjs'
import {seamRate} from './deep.mjs'
import {roomLeak,limits} from './safety-physics.mjs'
import {fold,overview} from './panel.mjs'

const fmt=(x,n=1)=>Number(x||0).toFixed(n)
const row=(k,v)=>'<div class="spread wrap"><small>'+k+'</small><b class="mono">'+v+'</b></div>'
const group=s=>'<div class="flex wrap" style="gap:4px;margin:5px 0">'+s+'</div>'
const title=s=>'<div class="cap">'+s+'</div>'
const label=(ja,key)=>townCargo[shells[key].kit][ja?4:3]
const litres=n=>fmt(n*1000,0)+' L'
const kg=n=>fmt(n,2)+' kg'
const tr=ja=>(a,b)=>ja?b:a
function button(h,key,value,text,cls='',off=false){
 const cmd=JSON.stringify([h.id,key,value])
 return '<button type="button" class="'+cls+'" data-hab=\''+cmd+'\''+(off?' disabled':'')+'>'+text+'</button>'
}
function reserveControls(w,h,D){
 const source=w.habSource||'cargo'
 return group([['cargo',D('Jug','地球便')],['base',D('Base','基地水槽')],['rfc',D('Fuel cell','燃料電池')]].map(
  ([v,k])=>button(h,'water',v,k,source===v?'sel':'')).join(''))
}
export function habitatPreview(w,plan,ja=true){
 const q=habitatQuote(w,plan)
 if(!q.forecast)return ''
 const D=tr(ja),u=q.forecast,crate=townCargo[u.kit]
 const data=['air','mix','oxygen'].map(k=>{
  const a=pressureCase(q.kind,k)
  return q.shell?{...a,...membrane(a.kpa,a.radius,q.mm),daily:gasLoss(a.o+a.n,HAB_DAY,seamRate(q.shell))}:a
 })
 const line=(k,f)=>'<tr><td>'+k+'</td>'+data.map((a,i)=>
  '<td class="mono '+(['air','mix','oxygen'][i]===q.mode?'aqua':'')+'">'+f(a)+'</td>').join('')+'</tr>'
 return (q.shell?row(D('Lunar shell','月で作った殻'),(q.shell==='iron'?'Fe–Si':D('Vitrified','焼結ガラス'))+' · '+u.volume+' m³'):
  row(D('Earth shell','地球製の殻'),crate[0]+' kg · '+litres(crate[1])+' → '+u.volume+' m³'))+
  row(D('Radius / thickness','半径 / 有効厚'),u.radius+' m · '+u.mm+' mm')+
  '<table style="width:100%;font-size:12px;text-align:right;line-height:1.5"><tbody>'+
  line('kPa',a=>fmt(a.kpa,2))+line('O₂ %',a=>fmt(100*a.o2,0))+
  line('O₂ kg',a=>fmt(a.o,2))+line('N₂ kg',a=>fmt(a.n,2))+
  line(D('Hoop kN/m','張力 kN/m'),a=>fmt(a.hoop))+
  line(D('Stress MPa','応力 MPa'),a=>fmt(a.stress))+
  line(D('Leaks g/d','漏れ g/日'),a=>fmt(1000*a.daily))+
  line(D('Fire ×','火災指数 ×'),a=>fmt(a.fire,2))+
  line(D('DCS','減圧症指数'),a=>fmt(a.decompression,2))+
  line(D('Exit min','出入り 分'),a=>fmt(a.minutes,0))+'</tbody></table>'+
  '<small>'+D('At 293 K. Fire and DCS are relative indices.','293 K 時の予測。火災・減圧症は比較用の仮定値。')+'</small>'+
  row(D('Links / deployment risk','接続数 / 展開失敗率'),q.links+' · '+fmt(q.risk*100,0)+'%')+
  (w.terrain.estimated?'<small>'+D('Unsampled slope. Checked on receipt.','未観測の勾配は現地で受信時に再判定。')+'</small>':'')+
  '<small>'+D('Level, anchor, connect. Start the fan and fill to test closed hatches.','整地・固定・連結後に環境維持を起動。ハッチを閉めて充填し、気密試験。')+'</small>'
}
function checklist(w,D){
 const r=readiness(w),h=w.habitats?.find(a=>a.id===r.entry)||w.habitats?.[0]
 const labels={
  trial:D('30 days unattended','無人で30日'),town:D('3 rooms & passage','3室と通路の連結'),pressure:D('Leak tests & pressure','気密試験と内圧'),
  climate:D('Heat, RH & scrubber','温度・湿度・脱炭酸'),shield:D('Cover ≥ 12.5 cm','遮蔽砂 12.5 cm 以上'),
  proof:D('Iron proof tests','金属殻の加圧試験'),cooling:D('Radiator loop powered','地表への放熱経路に給電'),
  rock:D('Weakest forecast ground','地山・支保の予測下限で支持'),
  air:D('Air ≥ 3 days','空気 3 日分'),water:D('Water ≥ 3 days','水 3 日分'),
  escape:D('Sealed refuge & lock','隔離可能な退避室・エアロック'),radio:D('Earth link','地球通信')}
 if(r.checks.food!=null){
  const need=' ≥ '+r.days+D(' d',' 日')
  labels.food=D('Food','食料')+need
  labels.supply=D('Pod supply valves','居室の補給弁')
  labels.water=D('Water','水')+need
  labels.air=D('Air','空気')+need
  labels.shield=r.long?D('Quarters ≥ 2 m or below ground','居室は砂 2 m 以上か地下'):D('Cover ≥ 12.5 cm','遮蔽砂 12.5 cm 以上')
  labels.dose=r.long?D('Annual dose','年間の予測線量'):D('Stay dose','滞在中の予測線量')
  labels.space=D('Bunks excluding refuge','退避室を除く寝台容積')
 }
 const list=Object.entries(r.checks)
 const n=list.filter(([,ok])=>ok).length
 const days=d=>fmt(d)+D(' d',' 日')
 const unmet=list.filter(([,ok])=>!ok).map(([k])=>labels[k])
 return overview(h?(r.ready?D('Arrival checks passed','受け入れ準備が整いました'):D('Still needed · ','未確認の条件 ・ ')+unmet[0]):
   D('No rooms yet. A crew needs three rooms linked by a passage, air and water.','まだ居住区がありません。住民を迎えるには通路でつながった 3 室と空気・水が必要です。'))+
  fold('checks',D('Arrival checklist · passed ','受け入れ点検 ・ ')+n+' / '+list.length+D(' checks',' 項目を確認'),
  list.map(([k,ok])=>'<div class="spread" style="padding:3px 0"><span class="'+(ok?'aqua':'')+'">'+
    (ok?'✓ ':'○ ')+labels[k]+'</span><small class="mono">'+
    ({food:days(r.foodDays),air:days(r.airDays),water:days(r.waterDays),shield:fmt(r.sand*100)+' cm',
      dose:fmt(r.long?r.annual:r.projected)+' / '+limits.annual+' mSv',space:fmt(r.space)+' / '+fmt(3.5*r.count)+' m³'}[k]||'')+'</small></div>').join('')+
  (r.entry?row(D('Entry lock for this building','点検対象の入域口'),'#'+r.entry):'')+
  '<small>'+D('All bays ≥ 12.5 cm. For stays over 30 days, plan 2 m of cover or underground quarters and check the annual dose. Check roof loads before filling.',
   '全区画の最低目安は砂 12.5 cm。30 日を超える滞在では、居室を砂 2 m 級か地下とし、年間線量も確認。盛る前に屋根の耐力を確認してください。')+'</small>'+
  '<hr>'+row(D('Oxygen · nitrogen','酸素 ・ 窒素'),kg(r.oxygen)+' · '+kg(r.nitrogen))+row(D('Water','水'),kg(r.water))+
  (h?reserveControls(w,h,D):'')+
  '<small>'+(r.checks.food!=null?r.count+D(' residents · ',' 人分　')+r.days+D(' days',' 日'):D('One prospective occupant, plus present losses. Test each bay, maintain pressure and leave one room isolated.',
   '備蓄日数は仮に1人分と現在の漏出量から計算。全区画を気密試験後に保圧し、1室はハッチを閉じて隔離。'))+'</small>')+
  '<button data-key="people">'+D('Plan crew flight','有人便の計画')+'</button>'
}
function section(w,h,D){
 const cover=shelter(w,h),sand=cover?.sand||0
 const roof=cover?'<path d="M13 100V37H111V100M10 35H114" stroke="#c7d3da" stroke-width="3"/>':''
 const height=Math.min(29,180*sand)
 const dose=(s,storm)=>fmt(1e6*habitatDose(w,h,s,storm),1)
 const chart=[0,.04,MIN_COVER].map((s,i)=>{
  const y=i*33+17
  return '<text x="123" y="'+y+'">'+fmt(s*100,1)+' cm</text><text x="276" y="'+y+'" text-anchor="end">'+dose(s,false)+'</text>'+
   '<rect x="123" y="'+(y+6)+'" width="'+(149*2**(-s/.5))+'" height="4" fill="'+(i===2?'#86ead8':'#98abb9')+'"/>'
 }).join('')
 return '<hr>'+title(D('Roof section · µGy/h','遮蔽の断面と線量 · µGy/h'))+
  '<svg viewBox="0 0 285 110" width="100%" role="img" aria-label="'+D('Sand cover and ambient dose','屋根の砂と平常時の線量')+'">'+
  '<g fill="#c7d3da" stroke="none" font-size="12">'+chart+
  '<path d="M5 100H115" stroke="#657583" stroke-width="4"/>'+roof+
  '<rect x="17" y="'+(33-height)+'" width="90" height="'+height+'" fill="#bc9b73"/>'+
  '<rect x="23" y="45" width="78" height="53" rx="17" fill="#294650" stroke="#86ead8"/>'+
  '<text x="62" y="75" text-anchor="middle" fill="#d7fff8">'+fmt(sand*100)+' cm</text></g></svg>'+
  row(D('Ambient · storm','平常 · 太陽粒子時'),dose(sand,false)+' · '+dose(sand,true))+
  row(D('Total','積算'),fmt(h.dose*1000,3)+' mGy')+
  '<small>'+D('Silicon proxy.','Si 換算の予測。')+(w.realism.radiation?
   w.exposure?.storm?D(' Storm active.','太陽粒子現象中。'):'':D(' Space dose disabled.','宇宙線の積算は無効。'))+'</small>'
}

export function habitatHTML(w,id,ja=true){
 const D=tr(ja),h=w.habitats?.find(a=>a.id===id)
 if(!h)return checklist(w,D)
 const c=pressureCase(h.room||h.kind,h.mode),s=membrane(h.pressure,c.radius,h.mm??c.mm)
 const leak=gasLoss(h.o+h.n,HAB_DAY,roomLeak(h))
 const phase=h.broken?D('Lost foundation','基礎崩壊'):h.hole?D('Puncture','貫通'):!h.on?D('Stopped','停止中'):!h.kw?D('No power','給電待ち'):
  h.inflate<1?D('Inflating','展開中'):h.tested?D('Test passed','気密試験 合格'):
  h.checking?D('Testing ','気密試験 ')+fmt(h.test,0)+' / '+TEST_SECONDS+' s':D('Conditioning','試験準備中')
 let html='<hr>'+title(D('Room ','部屋 ')+h.id+' · '+(h.home?homeRoom(h,D):h.shell?roomTitle(h,D):label(ja,h.kind)))+
  row(phase,D('Deployed ','展開 ')+fmt(h.inflate*100,0)+'% · '+D('Power ','消費 ')+fmt(h.kw,2)+' kW')+
  row(D('Pressure / dry target','内圧 / 乾燥目標'),fmt(h.pressure,2)+' / '+fmt(c.kpa,2)+' kPa')+
  group(button(h,h.on?'stop':'start',null,h.on?D('Stop','停止'):D('Start & test','展開・気密試験を開始'),h.on?'':'hot')+
   (h.on?button(h,'refill',!h.refill,h.refill?D('Close supply','補充弁を閉じる'):D('Refill','補充弁を開く')):''))+
   '<details class="panelFold" data-section="room-'+h.id+'"><summary>'+D('Hatches, repairs and environment','ハッチ・補修と環境の詳細')+'</summary>'+
   (h.hole?group(button(h,'patch',null,h.repair?D('Repairing ','圧着中 ')+fmt(h.repair,0)+' s':
    h.patch?D('Seal puncture','補修材を圧着'):D('No patch loaded','補修材なし'),'',!h.patch)):'')+
  (!h.patch?group('<button type="button" data-key="patchDelivery:'+h.id+'"'+(w.equipment.earthPatch?'':' disabled')+'>'+
   D('Deliver patch','補修材を搬入')+' · '+w.equipment.earthPatch+'</button>'):'')+
  group(h.doors.map(d=>button(h,d.open?'close':'open',d.to,'#'+d.to+' '+(d.open?D('Close','閉じる'):D('Open','開く')),d.open?'sel':'')).join('')+
    (h.kind==='lock'?button(h,'outer',!h.outer,h.outer?D('Seal outer','外扉を閉じる'):D('Vent lock','外扉を開く'),h.outer?'hot':''):''))
 html+=shellMeter(w,h,D,button)
 if(w.crew?.enabled){
  const g=instruments(w,h)
  html+=row('O₂ / CO₂',fmt(g.o2,2)+' / '+fmt(g.co2,3)+' kPa')+
   row(D('Leak / O₂ to 12 kPa','漏れ / O₂ 12 kPa まで'),fmt(g.leak,4)+' g/s · '+fmt(g.seconds,0)+' s')+
   group('<button data-key="safety">'+D('Safety and service','安全・点検')+'</button>')
 }
 if(h.motor)html+=row(D('Hatch actuator','ハッチ駆動中'),fmt(h.motor.left)+' s')
 if(h.outer)html+='<small class="red">'+D('Venting all connected open bays.','外扉開放中。開いたハッチの先まで減圧します。')+'</small>'
 if(!h.tested)html+='<small>'+D('Test for 15 min at pressure with doors closed at 280–304 K.','全扉を閉じて規定圧・280〜304 K で15分試験。')+'</small>'
 html+=row(D('Hoop / stress','張力 / 応力'),fmt(s.hoop)+' kN/m · '+fmt(s.stress)+' MPa')+
  row('O₂ · N₂',kg(h.o)+' · '+kg(h.n))+
  row(D('Leak / day','漏出 / 日'),fmt(leak*1000,2)+' g')+
  row('T · RH · CO₂',fmt(h.kelvin)+' K · '+fmt(100*humidity(h),0)+'% · '+fmt(h.co2*1000,2)+' g')+
  row(D('Solar / radiator','日射 / 放熱'),fmt(h.solar,0)+' W · '+fmt(h.radiator,0)+' W')+
  (h.method?row(D('Cumulative dose · Si','機器の積算線量・Si 換算'),fmt(h.dose*1000,3)+' mGy'):section(w,h,D))
 return html+'</details>'+(h.outer?'<small class="red">'+D('Outer hatch open · connected rooms are venting.','外扉が開き、つながった部屋から空気が抜けています。')+'</small>':'')
}
