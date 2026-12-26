import * as T from 'three'
import {rayLight,rayUniforms,rayDeclarations,rayRead} from './ray-light.mjs'

// The small target contains the *current* camera's opaque receivers. Negative
// alpha is axial depth in metres. Only regolith writes non-negative RGB,
// and only its direct diffuse term is allowed to illuminate a neighbour.
// Negative x outside the main camera (e.g. an inspection mirror), zero
// while collecting depth, and the inverse width during the colour pass.
const field={value:null},image={value:new T.Vector4(-1,0,0,0)},settings={value:new T.Vector3()}
const sample=`
 uniform sampler2D localField;
 uniform vec4 localImage;
 uniform vec3 localSettings;
 vec4 neighbourhood(vec3 p,vec3 n){
  if(localImage.x<=0.||-p.z>32.)return vec4(-1.,-1.,-1.,1.);
  vec2 uv=gl_FragCoord.xy*localImage.xy;
  vec2 dims=vec2(textureSize(localField,0));
  vec2 stepUV=localImage.zw/dims;
  float pixel=-p.z*stepUV.y;
  float occlusion=0.,weight=0.;
  vec3 ground=vec3(0.);
  vec2 axis=vec2(1.,0.);
  for(int j=0;j<8;j++){
   float radius=min(22.,.34/pixel)*(.15+.11*float(j));
   vec2 t=(floor(uv*dims+axis*max(1.,radius))+.5)/dims;
   axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
   if(any(greaterThan(abs(t-.5),vec2(.5))))continue;
   vec4 hit=textureLod(localField,t,0.);
   if(hit.a>=0.)continue;
   vec3 d=p*(hit.a/p.z-1.)-vec3((t-uv)*localImage.zw*hit.a,0.);
   float r=max(.001,length(d));
   float c=max(0.,(dot(n,d)-max(.002,pixel*.35))/r);
   occlusion+=c*(1.-smoothstep(.05,.35,r));
   if(hit.r>=0.){
    float k=c*(1.-smoothstep(.4,1.5,r));
    ground+=k*hit.rgb;
    weight+=k;
   }
  }
  float visibility=1.-localSettings.x*.6*occlusion/8.;
  return vec4(weight>.02?ground/weight:vec3(-1.),visibility);
 }
 #if NUM_HEMI_LIGHTS > 0
 vec3 groundReturn(HemisphereLight h,vec3 n,vec4 samples){
  vec3 base=getHemisphereLightIrradiance(h,n);
  if(localSettings.y==0.||samples.r<0.||dot(h.skyColor,vec3(1.))>0.)return base;
  float viewFactor=.5-.5*dot(n,h.direction);
  vec3 measured=min(PI*samples.rgb,vec3(localSettings.z));
  return mix(base,viewFactor*measured,.5);
 }
 #endif
`

