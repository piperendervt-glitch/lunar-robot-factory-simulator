import * as T from 'three'
import {axis,halfDoor,travel,diffusers} from './future-airlock-spec.mjs'
import {whiteNits} from './future-lock-fixtures.mjs'
import {SENSOR} from './exposure.mjs'

// In the excursion the lamp direction frequently opposes the Sun.
// Apply the yarn's existing grazing factor to each incoming lamp ray
// separately, before the directional solar term is evaluated. Otherwise
// a sun-facing test can extinguish the outdoor work lights on a shaded arm.
const lit=new WeakSet()
export function fixtureLight(o){
 const m=o.material
 if(!m?.userData?.optical||lit.has(m))return
 // A stationary observer outside has the same visor as a passenger.
 // A zero-length tube returns the incoming reflection unchanged. Share
 // the passenger's linked program, never their mutable lock bounds.
 if(!o.isSkinnedMesh&&!m.transparent)m.userData.optical.enclosure??=outside
 lit.add(m)
 const compile=m.onBeforeCompile,key=m.customProgramCacheKey
 m.customProgramCacheKey=()=>key.call(m)+'-fixtures'
 m.onBeforeCompile=(shader,renderer)=>{
  compile.call(m,shader,renderer)
  shader.fragmentShader=shader.fragmentShader
   .replace('IncidentLight directLight;',`$&
    vec3 fixtureFlux=vec3(0.);`)
   .replace(/getSpotLightInfo\( spotLight,[\s\S]*?RE_Direct\( directLight,[^;]+;/,`$&
    if(vSuit.y>.8){
     float mu=saturate(dot(normal,directLight.direction));
     fixtureFlux+=reflectedLight.directDiffuse*mix(2.*mu/(1.+mu),1.,coverage);
     reflectedLight.directDiffuse=vec3(0.);
    }`)
   .replace('weave*=mix(1.,2.*i/(1.+i),lit);',`
    fixtureFlux*=mix(abs(vSuit.y-.91)<.001?weave*.65:weave,1.,coverage);
    $&`)
   .replace('reflectedLight.directDiffuse*=mix(weave,1.,coverage)*facingLight;',
    '$&\n     reflectedLight.directDiffuse+=fixtureFlux;')
  if(!m.transparent&&m.userData.optical.enclosure){
   shader.fragmentShader=shader.fragmentShader
    .replace('vec3 totalDiffuse = reflectedLight.directDiffuse',shellReflection+'$&')
  }
 }
}

// The suit's daylight probe has no ceiling. Intersect each reflected
// direction with the real cylinder, floor and moving door before
// accepting that probe. This needs no cube camera or extra VR draw.
const declarations=`
 uniform vec4 lockAxis;
 uniform vec2 lockBounds;
 #ifdef TOUR_IRRADIANCE
 // Intersect the mirror ray with each diffuser plane. Project both
 // ray derivatives into that plane so even a subpixel strip keeps
 // its area on the curved foil. The derivative of smoothstep has
 // variance width²/5, a uniform pixel has variance 1/12.
 vec3 helmetStrips(vec3 p,vec3 ray,float rough,vec3 visible){
  vec3 dx=dFdx(ray),dy=dFdy(ray);
  // Match the half-height width of a GGX core under reflection.
  float lobe=${2*Math.sqrt(2*(Math.SQRT2-1))}*rough*rough;
  float sum=0.;
  for(int i=0;i<stripCount;i++){
   vec3 n=stripFront[i],u=vec3(1.,0.,0.),v=vec3(0.,n.z,-n.y);
   float front=-dot(ray,n);
   if(front<=0.||visible[i]<=0.)continue;
   vec3 delta=p-stripAt[i];
   float t=dot(delta,n)/front;
   if(t<=0.)continue;
   vec3 hit=delta+t*ray;
   vec2 off=vec2(hit.x,dot(hit,v));
   u+=n*ray.x/front;
   v+=n*dot(ray,v)/front;
   vec2 x=vec2(dot(dx,u),dot(dx,v)),y=vec2(dot(dy,u),dot(dy,v));
   vec2 width=t*sqrt((5./12.)*(x*x+y*y)+lobe*lobe*vec2(dot(u,u),dot(v,v)));
   vec2 size=vec2(${diffusers.length/2},.0365);
   vec2 a=smoothstep(-width,width,size-off-vec2(0.,.051))
         -smoothstep(-width,width,-size-off-vec2(0.,.051));
   float b=smoothstep(-width.y,width.y,size.y-off.y+.051)
          -smoothstep(-width.y,width.y,-size.y-off.y+.051);
   sum+=visible[i]*a.x*(a.y+b);
  }
  return vec3(${whiteNits*SENSOR/136000}*sum);
 }
 #endif
 float visorTube(vec3 p,vec3 d,float r){
  float a=max(.00001,dot(d.yz,d.yz)),b=dot(p.yz,d.yz);
  return (sqrt(max(0.,b*b+a*(r*r-dot(p.yz,p.yz))))-b)/a;
 }
 vec3 cabinImage(vec3 p,vec3 d,float span,vec3 outside,float body,vec3 tint){
  float e=lockBounds.x,r=lockBounds.y,opening=lockAxis.w;
  if(e<=0.||abs(p.x)>=e||length(p.yz)>=r)return outside;
  float end=(e-sign(d.x)*p.x)/max(.00001,abs(d.x));
  float floorHit=(p.z+${axis})/max(.00001,-d.z);
  float wall=visorTube(p,d,r-.118);
  float hit=min(wall,min(end,floorHit));
  vec3 q=p+d*hit;
  float blur=clamp(.018+4.*span,.018,.14);
  float hatch=0.,paint=0.;
  vec3 inward;
  if(end==hit){
   inward=vec3(-sign(d.x),0.,0.);
   q.x=clamp(q.x,-9.48,9.634);
   if(d.x>0.){
    float gap=min(min(opening-abs(q.y),2.30-abs(q.z)),4.31-abs(q.y)-abs(q.z));
    hatch=smoothstep(-blur*hit,blur*hit,gap)*smoothstep(0.,.08,opening);
   }
   float seam=abs(mod(q.z+.453,.906)-.453);
    paint=mix(.09,.28,smoothstep(.02,.10,seam)*smoothstep(.06,.23,abs(abs(q.y)-opening)));
  }else if(floorHit==hit){
   inward=vec3(0.,0.,1.);
   float lane=abs(abs(q.y)-1.075);
   float panel=abs(mod(q.x,e/6.)-e/12.);
   paint=mix(.14,.22,smoothstep(.13,.29,lane));
   paint*=1.-.6*smoothstep(e/12.-.11,e/12.,panel);
  }else{
   inward=vec3(0.,-normalize(q.yz));
   float a=atan(q.z,abs(q.y)),rib=abs(mod(q.x+1.,2.)-1.);
   float seams=abs(mod(a+.19635,.39270)-.19635);
   paint=mix(.09,.28,smoothstep(.09,.22,rib)*smoothstep(.015,.07,seams));
   if(a>.06&&a<.50)paint*=.48+.30*cos(75.*(a-.105));
   if(abs(a-.704)<.068||abs(a-1.34)<.068)paint*=.21;
  }
  // The lock survey uses floor-relative Z. Resolve the painted surface
  // under each mirror ray, or a much nearer patch of the wearer's suit.
  p.z+=${axis};
  q.z+=${axis};
  vec3 light=vec3(0.);
  #ifdef TOUR_IRRADIANCE
   vec3 n=body>.5?-d:inward;
   vec3 surface=body>.5?p+.37*d:q;
   vec3 diffuse=lockLight(surface,n,n,1.,doorWidth/4.7,vec4(1.)).rgb;
   light+=mix(paint,.62,body)*diffuse/3.14159265;
  #endif
  vec3 indoor=tint*light;
  return mix(outside,indoor,(1.-hatch)*smoothstep(0.,.5,e-abs(p.x)));
 }
`
// Only the two rigid gold draws carry this program variant. The opaque
// cut, the visitor, and the pressure vessel retain their original probes.
const roadImage=`
 #if defined(SEATED_FOIL) && defined(TOUR_IRRADIANCE)
 uniform mat4 mirrorCar,mirrorLead,mirrorSeat[2],mirrorPalm[4];
 uniform vec3 mirrorElbow[4];

 // Optical constants of the noble metals (Phys. Rev. B 6, 4370).
 // 616.8, 548.6, 450.9 nm. Unpolarized Fresnel power for a 35 nm Au
 // film on n=1.58 polymer, tabulated in cos(theta). Keep the existing
 // amber filter at normal incidence. Absorb along its refracted path.
 vec3 visorGold(float mu){
  vec3 a=vec3(.76446,.56230,.39119);
  vec3 b=vec3(.76997,.57796,.39098);
  vec3 c=vec3(.77032,.60310,.41096);
  vec3 d=vec3(.79342,.68313,.50900);
  vec3 e=vec3(.85650,.79305,.65872);
  vec3 f=vec3(.92018,.88654,.80153);
  vec3 r=mu>=.75?mix(b,a,4.*mu-3.):mu>=.5?mix(c,b,4.*mu-2.):
   mu>=.25?mix(d,c,4.*mu-1.):mu>=.125?mix(e,d,8.*mu-1.):
   mu>=.06?mix(f,e,(mu-.06)/.065):mix(vec3(1.),f,mu/.06);
  float path=inversesqrt(1.-(1.-mu*mu)/(1.58*1.58));
  return r*pow(vec3(.702,.407,.064)/a,vec3(path));
 }

 // The ground survey stores height, reflected irradiance and slope.
 // Blend the two moving grids by range. Use the large, fixed grid for
 // the outer skyline. No atmospheric term above the terrain tangent.
 vec4 visorLand(vec2 p,int k){
  return textureLod(tourFlux,soilUV(p,0.,k),0.);
 }
 float visorSoil(vec3 p,vec3 d,vec3 light,float cone,out float bounce){
  vec2 az=d.xy/max(.0001,length(d.xy));
  vec4 bed=visorLand(p.xy,0);
  vec4 rim=visorLand(p.xy+54.*az,1);
  vec4 hill=visorLand(p.xy+220.*az,2);
  float horizon=max((rim.x-p.z)/54.,(hill.x-p.z)/220.);
  float land=1.-smoothstep(-cone,cone,d.z-horizon*length(d.xy));
  float t=clamp((p.z-bed.x)/max(.01,dot(d.xy,bed.zw)-d.z),.5,54.);
  vec2 q=p.xy+d.xy*t;
  vec4 soil=mix(visorLand(q,0),visorLand(q,1),smoothstep(8.,13.,t));
  soil=mix(soil,rim,smoothstep(36.,54.,t));
  vec3 n=normalize(vec3(-soil.zw,1.));
  // Same lunar disk function as the terrain. The survey already
  // contains the incident cosine. Average grazing rays over the cone.
  float i=max(.0,dot(light,n)),v=max(cone,-dot(d,n));
  float phase=clamp(-dot(light,d),-1.,1.);
  float halfSin=sqrt(.5*(1.-phase));
  float surge=1.+.7/(1.+halfSin*inversesqrt(max(.00001,.5*(1.+phase)))/.06);
  float disk=2.*surge/(max(.025,i+v)*(1.+.28*halfSin*(2.-i-v)));
  vec4 sides=textureLod(tourFlux,soilUV(p.xy,3.,0),0.);
  bounce=dot(sides,vec4(.25));
  return land*soil.y*disk;
 }

 // A box projected perpendicular to the mirror ray is bounded by
 // three pairs of parallel lines. Filter their signed distances in
 // metres, including the subpixel silhouette of the preceding tender.
 void visorBox(inout float image,vec3 c,vec3 r,vec3 d,vec3 light,float cone,float bounce,float rho){
  float t=dot(c,d);
  if(t<=0.)return;
  float w=cone*t;
  vec3 u=abs(d),gap=u.yzx*r.zxy+u.zxy*r.yzx-abs(cross(c,d));
  vec3 projected=sqrt(max(vec3(.0),vec3(1.)-d*d));
  // A pair parallel to the viewing axis no longer bounds the image.
  gap=mix(vec3(w),gap/max(projected,vec3(.0001)),smoothstep(vec3(0.),vec3(.001),projected));
  float edge=min(gap.x,min(gap.y,gap.z));
  if(edge<=-w)return;
  vec3 entry=(c*sign(d)-r)/max(u,vec3(.00001));
  float nearT=max(entry.x,max(entry.y,entry.z));
  vec3 face=normalize(-sign(d)*smoothstep(vec3(-w),vec3(0.),(entry-nearT)*u));
  float mu=max(0.,dot(face,light));
  image=mix(image,rho*(mu+bounce*(1.-face.z)),smoothstep(-w,w,edge));
 }

 // Project the actual articulated elbow, wrist and curled glove onto
 // the ray. Round caps meet at the wrist even when the hand is raised.
 void visorSleeve(inout float image,vec3 a,vec3 b,float radius,vec3 d,vec3 light,float cone,float bounce,float rho){
  vec3 arm=b-a,across=arm-d*dot(arm,d);
  float u=clamp(-dot(a,across)/max(.000001,dot(across,across)),0.,1.);
  vec3 c=a+arm*u;
  float t=dot(c,d);
  if(t<=0.)return;
  vec3 radial=t*d-c;
  float h=length(radial),w=cone*t;
  if(h>=radius+w)return;
  vec3 face=normalize(radial-d*sqrt(max(0.,radius*radius-h*h)));
  float mu=max(.0,dot(face,light));
  image=mix(image,rho*(mu+bounce*(1.-face.z)),smoothstep(-w,w,radius-h));
 }
 float visorScene(vec3 p,vec3 d,vec3 light,float cone,float visible){
  float bounce;
  float image=visorSoil(p,d,light,cone,bounce);
  vec3 delta=mirrorLead[3].xyz-p;
  if(dot(delta,d)>3.){
   vec3 c=delta*mat3(mirrorLead),r=d*mat3(mirrorLead),l=light*mat3(mirrorLead);
   visorBox(image,c+vec3(0.,0.,.693),vec3(1.98,1.24,.44),r,l,cone,bounce,.11);
   visorBox(image,c+vec3(-1.08,.485,1.73),vec3(.36,.34,.62),r,l,cone,bounce,.36);
   visorBox(image,c+vec3(-1.87,0.,1.14),vec3(.22,.72,.52),r,l,cone,bounce,.44);
  }
  vec3 at=(p-mirrorCar[3].xyz)*mat3(mirrorCar);
  vec3 r=d*mat3(mirrorCar),l=visible*light*mat3(mirrorCar);
  visorBox(image,vec3(0.,0.,.595)-at,vec3(1.98,.79,.15),r,l,cone,bounce,.19);
  visorBox(image,vec3(1.653,0.,.902)-at,vec3(.367,.747,.351),r,l,cone,bounce,.67);
  visorBox(image,vec3(1.183,0.,1.084)-at,vec3(.095,.765,.245),r,l,cone,bounce,.065);
  visorBox(image,vec3(-1.878,0.,1.14)-at,vec3(.224,.72,.52),r,l,cone,bounce,.42);
  // The seat on the opposite row and its occupant.
  vec3 back=at.x>-.42?vec3(-1.24,.485,1.655):vec3(.065,.548,1.455);
  visorBox(image,back-at,vec3(.275,.279,.567),r,l,cone,bounce,.34);
  for(int j=0;j<4;j++){
   mat4 seat=mirrorSeat[j/2];
   mat4 hand=seat*mirrorPalm[j];
   vec3 elbow=(seat*vec4(mirrorElbow[j],1.)).xyz-at;
   vec3 wrist=hand[3].xyz-at;
   vec3 grip=(hand*vec4((j==0||j==2)?.044:-.044,0.,-.084,1.)).xyz-at;
   visorSleeve(image,elbow,wrist,.083,r,l,cone,bounce,.36);
   visorSleeve(image,wrist,grip,.063,r,l,cone,bounce,.23);
  }
  return image/3.14159265;
 }
 #endif
`
const reflection=`
 vec3 cabinPoint=cameraPosition-lockAxis.xyz-vViewPosition*mat3(viewMatrix);
 reflectedLight.indirectSpecular=cabinImage(cabinPoint,world,span,
  reflectedLight.indirectSpecular,body,tint);
 #ifdef TOUR_IRRADIANCE
  if(inLock)reflectedLight.directSpecular+=(1.-body)*tint*
   helmetStrips(lockPoint,world,vSuit.y,stripVisible);
  #ifdef SEATED_FOIL
   // The foil mesh already carries the smooth ellipsoid gradient
   // (173, 198, 193 mm). Keep dirt scattering out of its mirror ray.
   vec3 specRay=reflect(-normalize(vViewPosition),nonPerturbedNormal)*mat3(viewMatrix);
   vec3 dx=dFdx(specRay),dy=dFdy(specRay);
   // Mean variance along the two image axes plus the 0.087 GGX core.
   float cone=sqrt((5./24.)*(dot(dx,dx)+dot(dy,dy))+.00975*.00975);
   float exterior=lockBounds.x<=0.?1.:smoothstep(0.,.5,
     max(abs(cabinPoint.x)-lockBounds.x,length(cabinPoint.yz)-lockBounds.y));
   if(exterior>0.){
    vec3 hit=cameraPosition-vViewPosition*mat3(viewMatrix);
    float visible=1.;
    #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS >= 2
     if(beamCentre.w>0.)visible=cabSky(cabAxes*(hit-cabCentre));
    #endif
    float incoming=visorScene(hit,specRay,day,cone,visible);
    vec3 coating=visorGold(eyeCos);
    vec3 gold=sun*incoming*coating*mix(vec3(1.),vec3(.021,.015,.008),rimPath);
    reflectedLight.indirectSpecular=mix(reflectedLight.indirectSpecular,gold,exterior);
    reflectedLight.directSpecular*=mix(vec3(1.),coating,exterior);
    diffuseColor.a=1.-(1.-diffuseColor.a)*mix(1.,.5,exterior);
   }
  #endif
 #endif
`
const shellReflection=`
 #ifdef TOUR_IRRADIANCE
  if(inLock&&vSuit.x<.95&&vSuit.y>.085&&vSuit.y<.43){
   // Use the same leveled enamel coat as the suit's solar highlight.
   bool enamelShell=abs(vSuit.y-.406)<.001;
   vec3 face=enamelShell?normalize(mix(nonPerturbedNormal,normal,.48)):normal;
   float rough=enamelShell?.129+.043*coverage:material.roughness;
   vec3 mirror=reflect(-geometryViewDir,face)*mat3(viewMatrix);
   float edge=1.-saturate(dot(face,geometryViewDir));
   vec3 fresnel=mix(material.specularColor,vec3(1.),pow(edge,5.));
   reflectedLight.directSpecular+=(1.-coverage)*fresnel*helmetStrips(lockPoint,mirror,rough,stripVisible);
  }
 #endif
`
function enclosure(){
 const lockAxis={value:new T.Vector4()},lockBounds={value:new T.Vector2()}
 return {key:'cargo',declarations:declarations+roadImage,reflection,uniforms:{lockAxis,lockBounds}}
}
const outside=enclosure()
export function cabinMirror(riders){
 const cabin=enclosure(),{lockAxis,lockBounds}=cabin.uniforms
 const car=riders[0][0].children[0].material.userData.cabMatrix
 if(car&&riders.length===2){
  // The detached skeleton lives in seat coordinates. Reference its
  // live transforms so neither eye can see a previous frame's pose.
  const bones=(part,field)=>riders.flatMap(([rider])=>[-1,1].map(s=>
   rider.children[0].skeleton.getBoneByName(part+s)[field]))
  Object.assign(cabin.uniforms,{mirrorCar:{value:car},mirrorLead:{value:car},
   mirrorSeat:{value:riders.map(([rider])=>rider.matrix)},
   mirrorPalm:{value:bones('hand','matrixWorld')},mirrorElbow:{value:bones('elbow','position')}})
  for(const [rider] of riders)rider.children[1].material.defines.SEATED_FOIL=1
 }
 for(const [rider] of riders){
  const data=rider.children[0].material.userData
  data.optical.enclosure=cabin
  // The distant opaque suit shares a program with the inspection
  // crews. Only the close cabin has its own film and vehicle frame.
  if(data.cabMatrix)for(const piece of rider.children)
   if(piece.material?.userData.optical)piece.material.userData.room='rider'
 }
 return (spec,door,lead)=>{
  if(cabin.uniforms.mirrorLead)cabin.uniforms.mirrorLead.value=lead||car
  lockAxis.value.set(spec.x,spec.y,spec.z+axis,Math.min(halfDoor,travel*door))
  lockBounds.value.set(spec.length/2,spec.diameter/2)
 }
}
