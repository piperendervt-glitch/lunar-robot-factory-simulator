// The station keeps the routes it predicted on transmission. The robot
// receives only the commands and solves their consequences on arrival.
import {forecast} from './ryugu-surface.mjs'

const trace=path=>path?.map(({lat,lon,z})=>({lat,lon,z}))
// Only the already received, ongoing arc can be recomputed at load.
// Keep completed tracks and the original targets and orders.
export function migrateTrack(report){
 const s=report?.mission?.surface
 if(!s?.flight||!s.job)return
 const row=report.schedule?.find(r=>r.seq===s.sequence+1&&!r.reported)
 if(!row)return
 row.path=trace(s.flight.path)
 row.receivedPath=true
 if(s.flight.pending)delete row.end
 else row.end=s.flight.start+s.flight.seconds
}

export function recordPlan(report,due,orders){
 const {rows,paths}=forecast(report,due,orders),s=report.mission.surface
 const start=s.sequence+Number(!!s.job)+s.queue.length+
  (report.sent||[]).reduce((n,p)=>n+p.orders.length,0)
 const plan=report.schedule??=[]
 for(const [i,o] of orders.entries()){
  const q=rows[i],entry={seq:start+i+1,action:o.action,due}
  if(q.t!=null){entry.start=q.t-q.seconds;entry.end=q.t}
  if(paths[i]){
   entry.path=trace(paths[i])
   const {lat,lon}=o.target||paths[i].at(-1)
   if(Math.abs(lat)<=90&&Math.abs(lon)<=360)entry.target={lat:+lat,lon:+lon}
  }
  plan.push(entry)
 }
 // Same retention as the robot's result ledger.
 if(plan.length>64)plan.splice(0,plan.length-64)
}

export function updatePlan(previous,packet){
 const s=packet.mission.surface,plan=previous.schedule
 if(!plan||!s)return
 packet.schedule=plan
 for(const row of plan){
  if(row.reported)continue
  if(row.seq===s.sequence+1&&s.job){
   row.start=s.job.start
   if(s.flight&&!row.receivedPath){
    row.path=trace(s.flight.path)
    row.receivedPath=true
   }
  }
  const q=s.results.find(result=>result.seq===row.seq)
  if(!q)continue
  row.start=q.t-q.seconds;row.end=q.t;row.reason=q.reason;row.reported=true
  if(row.path){
   if(q.arc)row.path[row.path.length-1]={lat:q.lat,lon:q.lon,z:q.arc.end?.z??0}
   else delete row.path
  }
 }
}
