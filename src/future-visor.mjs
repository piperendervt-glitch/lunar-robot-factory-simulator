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
const reflection=`
 vec3 cabinPoint=cameraPosition-lockAxis.xyz-vViewPosition*mat3(viewMatrix);
 reflectedLight.indirectSpecular=cabinImage(cabinPoint,world,span,
  reflectedLight.indirectSpecular,body,tint);
 #ifdef TOUR_IRRADIANCE
  if(inLock)reflectedLight.directSpecular+=(1.-body)*tint*
   helmetStrips(lockPoint,world,vSuit.y,stripVisible);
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
 return {key:'cargo',declarations,reflection,uniforms:{lockAxis,lockBounds}}
}
const outside=enclosure()
export function cabinMirror(riders){
 const cabin=enclosure(),{lockAxis,lockBounds}=cabin.uniforms
 for(const [rider] of riders){
  const data=rider.children[0].material.userData
  data.optical.enclosure=cabin
  // The distant opaque suit shares a program with the inspection
  // crews. Only the close cabin has its own film and vehicle frame.
  if(data.cabMatrix)for(const piece of rider.children)
   if(piece.material?.userData.optical)piece.material.userData.room='rider'
 }
 return (spec,door)=>{
  lockAxis.value.set(spec.x,spec.y,spec.z+axis,Math.min(halfDoor,travel*door))
  lockBounds.value.set(spec.length/2,spec.diameter/2)
 }
}
