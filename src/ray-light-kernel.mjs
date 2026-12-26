import {traversal} from './ray-kernel.mjs'

// Every image is indexed bottom-up, as WebGL does. Lighting is traced on a
// grid of size.zw (normally half of size.xy in each axis). Radiance is in
// the renderer's units, before exposure.
export const FEATURES={reflection:1,shadow:2,diffuse:4,temporal:8,spatial:16,chequer:32,outline:64}
const frame=`
struct Frame{
 eye:vec4f,right:vec4f,up:vec4f,ahead:vec4f,
 previous:mat4x4f,
 previousEye:vec4f,
 sun:vec4f,
 light:vec4f,
 earth:vec4f,
 earthLight:vec4f,
 size:vec4u,
 state:vec4u,
 // Size of the traced grid one frame ago. z: rays for a mixed penumbra.
 // w: number of this frame in a picture averaged over time, else 0.
 old:vec4u,
 // The renderer's own estimate of light from the ground below and from all
 // around, used until rays have been gathered.
 below:vec4f,
 around:vec4f,
}
@group(1) @binding(0) var<uniform> f:Frame;
// The canvas between the two devices returns one for every alpha. What the
// upsampling needs to know about a texel (distance, orientation, whether a
// glossy ray was traced) travels in green and blue next to the sunlight.
fn guide(k:vec4u,glossy:bool)->vec2f{
 // Five bits each of the octahedral normal, exact in a half float.
 let q=vec2u(clamp(.5+.5*unpack2x16snorm(k.y),vec2f(0.),vec2f(1.))*31.+.5);
 let code=1.+f32(q.x+32u*q.y);
 return vec2f(max(0.,bitcast<f32>(k.x)),select(-code,code,glossy));
}
const REFLECT=${FEATURES.reflection}u;
const SHADOW=${FEATURES.shadow}u;
const DIFFUSE=${FEATURES.diffuse}u;
const TEMPORAL=${FEATURES.temporal}u;
const SPATIAL=${FEATURES.spatial}u;
const CHEQUER=${FEATURES.chequer}u;
// For grids several pixels wide: leave every outline to the full resolution.
const OUTLINE=${FEATURES.outline}u;
fn on(k:u32)->bool{return (f.state.z&k)!=0u;}
fn oct(n:vec3f)->vec2f{
 let p=n.xy/(abs(n.x)+abs(n.y)+abs(n.z));
 return select((1.-abs(p.yx))*select(vec2f(-1.),vec2f(1.),p>=vec2f(0.)),p,n.z>=0.);
}
fn unoct(p:vec2f)->vec3f{
 var n=vec3f(p,1.-abs(p.x)-abs(p.y));
 let t=max(-n.z,0.);
 n=vec3f(n.xy-select(vec2f(-t),vec2f(t),n.xy>=vec2f(0.)),n.z);
 return normalize(n);
}
// One texel of the traced grid. x distance, y normal, z surface, w instance.
fn depthOf(g:vec4u)->f32{return bitcast<f32>(g.x);}
fn normalOf(g:vec4u)->vec3f{return unoct(unpack2x16snorm(g.y));}
fn roughOf(g:vec4u)->f32{return f32((g.z>>8u)&255u)/255.;}
fn metalOf(g:vec4u)->f32{return f32(g.z&255u)/255.;}
// Radiance above which a single ray is treated as a firefly.
fn cap()->f32{return max(f.light.x,f.earthLight.x*40.)*.9;}
fn pixelRay(p:vec2f,size:vec2u)->vec3f{
 let q=2.*p/vec2f(size)-1.;
 return normalize(f.ahead.xyz+q.x*f.right.xyz+q.y*f.up.xyz);
}
`
const rays=traversal(0)+`
const SOIL=2u;
fn hash(p:vec3u)->vec3u{
 var v=p*1664525u+1013904223u;
 v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 v^=v>>vec3u(16u);
 v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;
 return v;
}
// A rank-1 sequence in time over a random start for each pixel.
fn random(p:vec2u,salt:u32)->vec2f{
 let h=vec2f(hash(vec3u(p,salt)).xy>>vec2u(8u))/16777216.;
 let n=f32(f.state.x&1023u);
 return fract(h+n*vec2f(.754877666,.569840291));
}
fn leave(p:vec3f,n:vec3f,t:f32)->vec3f{return p+n*(.0006+3e-6*t);}
// Equipment farther from its shadow than this blurs the edge over more than
// four texels of the coarse grid, seen at distance t. Such a soft shadow is
// averaged over time on that grid, like the terrain's. f.sun.w: half width of
// the solar disc in radians.
fn crisp(t:f32,n:vec3f,dir:vec3f)->f32{
 if(on(OUTLINE)||!on(TEMPORAL)){return 1e6;}
 // The classify pass sees a ring of radius 1.5. Penumbrae stretch
 // along the beam on grazing receivers, unless seen end on. Limit the
 // correction so narrow side edges keep their full-resolution samples.
 let cosine=abs(dot(n,f.sun.xyz));
 let projected=length(cross(f.sun.xyz,dir));
 let stretch=clamp(projected/max(.001,cosine),1.,1.32);
 return 2.*t*length(f.up.xyz)*2./f32(f.size.w)/(f.sun.w*stretch);
}
fn sunlit(p:vec3f,n:vec3f,t:f32)->bool{
 return !blocked(leave(p,n,t),f.sun.xyz);
}
// Same regolith response as src/regolith.mjs.
fn soil(i:f32,e:f32,c:f32)->f32{
 let s=sqrt(max(0.,.5*(1.-c)));
 let t=s/sqrt(max(1e-8,.5*(1.+c)));
 return 2.*i/max(1e-6,i+e)*(1.+.7/(1.+t/.06))/(1.+.28*s*(2.-i-e));
}
// Light leaving the surface a ray met, towards the start of that ray:
// direct sunlight and Earthshine. This is one bounce. Indicator lamps are
// seen in reflections, but like in the rasterised picture they do not light
// their surroundings: rays find them too rarely, which shows as blotches.
fn leaving(h:Hit,origin:vec3f,dir:vec3f,lamps:f32)->vec3f{
 let s=surfaceAt(h,dir);
 let p=origin+h.t*dir+s.lift;
 let i=dot(s.normal,f.sun.xyz);
 var light=vec3f(0.);
 let earthy=(instances[h.inst].flags&SOIL)!=0u;
 let diffuse=s.colour*(1.-s.metal);
 if(i>0.&&f.light.x>0.&&sunlit(p,s.normal,h.t)){
  let e=max(0.,-dot(s.normal,dir));
  let response=select(i,soil(i,e,clamp(-dot(f.sun.xyz,dir),-1.,1.)),earthy);
  light+=f.light.rgb*response*diffuse;
  // Broad highlight of metal, enough to colour what it lights.
  if(s.metal>0.){
   let half=normalize(f.sun.xyz-dir);
   let a=max(.04,s.rough*s.rough);
   let k=dot(s.normal,half);
   let d=a*a/(3.14159265*pow(k*k*(a*a-1.)+1.,2.));
   light+=f.light.rgb*i*s.colour*s.metal*min(d,24.)*.7854;
  }
 }
 light+=f.earthLight.rgb*max(0.,dot(s.normal,f.earth.xyz))*s.colour;
 return light/3.14159265+s.colour*s.glow*f.light.w*lamps;
}
`

