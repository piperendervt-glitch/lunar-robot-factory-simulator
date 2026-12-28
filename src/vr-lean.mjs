// Where the wearer's weight goes, guessed from the headset alone. Lengths
// are metres. The result is in the axes of the stance: to its right, ahead.
import {horizontal} from './vr-gait.mjs'
const zone=(d,from,to)=>{
 const t=Math.min(1,Math.max(0,(Math.abs(d)-from)/(to-from)))
 return Math.sign(d)*t*t*(3-2*t)
}

// Nodding and looking around swing the lenses about the neck, by 8 cm for
// a look to the side. Follow the top of the neck, which those leave alone.
// Tilting the head to a shoulder counts as a move of 25 cm times its sine,
// so 19 degrees shift the weight as far as moving over by 8 cm.
export function neck({x,z,yaw},{x:a,y:b,z:c,w}){
 const tilt=-.25*2*(a*b+w*c)
 return {
  x:x-.075*2*(a*b-w*c)+.08*2*(a*c+w*b)+tilt*Math.cos(yaw),
  z:z-.075*2*(b*c+w*a)+.08*(1-2*(a*a+b*b))-tilt*Math.sin(yaw)
 }
}

// `s` keeps the upright place. It follows a change of posture in 2 s and a
// lean ten times slower, so that coming back up is not a lean the other way.
export function headLean(s,p,{az,yaw,dt}){
 s.x??=p.x;s.z??=p.z
 const dx=p.x-s.x,dz=p.z-s.z,k=1-Math.exp(-dt/(Math.hypot(dx,dz)<.03?2:20))
 s.x+=k*dx;s.z+=k*dz
 const q=horizontal(az,dx,-dz),c=Math.cos(yaw),n=Math.sin(yaw)
 return {right:c*q.x+n*q.y,ahead:c*q.y-n*q.x}
}

// -1 puts the weight on the left boot, 1 on the right. Leaning ahead or back
// chooses the boot in front or behind, once they are apart: `gap` is how
// far the right one is ahead of the left.
export function leanShare({right,ahead},gap){
 const v=zone(right,.03,.08)+zone(ahead,.04,.12)*Math.max(-1,Math.min(1,gap/.2))
 return Math.max(-1,Math.min(1,v))
}
