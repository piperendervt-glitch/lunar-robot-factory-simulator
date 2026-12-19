// World layer. Pure functions in SI units (m, kg, s, N, J, W, K) unless a name says otherwise.
// Nothing here knows about the game: no scores, no unlocks, no UI. src/sim.mjs builds the rules on top.
import {hatchBeam,hatchView} from './hatch.mjs'
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const RAD=Math.PI/180
// Tranquility Base selenographic position. Synodic period sets the day/night cycle.
export const MOON={g:1.624,vEscape:2376,synodic:2551443,lat:.6741*RAD,lon:23.4731*RAD,
 mu:4.9028e12,radius:1737400,distance:384400000}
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

// LR–01. Planar polar dynamics, measured eastwards from the launch meridian.
// v and u are inertial tangential and radial speeds. Pitch is above the local horizon.
export const EARTH={mu:3.9860044e14,radius:6371000,spin:7.292115e-5,rho:1.225,scale:8500}
export const G0=9.80665
export const ROCKET={
 first:{dry:28500,prop:418000,isp:315,thrust:7.75e6},
 upper:{dry:7000,prop:87000,isp:450,thrust:1.25e6},
 main:{isp:342,thrust:110000},belly:{isp:325,thrust:72000},
 payload:9850,fairing:1600,area:Math.PI*2.6**2,cd:.35
}
export const rocketDV=(isp,wet,dry)=>G0*isp*Math.log(wet/dry)
export const circularSpeed=(mu,r)=>Math.sqrt(mu/r)
export const density=h=>EARTH.rho*Math.exp(-Math.max(h,0)/EARTH.scale)
const {first,upper,main,belly}=ROCKET
const flow=stage=>stage.thrust/(G0*stage.isp)
const {PI,sin,cos,sqrt,atan2,hypot}=Math
const tau=2*PI,wrap=x=>x-tau*Math.floor(x/tau)
const pressure=s=>.5*density(s.r-EARTH.radius)*(s.u**2+(s.v-EARTH.spin*s.r)**2)
function forces(s,engine,pitch,area){
 const wind=s.v-EARTH.spin*s.r
 const loss=.5*ROCKET.cd*area*density(s.r-EARTH.radius)*hypot(s.u,wind)/s.m
 const a=engine?engine.thrust/s.m:0
 return {r:s.u,theta:s.v/s.r,u:a*sin(pitch)+(s.v**2-EARTH.mu/s.r)/s.r-loss*s.u,
  v:a*cos(pitch)-s.u*s.v/s.r-loss*wind,m:engine?-flow(engine):0}
}
function increment(s,d,h){
 return {t:s.t+h,r:s.r+h*d.r,theta:s.theta+h*d.theta,u:s.u+h*d.u,v:s.v+h*d.v,m:s.m+h*d.m}
}
// Explicit midpoint integration. Close each step on a staging / cutoff boundary.
function burn(s,end,engine,guide,area,trace){
 while(s.t<end){
  const h=Math.min(.25,end-s.t),pitch=guide(s)
  if(trace)trace.push({...s,pitch,q:pressure(s)})
  const mid=increment(s,forces(s,engine,pitch,area),h/2)
  s=increment(s,forces(mid,engine,guide(mid),area),h)
 }
 return s
}
const referenceTurn=2.74946978662
function ascent(payload,rocket,bias,trace){
 const {first,upper,area}=rocket
 const r=EARTH.radius,m=payload+rocket.fairing+first.dry+first.prop+upper.dry+upper.prop
 const cutoff=first.prop/flow(first),separation=cutoff+1,second=separation+4,fairing=second+26
 const direction=s=>atan2(s.u,s.v-EARTH.spin*s.r)
 const turn=s=>s.t<12?PI/2:direction(s)-bias*RAD*sin(PI*clamp((s.t-12)/10))
 let s=burn({t:0,r,theta:0,u:0,v:EARTH.spin*r,m},cutoff,first,turn,area,trace)
 s=burn(s,separation,null,direction,area,trace)
 s.m-=first.dry
 s=burn(s,second,null,direction,area,trace)
 const start=direction(s)
 // Lighter loads reach orbit earlier. Pitch the upper stage down more
 // quickly so the booster need not turn too low for shell jettison.
 const target=(-10-5*(1-payload/(rocket.tli??ROCKET.payload)))*RAD
 const program=s=>start+(target-start)*(s.t-second)/255
 s=burn(s,fairing,upper,program,area,trace)
 const atSplit=s.m
 s.m-=rocket.fairing
 while(s.v<circularSpeed(EARTH.mu,s.r)&&s.m>payload+upper.dry){
  const until=(circularSpeed(EARTH.mu,s.r)-s.v)*s.m/upper.thrust
  s=burn(s,s.t+Math.min(.25,Math.max(.000001,until)),upper,program,area,trace)
 }
 if(!trace)return s.u
 trace.push({...s,pitch:program(s),q:pressure(s)})
 const maxq=trace.reduce((a,b)=>a.q>b.q?a:b)
 const booster=rocketDV(first.isp,m,m-first.prop)
 const insertion=rocketDV(upper.isp,m-first.prop-first.dry,atSplit)+rocketDV(upper.isp,atSplit-rocket.fairing,s.m)
 return {m,cutoff,separation,second,fairing,maxq,park:s,trace,booster,insertion,bias}
}

