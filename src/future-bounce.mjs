// Indirect illumination for the tour. Both eyes share the same survey,
// solar depth maps, and four height slices of directional irradiance.
// No readback of the shadow buffer or CPU ray cast per vehicle.
import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {SENSOR} from './exposure.mjs'
import {directions} from './future-bounce-samples.mjs'
import {lockSun,panelLight} from './future-lock-light.mjs'
import {sunGrid,apronFlux} from './future-sun-grid.mjs'
import {cargoLighting} from './future-lighting.mjs'
import {workLightVolume,roomFunctions,arcOutput,shutter,trolleyX,bridgeY} from './future-room-light.mjs'

// One diffuse return from the nearby sunlit patches. Use their actual
// pose and the solar depth map, never the visibility of the observer.
// Area/(pi*d²+area) is the view factor of a facing circular disk.
const cabinFlux=`
 #if NUM_DIR_LIGHT_SHADOWS > 0
 uniform mat4 cabinFrame,cabinShadow;
 float cabPatch(vec3 at,vec3 n,vec3 sun,vec3 p,vec3 normal,float area,float albedo){
  vec3 dir=p-at;
  float d2=dot(dir,dir);
  dir*=inversesqrt(max(.0001,d2));
  float projected=saturate(dot(n,dir))*saturate(-dot(normal,dir));
  float light=saturate(dot(sun,normal));
  if(projected*light<=0.)return 0.;
  vec4 probe=cabinFrame*vec4(p+.014*normal,1.);
  vec3 q=(cabinShadow*probe).xyz;
  if(any(greaterThan(abs(q-.5),vec3(.5))))return 0.;
  float depth=unpackRGBAToDepth(textureLod(directionalShadowMap[0],q.xy,0.));
  return step(q.z,depth+.000003)*albedo*light*projected*area/(3.14159*d2+area);
 }
 float cabReturn(vec3 pos,vec3 normal,vec3 sunDir){
  vec3 at=(pos-cabinFrame[3].xyz)*mat3(cabinFrame);
  vec3 n=normal*mat3(cabinFrame),sun=sunDir*mat3(cabinFrame);
  bool front=at.x>-.42;
  float x=front?.213:-1.09,y=front?.548:.485,z=front?.72:.92;
  vec3 up=vec3(0.,0.,1.),side=vec3(0.,1.,0.);
  // Step, deck, upright, lap and shoulder. Each patch represents only
  // the visible portion of one surface, in square metres.
  float light=cabPatch(at,n,sun,vec3(front?.403:-.403,.954,z+.01),up,.114,.19);
  light+=cabPatch(at,n,sun,vec3(x+.19,y-.34,z+.01),up,.155,.28);
  // The two inner legs of the grab rails are 52 mm in diameter.
  // The visible sunward sectors turn towards the passenger.
  vec3 forward=vec3(1.,0.,0.);
  light+=cabPatch(at,n,sun,vec3(-.843,.908,1.46),forward,.028,.36);
  light+=cabPatch(at,n,sun,vec3(.049,.908,1.37),forward,.021,.36);
  light+=cabPatch(at,n,sun,vec3(-.843,1.015,1.19),forward,.026,.32);
  light+=cabPatch(at,n,sun,vec3(.049,1.015,1.14),forward,.022,.32);
  light+=cabPatch(at,n,sun,vec3(x+.09,y+.128,z+.555),normalize(vec3(.18,.5,.85)),.061,.386);
  light+=cabPatch(at,n,sun,vec3(x-.462,y+.126,z+.95),normalize(vec3(.91,.31,.27)),.054,.465);
  light+=cabPatch(at,n,sun,vec3(front?-1.26:.035,.55,front?1.84:1.65),
   normalize(vec3(front?1.:-1.,.42,.21)),.093,.465);
  return light;
 }
 #endif
`
const layers=5
const lookup=`
 uniform vec3 soilGrid[3];
 vec2 soilCoord(vec2 xy,int k){
  vec3 field=soilGrid[k];
  return (xy-field.xy)/field.z+.5;
 }
 int soilLevel(vec2 xy){
  vec2 q=abs(soilCoord(xy,0)-.5);
  if(max(q.x,q.y)<.48)return 0;
  q=abs(soilCoord(xy,1)-.5);
  return max(q.x,q.y)<.48?1:2;
 }
 vec2 soilUV(vec2 xy,float layer,int k){
  vec2 p=clamp(soilCoord(xy,k),vec2(.013),vec2(.987));
  return (p+vec2(float(k),layer))/vec2(3.,${layers}.);
 }
`
const collect=lookup+`
 #include <packing>
 uniform sampler2D survey,nearMap,farMap;
 uniform mat4 nearMatrix,farMatrix;
 uniform bool depthReady;
 uniform float resolution;
 // Bilinear interpolation of surveyed heights. Three's packed orthographic
 // shadow maps record the actual silhouettes, including wheel openings.
 vec3 sampleSoil(vec2 xy){
  vec2 ij=clamp((xy-vec2(120.,-2480.))*.5,vec2(0.),vec2(510.99,638.99));
  ivec2 a=ivec2(floor(ij));vec2 f=fract(ij);
  return mix(mix(texelFetch(survey,a,0).rgb,texelFetch(survey,a+ivec2(1,0),0).rgb,f.x),
    mix(texelFetch(survey,a+ivec2(0,1),0).rgb,texelFetch(survey,a+ivec2(1,1),0).rgb,f.x),f.y);
 }
 bool covers(vec3 q){return all(lessThan(abs(q-.5),vec3(.498)));}
 void main(){
  vec2 uv=gl_FragCoord.xy/resolution;
  int k=int(uv.x);
  vec3 grid=soilGrid[k];
  vec2 xy=grid.xy+(fract(uv)-.5)*grid.z;
  vec3 field=sampleSoil(xy);
  float z=field.x,lit=1.;
  vec2 slope=vec2(dFdx(z),dFdy(z))*resolution/grid.z;
  if(depthReady){
   vec3 q=(nearMatrix*vec4(xy,z+.064,1.)).xyz;
   if(covers(q))lit=step(q.z,unpackRGBAToDepth(textureLod(nearMap,q.xy,0.))+.00001);
   else{
    q=(farMatrix*vec4(xy,z+.174,1.)).xyz;
    if(covers(q))lit=step(q.z,unpackRGBAToDepth(textureLod(farMap,q.xy,0.))+.00003);
   }
  }
  gl_FragColor=vec4(z,field.g*lit+field.b,clamp(slope,vec2(-.6),vec2(.6)));
 }`