// Header of a work list, laid out for an indirect dispatch at byte 4.
const grid=`
struct Work{count:atomic<u32>,x:u32,y:u32,z:u32}
`
const needsGlossy=`
fn glossyTexel(k:vec4u)->bool{return depthOf(k)>=0.&&roughOf(k)<.62&&((k.z>>24u)&2u)==0u;}
`
// What the camera sees on the traced grid, where that point was a frame
// ago, and whether the Sun reaches it.
export const visible=rays+frame+grid+needsGlossy+`
@group(1) @binding(1) var<storage,read_write> g:array<vec4u>;
@group(1) @binding(2) var<storage,read_write> motion:array<vec4f>;
@group(1) @binding(3) var<storage,read_write> raw:array<vec4f>;
@group(1) @binding(4) var<storage,read_write> work:Work;
@group(1) @binding(5) var<storage,read_write> list:array<u32>;
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u){
 let size=f.size.zw;
 if(any(id.xy>=size)){return;}
 let i=id.y*size.x+id.x;
 raw[3u*i]=vec4f(0.,0.,0.,-1.);
 raw[3u*i+1u]=vec4f(0.,0.,0.,-1.);
 let dir=pixelRay(vec2f(id.xy)+.5,size);
 let h=trace(f.eye.xyz,dir,.02,1e6,0u);
 if(h.inst==NONE){
  g[i]=vec4u(bitcast<u32>(-1.),0u,0u,NONE);
  motion[i]=vec4f(-1.,-1.,0.,3.);
  return;
 }
 let s=surfaceAt(h,dir);
 let p=f.eye.xyz+h.t*dir;
 g[i]=vec4u(bitcast<u32>(h.t),pack2x16snorm(oct(s.normal)),
  u32(s.metal*255.+.5)|(u32(s.rough*255.+.5)<<8u)|(instances[h.inst].flags<<24u),instances[h.inst].source);
 if(on(REFLECT)&&glossyTexel(g[i])){list[atomicAdd(&work.count,1u)]=i;}
 let w=vec4f(p,1.);
 let k=instances[h.inst];
 let old=vec3f(dot(k.px,w),dot(k.py,w),dot(k.pz,w));
 let c=f.previous*vec4f(old,1.);
 // Shadows of equipment and of the terrain are kept apart. Equipment is
 // close, with sharp edges that are resolved again at full resolution. The
 // ground throws long shadows whose edge is wide, and its grazing rays are
 // by far the most expensive ones.
 var lit=3.;
 if(on(SHADOW)){
  let from_=leave(p+s.lift,s.normal,h.t);
  // Turned away from the Sun is the surface's own matter. Where a grid is
  // coarse, calling it shaded ground would darken its sunlit neighbours.
  if(dot(s.normal,f.sun.xyz)<=-.02){lit=select(0.,2.,on(OUTLINE));}
  else{
   let reach=crisp(h.t,s.normal,dir);
   let near=blockedWithin(from_,f.sun.xyz,CASTS|GROUND,CASTS,0.,reach);
   if(near>=0.){
    lit-=1.;
    // Fraction below one half: does the penumbra outgrow one texel?
    let texel=h.t*length(f.up.xyz)*2./f32(size.y);
    if(2.*near*f.sun.w>1.2*texel){lit+=.25;}
   }
   if(on(OUTLINE)){
    // Two more points of the texel, on the plane of its surface, find the
    // shadow of a strut that passes between the centres. One half: mixed.
    // They look at opposite sides of the solar disc, another pair in each
    // frame. This also finds a penumbra many texels wide.
    let turn=6.2831853*random(id.xy,114u).x;
    let sx=normalize(cross(f.sun.xyz,vec3f(.3,.8,.52)));
    let side=.87*f.sun.w*(cos(turn)*sx+sin(turn)*cross(sx,f.sun.xyz));
    for(var j=0;j<2;j++){
     let d=pixelRay(vec2f(id.xy)+vec2f(.2,.3)+f32(j)*vec2f(.6,.4),size);
     let t=h.t*dot(dir,s.normal)/min(-1e-4,dot(d,s.normal));
     if(t<=0.||t>2.*h.t){continue;}
     let q=leave(f.eye.xyz+t*d+s.lift,s.normal,t);
     if((blockedBy(q,f.sun.xyz+select(side,-side,j==1),CASTS|GROUND,CASTS)>=0.)!=(near>=0.)){lit+=.5;break;}
    }
   }
   // Relief below two centimetres is drawn by the normal map. At a solar
   // elevation of one degree it would also throw metre-long mesh shadows.
   let soilStart=from_+select(vec3f(0.),.02*s.normal,(instances[h.inst].flags&GROUND)!=0u);
   // A low Sun is half behind the horizon over long stretches. Aim at
   // another point of its disc in each frame and average over time.
   let u=random(id.xy,113u);
   let e=f.sun.w*sqrt(u.x);
   let x=normalize(cross(f.sun.xyz,vec3f(.3,.8,.52)));
   let y=cross(x,f.sun.xyz);
   let aim=f.sun.xyz+e*(cos(6.2831853*u.y)*x+sin(6.2831853*u.y)*y);
   if(blockedBy(soilStart,aim,CASTS|GROUND,CASTS|GROUND)>=0.){lit-=2.;}
   else if(reach<1e6&&blockedWithin(from_,aim,CASTS|GROUND,CASTS,reach,1e6)>=0.){lit-=2.;}
  }
 }
 motion[i]=vec4f(select(vec2f(-1.),.5+.5*c.xy/c.w,c.w>0.),distance(old,f.previousEye.xyz),lit);
}`

