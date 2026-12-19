// The background is a ray per pixel. Keep the air, sea, stars and lunar
// horizon on the same rays, even when the camera clips at a few hundred m.
import * as T from 'three'
import {galaxyShader} from './galaxy.mjs'
import {SENSOR} from './exposure.mjs'
import {EARTH,MOON,SUN_RADIUS} from './physics.mjs'

function generator(seed){
 return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
}
function repeat(t){
 t.wrapS=t.wrapT=t.wrapR=T.RepeatWrapping
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=t.needsUpdate=true
 return t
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
 const random=generator(227),N=256,height=new Float32Array(N*N)
 const index=(x,y)=>(x&255)+((y&255)<<8)
 for(let i=0;i<440;i++){
  const x=random()*N,y=random()*N,r=30/(1+i*.04),reach=r*1.48
  const slope=.23+.17*random()
  for(let j=Math.floor(y-reach);j<y+reach;j++)for(let k=Math.floor(x-reach);k<x+reach;k++){
   const d=Math.sqrt((j-y)**2+(k-x)**2)/r
   if(d>1.48)continue
   const v=index(k,j),t=Math.max(0,d-1)/.48
   const h=d<1?d*d-.76:.24*(1-t)**3
   height[v]=height[v]*(.5+.5*t)+r*slope*h
  }
 }
 const tile=new Uint8ClampedArray(N*N*4)
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const i=index(x,y)
  tile[4*i]=128+63*(height[index(x-1,y)]-height[index(x+1,y)])
  tile[4*i+1]=128+63*(height[index(x,y-1)]-height[index(x,y+1)])
  tile[4*i+2]=128+50*height[i]
  tile[4*i+3]=255
 }
 return repeat(new T.DataTexture(new Uint8Array(tile.buffer),N,N))
}

