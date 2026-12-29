// The level crossing between the works and the hall. The crew who guide
// the train, the timetable and the signals are arranged for a car that
// waits here, as the shuttle to the pads does.
import {plan,futureGround} from '../../src/future-plan.mjs'
import {rideState,yardZero} from '../../src/future-ride.mjs'
import {localFrame} from '../../src/future-suspension.mjs'
const {x,y}=plan.stop
export const stationCar={x,y,z:futureGround(x,y),yaw:-Math.PI/2,pitch:0,roll:0}
export const stationSeat=Object.values(localFrame(stationCar)(...plan.car.seats[2]))
// Time runs from the zero of the yard's timetable.
export function atStation(){
 const ride=rideState(plan.car,2)
 ride.advance(yardZero-ride.frame.elapsed)
 const dress=f=>({...f,car:{...f.car,...stationCar},rear:stationSeat,stopped:true})
 return {get frame(){return dress(ride.frame)},advance:dt=>dress(ride.advance(dt))}
}
