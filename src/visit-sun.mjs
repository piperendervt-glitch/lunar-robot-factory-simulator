// Conservative depth ranges for the two headset projections. One cell
// covers 8 x 8 packed depths. Keep both projections in a single sampler.
// Built once per pair of eyes, after casting and before the first receiver.
// The same survey pass already reads both maps and unpacks their depths.
import {WebGLRenderTarget,FloatType,NearestFilter} from 'three'

export const ranges={value:null}
export const rangePass=`
 uniform int rangeMode;
 uniform sampler2D blocks;
 uniform float rangeScale;
 vec2 boundsAt(ivec2 p,ivec2 lo,ivec2 hi){
  return texelFetch(blocks,clamp(p,lo,hi),0).xy;
 }
 vec4 reduceDepth(){
  ivec2 tile=ivec2(gl_FragCoord.xy);
  bool closeMap=tile.x<256;
  vec2 interval=vec2(1.,0.);
  if(rangeMode==1){
   ivec2 start=(tile-ivec2(closeMap?0:256,0))*8;
   for(int i=0;i<64;i++){
    ivec2 q=start+ivec2(i&7,i>>3);
    float z=unpackRGBAToDepth(closeMap?texelFetch(nearMap,q,0):texelFetch(farMap,q,0));
    interval=vec2(min(interval.x,z),max(interval.y,z));
   }
   return vec4(interval,0.,0.);
  }
  ivec2 lo=ivec2(closeMap?0:256,0),hi=ivec2(closeMap?255:767,255);
  // Include at least eight extra texels on each side. This covers
  // the four diagonal probes and both reconstruction kernels.
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 v=boundsAt(tile+ivec2(x,y),lo,hi);
   interval=vec2(min(interval.x,v.x),max(interval.y,v.y));
  }
  // A remote probe only counts if gap * tan(solar radius) >= r.
  // A translated tile can straddle two cells along the probe axis.
  vec2 density=closeMap?vec2(256./32.,256./18.):vec2(512./480.,256./128.);
  float limit=1.,areaLimit=1.;
  for(int j=0;j<3;j++){
   float r=.18*exp2(1.6*float(j));
   ivec2 k=ivec2(floor(r*density));
   float z=1.;
   for(int i=0;i<2;i++){
    ivec2 dx=ivec2(k.x+i,0),dy=ivec2(0,k.y+i);
    z=min(z,min(boundsAt(tile+dx,lo,hi).x,boundsAt(tile-dx,lo,hi).x));
    z=min(z,min(boundsAt(tile+dy,lo,hi).x,boundsAt(tile-dy,lo,hi).x));
   }
   limit=min(limit,z+r/rangeScale);
   // The .128 m probes of large near pixels land in the union
   // of the 3 x 3 guard and the .18 m axial cells (x: 1,2 and
   // y: 1,2 cells away). They count at half their radius.
   if(j==0)areaLimit=min(interval.x,z)+.064/rangeScale;
  }
  return vec4(interval,limit,areaLimit);
 }
`

// Don't classify an inclined depth comparison, an independently
// integrated timetable, or an unresolved large-pixel footprint.
// No vote or threshold on the fraction of points in shadow: a single
// disagreeing texel in the footprint forces the original disc integral.
export const rangeTest=`
 #if !defined(PLANE_RECEIVER) && !defined(SIGN_BACK)
  uniform sampler2D sunRanges;
  float uniformDisc(vec3 p,vec2 size,vec2 span,out bool remote){
   remote=true;
   if(textureSize(sunRanges,0).x!=768)return -1.;
   ivec2 tile=min(ivec2(p.xy*size),ivec2(size)-1)/8;
   if(span.x>33.)tile.x+=256;
   vec4 bounds=texelFetch(sunRanges,tile,0);
   const float error=2.e-6;
   if(p.z+error>=bounds.z)return -1.;
   // Even on an edge, no probe at the three remote radii can
   // contribute. The local search and disc still run in full.
   remote=false;
   float gap=(p.z+error-bounds.x)*sunDisk.y;
   #ifdef AREA_RECEIVER
    // The closer .016 and .045 m probes are inside the guard.
    // Preserve the full area integral whenever it could be used.
    if(span.x<33.&&12.*max(pixelVariance.x,pixelVariance.y)>4.*(span.x/size.x)*(span.x/size.x)
       &&(p.z+error>=bounds.w||gap*sunDisk.z>=4.*span.y/size.y))return -1.;
   #endif
   if(gap<=.004)return 1.;
   // Reserve two cells of the guard for the bilinear and cubic taps.
   if((p.z-error-bounds.y)*sunDisk.y>.004&&gap*sunDisk.z<6.*span.y/size.y)return 0.;
   return -1.;
  }
 #endif
`

export function depthRanges(renderer,scene,near,far,quad,map){
 Object.assign(map,{blocks:{value:null},rangeMode:{value:0},rangeScale:{value:0}})
 let small,wide,session
 function target(){
  return new WebGLRenderTarget(768,256,{type:FloatType,minFilter:NearestFilter,magFilter:NearestFilter,depthBuffer:false})
 }
 function release(){
  session?.removeEventListener('end',release)
  session=null
  scene.userData.afterCast=null
  if(ranges.value===wide?.texture)ranges.value=null
  small?.dispose();wide?.dispose();small=wide=null
 }
 function reduce(){
  const a=near.shadow.map,b=far.shadow.map
  if(!a||!b||a.width!==2048||a.height!==2048||b.width!==4096||b.height!==2048)return
  if(!session||session!==renderer.xr.getSession())return
  const old=renderer.getRenderTarget(),shadow=renderer.shadowMap,auto=shadow.autoUpdate
  const xr=renderer.xr.enabled
  try{
   renderer.xr.enabled=shadow.autoUpdate=false
   map.nearMap.value=a.texture;map.farMap.value=b.texture
   map.rangeMode.value=1
   renderer.setRenderTarget(small);quad.render(renderer)
   map.rangeMode.value=2;map.blocks.value=small.texture
   renderer.setRenderTarget(wide);quad.render(renderer)
   ranges.value=wide.texture
  }finally{
   renderer.setRenderTarget(old)
   renderer.xr.enabled=xr;shadow.autoUpdate=auto
   map.rangeMode.value=0;map.blocks.value=null
  }
 }
 function select(g,disc,weight){
  ranges.value=null
  scene.userData.afterCast=null
  if(!g?.tourVR||!g.soft||g.shadow!==2||g.distance!==240||!renderer.xr.isPresenting||
     !renderer.extensions.has('EXT_color_buffer_float'))return
  // Reserve both targets during the first draw behind the loading sign.
  if(!session){
   session=renderer.xr.getSession()
   if(!session)return
   session.addEventListener('end',release,{once:true})
   small=target();wide=target()
   renderer.initRenderTarget(small);renderer.initRenderTarget(wide)
  }
  map.rangeScale.value=disc.y*disc.z
  if(weight===1&&disc.z>0)scene.userData.afterCast=reduce
 }
 select.dispose=release
 return select
}
