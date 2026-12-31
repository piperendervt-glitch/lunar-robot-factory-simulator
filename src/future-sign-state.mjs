// UTC on the ride clock. Dwell at the title or inspection of the
// stationary airlock does not advance any of the three traffic clocks.
import {seenUtc} from './future-date.mjs'
import {rideDuration,yardZero,convoyStart} from './future-ride.mjs'
import {trainSchedule} from './future-rail.mjs'
import {flight,arrivalLead,touchdown,portCycle} from './future-flight.mjs'

export const heavyMoving=frame=>frame.column.some(p=>p.v>0)
// Low display facing the boarding lane at the rail crossing, between
// the shuttle lane and the service road. Share its pose with the spill.
export const timetable={x:5.55,y:11.35,z:1.3,yaw:-2.37}
const digits=n=>n<10?'0'+n:String(n)
export function signState(plan,frame,day=seenUtc()){
 const t=frame.elapsed-yardZero
 const epoch=Date.parse(day)/1000
 const utc=seconds=>{
  const minutes=Math.floor((epoch+seconds)/60)
  return digits(Math.floor(minutes/60)%24)+':'+digits(minutes%60)
 }
 const service=trainSchedule(plan,t)
 const moving=heavyMoving(frame)
 const ship=flight(frame.elapsed-rideDuration()+arrivalLead),pad=plan.lander.pad+1
 // Cancelling the ride and port clocks can leave ~1e-13 s at a wrap.
 const landing=ship.t>=-1e-9&&ship.speed>0
 const eta=frame.elapsed-ship.t+touchdown+(ship.t>=touchdown?portCycle:0)
 return {clock:utc(frame.elapsed),heavyMoving:moving,landing:landing?pad:0,rows:[
  {time:utc(yardZero+service.depart),destination:service.inbound?'WORKS':'QUARRY',
   track:'1',status:service.v?'ON TIME':'HOLD'},
  {time:utc(convoyStart),destination:'BASE RD',track:'RD',
   status:moving?'ON TIME':frame.elapsed<=convoyStart?'HOLD':'PARKED'},
  {time:utc(eta),destination:'PAD '+pad,track:'AIR',status:landing?'LANDING':'CLEAR'}
 ]}
}
