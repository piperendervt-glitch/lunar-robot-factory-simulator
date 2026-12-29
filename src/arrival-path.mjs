// The scheduled shuttle on its way down to pad 3. Metres of the base, SI.
// It comes in from the west-south-west, so that the window of the cabin
// has the base ahead with the Earth over it and the Sun behind the viewer.
import {plan,futureGround} from './future-plan.mjs'
import {MOON} from './physics.mjs'

const {cos,sin,atan2,hypot,PI,max,min}=Math
// North-east quarter of the apron. The cargo lander stands 45 m to the
// south, its tug keeps to the lane south of that, and the terminal is east.
const pad=plan.pads[plan.lander.pad]
export const berth={x:pad.x+30,y:pad.y+45,z:pad.z}
export const flightTime=120
// Still over the berth from this moment on, straight down from there.
export const overhead=100
const L=2400,power=2.5,h0=1100,sink=1
const from=250*PI/180,ux=sin(from),uy=cos(from)
const k=(h0-sink*flightTime)/flightTime**2
// t in seconds from the first picture, at most flightTime.
export function descentAt(t){
 t=max(0,min(flightTime,t))
 const q=max(0,overhead-t),r=flightTime-t
 const s=L*(q/overhead)**power,v=power*L/overhead*(q/overhead)**(power-1),a=power*(power-1)*L/overhead**2*(q/overhead)**(power-2)
 const height=sink*r+k*r*r,fall=t<flightTime?sink+2*k*r:0,up=t<flightTime?2*k:0
 // The engines push along the axis of the craft: brake and hold it up.
 const lean=q?atan2(a,MOON.g+up):0
 return {x:berth.x+ux*s,y:berth.y+uy*s,z:berth.z+height,height,speed:v,fall,
  // Unit vector of the craft's own up. It leans back, away from the pad.
  up:[ux*sin(lean),uy*sin(lean),cos(lean)],lean,push:t<flightTime?hypot(a,MOON.g+up):0,down:t>=flightTime}
}
export const clearance=t=>{const p=descentAt(t);return p.z-futureGround(p.x,p.y)}