// Standard two-body anomalies. a is the positive magnitude for both conics.
const inverseMeanMotion=(mu,a)=>sqrt(a**3/mu)
function conic(mu,a,e,peri,t0,hyper=false){
 const sign=hyper?-1:1,n=1/inverseMeanMotion(mu,a),p=sign*a*(1-e*e),h=sqrt(mu*p)
 const C=hyper?Math.cosh:cos,S=hyper?Math.sinh:sin
 const anomaly=r=>(hyper?Math.acosh:Math.acos)((1-sign*r/a)/e)
 const elapsed=E=>sign*(E-e*S(E))/n
 const angle=E=>atan2(sqrt(p/a)*S(E),sign*(C(E)-e))
 function state(t){
  const M=n*(t-t0)
  let E=hyper?Math.asinh(M/e):e>.8?Math.cbrt(6*M):M
  for(let k=0;k<12;k++)E-=(E-e*S(E)-sign*M)/(1-e*C(E))
  const r=a*sign*(1-e*C(E)),f=angle(E)
  return {t,r,theta:peri+f,u:mu*e*sin(f)/h,v:h/r}
 }
 return {a,e,h,anomaly,elapsed,angle,state}
}
function solve(lo,hi,residual){
 const sign=Math.sign(residual(lo))
 for(let i=0;i<34;i++){
  const mid=(lo+hi)/2
  if(Math.sign(residual(mid))===sign)lo=mid
  else hi=mid
 }
 return (lo+hi)/2
}
const lunarRate=sqrt((EARTH.mu+MOON.mu)/MOON.distance**3)
const capture=MOON.radius+100000
function transfer(park,trace,{upper,area}){
 // Restart in sunlight after a coast. Target specific energy, not just a speedometer reading.
 const mu=EARTH.mu,a=255e6,tli=park.t+3100
 const start={...park,t:tli,theta:park.theta+3100*park.v/park.r}
 const inject=(duration,out)=>burn(start,tli+duration,upper,s=>atan2(s.u,s.v),area,out)
 const duration=solve(45,90,d=>{
  const {r,u,v}=inject(d)
  return (u*u+v*v)/2-mu/r+mu/(2*a)
 })
 const end=inject(duration,trace),{r,u,v,theta,t}=end
 trace.push({...end,pitch:atan2(u,v)})
 const e=sqrt(1-(r*v)**2/(mu*a)),tmp=conic(mu,a,e,0,0),E=tmp.anomaly(r)
 const outgoing=conic(mu,a,e,theta-tmp.angle(E),t-tmp.elapsed(E))
 // At the sphere of influence, choose the Moon's lead angle to obtain the
 // target perilune angular momentum. Subtract the moving Moon's velocity.
 const D=MOON.distance,R=D*(MOON.mu/mu)**.4
 function crossing(radius){
  const dt=tmp.elapsed(tmp.anomaly(radius))-tmp.elapsed(E),s=outgoing.state(t+dt)
  const lead=Math.acos(clamp((radius**2+D**2-R**2)/(2*radius*D),-1,1))
  const x=radius-D*cos(lead),y=D*sin(lead)
  const vx=s.u-D*lunarRate*sin(lead),vy=s.v-D*lunarRate*cos(lead)
  const excess=vx*vx+vy*vy-2*MOON.mu/R
  return {error:x*vy-y*vx-sqrt(capture*(2*MOON.mu+capture*excess)),
   excess,beta:s.theta-lead,t:s.t,angle:s.theta+atan2(y,x)}
 }
 const patch=crossing(solve(D-R,D-1e6,r=>crossing(r).error))
 const b=MOON.mu/patch.excess,k=1+capture/b,hyper=conic(MOON.mu,b,k,0,0,true)
 const H=hyper.anomaly(R),loi=patch.t+hyper.elapsed(H)
 const incoming=conic(MOON.mu,b,k,patch.angle+hyper.angle(H),loi,true)
 const moonAngle=t=>patch.beta+(t-patch.t)*lunarRate
 return {tli,end,patch,loi,outgoing,incoming,moonAngle}
}

