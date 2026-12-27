import * as T from 'three'
import {FullScreenQuad} from 'three/examples/jsm/postprocessing/Pass.js'
import {SENSOR} from './exposure.mjs'
import {tourMotion} from './future-motion.mjs'
import {shutter} from './optical-scale.mjs'

// Average the picture over time. Each frame looks through a slightly
// different point of every pixel, so that edges, wires and the borders of
// traced shadows are sampled many times without drawing more per frame.
const PHASES=32
const halton=(i,b)=>{let f=1,r=0;for(;i>0;i=Math.floor(i/b)){f/=b;r+=f*(i%b)}return r}
export const offsets=Array.from({length:PHASES},(_,i)=>i?[halton(i,2)-.5,halton(i,3)-.5]:[0,0])
// Frames averaged while the camera rests, and while it moves.
export const REST=32,MOVE=9

const code=`
uniform sampler2D now,past,range;
uniform sampler2D residual,previousRange;
uniform bool dynamicFrame,coverage,parallax,walkingExposure;
uniform vec3 cabBeam;
uniform mat4 motion;
uniform mat4 toCab,fromCab;
uniform bool riding;
uniform vec2 pitch,jitter,previousJitter;
uniform bool resting,first;
uniform float shutterSteps;
varying vec2 at;
// Average what is seen, not what is emitted: one glint must not outweigh
// all the darker samples of its pixel.
// The past itself stays linear: half floats would lose the faint sky.
vec3 squeeze(vec3 c){c=max(c,vec3(0.))*${(20/SENSOR).toFixed(8)};return c/(1.+max(c.r,max(c.g,c.b)));}
vec3 release(vec3 c){return c*${(SENSOR/20).toFixed(4)}/max(1e-4,1.-max(c.r,max(c.g,c.b)));}
vec3 seen(vec4 c){return coverage?c.rgb:squeeze(min(c.rgb,vec3(65504.)));}
vec3 seen(vec2 p){return seen(textureLod(now,p,0.));}
// Five midpoints over one centred exposure. Use only points moving
// together to within one pixel over the shutter, so a crossing foot
// cannot collect the road or a stationary leg behind it.
vec3 exposedStep(vec3 c,vec2 stride){
 vec2 span=stride*shutterSteps;
 if(length(span/pitch)<.65)return c;
 float count=1.;
 for(int i=-2;i<=2;i++){
  if(i==0)continue;
  vec2 p=at-jitter*pitch+span*(float(i)/5.);
  vec4 tap=textureLod(residual,p,0.);
  if(tap.a!=.5||length((tap.xy-stride)*shutterSteps/pitch)>1.)continue;
  c+=seen(p);
  count+=1.;
 }
 return c/count;
}
// Sharp interpolation of the past. Bilinear steps would blur it frame by frame.
vec4 before(vec2 p){
 vec2 q=p/pitch-.5,b=floor(q),f=q-b;
 vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f);
 vec2 w=w1+w2,m=w2/w;
 vec2 a=(b-.5)*pitch,c=(b+.5+m)*pitch,d=(b+2.5)*pitch;
 vec4 s=textureLod(past,c,0.)*w.x*w.y;
 float k=w.x*w.y;
 vec4 t;
 t=textureLod(past,vec2(c.x,a.y),0.);s+=t*w.x*w0.y;k+=w.x*w0.y;
 t=textureLod(past,vec2(c.x,d.y),0.);s+=t*w.x*w3.y;k+=w.x*w3.y;
 t=textureLod(past,vec2(a.x,c.y),0.);s+=t*w0.x*w.y;k+=w0.x*w.y;
 t=textureLod(past,vec2(d.x,c.y),0.);s+=t*w3.x*w.y;k+=w3.x*w.y;
 return max(vec4(0.),s/k);
}
// The colour history is centred, but the previous depth samples were
// jittered. Test the closest of the four samples surrounding that point.
// With a fixed eye, a subpixel rail can miss every sample for one phase.
// Only a solid blocker covering all four taps can invalidate that history.
bool hidden(vec2 p,float expected,bool articulated){
 vec2 a=(floor(p/pitch-previousJitter-.5)+.5)*pitch;
 vec4 z=vec4(textureLod(previousRange,a,0.).r,textureLod(previousRange,a+vec2(pitch.x,0.),0.).r,
             textureLod(previousRange,a+vec2(0.,pitch.y),0.).r,textureLod(previousRange,a+pitch,0.).r);
 // At contact the sole and the ground have the same depth. A fixed
 // eye would otherwise keep the colour of a lifted boot for 32 taps.
 // The unused sign bit of the copied depth records a moving surface.
 if(!parallax&&articulated!=any(lessThan(z,vec4(0.))))return true;
 z=abs(z);
 float close=min(min(z.x,z.y),min(z.z,z.w));
 // A sleeve coming into view cannot reuse the road's colour. Require
 // at least one tap in front of the far side of the same depth band.
 if(!parallax&&articulated&&1.-expected>1.10*(1.-close)+2./16777216.)return true;
 float front=parallax?close:max(max(z.x,z.y),max(z.z,z.w));
 return 1.-front>1.10*max(0.,1.-expected)+2./16777216.;
}
void main(){
 vec3 sum=vec3(0.),low=vec3(1e9),high=vec3(-1e9),mean=vec3(0.),square=vec3(0.);
 vec3 correction=vec3(0.);
 // Integral of linear interpolation over a square photosite. The
 // three weights on each axis sum to one with a constant centred
 // second moment of 1/4 pixel² for every jitter phase.
 vec2 lo=.5-jitter,hi=.5+jitter;
 vec3 wx=vec3(.5*hi.x*hi.x,.75-jitter.x*jitter.x,.5*lo.x*lo.x);
 vec3 wy=vec3(.5*hi.y*hi.y,.75-jitter.y*jitter.y,.5*lo.y*lo.y);
 vec3 integrated=vec3(0.);
 bool inkCentre=false;
 float weight=0.,z=2.,backZ=0.;
 vec2 nearest=at;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
  vec2 o=vec2(x,y),p=at+o*pitch;
  vec4 sampleNow=textureLod(now,p,0.);
  vec3 c=seen(sampleNow);
  if(coverage&&riding&&parallax)integrated+=c*(wx[x+1]*wy[y+1]);
  if(coverage&&x==0&&y==0)inkCentre=sampleNow.a==.25;
  // Distance between this sample and the centre of the pixel.
  vec2 d=o+jitter;
  float w=coverage?float(x==0&&y==0):exp(-2.29*dot(d,d));
  sum+=w*c;weight+=w;
  // First-order displacement of a filtered photosite, using centred
  // differences. No extrapolation past the visible neighbouring colours.
  if(coverage&&!resting&&abs(x)+abs(y)==1)correction-=.5*dot(o,jitter)*c;
  low=min(low,c);high=max(high,c);
  if(!resting){
   mean+=c;square+=c*c;
   float r=textureLod(range,p,0.).r;
   if(r<z){z=r;nearest=p;}
   backZ=max(backZ,r);
  }
 }
 // A grille can miss all nine taps at a sky gap. Look one projected
 // vane pitch either side for another edge of the *same* surface.
 // A lone post or an opening in a solid door has only two transitions.
 bool grille=false;
 if(coverage&&riding&&!resting&&backZ>=1.){
  float l=1.,r=1.;
  vec2 pl=at,pr=at;
  bool leftOpen=textureLod(range,at,0.).r>=1.,rightOpen=leftOpen;
  int edges=0;
  for(int k=1;k<=6;k++){
   vec2 d=vec2(float(k)*pitch.x,0.);
   float u=textureLod(range,at-d,0.).r,v=textureLod(range,at+d,0.).r;
   if((u>=1.)!=leftOpen)edges++;
   if((v>=1.)!=rightOpen)edges++;
   leftOpen=u>=1.;rightOpen=v>=1.;
   if(u<l){l=u;pl=at-d;}
   if(v<r){r=v;pr=at+d;}
  }
  grille=edges>=3&&l<1.&&r<1.&&abs(l-r)<.05*(1.-min(l,r))&&
   (z>=1.||abs(z-min(l,r))<.05*(1.-z));
  if(grille&&z>=1.){
   nearest=l<r?pl:pr;
   z=min(l,r);
  }
 }
 vec3 c=sum/weight;
 // The developed ride retains half the stationary window in motion.
 // The projected vehicle below has a separate visibility history.
 float count=0.,history=resting?${REST}.:(coverage?16.:${MOVE}.);
 vec3 old=c;
 if(!first){
  vec4 h;
  bool known=true;
  bool carried=false;
  bool dash=false;
  bool articulated=false;
  bool walker=false;
  float sweep=0.;
  float movement=0.;
  if(resting)h=texelFetch(past,ivec2(gl_FragCoord.xy),0);
  else{
   // Depth is sampled through the shifted projection. A foreground
   // wire moves in the shuttle's frame, not the lunar surface frame.
   // With parallax use the same foreground sample for depth and
   // motion. Pairing a rail's depth with road velocity leaves specks
   // behind each moving bar. At a fixed eye, sample each joint itself.
   vec4 delta=dynamicFrame?textureLod(residual,parallax?nearest:at,0.):vec4(0.,0.,0.,1.);
   articulated=delta.a<1.;
   walker=delta.a==.5;
   if(articulated&&!parallax){
    nearest=at;
    z=textureLod(range,at,0.).r;
   }
   vec2 sampleAt=(riding||coverage)?nearest+jitter*pitch:nearest;
   vec4 hit=vec4(vec3(sampleAt,z)*2.-1.,1.);
   vec4 q=motion*hit;
   if(riding){
    vec4 local=toCab*hit;
    // 4.4 x 2.64 m car. Exclude the wheel contact layer. No
    // artificial far clip on the tall whip over the instrument deck.
    carried=all(lessThan(abs(local.xy),local.w*vec2(2.2,1.32)))&&local.z>.18*local.w;
    vec4 mounted=fromCab*local;
    // The residual already includes travel of the car. Apply its
    // rigid frame only to parts without their own motion.
    if(carried&&!articulated){
     q=mounted;
     // Instrument hoods and the front rack are rigid. Exclude the
     // passengers and their turning helmets from this longer history.
     dash=local.z<1.45*local.w&&local.x>.9*local.w;
    }
    else if(coverage&&!articulated){
     vec3 r=local.xyz/local.w;
     // A fast lateral view can exceed the 15 samples of the shutter.
     // Keep a short average relative to the car window in that case.
     // The two projections cancel the observer's own head rotation.
     if(r.z<.18&&q.w>0.&&mounted.w>0.&&shutterSteps>0.){
      vec2 shift=.5*(mounted.xy/mounted.w-q.xy/q.w);
      float span=length(shift/pitch)*shutterSteps;
      // Limit this to the road beside the car. Beyond one car length
      // the forward view can span many pixels near the edge of the
      // lens, but stones there must still track the ground.
      float closeRoad=1.-smoothstep(4.4,6.6,length(r.xy));
      sweep=closeRoad*smoothstep(15.,22.5,span)*(1.-smoothstep(.06,.18,r.z));
      q.xy+=2.*sweep*shift*q.w;
     }
     // A moving gap between wheel and chassis can rake across many
     // metres of fixed road. Its motion is not the road's motion.
     // Discard old colour promptly inside the projected vehicle.
     float d=dot(vec3(0.,0.,1.45)-r,cabBeam);
     vec3 axis=r+d*cabBeam;
     if(d>0.&&d<36.&&abs(axis.x)<2.6&&abs(axis.y)<1.75&&axis.z>-.2&&axis.z<3.2)
      history=2.;
    }
   }
   vec2 p=at-sampleAt+.5+.5*q.xy/q.w;
   p+=delta.xy;
   movement=length((p-at)/pitch);
   // On the road plates the nine ink samples already straddle the
   // pixel centre. A second jitter correction creates a displaced edge.
   if(walker){
    // Interpolate inside the observed square instead of extrapolating
    // a dark edge across the brighter road behind it.
    c=seen(at-jitter*pitch);
    if(walkingExposure)c=exposedStep(c,delta.xy);
   }else if(coverage&&riding&&parallax&&!inkCentre&&z<1.){
    // The shadow of the mesh tyre can cross one opening per sample.
    // Centred derivatives overshoot on these narrow gaps. Integrate
    // when moving, retaining the stationary instrument response.
    c=mix(clamp(c+correction,low,high),integrated,smoothstep(.125,.5,movement));
   }else if(coverage&&!inkCentre)c=clamp(c+correction,low,high);
   // The centred triangle integrates both sides of a narrow gap.
   // Keep the ordinary nearer-blocker rejection below, also at gaps.
   if(grille&&!carried){
    vec2 d=vec2(pitch.x,0.);
    c=.25*(seen(at-d)+seen(at+d))+.5*c;
   }
   // A rigid fixture can drift by less than one sample per several
   // frames even during a fast drive. Reuse up to two moving windows
   // there. A head turn returns to the normal limit by 0.5 px/frame.
   if(carried)history+=${MOVE}.*(1.-smoothstep(.125,.5,movement));
   known=q.w>0.&&all(greaterThan(p,vec2(0.)))&&all(lessThan(p,vec2(1.)));
   // Reject before all extensions (including the dash and road sweep).
   // A new surface starts with one current, neighbourhood-clamped sample.
   if(known&&coverage&&hidden(p,.5+.5*q.z/q.w+delta.z,articulated))known=false;
   if(known)h=before(p);
  }
  if(known){
   vec3 kept=coverage?h.rgb:squeeze(h.rgb);
   old=kept;count=h.a;
   vec3 bound=clamp(old,low,high);
   float rate=.3;
   if(!resting){
    mean/=9.;
    vec3 spread=1.25*sqrt(max(vec3(0.),square/9.-mean*mean));
    vec3 limit=clamp(bound,mean-spread,mean+spread);
    // At a silhouette the closest and farthest samples are distinct
    // surfaces. Their relative inverse depth gap is independent of focal
    // length. A wire covering one of nine samples lies far outside the
    // variance of the background. Retain that sample's range, but drop
    // out-of-range colours promptly on a newly exposed surface.
    float edge=(riding||coverage)?smoothstep(.025,.12,(backZ-z)/max(1.e-7,1.-z)):0.;
    bound=mix(limit,bound,carried||coverage?1.:edge);
    rate=coverage?mix(.45,1.,smoothstep(.018,.12,length(kept-bound))):carried?.42:1.-.32*edge;
    // At a fixed viewpoint a periodic grate can put *all nine* samples
    // on a bright crest for one phase. That range is not evidence of a
    // disocclusion. Keep integrating static surfaces over the phase cycle.
    // Retain the usual rejection on moving objects and silhouette edges.
    if(coverage&&riding&&!carried&&(z<1.||!parallax)){
     float stable=walker?0.:(1.-edge)*(1.-smoothstep(.125,.5,movement));
     rate=mix(rate,1./${REST}.,stable);
     history=mix(history,${REST}.,stable);
     if(sweep>0.){
      float clear=(1.-edge)*(1.-smoothstep(.10,.26,length(kept-bound)));
      rate=mix(rate,0.,sweep*clear);
      history=mix(history,clamp(2.*shutterSteps,1.,16.),sweep);
     }
    }
    if(grille&&!carried)rate=0.;
    if(coverage&&dash)rate=mix(1./history,rate,max(edge,smoothstep(.5,2.,movement)));
    // A planted foot is stationary for part of each stride but the
    // shadow of the swinging leg can cross it during one exposure.
    if(walker)history=min(history,max(2.,1.+shutterSteps));
    if(inkCentre){
     // The shutter has already swept across the lettering. Limit
     // resampling to one pixel of travel on a stroke. A flat patch of
     // green enamel has about two codes RMS of film grain (a spread
     // below three codes). Keep its normal noise averaging.
     float inkSpread=dot(spread,vec3(.2126,.7152,.0722));
     float stroke=smoothstep(3./255.,6./255.,inkSpread);
     history=mix(history,1./clamp(movement,1./history,1.),stroke);
    }
   }
   old=mix(old,bound,rate);
   count*=1.-.5*smoothstep(.05,.4,length(old-kept));
  }
 }
 count=min(count+1.,history);
 vec3 combined=mix(old,c,1./count);
 gl_FragColor=vec4(coverage?clamp(combined,0.,1.):min(vec3(65504.),release(combined)),count);
}`