// One diffuse ray for every second texel, in a chequered pattern that
// alternates between frames. Each lane of a workgroup has a ray to trace.
export const diffuse=rays+frame+`
@group(1) @binding(1) var<storage,read> g:array<vec4u>;
@group(1) @binding(2) var<storage,read_write> raw:array<vec4f>;
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) lane:vec3u){
 let size=f.size.zw;
 var id=lane;
 if(on(CHEQUER)){id.x=2u*lane.x+((lane.y+f.state.x)&1u);}
 if(any(id.xy>=size)){return;}
 let i=id.y*size.x+id.x;
 let k=g[i];
 let t=depthOf(k);
 if(t<0.){return;}
 let dir=pixelRay(vec2f(id.xy)+.5,size);
 let n=normalOf(k);
 let p=leave(f.eye.xyz+t*dir,n,t);
 let r=random(id.xy,17u);
 let z=2.*r.x-1.;
 let a=6.2831853*r.y;
 let c=sqrt(max(0.,1.-z*z));
 let d=normalize(n+.9995*vec3f(c*cos(a),c*sin(a),z));
 let h=trace(p,d,0.,1e6,0u);
 var light=vec3f(0.);
 if(h.inst!=NONE){light=min(leaving(h,p,d,0.),vec3f(cap()));}
 raw[3u*i]=vec4f(light,select(h.t,1e6,h.inst==NONE));
}`
export const glossy=rays+frame+`
struct Size{count:u32,x:u32,y:u32,z:u32}
@group(1) @binding(1) var<storage,read> g:array<vec4u>;
@group(1) @binding(2) var<storage,read_write> raw:array<vec4f>;
@group(1) @binding(3) var<storage,read> work:Size;
@group(1) @binding(4) var<storage,read> list:array<u32>;
fn frameOf(n:vec3f)->mat3x3f{
 let s=select(-1.,1.,n.z>=0.);
 let a=-1./(s+n.z);
 let b=n.x*n.y*a;
 return mat3x3f(vec3f(1.+s*n.x*n.x*a,s*b,-s*n.x),vec3f(b,s+n.y*n.y*a,-n.y),n);
}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) w:vec3u){
 if(w.x>=work.count){return;}
 let i=list[w.x];
 let size=f.size.zw;
 let id=vec2u(i%size.x,i/size.x);
 let k=g[i];
 let t=depthOf(k);
 let dir=pixelRay(vec2f(id)+.5,size);
 let n=normalOf(k);
 let p=leave(f.eye.xyz+t*dir,n,t);
 let rough=roughOf(k);
 // Sample the distribution of visible normals (Heitz 2018).
 let a=max(.0004,rough*rough);
 let b=frameOf(n);
 let v=normalize(-dir*b);
 let r=random(id,71u);
 let vh=normalize(vec3f(a*v.xy,max(v.z,1e-4)));
 let l=dot(vh.xy,vh.xy);
 let t1=select(vec3f(1.,0.,0.),vec3f(-vh.y,vh.x,0.)/sqrt(max(l,1e-12)),l>1e-9);
 let t2=cross(vh,t1);
 // Keep the sample off the outer edge, where one ray stands for many.
 let q=sqrt(r.x*.92);
 let phi=6.2831853*r.y;
 let u1=q*cos(phi);
 let s=.5*(1.+vh.z);
 let u2=(1.-s)*sqrt(max(0.,1.-u1*u1))+s*q*sin(phi);
 let m=u1*t1+u2*t2+sqrt(max(0.,1.-u1*u1-u2*u2))*vh;
 let half=b*normalize(vec3f(a*m.xy,max(0.,m.z)));
 var d=reflect(dir,half);
 if(dot(d,n)<=.001){d=normalize(d+n*(.002-dot(d,n)));}
 let h=trace(p,d,0.,1e6,0u);
 var light=vec3f(0.);
 if(h.inst!=NONE){light=min(leaving(h,p,d,1.-smoothstep(.12,.3,rough)),vec3f(cap()));}
 raw[3u*i+1u]=vec4f(light,select(h.t,1e6,h.inst==NONE));
}`

