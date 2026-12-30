// Same 64 x 36 meter and adaptation as exposure.mjs. In a live desktop
// tour keep the two readings on the GPU. A fence on the packed pixels
// does not stop getBufferSubData from waiting for later queued frames.
import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {meterSize,maxEV,filmLimit,visitTau} from './exposure.mjs'

const [w,h]=meterSize
// One point per sample, additive blending into one pixel per bin.
// Count, eligible foreground count, daylight weight and visit field.
const gather=`
 uniform sampler2D card;
 varying vec4 tally;
 void main(){
  ivec2 p=ivec2(gl_VertexID%${w},gl_VertexID/${w});
  vec4 sampleCard=texelFetch(card,p,0);
  float bin=round(sampleCard.r*255.);
  vec2 v=(2.*vec2(p)+1.)/vec2(${w}.,${h}.)-1.;
  float useCard=gl_VertexID<${Math.ceil(w*h*.38)}&&bin>=169.&&bin<=210.?1.:0.;
  tally=vec4(1.,useCard,1./(1.+3.*dot(v,v)),round(sampleCard.b*255.));
  gl_Position=vec4((bin+.5)/128.-1.,0.,0.,1.);
  gl_PointSize=1.;
 }`
const adaptEV=`
 uniform float darkTau;
 vec2 adaptEV(vec4 state,float time){
  vec2 tau=mix(vec2(darkTau),vec2(.16),lessThan(state.zw,state.xy));
  return mix(state.zw,state.xy,exp(-time/tau));
 }`
const develop=`
 uniform sampler2D card,bins,prior;
 uniform vec2 initial;
 uniform float elapsed,ceiling;
 uniform int adaptationMode;
 uniform bool first;
 ${adaptEV}
 // Rank within the one-eighth stop interval. Match meterRank at ties.
 float rankIn(float bin,float n,float count,float rank){
  return rank>n&&rank<=n+count?bin+(rank-n)/count-.5:0.;
 }
 float printAim(float day,float mid,float bright){
  if(mid<=0.||bright>=3000.)return day;
  float key=clamp(.14+.05*log2(mid/300.)/log2(10.),.09,.19);
  float contrast=clamp((bright/mid-2.)/6.,0.,1.);
  float streaks=smoothstep(4.,6.5,log2(bright/mid));
  float limit=mix(mix(2.*key,min(.19,2.*key),contrast),.75,streaks);
  float ev=min(day,log2(${Math.PI*136000}*min(key/mid,limit/bright)));
  float reserve=clamp(log2(bright/mid)-1.,0.,1.);
  float limited=-log2(length(vec2(exp2(-ev),reserve/mix(${filmLimit.plain}.,${filmLimit.streaks}.,streaks))));
  return mix(limited,day,smoothstep(0.,log2(1.25),log2(bright/2400.)));
 }
 void main(){
  float n=0.,m=0.,light=0.,weight=0.,lo=0.,hi=0.,top=0.;
  float field=0.,dim=0.;
  int size=textureSize(bins,0).x;
  for(int i=0;i<size;i++){
   vec4 bin=texelFetch(bins,ivec2(i,0),0);
   float b=float(i);
   lo+=rankIn(b,n,bin.x,${(w*h*.5).toFixed(1)});
   hi+=rankIn(b,n,bin.x,${w*h*.9});
   top+=rankIn(b,n,bin.x,${w*h*.97});
   n+=bin.x;
   m+=bin.y;
   weight+=bin.z;
   field+=bin.w;
   dim+=bin.w*(1.-smoothstep(98.,137.,b));
   light+=bin.z*sqrt(clamp((exp2(b/8.-30.)-1.e-7)/.015,0.,1.));
  }
  float foreground=0.,sum=0.;
  for(int i=169;i<=210;i++){
   float count=texelFetch(bins,ivec2(i,0),0).g;
   foreground+=rankIn(float(i),sum,count,.51*m);
   sum+=count;
  }
  float bright=light/weight+.09375*texelFetch(card,ivec2(0),0).g;
  float target=clamp(2.25*log2(.75/max(1.e-15,bright)),0.,${maxEV}.);
  float blend=smoothstep(16.,115.,m);
  float film=mix(4.4+target,clamp(log2(.68)+30.-foreground/8.,4.3,8.),blend);
  film+=.56*blend*smoothstep(.8,2.8,target);
  vec2 lux=${Math.PI*136000}*exp2(vec2(lo,hi)/8.-30.);
  film=printAim(film,lux.x,lux.y);
  float guard=log2(6.4)+30.-top/8.;
  film=min(ceiling,min(film,max(film-.5,guard)));
  if(adaptationMode>0){
   float coverage=field/(255.*n);
   bool cabin=adaptationMode==2;
   float a=cabin?1.-smoothstep(.004,.032,coverage):
    smoothstep(.56,.90,dim/max(1.,field))*smoothstep(.10,.153,coverage);
   vec2 base=min(vec2(ceiling),vec2(target+log2(6.),film));
   vec2 gain=cabin?vec2(min(11.4,ceiling)):min(vec2(14.5),base+3.);
   vec2 adjusted=mix(base,gain,a);
   film=adjusted.y;
   target=adjusted.x-log2(6.);
  }
  vec2 current=first?initial:adaptEV(texelFetch(prior,ivec2(0),0),elapsed);
  gl_FragColor=vec4(current,target,film);
 }`

