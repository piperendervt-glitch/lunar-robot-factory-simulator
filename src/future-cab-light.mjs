import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {SUN_RADIUS} from './physics.mjs'
import {shutter} from './optical-scale.mjs'
import {cabEdgeShader,projectSpoke} from './future-cab-edge.mjs'
import {wheelLight,wheelWindow} from './future-wheel-light.mjs'
import {poses} from './future-shadow.mjs'

// Orthographic film orthogonal to the solar beam. In the passenger
// compartment all dimensions, including the depth differences, are metres.
export const cabPitch=.00125,cabWidth=3072,cabHeight=2304
// Preserve the interior receiver crop. A 4.4 by 2.64 m vehicle can
// project its full 5.13 m diagonal onto the road. Both receivers
// sample the same depth pass and the original 1.25 mm pitch.
const mapWidth=4096,mapHeight=3072
export const cabSpread=Math.tan(SUN_RADIUS)
export const cabPenumbra=gap=>2*cabSpread*gap
const x=cabPitch*mapWidth/2,y=cabPitch*mapHeight/2

// A single ray through a distant truss cannot choose between sunlight
// and the vehicle's shadow map. Integrate the *external* mask once in
// the unused four tiles alongside the underbody return. Split the film
// into two strips, with a row of overlap for linear filtering at the seam.
const field='vec2(4.,3.)'
const projection=new T.Matrix3()
export function projectCab(beam,uv,shadow,centre,axes){
 beam.set(centre.x,centre.y,centre.z,1).applyMatrix4(shadow.matrix)
 const {near,far}=shadow.camera
 // The 32 by 18 m solar window must also contain the footprint of
 // the longest beam (180 m) around the corners of the 4 by 3 m film.
 beam.w=Math.abs(beam.x-.5)<.38&&Math.abs(beam.y-.5)<.32&&beam.z>0&&beam.z<1?far-near:0
 uv.copy(axes).transpose().premultiply(projection.setFromMatrix4(shadow.matrix))
}
export const cabAperture=`
 #include <packing>
 uniform sampler2D nearMap;
 uniform vec4 beamCentre;
 uniform mat3 beamUV;
 uniform vec4 apertureRays;
 float obstruction(vec2 at,float reach,float count,vec2 lower,vec2 upper){
  vec2 ray=vec2(.9701425,.2425356);
  float blocked=0.;
  for(float i=0.;i<count;i++){
   vec2 offset=ray*(reach*${cabSpread})*sqrt((i+.5)/count);
   vec2 uv=beamCentre.xy+(beamUV*vec3(at+offset,0.)).xy;
   float z=unpackRGBAToDepth(textureLod(nearMap,uv,0.));
   float d=(beamCentre.z-z)*beamCentre.w;
   blocked+=smoothstep(lower.x,lower.y,d)*(1.-smoothstep(upper.x,upper.y,d));
   ray=mat2(-.737369,.67549,-.67549,-.737369)*ray;
  }
  return blocked/count;
 }
 vec4 cabAperture(vec2 uv){
  if(beamCentre.w==0.)return vec4(1.);
  float strip=step(2.,uv.x);
  vec2 at=(vec2(uv.x-2.*strip,(uv.y-1./cells)/(1.-2./cells)+strip)-1.)*.5*${field};
  // Depth bands partition the ordinary map. At the centre plane of
  // the vehicle its own silhouette ends before 3 m. Cross-fade the
  // bands so that the penumbra never changes size in a single step.
  vec2 a=vec2(3.,3.5),b=vec2(10.,24.),c=vec2(32.,74.),d=vec2(100.,180.);
  float shade=obstruction(at,7.,apertureRays.x,a,b)+obstruction(at,22.,apertureRays.y,b,c)
    +obstruction(at,82.,apertureRays.z,c,d)+obstruction(at,180.,apertureRays.w,d,vec2(5000.,5100.));
  return vec4(clamp(1.-shade,0.,1.));
 }`

