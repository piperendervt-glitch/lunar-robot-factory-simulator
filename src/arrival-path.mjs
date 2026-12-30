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
// Along-track speed reaches zero here. Cross-track correction continues.
export const overhead=100
const L=1500,power=2.2,h0=900,sink=1
const from=250*PI/180,ux=sin(from),uy=cos(from)
const k=(h0-sink*flightTime)/flightTime**2
// The last vertical approach and the damped stroke of the four legs.
// Height is shoe clearance. z is the moving hull datum, which continues
// down until the bridge and hatch floors meet. See docs/arrival96.md.
export const contactSpeed=.4,strokeTime=2.6
const stroke=.12,vertical=flightTime-overhead,trim=sink-contactSpeed
// Position and two derivatives. Zero speed and acceleration at joins.
function step(t,start,duration){
 const u=min(1,max(0,(t-start)/duration)),v=1-u
 return [u**3*(10-15*u+6*u*u),30*(u*v)**2/duration,60*u*v*(1-2*u)/duration**2]
}
// Specific force from the four struts. Solve the damped heave mode
// about static compression with the incoming hull speed as initial
// condition. Taper the last millimetres and both derivatives to rest.
function legs(t){
 if(t>=strokeTime)return {extension:0,fall:0,support:MOON.g}
 const w=4.6,k=2.3,b=(k*stroke-contactSpeed)/w,e=Math.exp(-k*t)
 const x=e*(stroke*cos(w*t)+b*sin(w*t))
 const v=e*w*(b*cos(w*t)-stroke*sin(w*t))-k*x
 const a=-2*k*v-(k*k+w*w)*x
 const [f,d,dd]=step(t,strokeTime-1,1)
 return {extension:x*(1-f),fall:x*d-v*(1-f),support:MOON.g+a*(1-f)-2*v*d-x*dd}
}
function motion(t){
 if(t>=flightTime){
  const {extension,fall,support}=legs(t>=flightTime+strokeTime?strokeTime:t-flightTime)
  return {...berth,z:berth.z+extension,height:0,extension,speed:0,fall,push:0,support,brake:0,down:true}
 }
 t=max(0,t)
 const q=max(0,overhead-t),r=flightTime-t
 const s=L*(q/overhead)**power,v=power*L/overhead*(q/overhead)**(power-1),a=power*(power-1)*L/overhead**2*(q/overhead)**(power-2)
 // Trim sideways with the waist jets, arresting the residual drift
 // two seconds before contact. Use ground speed for the cabin display.
 const [x,dx,ddx]=step(t,68,28),[y,dy,ddy]=step(t,96,13),[z,dz,ddz]=step(t,109,9)
 const cross=7*x-8.2*y+1.2*z,side=7*dx-8.2*dy+1.2*dz,jet=7*ddx-8.2*ddy+1.2*ddz
 const u=max(0,(t-overhead)/vertical)
 let height=sink*r+k*r*r-trim*r*u**3
 let fall=sink+2*k*r+trim*u*u*(3-4*u),up=2*k+trim/vertical*6*u*(2*u-1)
 // Two throttle corrections. The height, sink rate and acceleration
 // of each sin^4 pulse all rejoin the approach at both endpoints.
 for(const [start,d,h] of [[102,16,3.2],[115.5,4,.14]])if(t>start&&t<start+d){
  const w=PI/d,phase=(t-start)*w,b=sin(phase)
  height-=h*b**4
  fall+=4*h*w*b**3*cos(phase)
  up-=4*h*w*w*b*b*(3-4*b*b)
 }
 // Specific forces in m/s². Braking comes from the waist thrusters.
 return {x:berth.x+ux*s-uy*cross,y:berth.y+uy*s+ux*cross,z:berth.z+height+stroke,height,extension:stroke,speed:Math.hypot(v,side),fall,
  push:MOON.g+up,support:0,brake:Math.hypot(a,jet),down:false}
}
// Seat vibration follows throttle and ground proximity. The liner on
// rubber mounts rings after contact. No rotation or jitter of the eye.
export function descentAt(t){
 const p=motion(t),age=t-flightTime
 const [close]=step(t,flightTime-30,30)
 p.rumble=p.down?0:min(1,(.30+.70*close)*p.push/1.8)
 p.flex=p.down?(age>=strokeTime?0:-.012*Math.exp(-2.4*age)*sin(6*PI*age)*(1-step(age,1.6,1)[0])):
  p.rumble*(.003*sin(14*PI*age)+.0015*sin(23*PI*age))
 return p
}
// The nominal approach heading, as a unit vector.
export const heading=[-ux,-uy]
export const clearance=t=>{const p=descentAt(t);return p.z-p.extension-futureGround(p.x,p.y)}