const integrate=lookup+`
 uniform sampler2D groundFlux;
 uniform vec3 rays[96];
 uniform int count;
 uniform float cells;
 vec4 groundAt(vec2 xy){
  int k=soilLevel(xy);
  vec2 p=clamp(soilCoord(xy,k),vec2(.007),vec2(.993));
  return textureLod(groundFlux,vec2((p.x+float(k))/3.,p.y),0.);
 }
 void main(){
  vec2 uv=gl_FragCoord.xy/cells;
  vec3 grid=soilGrid[int(uv.x)];
  vec2 xy=grid.xy+(fract(uv)-.5)*grid.z;
  vec4 base=groundAt(xy);
  int layer=int(uv.y);
  if(layer==0){gl_FragColor=base;return;}
  float height=layer==1?.4:layer==2?1.:layer==3?1.6:5.5;
  vec4 sides=vec4(0.);
  for(int i=0;i<count;i++){
   vec3 d=rays[i];
   float drop=dot(base.zw,d.xy)-d.z;
   if(drop<=.01)continue;
   vec2 hit=xy+d.xy*min(height/drop,64.);
   vec4 q=groundAt(hit);
   float flux=q.y*step(q.x,base.x+height+.3);
   sides+=flux*max(vec4(0.),vec4(d.xy,-d.xy));
  }
  gl_FragColor=sides*(2./float(count));
 }`
