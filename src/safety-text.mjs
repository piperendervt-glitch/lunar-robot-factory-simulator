// The report links the measured condition to a corrective action. The
// short names also label contributors and active instrument warnings.
const labels={
 depress:['Decompression','減圧','kPa O₂'],hypoxia:['Low oxygen','酸素分圧低下','kPa O₂'],
 co2:['CO₂ accumulation','二酸化炭素の蓄積','kPa CO₂'],temperature:['Cabin temperature','室温逸脱','K'],
 fire:['Cabin fire','区画火災','×'],water:['Water reserve','水の不足','kg'],food:['Food reserve','食料の不足','kg'],
 storm:['Particle exposure','太陽粒子線の積算','mSv'],flare:['Solar particle alert','太陽フレア警報','s'],
 shield:['Low cover','遮蔽不足','cm'],limit:['Return required','線量限度・帰還要','mSv'],
 ship:['No usable return ship','帰還機使用不可',''],serviceShip:['Return ship check due','帰還機の整備期限まで','s'],
 fatigue:['Crew fatigue','長時間勤務・疲労',''],
 power:['Life support offline','環境維持停止','kW'],oxygen:['O₂ reserve','酸素備蓄不足','kg'],
 seam:['Seal fatigue','継ぎ目の疲労',''],scrubber:['Scrubber wear','脱炭酸器の消耗',''],
 test:['Leak test incomplete','気密試験未合格','kPa'],valve:['Supply valve closed','補充弁閉鎖'],
 vent:['Open path to vacuum','外扉または排気弁を開放'],meteor:['Penetrating impact','微小隕石の貫通'],
 driver:['Mass-driver impact','射出貨物の衝突'],hole:['Shell breach','殻の破損'],inflate:['Deployment tear','展開時の破れ'],foundation:['Foundation failure','基礎の破損'],
 collapse:['Ground collapse','地山の崩落'],weld:['Weld failure','溶接部の破断'],brittle:['Cold fracture','低温脆性による破断'],
 groundMove:['Ground movement','地山の変状','%'],cooling:['Radiator loop off','放熱経路停止'],
 pressure:['Shell overstress','殻の過大応力'],inspect:['Overhaul absent or overdue','点検整備の未実施・遅れ'],
 backup:['No spare scrubber','予備脱炭酸器なし'],spares:['No seal kit','継ぎ目整備材なし'],rich:['O₂ atmosphere','高濃度酸素'],
 evaAir:['Suit oxygen','宇宙服の酸素','kg'],evaPower:['Suit battery','宇宙服の電池','kWh'],
 evaWater:['Suit coolant','宇宙服の冷却水','kg'],evaDust:['Suit seal wear','宇宙服のシール損傷',''],
 evaReturn:['Walking margin','帰路の余裕','s'],evaFall:['Fall','転倒継続','s'],evaMachine:['Machine contact','機械接触後の転倒','s']
}
const findings={
 groundMove:['','','Leave the affected section and isolate the hatches. Review overburden and supports.',
  '変状のある区画から退避して扉を閉じ、土被りと支保を確認する。'],
 flare:['','','Move into a shielded refuge.','到達前に遮蔽の厚い退避室へ移る。'],
 ship:['','','Check the craft and landing site.','帰還船と接地面を確認する。'],
 serviceShip:['','','Use a servicing kit before expiry.','期限前に整備キットを使用する。'],
 fatigue:['','','Allow recovery time between shifts.','勤務を短縮し、休息を確保する。'],
 seam:['','','Inspect the seam and repair the seal.','継ぎ目を点検し、シールを整備する。'],
 scrubber:['','','Inspect or switch to a spare.','点検整備または予備への切替を行う。'],
 limit:['','','Arrange return to Earth.','地球への帰還を手配する。'],
 depress:['An opening vented the occupied volume. O₂ fell below 12 kPa.',
  '居住域から真空への流出が続き、酸素分圧が12 kPaを下回った。',
  'Isolate and patch the opening. Test the seal and restore gas service.',
  '流出元を隔離して閉鎖・補修し、気密試験と給気を再開する。'],
 hypoxia:['O₂ losses exceeded replenishment. Partial pressure fell below 12 kPa.',
  '酸素の消費と流出が補充を上回り、分圧が12 kPaを下回った。',
  'Evacuate, restore oxygen stock and check the supply valve.',
  '退避し、酸素を補給して補充弁の作動を確認する。'],
 co2:['Respiration exceeded the operating scrubber capacity. CO₂ reached 2 kPa.',
  '呼吸による発生量が実効除去量を上回り、二酸化炭素の分圧が2 kPa以上になった。',
  'Restore power and scrubbing. Keep a spare cartridge ready.',
  '給電と脱炭酸機能を復旧させ、交換後も予備を確保する。'],
 temperature:['Heat input and losses drove the cabin outside 268–320 K.',
  '発熱と放熱の差により室温が268〜320 Kを外れた。',
  'Restore heating and circulation. Split the thermal load between rooms.',
  '保温と放熱循環に給電し、室ごとの熱負荷を減らす。'],
 fire:['An energised worn contact ignited the polymer jacket. The fire continued in the available oxygen.',
  '劣化した通電端子で被覆が発火し、区画内の酸素によって燃焼が続いた。',
  'Evacuate, de-energise and isolate. Suppress or vent, then overhaul the contact.',
  '退避、遮断と隔離を行い、消火剤または排気で鎮火後に端子を点検整備する。'],
 water:['Consumption exceeded stored and recovered water.','飲用需要に対し備蓄・回収水が不足した。',
  'Refill water and check the recovery circuit.','水を補給し、回収系統の通電を確認する。'],
 food:['The landed food supply was exhausted.','地球からの食料が尽きた。',
  'Replenish food and align return dates with available stores.','食料を補給し、備蓄が尽きる前に帰還を計画する。'],
 storm:['The local shielding did not keep event exposure below 20 mSv.','滞在位置の遮蔽では今回の被ばくを20 mSv未満に抑えられなかった。',
  'Provide a tested refuge under at least 12.5 cm of cover. Move before arrival.',
  '12.5 cm以上の遮蔽と気密試験済みの退避室を確保し、粒子到達前に移る。'],
 evaAir:['Suit oxygen was exhausted.','宇宙服への酸素供給が尽きた。'],
 evaPower:['Suit circulation lost electrical power.','電池が尽き、宇宙服の循環が止まった。'],
 evaWater:['Suit cooling water was exhausted.','宇宙服の冷却水が尽きた。'],
 evaFall:['The crewmember remained down after a fall.','転倒後、姿勢を回復できない状態が続いた。'],
 evaMachine:['Mechanical contact led to a prolonged fall.','機械との接触後、転倒状態が続いた。']
}
export function hazardText(key,ja=true){
 const n=ja?1:0
 const label=labels[key],f=findings[key]
 const eva=['End EVA, check suit reserves and separate foot traffic from operating equipment.',
  '船外作業を終了し、宇宙服と帰路の余裕を点検して機械の稼働域と歩行路を分ける。']
 return {name:label?.[n]||key,unit:label?.[2]||'',cause:f?.[n]||'',action:f?.[n+2]||(key.startsWith('eva')?eva[n]:'')}
}
