// Low precision calendar for the film. All arguments below are degrees.
// IAU lunar pole and prime meridian, periodic terms E1..E13. The input
// vectors are in the J2000 equatorial frame, not the camera frame.
import {EARTH,MOON} from './physics.mjs'
const rad=Math.PI/180,S=a=>Math.sin(a*rad),C=a=>Math.cos(a*rad)
const rx=([x,y,z],a)=>[x,y*C(a)-z*S(a),y*S(a)+z*C(a)]
const rz=([x,y,z],a)=>[x*C(a)-y*S(a),x*S(a)+y*C(a),z]
const unit=a=>a.map(x=>x/Math.hypot(...a))
const dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0)
export function lunarSky(utc){
 const d=(Date.parse(utc)-Date.UTC(2000,0,1,12))/86400000,T=d/36525
 const e=[125.045-.0529921*d,250.089-.1059842*d,260.008+13.0120009*d,
  176.625+13.3407154*d,357.529+.9856003*d,311.589+26.4057084*d,
  134.963+13.064993*d,276.617+.3287146*d,34.226+1.7484877*d,
  15.134-.1589763*d,119.743+.0036096*d,239.961+.1643573*d,25.053+12.9590088*d]
 const a=269.9949+.0031*T+dot([-3.8787,-.1204,.07,-.0172,0,.0072,0,0,0,-.0052,0,0,.0043],e.map(S))
 const b=66.5392+.013*T+dot([1.5419,.0239,-.0278,.0068,0,-.0029,0,0,0,.0009,0,0,-.0009],e.map(C))
 const w=38.3213+13.17635815*d-1.4e-12*d*d+dot([3.561,.1208,-.0642,.0158,.0252,-.0066,-.0047,-.0046,.0028,.0052,.004,.0019,-.0044],e.map(S))
 function local(v){
  const p=rz(rx(rz(v,-a-90),b-90),-w-MOON.lon/rad)
  return rx([p[1],p[2],p[0]],MOON.lat/rad)
 }
 // Truncated lunar longitude, latitude and range (Meeus, ch. 47).
 const L=218.31645+13.17639648*d,D=297.85019+12.19074912*d,M=e[4]
 const P=134.9634+13.06499295*d,F=93.2721+13.22935024*d
 const lon=L+6.289*S(P)+1.274*S(2*D-P)+.658*S(2*D)+.214*S(2*P)-.186*S(M)-.114*S(2*F)
  +.059*S(2*D-2*P)+.057*S(2*D-M-P)+.053*S(2*D+P)+.046*S(2*D-M)+.041*S(P-M)-.035*S(D)-.031*S(M+P)
 const lat=5.128*S(F)+.28*S(P+F)+.277*S(P-F)+.173*S(2*D-F)+.055*S(2*D-P+F)+.046*S(2*D-P-F)+.033*S(2*D+F)+.017*S(2*P+F)
 const range=385001-20905*C(P)-3699*C(2*D-P)-2956*C(2*D)-570*C(2*P)
 const polar=(l,h,r)=>local(rx(rz([r*C(h),0,r*S(h)],l-1.397*T),23.43929))
 const moon=polar(lon,lat,range)
 const sol=polar(280.46646+.98564736*d+1.9146*S(M)+.02*S(2*M),0,149597871*(1-.01671*C(M)))
 const eye=moon.map((x,i)=>x+(i===2?MOON.radius/1000:0))
 const earthDir=unit(eye.map(x=>-x)),sun=unit(sol.map((x,i)=>x-eye[i]))
 // Use the Sun as seen from the centre of the illuminated body.
 const earthSun=unit(sol),earthSine=EARTH.radius/(1000*Math.hypot(...eye))
 const [x,y,z]=sun
 return {x,y,z,el:Math.asin(z),az:Math.atan2(x,y),earthDir,earthEl:Math.asin(earthDir[2]),
  // Local directions of the J2000 equatorial axes, for the star field.
  equator:[local([1,0,0]),local([0,1,0]),local([0,0,1])],
  earthSun,earthSine,earth:(1-dot(earthDir,earthSun))/2}
}