// Blend with what the same point received in earlier frames.
export const temporal=frame+`
@group(1) @binding(1) var<storage,read> g:array<vec4u>;
@group(1) @binding(2) var<storage,read> before:array<vec4u>;
@group(1) @binding(3) var<storage,read> motion:array<vec4f>;
@group(1) @binding(4) var<storage,read> raw:array<vec4f>;
@group(1) @binding(5) var<storage,read> old:array<vec4f>;
@group(1) @binding(6) var<storage,read_write> now:array<vec4f>;
fn luma(c:vec3f)->f32{return dot(c,vec3f(.2126,.7152,.0722));}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u){
 let size=f.size.zw;
 let last=f.old.xy;
 if(any(id.xy>=size)){return;}
 let i=id.y*size.x+id.x;
 let k=g[i];
 let m=motion[i];
 for(var layer=0u;layer<3u;layer++){
  var fresh=vec4f(f32(u32(m.w)>>1u),0.,0.,1.);
  if(layer<2u){fresh=raw[3u*i+layer];}
  else if(depthOf(k)<0.){fresh.a=-1.;}
  // A sample that is not a number would stay in the history for good.
  if(!all(abs(fresh.rgb)<vec3f(1e9))){fresh=vec4f(0.,0.,0.,fresh.a);}
  let waiting=layer==0u&&fresh.a<0.&&on(CHEQUER)&&on(DIFFUSE)&&depthOf(k)>=0.;
  // Nothing here. The sky hides no Sun from the outlines in front of it.
  if(fresh.a<0.&&!waiting){now[3u*i+layer]=vec4f(select(0.,1.,layer==2u),0.,0.,0.);continue;}
  var past=vec3f(0.);
  var count=0.;
  // Neighbouring texels of ground seen at a grazing angle lie far apart.
  let away=abs(dot(normalOf(k),pixelRay(vec2f(id.xy)+.5,size)));
  let near=.02*m.z+.01+2.*m.z*length(f.up.xyz)*2./(f32(size.y)*max(.004,away));
  if(on(TEMPORAL)&&f.state.y>0u&&all(m.xy>=vec2f(0.))&&all(m.xy<vec2f(1.))){
   let q=m.xy*vec2f(last)-.5;
   let base=floor(q);
   let r=q-base;
   var sum=0.;
   for(var j=0;j<4;j++){
    let o=vec2i(j&1,j>>1);
    let at=vec2i(base)+o;
    if(any(at<vec2i(0))||any(at>=vec2i(last))){continue;}
    let b=u32(at.y)*last.x+u32(at.x);
    let s=before[b];
    if(s.w!=k.w){continue;}
    if(abs(depthOf(s)-m.z)>near||dot(normalOf(s),normalOf(k))<.9){continue;}
    let h=old[3u*b+layer];
    if(h.a<=0.){continue;}
    let wxy=select(1.-r,r,o==vec2i(1));
    let w=wxy.x*wxy.y+1e-4;
    past+=w*h.rgb;count+=w*h.a;sum+=w;
   }
   if(sum>.01){past/=sum;count/=sum;}else{count=0.;}
  }
  if(count<1.&&layer<2u&&depthOf(k)>=0.){
   // Nothing known here yet: a cut, or something just uncovered. Start from
   // the estimate, worth three rays, instead of from one noisy sample.
   let n=normalOf(k);
   past=(f.below.rgb*(.5-.5*n.z)+f.around.rgb)/3.14159265;
   count=select(3.,1.,layer==1u);
  }
  if(waiting){
   // Not its turn. Keep the past.
   now[3u*i]=vec4f(past,count);
   continue;
  }
  if(layer<2u&&count>=4.&&on(SPATIAL)){
   // A ray that finds something far brighter than all before it counts for
   // less, or it would stand out as a blotch until it is averaged away.
   let known=luma(past)+luma(f.below.rgb+f.around.rgb)/3.14159265;
   fresh=vec4f(fresh.rgb*min(1.,16.*known/max(1e-6,luma(fresh.rgb))),fresh.a);
  }
  if(layer==2u&&count>0.){
   // Where all around are in full light or in full shade, a shadow has moved
   // on. Follow it instead of averaging it away slowly.
   var sum=0.;
   var n=0.;
   for(var y=-2;y<=2;y++){for(var x=-2;x<=2;x++){
    let at=vec2i(id.xy)+vec2i(x,y);
    if(any(at<vec2i(0))||any(at>=vec2i(size))){continue;}
    let b=u32(at.y)*size.x+u32(at.x);
    if(g[b].w!=k.w){continue;}
    sum+=f32(u32(motion[b].w)>>1u);n+=1.;
   }}
   if(n>12.&&(sum==0.||sum==n)){past.x=mix(past.x,sum/n,.25);}
  }
  let rough=roughOf(k);
  var limit=f32(f.state.y);
  if(layer==1u){
   // A reflection slides over its surface. Bound the past by the present
   // neighbourhood, tightly for a mirror.
   limit=mix(6.,limit,smoothstep(.12,.5,rough));
   if(count>0.){
    var mean=vec3f(0.);
    var square=vec3f(0.);
    var n=0.;
    for(var y=-2;y<=2;y++){for(var x=-2;x<=2;x++){
     let at=vec2i(id.xy)+vec2i(x,y);
     if(any(at<vec2i(0))||any(at>=vec2i(size))){continue;}
     let b=u32(at.y)*size.x+u32(at.x);
     let s=raw[3u*b+1u];
     if(s.a<0.||g[b].w!=k.w){continue;}
     mean+=s.rgb;square+=s.rgb*s.rgb;n+=1.;
    }}
    mean/=max(1.,n);
    let spread=sqrt(max(vec3f(0.),square/max(1.,n)-mean*mean))*mix(1.1,2.2,smoothstep(.1,.4,rough))+.02*mean;
    past=clamp(past,mean-spread,mean+spread);
   }
  }
  // The first frame after a cut has no past at all.
  count=min(count+1.,max(1.,limit));
  now[3u*i+layer]=vec4f(mix(past,fresh.rgb,1./count),count);
 }
}`

