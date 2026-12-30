// The scheduled shuttle on its way down to pad 3. Metres of the base, SI.
// It comes in from the west-south-west, so that the window of the cabin
// has the base ahead with the Earth over it and the Sun behind the viewer.
// The craft stays upright all the way, for its passengers. Thrusters round
// the waist take off the forward speed, the engine below carries the weight.
import {plan,futureGround} from './future-plan.mjs'
import {MOON} from './physics.mjs'

const {cos,sin,PI,max,min}=Math
// North-east quarter of the apron. The cargo lander stands 37 m to the
// south, its tug keeps to the lane south of that, and the terminal is east.
const pad=plan.pads[plan.lander.pad]
export const berth={x:pad.x+24,y:pad.y+36,z:pad.z}
export const flightTime=120
// Still over the berth from this moment on, straight down from there.
export const overhead=100
const L=1500,power=2.2,h0=900,sink=1
const from=250*PI/180,ux=sin(from),uy=cos(from)
const k=(h0-sink*flightTime)/flightTime**2
// The last vertical approach and the damped stroke of the four legs.
// Height is shoe clearance. z is the moving hull datum, which continues
// down until the bridge and hatch floors meet. See docs/arrival96.md.
export const contactSpeed=.4,strokeTime=.6
const stroke=contactSpeed*strokeTime/2,vertical=flightTime-overhead,trim=sink-contactSpeed
export function descentAt(t){
 if(t>=flightTime){
  const u=min(1,(t-flightTime)/strokeTime)
  const fall=contactSpeed*(1-u)**2*(1+2*u)
  const extension=stroke*(1-u)**3*(1+u)
  const support=MOON.g+6*contactSpeed*u*(1-u)/strokeTime
  return {...berth,z:berth.z+extension,height:0,extension,speed:0,fall,push:0,support,brake:0,down:true}
 }
 t=max(0,t)
 const q=max(0,overhead-t),r=flightTime-t
 const s=L*(q/overhead)**power,v=power*L/overhead*(q/overhead)**(power-1),a=power*(power-1)*L/overhead**2*(q/overhead)**(power-2)
 // The correction and its first two derivatives vanish over the berth.
 const u=max(0,(t-overhead)/vertical)
 const height=sink*r+k*r*r-trim*r*u**3
 const fall=sink+2*k*r+trim*u*u*(3-4*u),up=2*k+trim/vertical*6*u*(2*u-1)
 // Specific forces in m/s². Braking comes from the waist thrusters.
 return {x:berth.x+ux*s,y:berth.y+uy*s,z:berth.z+height+stroke,height,extension:stroke,speed:v,fall,
  push:MOON.g+up,support:0,brake:a,down:false}
}
// The way the craft flies, as a unit vector.
export const heading=[-ux,-uy]
export const clearance=t=>{const p=descentAt(t);return p.z-p.extension-futureGround(p.x,p.y)}