// Sample the same external solar aperture for direct and reflected
// light. The contact map still resolves each joint and the hood edges.
const external=`
 uniform vec4 beamCentre;
 float cabSky(vec3 p){
  float cells=float(textureSize(tourFlux,0).x)/5.;
  vec2 uv=p.xy*(2./${field})+1.;
  float strip=step(1.,uv.y);
  vec2 tile=vec2(1.+2.*strip+uv.x,6.+(uv.y-strip)*(1.-2./cells)+1./cells);
  return textureLod(tourFlux,tile*cells/vec2(textureSize(tourFlux,0)),0.).r;
 }
`
const filter=`
 uniform sampler2D cabDepth;
 uniform vec4 cabEye;
 bool beamFacing=true;
 #if defined(SUIT_CONTACT_SHADOW) && !defined(FLAT_SHADED)
  bool clothWindow=false;
 #endif
 ${external}
 // Depth texture sampled at cell centres. Compare with the receiver
 // plane *there*, before interpolating visibility across an edge.
 float cabGap(ivec2 cell,vec2 shift,float here,vec2 rate){
  float z=texelFetch(cabDepth,cell,0).x;
  return here+dot(rate,shift)-8.*z;
 }
 ${cabEdgeShader(cabPitch)}
 float cabDisc(vec3 r,vec3 plane){
  const float pitch=${cabPitch};
  vec2 p=r.xy/pitch+vec2(${mapWidth/2}.,${mapHeight/2}.)-.5;
  float z=4.-r.z;
  vec2 rate=pitch*clamp(plane.xy/max(abs(plane.z),.06)*sign(plane.z),vec2(-12.),vec2(12.));
  #ifndef SUIT_CONTACT_SHADOW
   // A flat battery lid can be almost edge-on to the Sun. At 1.46
   // degrees one cell covers 49 mm of lid. The silhouette slope limit
   // would compare two points on this same sheet as separate objects.
   vec3 lid=cabFromBeam*r+vec3(.06,0.,1.45);
   if(abs(lid.z-1.253)<.004&&abs(lid.x-1.656)<.36&&abs(lid.y)<.74&&
      abs((cabFromBeam*plane).z)>.9999&&plane.z>${cabSpread}){
    rate=pitch*plane.xy/plane.z;
   }
  #endif
  // At a grazing angle a cell can straddle the silhouette. Its centre
  // can fall half a cell away along the compressed tangent direction.
  float tolerance=max(.001,.5*length(rate));
  ivec2 base=ivec2(floor(p));
  vec2 f=fract(p);
  float gap=0.,vis=0.,contact=0.;
  const float scale=${cabSpread/cabPitch};
  float localCover=0.,outerHits=0.;
  #if defined(SUIT_CONTACT_SHADOW) && !defined(FLAT_SHADED)
   // The enamel crown is convex. Its interpolated normal gives a
   // supporting plane even where a facet turns away from the Sun.
   // A 0.1 radian diagonal on a 206 mm shell has 0.26 mm sagitta.
   bool crown=abs(vSuit.y-.406)<.001&&vFold.y>=.25;
   vec3 shell=cabAxes*(normalize(vNormal)*mat3(viewMatrix));
   float foldContact=0.;
  #endif
  // Recover contact and wider penumbra samples on the same 4x4 grid.
  // A remote rail can reach further than this footprint.
  for(int j=-1;j<sunSamples.y-1;j++)for(int i=-1;i<=2;i++){
   ivec2 k=ivec2(i,j);
   vec2 d=vec2(k)-f;
   float dz=cabGap(base+k,d,z,rate);
   gap=max(gap,dz);
   vec2 w=1.-smoothstep(vec2(0.),vec2(2.),abs(d));
   float lit=step(dz,tolerance);
   #if defined(SUIT_CONTACT_SHADOW) && !defined(FLAT_SHADED)
    if(crown&&shell.z>0.&&lit==0.){
     float height=(dz-dot(rate,d))*shell.z+pitch*dot(shell.xy,d);
     lit=1.-smoothstep(.00026,.00052,height);
    }
    // One depth texel can span centimetres along a grazing fabric
    // fold. Resolve the height *normal* to the sleeve, not along the
    // beam. Between half a texel and a full texel keep fractional
    // coverage. Raised seams and separate blockers retain their depth.
    if(clothWindow&&lit==0.&&shell.z>0.&&abs(d.x)<1.&&abs(d.y)<1.){
     float height=(dz-dot(rate,d))*shell.z+pitch*dot(shell.xy,d);
     foldContact+=(1.-abs(d.x))*(1.-abs(d.y))*(1.-smoothstep(.5*pitch,pitch,height));
    }
   #endif

   // The 4 by 4 kernel encloses the whole two-cell penumbra.
   // Count how much is already covered by these close blockers.
   localCover+=w.x*w.y*(1.-lit)*(1.-smoothstep(2.,2.5,dz*scale));
   vec2 tri=max(vec2(0.),1.-abs(d));
   contact+=tri.x*tri.y*lit;
   vis+=w.x*w.y*lit;
  }
  vis*=.25;
  float clearNear=clamp(1.-.25*localCover,0.,1.);
  for(int i=0;i<sunSamples.w;i++){
   ivec2 k=ivec2(i<4?5:-5,(i%4<2)?2:-2);
   if(i%2==1)k=k.yx;
   float dz=cabGap(base+k,vec2(k)-f,z,rate);
   if(dz*scale>=3.){gap=max(gap,dz);outerHits+=1.;}
  }
  // Eight outer probes straddle the silhouette. A straight edge
  // through the centre occupies four of them. A lone outlying hit
  // supplies only one quarter of a full half-disc of evidence.
  float remote=clamp(.25*outerHits+2.*(clearNear-vis),0.,1.);
  float radius=gap*scale;
  #if defined(SUIT_CONTACT_SHADOW) && !defined(FLAT_SHADED)
   // The 4x4 search reaches two pitches diagonally per axis, and
   // receiver slopes are capped at 12 above. The same fold can
   // reach both sides of the tangent to the 98 mm sleeve cap.
   // Fade from the half chord to the full chord, measured from
   // that receiver-plane bound. A separate strap or the other
   // side of the neck must never be mistaken for the same fold.
   const float extent=sqrt(8.)*pitch;
   const float span=12.*extent;
   const float tangent=sqrt(extent*(2.*.098+extent));
   contact+=foldContact*(1.-smoothstep(span+tangent,span+2.*tangent,gap));
  #endif
  // The marginal variance of a uniform disc is r^2/4. The triangular
  // and cubic reconstructions integrate to 1/6 and 8/15 respectively.
  // Interpolate their second moments down to the sampling limit.
  vis=mix(contact,vis,clamp((.25*radius*radius-1./6.)/(8./15.-1./6.),0.,1.));
  if(radius>=1.4){
   // Opposite points in equal-area annuli. Bilinear comparison keeps
   // a moving shadow continuous without per-frame noise or eye jitter.
   vec2 ray=vec2(.9701425,.2425356);
   float sum=0.;
   for(int i=0;i<sunSamples.w;i++){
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
   vis=mix(vis,sum/16.,smoothstep(1.4,2.5,radius));
  }
  return cabEdge(r,gap,vis,vec2(clearNear,remote));
 }
 float solarVisibility(){
  float visibility=1.;
  bool ordinary=true;
  if(cabEnabled){
   vec3 eye=cabEye.w>0.?cabEye.xyz:cameraPosition-cabCentre;
   vec3 p=cabAxes*(eye-vViewPosition*mat3(viewMatrix));
   vec3 face=cabAxes*(normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)))*mat3(viewMatrix));
   #ifdef TOUR_SOFT_SUN
    if(!beamFacing)return 0.;
   #endif
   vec3 b=abs(p);
   if(b.x<${cabWidth*cabPitch/2-.05}&&b.y<${cabHeight*cabPitch/2-.05}&&b.z<3.){
    // Keep one copy of the cabin and hood integration in the linked
    // program. Without a survey use only the instantaneous depth.
    #ifdef TOUR_SOFT_SUN
     const bool surveyed=false;
    #else
     bool surveyed=beamCentre.w>0.;
    #endif
    if(surveyed||blockerGap(directionalShadowMap[0],vDirectionalShadowCoord[0].xyz,vec2(0.))<3.-p.z){
     ordinary=false;
     visibility=cabDisc(p,face);
     if(surveyed)visibility=min(cabSky(p),visibility);
    }
   }
  }
  // Decide only after the cabin's screen derivatives have been read.
  if(ordinary){
   visibility=0.;
   if(beamFacing)visibility=ordinaryVisibility();
  }
  return visibility;
 }
`