const receive=lookup+`
 uniform sampler2D tourFlux;
 uniform float doorWidth;
 vec4 incident(vec3 point,vec3 n,vec3 ray,float rough){
  int k=soilLevel(point.xy);
  vec2 uv=soilUV(point.xy,0.,k);
  vec4 soil=textureLod(tourFlux,uv,0.);
  float h=max(0.,point.z-soil.x);
  float index=1.+clamp((h-.4)/.6,0.,2.)+clamp((h-1.6)/3.9,0.,1.);
  vec2 stepUV=vec2(0.,1./${layers}.);
  vec4 sides=mix(textureLod(tourFlux,uv+floor(index)*stepUV,0.),
    textureLod(tourFlux,uv+ceil(index)*stepUV,0.),fract(index));
  float avg=dot(sides,vec4(.5));
  vec2 hxy=n.xy/max(.001,length(n.xy));
  float horizontal=max(0.,.5*avg+.5*dot(sides.xy-sides.zw,hxy)
    +.25*dot(sides,vec4(1.,-1.,1.,-1.))*(hxy.x*hxy.x-hxy.y*hxy.y));
  float down=1.-n.z;
  float diffuse=mix(horizontal,.5*avg,abs(n.z))*down;
  // A rough reflector averages the illuminated band. Polished metal
  // looks up the ground at the mirror ray, and sees black above the horizon.
  float slope=dot(soil.zw,ray.xy)-ray.z;
  vec2 hit=point.xy+ray.xy*min(60.,h/max(.01,slope));
  vec4 pixel=textureLod(tourFlux,soilUV(hit,0.,soilLevel(hit)),0.);
  float shine=mix(pixel.y,avg,rough*rough)*smoothstep(-.33*rough,.02+.33*rough,slope);
  return vec4(vec3(diffuse),shine)*${SENSOR.toFixed(1)};
 }`
