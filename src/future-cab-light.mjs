import * as T from 'three'
import {SUN_RADIUS} from './physics.mjs'

// Orthographic film orthogonal to the solar beam. In the passenger
// compartment all dimensions, including the depth differences, are metres.
export const cabPitch=.00125,cabWidth=3072,cabHeight=2304
export const cabSpread=Math.tan(SUN_RADIUS)
export const cabPenumbra=gap=>2*cabSpread*gap
const x=cabPitch*cabWidth/2,y=cabPitch*cabHeight/2
const filter=`
 uniform sampler2D cabDepth;
 // Depth texture sampled at cell centres. Compare with the receiver
 // plane *there*, before interpolating visibility across an edge.
 float cabGap(ivec2 cell,vec2 shift,float here,vec2 rate){
  float z=texelFetch(cabDepth,cell,0).x;
  return here+dot(rate,shift)-8.*z;
 }
 float cabDisc(vec3 r,vec3 plane){
  const float pitch=${cabPitch};
  vec2 p=r.xy/pitch+vec2(${cabWidth/2}.,${cabHeight/2}.)-.5;
  float z=4.-r.z;
  vec2 rate=pitch*clamp(plane.xy/max(abs(plane.z),.06)*sign(plane.z),vec2(-12.),vec2(12.));
  // At a grazing angle a cell can straddle the silhouette. Its centre
  // can fall half a cell away along the compressed tangent direction.
  float tolerance=max(.001,.5*length(rate));
  ivec2 base=ivec2(floor(p));
  vec2 f=fract(p);
  float gap=0.,vis=0.,contact=0.;
  // Recover contact and wider penumbra samples on the same 4x4 grid.
  // A remote rail can reach further than this footprint.
  for(int j=-1;j<=2;j++)for(int i=-1;i<=2;i++){
   ivec2 k=ivec2(i,j);
   vec2 d=vec2(k)-f;
   float dz=cabGap(base+k,d,z,rate);
   gap=max(gap,dz);
   vec2 w=1.-smoothstep(vec2(0.),vec2(2.),abs(d));
   float lit=step(dz,tolerance);
   vec2 tri=max(vec2(0.),1.-abs(d));
   contact+=tri.x*tri.y*lit;
   vis+=w.x*w.y*lit;
  }
  vis*=.25;
  const float scale=${cabSpread/cabPitch};
  for(int i=0;i<8;i++){
   ivec2 k=ivec2(i<4?5:-5,(i%4<2)?2:-2);
   if(i%2==1)k=k.yx;
   float dz=cabGap(base+k,vec2(k)-f,z,rate);
   if(dz*scale>=3.)gap=max(gap,dz);
  }
  float radius=gap*scale;
  // The marginal variance of a uniform disc is r^2/4. The triangular
  // and cubic reconstructions integrate to 1/6 and 8/15 respectively.
  // Interpolate their second moments down to the sampling limit.
  vis=mix(contact,vis,clamp((.25*radius*radius-1./6.)/(8./15.-1./6.),0.,1.));
  if(radius<1.4)return vis;
  // Opposite points in equal-area annuli. Bilinear comparison keeps
  // a moving shadow continuous without per-frame noise or eye jitter.
  vec2 ray=vec2(.9701425,.2425356);
  float sum=0.;
  for(int i=0;i<8;i++){
   // Account for the footprint of the bilinear comparisons below.
   vec2 offset=ray*sqrt((radius*radius-2./3.)*(float(i)+.5)/8.);
   for(int j=0;j<2;j++){
    vec2 at=f+offset;
    ivec2 k=ivec2(floor(at));
    vec2 t=fract(at),d=vec2(k)-f;
    ivec2 a=base+k;
    vec4 g=vec4(cabGap(a,d,z,rate),
     cabGap(a+ivec2(1,0),d+vec2(1.,0.),z,rate),
     cabGap(a+ivec2(0,1),d+vec2(0.,1.),z,rate),
     cabGap(a+ivec2(1),d+1.,z,rate));
    vec4 lit=step(g,vec4(tolerance));
    sum+=mix(mix(lit.x,lit.y,t.x),mix(lit.z,lit.w,t.x),t.y);
    offset=-offset;
   }
   ray=mat2(.362375,.932032,-.932032,.362375)*ray;
  }
  return mix(vis,sum/16.,smoothstep(1.4,2.5,radius));
 }
 float solarVisibility(){
  if(cabEnabled){
   vec3 p=cabAxes*((cameraPosition-cabCentre)-vViewPosition*mat3(viewMatrix));
   vec3 face=cabAxes*(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)))*mat3(viewMatrix));
   vec3 b=abs(p);
   if(b.x<${x-.05}&&b.y<${y-.05}&&b.z<3.){
    // A distant caster (e.g. the lock or a wall) supersedes the
    // vehicle depth. Never add or multiply two views of the same sun.
    float blocker=blockerGap(directionalShadowMap[0],vDirectionalShadowCoord[0].xyz,vec2(0.));
    if(blocker<3.-p.z)return cabDisc(p,face);
   }
  }
  return ordinaryVisibility();
 }
`