// Edge-stopping wavelet filter, one iteration. pass.x is the step.
export const spatial=frame+`
@group(1) @binding(1) var<storage,read> g:array<vec4u>;
@group(1) @binding(2) var<storage,read> source:array<vec4f>;
@group(1) @binding(3) var<storage,read_write> result:array<vec4f>;
@group(1) @binding(4) var<uniform> level:vec4u;
fn luma(c:vec3f)->f32{return dot(c,vec3f(.2126,.7152,.0722));}
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u){
 let size=f.size.zw;
 if(any(id.xy>=size)){return;}
 let i=id.y*size.x+id.x;
 let k=g[i];
 let t=depthOf(k);
 let diffuse=source[3u*i];
 let glossy=source[3u*i+1u];
 if(t<0.){result[3u*i]=vec4f(0.);result[3u*i+1u]=vec4f(0.);result[3u*i+2u]=vec4f(1.);return;}
 let n=normalOf(k);
 let p=f.eye.xyz+t*pixelRay(vec2f(id.xy)+.5,size);
 let pixel=t*length(f.up.xyz)*2./f32(size.y);
 let stride=i32(level.x);
 let rough=roughOf(k);
 // Young pixels accept neighbours of any brightness.
 let young=1./max(1.,diffuse.a);
 // A single bright ray must not protect itself from its neighbours: the
 // first iteration follows geometry alone, later ones the smoothed light.
 let open=level.x==1u;
 let tolerance=.45+3.*young;
 let floorLight=max(1e-8,2e-4*f.light.x+.02*f.earthLight.x);
 let shine=smoothstep(.06,.42,rough);
 let core=array<f32,3>(.375,.25,.0625);
 var a=vec3f(0.);var wa=0.;
 var b=vec3f(0.);var wb=0.;
 var v=0.;var wv=0.;
 let la=luma(diffuse.rgb);
 let lb=luma(glossy.rgb);
 for(var y=-2;y<=2;y++){for(var x=-2;x<=2;x++){
  let at=vec2i(id.xy)+stride*vec2i(x,y);
  if(any(at<vec2i(0))||any(at>=vec2i(size))){continue;}
  let j=u32(at.y)*size.x+u32(at.x);
  let s=g[j];
  let ts=depthOf(s);
  if(ts<0.){continue;}
  let q=f.eye.xyz+ts*pixelRay(vec2f(at)+.5,size);
  // Distance from the receiver's plane, in texels of the traced grid.
  let plane=abs(dot(q-p,n))/(pixel*f32(stride)*.7+.0008);
  let c=max(0.,dot(normalOf(s),n));
  let w=core[abs(x)]*core[abs(y)]*exp(-plane)*pow(c,24.);
  if(w<1e-5){continue;}
  // Sunlight past the terrain: only the finest step, to keep its edge.
  if(level.x==1u||(x==0&&y==0)){v+=w*source[3u*j+2u].x;wv+=w;}
  let da=source[3u*j];
  let kd=w*select(exp(-abs(luma(da.rgb)-la)/(tolerance*(la+luma(da.rgb))+floorLight)),1.,open);
  a+=kd*da.rgb;wa+=kd;
  let db=source[3u*j+1u];
  if(db.a>0.&&glossy.a>0.){
   let same=1.-smoothstep(.02,.16,abs(roughOf(s)-rough));
   let kg=w*same*select(shine,1.,x==0&&y==0)*select(exp(-abs(luma(db.rgb)-lb)/((.4+2.*young)*(lb+luma(db.rgb))+floorLight)),1.,open);
   b+=kg*db.rgb;wb+=kg;
  }
 }}
 result[3u*i]=vec4f(select(diffuse.rgb,a/max(1e-9,wa),wa>0.),diffuse.a);
 result[3u*i+1u]=vec4f(select(glossy.rgb,b/max(1e-9,wb),wb>0.),glossy.a);
 result[3u*i+2u]=vec4f(select(1.,v/max(1e-9,wv),wv>0.),0.,0.,source[3u*i+2u].a);
}`