// Integrate only the open area in the solar plane. This grid is centred
// on the chassis, not on the observer, and does not contain soil colour.
// Each 2.5 mm cell averages four tests in the 1.25 mm film. The second
// channel retains the nearest blocker for the physical penumbra radius.
function roadHistory(depth,axes){
 const make=()=>new T.WebGLRenderTarget(mapWidth/2,mapHeight/2,{
  type:T.HalfFloatType,format:T.RGFormat,depthBuffer:false
 })
 let current=make(),prior=make(),lastTime
 const last=new T.Matrix3(),basis=new T.Matrix3(),oldCentre=new T.Vector3()
 const uniforms={film:{value:depth},previous:{value:null},rotation:{value:new T.Matrix3()},keep:{value:0},
  rolling:{value:false},firstFour:{value:null},lastFour:{value:null}}
 const resolve=new FullScreenQuad(new T.ShaderMaterial({
  uniforms,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:`
   uniform sampler2D film,previous,firstFour,lastFour;
   uniform bool rolling;
   uniform mat3 rotation;
   uniform float keep;
   void main(){
    ivec2 a=2*ivec2(gl_FragCoord.xy);
    vec4 d=vec4(texelFetch(film,a,0).r,texelFetch(film,a+ivec2(1,0),0).r,
                texelFetch(film,a+ivec2(0,1),0).r,texelFetch(film,a+1,0).r);
    float z=min(min(d.x,d.y),min(d.z,d.w));
    float openArea=dot(step(vec4(1.),d),vec4(.25));
    if(rolling){
     ivec2 at=ivec2(gl_FragCoord.xy);
     vec4 first=texelFetch(firstFour,at,0),last=texelFetch(lastFour,at,0);
     vec4 hit=max(first,last);
     z=min(z,1.-max(max(hit.x,hit.y),max(hit.z,hit.w)));
     // Count phases with an unobstructed ray, regardless of how many
     // strands along it overlap. A chassis blocker obscures all phases.
     openArea*=dot(step(first,vec4(0.))+step(last,vec4(0.)),vec4(.125));
    }
    if(keep>0.){
     vec2 size=vec2(${2*x},${2*y});
     vec2 p=(gl_FragCoord.xy/vec2(textureSize(previous,0))-.5)*size;
     // Track the surface that blocks the beam. For a gap, follow the
     // corresponding point in the centre plane of the vehicle.
     vec3 q=rotation*vec3(p,z<1.?4.-8.*z:0.);
     vec2 uv=.5+q.xy/size;
     if(all(lessThan(abs(uv-.5),vec2(.5))))
      openArea=mix(openArea,textureLod(previous,uv,0.).r,keep);
    }
    gl_FragColor=vec4(openArea,z,0.,1.);
   }`
 }))
 return (renderer,root,centre,time,phases)=>{
  uniforms.rolling.value=!!phases
  uniforms.firstFour.value=phases?.[0]??null
  uniforms.lastFour.value=phases?.[1]??null
  basis.setFromMatrix4(root.matrixWorld).premultiply(axes)
  const dt=time-lastTime
  // The optical shutter sets the time scale. A cut, a seek or a long
  // pause must never transplant a shadow from a different road segment.
  uniforms.keep.value=dt>0&&dt<=.05&&oldCentre.distanceToSquared(centre)<1?Math.exp(-dt/shutter):0
  uniforms.rotation.value.copy(basis).invert().premultiply(last)
  uniforms.previous.value=prior.texture
  renderer.setRenderTarget(current)
  resolve.render(renderer)
  last.copy(basis);oldCentre.copy(centre);lastTime=time
  ;[current,prior]=[prior,current]
  return prior.texture
 }
}

