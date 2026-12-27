import * as T from 'three'
import {axis,halfDoor,travel,diffusers} from './future-airlock-spec.mjs'

// In the excursion the lamp direction frequently opposes the Sun.
// Apply the yarn's existing grazing factor to each incoming lamp ray
// separately, before the directional solar term is evaluated. Otherwise
// a sun-facing test can extinguish all three spotlights on a shaded arm.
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
 }
}

// The suit's daylight probe has no ceiling. Intersect each reflected
// direction with the real cylinder, floor and moving door before
// accepting that probe. This needs no cube camera or extra VR draw.
const declarations=`
 uniform vec4 lockAxis;
 uniform vec2 lockBounds;
 float visorTube(vec3 p,vec3 d,float r){
  float a=max(.00001,dot(d.yz,d.yz)),b=dot(p.yz,d.yz);
  return (sqrt(max(0.,b*b+a*(r*r-dot(p.yz,p.yz))))-b)/a;
 }
 vec3 cabinImage(vec3 p,vec3 d,float span,vec3 outside,float body,float sun,vec3 tint){
  float e=lockBounds.x,r=lockBounds.y,opening=lockAxis.w;
  if(e<=0.||abs(p.x)>=e||length(p.yz)>=r)return outside;
  float end=(e-sign(d.x)*p.x)/max(.00001,abs(d.x));
  float floorHit=(p.z+${axis})/max(.00001,-d.z);
  float wall=visorTube(p,d,r-.125);
  float hit=min(wall,min(end,floorHit));
  vec3 q=p+d*hit;
  float blur=clamp(.018+4.*span,.018,.14);
  float hatch=0.,value=.00016;
  if(end==hit){
   if(d.x>0.){
    float gap=min(min(opening-abs(q.y),2.30-abs(q.z)),4.31-abs(q.y)-abs(q.z));
    hatch=smoothstep(-blur*hit,blur*hit,gap)*smoothstep(0.,.08,opening);
   }
   float seam=abs(mod(q.z+.453,.906)-.453);
   value+=.00019*smoothstep(.02,.10,seam)*smoothstep(.06,.23,abs(abs(q.y)-opening));
  }else if(floorHit==hit){
   float lane=abs(abs(q.y)-1.075);
   float panel=abs(mod(q.x,e/6.)-e/12.);
   value=.00042+.0021*exp(-.22*q.x*q.x)*smoothstep(.13,.29,lane);
   value*=1.-.6*smoothstep(e/12.-.11,e/12.,panel);
  }else{
   float a=atan(q.z,abs(q.y)),rib=abs(mod(q.x+1.,2.)-1.);
   float seams=abs(mod(a+.19635,.39270)-.19635);
   value+=.00048*smoothstep(.09,.22,rib)*smoothstep(.015,.07,seams);
   if(a>.06&&a<.50)value*=.48+.30*cos(75.*(a-.105));
   if(abs(a-.704)<.068||abs(a-1.34)<.068)value*=.21;
  }
  // The crown strips sit in front of the lining. Resolve the two
  // rows at each station and broaden the image over a visor pixel.
  float h=visorTube(p,d,r-${diffusers.inset});
  vec3 b=p+d*h;
  float a=atan(b.z,abs(b.y));
  float row=min(abs(a-${diffusers.angles[0]}),abs(a-${diffusers.angles[1]}));
  float dist=abs(mod(b.x+4.,${diffusers.stations[2].toFixed(1)})-4.);
  float lamp=(1.-smoothstep(.015,.027+blur,row))
   *(1.-smoothstep(${diffusers.length/2}-.12,${diffusers.length/2}+h*blur,dist))*step(h,hit);
  float ambient=value*(1.+.82*opening*smoothstep(-2.,e,q.x));
  vec3 light=vec3(ambient)+vec3(.412,.456,.52)*lamp*.018/blur;
  // Retain the wearer's own reflected gloves, lit by the bay lamps.
  vec3 indoor=tint*mix(light,vec3(.0016),body)*sun;
  return mix(outside,indoor,(1.-hatch)*smoothstep(0.,.5,e-abs(p.x)));
 }
`
const reflection=`
 vec3 cabinPoint=cameraPosition-lockAxis.xyz-vViewPosition*mat3(viewMatrix);
 reflectedLight.indirectSpecular=cabinImage(cabinPoint,world,span,
  reflectedLight.indirectSpecular,body,sun,tint);
`
function enclosure(){
 const lockAxis={value:new T.Vector4()},lockBounds={value:new T.Vector2()}
 return {key:'cargo',declarations,reflection,uniforms:{lockAxis,lockBounds}}
}
const outside=enclosure()
export function cabinMirror(riders){
 const cabin=enclosure(),{lockAxis,lockBounds}=cabin.uniforms
 for(const [rider] of riders)rider.children[0].material.userData.optical.enclosure=cabin
 return (spec,door)=>{
  lockAxis.value.set(spec.x,spec.y,spec.z+axis,Math.min(halfDoor,travel*door))
  lockBounds.value.set(spec.length/2,spec.diameter/2)
 }
}