// Full-resolution sunlight. The coarse grid settles every pixel whose
// surroundings agree. The others go on a list, so that the rays of a
// penumbra fill whole workgroups instead of a few lanes in each.
export const classify=frame+grid+`
@group(1) @binding(1) var<storage,read> g:array<vec4u>;
@group(1) @binding(2) var<storage,read> motion:array<vec4f>;
@group(1) @binding(3) var<storage,read_write> work:Work;
@group(1) @binding(4) var<storage,read_write> list:array<u32>;
@group(1) @binding(5) var atlas:texture_storage_2d<rgba16float,write>;
@group(1) @binding(6) var<storage,read> light:array<vec4f>;
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u){
 let size=f.size.xy;
 if(any(id.xy>=size)){return;}
 let half=f.size.zw;
 let c=(vec2f(id.xy)+.5)*vec2f(half)/vec2f(size)-.5;
 let base=vec2i(floor(c));
 let r=c-floor(c);
 var lit=0.;
 var ground=0.;
 var low=1.;
 var high=0.;
 // The four texels around the pixel, and one more ring where the blocker is
 // far enough for a penumbra wider than a texel.
 var wide=false;
 var ringLow=1.;
 var ringHigh=0.;
 var mixed=false;
 var dim=1.;
 var bright=0.;
 for(var y=-1;y<=2;y++){for(var x=-1;x<=2;x++){
  let at=clamp(base+vec2i(x,y),vec2i(0),vec2i(half)-1);
  let j=u32(at.y)*half.x+u32(at.x);
  let bits=motion[j].w;
  let v=f32(u32(bits)&1u);
  let e=light[3u*j+2u].x;
  // Where the ground is in shadow the equipment adds nothing.
  if(e>.01){
   if(x>=0&&x<2&&y>=0&&y<2){low=min(low,v);high=max(high,v);}
   ringLow=min(ringLow,v);ringHigh=max(ringHigh,v);
   var more=fract(bits);
   if(more>=.5){more-=.5;mixed=mixed||(x>=0&&x<2&&y>=0&&y<2);}
   if(more>.1){wide=true;}
  }
  if(x>=0&&x<2&&y>=0&&y<2){
   let w=mix(1.-r.x,r.x,f32(x))*mix(1.-r.y,r.y,f32(y));
   lit+=w*v;ground+=w*e;
   dim=min(dim,e);bright=max(bright,e);
  }
 }}
 // The terrain's shadow on one thing must not spill onto what is behind it.
 if(!mixed&&bright-dim>.3){
  let first=g[u32(clamp(base.y,0,i32(half.y)-1))*half.x+u32(clamp(base.x,0,i32(half.x)-1))].w;
  for(var j=1;j<4;j++){
   let q=clamp(base+vec2i(j&1,j>>1),vec2i(0),vec2i(half)-1);
   if(g[u32(q.y)*half.x+u32(q.x)].w!=first){mixed=true;}
  }
 }
 if(high-low>.5||mixed||(wide&&ringHigh-ringLow>.5)){
  let at=atomicAdd(&work.count,1u);
  // The top bit: the four nearest texels do not share one flat surface.
  var edge=0u;
  let start=clamp(base,vec2i(0),vec2i(half)-1);
  let first=g[u32(start.y)*half.x+u32(start.x)];
  let n=normalOf(first);
  let t=depthOf(first);
  let level=t*dot(pixelRay(vec2f(start)+.5,half),n);
  for(var j=1;j<4;j++){
   let q=clamp(base+vec2i(j&1,j>>1),vec2i(0),vec2i(half)-1);
   let s=g[u32(q.y)*half.x+u32(q.x)];
   // A plate and the wall behind it are parallel, and one part.
   let step=abs(depthOf(s)*dot(pixelRay(vec2f(q)+.5,half),n)-level);
   if(s.w!=first.w||dot(normalOf(s),n)<.995||step>.002+.0015*t){edge=0x80000000u;}
  }
  list[at]=id.x|(id.y<<15u)|edge;
  return;
 }
 var aside=vec2f(0.);
 if(all(id.xy<half)){let i=id.y*half.x+id.x;aside=guide(g[i],light[3u*i+1u].a>0.);}
 textureStore(atlas,id.xy,vec4f(lit*ground,aside,1.));
}`
// Turn a number of items into a number of 64-wide workgroups.
export const arrange=grid+`
@group(0) @binding(0) var<storage,read_write> work:Work;
@compute @workgroup_size(1) fn main(){
 work.x=(atomicLoad(&work.count)+63u)/64u;work.y=1u;work.z=1u;
}`
export const penumbra=rays+frame+`
struct Size{count:u32,x:u32,y:u32,z:u32}
@group(1) @binding(1) var<storage,read> g:array<vec4u>;
@group(1) @binding(3) var<storage,read> work:Size;
@group(1) @binding(4) var<storage,read> list:array<u32>;
@group(1) @binding(5) var atlas:texture_storage_2d<rgba16float,write>;
@group(1) @binding(6) var<storage,read> light:array<vec4f>;
fn free(p:vec3f,d:vec3f,reach:f32)->f32{return select(1.,0.,blockedWithin(p,d,CASTS|GROUND,CASTS,0.,reach)>=0.);}
@compute @workgroup_size(64) fn main(@builtin(global_invocation_id) k:vec3u){
 if(k.x>=work.count){return;}
 let item=list[k.x];
 let id=vec2u(item&0x7fffu,(item>>15u)&0xffffu);
 let size=f.size.xy;
 let half=f.size.zw;
 let dir=pixelRay(vec2f(id)+.5,size);
 let base=clamp(vec2i(floor((vec2f(id)+.5)*vec2f(half)/vec2f(size)-.5)),vec2i(0),vec2i(half)-1);
 let first=g[u32(base.y)*half.x+u32(base.x)];
 // Inside one flat surface the point follows from its plane. Across an
 // outline the pixel has to be looked up again.
 var n=normalOf(first);
 var t=depthOf(first);
 if((item&0x80000000u)==0u&&t>=0.){
  let q=t*pixelRay(vec2f(base)+.5,half);
  t=dot(q,n)/min(-1e-4,dot(dir,n));
 }else{
  let h=trace(f.eye.xyz,dir,.02,1e6,0u);
  t=-1.;
  if(h.inst!=NONE){n=surfaceAt(h,dir).normal;t=h.t;}
 }
 var lit=1.;
 if(t>=0.){
  let p=leave(f.eye.xyz+t*dir,n,t);
  if(dot(n,f.sun.xyz)<=-.02){lit=0.;}
  else{
   let a=6.2831853*fract(52.982*fract(dot(vec2f(id),vec2f(.06711,.00584)))+.618034*f32(f.old.w&1023u));
   let x=normalize(cross(f.sun.xyz,vec3f(.3,.8,.52)));
   let y=cross(x,f.sun.xyz);
   // Two rays through opposite sides of the solar disc settle most of the
   // list. Only where they disagree is the rest of the disc sampled.
   let across=.87*f.sun.w*(cos(a)*x+sin(a)*y);
   let reach=crisp(t,n,dir);
    var sum=free(p,f.sun.xyz+across,reach)+free(p,f.sun.xyz-across,reach);
   var count=2.;
   if(sum==1.){
    let n=f32(f.old.z);
    for(var j=0;j<i32(f.old.z);j++){
     let rr=f.sun.w*sqrt((f32(j)+.5)/n);
     let q=a+1.1+2.3999632*f32(j);
     sum+=free(p,f.sun.xyz+rr*(cos(q)*x+sin(q)*y),reach);
    }
    count+=n;
   }
   lit=sum/count;
  }
 }
 // The terrain's shadow from the coarse grid.
 let c=(vec2f(id)+.5)*vec2f(half)/vec2f(size)-.5;
 let r=c-floor(c);
 var ground=0.;
 var total=0.;
 for(var j=0;j<4;j++){
  let o=vec2i(j&1,j>>1);
  let q=clamp(vec2i(floor(c))+o,vec2i(0),vec2i(half)-1);
  let at=u32(q.y)*half.x+u32(q.x);
  let k=mix(1.-r,r,vec2f(o));
  let w=k.x*k.y*exp(-abs(depthOf(g[at])-t)/(.01*t+.01))+1e-5;
  ground+=w*light[3u*at+2u].x;total+=w;
 }
 var aside=vec2f(0.);
 if(all(id<half)){let i=id.y*half.x+id.x;aside=guide(g[i],light[3u*i+1u].a>0.);}
 textureStore(atlas,id,vec4f(lit*ground/total,aside,1.));
}`

// The two coarse images side by side above the sunlight.
export const copy=frame+`
@group(1) @binding(3) var<storage,read> light:array<vec4f>;
@group(1) @binding(5) var atlas:texture_storage_2d<rgba16float,write>;
@compute @workgroup_size(8,8) fn main(@builtin(global_invocation_id) id:vec3u){
 let half=f.size.zw;
 if(any(id.xy>=half)){return;}
 let i=id.y*half.x+id.x;
 var a=light[3u*i].rgb;
 if(f.state.w==1u){a=vec3f(light[3u*i].a/28.)*f.light.x*.02;}
 textureStore(atlas,vec2u(id.x,f.size.y+id.y),vec4f(a,1.));
 textureStore(atlas,vec2u(half.x+id.x,f.size.y+id.y),vec4f(light[3u*i+1u].rgb,1.));
}`