// Constant-radius retrofire. The axial engine supplies both the specified
// tangential deceleration and the radial force needed to hold that radius.
function retro(s,vEnd){
 const decel=8,duration=(s.v-vEnd)/decel
 return {duration,state(dt){
  const v=s.v-decel*dt,radial=(MOON.mu/s.r-v*v)/s.r
  return {r:s.r,u:0,v,theta:s.theta+(s.v+v)*dt/(2*s.r),
   pitch:atan2(radial,-decel),acc:hypot(decel,radial)}
 }}
}
export const TERMINAL={height:8.6,duration:3.85}
export function terminal(t){
 const {height,duration}=TERMINAL,x=clamp(1-t/duration)
 return {altitude:height*x*x,speed:2*height*x/duration,acc:x?MOON.g+2*height/duration**2:0}
}
// Inverse guidance for the four belly jets. Specify radius and angular speed,
// differentiate in polar coordinates, then check required thrust and propellant.
function braking(peri){
 const duration=360,omega=peri.v/peri.r-lunarRate
 const D=peri.r-MOON.radius-TERMINAL.height,B=duration*terminal(0).speed
 return {duration,state(dt){
  const x=dt/duration,c=5*D-B,d=4*D-B
  const r=peri.r-c*x**4+d*x**5,u=(-4*c*x**3+5*d*x**4)/duration
  const w=lunarRate+omega*(1-(8*x-x**8)/7)
  const theta=peri.theta+lunarRate*dt+omega*duration*(x-(4*x*x-x**9/9)/7)
  const radial=(-12*c*x**2+20*d*x**3)/duration**2+MOON.mu/r**2-r*w*w
  const east=2*u*w-r*omega*8*(1-x**7)/(7*duration)
  return {r,u,v:w*r,theta,pitch:atan2(-east,radial),acc:hypot(east,radial)}
 }}
}
// Integrate the required impulse backwards from the manifest, including the
// closing seconds of vertical translation. Record worst thrust, not mean thrust.
function sizeBurn(segment,engine,finalMass){
 const n=Math.ceil(segment.duration*10),dt=segment.duration/n
 let dv=0,peak=0
 for(let i=n;i>0;i--){
  const {acc}=segment.state((i-.5)*dt)
  dv+=acc*dt
  peak=Math.max(peak,acc*finalMass*Math.exp(dv/(engine.isp*G0)))
 }
 return {dv,peak,mass:finalMass*Math.exp(dv/(engine.isp*G0))}
}
function lunarFlight(path,landed){
 const {loi,incoming,moonAngle}=path,mu=MOON.mu,v=circularSpeed(mu,capture),w=v/capture
 const insertion=retro(incoming.state(loi),v),orbit=loi+insertion.duration
 const atOrbit=insertion.state(insertion.duration)
 const low=MOON.radius+15000,a=(capture+low)/2,e=1-low/a
 const departure=retro(atOrbit,sqrt(mu*(2/capture-1/a)))
 const apo=departure.state(departure.duration),coast=PI*inverseMeanMotion(mu,a)
 const ellipse=conic(mu,a,e,apo.theta+PI,coast)
 const brake=braking(ellipse.state(coast))
 // Choose the parking arc which brings the vehicle to the game's site longitude.
 const end=orbit+departure.duration+coast+brake.duration
 const wait=wrap(moonAngle(end)+PI+MOON.lon-brake.state(brake.duration).theta)/(w-lunarRate)
 const deorbit=orbit+wait,fall=deorbit+departure.duration,ignition=fall+coast
 const handoff=ignition+brake.duration,touchdown=handoff+TERMINAL.duration
 const vertical=sizeBurn({duration:TERMINAL.duration,state:terminal},belly,landed)
 const descent=sizeBurn(brake,belly,vertical.mass)
 const doi=sizeBurn(departure,main,descent.mass)
 const captureBurn=sizeBurn(insertion,main,doi.mass)
 const rotate=s=>({...s,theta:s.theta+w*wait})
 function lunar(t){
  if(t<orbit)return {...insertion.state(t-loi),engine:'main'}
  if(t<deorbit)return {...atOrbit,theta:atOrbit.theta+w*(t-orbit),acc:0}
  if(t<fall)return {...rotate(departure.state(t-deorbit)),engine:'main'}
  if(t<ignition)return rotate(ellipse.state(t-fall))
  return {...rotate(brake.state(Math.min(brake.duration,t-ignition))),engine:'belly'}
 }
 return {orbit,deorbit,fall,ignition,handoff,touchdown,lunar,vertical,descent,doi,captureBurn}
}
function fly(landed,rocket,wet,bias){
 const {upper}=rocket
 const up=ascent(wet,rocket,bias,[])
 const path=transfer(up.park,up.trace,rocket)
 const down=lunarFlight(path,landed)
 const dv={ascent:up.booster+up.insertion,tli:rocketDV(upper.isp,up.park.m,path.end.m),
  reserve:rocketDV(upper.isp,path.end.m,wet+upper.dry),
  capture:down.captureBurn.dv,descent:down.doi.dv+down.descent.dv+down.vertical.dv}
 return {...up,...path,...down,dv,rocket,wet,landed}
}
export function mission(landed=4200){
 return fly(landed,ROCKET,ROCKET.payload,referenceTurn)
}

