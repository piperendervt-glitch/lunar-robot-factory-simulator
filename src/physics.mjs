// World layer. Pure functions in SI units (m, kg, s, N, J, W, K) unless a name says otherwise.
// Nothing here knows about the game: no scores, no unlocks, no UI. src/sim.mjs builds the rules on top.
import {hatchBeam,hatchView} from './hatch.mjs'
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const RAD=Math.PI/180
// Tranquility Base selenographic position. Synodic period sets the day/night cycle.
export const MOON={g:1.624,vEscape:2376,synodic:2551443,lat:.6741*RAD,lon:23.4731*RAD}
export const SOLAR=1361,SIGMA=5.670374e-8,SUN_RADIUS=.2666*RAD,HORIZON=1.2*RAD
// Mare regolith. Bekker constants are the Apollo LRV design soil (Lunar Sourcebook, ch. 9).
export const SOIL={n:1,kc:1400,kphi:820000,c:170,phi:35*RAD,K:.018,rho:1500,albedo:.12,emissivity:.95,
 areal:1.9e5, // J/m²K, single slab fitted to a ~100 K pre-dawn surface
 deep:2}      // W/m² conducted up from the warm subsurface at night
// Process energies, electric J per kg.
export const E_SIEVE=3e4      // size and magnetic beneficiation
export const E_SINTER=1.5e6   // 250 K → 1370 K at 0.9 kJ/kgK, 66 % furnace efficiency
export const E_ASSEMBLE=8e5   // winding, machining and assembly of a printed rover kit
export const E_DEGAS=1e5      // 970 K volatile release with 85 % heat recuperation
export const HE3_YIELD=8.5e-9 // kg He-3 per kg mare regolith: 10 ppb, 85 % released
export const HE3_FUSION=5.85e14 // J/kg from D + He-3 → 18.3 MeV
export const START_HOUR=-Math.acos(Math.sin(12*RAD)/Math.cos(MOON.lat)) // morning, Sun 12° up

// Sun and Earth in local east-north-up axes, tm seconds after landing.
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
// Net heat rejection in W from both one-sided door liners. Rotate the Sun
// into deck axes using the inverse of the settled XYZ attitude in sim.pose.
export function radiator(Ts,sun,Tr=330,{pitch=0,roll=0}={},shade=true){
 const cp=Math.cos(pitch),sp=Math.sin(pitch),cr=Math.cos(roll),sr=Math.sin(roll)
 const {sky,ground}=hatchView(cp*cr)
 const emitted=.9*SIGMA*Tr**4*(sky+ground)
 const absorbed=ground*(.9*SOIL.emissivity*SIGMA*Ts**4+.1*SOIL.albedo*insolation(sun))
 if(!sun.vis)return emitted-absorbed
 const {x=0,y=0,z}=sun,v=z*cr-y*sr
 const {lit,shadow}=hatchBeam(x*cp-v*sp,y*cr+z*sr,x*sp+v*cp)
 return emitted-absorbed-.1*SOLAR*sun.vis*(lit-(shade?shadow:0))
}
// Heat leak through multilayer insulation that a survival heater replaces, W.
export const heater=(Ts,area=5,Tin=293)=>Math.max(0,.03*SIGMA*area*(Tin**4-Ts**4))
// Two-axis tracking array, kW per m² of cells at 30 % efficiency.
export const panel=sun=>.3*SOLAR*sun.vis/1000