// Where the low Sun projects the vehicle onto the road, use the same
// millimetre map as the dashboard. A ray through a gap still needs the
// ordinary map for terrain and remote structures. Never apply the car
// mask twice. The outer part of the shadow falls outside this crop.
const projected=`
 uniform sampler2D cabDepth;
 uniform vec4 cabEye;
 uniform bool cabEnabled;
 uniform mat3 cabAxes;
 vec3 roadMask(){
  vec3 p=cabAxes*(cabEye.xyz-vViewPosition*mat3(viewMatrix));
  float rim=min(${x}-abs(p.x),${y}-abs(p.y));
  if(!cabEnabled||cabEye.w==0.||sunDisk.w<2.||sunDisk.z<=0.||
     p.z>=-.25||p.z<=-25.||rim<.04)return vec3(1.,0.,0.);
  vec3 point=vDirectionalShadowCoord[0].xyz;
  float nearest=blockerGap(directionalShadowMap[0],point,vec2(0.));
  if(nearest>3.-p.z)return vec3(1.,0.,0.);
  // Use antipodal points at equal increments of projected disc area.
  // The depth is measured from 4 m sunward of the vehicle centre.
  vec2 size=vec2(${2*x},${2*y});
  vec2 centre=.5+p.xy/size;
  vec2 sampleZ=vec2(.012)/size;
  float z=textureLod(cabDepth,centre,0.).g;
  z=min(z,min(textureLod(cabDepth,centre+sampleZ,0.).g,textureLod(cabDepth,centre-sampleZ,0.).g));
  sampleZ.x=-sampleZ.x;
  z=min(z,min(textureLod(cabDepth,centre+sampleZ,0.).g,textureLod(cabDepth,centre-sampleZ,0.).g));
  float travel=z<1.?max(0.,4.-p.z-8.*z):-p.z;
  float radius=travel*sunDisk.z;
  if(rim<=radius)return vec3(1.,0.,0.);
  vec2 ray=vec2(.9701425,.2425356);
  float clear=0.;
  for(int i=0;i<4*sunSamples.w;i++){
   vec2 q=ray*radius*sqrt((float(i)+.5)/32.);
   clear+=textureLod(cabDepth,centre+q/size,0.).r;
   clear+=textureLod(cabDepth,centre-q/size,0.).r;
   ray=mat2(.36237489,.93203242,-.93203242,.36237489)*ray;
  }
  float lit=clear/64.;
  float weight=smoothstep(radius,radius+.08,rim)*smoothstep(.25,.75,-p.z)*(1.-smoothstep(20.,25.,-p.z));
  return vec3(lit,weight,step(3.,abs(nearest+p.z)));
 }
 float solarVisibility(){
  vec3 mask=roadMask();
  if(mask.y>=1.&&mask.z==0.)return mask.x;
  // Keep a single call site for the full two-window terrain shader.
  // Several desktop drivers inline it at every return statement.
  float ground=ordinaryVisibility();
  if(mask.z>0.)return min(ground,mix(1.,mask.x,mask.y));
  return mix(ground,mask.x,mask.y);
 }
`
export function cabLight(renderer,direction,projectRoad=true){
 const camera=new T.OrthographicCamera(-x,x,y,-y,0,8)
 camera.up.set(0,0,1)
 camera.position.copy(direction).multiplyScalar(4)
 camera.lookAt(0,0,0)
 camera.updateMatrixWorld()
 const depth=new T.DepthTexture(mapWidth,mapHeight,T.UnsignedIntType)
 const target=new T.WebGLRenderTarget(mapWidth,mapHeight,{depthTexture:depth,format:T.RedFormat})
 // The two XR eyes share only the original interior crop. The road
 // projection is disabled there, so do not rasterise its extra border.
 target.scissor.set((mapWidth-cabWidth)/2,(mapHeight-cabHeight)/2,cabWidth,cabHeight)
 const uniforms={cabCentre:{value:new T.Vector3()},cabDepth:{value:depth},cabEye:{value:new T.Vector4()},
  cabEnabled:{value:false},cabAxes:{value:new T.Matrix3().setFromMatrix4(camera.matrixWorldInverse)},
  cabFromBeam:{value:new T.Matrix3()},cabSpoke:{value:new T.Matrix3().multiplyScalar(0)}}
 const scene=new T.Scene(),stock=new T.MeshBasicMaterial({colorWrite:false,side:T.DoubleSide})
 const flesh=stock.clone(),proxies=new WeakMap()
 const coverage={value:null},rolling=new T.Scene(),wheels=[]
 const exposedWheels=wheelWindow(direction)
 let version=0,count=0,integrate,expose,previousSpeed=0
 function update(root,enabled,view,speed=0){
  uniforms.cabEnabled.value=enabled
  if(!enabled)return
  root.updateMatrixWorld()
  const centre=uniforms.cabCentre.value.set(.06,0,1.45).applyMatrix4(root.matrixWorld)
  // Subtract the two kilometre-scale world positions once in double
  // precision. In XR one map is shared by two different eye positions.
  const eye=uniforms.cabEye.value
  if(view&&!renderer.xr.isPresenting){
   const v=view.position
   eye.set(v.x-centre.x,v.y-centre.y,v.z-centre.z,1)
  }else eye.w=0
  // The projected cabin upright sets the roll of the film. Pitch and
  // roll of the vehicle never change the direction to the actual Sun.
  camera.up.set(0,0,1).transformDirection(root.matrixWorld)
  camera.lookAt(0,0,0)
  camera.updateMatrixWorld()
  uniforms.cabAxes.value.setFromMatrix4(camera.matrixWorldInverse)
  uniforms.cabFromBeam.value.setFromMatrix4(root.matrixWorld).premultiply(uniforms.cabAxes.value).transpose()
  const road=projectRoad&&!!view?.userData?.moving&&!renderer.xr.isPresenting
  const spin=road?speed:0
  let dirty=spin!==previousSpeed,seen=0
  previousSpeed=spin
  wheels.length=0
  uniforms.cabSpoke.value.multiplyScalar(0)
  version++
  root.traverseVisible(o=>{
   // The two eyes may select different faces. Use the same complete
   // seated cut as the solar windows, once per rider, for this map.
   if(!o.isMesh||o.userData.cabCaster===false||!o.geometry.drawRange.count||!(o.castShadow||o.material.userData.optical))return
   if(o.userData.cabSpoke)projectSpoke(uniforms.cabSpoke.value,o,uniforms.cabFromBeam.value)
   let q=proxies.get(o)
   if(!q){
    // The crew turn their heads and work the lever. Draw them in the
    // pose of this picture. Their rest pose would leave the shade of a
    // second, unmoving helmet across the real one.
    q=o.isSkinnedMesh?new T.SkinnedMesh(o.userData.cabCaster||o.geometry,flesh):new T.Mesh(o.geometry,stock)
    if(o.isSkinnedMesh){
     q.bindMode=o.bindMode
     q.bind(o.skeleton,o.bindMatrix)
     q.frustumCulled=false
    }
    q.matrixAutoUpdate=false
    proxies.set(o,q)
   }
   const turning=spin&&o.userData.rollingRadius
   const layer=turning?rolling:scene
   if(q.parent!==layer)layer.add(q)
   if(turning)wheels.push(o)
   const u=q.userData,epoch=o.geometry.attributes.position.version
   if(o.isSkinnedMesh){
    q.skeleton=o.skeleton
    if(view?.userData.cinematic&&o.boundingSphere)q.boundingSphere=o.boundingSphere
   }
   if(!poses(o,u)||u.last!==version-1||epoch!==u.epoch||!q.matrix.equals(o.matrixWorld)){
    q.matrix.copy(o.matrixWorld)
    q.matrixWorldNeedsUpdate=true
    u.epoch=epoch
    dirty=true
   }
   u.last=version
   seen++
  })
  if(!dirty&&seen===count&&(!road||coverage.value))return
  count=seen
  for(const o of scene.children)o.visible=o.userData.last===version
  for(const o of rolling.children)o.visible=o.userData.last===version
  scene.position.copy(centre).negate()
  const prev=renderer.getRenderTarget(),xr=renderer.xr.enabled,clear=renderer.autoClear
  try{
   target.scissorTest=!!renderer.xr.isPresenting
   renderer.xr.enabled=false
   renderer.setRenderTarget(target)
   renderer.render(scene,camera)
   if(road){
    let phases
    const cast=wheels.length?exposedWheels(view,wheels,centre):wheels
    if(cast.length){
     expose??=wheelLight(mapWidth/2,mapHeight/2)
     phases=expose(renderer,camera,cast,centre,spin)
    }
    integrate??=roadHistory(depth,uniforms.cabAxes.value)
    coverage.value=integrate(renderer,root,centre,view.userData.rideTime,phases)
    if(wheels.length){
     // The interior still needs the exact instantaneous wheel depth.
     // Restore just the wheels without erasing any chassis depth.
     rolling.position.copy(scene.position)
     renderer.setRenderTarget(target)
     renderer.autoClear=false
     renderer.render(rolling,camera)
    }
   }else coverage.value=null
  }finally{
   renderer.autoClear=clear
   renderer.setRenderTarget(prev)
   renderer.xr.enabled=xr
  }
 }
 function bind(shader,road=false){
  Object.assign(shader.uniforms,uniforms)
  if(road){
   shader.uniforms.cabDepth=coverage
   // Both headset eyes use the instantaneous map (cabEye.w == 0).
   if(shader.defines?.TOUR_POINT_SUN||shader.defines?.TOUR_SOFT_SUN)return
  }
  shader.fragmentShader=shader.fragmentShader.replace('float solarVisibility(){',
   'float ordinaryVisibility();\n'+(road?projected:filter)+'\nfloat ordinaryVisibility(){')
 }
 return {update,bind,uniforms}
}