// Integrate piecewise exponential adaptation in the three screen vertices,
// once for the time since the last sample, without an extra per-frame pass.
export const meterVertex=`
 uniform sampler2D readings;
 uniform float sinceReading,baseKnee;
 varying vec3 liveExposure;
 ${adaptEV}
 void main(){
  uvFrame=uv;
  liveExposure=vec3(0.);
  if(sinceReading>=0.){
   vec2 ev=adaptEV(texelFetch(readings,ivec2(0),0),sinceReading);
   liveExposure=vec3(baseKnee*exp2(-ev.x/3.),exp2(ev.y),6.*exp2(ev.x));
  }
  gl_Position=vec4(position.xy,0.,1.);
 }`

export function tourMeter(renderer,card){
 const props={depthBuffer:false,type:T.FloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter}
 const bins=new T.WebGLRenderTarget(256,1,props)
 let prior=new T.WebGLRenderTarget(1,1,props),out=prior.clone()
 const shared={value:card.texture}
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(new Float32Array(w*h*3),3))
 const points=new T.Points(g,new T.ShaderMaterial({
  uniforms:{card:shared},vertexShader:gather,
  fragmentShader:'varying vec4 tally;void main(){gl_FragColor=tally;}',
  transparent:true,depthTest:false,depthWrite:false,toneMapped:false,
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendEquation:T.AddEquation
 }))
 points.frustumCulled=false
 const camera=new T.Camera(),clear=new T.Color()
 const u={card:shared,bins:{value:bins.texture},prior:{value:null},elapsed:{value:0},
  first:{value:true},initial:{value:new T.Vector2()},ceiling:{value:0},
  adaptationMode:{value:0},darkTau:{value:2.6}}
 const reduce=new FullScreenQuad(new T.ShaderMaterial({
  uniforms:u,vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader:develop,depthTest:false,depthWrite:false,toneMapped:false
 }))
 return function measure(ev,printEV,ceiling,elapsed,first,mode=0){
  const alpha=renderer.getClearAlpha()
  renderer.getClearColor(clear)
  renderer.setRenderTarget(bins)
  renderer.setClearColor(0,0)
  try{
   if(!renderer.autoClear||!renderer.autoClearColor)renderer.clear(true,false,false)
   renderer.render(points,camera)
  }finally{renderer.setClearColor(clear,alpha)}
  u.prior.value=prior.texture
  u.initial.value.set(ev,printEV)
  u.ceiling.value=ceiling
  u.adaptationMode.value=mode
  u.darkTau.value=visitTau(mode)
  u.first.value=first
  u.elapsed.value=elapsed
  renderer.setRenderTarget(out)
  reduce.render(renderer)
  const tmp=out;out=prior;prior=tmp
  return prior.texture
 }
}
