// The mobile workhead can move back along the track it just installed.
// During that return the front stays at the last completed trip.
export function installed(d){
 if(!d)return 0
 const j=d.job
 if(!j||j.phase==='deliver'||j.work&&j.work!=='extend')return d.length
 return Math.max(j.s,d.length+100*(j.trip+Number(j.phase==='back'))/j.trips)
}
