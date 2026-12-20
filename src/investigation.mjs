// Text is reconstructed from the frozen finding, never the current room.
// Older saves have factors but no location for a neighbouring breach.
import {hazardText} from './safety-text.mjs'

const breach={
 meteor:['A micrometeoroid penetrated the pressure shell.','微小隕石が与圧殻を貫通した。'],
 driver:['Launched material struck the pressure shell.','射出した貨物が与圧殻に衝突し、穴が開いた。'],
 vent:['An open outer hatch or vent connected the compartment to vacuum.','外扉または排気弁が開き、区画が真空に通じていた。'],
 collapse:['Ground collapse breached the pressure boundary.','地山の崩落で内張りが破損し、気密を失った。'],
 foundation:['Loss of foundation support damaged the pressure shell.','基礎が支持を失い、与圧殻が損傷した。'],
 pressure:['The pressure load exceeded the strength of the shell.','内圧による応力が殻の強度を超えた。'],
 seam:['The seal exceeded its fatigue life and opened.','継ぎ目が疲労限度に達し、気体が漏れ始めた。'],
 weld:['A welded joint failed under load.','加圧された殻の溶接部が破断した。'],
 brittle:['The cold shell fractured under pressure.','低温でもろくなった殻が内圧で割れた。'],
 inflate:['The fabric tore during deployment.','展開中に布製の殻が破れた。'],
 hole:['A breach in the shell opened a path to vacuum.','殻の破損部から外へ気体が流出した。']
}
const prevention={
 depress:['Cycling into another sealed room and shutting the connecting hatch could have limited exposure.',
  '気密の保たれた区画に移り、連絡扉を閉めて流出の範囲を狭める余地があった。'],
 hypoxia:['A partial pressure check before entry and an early move to a room with a working oxygen supply could have reduced exposure.',
  '入室前に分圧を確認し、低下を検出した時点で給気中の別室へ移ることが考えられた。'],
 co2:['Restoring power or changing the cartridge at the first sign of saturation could have maintained CO₂ removal.',
  '吸着器の消耗と給電を確認し、限界前に整備するか予備に切り替える方法があった。'],
 temperature:['A check of heater power, the radiator circuit and occupancy could have identified the heat imbalance earlier.',
  '温度が外れ始めた時点で、保温への給電、放熱板の循環、室内人数を確認する余地があった。'],
 fire:['Servicing the connections before they wore out could have removed the ignition source.',
  '消耗が進んだ時点で通電を止め、端子を整備すれば発火の要因を取り除けた。'],
 water:['An earlier delivery or return could have closed the gap between remaining water and demand.',
  '残量と回収率から給水可能な日数を見直し、補給または帰還を早める選択肢があった。'],
 food:['Rescheduling relief against actual stores could have prevented a gap between deliveries.',
  '備蓄と人数から残りの食事日数を見直し、交代か帰還を前倒しできた。'],
 storm:['A move to a more heavily shielded refuge before the event could have reduced the dose.',
  '粒子の到達前に、より厚い遮蔽のある退避室へ移ることで、被ばくを減らせる可能性があった。'],
 evaFall:['Stopping work and assisting the crewmember back to their feet could have shortened the exposure.',
  '作業を中断し、起立と帰還を優先する余地があった。'],
 evaMachine:['Stopping machinery and separating the walking route could have prevented contact.',
  '作業機を止め、歩行路を機械の走行域から分けることで接触を避けられた可能性がある。']
}
const pick=(pair,ja)=>pair[ja?1:0]
const number=(v,n=2)=>Number.isFinite(v)?v.toFixed(n):'—'

function background(r,ja,reason){
 const D=(en,jp)=>ja?jp:en
 const has=k=>r.factors.includes(k),m=r.metrics,items=[]
 if(reason&&breach[reason]){
  items.push(pick(breach[reason],ja))
  if(r.source?.room&&r.source.room!==r.room)
   items.push(D('At the first alert, an open hatch connected the occupied space to compartment #'+r.source.room+'.',
    '最初の警報時、破損・開放箇所のある区画 #'+r.source.room+' とは、開いた扉を介してつながっていた。'))
 }
 if(has('power')&&['co2','hypoxia','temperature','water'].includes(r.key))
  items.push(D('Life support had no power to run its pumps.','環境維持への給電がなく、ポンプが動かなかった。'))
 if(has('cooling')&&r.key==='temperature'&&m.kelvin>320)
  items.push(D('The surface radiator loop was off. The buried room could not reject its heat through that circuit.',
   '地表の放熱板への循環が止まり、地下の区画からこの経路で熱を逃がせなかった。'))
 if(['hypoxia','depress'].includes(r.key)){
  if(has('valve'))items.push(D('The supply valve was closed, preventing replacement of lost oxygen.','補充弁が閉じていたため、失われた酸素を補えなかった。'))
  if(has('oxygen'))items.push(D('The oxygen stores were depleted.','給気に回せる酸素の備蓄が尽きていた。'))
 }
 if(r.key==='co2'){
  if(has('scrubber'))items.push(D('The cartridge reached its service limit.','吸着器の消耗が限界に達していた。'))
  if(has('backup'))items.push(D('No spare cartridge was available.','交換用の吸着器がなかった。'))
 }
 if(r.key==='fire'&&has('rich'))items.push(D('An oxygen atmosphere increased the fire risk.','酸素雰囲気で燃焼が進みやすい状態だった。'))
 if(r.key==='storm'&&has('shield'))items.push(D('Cover at the occupied site was below 12.5 cm.','滞在場所の遮蔽は 12.5 cm に満たなかった。'))
 if((r.key==='fire'||reason==='seam')&&has('inspect'))
  items.push(D('No current seal service was recorded.','継ぎ目に有効な点検整備の記録がなかった。'))
 if(m.suit&&Number.isFinite(m.suit.remaining)&&Number.isFinite(m.suit.back)&&m.suit.remaining<m.suit.back)
  items.push(D('Suit reserves would not last for the estimated walk back.','宇宙服の残り使用時間は、帰路の所要時間の見積もりを下回っていた。'))
 if(has('fatigue')&&r.key!=='storm')
  items.push(D('Fatigue under a '+m.shift+' h duty schedule shortened the tolerance time.',
   '勤務は 1 日 '+m.shift+' 時間で、疲労により危険域での猶予が短くなった。'))
 return items.join(ja?'':' ')||D('The record does not establish an additional cause.','記録からは、ほかの要因を特定できなかった。')
}

