// Breath and the film it leaves on the clear shell. Display only.
// Nothing here is saved, and no supply of the suit depends on it.
// Metres from the midpoint between the eyes, +X right, +Y forward, +Z up.
// Film g/m², vapour g/m³, flow L/s. Assumptions and sources: docs/breath64.md.
import {packRates} from './eva-physics.mjs'

const clip=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
export const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
// The clear shell, as drawn from outside in suit-helmet.mjs.
export const SHELL={x:.127,y:.146,z:.165,slope:.22,eye:.009}
export const shellPoint=(az,el,k=1)=>{
 const z=k*SHELL.z*Math.sin(el)
 return [k*SHELL.x*Math.cos(el)*Math.sin(az),k*SHELL.y*Math.cos(el)*Math.cos(az)-SHELL.slope*z,SHELL.eye+z]
}
const inner=([x,y,z])=>{const h=z-SHELL.eye;return [x/SHELL.x,(y+SHELL.slope*h)/SHELL.y,h/SHELL.z]}
// Where a straight line from inside the helmet meets the shell.
export function shellHit(p,d){
 const a=inner(p),b=inner([p[0]+d[0],p[1]+d[1],p[2]+d[2]]).map((v,i)=>v-a[i])
 const A=b[0]**2+b[1]**2+b[2]**2,B=a[0]*b[0]+a[1]*b[1]+a[2]*b[2],C=a[0]**2+a[1]**2+a[2]**2-1
 const t=(-B+Math.sqrt(Math.max(0,B*B-A*C)))/A
 return p.map((v,i)=>v+t*d[i])
}

// Breathing without a microphone. A body turns 25 L of gas over for every
// litre of oxygen it uses, and the pack already knows how much that is.
export const PACE={rest:14,walk:22,work:25}
export const ventilation=activity=>25*packRates(activity).oxygen*1000/60/1.429 // L/min
export function breathing(rnd=Math.random){
 let volume=ventilation('rest'),pace=PACE.rest,phase=.5,vary=1
 return (dt,activity='rest')=>{
  // The chest follows the legs late, and calms down later still.
  const goal=ventilation(activity),tau=goal>volume?25:45,k=1-Math.exp(-dt/tau)
  volume+=(goal-volume)*k;pace+=(PACE[activity]-pace)*k
  phase+=dt*pace/60
  if(phase>=1){phase%=1;vary=.88+.24*rnd()}
  // In for 38 % of the cycle, out for 50 %, then a short rest.
  const tidal=vary*volume/pace,period=60/pace
  if(phase<.38)return -tidal*Math.PI/2/(.38*period)*Math.sin(Math.PI*phase/.38)
  if(phase<.88)return tidal*Math.PI/2/(.5*period)*Math.sin(Math.PI*(phase-.38)/.5)
  return 0
 }
}

// The film. Exhaled gas is saturated at 34 °C. A jet from the mouth reaches
// the shell a hand's breadth away and spreads there. Water settles wherever
// the gas at the shell holds more than the shell's temperature allows, and
// leaves again into the drier gas that the suit's fan sends past it. The
// shell is coated against fog: a thicker film runs together and stays clear.
export const FILM={nu:48,nv:36,az:1.9,low:-1.4,high:1.25}
const breathVapour=37.6,shellVapour=21.8,supplyVapour=9.4 // 34, 24 and 10 °C
const thickest=1.2,fan=170/60,volume=7 // L/s (6 cubic feet a minute) and L
export function visorFilm(){
 const {nu,nv,az,low,high}=FILM,mass=new Float32Array(nu*nv),points=[]
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++)points.push(...shellPoint(az*(2*i/(nu-1)-1),low+(high-low)*j/(nv-1)))
 const at=Float32Array.from(points)
 const film={mass,vapour:supplyVapour+1.5,hit:[0,.14,-.05],step}
 // yaw and pitch of the head, as seen from the helmet, which stays with the torso.
 function step(dt,flow=0,yaw=0,pitch=0){
  const out=Math.max(0,flow)
  film.vapour+=dt*(fan*(supplyVapour-film.vapour)+out*(breathVapour-film.vapour))/volume
  const c=Math.cos(pitch),s=Math.sin(pitch),a=Math.cos(yaw),b=Math.sin(yaw)
  const turn=([x,y,z])=>{const f=y*c-z*s;return [x*a-f*b,x*b+f*a,y*s+z*c]}
  const mouth=turn([0,.012,-.062]),jet=turn([0,.998,-.06])
  const hit=film.hit=shellHit(mouth,jet)
  const strength=clip(out/.7),spread=(.034+.04*strength)**2,reach=.6*(1-Math.exp(-3*strength))
  // The fan blows along the shell, so half of the gas there is fresh.
  const past=(film.vapour+supplyVapour)/2
  for(let k=0;k<mass.length;k++){
   const dx=at[3*k]-hit[0],dy=at[3*k+1]-hit[1],dz=at[3*k+2]-hit[2]
   const near=out?Math.exp(-(dx*dx+dy*dy+dz*dz)/spread):0
   if(!near&&!mass[k])continue
   const gas=past+(breathVapour-past)*reach*near
   // The fan's gas comes down from the brow, so the top clears first.
   const carry=.04*(1+.6*clip(.5+at[3*k+2]/.2)+strength*near)
   mass[k]=clip(mass[k]+dt*carry*(gas-shellVapour),0,thickest)
  }
 }
 return film
}
// Share of the light that a film scatters.
export const haze=g=>.85*(1-Math.exp(-g/.42))