// Material references and the assumed packaging/optics are in MODEL.md.
// 25 µm polyimide plus 100 nm aluminium. Heat credit is in equivalent
// furnace input kW, so the electrical energy per kg stays unchanged.
export const MIRROR={area:4,areal:25e-6*1420+1e-7*2700,reflectance:.88,useful:.6,drive:.02}
const laminate=5.486*.394 // UNI-SOLAR PVL-136, gross aperture at STC
export const FILM={area:2.4,areal:7.7/laminate,efficiency:136/(1000*laminate)}
export function filmPower(sun,incidence,dust){
 const clear=dust?.length?dust.reduce((sum,tau)=>sum+Math.exp(-tau),0)/dust.length:1
 return SOLAR*sun.vis*clamp(incidence)*FILM.area*FILM.efficiency*clear/1000
}
// Insulated sintered store. Incident W/m² already includes cosine, sky
// mask and shadow. No deep-soil flux reaches this elevated aperture.
export const BLOCK={mass:120,cp:900,window:.04,face:.04,contact:.08}
export function blockRate(T,beam,transfer){
 return (BLOCK.window*((1-SOIL.albedo)*beam-SOIL.emissivity*SIGMA*T**4)-transfer)/(BLOCK.mass*BLOCK.cp)
}
// Approximate a small diffuse emitter facing a 1 m² receiver. The
// contact path at the seat is independent of the line of sight.
export function blockLink(T,skin,distance,sight,touching){
 const view=clamp(sight)/Math.max(1,Math.PI*distance**2)
 const radiation=SOIL.emissivity*SIGMA*BLOCK.face*view*(T**4-skin**4)
 return radiation+(touching?BLOCK.contact*(T-skin):0)
}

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
// Compression-only Bekker springs. A positive initial gap costs travel before load is taken.
// Newton steps minimise elastic energy minus work. Recheck *all* contacts on unloading:
// a different pad can come back into contact as the body rocks.
export function settle(supports,W,cx,cy){
 let live=supports,z=0,a=0,b=0
 const energy=(z,a,b)=>supports.reduce((e,s)=>e+s.k*Math.max(0,z+a*s.x+b*s.y-(s.gap||0))**2/2,-W*(z+a*cx+b*cy))
 for(let pass=0;pass<40;pass++){
  let k=0,kx=0,ky=0,kxx=0,kxy=0,kyy=0
  const r=[W,W*cx,W*cy]
  for(const s of live){
   k+=s.k;kx+=s.k*s.x;ky+=s.k*s.y;kxx+=s.k*s.x*s.x;kxy+=s.k*s.x*s.y;kyy+=s.k*s.y*s.y
   const f=s.k*(s.gap||0);r[0]+=f;r[1]+=f*s.x;r[2]+=f*s.y
  }
  const determinant=()=>k*(kxx*kyy-kxy*kxy)-kx*(kx*kyy-kxy*ky)+ky*(kx*kxy-kxx*ky)
  let det=determinant(),singular=!(det>1e-12*k*(kxx+kyy)**2)
  if(singular){
   // A high corner can temporarily unload both pads on the other diagonal.
   // Search the free rotation until another pad touches. The diagonal term
   // conditions only this search direction and contributes no contact force.
   if(!pass||overhang(supports,cx,cy))return {ok:false,z,a,b,forces:[]}
   const scale=supports.reduce((v,s)=>v+s.k,0)*1e-4
   k+=scale;kxx+=scale;kyy+=scale
   r[0]+=scale*z;r[1]+=scale*a;r[2]+=scale*b
   det=determinant()
  }
  const dz=(r[0]*(kxx*kyy-kxy*kxy)-kx*(r[1]*kyy-kxy*r[2])+ky*(r[1]*kxy-kxx*r[2]))/det-z
  const da=(k*(r[1]*kyy-r[2]*kxy)-r[0]*(kx*kyy-kxy*ky)+ky*(kx*r[2]-r[1]*ky))/det-a
  const db=(k*(kxx*r[2]-kxy*r[1])-kx*(kx*r[2]-r[1]*ky)+r[0]*(kx*kxy-kxx*ky))/det-b
  let t=1
  if(pass){
   const before=energy(z,a,b)
   while(t>1e-8&&energy(z+t*dz,a+t*da,b+t*db)>before+1e-10)t*=.5
  }
  z+=t*dz;a+=t*da;b+=t*db
  const depth=s=>z+a*s.x+b*s.y-(s.gap||0)
  const next=supports.filter(s=>depth(s)>0)
  if(t===1&&(!singular||Math.max(Math.abs(dz),Math.abs(da),Math.abs(db))<1e-9)
   &&next.length===live.length&&next.every((s,i)=>s===live[i]))
   return {ok:true,z,a,b,forces:supports.map(s=>s.k*Math.max(0,depth(s)))}
  live=next
 }
 return {ok:false,z,a,b,forces:[]}
}
// Outward normal of the most violated convex hull edge (CCW). Stable if no edge is crossed.
export function overhang(points,cx,cy){
 const half=list=>{
  const h=[]
  for(const p of list){
   while(h.length>1){
    const a=h.at(-2),b=h.at(-1)
    if((b.x-a.x)*(p.y-a.y)>(b.y-a.y)*(p.x-a.x))break
    h.pop()
   }
   h.push(p)
  }
  return h.slice(0,-1)
 }
 const sorted=points.slice().sort((p,q)=>p.x-q.x||p.y-q.y)
 const hull=half(sorted).concat(half(sorted.reverse()))
 let pivot=null
 for(let i=0;i<hull.length;i++){
  const p=hull[i],q=hull[(i+1)%hull.length],dx=q.x-p.x,dy=q.y-p.y,L=Math.hypot(dx,dy)
  const nx=dy/L||0,ny=-dx/L||0,d=(cx-p.x)*nx+(cy-p.y)*ny
  if(d>(pivot?.d??1e-9))pivot={x:p.x,y:p.y,z:((p.z||0)+(q.z||0))/2,nx,ny,d}
 }
 return pivot
}
// Body coordinates of the gravity vector divided by g. Coulomb sliding with equal μs and μk.
export function slideSpeed(vx,vy,gx,gy,normal,mu,dt){
 vx+=MOON.g*gx*dt;vy+=MOON.g*gy*dt
 const v=Math.hypot(vx,vy),f=v?Math.max(0,1-MOON.g*mu*Math.max(0,normal)*dt/v):0
 return f?[vx*f,vy*f]:[0,0]
}
// Pivoting about a fixed horizontal axis, with distance and height measured at lift-off.
export function overturn(d,height,inertiaPerKg,angle,omega,dt){
 omega+=MOON.g*(d*Math.cos(angle)+height*Math.sin(angle))/inertiaPerKg*dt
 return [angle+omega*dt,omega]
}
// Carriage tread, flange and half wheelbase match hardware.carriage.
export const RAIL={radius:.08,flange:.09,half:.22}
export function railLimit(traction){
 const {radius:r,flange,half}=RAIL
 const clearance=flange-r
 return {step:Math.min(clearance,r*(1-1/Math.hypot(1,Math.max(0,traction)))),kink:2*Math.atan(clearance/half)}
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

// Invert blade(d,w) = A d² + B d using its coefficients at unit depth.
export function cutDepth(force,width,soil=SOIL){
 if(force<=0)return 0
 const a=blade(1,width,{...soil,c:0}),b=blade(1,width,soil)-a
 return 2*force/(b+Math.sqrt(b*b+4*a*force))
}
// Bekker virgin loading to the maximum wheel pressure, then a Wong-type
// reloading slope linear in that penetration. See MODEL.md for the assumed slope.
export function reloadFactor(pressure,b,D,soil=SOIL){
 const zu=(pressure/(soil.kc/b+soil.kphi))**(1/soil.n)
 return 1+zu/D
}
