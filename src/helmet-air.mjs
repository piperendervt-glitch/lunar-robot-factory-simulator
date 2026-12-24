// The gas inside the helmet of a first-person wearer: breath, the film it
// leaves on the clear shell, and the lint and dust that drift in it. Display
// only. Nothing here is saved, and no supply of the suit depends on it.
// Metres from the midpoint between the eyes, +X right, +Y forward, +Z up.
// Film g/m², vapour g/m³, flow L/s. Assumptions and sources: docs/breath64.md.
import {packRates} from './eva-physics.mjs'

const clip=(x,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x))
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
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

// Lint from the garments and dust carried in on them. They lie on the neck
// ring until a step, a turn or a hard breath raises them, then sink through
// thin gas in lunar gravity.
export const MOTES=130
const RING=-.112 // height of the ledge that they lie on
export const moteCount=grit=>Math.round(42+(MOTES-42)*Math.sqrt(clip(grit)))
export function helmetMotes(rnd=Math.random){
 const pos=new Float32Array(3*MOTES),size=new Float32Array(MOTES),up=new Uint8Array(MOTES)
 const lift=new Float32Array(MOTES),hold=new Float32Array(MOTES),seed=new Float32Array(MOTES)
 for(let k=0;k<MOTES;k++){
  size[k]=30e-6+90e-6*rnd()**2;hold[k]=.06+.8*rnd();seed[k]=20*rnd()
  rest(k)
  // The helmet has only just been closed over a few of them.
  if(k<12){up[k]=1;pos[3*k+1]=.05+.05*rnd();pos[3*k+2]=.08*rnd()-.04}
 }
 function rest(k){
  const a=2*Math.PI*rnd(),r=.6+.35*rnd()
  up[k]=0;lift[k]=0
  pos[3*k]=.115*r*Math.sin(a);pos[3*k+1]=.02+.1*r*Math.cos(a);pos[3*k+2]=RING
 }
 // How fast a mote sinks. Fibres fall slower than grains of the same width.
 const sink=k=>Math.min(.04,.0042*(size[k]/50e-6)**2)
 const air={pos,size,up,stir:0,swirl:0,time:0,count:moteCount(0),jolt(v){air.stir=Math.min(1.4,air.stir+v)},step}
 // spin and nod: rad/s of the head. turn: rad/s of the helmet itself.
 function step(dt,{flow=0,spin=0,nod=0,turn=0,grit=0,film}={}){
  air.time+=dt;air.count=moteCount(grit)
  const move=clip(Math.hypot(spin,nod)/2.5)+.6*clip(Math.abs(turn)/2.5)
  const target=.8*move+.16*clip(Math.max(0,flow)/.9)
  air.stir+=(target-air.stir)*(1-Math.exp(-dt/(target>air.stir?.12:1.2)))
  // Gas lags behind a helmet that turns, and is dragged along by a head.
  air.swirl+=dt*(-clip(turn,-4,4)*4+clip(spin,-4,4)*1.6)
  air.swirl*=Math.exp(-dt/.45)
  air.swirl=clip(air.swirl,-2.5,2.5)
  const {stir,swirl,time}=air,blow=clip(Math.max(0,flow)/.9)
  const n=Math.max(1,Math.ceil(dt/.02)),h=dt/n
  for(let k=0;k<MOTES;k++){
   const i=3*k
   if(!up[k]){
    if(k<air.count&&stir>hold[k]&&rnd()<1-Math.exp(-4*dt*stir)){up[k]=1;lift[k]=.25+.75*stir*(.5+rnd())}
    else continue
   }
   for(let m=0;m<n;m++){
    const x=pos[i],y=pos[i+1],z=pos[i+2],q=seed[k]
    // A slow, divergence-free eddy pattern on two scales.
    const e=.028+.24*stir,t=time*(.7+1.6*stir)
    let vx=e*(Math.sin(31*y+1.3*t+q*.1)+.5*Math.sin(67*z-2.1*t))
    let vy=e*(Math.sin(29*z-1.1*t+q*.1)+.5*Math.sin(71*x+1.7*t))
    let vz=e*(Math.sin(33*x+.9*t+q*.1)+.5*Math.sin(63*y-1.9*t))
    vx-=swirl*y;vy+=swirl*x
    // The fan's gas falls past the face and leaves at the neck.
    vz-=.02+sink(k)-lift[k]
    lift[k]*=Math.exp(-h/.22)
    if(blow&&film){
     // Breath meets the shell and runs outwards along it.
     const [a,b,c]=film.hit,dx=x-a,dy=y-b,dz=z-c,d=Math.hypot(dx,dy,dz)+.004
     const wall=.55*blow*Math.exp(-d/.055)*clip((Math.hypot(...inner([x,y,z]))-.45)/.4)
     vx+=wall*dx/d;vy+=wall*dy/d;vz+=wall*dz/d
    }
    pos[i]+=h*vx;pos[i+1]+=h*vy;pos[i+2]+=h*vz
    const u=inner([pos[i],pos[i+1],pos[i+2]]),r=Math.hypot(...u)
    if(r>.95){
     const f=.95/r,v=SHELL.eye+f*u[2]*SHELL.z
     pos[i]=f*u[0]*SHELL.x;pos[i+1]=f*u[1]*SHELL.y-SHELL.slope*(v-SHELL.eye);pos[i+2]=v
    }
    // The head fills the back of the bubble. What gets caught there is lost
    // from view.
    const hy=pos[i+1]+.075,hz=pos[i+2]+.01,head=Math.hypot(pos[i],hy,hz)
    if(head<.1&&head>0){const f=.1/head;pos[i]*=f;pos[i+1]=hy*f-.075;pos[i+2]=hz*f-.01}
    if(pos[i+2]<RING||Math.hypot(...inner([pos[i],pos[i+1],pos[i+2]]))>.98){rest(k);break}
   }
  }
 }
 return air
}
// Sunlight comes in through the clear front only. The hood behind is opaque.
export function sunlit(p,sun){
 return clip((shellHit(p,sun)[1]+.004)/.02)
}
export {wrap}
