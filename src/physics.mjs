// World layer. Pure functions in SI units (m, kg, s, N, J, W, K) unless a name says otherwise.
// Nothing here knows about the game: no scores, no unlocks, no UI. src/sim.mjs builds the rules on top.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const RAD=Math.PI/180
// Tranquility Base selenographic position. Synodic period sets the day/night cycle.
export const MOON={g:1.624,vEscape:2376,synodic:2551443,lat:.6741*RAD,lon:23.4731*RAD}
export const SOLAR=1361,SIGMA=5.670374e-8,SUN_RADIUS=.2666*RAD,HORIZON=1.2*RAD
// Mare regolith. Bekker constants are the Apollo LRV design soil (Lunar Sourcebook, ch. 9).
export const SOIL={n:1,kc:1400,kphi:820000,c:170,phi:35*RAD,K:.018,rho:1500,albedo:.12,emissivity:.95,
 areal:1.9e5, // J/m²K, single slab fitted to a ~100 K pre-dawn surface
 deep:2}      // W/m² conducted up from the warm subsurface at night
// One game second advances slow processes (sun, heat, energy, chemistry) by WARP mission seconds.
// Rigid-body motion (rovers, rail carriages, dust) is integrated in real seconds.
export const WARP=600
// Process energies, electric J per kg.
export const E_SIEVE=3e4      // size and magnetic beneficiation
export const E_SINTER=1.5e6   // 250 K → 1370 K at 0.9 kJ/kgK, 66 % furnace efficiency
export const E_ASSEMBLE=8e5   // winding, machining and assembly of a printed rover kit
export const E_DEGAS=1e5      // 970 K volatile release with 85 % heat recuperation
export const HE3_YIELD=8.5e-9 // kg He-3 per kg mare regolith: 10 ppb, 85 % released
export const HE3_FUSION=5.85e14 // J/kg from D + He-3 → 18.3 MeV
export const START_HOUR=-Math.acos(Math.sin(12*RAD)/Math.cos(MOON.lat)) // morning, Sun 12° up

// Sun and Earth in local east-north-up axes at mission time tm.
export function sky(tm,h0=START_HOUR){
 const H=h0+2*Math.PI*tm/MOON.synodic,sl=Math.sin(MOON.lat),cl=Math.cos(MOON.lat)
 const x=-Math.sin(H),y=-sl*Math.cos(H),z=cl*Math.cos(H),el=Math.asin(z)
 // Fraction of the solar disc above the local horizon mask.
 const vis=clamp((el-HORIZON)/(2*SUN_RADIUS)+.5)
 // Earth as a Lambert sphere. Phase angle at Earth between the Sun and the Moon.
 const a=Math.acos(clamp(-Math.cos(MOON.lon-H),-1,1))
 const phase=(Math.sin(a)+(Math.PI-a)*Math.cos(a))/Math.PI
 return {x,y,z,el,vis,H,earth:phase}
}
export const EARTH_DIR=[-Math.sin(MOON.lon),-Math.sin(MOON.lat)*Math.cos(MOON.lon),Math.cos(MOON.lat)*Math.cos(MOON.lon)]
export const EARTHSHINE=.162 // W/m² at full Earth: 1361 × 0.434 × (6371/384400)²
// Direct beam on a horizontal surface, W/m².
export const insolation=sun=>SOLAR*sun.vis*Math.max(0,sun.z)
// Radiative balance of the regolith surface, explicit step.
export function heat(T,sun,dt){
 return T+((1-SOIL.albedo)*insolation(sun)+SOIL.deep-SOIL.emissivity*SIGMA*T**4)*dt/SOIL.areal
}
export const equilibrium=q=>(Math.max(q,0)/(SOIL.emissivity*SIGMA))**.25
// Net rejection of a zenith-facing radiator at 330 K, W/m². It absorbs some sunlight
// and sees warm ground and hardware through a 0.15 view factor.
export function radiator(Ts,sun,Tr=330){
 return .9*SIGMA*Tr**4-.1*insolation(sun)-.15*.9*SOIL.emissivity*SIGMA*Ts**4
}
// Heat leak through multilayer insulation that a survival heater replaces, W.
export const heater=(Ts,area=5,Tin=293)=>Math.max(0,.03*SIGMA*area*(Tin**4-Ts**4))
// Two-axis tracking array, kW per m² of cells at 30 % efficiency.
export const panel=sun=>.3*SOLAR*sun.vis/1000