// At low phase the largest sunlit width can be less than one pixel.
// Integrate along the local radius across the pixel, including a thin
// scattering layer above the tangent. Use the mesh only as a ray bound.
export const earthDistance=11000
// The whole globe for dates of the visitor's choice: seas, land, weather
// and city lights of the close views, on the disc of the function below.
// Four rays per pixel. The finest clouds are left out: at 32 pixels
// across they would only sparkle.
export function distantGlobe(mesh,sky,sensor,spin,planet,night){
 distantPhase(mesh,sky,sensor)
 const u=mesh.material.uniforms
 u.uSpin={value:spin}
 u.uLite.value=true
 // The close views show the glow of dusk and of towns. From here, beside
 // sunlit ground, the night side is black and the terminator grey. An eye
 // that has got used to the dark still sees seas under a full Earth: keep
 // the disc within reach of the film rather than pure white.
 u.uGain.value*=night?.035:.5
 mesh.material.fragmentShader=planet.replace('vec3(1.,.22,.064)','vec3(1.,.74,.52)')
  .replace('smoothstep(-.055,.13,mu)*(.14+1.3*max(0.,mu))','smoothstep(-.03,.10,mu)*(.02+1.2*max(0.,mu))')+`
  uniform vec3 uAxis;
  uniform float uGain,uRadius;
  uniform mat3 uSpin;
  varying vec3 ray;
  void main(){
   vec3 d=normalize(ray),dx=dFdx(d),dy=dFdy(d);
   vec4 sum=vec4(0.);
   for(int i=0;i<4;i++){
    vec3 v=normalize(d+dx*(float(i&1)-.5)*.5+dy*(float(i>>1)-.5)*.5);
    vec3 foot=(v*dot(v,uAxis)-uAxis)/uRadius;
    float r=length(foot);
    if(r<1.){
     vec3 n=normalize(foot-uAxis*sqrt(1.-r*r));
     vec3 p=uSpin*n;
     // A thin haze thickens towards the limb.
     float rim=r*r*r*r;
     vec3 c=cloud(ground(p,n,v),p,n,1.,0.);
     c=mix(c,vec3(.12,.27,.52)*light(n),.10+.42*rim);
     sum+=vec4(c*smoothstep(-.03,.05,dot(n,uSun)),1.);
    }else if(r<1.012)sum.rgb+=vec3(.05,.12,.26)*light(foot/r)*(1.012-r)/.012;
   }
   if(sum.a==0.&&dot(sum.rgb,vec3(1.))<1.e-5)discard;
   gl_FragColor=vec4(uGain*sum.rgb*.25,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
}
export function distantPhase(mesh,sky,sensor){
 const {uniforms:u}=mesh.material
 u.uSun.value.set(...sky.earthSun)
 u.uAxis={value:u.uSun.value.clone().set(...sky.earthDir)}
 u.uRadius={value:sky.earthSine}
 u.uGain.value=sensor/Math.PI
 mesh.scale.setScalar(1.16*earthDistance*sky.earthSine/mesh.geometry.parameters.radius)
 mesh.material.fragmentShader=`
  uniform vec3 uSun,uAxis;
  uniform float uGain,uRadius;
  varying vec3 ray;
  void main(){
   vec3 d=normalize(ray);
   vec3 foot=(d*dot(d,uAxis)-uAxis)/uRadius;
   float r=length(foot);
   float pixel=max(.00001,length(vec2(dFdx(r),dFdy(r))));
   float lo=max(0.,r-.5*pixel),hi=r+.5*pixel;
   const float skyTop=1.+40000./${EARTH.radius}.;
   if(lo>=skyTop)discard;
   // On the visible hemisphere the cosine of incidence is
   // radial*r + front*sqrt(1-r*r). Its zero is the terminator.
   float radial=dot(foot,uSun)/max(.00001,r),front=-dot(d,uSun);
   float edge=abs(front)/max(.00001,length(vec2(radial,front)));
   float first=front<0.?(radial>0.?edge:1.):0.;
   float last=front>=0.&&radial<0.?edge:1.;
   float a=max(lo,first),b=min(hi,last),mid=.5*(a+b);
   float mu=max(0.,radial*mid+front*sqrt(max(0.,1.-mid*mid)));
   float day=max(0.,b-a)*mu;
   float air=max(0.,min(hi,skyTop)-max(lo,1.))*smoothstep(0.,.112,radial);
   vec3 c=(vec3(.29,.31,.34)*day+vec3(.18,.39,.73)*air)/pixel;
   gl_FragColor=vec4(uGain*c,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`
}