// Supply launches use the same acceleration history as the reference flight.
// Scale stage masses, thrust and effective drag area together. Solve for the
// wet payload that still leaves the reference upper-stage Δv in reserve.
const {dv:supplyDV,fairing,second,doi,descent,vertical,touchdown,lunar,captureBurn,
 incoming,loi,moonAngle,end:tliEnd}=mission()
const launchBudget=supplyDV.ascent+supplyDV.tli+supplyDV.reserve
const axialFraction=Math.exp(-(supplyDV.capture+doi.dv)/(G0*main.isp))
const bellyFraction=Math.exp(-(descent.dv+vertical.dv)/(G0*belly.isp))
function supplyVehicle(booster){
 const k=booster/(first.dry+first.prop),shell=k*ROCKET.fairing
 const beforeSplit=k*flow(upper)*(fairing-second)
 const tli=solve(0,k*upper.prop,payload=>{
  const restartable=k*(upper.dry+upper.prop)+shell+payload
  const ignition=booster+restartable,split=restartable-beforeSplit
  return rocketDV(first.isp,ignition,ignition-k*first.prop)
   +rocketDV(upper.isp,restartable,split)+rocketDV(upper.isp,split-shell,k*upper.dry+payload)
   -launchBudget
 })
 // Spend trim propellant before capture. The axial and belly engines
 // have different exhaust velocities, so apply the mass ratios in turn.
 const trim=.004*tli
 const landed=(tli-trim)*axialFraction*bellyFraction
 const dry=60+.2*tli,ratio=booster/70000
 return {booster,tli,trim,landed,dry,prop:tli-landed,cargo:landed-dry,
  volume:1.5*ratio,scale:Math.cbrt(ratio),flight:Math.ceil(touchdown*30)/30}
}
export const SUPPLY={small:supplyVehicle(70000),medium:supplyVehicle(150000),large:supplyVehicle(320000)}

// The first lander keeps its own tanks, engines and shell envelope.
// Scale the launch stages as for supply flights. The original launcher
// remains available for payloads above the large-class limit.
const heavy={booster:first.dry+first.prop,tli:ROCKET.payload}
export const FIRST_ROCKETS=Object.fromEntries(Object.entries({...SUPPLY,heavy}).map(([tier,{booster,tli}])=>{
 const k=booster/heavy.booster
 const stage=s=>({dry:k*s.dry,prop:k*s.prop,thrust:k*s.thrust,isp:s.isp})
 return [tier,{booster,tli,first:stage(first),upper:stage(upper),area:k*ROCKET.area,
  fairing:k*ROCKET.fairing,scale:Math.cbrt(k)}]
}))

