// The background is a ray per pixel. Keep the air, sea, stars and lunar
// horizon on the same rays, even when the camera clips at a few hundred m.
import * as T from 'three'
import {galaxyShader} from './galaxy.mjs'
import {SENSOR} from './exposure.mjs'
import {EARTH,MOON,SUN_RADIUS} from './physics.mjs'
import {globeAtlas,mapHeight,mapWidth,rangeLongitude} from './globes.mjs'
import {cinematicOcean,coastalRelief} from './cinematic-ocean.mjs'
import {cinematicEarth} from './cinematic-earth.mjs'
import {atmosphere} from './cinematic-air.mjs'
import {cinematicMoon} from './cinematic-moon.mjs'
import {orbitUniforms,orbitAvailable} from './orbit-atlas.mjs'
const longitude=rangeLongitude*Math.PI/180

function generator(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function repeat(t){
 t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=t.needsUpdate=true
 return t
}
let atlas
function geography(){
 if(!atlas){
  atlas=repeat(new T.DataTexture(globeAtlas(),mapWidth,mapHeight))
  atlas.wrapT=T.ClampToEdgeWrapping
 }
 return atlas
}
// Filtering a small random volume in hardware avoids hashing all eight
// corners per octave and gives continuous terrain across the poles.
let field
function noise(){
 if(field)return field
 const random=generator(3453)
 const data=new Uint8Array(64**3)
 for(let i=0;i<data.length;i++)data[i]=random()*256
 field=new T.Data3DTexture(data,64,64,64)
 field.format=T.RedFormat
 return repeat(field)
}

// A periodic field of cloud wisps. Interpolate the knots with zero slope
// on both sides and prefilter the smaller scales as the camera climbs.
let wisps
function billows(){
 if(wisps)return wisps
 const random=generator(31767),N=256,data=new Float32Array(N*N)
 const blend=x=>x*x*(3-2*x)
 for(let k=4,gain=.84;k<=128;k*=2,gain*=.71){
  const knots=Float32Array.from({length:k*k},()=>random()-.5)
  for(let j=0;j<N;j++){
   const y=j*k/N,a=Math.floor(y),v=blend(y-a),b=(a+1)%k
   for(let i=0;i<N;i++){
    const x=i*k/N,c=Math.floor(x),u=blend(x-c),d=(c+1)%k
    data[j*N+i]+=gain*((1-v)*((1-u)*knots[a*k+c]+u*knots[a*k+d])+v*((1-u)*knots[b*k+c]+u*knots[b*k+d]))
   }
  }
 }
 const pixels=new Uint8ClampedArray(N*N)
 for(let i=0;i<pixels.length;i++)pixels[i]=128+data[i]*235
 wisps=repeat(new T.DataTexture(new Uint8Array(pixels.buffer),N,N,T.RedFormat))
 return wisps
}

// Periodic relief tile. Carve bowls in order of decreasing radius, raising
// a rim and laying a thin, bright apron outside the lip. RG store slopes.
function craters(){
 const random=generator(227),N=256,height=new Float32Array(N*N),apron=new Float32Array(N*N)
 const index=(x,y)=>(x&255)+((y&255)<<8)
 for(let i=0;i<440;i++){
  const x=random()*N,y=random()*N,r=30/(1+i*.04),reach=r*1.48
  const slope=.21+.13*random()
  for(let j=Math.floor(y-reach);j<y+reach;j++)for(let k=Math.floor(x-reach);k<x+reach;k++){
   const d=Math.sqrt((j-y)**2+(k-x)**2)/r
   if(d>1.48)continue
   const v=index(k,j),t=Math.max(0,d-1)/.48
   const h=d<1?Math.max(-.44,d*d-.79):.21*(1-t)**3
   const peak=r>8?.21*Math.exp(-31*d*d):0
   height[v]=height[v]*(.53+.47*t)+r*slope*(h+peak)
   apron[v]=Math.max(apron[v],Math.max(0,1-Math.abs(d-1)*2.35))
  }
 }
 const tile=new Uint8ClampedArray(N*N*4)
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=index(x,y)
  tile[4*i]=128+63*(height[index(x-1,y)]-height[index(x+1,y)])
  tile[4*i+1]=128+63*(height[index(x,y-1)]-height[index(x,y+1)])
  tile[4*i+2]=160+28*height[i]
  tile[4*i+3]=255*apron[i]
 }
 return repeat(new T.DataTexture(new Uint8Array(tile.buffer),N,N))
}

