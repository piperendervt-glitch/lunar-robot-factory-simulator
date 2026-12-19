// Only player-facing decisions interrupt playback. Automatic collectors
// don't emit the manual pickup / unload prompts for every trip.
const groups={
 down:['down'],broken:['broken'],tilt:['tilt','slip'],power:['power'],
 blocked:['stalled','blocked'],rail:['rail'],arrival:['arrival'],impact:['impact'],dusk:['dusk'],dawn:['dawn'],
 process:['newbot','joined','installed','sintered','refined','degassed','launch','salvage','graded','pickup','unload']
}
export function stopReason(events,off){
 for(const group in groups)if(!off[group]){
  const reason=groups[group].find(k=>events.includes(k))
  if(reason)return reason
 }
}
