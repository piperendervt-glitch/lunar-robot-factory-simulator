// Only player-facing decisions interrupt playback. Automatic collectors
// don't emit the manual pickup / unload prompts for every trip.
const groups={
 ryugu:['ryuguUpdate'],
 safety:['crewReport','crewWarning','crewReview','crewWithdraw'],
 crew:['crewBlocked','crewArrived','crewReturn','evaDone'],
 incident:['launchLost','landingLost','failure','coldPack','upset','particles','meteor','chargedDust','wearWarning','recovered','chipFailed'],
 link:['flare','flareEnd','linkDown','linkUp','localDown','localUp','commandFailed','earthResult'],
 maintenance:['maintained','maintenanceBlocked','maintenanceCancelled'],
 down:['down'],broken:['broken'],tilt:['tilt','slip'],power:['power'],
 blocked:['stalled','blocked','emptyPack','portDamage'],rail:['rail','jam'],arrival:['arrival','hosted','netReady'],impact:['impact'],dusk:['dusk'],dawn:['dawn'],
 process:['driverReady','bucketHome','driverCaught','metalDone','steelSold','newbot','paved','portReady','connected','fuelled','departed','unplugged','joined','installed','sintered','refined','extracted','salvage','graded','pickup','unload']
}
export function stopReason(events,off){
 for(const group in groups)if(!off[group]){
  const reason=groups[group].find(k=>events.includes(k))
  if(reason)return reason
 }
}
