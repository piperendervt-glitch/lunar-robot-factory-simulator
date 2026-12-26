// Indirect illumination for the tour. Both eyes share the same survey,
// solar depth maps, and four height slices of directional irradiance.
// No readback of the shadow buffer or CPU ray cast per vehicle.
import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {SENSOR} from './exposure.mjs'
import {directions} from './future-bounce-samples.mjs'
import {sunGrid} from './future-sun-grid.mjs'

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
 const uniforms={soilGrid,tourFlux:{value:result.texture}}
 function update(eye,g){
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
 function tune(shader,metal=true){
  const factory=plan.factory,lock=plan.airlock
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=receive+'\n'+shader.fragmentShader.replace('#include <lights_fragment_maps>',`$&
   {
    vec3 viewRay=reflect(-geometryViewDir,geometryNormal);
    vec3 pos=cameraPosition-vViewPosition*mat3(viewMatrix);
    vec4 skyReturn=incident(pos,geometryNormal*mat3(viewMatrix),viewRay*mat3(viewMatrix),material.roughness);
    // Repeated service strips are evaluated at the nearest real fixture.
    // The three focused work lights remain separate direct sources.
    vec3 N=geometryNormal*mat3(viewMatrix);
    vec3 bay=pos-vec3(${factory.x}.,${factory.y}.,${factory.z});
    if(abs(bay.x)<34.&&abs(bay.y)<95.&&bay.z<24.){
     float sx=bay.x<0.?-1.:1.;
     float f=abs(bay.x)>21.?.0:1.;
     vec3 toward=vec3(sx*mix(31.94,10.68,f),10.*clamp(round(.1*bay.y),-8.,8.),mix(11.518,16.361,f))-bay;
     float incidence=max(dot(N,normalize(toward)),0.);
     float edge=1.-smoothstep(80.,95.,abs(bay.y));
     skyReturn.rgb+=vec3(1.,.935,.816)*${SENSOR.toFixed(1)}*edge*incidence*3.8/(20.+dot(toward,toward));
    }
    vec3 cabin=pos-vec3(${lock.x}.,${lock.y}.,${lock.z});
    if(abs(cabin.x)<10.&&abs(cabin.y)<3.45&&cabin.z<6.){
     vec3 wall=vec3(cabin.x,sign(cabin.y)*2.53,2.61)-cabin;
     float k=max(0.,dot(N,normalize(wall)));
     skyReturn.rgb+=vec3(1.,.97,.91)*${SENSOR.toFixed(1)}*(.024*k/(1.+dot(wall,wall)));
    }
    irradiance+=skyReturn.rgb${metal?'*access.y':''};
    radiance+=vec3(skyReturn.a*RECIPROCAL_PI);
   }`)
 }
 const used=new WeakSet()
 function install(m){
  if(!m?.isMeshStandardMaterial||used.has(m))return
  used.add(m)
  const old=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.customProgramCacheKey=()=>key+'-tour-return'
  m.onBeforeCompile=(shader,r)=>{old.call(m,shader,r);tune(shader,false)}
 }
 return {tune,install,update}
}
