import * as T from 'three'

// The window covers the caster, not the length of its shadow on the ground.
// Depth increases away from the sun. One depth unit spans four metres.
export const wearerWindow={width:1.6,height:2.4,columns:512,rows:768}
const slope=Math.tan(.53*Math.PI/360)
export const wearerPenumbra=gap=>2*gap*slope
const projection={value:new T.Matrix4()},map={value:null},pitch={value:0}
const clipToUV=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)

export function wearerMap(renderer){
 const {width,height,columns,rows}=wearerWindow
 const centre=new T.Vector3(),point=new T.Vector3(),clear=new T.Color()
 let camera,target,depth
 function render(mesh,sun){
  if(!target){
   camera=new T.OrthographicCamera(-width/2,width/2,height/2,-height/2,1,5)
   // RG stores depth, B the uncovered fraction (white clear, black hit).
   // The reduced levels integrate coverage for distant shadow edges.
   target=new T.WebGLRenderTarget(columns,rows,{generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
   depth=new T.MeshDepthMaterial({depthPacking:T.RGDepthPacking,side:T.DoubleSide})
  }
  mesh.parent.updateMatrixWorld(true)
  centre.setFromMatrixPosition(mesh.matrixWorld)
  centre.z+=.94
  camera.up.set(0,0,1)
  if(Math.abs(sun.z)>.9999)camera.up.set(0,1,0)
  camera.position.copy(centre).addScaledVector(sun,3)
  camera.lookAt(centre)
  camera.updateMatrixWorld()
  // A fully extended tracked arm can leave a standing person's window.
  // Leave room for fingertips and their penumbra, keeping texels square.
  let scale=1
  for(const bone of mesh.skeleton.bones)if(bone.name.startsWith('hand')){
   point.setFromMatrixPosition(bone.matrixWorld).applyMatrix4(mesh.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
   scale=Math.max(scale,(Math.abs(point.x)+.36)*2/width,(Math.abs(point.y)+.36)*2/height)
  }
  camera.zoom=1/scale
  camera.updateProjectionMatrix()
  projection.value.copy(clipToUV).multiply(camera.projectionMatrix).multiply(camera.matrixWorldInverse)
  const previous=renderer.getRenderTarget(),xr=renderer.xr.enabled,material=mesh.material
  const alpha=renderer.getClearAlpha()
  renderer.getClearColor(clear)
  try{
   renderer.xr.enabled=false
   renderer.setRenderTarget(target)
   renderer.setClearColor(0xffffff,1)
   mesh.onBeforeShadow()
   mesh.material=depth
   renderer.render(mesh,camera)
  }finally{
   mesh.material=material
   mesh.onAfterShadow()
   renderer.setClearColor(clear,alpha)
   renderer.setRenderTarget(previous)
   renderer.xr.enabled=xr
  }
  map.value=target.texture
  pitch.value=scale*width/columns
 }
 return (frame,sun,enabled,graphics,draw)=>{
  const mesh=frame?.caster
  if(!enabled||graphics.rayTracing||!graphics.shadow||!frame?.firstPerson||
     !mesh?.castShadow||!renderer.shadowMap.enabled)return draw()
  render(mesh,sun)
  // Both eyes share one depth pass. Leave the ordinary caster intact for
  // subsequent exterior, night, and ray-traced frames, even on XR exit.
  mesh.castShadow=false
  try{return draw()}
  finally{mesh.castShadow=true;pitch.value=0;map.value=null}
 }
}

const closeFilter=`
 uniform sampler2D wearerDepth;
 uniform float wearerPitch;
 varying vec3 vWearer;
 // Compare at texel centres before interpolation. The four weights
 // on each axis sum to two, with a continuous slope across texels.
 float contactWeight(vec2 delta){
  vec2 w=1.-smoothstep(vec2(0.),vec2(2.),abs(delta));
  return .25*w.x*w.y;
 }
 float contactVisibility(vec3 p,vec2 size){
  vec2 texel=p.xy*size-.5;
  vec2 f=fract(texel);
  float sum=0.;
  for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){
   vec3 d=texelFetch(wearerDepth,ivec2(texel)+ivec2(i,j),0).rgb;
   float gap=4.*(p.z-unpackRGToDepth(d.rg));
   #ifdef SUIT_CONTACT_SHADOW
    float vis=1.-smoothstep(.0006,.0032,gap);
   #else
    float vis=step(gap,.0001);
   #endif
   sum+=contactWeight(vec2(float(i),float(j))-f)*max(d.b,vis);
  }
  return sum;
 }
`

const groundFilter=`
 // Beyond the suit, all covered samples are blockers. Recover their mean
 // depth from the white-cleared mip, then integrate the projected solar
 // disk with six equal sectors and a centre. Keep its phase in light space.
 float groundVisibility(vec3 p,vec2 size){
  float radiusPerMetre=${wearerPenumbra(1)/2}/wearerPitch;
  float estimate=4.*(p.z-.5)*radiusPerMetre;
  vec3 mean=textureLod(wearerDepth,p.xy,log2(max(4.,estimate*1.5))).rgb;
  float depth=1.-(1.-unpackRGToDepth(mean.rg))/max(1.-mean.b,.001);
  float gap=4.*(p.z-clamp(depth,0.,1.));
  float nearLight=1.;
  if(gap<1.65)nearLight=contactVisibility(p,size);
  if(gap<=1.)return nearLight;
  float radius=gap*radiusPerMetre;
  float lod=log2(max(1.,radius*.53));
  vec2 r=vec2(.69,0.);
  float sum=textureLod(wearerDepth,p.xy,lod).b;
  for(int i=0;i<6;i++){
   sum+=textureLod(wearerDepth,p.xy+r*radius/size,lod).b;
   r=mat2(.5,.8660254,-.8660254,.5)*r;
  }
  return mix(nearLight,sum/7.,smoothstep(1.,1.65,gap));
 }
`

const suitFilter=`
 // Smooth mode uses a single hard comparison elsewhere in the scene.
 // Reconstruct the near window on the suit only. Always include both
 // sides of an edge, even if the central shadow texel is lit.
 float suitEnvironment(){
  vec3 p=vDirectionalShadowCoord[0].xyz;
  vec2 size=directionalLightShadows[0].shadowMapSize;
  vec2 f=fract(p.xy*size-.5);
  float sum=0.;
  for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){
   vec2 delta=vec2(float(i),float(j))-f;
   sum+=contactWeight(delta)*step(blockerGap(directionalShadowMap[0],p,delta/size),.004);
  }
  return sum;
 }
`

export function wearerReceiver(sh,suit=false){
 Object.assign(sh.uniforms,{wearerDepth:map,wearerProjection:projection,wearerPitch:pitch})
 // Use the same skinned position as the depth pass, before the inside
 // collar is pulled out of the binocular aperture in the colour pass.
 const position=suit?
  'modelMatrix*vec4(transformed,1.)+vec4(.004*inverseTransformDirection(transformedNormal,viewMatrix),0.)':
  'worldPosition'
 sh.vertexShader='uniform mat4 wearerProjection; varying vec3 vWearer;\n'+sh.vertexShader
  .replace(suit?'#include <skinning_vertex>':'#include <worldpos_vertex>',`$&
   #if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS >= 2
    vWearer=(wearerProjection*(${position})).xyz;
   #endif`)
 sh.fragmentShader=sh.fragmentShader.replace('float solarVisibility(){',`
  ${closeFilter}
  ${suit?suitFilter:groundFilter}
  float worldVisibility();
  float solarVisibility(){
   // A single copy of the complete two-window filter per shader.
   float world=${suit?'wearerPitch>0.&&sunDisk.z==0.?suitEnvironment():worldVisibility()':'worldVisibility()'};
   ${suit&&sh.defines?.TOUR_SOFT_SUN?`
   // The wearer's near-field contact filter is the hard endpoint.
   if(wearerPitch>0.&&discWeight>0.&&discWeight<1.)
    world=mix(suitEnvironment(),world,discWeight);`:''}
   if(wearerPitch>0.&&world>0.&&vWearer.z>=0.){
    vec2 size=vec2(textureSize(wearerDepth,0));
    if(all(lessThan(abs(vWearer.xy-.5),.5-1.5/size)))
     world=min(world,${suit?'contactVisibility':'groundVisibility'}(vWearer,size));
   }
   return world;
  }
  float worldVisibility(){`)
}
