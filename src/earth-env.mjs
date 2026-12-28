// Weather and ground of the Earth test yard. Everything here is a pure
// function of its arguments: the same settings always give the same day.
// Sources and assumptions are listed in docs/earth90.md.
import {MOON,SOIL as REGOLITH} from './physics.mjs'
const RAD=Math.PI/180
export const G0=9.80665
// WGS 84 gravity on the ellipsoid, less the free-air change with height.
export function gravity(latitude,altitude=0){
 const s=Math.sin(latitude*RAD)**2
 return 9.7803253359*(1+.00193185265241*s)/Math.sqrt(1-.00669437999013*s)-3.086e-6*altitude
}
// International Standard Atmosphere, Pa at a height in m.
export const pressure=altitude=>101325*(1-2.25577e-5*altitude)**5.25588
// Tetens, Pa over water at °C.
export const saturation=c=>610.78*Math.exp(17.27*c/(c+237.3))
// Moist air as two gases, kg/m³.
export function airDensity({pressure:p,temperature:c,humidity}){
 const T=c+273.15,v=humidity*saturation(c)
 return (p-v)/(287.058*T)+v/(461.495*T)
}
// Unit vector to the Sun: x east, y north, z up. The hour is solar time.
export function sunDirection({day,hour,latitude}){
 const d=-23.44*RAD*Math.cos(2*Math.PI*(day+10)/365.25),h=(hour-12)*15*RAD,l=latitude*RAD
 return [-Math.sin(h)*Math.cos(d),Math.sin(d)*Math.cos(l)-Math.cos(d)*Math.sin(l)*Math.cos(h),
  Math.sin(d)*Math.sin(l)+Math.cos(d)*Math.cos(l)*Math.cos(h)]
}
// Haurwitz clear sky, W/m² on level ground, dimmed after Kasten and Czeplak.
export const clearSky=up=>up>0?1098*up*Math.exp(-.059/up):0
export const cloudFactor=cover=>1-.75*cover**3.4
export const irradiance=(up,cover)=>clearSky(up)*cloudFactor(cover)
// Warmest two hours after noon.
export const temperatureAt=(hour,mean,swing)=>mean+swing/2*Math.cos((hour-14)*15*RAD)
// Mean wind is stated at 10 m, as in a forecast. Near the ground it is slower.
export const ROUGH=.01
export const windAt=(speed,z)=>z<=ROUGH?0:speed*Math.log(z/ROUGH)/Math.log(10/ROUGH)
// Gusts: a fixed sum of waves of 2 to 40 s with a standard deviation of 1.
const waves=Array.from({length:12},(_,i)=>{
 const f=1/40*(20**(i/11)),a=Math.sqrt(f/(1+20*f)**(5/3))
 return {f,a,p:(i*2.399963+1.3)%(2*Math.PI)}
})
const norm=1/Math.sqrt(waves.reduce((s,w)=>s+w.a*w.a/2,0))
const wave=(t,shift)=>norm*waves.reduce((s,w)=>s+w.a*Math.sin(2*Math.PI*w.f*t+w.p*(1+shift)),0)
// Wind vector at height z. `from` is the compass direction it blows from.
export function windVector({wind:speed,from,gust},z,t){
 const mean=windAt(speed,z)
 const along=mean+gust*speed/Math.log(10/ROUGH)*wave(t,0),side=.5*gust*speed/Math.log(10/ROUGH)*wave(t,1.7)
 const x=-Math.sin(from*RAD),y=-Math.cos(from*RAD),n=z<=ROUGH?0:1
 return [n*(along*x-side*y),n*(along*y+side*x),0]
}

// Bekker, Mohr-Coulomb and Janosi-Hanamoto values in SI units.
// A soil given at two water contents is interpolated between them, in the
// logarithm for the moduli and cohesion, and held outside them.
const row=(n,kc,kphi,c,phi,K)=>({n,kc:kc*1e3,kphi:kphi*1e3,c:c*1e3,phi:phi*RAD,K})
const tables={
 sand:[[0,row(1.1,.99,1528.43,1.04,28,.01)]],
 loam:[[15,row(.7,5.27,1515.04,1.72,29,.01)],[22,row(.2,2.56,43.12,1.38,38,.01)]],
 clay:[[25,row(.13,12.7,1555.95,68.95,34,.006)],[40,row(.11,1.84,103.27,20.69,6,.006)]]
}
export const SNOW=row(1.6,4.37,196.72,1.03,19.7,.025)
export function soil(name,moisture=0){
 const rows=tables[name]
 if(rows.length===1)return rows[0][1]
 const [[a,p],[b,q]]=rows,t=Math.min(1,Math.max(0,(moisture-a)/(b-a)))
 const mix=(u,v)=>u+(v-u)*t,power=(u,v)=>u**(1-t)*v**t
 return {n:mix(p.n,q.n),kc:power(p.kc,q.kc),kphi:power(p.kphi,q.kphi),c:power(p.c,q.c),phi:mix(p.phi,q.phi),K:mix(p.K,q.K)}
}
// Firm surfaces: rubber friction dry and wet, and rolling resistance.
export const firm={
 concrete:{mu:.75,wet:.6,roll:.015},
 gravel:{mu:.6,wet:.55,roll:.03},
 grass:{mu:.45,wet:.3,roll:.06},
 timber:{mu:.6,wet:.4,roll:.015}
}
// The rubber itself against soil, which limits a hard, dry clay.
export const RUBBER={mu:.7,wet:.45}
export const moistureRange={sand:[0,0],loam:[15,22],clay:[25,40]}