function quad(uniforms,fragmentShader){
 return new FullScreenQuad(new T.ShaderMaterial({uniforms,fragmentShader,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false,toneMapped:false}))
}
function target(w,h){
 return new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false})
}
export function bounceField(renderer,scene,sun,ground,direction,plan){
 const far=scene.children.find(o=>o.isDirectionalLight&&o!==sun&&!o.intensity)
 const source=target(1,1),result=target(1,1)
 const soilGrid={value:[32,160,1536].map(d=>new T.Vector3(0,0,d))}
 soilGrid.value[2].set(632,-1840,1536)
 const map={soilGrid,survey:{value:sunGrid(ground,direction,plan)},nearMap:{value:null},farMap:{value:null},
  nearMatrix:{value:new T.Matrix4()},farMatrix:{value:new T.Matrix4()},resolution:{value:128},depthReady:{value:false}}
 const table=n=>new Float32Array([...directions(n).flat(),...Array(3*(96-n)).fill(0)])
 const full=table(96),light=table(48)
 const sample={soilGrid,groundFlux:{value:source.texture},cells:{value:64},rays:{value:full},count:{value:96}}
 const floor=quad(map,collect),sum=quad(sample,integrate)
 const volume=workLightVolume({sun:direction,apron:apronFlux(map.survey.value,plan.airlock)})
 const workshop={value:null},workLights={value:false}
 const doorWidth={value:0}
 const processLight={value:new T.Vector4()}
 const uniforms={doorWidth,soilGrid,tourFlux:{value:result.texture},workshop,workLights,processLight}
 // The card preparation can be interrupted. Retain the partially
 // integrated grid, and resume only when a desktop view needs it.
 function advance(budget=4){
  const end=performance.now()+budget
  while(!workshop.value&&performance.now()<end){
   const q=volume.next()
   if(q.done)workshop.value=q.value
  }
 }
 function* prepare(){
  while(!workshop.value){advance();yield}
 }
 function update(eye,g,door=0,time=0){
  processLight.value.set(arcOutput(time),shutter(time),trolleyX(time),bridgeY(time))
  doorWidth.value=4.7*door
  const fullRoom=!g.tourVR&&g.density>=2
  const nearLock=Math.abs(eye.x-plan.airlock.x)<13&&Math.abs(eye.y-plan.airlock.y)<7
  if(!workshop.value&&(fullRoom||nearLock))advance(fullRoom?3:1)
  workLights.value=(fullRoom||nearLock)&&!!workshop.value
  const cells=g.tourVR?40:64
  // Snap the survey to its own grid, not the two independently moving eyes.
  for(const v of soilGrid.value.slice(0,2)){
   const pitch=v.z/cells
   v.x=pitch*Math.round(eye.x/pitch)
   v.y=pitch*Math.round(eye.y/pitch)
  }
  map.depthReady.value=!!(sun.castShadow&&sun.shadow.map&&far.shadow.map)
  map.nearMap.value=sun.shadow.map?.texture??null
  map.farMap.value=far.shadow.map?.texture??null
  map.nearMatrix.value.copy(sun.shadow.matrix)
  map.farMatrix.value.copy(far.shadow.matrix)
  const fine=g.level==='photoreal'
  sample.rays.value=fine?full:light
  sample.count.value=fine?96:48
  sample.cells.value=cells
  map.resolution.value=2*cells
  source.setSize(6*cells,2*cells)
  result.setSize(3*cells,layers*cells)
  const old=renderer.getRenderTarget()
  try{
   renderer.setRenderTarget(source);floor.render(renderer)
   renderer.setRenderTarget(result);sum.render(renderer)
  }finally{renderer.setRenderTarget(old)}
 }
 function tune(shader,metal=true,room=metal){
  const {factory,airlock:lock,hall}=plan
  Object.assign(shader.uniforms,uniforms)
  const indoor=room?`
    if(workLights){
     if(abs(bay.x)<35.&&bay.y> -92.&&bay.y<98.&&bay.z>=0.&&bay.z<26.){
      skyReturn+=indoorLight(bay,false,N,viewRay*mat3(viewMatrix),material.roughness);
     }
     vec3 vault=pos-vec3(${hall.x}.,${hall.y}.,${hall.z});
     vec3 cap=vec3(vault.x,max(abs(vault.y)-30.,0.),max(vault.z-8.,0.));
     if(dot(cap,cap)<411.&&vault.z>=0.){
      skyReturn+=indoorLight(vault,true,N,viewRay*mat3(viewMatrix),material.roughness);
     }
    }else`:''
  const origin=`vec3(${lock.x}.,${lock.y}.,${lock.z})`
  if(metal){
   // Preserve finish contrast on the solar image of the opening. Roll
   // off the lining highlights before scatter integrates nearby taps.
   shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(vFinish.x>=128.){
     float L=luminance(outgoingLight)/${SENSOR.toFixed(1)};
     vec3 lining=cameraPosition-vViewPosition*mat3(viewMatrix)-${origin};
     if(L>.005&&lining.y>.7&&lining.x>1.&&lining.z<4.9){
      // Keep the mid-slope of the sunlit lining. Saturating all bright
      // luminances alike would erase the screws and folds of the wrap.
      float roll=.005+.0092*(1.-exp(-8.6*(L-.005)));
      float tooth=clamp(1.+.32*(luminance(diffuseColor.rgb)-.62),.88,1.07);
      roll*=mix(1.,tooth,smoothstep(.005,.044,L));
      float span=smoothstep(.7,1.6,lining.y)*smoothstep(1.,2.2,lining.x)
       *(1.-smoothstep(4.54,4.9,lining.z));
      outgoingLight*=mix(1.,roll/L,span);
     }
    }
    $&
   `)
  }
  if(room){
   shader.fragmentShader=shader.fragmentShader
    .replace('float solarVisibility(){',lockSun+'\n$&')
    .replace('if(receiveShadow)directLight.color*=solarVisibility();',`if(receiveShadow){
     vec3 local=cameraPosition-vViewPosition*mat3(viewMatrix)-${origin};
     float vis=solarVisibility();
     if(local.x<9.48&&local.x> -9.5&&abs(local.y)<3.91&&local.z<6.17&&local.z>=-.04)
      vis=lockDisc(local,directLight.direction*mat3(viewMatrix),doorWidth/4.7,vis);
     directLight.color*=vis;
    }`)
  }
  shader.fragmentShader=receive+(room?panelLight+roomFunctions:'')+'\n'+shader.fragmentShader.replace('#include <lights_fragment_maps>',`$&
   {
    vec3 viewRay=reflect(-geometryViewDir,geometryNormal);
    vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec4 skyReturn=incident(pos,geometryNormal*mat3(viewMatrix),viewRay*mat3(viewMatrix),material.roughness);
    // Repeated service strips are evaluated at the nearest real fixture.
    // The three focused work lights remain separate direct sources.
    vec3 N=geometryNormal*mat3(viewMatrix);
    vec3 bay=pos-vec3(${factory.x}.,${factory.y}.,${factory.z});
    ${indoor} if(abs(bay.x)<34.&&abs(bay.y)<95.&&bay.z<24.){
     float sx=bay.x<0.?-1.:1.;
     float f=abs(bay.x)>21.?.0:1.;
     vec3 toward=vec3(sx*mix(31.94,10.68,f),7.*clamp(round(bay.y/7.),-12.,12.),mix(11.518,16.361,f))-bay;
     float incidence=max(dot(N,normalize(toward)),0.);
     float edge=1.-smoothstep(84.,95.,abs(bay.y));
     skyReturn.rgb+=vec3(1.,.935,.816)*${SENSOR.toFixed(1)}*edge*incidence*3.8/(20.+dot(toward,toward));
    }
    ${room?`
    vec3 cabin=pos-${origin};
    if(abs(cabin.x)<9.68&&abs(cabin.y)<3.94&&cabin.z<6.19&&cabin.z>=-.04){
     float open=doorWidth/4.7;
     if(workLights)skyReturn=lockLight(cabin,N,viewRay*mat3(viewMatrix),material.roughness,open);
     else skyReturn*=open;
     skyReturn.rgb+=panelLight(cabin,N,vec3(9.27,0.,5.27),vec3(-1.,0.,0.),1.92,vec3(261.,378.,566.));
     skyReturn.rgb+=panelLight(cabin,N,vec3(2.55,-2.93,2.04),vec3(0.,1.,0.),.48,vec3(244.,487.,339.));
     skyReturn.rgb+=panelLight(cabin,N,vec3(.83,-2.93,2.04),vec3(0.,1.,0.),.48,vec3(249.,354.,557.));
    }`:''}
    ${metal&&plan.lander?'if(workLights)'+cargoLighting(plan.pads[plan.lander.pad]):''}
    irradiance+=skyReturn.rgb${metal?'*access.y':''};
    radiance+=vec3(skyReturn.a*RECIPROCAL_PI);
   }`)
 }
 const used=new WeakSet()
 function install(m){
  if(!m?.isMeshStandardMaterial||used.has(m))return
  used.add(m)
  const old=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+(m.userData.cabMatrix?'-tour-cabin':'-tour-return')
  m.onBeforeCompile=(shader,r)=>{
   old.call(m,shader,r)
   tune(shader,false,!!(m.userData.room||m.userData.optical))
   if(!m.userData.optical)return
   shader.fragmentShader='#define TOUR_IRRADIANCE\n'+shader.fragmentShader
   if(!m.userData.cabMatrix)return
   shader.uniforms.cabinFrame={value:m.userData.cabMatrix}
   shader.uniforms.cabinShadow={value:sun.shadow.matrix}
   shader.fragmentShader=shader.fragmentShader
    .replace('#include <shadowmap_pars_fragment>','$&\n'+cabinFlux)
    .replace('irradiance+=skyReturn.rgb;',`
    #if NUM_DIR_LIGHT_SHADOWS > 0
     if(abs(vSuit.y-.94)<.001){
      vec3 light=directionalLights[0].direction*mat3(viewMatrix);
      skyReturn.rgb+=directionalLights[0].color*cabReturn(pos,N,light);
     }
    #endif
    $&`)
  }
 }
 return {tune,install,update,prepare}
}