// Shared by the close views and the Earth in the surface scene. All
// geography and weather live in the rotating Earth frame (+Z north).
const planet=`
uniform highp sampler3D uNoise;
uniform sampler2D uWisps;
uniform vec3 uSun;
uniform bool uLite;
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
 cover-=.066*(1.-smoothstep(.002,.014,length(p-vec3(1.,0.,0.))));
 return smoothstep(.433,.638,cover);
}
vec3 light(vec3 n){
 float mu=dot(n,uSun);
 vec3 tint=mix(vec3(1.,.35,.13),vec3(1.),smoothstep(-.04,.22,mu));
 return tint*smoothstep(-.07,.18,mu)*(.21+1.27*max(0.,mu));
}
vec3 ground(vec3 p,vec3 n,vec3 ray){
 float hills=fbm(93.*p),h=fbm(p*3.6)+.16*(hills-.5);
 h-=.38*(1.-smoothstep(.014,.045,length(p-vec3(1.,0.,0.))));
 float lat=abs(p.z),land=smoothstep(.544,.553,h);
 vec3 forest=vec3(.052,.118,.051);
 vec3 sand=vec3(.52,.326,.147);
 float arid=smoothstep(.42,.74,fbm(p*7.+3.)-.55*abs(lat-.42));
 vec3 soil=mix(forest,sand,arid)*(.34+1.29*hills);
 float glint=pow(max(0.,dot(reflect(ray,n),uSun)),85.);
 float coast=smoothstep(.50,.55,h);
 vec3 sea=mix(vec3(.006,.033,.088),vec3(.012,.167,.23),coast);
 float ripple=texture2D(uWisps,p.yz*vec2(3700.,12600.)).r;
 sea+=vec3(.04,.09,.14)*(ripple-.29)*pow(1.-max(0.,-dot(n,ray)),4.);
 sea+=vec3(.79,.72,.58)*glint*(.4+field(2900.*p));
 vec3 c=mix(sea,soil,land);
 c=mix(c,vec3(.85),smoothstep(.872,.987,lat+.09*(hills-.45)));
 return c*light(n);
}
vec3 cloud(vec3 c,vec3 p,vec3 n,float path){
 float a=weather(p);
 vec3 white=(.47+.65*a)*vec3(.97,.98,1.)*light(n);
 return mix(c,white,a*path);
}
`
const finish=`
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`
export function distantEarth(radius){
 const material=new T.ShaderMaterial({
  uniforms:{uSun:{value:new T.Vector3()},uNoise:{value:noise()},uWisps:{value:billows()},uGain:{value:1},uLite:{value:false}},
  vertexShader:`varying vec3 n,p,ray;
  void main(){
   p=vec3(normal.x,-normal.z,normal.y);
   n=mat3(modelMatrix)*normal;
   ray=(modelMatrix*vec4(position,1.)).xyz-cameraPosition;
   gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:planet+`
  uniform float uGain;
  varying vec3 n,p,ray;
  void main(){
   vec3 d=normalize(ray),a=normalize(n),b=normalize(p);
   vec3 c=cloud(ground(b,a,d),b,a,1.);
   float edge=pow(clamp(1.+dot(a,d),0.,1.),2.);
   c+=vec3(.043,.26,.58)*(.12+edge)*light(a);
   gl_FragColor=vec4(uGain*c,1.);
  `+finish
 })
 return new T.Mesh(new T.SphereGeometry(radius,64,48),material)
}

// Shared, airless background in solar units. The solar core saturates the
// detector. Its off-axis glare is applied by the optics after occultation.
const heavens=planet+galaxyShader+`
uniform sampler2D uStars;
uniform bool uGalaxy;
uniform float uVisible;
uniform vec2 uSize;
uniform mat3 uEquator;
varying vec3 vRay;
vec3 space(vec3 d,float pixel){
 vec3 c=(uGalaxy?galaxy(uEquator*d):vec3(0.))+texture2D(uStars,gl_FragCoord.xy/uSize).rgb/${SENSOR}.;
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
 const mesh=background(uniforms,heavens+`
 void main(){
  vec3 d=normalize(vRay);
  gl_FragColor=vec4(${SENSOR}.*space(d,length(dFdy(d))),1.);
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

const sky=heavens+`
uniform vec3 uEarth,uMoon;
uniform mat3 uSpin,uLunar;
uniform sampler2D uCraters;

// Dot products of a ray with the planet centre, and closest approach
// measured perpendicular to that ray. Units are radii of the body.
vec3 earthSky(vec3 d,float along,float b,vec3 beyond){
 const float R=${EARTH.radius.toFixed(1)},H=${EARTH.scale.toFixed(1)};
 vec3 zenith=-normalize(uEarth);
 float height=max(0.,(length(uEarth)-1.)*R),mu=dot(d,zenith);
 bool hit=along>0.&&b<1.;
 float range=hit?along-sqrt(max(0.,1.-b*b)):0.;
 vec3 n=hit?normalize(range*d-uEarth):zenith;
 vec3 c=hit?ground(uSpin*n,n,d):beyond;

 // A thin weather layer at 4 km. Select the forward crossing from below
 // or above, so the clouds have parallax against the land and ocean.
 float layer=1.+4000./R;
 if(b<layer&&(height<4000.?!hit:along>0.)){
  float t=along+sign(4000.-height)*sqrt(max(0.,layer*layer-b*b));
  vec3 cn=normalize(t*d-uEarth);
  c=cloud(c,uSpin*cn,cn,smoothstep(0.,1200.,t*R));
 }

 // Slant columns in equivalent vertical atmospheres. Use a tangent
 // path for grazing rays that miss the surface. A lower bound on the
 // cosine accounts for curvature at the horizon.
 float column;
 if(hit){
  float slab=1.-exp(-height/H);
  column=slab/sqrt(1.-b*b+.00086*slab);
 }else if(mu>=0.){
  column=exp(-height/H)/sqrt(mu*mu+.0009);
 }else{
  column=69.*exp(-(b-1.)*R/H)*(.5+.5*smoothstep(0.,.09,-mu));
  n=normalize(d*along-uEarth);
 }
 float daylight=smoothstep(-.19,.13,dot(n,uSun));
 vec3 tint=mix(vec3(1.,.32,.13),vec3(1.),smoothstep(-.09,.15,dot(n,uSun)));
 vec3 scatter=vec3(.74,.98,1.28)*tint*daylight;
 vec3 extinction=exp(-vec3(.046,.113,.245)*column);
 return c*extinction+scatter*(1.-extinction);
}

vec4 relief(vec3 p,vec3 w){
 vec3 x=texture2D(uCraters,p.yz).rgb-.502;
 vec3 y=texture2D(uCraters,p.zx).rgb-.502;
 vec3 z=texture2D(uCraters,p.xy).rgb-.502;
 return vec4(0.,x.x,x.y,x.z)*w.x+vec4(y.y,0.,y.x,y.z)*w.y+vec4(z.x,z.y,0.,z.z)*w.z;
}
vec3 moonSky(vec3 d,float along,float b){
 vec3 n=normalize(d*(along-sqrt(max(0.,1.-b*b)))-uMoon);
 vec3 p=uLunar*n;
 vec3 w=pow(abs(p),vec3(6.));
 w/=w.x+w.y+w.z;
 float basin=fbm(4.1*p);
 float maria=1.-smoothstep(.36,.49,basin);
 vec4 r=relief(p*1.27,w)*(.85-.66*maria)+relief(p*9.2+3.,w)*.62;
 if(!uLite)r+=relief(p*46.9,w)*.41+relief(p*291.,w)*.29;
 vec3 bumped=normalize(p+r.xyz-dot(r.xyz,p)*p);
 float incidence=max(dot(bumped,uLunar*uSun),0.);
 float direct=smoothstep(-.025,.024,dot(n,uSun))*incidence;
 float albedo=(1.-.55*maria)*max(.08,.16+.20*fbm(57.*p)+.14*r.w);
 float view=max(0.,dot(n,-d));
 return vec3(1.,.963,.915)*albedo*(.008+direct*(.62+1.08/(incidence+view+.025)));
}
void main(){
 vec3 d=normalize(vRay);
 float pixel=length(dFdy(d));
 float e=dot(d,uEarth),m=dot(d,uMoon);
 float eb=length(cross(d,uEarth)),mb=length(cross(d,uMoon));
 vec3 c=6.*space(d,pixel);
 float edge=.5*pixel*length(uMoon);
 bool moon=m>0.&&mb<1.+edge;
 bool earth=(e>0.&&eb<1.04)||length(uEarth)<1.04;
 bool front=m*${MOON.radius.toFixed(1)}<e*${EARTH.radius.toFixed(1)};
 float cover=moon?1.-smoothstep(1.-edge,1.+edge,mb):0.;
 vec3 lunar=moon?moonSky(d,m,mb):c;
 if(earth)c=earthSky(d,e,eb,front?c:mix(c,lunar,cover));
 if(front||!earth)c=mix(c,lunar,cover);
 gl_FragColor=vec4(${SENSOR/6}.*c,1.);
`+finish

export function spaceSky(stars){
 const uniforms={
  uNoise:{value:noise()},uWisps:{value:billows()},uCraters:{value:craters()},uLite:{value:false},
  uVisible:{value:1},uEarth:{value:new T.Vector3()},uMoon:{value:new T.Vector3()},uSun:{value:new T.Vector3()},
  uSpin:{value:new T.Matrix3()},uLunar:{value:new T.Matrix3()},uInverse:{value:new T.Matrix4()}
 }
 const mesh=background({...uniforms,...stars},sky)
 function update(camera,earth,moon,sun,rotation,lite,axis){
  camera.updateMatrixWorld()
  uniforms.uInverse.value.extractRotation(camera.matrixWorld).multiply(camera.projectionMatrixInverse)
  uniforms.uSun.value.copy(sun)
  uniforms.uEarth.value.copy(earth).multiplyScalar(1/EARTH.radius)
  uniforms.uMoon.value.copy(moon).multiplyScalar(1/MOON.radius)
  uniforms.uLite.value=lite
  uniforms.uSpin.value.makeRotation(-rotation)
  // The Moon presents +X to Earth. Its north pole is independent of
  // the polar spacecraft's orbital normal.
  const x=earth.clone().sub(moon).normalize(),y=axis.clone().cross(x).normalize()
  uniforms.uLunar.value.set(x.x,x.y,x.z,y.x,y.y,y.z,axis.x,axis.y,axis.z)
 }
 return {mesh,update}
}
