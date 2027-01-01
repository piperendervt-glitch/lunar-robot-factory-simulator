import * as T from 'three'
import {ground} from './terrain.mjs'
import {EARTH,MOON,SOIL} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {cinematicHardware} from './cinematic-hardware.mjs'

// Linear reflected radiance only. The directional lights already represent
// direct sunlight and Earthshine. Baking either disc here would count it twice.
const size=128,sectors=16
const fragment=`
 varying vec3 ray;
 uniform int kind;
 uniform vec3 upOrSun;
 uniform vec4 rings[${sectors}];
 uniform vec2 nadir;
 uniform vec4 firstDisk,secondDisk;
 uniform vec2 albedo;
 uniform float airglow;

 // Orthographic area of the illuminated sphere is insufficient at launch.
 // Intersect the reflection ray with the near side of each actual sphere.
 vec2 planet(vec3 d,vec4 disk){
  float c=clamp(dot(d,disk.xyz),-1.,1.);
  float edge=acos(c)-disk.w;
  float halfTexel=1./${size}.;
  if(edge>=halfTexel)return vec2(0.);
  vec3 q=d*c-disk.xyz;
  float r=sin(disk.w);
  vec3 n=normalize(q-d*sqrt(max(0.,r*r-dot(q,q))));
  // Limit the power of a disc smaller than the footprint.
  float area=min(1.,disk.w/halfTexel);
  float cover=(1.-smoothstep(-halfTexel,halfTexel,edge))*area*area;
  return vec2(max(0.,dot(n,upOrSun))*cover,cover);
 }

 float terrain(vec3 d){
  float index=fract(atan(d.y,d.x)/6.28318530718)*${sectors}.;
  int a=int(index)%${sectors};
  vec4 s=mix(rings[a],rings[(a+1)%${sectors}],fract(index));
  float horizontal=length(d.xy);
  if(d.z>horizontal*s.x)return 0.;
  float range=nadir.x*horizontal/max(-d.z,1.e-6);
  float light=mix(nadir.y,s.y,min(range/4.,1.));
  light=mix(light,s.z,clamp((range-4.)/12.,0.,1.));
  return mix(light,s.w,clamp((range-16.)/48.,0.,1.));
 }

 void main(){
  vec3 d=normalize(ray);
  float light;
  if(kind==0)light=terrain(d);
  else if(kind==1)light=step(dot(d,upOrSun),0.);
  else{
   vec2 nearBody=planet(d,firstDisk),farBody=planet(d,secondDisk);
   light=albedo.x*nearBody.x+(1.-nearBody.y)*albedo.y*farBody.x;
   if(airglow>0.){
    // The visible Earth in the flight sky has a blue atmospheric limb
    // even on the night side. Include that same rim on reflective parts.
    float a=acos(clamp(dot(d,firstDisk.xyz),-1.,1.))-firstDisk.w;
    float limb=exp(-abs(a)*24.);
    vec3 air=vec3(.37,.58,1.)*(.003*nearBody.y+.028*limb);
    gl_FragColor=vec4(vec3(light)+airglow*air,1.);
    return;
   }
  }
  gl_FragColor=vec4(vec3(light),1.);
 }
`

// Sample around the subject, not the camera. Use metre-wide finite
// differences for each patch. The sky test and solar visibility are the
// ones already computed by the lunar view for this neighbourhood.
function lunarProfile(u,{w,goal,fill,earthshine}){
 const {x,y,z}=goal,s=w.sun,[ex,ey,ez]=s.earthDir
 const height=Math.max(.5,z-ground(x,y,w))
 const light=(a,b)=>{
  const nx=ground(a-.5,b,w)-ground(a+.5,b,w)
  const ny=ground(a,b-.5,w)-ground(a,b+.5,w)
  const sun=Math.max(0,nx*s.x+ny*s.y+s.z)
  const earth=Math.max(0,nx*ex+ny*ey+ez)
  return (fill*sun+earthshine*earth)/(Math.hypot(nx,ny,1)*(fill+earthshine||1))
 }
 u.nadir.value.set(height,light(x,y))
 for(let i=0;i<sectors;i++){
  const phi=i*2*Math.PI/sectors,dx=Math.cos(phi),dy=Math.sin(phi)
  let horizon=0
  const ring=r=>{
   const a=x+r*dx,b=y+r*dy
   horizon=Math.max(horizon,(ground(a,b,w)-z)/r)
   return light(a,b)
  }
  const near=ring(4),middle=ring(16),far=ring(64)
  u.rings.value[i].set(horizon,near,middle,far)
 }
}