// Late targeting burn, 50 minutes before the lander's nominal insertion.
// Keep the incoming radial velocity. Rotate the transverse velocity into
// the plane through the burn point, lunar centre and rotating target.
const correction=incoming.state(loi-3000)
export function impactOrbit(tier,x,y){
 const {mu,radius:R}=MOON,{r,u,v,t,theta}=correction
 const lat=MOON.lat+y/R,lon=MOON.lon+x/(R*cos(MOON.lat))
 let time=loi,dv,angle,speed
 for(let i=0;i<8;i++){
  const d=moonAngle(time)+PI+lon-theta
  const east=cos(lat)*sin(d),north=sin(lat)
  const c=cos(lat)*cos(d),s=hypot(east,north) // cosine and sine of transfer angle
  // Binet's equation at the surface gives a quadratic for h > 0.
  const A=1/R-c/r,B=u*s,h=(sqrt(B*B+4*A*mu*(1-c))-B)/(2*A)
  const vt=h/r,excess=u*u+vt*vt-2*mu/r
  dv=hypot(vt*east/s-v,vt*north/s)
  const a=mu/excess,arc=conic(mu,a,sqrt(1+h*h/(mu*a)),0,0,true)
  time=t+arc.elapsed(arc.anomaly(r))-arc.elapsed(arc.anomaly(R))
  // The target moves east. Resolve the incoming velocity in its frame.
  const horiz=hypot(h/R*sin(d)/s-lunarRate*R*cos(lat),h/R*north*cos(d)/s)
  const down=sqrt(excess+2*mu/R-(h/R)**2)
  angle=atan2(down,horiz);speed=hypot(down,horiz)
 }
 // The reserve is measured before lander separation. Assume venting
 // proportional to tank area, 0.35% of the reference load per day.
 const {upper:stage,tli,scale}=FIRST_ROCKETS[tier],ve=G0*stage.isp
 const reserve=(stage.dry+tli)*Math.expm1(supplyDV.reserve/ve)
 const loss=.0035*upper.prop*scale**2*(t-tliEnd.t)/86400
 const available=Math.max(0,reserve-loss),wet=stage.dry+available
 const required=-wet*Math.expm1(-dv/ve)
 return {dv,required,available,mass:required<=available?wet-required:null,speed,angle,time}
}

// Solve the gravity turn by secant iteration for zero radial velocity
// when the upper stage reaches circular speed. Skip recording trial arcs.
function guidance(wet,rocket,bias){
 let previous=bias,radial=ascent(wet,rocket,previous)
 if(Math.abs(radial)<1e-6)return previous
 bias+=.1
 for(let i=0;i<8;i++){
  const v=ascent(wet,rocket,bias)
  if(Math.abs(v)<1e-6)return bias
  const next=bias-v*(bias-previous)/(v-radial)
  previous=bias;radial=v;bias=next
 }
 return bias
}
const beforeCapture=captureBurn.mass/ROCKET.payload
export function firstMission(tier,landed){
 const rocket=Object.hasOwn(FIRST_ROCKETS,tier)&&FIRST_ROCKETS[tier]
 if(!rocket||!Number.isFinite(landed)||landed<=0)return {valid:false}
 // The nominal mass ratios also give a useful estimate for an overload
 // whose ascent would run out of propellant before reaching the Moon.
 const ratio=landed/4200
 let wet=ROCKET.payload*ratio,bias=referenceTurn
 if(wet>rocket.tli){
  const scaled=b=>({...b,mass:b.mass*ratio,peak:b.peak*ratio})
  return {tier,landed,wet,trim:wet*(1-beforeCapture),valid:false,
   captureBurn:scaled(captureBurn),doi:scaled(doi),descent:scaled(descent),vertical:scaled(vertical)}
 }
 // The exact lunar arrival speed depends weakly on the parking orbit,
 // hence on the wet mass itself. Iterate to sub-gram agreement.
 let f,required
 for(let i=0;i<4;i++){
  bias=guidance(wet,rocket,bias)
  f=fly(landed,rocket,wet,bias)
  required=f.captureBurn.mass/beforeCapture
  if(Math.abs(required-wet)<1e-6)break
  wet=required
 }
 const split=flightState(f,f.fairing)
 const valid=Math.abs(required-f.wet)<1e-6&&f.wet<=rocket.tli&&
  rocket.first.thrust>f.m*G0&&split.altitude>100000&&split.q<50&&
  Math.abs(f.park.u)<.01&&Math.abs(f.park.v-circularSpeed(EARTH.mu,f.park.r))<.01&&
  f.dv.reserve>=supplyDV.reserve-1e-5&&Number.isFinite(f.touchdown)&&
  Math.max(f.captureBurn.peak,f.doi.peak)<=main.thrust&&Math.max(f.descent.peak,f.vertical.peak)<=belly.thrust
 return {...f,tier,trim:f.wet-f.captureBurn.mass,valid}
}
// Height above the site's local surface during final braking and touchdown.
export function supplyHeight(left){
 if(left<=TERMINAL.duration)return terminal(TERMINAL.duration-left).altitude
 return lunar(touchdown-left).r-MOON.radius
}

