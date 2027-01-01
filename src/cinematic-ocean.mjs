import * as T from 'three'

// A fictional north coast in launch coordinates. Use progressively
// larger cells inland. The first channel pair encodes the actual
// height divided by northing, not the silhouette from a fixed camera.
let relief
export function coastalRelief(){
 if(relief)return relief
 const w=1536,h=256,data=new Uint8Array(4*w*h)
 const random=new Float32Array(65536)
 let seed=33841
 for(let i=0;i<random.length;i++)random[i]=(seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1
 const noise=(x,y)=>{
  const a=Math.floor(x),b=Math.floor(y)
  let u=x-a,v=y-b
  u*=u*(3-2*u);v*=v*(3-2*v)
  const i=(a&255)+256*(b&255),j=(i+256)&65535
  return (random[i]*(1-u)+random[(i+1)&65535]*u)*(1-v)+(random[j]*(1-u)+random[(j+1)&65535]*u)*v
 }
 const peak=x=>Math.exp(-x*x)
 const clamp=x=>Math.min(1,Math.max(0,x))
 for(let j=0;j<h;j++){
  const depth=(j+.5)/h
  for(let i=0;i<w;i++){
   const a=4*((i+.5)/w-.5),k=4*(j*w+i)
   // Warp the drainage basins across each spine. The near headlands
   // shelter a harbour, with a lower saddle below the shaft of light.
   const u=noise(4.2*a,depth*8),v=noise(9*a+11,depth*14)
   const ridge=depth+.042*u+.019*v
   const fore=peak((ridge-.19-.041*Math.sin(5*a))/.084)
   const mid=peak((ridge-.51+.046*Math.sin(6*a))/.113)
   const far=peak((ridge-.809-.028*Math.cos(7*a))/.103)
   const gap=peak((a-.197)/.165)
   const head=peak((a+.53)/.28)+.84*peak((a-.55)/.19)+.57*peak((a+1.18)/.33)
   let x=a*4.8+.52*u,z=depth*21+v*.34,detail=0
   for(let n=0,gain=.47;n<6;n++,gain*=.544){
    const f=noise(x,z)
    detail+=gain*(.48-Math.abs(f))
    const old=x
    x=1.87*x-.923*z+8
    z=.923*old+1.87*z+4
   }
   const mass=fore*(.021+.081*head)+mid*(.148+.034*Math.cos(8*a))+
    far*(.217+.034*Math.sin(12*a))
   const slope=.339*(mass*(1-.62*gap)*(.87+.235*u+.17*v+.83*detail)-.032+.019*v+.018*detail)
   // Join the inland basins to a continuous foothill apron. Preserve
   // the inlets between the low foreground headlands and the mainland.
   const floor=.005+.003*u+.004*detail+.002*v-.16*Math.max(0,.554-depth)
   const height=Math.max(slope,floor)+.002*peak((slope-floor)/.006)
   const code=Math.round(65535*clamp((height+.125)*2))
   data[k]=code>>8;data[k+1]=code&255
   data[k+2]=Math.round(255*clamp(.45+detail))
   data[k+3]=Math.round(255*clamp(.51+u*.5-v*.35))
  }
 }
 relief=new T.DataTexture(data,w,h)
 relief.minFilter=relief.magFilter=T.LinearFilter
 relief.needsUpdate=true
 return relief
}

// Optical detail for the opening's cinematic Earth only. All positions rotate
// with the existing atlas. The coast is static in the launch frame.
export const cinematicOcean=`
uniform float uAltitude,uWaveTime;
uniform vec2 uRangeEye;
uniform highp sampler2D uCoast;
const vec3 rangeKey=vec3(.216,.954,.208);
vec3 rangeRay(vec3 d){
 vec3 v=uSpin*d;
 return vec3(dot(v.xy,vec2(-launch.y,launch.x)),v.z,dot(v,launch));
}
// Harbour settlements occupy discontinuous coves along the shoreline.
float harbours(float x){
 vec3 a=(x-vec3(-.36,.083,.441))/vec3(.063,.072,.037);
 vec3 b=(x-vec3(-.74,-.128,.79))/vec3(.092,.021,.071);
 return dot(exp(-a*a)+exp(-b*b),vec3(1.));
}
vec3 coastSample(vec2 xy){
 vec2 st=vec2(.5+.25*xy.x/xy.y,log(xy.y)/3.5);
 vec4 c=textureLod(uCoast,st,0.);
 return vec3((dot(c.rg,vec2(256.,1.)/514.)-.125)*xy.y,c.ba);
}
float hillGap(vec3 p){
 return p.z+dot(p.xy,p.xy)/12742.-coastSample(p.xy).x;
}
vec3 rangeCoast(vec3 bg,vec3 d,float seaDistance){
 vec3 ray=rangeRay(d);
 if(ray.y<=.12||ray.z>.159*ray.y)return bg;
 vec3 eye=.001*vec3(uRangeEye,uAltitude);
 eye.z-=dot(eye.xy,eye.xy)/12742.;
 float fade=(1.-smoothstep(4.,10.,eye.z))*(1.-smoothstep(4.,12.,length(eye.xy)));
 if(fade<=0.)return bg;
 vec2 sea=eye.xy+seaDistance*ray.xy;
 // A high view sees the same marine haze over open water and coves.
 // Without it, the water in an inlet reads as a hole in the terrain.
 float path=1.-exp(-.064*seaDistance*exp(-.13*eye.z));
 vec3 air=vec3(.0067,.0129,.023);
 if(seaDistance<78.&&sea.y>1.){
  vec3 offshore=coastSample(sea);
  float breakers=1.-smoothstep(0.,.0021,abs(offshore.x));
  float foam=textureLod(uNoise,vec3(.91*sea*146.,uWaveTime*.42)/64.,0.).r;
  float cove=1.-smoothstep(1.45,1.91,abs(sea.x/sea.y));
  bg+=vec3(.019,.030,.043)*breakers*foam*foam*fade*cove*(1.-smoothstep(3.1,10.,sea.y));
  // Let the main atmosphere completely take over before the limb.
  float bank=1.-smoothstep(19.,78.,seaDistance);
  bg=mix(bg,air,fade*bank*path*smoothstep(1.,6.,sea.y));
 }
 float t=max(0.,(1.-eye.y)/ray.y),end=min(seaDistance,(32.-eye.y)/ray.y);
 if(end<t)return bg;
 // Walk the same coast for each moving ray. March in fractional
 // northing, then refine the first crossing down to a few metres.
 float prev=t;
 bool land=false;
 for(int i=0;i<144;i++){
  vec3 p=eye+t*ray;
  float delta=hillGap(p);
  if(delta<=0.){land=true;break;}
  if(t>=end)break;
  prev=t;
  t=min(end,t+clamp(delta*2.4,p.y*.014,p.y*.081)/ray.y);
 }
 if(!land)return bg;
 for(int i=0;i<7;i++){
  float s=.5*(prev+t);
  if(hillGap(eye+s*ray)>0.)prev=s;
  else t=s;
 }
 vec3 p=eye+t*ray;
 float a=p.x/p.y;
 fade*=1.-smoothstep(1.42,1.94,abs(a));
 vec3 h=coastSample(p.xy);
 float e=p.y*.0036;
 vec2 grad=vec2(coastSample(p.xy+vec2(e,0.)).x-coastSample(p.xy-vec2(e,0.)).x,
                coastSample(p.xy+vec2(0.,e)).x-coastSample(p.xy-vec2(0.,e)).x);
 vec3 n=normalize(vec3(-grad,2.*e));
 float light=max(0.,dot(n,rangeKey));
 float flank=max(0.,dot(n,vec3(.87,.38,.16)));
 float grain=textureLod(uNoise,vec3(p.xy*36.,p.z*79.)/64.,0.).r;
 float stone=smoothstep(.30,.81,h.y+.47*(1.-n.z)+.13*grain);
 float exposed=hillGap(p+rangeKey*(.055*p.y));
 float crown=smoothstep(-.013,.012,exposed/p.y);
 vec3 rock=mix(vec3(.00012,.00033,.00052),vec3(.00065,.00143,.00265),stone);
 rock*=.14+.43*n.z+.38*h.z+.37*grain;
 float ledge=smoothstep(.23,.74,light+.51*flank);
 ledge*=mix(1.,.35,smoothstep(1.2,3.5,eye.z));
 rock+=vec3(.031,.042,.059)*(.14+.86*crown)*ledge*(.12+.65*stone+.35*grain);
 float haze=1.-exp(-t*(.026+.021*exp(-max(0.,h.x)*3.)));
 float beam=pow(max(0.,dot(ray,rangeKey)),30.);
 vec3 mist=mix(air,vec3(.021,.021,.023),beam);
 float wood=(1.-smoothstep(.036,.15,h.x))*(1.-smoothstep(2.,7.,t));
 float canopy=textureLod(uNoise,vec3(p.xy*158.,p.z*204.)/64.,0.).r;
 rock=mix(rock,rock*vec3(.62,.98,.77)*(.12+.92*grain+.62*canopy),wood);
 haze*=1.-wood*(.25+.48*canopy);
 vec3 c=mix(rock,mist,haze);
 if(h.x<.075){
  // Separate lamps on a stepped street grid. Mix horizontal and
  // uphill distance to keep a round image on the terraced hillside.
  vec2 block=vec2(p.x/.008,(h.x+.17*p.y)/.007);
  block+=vec2(grain,canopy)*.63;
  vec2 cell=floor(block),offset=fract(block)-.5;
  float seed=texelFetch(uNoise,ivec3(ivec2(cell),33)&63,0).r;
  offset+=.44*(vec2(fract(seed*16.),fract(seed*27.))-.5);
  offset.y*=1.32;
  float rr=dot(offset,offset);
  float lamp=step(.68,seed)*(exp(-73.*rr)+.032*exp(-7.*rr));
  vec3 gold=mix(vec3(1.,.37,.104),vec3(1.,.81,.57),smoothstep(.91,.99,seed));
  float port=harbours(a)*(1.-smoothstep(.009,.049,h.x))*exp(-.17*t);
  port*=smoothstep(.19,.56,textureLod(uNoise,vec3(p.xy*9.,26.)/64.,0.).r);
  c+=gold*port*(lamp*1.23+.0009);
 }
 return mix(bg,c,fade*(1.-smoothstep(16.,31.,p.y)));
}

// Slanted cuts through the shared 64³ noise field break up long crests
// without repeating a height tile on the water. Stretch each cut across
// the wind, then filter the projected pixel footprint in that same basis.
vec2 seaBand(vec2 p,vec2 dx,vec2 dy,vec2 heading,vec2 cell,float speed,vec3 offset){
 mat2 basis=mat2(heading,vec2(-heading.y,heading.x));
 mat2x3 slice=mat2x3(vec3(.781,.526,-.337)/cell.x,vec3(-.306,.792,.527)/cell.y);
 mat2x3 uvw=(slice*transpose(basis))*(1./64.);
 vec3 q=uvw*(p-heading*(speed*uWaveTime))+offset;
 vec3 a=uvw*dx,b=uvw*dy;
 return vec2(textureGrad(uNoise,q,a,b).r,
             textureGrad(uNoise,q.yzx+vec3(.31,.74,.19),a.yzx,b.yzx).r)-.5;
}
vec3 rangeSea(vec3 d,float metres){
 vec3 view=uSpin*d;
 vec2 dir=vec2(dot(view.xy,vec2(-launch.y,launch.x)),view.z);
 vec2 p=uRangeEye+metres*dir;
 vec2 dx=dFdx(p),dy=dFdy(p);
 float footprint=max(length(dx),length(dy));
 // Slow changes in wind strength break the surface into rougher and
 // calmer patches. Longer swells advect the shorter wind waves.
 vec2 gust=seaBand(p,dx,dy,vec2(.61,.792),vec2(132.,79.),4.,vec3(.02,.61,.14));
 vec2 swell=seaBand(p+63.*gust,dx,dy,vec2(.51,.86),vec2(18.3,44.),8.1,vec3(.47,.22,.91));
 vec2 crossSea=seaBand(p-11.*swell,dx,dy,vec2(-.67,.742),vec2(6.2,11.3),4.9,vec3(.72,.89,.43));
 vec2 chop=seaBand(p+3.6*crossSea,dx,dy,vec2(.29,.957),vec2(1.84,5.1),2.65,vec3(.26,.03,.42));
 vec2 ripple=seaBand(p+1.2*chop,dx,dy,vec2(.78,.626),vec2(.46,1.03),1.22,vec3(.87,.64,.28));
 float gusting=smoothstep(-.26,.31,gust.x+.42*gust.y);
 vec2 slope=.18*swell+.21*crossSea+(.25*chop+.33*ripple)*(.58+.83*gusting);
 vec3 normal=normalize(vec3(-slope,1.));
 vec3 ray=vec3(dir,dot(view,launch));
 vec3 mirror=reflect(ray,normal);
 // Unresolved facets broaden the dark reflection. Crests hide facets
 // facing away from the sky, especially at shallow viewing angles.
 float rough=.022+.055*smoothstep(.55,8.,footprint);
 float incidence=clamp(max(-dot(ray,normal),-.55*ray.z)+rough,0.,1.);
 float fresnel=.021+.979*pow(1.-incidence,5.);
 float facing=smoothstep(-.053-rough,.024+rough,mirror.z);
 float horizon=exp(-6.8*max(mirror.z,0.));
 vec3 sky=mix(vec3(.00042,.0014,.0042),vec3(.0041,.0092,.018),horizon);
 float crest=chop.y+.72*ripple.x+.48*crossSea.y;
 float gleam=smoothstep(.12,.43,crest)*exp(-26.*abs(mirror.z-.056));
 sky+=vec3(.027,.039,.052)*gleam;
 vec3 water=vec3(.00013,.00061,.00152)*(.72+.54*gusting+.52*swell.y);
 vec3 colour=mix(water,sky,fresnel*mix(.13,1.,facing));
 // Silver road on the water. A narrow specular core is resolved on
 // nearby facets, and broadened across the distant unresolved swell.
 vec2 side=vec2(rangeKey.y,-rangeKey.x);
 float az=dot(side,mirror.xy);
 float dz=mirror.z-rangeKey.z;
 float shimmer=exp(-az*az*137.-dz*dz*21.);
 float glint=exp(-az*az*1300.-dz*dz*113.);
 float farWater=smoothstep(6.,95.,footprint);
 colour+=vec3(.77,.87,1.)*fresnel*(.091*shimmer+.74*glint+
   .024*farWater*exp(-az*az*96.))*smoothstep(.7,.98,mirror.y);
 if(mirror.y>.42&&p.y<7000.){
  float port=harbours(mirror.x/mirror.y);
  float trail=exp(-69.*mirror.z*mirror.z)*pow(clamp(.43+crest,0.,1.),3.);
  colour+=vec3(.106,.042,.012)*port*trail*fresnel;
 }
 // The platform's work lights and road markers break up over water.
 // Positions use the same local frame as the deck lights in launcher.mjs.
 vec3 toTower=normalize(vec3(vec2(9.4,4.86)-p,42.));
 vec3 toQuay=normalize(vec3(vec2(clamp(p.x,-126.,126.),86.3)-p,.29));
 float tower=pow(max(0.,dot(mirror,toTower)),165.);
 float quay=pow(max(0.,dot(mirror,toQuay)),245.);
 colour+=fresnel*(vec3(.095,.054,.022)*tower+vec3(.026,.049,.075)*quay)/(1.+dot(p,p)/43000.);
 // Spray follows the revetment and projecting delivery quay. Only
 // isolated, steep crests in the rough patches produce whitecaps.
 vec2 quayEdge=abs(p-vec2(0.,174.))-vec2(27.,15.);
 float shore=min(length(p)-181.,max(quayEdge.x,quayEdge.y));
 float surf=(1.-smoothstep(0.,6.,abs(shore-2.2+6.*chop.x+3.*crossSea.y)))
            *smoothstep(-.07,.33,chop.y+ripple.x+.2*swell.x);
 float foam=smoothstep(.39,.69,crest+.26*chop.x)*gusting;
 colour+=vec3(.014,.022,.034)*(foam+.54*surf);
 return colour;
}

`