function disk(v,xyz,radius){
 const [x,y,z]=xyz,d=Math.hypot(x,y,z)
 return v.set(x/d,y/d,z/d,Math.asin(Math.min(1,radius/d)))
}

export function photoSky(renderer,preparing=()=>false){
 let generator,dome,u,target,last,updated=0,frames=0
 function init(){
  generator=new T.PMREMGenerator(renderer)
  dome=new T.Scene()
  // The opaque dome covers every face. Reuse one texture to avoid
  // r180's disposable PMREM background shader on each refresh.
  dome.background=new T.DataTexture(new Uint8Array([0,0,0,255]),1,1)
  dome.background.needsUpdate=true
  u={kind:{value:0},airglow:{value:0},upOrSun:{value:new T.Vector3()},nadir:{value:new T.Vector2()},
   rings:{value:Array.from({length:sectors},()=>new T.Vector4())},
   firstDisk:{value:new T.Vector4()},secondDisk:{value:new T.Vector4()},albedo:{value:new T.Vector2()}}
  dome.add(new T.Mesh(new T.BoxGeometry(2,2,2),new T.ShaderMaterial({
   uniforms:u,side:T.BackSide,depthTest:false,depthWrite:false,
   vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:fragment
  })))
 }
 function update(source,kind,film){
  const now=performance.now()
  if(last?.kind===kind&&last.film===film&&(++frames<4||now-updated<250))return
  const {w,goal,fill,earthshine,site,f}=source
  const direction=u.upOrSun.value
  let next={kind}
  if(kind===0){
   const {x,y,z}=goal,s=w.sun,ratio=fill/(fill+earthshine||1)
   if(last?.kind===kind&&last.rev===w.terrain.rev&&Math.hypot(last.x-x,last.y-y,last.z-z)<2&&
      Math.abs(last.ratio-ratio)<.01&&Math.abs(last.az-s.az)<.01&&Math.abs(last.el-s.el)<.001&&
      Math.abs(last.earthEl-s.earthEl)<.001&&Math.abs(last.ex-s.earthDir[0])<.01)return
   next={kind,x,y,z,rev:w.terrain.rev,ratio,az:s.az,el:s.el,earthEl:s.earthEl,ex:s.earthDir[0]}
   lunarProfile(u,source)
  }else if(kind===1){
   if(last?.kind===kind&&direction.distanceToSquared(site)<1e-4)return
   direction.copy(site)
  }else{
   const earth=disk(new T.Vector4(),f.earth,EARTH.radius),moon=disk(new T.Vector4(),f.moon,MOON.radius)
   const sun=new T.Vector3(...f.sunlight)
   const nearest=Math.hypot(...f.earth)<Math.hypot(...f.moon)
   const first=nearest?earth:moon,second=nearest?moon:earth
   if(last?.kind===kind&&last.film===film&&last.nearest===nearest&&direction.distanceToSquared(sun)<1e-4&&
      first.clone().sub(u.firstDisk.value).lengthSq()<1e-4&&second.clone().sub(u.secondDisk.value).lengthSq()<1e-4)return
   next.nearest=nearest
   u.airglow.value=film&&nearest?Math.min(1,first.w*3):0
   direction.copy(sun)
   u.firstDisk.value.copy(first)
   u.secondDisk.value.copy(second)
   u.albedo.value.set(.3,SOIL.albedo)
   if(!nearest)u.albedo.value.set(SOIL.albedo,.3)
  }
  next.film=film
  u.kind.value=kind
  const previous=target
  target=generator.fromScene(dome,0,.1,4,{size})
  previous?.dispose()
  updated=now;last=next;frames=0
 }
 return {
  withMap(scene,g,source,draw){
   if(!g?.localSky||g.level==='vr'||renderer.xr.isPresenting||!source)return draw()
   if(!generator)init()
   const kind=source.f?2:source.site?1:0
   // An offscreen warm-up needs the real cube layout, but must not
   // advance the four-frame refresh cadence of the displayed scene.
   if(!target||!preparing())update(source,kind,kind===2&&cinematicHardware(g))
   const {environment,environmentIntensity,environmentRotation}=scene
   const rotation=environmentRotation.clone()
   const irradiance=kind===2?SENSOR:kind===1?
    source.intensity*.045*Math.max(0,source.sun.dot(source.site)):
    SENSOR*SOIL.albedo*(source.fill+source.earthshine)
   try{
    scene.environment=target.texture
    scene.environmentIntensity=g.bounce===false?0:irradiance/Math.PI
    environmentRotation.set(0,0,0)
    return draw()
   }finally{
    scene.environment=environment
    scene.environmentIntensity=environmentIntensity
    environmentRotation.copy(rotation)
   }
  }
 }
}
