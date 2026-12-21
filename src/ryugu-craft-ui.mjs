import {craftChoices,craftDraft,craftLoad,craftCost} from './ryugu-craft.mjs'
import {craftEstimate,dayCheck,comparisonLeg} from './ryugu-estimate.mjs'
import {DAY} from './ryugu-orbit.mjs'

export {craftDraft,craftEstimate}
const num=(value,digits=1)=>Number.isFinite(value)?String(+value.toFixed(digits)):'—'
const metric=(label,value)=>'<div><small>'+label+'</small><b>'+value+'</b></div>'
const group=inner=>'<div class="ryCraftGrid">'+inner+'</div>'
const field=(name,value,min,max,step='any')=>'<input type="number" name="'+name+'" min="'+min+
 '" max="'+max+'" step="'+step+'" value="'+(Number.isFinite(value)?value:'')+'">'
const check=(name,on)=>'<input type="checkbox" name="'+name+'"'+(on?' checked':'')+'>'

// The last report carries the actual manifest, including for earlier flights.
// Never read the draft or the state of the lunar stockroom here.
export function craftManifest(m,{D}){
 const k=m?.kit
 if(!k)return ''
 const fitted=on=>on?D('Fitted','あり'):D('None','なし')
 const pods=k.podCount??1
 return '<details data-section="ryKit"><summary>'+D('Equipment at departure','出発時の装備')+'</summary><small>'+
  (k.earth?D('All parts made on Earth.','すべて地球製です。'):
   D('Lunar body and solar equipment. Other parts from Earth.',
    (k.mirror?'本体、太陽電池、鏡':'本体と太陽電池')+'は月で作りました。ほかの部品は地球製です。'))+
  '</small><div class="ryMetrics">'+
  metric(D('Body','本体'),k.wheels?D('Mining rover','採掘ローバー'):D('Builder','結合ロボット'))+
  metric(D('Battery','電池'),num(k.pack/3.6e6,2)+' kWh')+
  metric(D('Solar panels','太陽電池'),num(k.panel)+' m²')+
  metric(D('Rock claw','岩をつかむ爪'),fitted(k.claw))+
  metric(D('Jump legs','跳ぶための脚'),fitted(k.legs))+
  metric(D('Sunlight mirrors','熱を集める鏡'),num(4*k.mirror)+' m²')+
  metric(D('Collection bag','採取する袋'),num(k.bag)+' kg')+
  metric(D('Heating vessel','加熱する器'),num(k.oven??k.bag)+' kg')+
  metric(D('Cabin heater','機内の保温'),fitted(k.heater??true))+
  metric(D('Radio antenna','通信のアンテナ'),num(k.radio??1)+' ×')+
  metric(D('Sealed pods','密閉容器'),num(k.pod/pods)+' kg × '+num(pods))+
  metric(D('Jet fuel','姿勢を保つ燃料'),num(k.tank,3)+' kg')+
  (m.route==='driver'?metric(D('Launch cradles','射出用の補強台'),num(m.parts?.launchBrace||0)+' × 12 kg'):'')+
  '</div></details>'
}