function sample(trace,t){
 let a=0,b=trace.length-1
 while(b-a>1){
  const i=(a+b)>>1
  if(trace[i].t<=t)a=i
  else b=i
 }
 const left=trace[a],right=trace[b],mix=clamp((t-left.t)/(right.t-left.t))
 const s={t}
 for(const k of ['r','u','v','theta','pitch','q'])s[k]=left[k]+mix*(right[k]-left[k])
 return s
}
const ease=x=>clamp(x)**2*(3-2*clamp(x))
const slew=(a,b,x)=>a+(wrap(b-a+PI)-PI)*ease(x)
// Cartesian positions use the launch meridian as +X and the orbit pole as +Z.
// Track one physical spacecraft, changing reference body at the sphere crossing.
export function flightState(f,t){
 const {park,tli,end,patch,loi,orbit,deorbit,fall,ignition,handoff,rocket:{first,upper}}=f
 const lunar=t>=patch.t
 let s,engine=0
 if(t<park.t){
  s=sample(f.trace,Math.max(0,t))
  if(t>=0&&t<f.cutoff)engine=1
  if(t>=f.second)engine=2
 }else if(t<tli){
  const dt=t-park.t
  s={...park,theta:park.theta+park.v*dt/park.r,pitch:sample(f.trace,park.t).pitch*(1-ease(dt/20))}
 }else if(t<end.t){
  s=sample(f.trace,t)
  engine=2
 }else if(!lunar)s=f.outgoing.state(t)
 else if(t<loi)s=f.incoming.state(t)
 else{
  s=f.lunar(t)
  engine=s.engine||0
  if(t>=orbit&&t<deorbit)s.pitch=PI
  if(t>=fall&&t<ignition)s.pitch=slew(f.lunar(deorbit).pitch,f.lunar(ignition).pitch,(t-fall)/(ignition-fall))
 }
 // RCS slew to a cruise attitude after clearing the adapter, then to retrofire.
 let axis=s.theta+PI/2-s.pitch
 if(t>=end.t&&t<loi){
  const initial=end.theta+PI/2-atan2(end.u,end.v)
  const cruise=slew(initial,4.85,(t-end.t-60)/1800)
  const at=f.lunar(loi)
  axis=slew(cruise,at.theta+PI/2-at.pitch,(t-loi+5400)/5400)
 }
 const beta=f.moonAngle(t),mx=MOON.distance*cos(beta),my=MOON.distance*sin(beta)
 const x=s.r*cos(s.theta)+(lunar?mx:0),y=s.r*sin(s.theta)+(lunar?my:0)
 const altitude=s.r-(lunar?MOON:EARTH).radius
 const groundSpeed=t<f.fairing||t>=ignition
 const reference=groundSpeed?s.r*(lunar?lunarRate:EARTH.spin):0
 // Short local relative flights. Retrorockets on the empty booster / service
 // stage, opposed fairing pushers. Debris stops being tracked out of shot.
 const dt=clamp(t-f.second,0,10),df=clamp(t-f.fairing,0,10)
 const firstGap=2*Math.max(0,t-f.separation)+.5*upper.thrust/(f.m-first.prop-first.dry)*dt*dt
 const fairingGap=5*df,fairingLag=.5*upper.thrust/(upper.dry+f.wet+upper.prop-flow(upper)*(f.fairing-f.second))*df*df-5*df
 const upperGap=1.2*Math.max(0,t-end.t-2)
 return {time:t,body:lunar?'moon':'earth',altitude,speed:hypot(s.u,s.v-reference),groundSpeed,
  q:s.q||0,axis,engine,theta:s.theta,earth:[-x,-y],moon:[mx-x,my-y],
  sun:f.moonAngle(f.touchdown)+PI+MOON.lon-START_HOUR,
  firstGap,fairingGap,fairingLag,upperGap,
  downrange:t<ignition?0:(s.theta-f.lunar(handoff).theta+(handoff-t)*lunarRate)*MOON.radius}
}