// Rigid wheel on regolith (Bekker sinkage, Janosi-Hanamoto shear). W is the normal load on one wheel.
export function wheel(W,slip,D,b,soil=SOIL){
 const {n,kc,kphi,c,phi,K}=soil,k=kc+b*kphi
 const z=(3*W/((3-n)*k*Math.sqrt(D)))**(2/(2*n+1)),L=Math.sqrt(D*z)
 const j=Math.abs(slip)*L,Hmax=b*L*c+W*Math.tan(phi)
 const H=j<1e-9?0:Math.sign(slip)*Hmax*(1-K/j*(1-Math.exp(-j/K)))
 return {z,L,H,Hmax,Rc:k*z**(n+1)/(n+1)}
}
// Passive earth pressure on a flat blade of the given depth and width, N.
export function blade(depth,width,soil=SOIL){
 const Kp=Math.tan(Math.PI/4+soil.phi/2)**2
 return .5*soil.rho*MOON.g*depth*depth*width*Kp+2*soil.c*depth*width*Math.sqrt(Kp)
}
// Stiffness of a round footing from the Bekker pressure-sinkage line, N/m.
export const footing=(r,soil=SOIL)=>(soil.kc/r+soil.kphi)*Math.PI*r*r
// Rigid body on compression-only springs. Deflection δ = z + a·x + b·y, positive down.
// Returns the settled plane and reactions. ok is false when fewer than three supports stay loaded.
export function settle(supports,W,cx,cy){
 let live=supports.slice(),z=0,a=0,b=0
 for(let pass=0;pass<supports.length+1;pass++){
  if(live.length<3)return {ok:false,z,a,b,forces:[]}
  let k=0,kx=0,ky=0,kxx=0,kxy=0,kyy=0
  for(const s of live){k+=s.k;kx+=s.k*s.x;ky+=s.k*s.y;kxx+=s.k*s.x*s.x;kxy+=s.k*s.x*s.y;kyy+=s.k*s.y*s.y}
  const det=k*(kxx*kyy-kxy*kxy)-kx*(kx*kyy-kxy*ky)+ky*(kx*kxy-kxx*ky)
  if(!(Math.abs(det)>1e-9*k*(kxx+kyy)**2))return {ok:false,z,a,b,forces:[]}
  const r=[W,W*cx,W*cy]
  z=(r[0]*(kxx*kyy-kxy*kxy)-kx*(r[1]*kyy-kxy*r[2])+ky*(r[1]*kxy-kxx*r[2]))/det
  a=(k*(r[1]*kyy-r[2]*kxy)-r[0]*(kx*kyy-kxy*ky)+ky*(kx*r[2]-r[1]*ky))/det
  b=(k*(kxx*r[2]-kxy*r[1])-kx*(kx*r[2]-r[1]*ky)+r[0]*(kx*kxy-kxx*ky))/det
  const next=live.filter(s=>z+a*s.x+b*s.y>=0)
  if(next.length===live.length)return {ok:true,z,a,b,forces:live.map(s=>s.k*(z+a*s.x+b*s.y))}
  live=next
 }
 return {ok:false,z,a,b,forces:[]}
}
// Adhesion-limited point-to-point move along a rail. Returns the new [position, speed].
export function cruise(s,v,goal,vmax,amax,dt){
 const d=goal-s,dir=Math.sign(d)||1,braking=v*v/(2*amax)
 const want=Math.abs(d)<=braking+Math.abs(v)*dt?0:dir*vmax
 v+=clamp(want-v,-amax*dt,amax*dt)
 const next=s+v*dt
 if((goal-next)*dir<=0||Math.abs(goal-next)<.004&&Math.abs(v)<=2*amax*dt)return [goal,0]
 return [next,v]
}
// Kinetic energy to throw a mass off the Moon, J.
export const launch=m=>.5*m*MOON.vEscape**2