export function craftDesk(w,d,{D,button,credits},leg,backLeg,quote){
 const c=d.craft,q=craftLoad(d),earth=d.route==='earth'
 if(!c)return ''
 const origin=D('Earth','地球製'),moon=earth?origin:D('Moon','月で製造')
 const pick=(key,label=String)=>'<select name="craft.'+key+'">'+craftChoices[key].map(v=>
  '<option value="'+v+'"'+(v===c[key]?' selected':'')+'>'+label(v)+'</option>').join('')+'</select>'
 const row=(name,control,key,source=origin)=>'<label><span>'+name+'</span>'+control+
  '<small>'+source+(q.err?'':' · '+num(q.components[key],3)+' kg')+'</small></label>'
 const toggle=(key,name,source)=>row(name,check('craft.'+key,c[key]),key,source)
 const options=[
  ['efficient',D('Carbon per kg','炭素を効率よく')],
  ['light',D('Light scout','軽い偵察')],
  ['heavy',D('Large sample','たくさん持ち帰る')],
  ['wheels',D('Lunar mining rover','月面用の採掘ローバーで試す')]
 ]
 const choices=options.map(([id,name])=>{
  const o=craftDraft(id)
  const chosen=o.reserve===d.reserve&&o.gear===d.gear&&Object.entries(o.craft).every(([k,v])=>v===c[k])
  return button('ryPreset:'+id,name,chosen?'sel':'')
 }).join('')
 const structure=row(D('Use mining rover','本体を採掘ローバーにする'),check('craft.wheels',c.wheels),'base',moon)+
  row(D('Battery','電池'),pick('pack',v=>v+' kWh'),'pack')+
  row(D('Solar panels','太陽電池'),pick('panels',v=>6*v+' m²'),'panels',moon)+
  row(D('Rock claw','岩をつかむ爪'),check('gear',d.gear),'claw')+
  toggle('legs',D('Jump legs','跳ぶための脚'))+
  row(D('Sunlight mirrors','熱を集める鏡'),pick('mirrors',v=>4*v+' m²'),'mirrors',moon)+
  row(D('Collection bag','採取する袋'),pick('bag',v=>v+' kg'),'bag')+
  row(D('Heating vessel','加熱する器'),pick('oven',v=>v+' kg'),'oven')+
  toggle('heater',D('Cabin heater','機内の保温'))+
  row(D('Radio antenna','通信のアンテナ'),pick('radio',v=>v+' ×'),'radio')+
  row(D('Capacity per sealed pod','密閉容器 1 本の容量'),pick('pod',v=>v+' kg'),'pod',D('Earth · total','地球製・合計'))+
  '<label><span>'+D('Containers','容器の数')+'</span>'+pick('pods')+'<small>'+D('Total capacity ','容量の合計 ')+
    num(c.pods*c.pod)+' kg</small></label>'
 const fuel=row(D('Return fuel · kg','帰りの燃料 kg'),field('reserve',d.reserve,0,2000),'reserve',moon)+
  row(D('Jet fuel · kg','姿勢を保つ燃料 kg'),field('craft.attitude',c.attitude,0,100),'attitude',moon)+
  '<label><span>'+D('Planned cuts','採掘の回数')+'</span>'+field('craft.cuts',c.cuts,1,128,1)+
  '<small>'+D('Estimate only','予測にだけ使います')+'</small></label>'
 const intro='<section class="ryCraft"><h3>'+D('Choose a spacecraft','送る機体を選ぶ')+'</h3>'+
  '<div class="flex wrap">'+choices+'</div><small>'+
  D('Default · most carbon per kg sent among 18,432 designs for the prepared lunar base. Edit any part.',
   '既定は準備済みの基地で比べた 18,432 通りのうち、送り出す 1 kg あたりの炭素が最多の機体です。構成は自由に変えられます。')+'</small>'
 const controls=group(fuel)+group(structure)
 if(q.err)return intro+controls+'<p class="caution">'+D('Check fuel and number of cuts.','燃料と採掘の回数を確認してください。')+'</p></section>'
 const hypothetical=quote?.err?'<p class="caution">'+D('This flight cannot be booked yet. The figures below assume the craft can reach Ryugu.',
  'この便はいまの条件では予約できません。下の数字は機体を届けられた場合の見込みです。')+'</p>':''
 const p=craftEstimate(d,backLeg,q),legHome=backLeg||comparisonLeg
 const checkDay=leg&&dayCheck(q,leg.end,w)
 const night=checkDay?.night
 const timing=leg&&backLeg&&backLeg.start<=leg.end
 const returnDate=(backLeg?D('Selected return','選んだ帰りの便'):D('Comparison only','比較のための仮定'))+
  D(' · day ','　')+legHome.start/DAY+D(' + ',' 日目に出発、')+legHome.days+D(' days',' 日飛行')
 const trips=timing?D('Too early','到着前です'):Number.isFinite(p.trips)?
  D('At least '+p.trips+' trips','最少 '+p.trips+' 往復'):D('Out of reach','届きません')
 const yieldText='<div class="ryMetrics">'+metric(D('Launch mass','送り出す質量'),num(q.mass,3)+' kg')+
  (checkDay?metric(D('Dig in 24 h','24 時間で掘る量'),num(checkDay.kg)+' kg')+
   metric(D('Night on full charge','満充電で夜を越す'),night.ok?D('Yes','可能'):D('No','困難')):'')+
  metric(D('Sample, one trip','試料の上限（1 便）'),timing?'—':num(p.cargo,4)+' kg')+
  metric(D('Carbon in sample','うち炭素'),timing?'—':num(p.carbon,4)+' kg')+
  metric(D('For 100 kg carbon','炭素 100 kg まで'),trips)+'</div>'
 const lines='<small>'+returnDate+'<br>'+
  D('Estimate · '+num(p.perCut)+' kg per cut, '+num(p.kg)+' kg total if the claw holds and heating succeeds. Repeat with fresh ground and the same flight conditions.',
   '見込み　爪で支えて加熱できた場合、1 回に最大 '+num(p.perCut)+' kg、合計 '+num(p.kg)+' kg 掘ります。毎回同じ条件で飛び、新しい場所で掘れると仮定しました。')+'</small>'
 const name=c.wheels?D('Mining rover','採掘ローバー'):D('Builder','結合ロボット')
 const hardware=c.mirrors?D('new panels and mirrors','新品の太陽電池と鏡'):D('new panels','新品の太陽電池')
 const caution=(!d.gear?'<p class="caution">'+D('Without a claw, digging lifts the machine. Wheels spin on loose ground.',
  '爪がないと、掘る反動で機体が浮きます。車輪も空回りします。')+'</p>':'')+
  (p.vented>1e-8?'<small>'+D('The sealed pods would overflow by ','この回数だと密閉容器に入りきらず、気体が ')+num(p.vented,3)+D(' kg.',' kg 逃げます。')+'</small>':'')+
  (p.remaining>1e-8&&!timing?'<small>'+D('Return fuel limits the sample. At least ','帰りの燃料が足りず、試料が少なくとも ')+
   num(p.remaining,3)+D(' kg would stay on Ryugu.',' kg 残ります。')+'</small>':'')+
  (!c.mirrors?'<small>'+D('No mirrors. Heating needs electricity.','鏡がないので加熱には電力が必要です。')+'</small>':'')+
  (timing?'<p class="caution">'+D('This return leaves before you can collect anything.','この帰りの便には採取が間に合いません。')+'</p>':'')
 const other='<small>'+D('Body · ','本体　')+name+' · '+(earth?
   D('All parts made on Earth. Hardware ','すべて地球製です。機材費 ')+credits(craftCost(w,d)):
   D('Use the reserved machine and '+hardware+' made on the Moon. From Earth · ','取り置いた機体と月で作った'+hardware+'を使います。地球から補給する機材は、')+
    D('Ryugu equipment × '+q.parts.surveyPack+', sealed pod and cooler × '+q.parts.samplePod+', a processor and selected tools. ',
     'リュウグウ用の装備 '+q.parts.surveyPack+' 組と密閉容器 '+q.parts.samplePod+' 組、チップと選んだ道具です。')+
    D('Unused parts on deck ','月に残る部品 ')+num(q.leftover,3)+' kg')+'</small>'
 const detail='<details data-section="ryCraftInfo"><summary>'+D('What the estimates assume','見込みの計算条件と部品の内訳')+'</summary><small>'+
  D('First 24 hours at the equator, starting over fresh ground at longitude 0°. Descend, grip rock #691, dig, seal, heat to 900 K, then reopen. Up to 15 cuts. Mirrors only or 100 W of electric heat if absent. A full battery at sunset is tested at rest until sunrise.',
    '赤道の経度 0°、まだ掘っていない場所での到着後 24 時間を計算します。降りて岩 #691 をつかみ、掘る、袋を閉じる、900 K まで加熱する、袋を開ける作業を最大 15 回。鏡だけで加熱し、鏡がない場合は電熱 100 W。夜の予測は日没に満充電で、朝まで待つ場合です。')+'<br>'+
  D('Antenna size changes data rate. Sealed pods fly together. Their mass above is the combined empty mass.',
    'アンテナの倍率でデータを送る速さが変わります。密閉容器はまとめて 1 便で帰ります。表示した質量は空の容器の合計です。')+'<br>'+
  D('Also aboard · Earth navigation & cruise power 3 kg, processor 0.025 kg, waste storage ',
    'このほかに地球製の航法機器と飛行用電源 3 kg、チップ 0.025 kg、かすを入れる箱 ')+num(q.components.bin)+' kg'+
  D(' (holds ','（容量 ')+num(q.kit.bin)+D(' kg)',' kg）')+(q.components.brace?D(', launch cradles ','、射出用の補強台 ')+num(q.parts.launchBrace)+' × 12 kg':'')+
  '</small></details>'
 return intro+hypothetical+yieldText+lines+caution+controls+other+detail+'</section>'
}