// Each pair is a section name and a short paragraph. Formatting belongs
// to the panel, so the campaign can also save the report as plain text.
export function findings(r,{ja,D,elapsed,duration=elapsed}){
 const d=hazardText(r.key,ja),time=t=>'T + '+elapsed(t)
 const reason=r.source?.reason||(r.key==='depress'?r.factors.find(k=>Object.hasOwn(breach,k)):null)
 const first=r.precursor||{t:r.since,key:reason&&r.key==='hypoxia'?'depress':r.key,value:r.initial}
 const sign=hazardText(first.key,ja)
 const result={
  dead:D('the death was recorded','死亡を確認した'),
  injured:D('an injury was recorded','負傷を確認した'),
  warning:D('the simulation recorded a warning','仮想の結果を記録した')
 }[r.outcome]
 const timeline=D('The first '+sign.name.toLowerCase()+' alert came at '+time(first.t)+'. The danger threshold was reached at '+time(r.danger)+'. At '+time(r.t)+' '+result+'.',
  time(first.t)+' に「'+sign.name+'」を記録した。'+time(r.danger)+' に危険域に入り、'+time(r.t)+' に'+result+'。')
 const measured=number(r.value,3)+' '+d.unit
 const cause=d.cause+D(' The recorded value was '+measured+'.','判定時の値は '+measured+' だった。')
 const signal=['seam','scrubber'].includes(first.key)?number(100*first.value,1)+' %':number(first.value,2)+' '+sign.unit
 const missed=first.t<r.danger?
  D('The first reading was '+signal+'. The warning preceded the danger threshold by '+duration(r.danger-first.t)+'.',
   '最初の警報時の値は '+signal+' だった。警報から危険域に入るまで '+duration(r.danger-first.t)+' あった。'):
  D('The first alert coincided with the danger threshold. No earlier signal is documented.',
   '最初の警報と危険域への移行は同時だった。記録上、これに先立つ兆候は確認できなかった。')
 let response=prevention[r.key]?pick(prevention[r.key],ja):D(
  'Comparing suit reserves with the return time before departure could have supported an earlier return.',
  '出発前と作業中に宇宙服の残量と帰路の所要時間を比べ、帰還を早める選択肢があった。')
 let action=d.action
 if(reason==='collapse'||reason==='foundation'){
  response=reason==='collapse'?D('A trial excavation and review of ground strength, load and shoring could have identified the collapse risk.',
   '試掘で地山の強さを調べ、土被りと支保に対する崩落の見通しを確認してから掘り進める方法があった。'):
   D('Limiting excavation around the footings could have protected their bearing surface.','基礎周辺の掘削範囲を見直し、支持面を残す方法があった。')
  action=D('Evacuate the site and isolate the failed bay. Verify a replacement room under pressure before return.',
   '乗員を帰還させ、損壊した区画を隔離する。再入居前に代替室の気密と給気を確認する。')
 }else if(reason==='weld'||reason==='brittle'){
  response=D('A proof test and a check of the coldest expected weld temperature could have revealed the risk.',
   '加圧試験と、夜間の溶接部の温度・強度予測で破断の危険を事前に確認する方法があった。')
  action=D('Isolate and repair the damaged shell. Verify heating and repeat the leak and pressure tests before use.',
   '破損した殻を隔離・補修する。保温を確認して気密試験と加圧試験をやり直し、合格後に使用する。')
 }else if(r.key==='hypoxia'&&r.factors.includes('valve')&&!r.factors.includes('oxygen')&&!r.factors.includes('power')){
  response=D('Checking the supply valve and monitoring oxygen recovery at the first warning could have reversed the decline.',
   '警報時に補充弁を開き、酸素分圧が回復するか確認する余地があった。')
 }
 return [
  [D('Sequence','経過'),timeline],
  [D('Direct cause','直接の原因'),cause],
  [D('Contributing factors','背景にあった要因'),background(r,ja,reason)],
  [D('Warning signs','見逃された可能性のある兆候'),missed],
  [D('Possible intervention','取り得た対策'),response],
  [D('Recommendation','再発防止勧告'),action]
 ]
}
