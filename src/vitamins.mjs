// Sealed shipping units. Quantities in requests are counts, even for the small coating ampoules.
import {elementVitamins} from './element-vitamins.mjs'
export const vitamins={
 bearing:[.5,.002,2,'Rolling bearings','転がり軸受'],
 chip:[.05,.002,6,'Semiconductor controller','半導体制御器'],
 sensor:[.5,.002,3,'Position encoders','位置センサー'],
 cameraKit:[1,.004,4,'Navigation camera','航法カメラ'],
 cathode:[.01,.002,2,'BaO cathode kit · 10 g','陰極用 BaO・10 g'],
 lubricant:[.1,.002,1,'Solid lubricant','固体潤滑材'],
 seal:[.5,.002,2,'Vacuum seals','真空シール'],
 lining:[6,.012,6,'Refractory insert','耐火材ライナー'],
 electrode:[8,.02,7,'Electrode assembly','電極一式'],
 finishKit:[.1,.002,1,'Passivation kit','表面処理剤'],
 pack:[8,.02,7,'Traction pack + PV cells · 1.2 kWh','走行用電池 1.2 kWh・太陽電池セル'],
 driver:[1,.004,4,'Power stage & commutator','電力変換・転流器'],
 tester:[8,.018,12,'Magnetic test station','材料試験設備'],
 ...elementVitamins
}
export const vitaminFields=f=>Object.fromEntries(Object.entries(vitamins).map(([k,v])=>[k,f(...v)]))
export const vitaminMass=vitaminFields(kg=>kg)
export const vitaminNames=vitaminFields((kg,m3,cr,en,ja)=>[en,ja])
