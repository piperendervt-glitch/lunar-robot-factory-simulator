import * as T from 'three'
import {grainFilter,grainShadows} from './grain-shadow.mjs'
import {launchGLSL} from './future-grain-launch.mjs'
import {volumeRead} from './future-sun-volume.mjs'

// Also used by the independent tyre spray at the landing apron.
export function grainLight(sun,far,lookup,{tourFlux,soilGrid},light){
 const {uniforms,refresh}=grainShadows(sun,far)
 // A standalone rig without a survey has no replacement for a fixed
 // depth. Keep all four hardware depth taps in that configuration.
 const vertex=volumeRead+grainFilter(!!light?.surveyLight)+lookup+`
  uniform sampler2D tourFlux;
  float grainReturn(vec3 p){
   vec2 uv=soilUV(p.xy,1.,soilLevel(p.xy));
   vec4 sides=textureLod(tourFlux,uv,0.);
   return dot(sides,vec4(.785398));
  }
  float grainLight(vec3 p){
   return min(siteDisc(p),grainSun(p))+grainReturn(p);
  }`
 return {uniforms:{...uniforms,...light,soilGrid,tourFlux},refresh,vertex}
}

// Per car, four layers along the solar direction. The coordinate system
// is in metres. The lower and upper halves of the texture follow separate
// vehicles. Interpolate the *optical depth* before applying Beer-Lambert.
const basis=`
 uniform mat3 dustBasis;
 uniform vec3 dustOrigin[2];
 uniform int dustCount;
 vec3 solarCell(vec3 p,int car){
  vec3 d=dustBasis*(p-dustOrigin[car]);
  return vec3(d.x/32.+.5,d.y/8.+.5,d.z/8.+2.);
 }`
const receive=basis+`
 uniform sampler2D dustTau;
 float dustPath(vec3 p,int car){
  vec3 uv=solarCell(p,car);
  if(any(greaterThan(abs(uv.xy-.5),vec2(.485)))||uv.z>=4.)return 0.;
  vec4 w=clamp(vec4(1.,2.,3.,4.)-uv.z,0.,1.);
  vec2 q=vec2(uv.x,(uv.y+float(car))*.5);
  // Two 1:2:1 filters give 1:4:6:4:1. Bilinear samples 1.2 cells
  // off centre combine each pair of outer taps in one fetch.
  vec2 h=1.2/vec2(textureSize(dustTau,0));
  vec2 x=vec2(h.x,0.),y=vec2(0.,h.y);
  vec4 side=textureLod(dustTau,q-x,0.)+textureLod(dustTau,q+x,0.)
           +textureLod(dustTau,q-y,0.)+textureLod(dustTau,q+y,0.);
  vec4 outer=textureLod(dustTau,q-h,0.)+textureLod(dustTau,q+h,0.)
            +textureLod(dustTau,q+x-y,0.)+textureLod(dustTau,q-x+y,0.);
  vec4 tau=(36.*textureLod(dustTau,q,0.)+30.*side+25.*outer)/256.;
  return dot(tau,w);
 }
 float dustTransmission(vec3 p){
  return exp(-dustPath(p,0)-dustPath(p,1));
 }`
export function grainGeometry(count){
 // Only gl_VertexID is read. A byte per slot keeps an explicit draw bound
 // for Three's non-indexed draw path without updating attributes.
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(new Uint8Array(count),1))
 // Sorting queries the bounds even when frustum culling is disabled.
 // There are no xyz attributes on the CPU to compute these from.
 g.boundingSphere=new T.Sphere(new T.Vector3(),0)
 g.setDrawRange(0,count)
 return g
}
const stride=8
export function dustOcclusion(direction,renderer){
 const z=new T.Vector3(direction.x,direction.y,direction.z).normalize()
 const x=new T.Vector3(-z.y,z.x,0).normalize(),y=z.clone().cross(x)
 const target=new T.WebGLRenderTarget(512,256,{depthBuffer:false,type:T.HalfFloatType})
 const uniforms={
  dustBasis:{value:new T.Matrix3().set(...x,...y,...z)},
  dustOrigin:{value:[new T.Vector3(),new T.Vector3()]},dustCount:{value:0},
  dustTau:{value:target.texture}
 }
 const camera=new T.Camera()
 let pass
 function prepare(shared,count){
  const shader=new T.ShaderMaterial({
   uniforms:{...uniforms,...shared,solarCar:{value:-1}},transparent:true,depthTest:false,depthWrite:false,
   blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation,
   vertexShader:basis+launchGLSL+`
    uniform int solarCar;
    varying vec4 opacity;
    void main(){
     gl_PointSize=1.;gl_Position=vec4(2.,2.,2.,1.);
     vec3 p,v;
     float radius,area,id;
     int i=gl_VertexID;
     // Restore the original interleaved slots when only one pair
     // of axles can emit. The light still sees off-camera grains.
     if(solarCar>=0)i=(i>>2)*8+solarCar+(i&3);
     // Rotate through all launch strata, retaining the same number
     // of shadow samples for each wheel.
     int block=i>>3;
     if(!eject((i&7)+block*${8*stride}+8*(block&${stride-1}),p,v,radius,area,id))return;
     vec3 uv=solarCell(p,int(id));
     if(any(greaterThan(abs(uv.xy-.5),vec2(.49))))return;
     gl_Position=vec4(uv.x*2.-1.,uv.y+id-1.,0.,1.);
     // Stratified subset of actual trajectories; each sample represents
     // stride particles. A 16 texel/m grid and a 3 x 3 tent footprint.
     gl_PointSize=3.;
     vec4 layer=max(vec4(0.),1.-abs(uv.z-vec4(.5,1.5,2.5,3.5)));
     opacity=layer*(area*${(stride*16*16).toFixed(1)});
    }`,
   fragmentShader:`
    varying vec4 opacity;
    void main(){
     vec2 d=abs(gl_PointCoord-.5)*3.;
     vec2 w=max(vec2(0.),1.-d);
     gl_FragColor=opacity*w.x*w.y;
    }`})
  pass=new T.Points(grainGeometry(count/stride),shader)
  pass.frustumCulled=false
 }
 function update(frame,count,solarCar=-1){
  uniforms.dustCount.value=count?2:0
  if(!pass)return
  pass.material.uniforms.solarCar.value=solarCar
  pass.geometry.setDrawRange(0,count/(solarCar<0?stride:2*stride))
  if(!count||!renderer)return
  for(const [i,p] of [frame.car,frame.lead].entries()){
   // Place the centre behind the axle pair, leaving room for high arcs.
   uniforms.dustOrigin.value[i].set(p.x-5*Math.cos(p.yaw),p.y-5*Math.sin(p.yaw),p.z+.35)
  }
  const old=renderer.getRenderTarget(),xr=renderer.xr.enabled
  const color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  try{
   renderer.xr.enabled=false
   renderer.setRenderTarget(target)
   renderer.setClearColor(0,0)
   renderer.clear()
   renderer.render(pass,camera)
  }finally{
   renderer.setRenderTarget(old)
   renderer.setClearColor(color,alpha)
   renderer.xr.enabled=xr
  }
 }
 function bind(shader){
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=receive+shader.fragmentShader
 }
 return {uniforms,receive,prepare,update,bind,get pass(){return pass}}
}
