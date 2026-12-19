// Sealed units on the inbound manifest. Counts stay integral from the hold
// to the unloading arm, including the smaller electronics tins.
export const townCargo={
 earthPod:[150,.24,60,'Inflatable room','膨張式モジュール'],
 earthTunnel:[55,.12,20,'Inflatable passage','膨張式通路'],
 earthDock:[28,.06,12,'Rigid docking ring & hatch','剛体ドッキング枠・ハッチ'],
 earthLock:[90,.2,35,'Airlock','エアロック'],
 earthWindow:[6,.012,5,'Pressure window','耐圧窓'],
 earthN2:[30,.06,7,'N₂ · 20 kg + bottle','窒素 20 kg ＋ 容器'],
 earthWater:[12,.02,4,'Water · 10 kg + jug','水 10 kg ＋ 容器'],
 earthPatch:[1,.004,2,'Airtight patch','気密補修材'],
 processor:[.025,.002,8,'Compute chip · 25 g','計算チップ 25 g'],
 precision:[.04,.002,5,'Precision cartridge · 40 g','精密部品 40 g']
}
export const townFields=f=>Object.fromEntries(Object.entries(townCargo).map(([k,v])=>[k,f(...v)]))
