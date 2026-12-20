import {MOON} from './physics.mjs'
export const distances={near:363300000,moon:MOON.distance,far:405500000}
export function propagation(settings,relay=false){
 if(!settings.delay)return 0
 const flight=settings.path==='mars'?60*settings.minutes:distances[settings.path]/299792458
 return flight+settings.processing+(relay?settings.relay:0)
}
// A control frame carries compressed stereo depth and joint/drive readings.
// Cap outstanding frames even on a 22-minute path (the recorder has 16 slots).
export const frameMbits=.9216
export function frameTicks(mbps,delay){
 return mbps>0?Math.max(3,Math.ceil(frameMbits*30/mbps),Math.ceil(30*delay/16)):Infinity
}
export function videoAllocation(w,channel,guest){
 if(!w.pilot||!channel)return 0
 return 30*frameMbits/frameTicks(channel-guest,propagation(w.teleop,channel===4))
}
