// The stored flags are inverted for compatibility. In older slots an
// absent key meant stop. Only explicit choices survive that change.
export const stopGroups={
 ryugu:['ryuguUpdate'],
 safety:['crewReport','crewWarning','crewReview','crewWithdraw'],
 crew:['crewBlocked','crewArrived','crewReturn','evaDone'],
 incident:['launchLost','landingLost','failure','coldPack','upset','particles','meteor','chargedDust','wearWarning','recovered','chipFailed'],
 link:['flare','flareEnd','linkDown','linkUp','localDown','localUp','commandFailed','earthResult'],
 maintenance:['maintained','maintenanceBlocked','maintenanceCancelled'],
 down:['down'],broken:['broken'],tilt:['tilt','slip'],power:['power'],
 blocked:['stalled','blocked','emptyPack','portDamage'],rail:['rail','jam'],arrival:['arrival','hosted','netLanded','netReady'],impact:['impact'],dusk:['dusk'],dawn:['dawn'],
 process:['driverReady','bucketHome','testHome','driverCaught','metalDone','steelSold','newbot','paved','portReady','connected','fuelled','reactorOn','departed','unplugged','joined','installed','sintered','refined','extracted','salvage','graded','pickup','unload'],
 rover:['fullLoad','moveDone','cutDone','chargeDone','cargoStored'],contract:['contractPaid']
}
export function playbackOptions(stored={}){
 const off={ryuguTime:stored.ryuguTime===true}
 for(const key in stopGroups)off[key]=stored[key]!==false
 return off
}
const defaults=playbackOptions()
export function stopReason(events,off=defaults){
 for(const group in stopGroups)if(!off[group]){
  const reason=stopGroups[group].find(k=>events.includes(k))
  if(reason)return reason
 }
}