// A cached three program can outlive a switch through another quality
// setting. Supply the same uniform handles even to the plain variant.
export function localLight(sh,m){
 Object.assign(sh.uniforms,{localField:field,localImage:image,localSettings:settings})
 if(m.defines.PHOTO_ENV)sh.fragmentShader=sh.fragmentShader.replace(
  '#include <lights_fragment_maps>','$&\niblIrradiance=vec3(0.);')
 if(m.defines.PHOTO_RAYS)traced(sh)
 if(!m.defines.PHOTO_FIELD)return
 sh.fragmentShader=sh.fragmentShader
  .replace('#include <lights_pars_begin>','$&\n'+sample)
  .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
  .replace('IncidentLight directLight;',`vec3 sunlitSoil=vec3(0.);
   vec4 irradianceSample=neighbourhood(-vViewPosition,normal);
   $&`)
  .replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )',
   'groundReturn(hemisphereLights[ i ],geometryNormal,irradianceSample)')
  .replace('getDirectionalLightInfo( directionalLight, directLight );',`$&
   #if UNROLLED_LOOP_INDEX == 0
    sunlitSoil=reflectedLight.directDiffuse;
   #elif UNROLLED_LOOP_INDEX == 2 && NUM_DIR_LIGHTS == 3
    directLight.color*=irradianceSample.a;
   #endif`)
  .replace(/(getDirectionalLightInfo\([\s\S]*?RE_Direct\( directLight,[^;]+;)/,`$1
   #if UNROLLED_LOOP_INDEX == 0
    sunlitSoil=max(vec3(0.),reflectedLight.directDiffuse-sunlitSoil);
   #endif`)
  .replace('#include <aomap_fragment>',`$&
   reflectedLight.indirectDiffuse*=irradianceSample.a;
   reflectedLight.indirectSpecular*=irradianceSample.a;`)
  .replace('#include <opaque_fragment>',`$&
   if(localImage.x==0.)gl_FragColor=vec4(${m.userData.soil?'sunlitSoil':'vec3(-1.)'},-vViewPosition.z);`)
}

// Exchange the assumed ground light, ambient light and environment map for
// what the rays found. A camera without traced light (an inspection mirror)
// has rayTile.w = 0 and keeps the assumptions.
function traced(sh){
 Object.assign(sh.uniforms,rayUniforms)
 sh.fragmentShader=rayDeclarations+sh.fragmentShader
  .replace('#include <lights_pars_begin>',`$&
   ${rayRead}
   vec3 rayGround=vec3(0.);
   #if NUM_HEMI_LIGHTS > 0
   vec3 rayHemisphere(HemisphereLight h,vec3 n){
    // The light with a black sky is the assumed sunlit ground.
    if(rayTile.w>0.&&rayMode.z>0.&&dot(h.skyColor,vec3(1.))==0.)return vec3(0.);
    return getHemisphereLightIrradiance(h,n);
   }
   #endif`)
  .replace('#include <lights_fragment_begin>',T.ShaderChunk.lights_fragment_begin)
  .replace('IncidentLight directLight;',`float rayDistance=length(vViewPosition);
   vec2 raySlope=vec2(dFdx(rayDistance),dFdy(rayDistance));
   vec4 rayDiffuse=vec4(0.),rayGlossy=vec4(0.);
   #if NUM_HEMI_LIGHTS > 0
    vec3 rayUp=hemisphereLights[0].direction;
    // Ratio of open ground seen by the detailed and by the plain normal.
    float rayBelow=.62-.5*dot(nonPerturbedNormal,rayUp);
    float rayDetail=clamp((.62-.5*dot(normal,rayUp))/rayBelow,.35,2.6);
   #else
    float rayBelow=.6,rayDetail=1.;
   #endif
   if(rayTile.w>0.&&rayMode.x+rayMode.z>0.){
    rayTaps(inverseTransformDirection(nonPerturbedNormal,viewMatrix),rayDistance,raySlope,rayDiffuse,rayGlossy);
   }
   rayGround=rayMode.z>0.&&rayTile.w>0.?min(rayDiffuse.rgb/max(.3,rayBelow),hemisphereLights[0].groundColor):hemisphereLights[0].groundColor*RECIPROCAL_PI;
   $&`)
  .replace('getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )','rayHemisphere( hemisphereLights[ i ], geometryNormal )')
  .replace('getAmbientLightIrradiance( ambientLightColor )','(rayTile.w>0.&&rayMode.z>0.?rayAmbient:getAmbientLightIrradiance( ambientLightColor ))')
  .replace('#include <lights_fragment_maps>',`$&
   if(rayTile.w>0.){
    if(rayDiffuse.a>0.){
     vec3 incident=PI*rayDiffuse.rgb*rayDetail;
     #ifdef SHELL_OPTICS
      // Limit rare bright secondary samples at a discontinuity in
      // the quarter-density field. Leave earthshine untouched.
      float meanGround=max(.00001,luminance(hemisphereLights[0].groundColor));
      incident/=sqrt(1.+pow2(.73*luminance(incident)/meanGround));
     #endif
     irradiance+=incident;
    }
    #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
    if(rayMode.x>0.){
     // The map still supplies the relief that the coarse ray missed.
     vec3 plainMap=getIBLRadiance(geometryViewDir,nonPerturbedNormal,material.roughness);
     vec3 relief=radiance-plainMap;
     float open=rayDiffuse.a>0.?clamp(dot(rayDiffuse.rgb,vec3(.33))/max(1e-6,rayBelow*dot(hemisphereLights[0].groundColor*RECIPROCAL_PI,vec3(.33))),0.,1.):1.;
     vec3 found=rayGlossy.a>0.?rayGlossy.rgb:rayMode.z>0.?rayDiffuse.rgb:plainMap;
     radiance=max(vec3(0.),found+relief*open);
     #ifdef USE_CLEARCOAT
      clearcoatRadiance=min(clearcoatRadiance,found+relief*open);
     #endif
    }
    #endif
   }`)
}

// Three serializes defines in insertion order. Returning to the same set
// via individual toggles must produce exactly the same program key.
export function photoFlag(m,key,on){
 if(!!m.defines[key]===on)return
 if(on){
  const d=m.defines
  d[key]=1
  for(const k of Object.keys(d).filter(k=>k.startsWith('PHOTO_')).sort()){
   delete d[k]
   d[k]=1
  }
 }
 else delete m.defines[key]
 m.needsUpdate=true
}

export function nearLight(renderer){
 let target
 const rays=rayLight(renderer)
 if(typeof __QA__!=='undefined'&&__QA__)globalThis.rtLight=rays
 const touched=new Set(),transparent=new Set()
 function configure(scene,g){
  transparent.clear()
  const source=scene.userData.groundFlux
  const ao=!!g?.indirectAO&&g.ao!==false,reflect=!!g?.screenBounce&&g.bounce!==false&&source>0
  const trace=!!g?.rayTracing&&source!=null&&rays.begin(scene)&&!!scene.userData.rays
  const active=source!=null&&!scene.userData.distant&&(ao||reflect)&&!trace
  const env=source!=null&&!!(g?.localSky||g?.screenBounce)&&g.bounce!==false
  function update(m){
   if(active&&m?.transparent&&m.colorWrite)transparent.add(m)
   if(!m?.userData?.soil&&!m?.userData?.hardware)return
   photoFlag(m,'PHOTO_FIELD',active)
   photoFlag(m,'PHOTO_ENV',env)
   photoFlag(m,'PHOTO_RAYS',trace)
   touched.add(m)
  }
  if(active||env||trace)scene.traverseVisible(o=>{
   if(Array.isArray(o.material))o.material.forEach(update)
   else update(o.material)
  })
  else if(touched.size){
   for(const m of touched)update(m)
   touched.clear()
  }
  return {source,active,ao,reflect,trace}
 }
 function render(scene,camera,g,width,height,draw,lighting=configure(scene,g),eye=0,turn=0){
  const {source,active,ao,reflect,trace}=lighting
  if(trace){
   try{
    rays.frame(scene,camera,width,height,scene.userData.rays,{eye,headset:!!g.headset,turn})
    return rays.raster(draw)
   }finally{rays.stop()}
  }
  if(!active)return draw()
  target??=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  target.setSize(Math.ceil(width/4),Math.ceil(height/4))
  const previous=renderer.getRenderTarget(),auto=renderer.shadowMap.autoUpdate
  field.value=null
  image.value.set(0,0,0,0)
  settings.value.set(+ao,+reflect,source)
  try{
   renderer.setRenderTarget(target)
   // Blending a translucent plume into a negative depth would create
   // fictitious surfaces. Preserve the normal shadow caster list.
   try{
    for(const m of transparent)m.colorWrite=false
    renderer.render(scene,camera)
   }finally{
    // Both eyes share this set until configure() starts the next view.
    for(const m of transparent)m.colorWrite=true
   }
   renderer.shadowMap.autoUpdate=false
   field.value=target.texture
   const e=camera.projectionMatrix.elements
   image.value.set(1/width,1/height,2/e[0],2/e[5])
   renderer.setRenderTarget(previous)
   return draw()
  }finally{
   field.value=null
   image.value.set(-1,0,0,0)
   renderer.shadowMap.autoUpdate=auto
   renderer.setRenderTarget(previous)
  }
 }
 render.configure=configure
 render.rays=rays
 return render
}
