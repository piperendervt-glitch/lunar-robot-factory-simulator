// Shared display geometry for the two eyes and the solar cameras.
// The survey, pick rays and the walker's contact heights remain unchanged.
import {Vector4} from 'three'
import {SPAN,LIMIT} from './soil-relief.mjs'

const reliefRange=2*LIMIT
// One texel is 15.625 mm. Mip 2.5 has an 88 mm footprint on the
// 100 mm grid. Only displace the part common to both eyes. Do not
// displace a roof or a raised berm sharing the terrain's material.
const bedVertex=`
 attribute float xrCurve;
 uniform sampler2D uRelief;
 uniform vec4 xrCentre;
 varying float xrLift;
 float bedHeight(vec2 p,float lod){
  vec2 uv=(p+vec2(1.42,1.76)*sin(mat2(.061,.107,.137,-.043)*p))/${SPAN}.;
  return (textureLod(uRelief,uv,lod).r-.5)*${reliefRange};
 }
 void liftSoil(inout vec3 p){
  xrLift=0.;
  if(xrCentre.w==0.||any(notEqual(modelMatrix[3].xyz,vec3(0.))))return;
  float d2=dot(p-xrCentre.xyz,p-xrCentre.xyz);
  if(d2>=64.)return;
  float range=length(p.xy-xrCentre.xy);
  float cut=1.-smoothstep(1.,1.7,range);
  float height=bedHeight(p.xy,2.5-cut);
  // Fade back to the same straight edge before moving the patch.
  // Odd coordinates bisect a horizontal, vertical or +XY diagonal.
  vec2 halfEdge=.05*mod(round(p.xy*20.),2.);
  if(cut<1.&&any(greaterThan(halfEdge,vec2(0.)))&&range<3.5){
   float coarse=.5*(bedHeight(p.xy-halfEdge,2.5)+bedHeight(p.xy+halfEdge,2.5));
   height=mix(coarse,height,cut);
  }
  xrLift=height*(1.-smoothstep(4.,8.,sqrt(d2)));
  // Only the fine patch supplies curvature. It is terrain shape,
  // not residual grain height for the parallax correction.
  p.z+=xrLift+cut*xrCurve;
 }`

// One predictor and one correction, reusing the existing relief sample.
// The material ray differs between eyes, not the range fade or the mesh.
// A grazing ray travels at most two texels. Leave compacted prints alone.
const parallax=`
 if(xrCentre.w>0.&&gradePlane>.5){
  float weight=(1.-smoothstep(3.,6.,distance(xrCentre.xyz,vWorld)))*
   (1.-smoothstep(.008,.018,width))*(1.-tr)*(1.-fade)*(1.-wear);
  if(weight>0.){
   vec3 ray=cameraPosition-vWorld;
   float up=max(.16*length(ray),dot(ray,inverseTransformDirection(normalize(vNormal),viewMatrix)));
   vec2 dir=ray.xy/max(.001,up);
   vec2 warp=cos(mat2(.061,.107,.137,-.043)*p);
   vec2 slope=(dir+vec2(1.42,1.76)*warp*(mat2(.061,.107,.137,-.043)*dir))/${SPAN}.;
   slope/=max(1.,length(slope)*.005*1024./2.);
   float h=(reg.r-.5)*${reliefRange}-xrLift;
   vec2 stepUV=slope*clamp(h,-.005,.005);
   float second=(textureLod(uRelief,uv+stepUV,lod).r-.5)*${reliefRange}-xrLift;
   uv+=weight*slope*clamp(.5*(h+second),-.005,.005);
   reg=textureLod(uRelief,uv,lod);
  }
 }`
export function xrGround(texture){
 const centre={value:new Vector4(0,0,0,0)}
 function bind(sh,depth=false){
  sh.uniforms.xrCentre=centre
  sh.uniforms.uRelief=texture
  sh.vertexShader=bedVertex+'\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\n liftSoil(transformed);')
  if(!depth)sh.fragmentShader='uniform vec4 xrCentre; varying float xrLift;\n'+sh.fragmentShader
   .replace('vec4 reg=textureLod(uRelief,uv,lod);','$&'+parallax)
 }
 return {bind,centre,move(eye,active){
  if(active)centre.value.set(eye.x,eye.y,eye.z,1)
  else centre.value.w=0
 }}
}
