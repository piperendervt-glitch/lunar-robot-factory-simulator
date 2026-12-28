// What people call the machines, on every page, map and warning.
export const machineNames=D=>({nuclear:D('Fission reactor','核分裂炉'),fusionLab:D('Fusion laboratory','核融合の実験装置'),fusionPlant:D('Fusion plant (hypothesis)','核融合の発電炉（仮説）'),heliumMill:D('Helium-3 mill','ヘリウム3の採取工場'),home:D('Crewed home','人が住む家'),shelter:D('Printed shell','焼いた砂の殻'),cruiser:D('Crew rover','与圧ローバー'),depot:D('Propellant plant','推進剤工場'),tower:D('Control tower','管制塔'),passage:D('Closed way to the tower','管制塔への気密の通路'),lights:D('Pad lights','着陸灯'),shop:D('Heavy workshop','重工場'),excavator:D('Large excavator','大型掘削機'),
 crane:D('Crane','クレーン'),carrier:D('Six-legged carrier','六脚運搬機'),paver:D('Paving machine','舗装機')})
export const machineName=(t,D)=>machineNames(D)[t.kind]+' #'+t.id