export const weathers={
 clear:{cover:.15,rain:0,wind:2,gust:.8,humidity:.5,mean:18,swing:9,wet:0,snow:0},
 cloud:{cover:.95,rain:0,wind:3,gust:.9,humidity:.7,mean:15,swing:4,wet:.2,snow:0},
 rain:{cover:1,rain:12,wind:5,gust:1,humidity:.95,mean:13,swing:3,wet:.8,snow:0},
 gale:{cover:.7,rain:0,wind:17,gust:1.3,humidity:.55,mean:14,swing:5,wet:.1,snow:0},
 snow:{cover:1,rain:0,wind:2,gust:.8,humidity:.9,mean:-3,swing:3,wet:.3,snow:.04}
}
export const environment=(name='clear',change={})=>({place:'earth',weather:name,...weathers[name],from:300,latitude:36,altitude:0,day:120,hour:10,...change})
// The same yard on the Moon: its weight, its powder and no air at all.
export const moonlike=e=>({...e,place:'moon',cover:0,rain:0,wind:0,snow:0,wet:0})

// What the rover and the picture need to know at one moment.
export function conditions(e){
 if(e.place==='moon')return {g:MOON.g,rho:0,pressure:0,temperature:null,sun:sunDirection(e),light:1361*Math.max(0,sunDirection(e)[2]),wet:0}
 const sun=sunDirection(e),temperature=temperatureAt(e.hour,e.mean,e.swing),p=pressure(e.altitude)
 return {g:gravity(e.latitude,e.altitude),rho:airDensity({pressure:p,temperature,humidity:e.humidity}),pressure:p,temperature,sun,
  light:irradiance(sun[2],e.cover),wet:e.wet}
}
// Rain fills, and sunlight dries, the uppermost 5 cm. `wet` runs from the
// drier to the wetter of the two measured water contents.
export const LAYER=50 // mm
export const POROUS=.15 // m³ of water per m³ from dry to wet
export function soak(e,dt){
 if(e.place==='moon')return 0
 const up=sunDirection(e)[2],dry=.7*irradiance(up,e.cover)/2.45e6 // mm/s
 return Math.min(1,Math.max(0,e.wet+(e.rain/3600-(e.rain?0:dry))*dt/(LAYER*POROUS)))
}
// Corrections found with a rover on real ground (rover-fit.mjs) are factors
// on the values above. Without any, nothing changes.
export function tuned(ground,by){
 if(!by)return ground
 const f=k=>by[k]??1
 if(ground.kind==='firm')return {...ground,mu:ground.mu*f('mu'),roll:ground.roll*f('roll')}
 const s=ground.soil
 return {...ground,mu:ground.mu*f('mu'),soil:{...s,kc:s.kc*f('stiff'),kphi:s.kphi*f('stiff'),c:s.c*f('cohesion'),phi:Math.atan(Math.tan(s.phi)*f('friction'))}}
}
// Ground under one wheel. Snow lies on everything until a wheel has
// pressed through it.
export function groundOf(name,e){
 if(e.place==='moon')return {kind:'soil',name:'regolith',soil:REGOLITH,mu:RUBBER.mu,layer:Infinity}
 if(e.snow>.005)return {kind:'soil',name:'snow',soil:SNOW,mu:.3,layer:e.snow*.7}
 if(firm[name]){
  const f=firm[name]
  return tuned({kind:'firm',name,mu:f.mu+(f.wet-f.mu)*Math.min(1,e.wet*2),roll:f.roll},e.tuned?.[name])
 }
 const [a,b]=moistureRange[name]
 return tuned({kind:'soil',name,soil:soil(name,a+(b-a)*e.wet),mu:RUBBER.mu+(RUBBER.wet-RUBBER.mu)*e.wet,layer:Infinity},e.tuned?.[name])
}