export function cabLight(renderer,direction){
 const camera=new T.OrthographicCamera(-x,x,y,-y,0,8)
 camera.up.set(0,0,1)
 camera.position.copy(direction).multiplyScalar(4)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 const depth=new T.DepthTexture(cabWidth,cabHeight,T.UnsignedIntType)
 const target=new T.WebGLRenderTarget(cabWidth,cabHeight,{depthTexture:depth,format:T.RedFormat})
 const uniforms={cabCentre:{value:new T.Vector3()},cabDepth:{value:depth},
  cabEnabled:{value:false},cabAxes:{value:new T.Matrix3().setFromMatrix4(camera.matrixWorldInverse)}}
 const scene=new T.Scene(),stock=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 const proxies=new WeakMap()
 let version=0,count=0
 function update(root,enabled){
  uniforms.cabEnabled.value=enabled
  if(!enabled)return
  root.updateMatrixWorld()
  const centre=uniforms.cabCentre.value.set(.06,0,1.45).applyMatrix4(root.matrixWorld)
  let dirty=false,seen=0
  version++
  root.traverseVisible(o=>{
   // The detailed seated mesh itself is a caster here. Exclude the
   // zero-draw-range proxy kept for the two ordinary windows.
   if(!o.isMesh||!o.geometry.drawRange.count||!(o.castShadow||o.material.userData.optical))return
   let q=proxies.get(o)
   if(!q){
    q=new T.Mesh(o.geometry,stock)
    q.matrixAutoUpdate=false
    proxies.set(o,q)
    scene.add(q)
   }
   const u=q.userData,epoch=o.geometry.attributes.position.version
   if(u.last!==version-1||epoch!==u.epoch||!q.matrix.equals(o.matrixWorld)){
    q.matrix.copy(o.matrixWorld)
    q.matrixWorldNeedsUpdate=true
    u.epoch=epoch
    dirty=true
   }
   u.last=version
   seen++
  })
  if(!dirty&&seen===count)return
  count=seen
  for(const o of scene.children)o.visible=o.userData.last===version
  scene.position.copy(centre).negate()
  const prev=renderer.getRenderTarget(),xr=renderer.xr.enabled
  try{
   renderer.xr.enabled=false
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
  }finally{
   renderer.setRenderTarget(prev)
   renderer.xr.enabled=xr
  }
 }
 function bind(shader){
  Object.assign(shader.uniforms,uniforms)
  shader.fragmentShader=shader.fragmentShader.replace('float solarVisibility(){',
   'float ordinaryVisibility();\n'+filter+'\nfloat ordinaryVisibility(){')
 }
 return {update,bind}
}
