// Sealed units on the inbound manifest. Counts stay integral from the hold
// to the unloading arm, including the smaller electronics tins.
// Each large kit keeps the same number of keyed subassemblies from
// the landing pallet to the builder. No rigid item weighs over 100 kg.
export const heavyCargo={
 earthLiner:[200,.24,175,'Heavy shop · electrodes and lining','重工場の電極と内張り',2],
 earthRectifier:[300,.24,450,'Heavy shop · 200 kW power supply','重工場の電源 200 kW',4],
 earthRoll:[150,.20,225,'Heavy shop · rolling and forging drive','重工場の圧延・鍛造用の駆動部',2],
 earthWelder:[150,.20,300,'Heavy shop · welder and wire feeder','重工場の溶接機と送線機',2],
 earthPumps:[120,.18,200,'Heavy shop · radiator pumps and valves','重工場の放熱用ポンプと弁',2],
 heavyControl:[90,.12,270,'Heavy equipment · controls, cameras and wiring','重機の制御器・カメラ・配線'],
 heavySeals:[60,.08,120,'Heavy equipment · seals and lubricants','重機の密封材と潤滑材'],
 hubDrive:[80,.10,120,'Heavy equipment · wheel drive','重機の車輪駆動部'],
 drumDrive:[120,.16,180,'Excavator · drum drive','大型掘削機のドラム駆動部',2],
 heavyActuator:[40,.08,60,'Heavy equipment · linear actuator','重機の直動機'],
 drumBits:[60,.04,90,'Excavator · cutting teeth and wear plates','大型掘削機の刃と摩耗板']
}
export const townCargo={
 ...heavyCargo,
 earthFeet:[20,.2,30,'Solar park · outrigger and bin','発電所の張り出し脚と箱'],
 earthHub:[49,.24,100,'Solar park · turntable, winch and controls','発電所の旋回台・巻き上げ機・制御器'],
 earthMast:[10,.088,11,'Solar park · nested mast section','発電所の伸縮柱 1 段分'],
 earthWing:[20,.2,40,'Solar park · folding crossbeam','発電所の折り畳み式横桁'],
 earthArray:[10,.12,32,'Solar park · 6 m² Earth panel','発電所の地球製パネル 6 m²'],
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
