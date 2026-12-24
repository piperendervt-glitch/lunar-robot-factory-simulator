// Sealed units on the inbound manifest. Counts stay integral from the hold
// to the unloading arm, including the smaller electronics tins.
export const townCargo={
 surveyPack:[24,.15,55,'Ryugu equipment · power, bags, oven and controls','リュウグウ用の電源・袋・加熱炉・制御機器'],
 rockClaw:[6,.03,9,'Claw for gripping rocks','岩をつかむ爪'],
 samplePod:[8,.06,32,'Sealed return pod and cooler','月へ戻す密閉容器と冷凍機'],
 launchBrace:[12,.04,11,'Reinforced launch support (120 g)','射出用の補強台（120 g）'],
 earthBorer:[92,.22,41,'Excavation head, skip & shaft hoist','掘削ヘッド・ずり箱・立坑巻上機'],
 flightCan:[1,.01,.5,'Sealed flight tank','射出用密閉缶'],
 driverHead:[130,.24,25,'Rail erector, bucket & loading hoists','敷設機・バケット・積み込み用の巻上機'],
 feeder:[42,.1,3,'Buried conveyor · 5 m','地下搬送機 5 m'],
 coilKit:[99,.12,2,'Coils & guides · 10 m','コイル・案内軌道 10 m'],
 pulser:[25,.04,8,'Solid-state switching rack','半導体パルス開閉器'],
 rotorBank:[100,.18,10,'Flywheel bank · 2 kWh','フライホイール 2 kWh'],
 capBank:[100,.16,6,'Pulse capacitors · 0.5 kWh','パルスコンデンサ 0.5 kWh'],
 earthCooler:[98,.24,74,'Ice electrolysis, liquefier & tanks','氷電解・液化・貯槽一式'],
 earthCold:[86,.22,31,'Shadow precooler & 60 m return loop','永久影予冷器・往復管 60 m'],
 earthHydro:[42,.14,19,'Hydrolox ascent conversion','液水素・酸素エンジン改装一式'],
 earthBeacon:[3,.01,5,'Radio beacon, strobes & controller','電波標識・閃光灯・制御器'],
 earthSeam:[6,.02,3,'Ceramic pad sealant & vacuum head','舗装用無機充填材・集塵ヘッド'],
 earthCollar:[92,.2,39,'5 m pressurised jet bridge & gas','与圧伸縮通路 5 m・作動ガス'],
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