export function steady(renderer){
 const target=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
 let kept,blend,index=0,last=null,velocity,depth,copy
 const uniforms={now:{value:null},past:{value:null},range:{value:null},motion:{value:new T.Matrix4()},
  residual:{value:null},dynamicFrame:{value:false},coverage:{value:false},walkingExposure:{value:false},
  previousRange:{value:null},previousJitter:{value:new T.Vector2()},parallax:{value:false},
  cabBeam:{value:new T.Vector3()},shutterSteps:{value:0},
  riding:{value:false},toCab:{value:new T.Matrix4()},fromCab:{value:new T.Matrix4()},
  pitch:{value:new T.Vector2()},jitter:{value:new T.Vector2()},resting:{value:false},first:{value:true}}
 const make=fragmentShader=>new FullScreenQuad(new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,
  vertexShader:'varying vec2 at;void main(){at=uv;gl_Position=vec4(position.xy,0.,1.);}',fragmentShader}))
 const clip=new T.Matrix4(),shift=[0,0]
 return {
  get index(){return index},
  get out(){return kept[index&1]},
  reset(){last=null;index=0},
  // Move the picture by a fraction of a pixel. Undo it before anything else
  // uses the camera.
  aim(camera,W,H){
   clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
   const e=camera.projectionMatrix.elements,kept=[e[8],e[9]]
   // Use the same cut as ray-light. On a jump a foreground panel can be
   // reprojected onto a completely different, formerly occluded surface.
   // The ride clock advances by at most 0.25 s per frame. A time
   // jump can replace a whole train even if the camera never moved.
   const time=camera.userData.rideTime
   if(!last||last.W!==W||last.H!==H||last.far!==camera.far||camera.position.distanceToSquared(last.eye)>9||
     (time==null)!=(last.time==null)||time<last.time||time-last.time>.250001)index=0
   const [x,y]=offsets[index%PHASES]
   shift[0]=x;shift[1]=y
   // The sample taken for pixel p lies at p+(x,y) of the unshifted picture.
   e[8]+=2*x/W;e[9]+=2*y/H
   camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   const previous=camera.userData.filmOffset
   if(camera.userData.moving)camera.userData.filmOffset=shift
   return ()=>{
    [e[8],e[9]]=kept
    if(camera.userData.moving)camera.userData.filmOffset=previous
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
   }
  },
  resolve(source,camera,W,H){
   kept??=[target(),target()];blend??=make(code)
   for(const t of kept)t.setSize(W,H)
   const now=clip.elements
   const aperture=camera.userData.aperture
   const carriage=camera.userData.carriage
   const cab=carriage?new T.Matrix4().multiplyMatrices(clip,carriage):null
   uniforms.riding.value=!!(cab&&last?.cab)
   const dt=camera.userData.rideTime-last?.time
   uniforms.shutterSteps.value=dt>0?shutter/dt:0
   if(uniforms.riding.value){
    uniforms.toCab.value.copy(cab).invert()
    uniforms.fromCab.value.copy(last.cab)
    if(camera.userData.sunBeam)uniforms.cabBeam.value.copy(camera.userData.sunBeam).transformDirection(carriage.clone().invert())
   }
   const roots=camera.userData.moving
   uniforms.coverage.value=!!roots
   uniforms.walkingExposure.value=!!camera.userData.walkingExposure
   const resting=!!last&&(!roots||camera.userData.rideTime===last.time)&&aperture===last.aperture&&now.every((x,i)=>Math.abs(x-last.clip.elements[i])<=1e-9*Math.max(1,Math.abs(x)))
   uniforms.residual.value=roots&&!resting?(velocity??=tourMotion(renderer))(roots,camera,source,index?last.clip:null,shift):null
   uniforms.dynamicFrame.value=!!uniforms.residual.value
   uniforms.now.value=source.texture;uniforms.range.value=source.depthTexture
   uniforms.pitch.value.set(1/W,1/H);uniforms.jitter.value.set(...shift)
   uniforms.first.value=!index;uniforms.resting.value=resting
   if(last)uniforms.motion.value.multiplyMatrices(last.clip,clip.clone().invert())
   uniforms.past.value=kept[index&1].texture
   uniforms.previousRange.value=depth?.texture??null
   uniforms.parallax.value=!!last&&(!camera.position.equals(last.eye)||aperture!==last.aperture)
   renderer.setRenderTarget(kept[~index&1]);blend.render(renderer)
   if(roots&&source.depthTexture){
    depth??=new T.WebGLRenderTarget(1,1,{format:T.RedFormat,type:T.FloatType,depthBuffer:false,
     minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    copy??=make(`uniform sampler2D range,residual;
     uniform bool dynamicFrame,parallax;
     void main(){
      ivec2 p=ivec2(gl_FragCoord.xy);
      gl_FragColor=texelFetch(range,p,0);
      if(dynamicFrame&&!parallax&&texelFetch(residual,p,0).a<1.)gl_FragColor.r=-gl_FragColor.r;
     }`)
    depth.setSize(W,H)
    renderer.setRenderTarget(depth);copy.render(renderer)
    uniforms.previousJitter.value.set(...shift)
   }
   last={clip:clip.clone(),W,H,far:camera.far,eye:camera.position.clone(),aperture,cab,time:camera.userData.rideTime}
   return kept[++index&1].texture
  }
 }
}