// Shared by the close views and the Earth in the surface scene. All
// geography and weather live in the rotating Earth frame (+Z north).
const planetField=`
uniform highp sampler3D uNoise;
uniform sampler2D uWisps,uMap;
uniform vec3 uSun;
uniform bool uLite;
const vec3 launch=vec3(${Math.cos(longitude)},${Math.sin(longitude)},0.);
float field(vec3 p){
 // Interpolate smoothly *before* the coordinates drive another noise
 // lookup. Kinks in a linear warp leave grid lines in the finer clouds.
 vec3 u=p-.5;
 return texture(uNoise,(floor(u)+.5+smoothstep(vec3(0.),vec3(1.),fract(u)))/64.).r;
}
float fbm(vec3 p){
 float f=.49*field(p)+.26*field(2.1*p+7.)+.14*field(4.3*p+1.);
 if(uLite)return f+.055;
 return f+.072*field(8.7*p)+.038*field(18.6*p);
}
`
const planetLight=`
vec3 light(vec3 n){
 float mu=dot(n,uSun);
 vec3 tint=mix(vec3(1.,.22,.064),vec3(1.),smoothstep(-.04,.24,mu));
 return tint*smoothstep(-.055,.13,mu)*(.14+1.3*max(0.,mu));
}
`
export const planet=planetField+planetLight+`
vec4 atlas(vec3 p){
 // Preserve the atlas resolution across the longitude wrap.
 vec2 uv=vec2(atan(p.y,p.x)/6.2831853,-asin(clamp(p.z,-1.,1.))/3.14159265)+.5;
 vec2 dx=dFdx(uv),dy=dFdy(uv);
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 return textureGrad(uMap,uv,dx,dy);
}
// A tiny change of wind position is magnified by the finer wisps. Interpolate
// these three samples at full precision, even on 8-bit texture filtering units.
float windAt(vec3 q){
 vec3 a=floor(q-.5),t=smoothstep(vec3(0.),vec3(1.),fract(q-.5));
 float value=0.;
 for(int i=0;i<8;i++){
  vec3 b=vec3(i&1,(i>>1)&1,i>>2);
  vec3 w=mix(1.-t,t,b);
  value+=w.x*w.y*w.z*texelFetch(uNoise,ivec3(a+b)&63,0).r;
 }
 return value;
}
float weather(vec3 p){
 vec3 q=p*vec3(10.,10.,21.);
 vec3 wind=vec3(windAt(q*.69),windAt(.57*q+2.),windAt(.48*q-2.));
 q+=wind*3.6;
 float cover=fbm(q)*.65+.35*fbm(q*4.5+wind*4.);
 vec2 uv=vec2(p.y-.47*p.x,p.z+.83*p.x);
 vec2 swirl=vec2(texture2D(uWisps,uv*4.23).r,texture2D(uWisps,uv*3.6+1.5).r)-.5;
 vec2 arc=uv*31.7+swirl*.07+wind.yz;
 float bank=texture2D(uWisps,arc).r;
 cover+=.21*(bank-.5);
 vec2 curl=vec2(p.z-.35*p.y,p.x+.64*p.y);
 vec2 strand=115.*curl+arc*.19+bank*vec2(.06,-.03);
 cover+=.17*(texture2D(uWisps,strand).r-.5);
 if(!uLite)cover+=.095*(texture2D(uWisps,4.62*strand+arc).r-.5);
 cover-=.066*(1.-smoothstep(.002,.014,length(p-launch)));
 return smoothstep(.433,.638,cover);
}
vec3 ground(vec3 p,vec3 n,vec3 ray){
 float hills=fbm(93.*p),range=fbm(22.*p);
 vec3 warped=normalize(p+.058*(vec3(range,hills,field(44.*p))-.5));
 vec4 mask=atlas(warped);
 float lat=abs(p.z),land=mask.r;
 vec3 forest=vec3(.036,.097,.038);
 vec3 sand=vec3(.61,.37,.15);
 float arid=smoothstep(.39,.59,range+.27*max(0.,p.x)-1.4*abs(lat-.4));
 vec3 soil=mix(forest,sand,arid)*(.16+1.55*hills);
 float gleam=max(0.,dot(reflect(ray,n),uSun));
 float glint=pow(gleam,62.)+.45*pow(gleam,340.);
 float coast=smoothstep(.01,.75,mask.a);
 vec3 sea=mix(vec3(.003,.019,.053),vec3(.012,.187,.21),coast);
 vec2 seaUV=vec2(dot(p.xy,vec2(-launch.y,launch.x)),p.z);
 float ripple=texture2D(uWisps,seaUV*vec2(3700.,12600.)).r;
 sea+=vec3(.04,.09,.14)*(ripple-.29)*pow(1.-max(0.,-dot(n,ray)),4.);
 sea+=vec3(.79,.72,.58)*glint*(.4+field(2900.*p));
 vec3 c=mix(sea,soil,land);
 c=mix(c,vec3(.85),smoothstep(.88,.99,lat+.09*(hills-.45)));
 // Only the night side of inhabited land glows. Emit in the rotating
 // frame, below the cloud deck. Mips integrate distant street clusters.
 float blocks=texture(uNoise,49.*p).r;
 float districts=texture(uNoise,6.84*p).r;
 float belts=(.03+max(0.,1.-mask.a)*.46)*smoothstep(.42,.8,range)*(1.-smoothstep(.73,.85,lat));
 float towns=land*(mask.g+belts)*(1.-smoothstep(-.14,.012,dot(n,uSun)));
 float lamps=towns*(.023+4.6*pow(blocks,6.))*(.012+2.15*districts*districts);
 vec3 night=mix(vec3(.00065,.0024,.0064),vec3(.0019,.0021,.0028),land)*(.31+.32*hills);
 // Haze and apron lights reflected by the sea near the launch island.
 float nearRange=1.-smoothstep(.00015,.0013,length(p-launch));
 float wave=texture2D(uWisps,seaUV*vec2(31000.,106000.)).r;
 night+=vec3(.0016,.006,.017)*nearRange*pow(.66*wave+.68*ripple,3.);
 return c*light(n)+night+vec3(.42,.16,.031)*lamps;
}
vec3 cloud(vec3 c,vec3 p,vec3 n,float path,float shade){
 float a=weather(p);
 vec3 white=(.41+.75*a)*vec3(.97,.98,1.)*light(n);
 white+=vec3(.0017,.004,.009)*(.21+.79*a);
 return mix(c*(1.-.57*shade),white,a*path);
}
`
const earthMaps=`
uniform sampler2D uTerra,uWeather,uLights;
vec2 globeUV(vec3 p){
 float r=length(p.xy);
 return vec2(r>1.e-7?atan(p.y,p.x)/6.2831853+.5:.5,atan(r,p.z)/3.14159265);
}
vec3 globeTex(sampler2D tex,vec3 p){
 vec2 uv=globeUV(p),dx=dFdx(uv),dy=dFdy(uv);
 dx.x-=round(dx.x);dy.x-=round(dy.x);
 return textureGrad(tex,uv,dx,dy).rgb;
}
`
// The same rotating maps fit inside a few dozen pixels from the Moon.
// Integrate the cloud cover in the mip levels, without resolving cells.
export const planetFromMoon='uniform vec3 uSun;\n'+planetLight+earthMaps+`
vec3 ground(vec3 p,vec3 n,vec3 ray){
 vec3 rgb=globeTex(uTerra,p);
 float water=smoothstep(.025,.17,rgb.b-rgb.r)*smoothstep(.015,.15,rgb.b-rgb.g);
 vec3 albedo=mix(pow(rgb,vec3(2.15)),vec3(.004,.022,.075),water);
 float night=1.-smoothstep(-.13,.025,dot(n,uSun));
 float lamps=max(0.,globeTex(uLights,p).r-.072);
 return albedo*light(n)+vec3(.075,.042,.017)*night*lamps*lamps;
}
vec3 cloud(vec3 c,vec3 p,vec3 n,float path,float shade){
 float amount=clamp(1.32*globeTex(uWeather,p).r,0.,1.);
 return mix(c,vec3(.95,.97,1.)*light(n),amount);
}
`
const finish=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export function distantEarth(radius){
 const fragment=`
  uniform float uGain;
  varying vec3 n,p,ray;
  void main(){
   vec3 d=normalize(ray),a=normalize(n),b=normalize(p);
   vec3 c=cloud(ground(b,a,d),b,a,1.,0.);
   float edge=pow(clamp(1.+dot(a,d),0.,1.),2.);
   c+=vec3(.043,.26,.58)*(.12+edge)*light(a);
   gl_FragColor=vec4(uGain*c,1.);
  `+finish
 const material=new T.ShaderMaterial({
  uniforms:{...orbitUniforms,uSun:{value:new T.Vector3()},uNoise:{value:noise()},uWisps:{value:billows()},uMap:{value:geography()},uGain:{value:1},uLite:{value:false}},
  vertexShader:`varying vec3 n,p,ray;
  void main(){
   p=vec3(normal.x,-normal.z,normal.y);
   n=mat3(modelMatrix)*normal;
   ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:planet+fragment
 })
 const mesh=new T.Mesh(new T.SphereGeometry(radius,64,48),material)
 let film=false
 mesh.userData.cinematicEarth=enabled=>{
  const active=enabled&&orbitAvailable
  if(active===film)return
  film=active
  material.fragmentShader=(film?planetFromMoon:planet)+fragment
  material.needsUpdate=true
 }
 return mesh
}

// Shared, airless background in solar units. The solar core saturates the
// detector. Its off-axis glare is applied by the optics after occultation.
const heavens=galaxyShader+`
uniform sampler2D uStars;
uniform bool uGalaxy;
uniform float uVisible;
uniform vec2 uSize;
uniform mat3 uEquator;
varying vec3 vRay;
vec3 space(vec3 d,float pixel,float fieldGain){
 vec3 c=fieldGain*((uGalaxy?galaxy(uEquator*d):vec3(0.))+texture2D(uStars,gl_FragCoord.xy/uSize).rgb/${SENSOR}.);
 float angle=length(d-uSun);
 float disc=1.-smoothstep(${SUN_RADIUS}-pixel*.5,${SUN_RADIUS}+pixel*.5,angle);
 return c+vec3(1.,.955,.83)*(10.*disc*uVisible);
}`

function background(uniforms,fragmentShader){
 const mesh=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
  uniforms,depthWrite:false,
  vertexShader:`uniform mat4 uInverse;varying vec3 vRay;
   void main(){
    gl_Position=vec4(position.xy,1.,1.);
    vRay=(uInverse*gl_Position).xyz;
   }`,
  fragmentShader
 }))
 mesh.frustumCulled=false
 mesh.renderOrder=1000
 return mesh
}

export function surfaceSky(stars){
 const uniforms={...stars,uVisible:{value:1},uSun:{value:new T.Vector3()},uInverse:{value:new T.Matrix4()},
  uNoise:{value:noise()},uLite:{value:false}}
 const mesh=background(uniforms,planet+heavens+`
 void main(){
  vec3 d=normalize(vRay);
  gl_FragColor=vec4(${SENSOR}.*space(d,length(dFdy(d)),1.),1.);
 `+finish)
 function update(camera,sun,lite,sight){
  uniforms.uVisible.value=sight
  camera.updateMatrixWorld()
  uniforms.uInverse.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
  uniforms.uSun.value.copy(sun)
  uniforms.uLite.value=lite
 }
 return {mesh,update}
}

const sky=cinematic=>(cinematic?planetField+planetLight:planet)+heavens+`
uniform vec3 uEarth,uMoon;
uniform mat3 uSpin,uLunar;
uniform sampler2D uCraters;
uniform float uFieldGain;
${cinematic?earthMaps+'uniform sampler2D uLroc,uLola;\n'+cinematicOcean+cinematicEarth+atmosphere+cinematicMoon:''}

// Dot products of a ray with the planet centre, and closest approach
// measured perpendicular to that ray. Units are radii of the body.
vec3 earthSky(vec3 d,float along,float b,vec3 beyond){
 const float R=${EARTH.radius.toFixed(1)},H=${EARTH.scale.toFixed(1)};
 vec3 zenith=-normalize(uEarth);
 float height=max(0.,(length(uEarth)-1.)*R),mu=dot(d,zenith);
 bool hit=along>0.&&b<1.;
 float range=hit?along-sqrt(max(0.,1.-b*b)):0.;
${cinematic?`
 // Subtracting nearly equal radii loses the waterline and makes the
 // ripples crawl. Rationalise the near root using the CPU altitude.
 float overcast=0.;
 height=max(0.,uAltitude);
 if(height<12000.){
  float delta=height/R*(2.+height/R);
  float disc=along*along-delta;
  hit=along>0.&&disc>=0.;
  range=hit?delta/(along+sqrt(max(0.,disc))):0.;
 }
`:''}
 vec3 n=hit?normalize(range*d-uEarth):zenith;
 vec3 c=hit?${cinematic?'earthTerrain':'ground'}(uSpin*n,n,d):beyond;
${cinematic?`
 if(hit&&height<12000.&&range*R<18000.){
  float offshore=length(uSpin*n-launch)*R;
  float detail=(1.-smoothstep(4500.,13500.,range*R))*(1.-smoothstep(4000.,15000.,offshore));
  c=mix(c,rangeSea(d,range*R),detail);
 }
 c=weatherDeck(c,d,along,b,height,hit,n,overcast);
 c=shotAir(c,d,along,b,height,hit,n,overcast);
 if(height<10000.)c=rangeCoast(c,d,hit?range*R*.001:320.);
 return c;
`:legacyAir}
}
${cinematic?'':legacyMoon}
void main(){
 vec3 d=normalize(vRay);
 float pixel=length(dFdy(d));
 float e=dot(d,uEarth),m=dot(d,uMoon);
 float eb=length(cross(d,uEarth)),mb=length(cross(d,uMoon));
 vec3 c=6.*space(d,pixel,uFieldGain);
 float edge=.5*pixel*length(uMoon);
 bool moon=m>0.&&mb<${cinematic?'1.006':'1.'}+edge;
 bool earth=(e>0.&&eb<1.04)||length(uEarth)<1.04;
 bool front=m*${MOON.radius.toFixed(1)}<e*${EARTH.radius.toFixed(1)};
 float cover=moon?1.-smoothstep(1.-edge,1.+edge,mb):0.;
 vec3 lunar=moon?${cinematic?'measuredMoon(d,m,mb,edge,cover)':'moonSky(d,m,mb)'}:c;
 if(earth)c=earthSky(d,e,eb,front?c:mix(c,lunar,cover));
 if(front||!earth)c=mix(c,lunar,cover);
 gl_FragColor=vec4(${SENSOR/6}.*c,1.);
`+finish

const legacyAir=`
 // A thin weather layer at 4 km. Select the forward crossing from below
 // or above, so the clouds have parallax against the land and ocean.
 float layer=1.+4000./R;
 if(b<layer&&(height<4000.?!hit:along>0.)){
  float t=along+sign(4000.-height)*sqrt(max(0.,layer*layer-b*b));
  vec3 cn=normalize(t*d-uEarth);
  float shade=0.,incidence=dot(n,uSun);
  if(!uLite&&hit&&incidence>0.){
   // Trace from the ground to the shell along the sunlight ray. At
   // oblique incidence the shadow separates from the cloud above it.
   float rise=sqrt(incidence*incidence+layer*layer-1.)-incidence;
   shade=weather(uSpin*normalize(n+rise*uSun));
  }
  c=cloud(c,uSpin*cn,cn,smoothstep(0.,1200.,t*R),shade);
 }
 // Thin high cloud with a different parallax and wind shear. The low
 // quality setting omits this crossing and the displaced shadow lookup.
 float cirrus=1.+9600./R;
 if(!uLite&&b<cirrus&&(height<9600.?!hit:along>0.)){
  float t=along+sign(9600.-height)*sqrt(max(0.,cirrus*cirrus-b*b));
  vec3 cn=normalize(t*d-uEarth),p=uSpin*cn;
  vec2 uv=vec2(p.y-.63*p.x,p.z+.17*p.x);
  float wind=texture2D(uWisps,uv*3.1).r;
  float feathers=texture2D(uWisps,uv*vec2(12.,38.)+.21*wind).r;
  float thin=.29*smoothstep(.49,.83,.64*wind+.36*feathers)*smoothstep(0.,4300.,t*R);
  c=mix(c,vec3(.87,.93,1.)*light(cn)+vec3(.002,.005,.012),thin);
 }

 // Slant columns in equivalent vertical atmospheres. Use a tangent
 // path for grazing rays that miss the surface. A lower bound on the
 // cosine accounts for curvature at the horizon.
 float column;
 if(hit){
  float slab=1.-exp(-height/H);
  column=slab/sqrt(max(0.,1.-b*b)+.00086*slab);
 }else if(mu>=0.){
  column=exp(-height/H)/sqrt(mu*mu+.0009);
 }else{
  column=69.*exp(-(b-1.)*R/H)*(.5+.5*smoothstep(0.,.09,-mu));
  n=normalize(d*along-uEarth);
 }
 float daylight=smoothstep(-.155,.13,dot(n,uSun));
 vec3 tint=mix(vec3(1.,.18,.038),vec3(1.),smoothstep(-.07,.18,dot(n,uSun)));
 float aerial=hit?.19+.81*smoothstep(.947,1.,b):1.;
 vec3 scatter=vec3(.39,.69,1.1)*tint*daylight*aerial;
 // Low airglow, range lights scattered back by the marine haze and
 // the thin blue limb against space. The night sky has no solar light.
 float low=exp(-height/13500.);
 float haze=exp(-abs(mu)*10.)*low;
 float limb=hit?0.:smoothstep(0.,.09,-mu)*exp(-max(0.,b-1.)*R/14200.);
 limb*=1.-smoothstep(1.016,1.024,b);
 scatter+=(1.-daylight)*(vec3(.003,.016,.051)*(.084+.052*low+.69*haze));
 vec3 extinction=exp(-vec3(.046,.113,.245)*column);
 vec3 rim=vec3(.019,.16,.39)*limb*(.025+daylight*.61);
 return c*extinction+scatter*(1.-extinction)+rim;
`

const legacyMoon=`
vec4 relief(vec3 p,vec3 w){
 vec3 x=texture2D(uCraters,p.yz).rga-.502;
 vec3 y=texture2D(uCraters,p.zx).rga-.502;
 vec3 z=texture2D(uCraters,p.xy).rga-.502;
 return vec4(0.,x.x,x.y,x.z)*w.x+vec4(y.y,0.,y.x,y.z)*w.y+vec4(z.x,z.y,0.,z.z)*w.z;
}
float occlusion(vec3 p,vec3 w,vec3 sun,float mu){
 // Height is in texels, 28 code levels per texel. Sample along the
 // projected light ray in the dominant plane only, near the terminator.
 vec2 uv,stepUV;
 if(w.x>max(w.y,w.z)){uv=p.yz;stepUV=sun.yz;}
 else if(w.y>w.z){uv=p.zx;stepUV=sun.zx;}
 else {uv=p.xy;stepUV=sun.xy;}
 float z=texture2D(uCraters,uv).b,blocked=0.;
 for(int i=0;i<5;i++){
  float range=exp2(float(i));
  float h=texture2D(uCraters,uv+stepUV*range/256.).b;
  blocked=max(blocked,(h-z)*(255./28.)-range*mu);
 }
 return smoothstep(.07,.41,blocked)*smoothstep(.43,.96,max(w.x,max(w.y,w.z)));
}
float rays(vec3 p,vec3 centre){
 vec3 d=p-centre;
 float range=length(d);
 vec3 radial=d/max(.0001,range);
 float streak=field(radial*27.+.75*field(39.*d));
 return (.86*smoothstep(.53,.95,streak)+.14)*exp(-5.*range)+.73*exp(-62.*range);
}
vec3 moonSky(vec3 d,float along,float b){
 vec3 n=normalize(d*(along-sqrt(max(0.,1.-b*b)))-uMoon);
 vec3 p=uLunar*n;
 vec3 w=pow(abs(p),vec3(6.));
 w/=w.x+w.y+w.z;
 float mass=fbm(14.*p);
 vec3 warped=normalize(p+.14*(vec3(mass,field(12.*p),fbm(37.*p))-.5));
 float maria=atlas(warped).b*(.92+.16*(mass-.5));
 vec4 r=relief(p*1.27,w)*(.94-.67*maria)+relief(p*9.2+3.,w)*.61;
 if(!uLite)r+=relief(p*46.9,w)*.41+relief(p*291.,w)*.29;
 vec3 bumped=normalize(p+r.xyz-dot(r.xyz,p)*p);
 vec3 localSun=uLunar*uSun;
 float mu=dot(p,localSun),incidence=max(dot(bumped,localSun),0.);
 float direct=smoothstep(-.025,.024,mu)*incidence;
 if(!uLite&&mu<.28&&mu>-.025){
  vec3 tangent=localSun-p*mu;
  float shade=max(occlusion(p*1.27,w,tangent,mu)*(1.-.72*maria),occlusion(p*9.2+3.,w,tangent,mu));
  direct*=1.-.95*shade*(1.-smoothstep(.18,.28,mu));
 }
 float albedo=(1.-.61*maria)*max(.055,.154+.21*fbm(57.*p)+.19*(mass-.5)+.081*r.w);
 // Bright ejecta around approximately located Tycho and Copernicus.
 if(!uLite)albedo+=.115*rays(p,vec3(.723,-.141,-.676))+.082*rays(p,vec3(.942,-.325,.168));
 float view=max(0.,dot(n,-d));
 float shadow=.003;
 return vec3(1.,.96,.90)*albedo*(shadow+direct*(.67+1.26/(incidence+view+.025)));
}
`

export function spaceSky(stars){
 const uniforms={
  ...orbitUniforms,
  uNoise:{value:noise()},uWisps:{value:billows()},uMap:{value:geography()},uCraters:{value:craters()},uLite:{value:false},
  uFieldGain:{value:1},
  uRangeEye:{value:new T.Vector2()},uAltitude:{value:0},uWaveTime:{value:0},uCoast:{value:null},
  uVisible:{value:1},uEarth:{value:new T.Vector3()},uMoon:{value:new T.Vector3()},uSun:{value:new T.Vector3()},
  uSpin:{value:new T.Matrix3()},uLunar:{value:new T.Matrix3()},uInverse:{value:new T.Matrix4()}
 }
 const mesh=background({...uniforms,...stars},sky(false))
 let film=false
 function finish(cinematic){
  cinematic=cinematic&&orbitAvailable
  if(film===cinematic)return
  film=cinematic
  if(film)uniforms.uCoast.value=coastalRelief()
  mesh.material.fragmentShader=sky(film)
  mesh.material.needsUpdate=true
 }
 const rotatingEye=new T.Vector3()
 function update(camera,earth,moon,sun,rotation,lite,axis,fieldGain=1,cinematic=false,time=0){
  finish(cinematic)
  camera.updateMatrixWorld()
  uniforms.uInverse.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
  uniforms.uSun.value.copy(sun)
  uniforms.uEarth.value.copy(earth).multiplyScalar(1/EARTH.radius)
  uniforms.uMoon.value.copy(moon).multiplyScalar(1/MOON.radius)
  uniforms.uLite.value=lite
  uniforms.uFieldGain.value=fieldGain
  uniforms.uSpin.value.makeRotation(-rotation)
  if(film){
   // Resolve the range's east and north offsets in double precision.
   const v=rotatingEye.copy(earth).negate().applyMatrix3(uniforms.uSpin.value)
   uniforms.uRangeEye.value.set(v.y*Math.cos(longitude)-v.x*Math.sin(longitude),v.z)
   uniforms.uAltitude.value=earth.length()-EARTH.radius
   uniforms.uWaveTime.value=time
  }
  // The Moon presents +X to Earth. Its north pole is independent of
  // the polar spacecraft's orbital normal.
  const x=earth.clone().sub(moon).normalize(),y=axis.clone().cross(x).normalize()
  uniforms.uLunar.value.set(x.x,x.y,x.z,y.x,y.y,y.z,axis.x,axis.y,axis.z)
 }
 return {mesh,update,finish}
}
