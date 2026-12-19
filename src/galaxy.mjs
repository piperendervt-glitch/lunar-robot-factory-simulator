// Diffuse V-band light only. Individual point sources come from the BSC.
import {ZERO_FLUX,starFlux,equatorial} from './stars.mjs'
const rad=Math.PI/180
export const surfaceBrightness=mu=>ZERO_FLUX*starFlux(mu)*(3600/rad)**2

// J2000 equatorial unit vectors for l=0, l=90 and the north Galactic pole.
export const galactic=[
 [-.05487556,-.87343709,-.48383502],
 [ .49410943,-.44482963, .74698224],
 [-.86766615,-.19807637, .45598378]
]

// Orthographic tangent coordinates in Gaussian widths. Position angle is
// measured from north towards east. Use the integrated magnitude to set
// the unobscured central surface brightness of the reference ellipse.
export function cloudProfile(ra,dec,pa,a,b,v){
 const r=ra*rad,d=dec*rad,s=Math.sin(pa*rad),c=Math.cos(pa*rad)
 const centre=equatorial(r,d),east=equatorial(r+Math.PI/2,0),north=equatorial(r,d+Math.PI/2)
 const major=east.map((e,i)=>(s*e+c*north[i])/(a*rad))
 const minor=east.map((e,i)=>(c*e-s*north[i])/(b*rad))
 const mu=v+2.5*Math.log10(2*Math.PI*a*b*3600**2)
 return {ra,dec,centre,major,minor,mu}
}
export const LMC=cloudProfile(80.894,-69.756,120,1.95,1.18,.91)
export const SMC=cloudProfile(13.187,-72.829,45,1,.66,2.7)

const vec=v=>'vec3('+v.map(x=>x.toFixed(9)).join(',')+')'
const cloud=({centre,major,minor,mu},knot)=>`
 if(dot(d,${vec(centre)})>.98){
  vec2 q=vec2(dot(d,${vec(major)}),dot(d,${vec(minor)}));
  radiance+=${surfaceBrightness(mu)}*satellite(d,q,${knot});
 }`

// field and fbm use the existing static noise volume in planets.mjs.
// Sample in unit-vector space to stay continuous across RA=0 and poles.
export const galaxyShader=`
float bell(float x){return exp(-.5*x*x);}
float ellipse(vec2 q){return exp(-.5*dot(q,q));}

vec3 satellite(vec3 d,vec2 q,vec2 knot){
 float wisps=fbm(103.*d)-.5;
 float patches=fbm(247.*d+wisps)-.5;
 q+=vec2(.85*wisps,.76*patches);
 float body=.52*ellipse(q);
 float bar=ellipse(q/vec2(.8,.35));
 float arm=.5*ellipse((q-knot)/vec2(.5,.8));
 vec3 c=vec3(.76,1.,1.48)*body+vec3(1.09,.99,.85)*bar+vec3(.73,.98,1.65)*arm;
 c+=vec3(1.5,.52,.49)*arm*smoothstep(.045,.24,patches);
 return c*exp(2.1*wisps+1.65*patches);
}

vec3 galaxy(vec3 d){
 vec3 radiance=vec3(0.);
 vec3 g=vec3(${galactic.map(v=>'dot(d,'+vec(v)+')').join(',')});
 float b=degrees(asin(clamp(g.z,-1.,1.)));
 if(abs(b)<32.){
  float knots=fbm(8.*g)-.5;
  float warp=fbm(20.*g+4.*knots)-.5;
  float streaks=fbm(vec3(47.,47.,111.)*g+2.*warp)-.5;
  float fine=field(326.*g)-.5;
  float centre=.5+.5*g.x;
  float haze=${surfaceBrightness(23.5)}*bell(b/11.);
  float disc=(${surfaceBrightness(22.5)}+${surfaceBrightness(21.5)}*centre*centre)*bell((b-6.*knots)/4.);
  float bulge=${surfaceBrightness(21)}*exp(6.*(g.x-1.))*bell(b/7.);
  // Two overlapping, irregular lanes absorb light preferentially in blue.
  float offset=b+9.*warp+4.*streaks;
  float dust=bell(offset/1.65)+.5*bell((offset-4.-14.*knots)/.85);
  vec3 transmission=exp(-dust*vec3(1.25,1.6,1.92)*exp(3.*streaks));
  vec3 c=vec3(.69,.97,1.46)*haze+vec3(.84,1.,1.29)*disc+vec3(1.32,.96,.72)*bulge;
  radiance+=c*transmission*exp(2.4*knots+1.55*streaks+.7*fine)*(1.-smoothstep(22.,32.,abs(b)));
 }
 ${cloud(LMC,'vec2(.45,-1.)')}
 ${cloud(SMC,'vec2(.93,1.05)')}
 return radiance;
}`
