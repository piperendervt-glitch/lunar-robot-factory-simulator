// The builder's flanged wheels cannot steer. A second set at right angles
// hangs on two screw jacks. At a crossing the carriage stops, lowers that
// set onto the other pair of rails and lifts the first one clear. The body
// never yaws. The jacks and both drive motors run on the rail supply.
// CLEAR is the gap under a raised tread. It exceeds the 10 mm flange.
export const CLEAR=.02
const half=Math.PI/2
// a is the travel axis of the wheels on the rail, 0 along X and a quarter
// turn along Y. Values between belong to a jack part way through its stroke.
export function crossDrive(a=0){
 const q=Math.acos(Math.min(1,Math.abs(Math.cos(a))))/half
 const drop=CLEAR*(1-2*q)
 return {q,drop,lift:Math.max(0,-drop)}
}
// J to raise the carriage and its load through the clear height.
export const jackWork=(kg,g)=>kg*g*CLEAR
