// Vacuum trajectories of fines and clods. A point covers the screen
// projection of a velocity distribution about one ballistic path.
import * as T from 'three'
import {SENSOR} from './exposure.mjs'
import {shutter} from './optical-scale.mjs'
import {grainShadow} from './grain-shadow.mjs'
import {volumeRead} from './future-sun-volume.mjs'
import {dustOcclusion,grainGeometry} from './future-dust.mjs'
import {launchGLSL,budgets,branches,drawBudget,contactStrip,lastLaunch} from './future-grain-launch.mjs'
import {rideDuration,speed} from './future-ride.mjs'

export const singleGrain=r=>4*r/(1+r)**2
const reflectance=[.132,.130,.126]
const flightWindow=4,topLift=2.45
// Cull only the eye pass. The solar pass still receives both cars.
// A plane through the eye, below all four corner rays, bounds the
// entire image including the shader's 4% margin and asymmetric eyes.
function flightRanges(g,strip,carOnly){
 const track=strip.grainTrack?.value.image,floor=strip.grainFloor?.value.image
 const ray=new T.Vector3(),forward=new T.Vector3()
 const ceiling=track&&new Float32Array(track.width).fill(NaN)
 // A point leaves within 1.89 m (hub) + hypot(.22,.20) m (tread)
 // of the path. Twenty 1/8 m rows cover both interpolation endpoints.
 function roof(i){
  const {width:n,data}=track
  if(!Number.isNaN(ceiling[i]))return ceiling[i]
  let base=-Infinity,relief=0
  for(let j=Math.max(0,i-20);j<=Math.min(n-1,i+20);j++){
   base=Math.max(base,data[(j+n)*4])
   // The positive half-float encodings are monotone.
   for(let k=j;k<floor.data.length;k+=n){
    const h=floor.data[k]
    if(h<32768&&h>relief)relief=h
   }
  }
  return ceiling[i]=base+T.DataUtils.fromHalfFloat(relief)+.015
 }
 function visible(s,m,slope){
  if(!Number.isFinite(s))return true
  const {data,width}=track,{x,y}=forward
  const lo=Math.max(0,Math.floor((s-flightWindow*speed)*8)-1)
  const hi=Math.min(width-1,Math.ceil(s*8)+1)
  for(let i=hi;i>=lo;i--){
   const j=4*i,d=(data[j]-m[12])*x+(data[j+1]-m[13])*y+.35
   for(let axle=0;axle<2;axle++){
    const k=j+(2+axle)*4*width
    const hub=d+Math.max(data[k]*x+data[k+1]*y,data[k+2]*x+data[k+3]*y)
    if(hub>=0)return true
    if(slope===0){
     // A rebound only slows horizontal motion.
     if(hub+flightWindow*Math.hypot(1.60,1.10)>=0)return true
     continue
    }
    // Steered wheels may launch in any direction. On the rear axle
    // bound the transverse component along the plane normal. Adjacent
    // interpolated headings have length >= .9999 in the track survey.
    const v=axle?Math.hypot(1.60,1.10):1.60+1.10*Math.abs(data[j+2]*y-data[j+3]*x)/.9999
    // The peak of u*t - g*slope*t²/2 is u²/(2*g*slope). Add
    // independent peaks for the primary arc and the single rebound.
    // This convex upper bound holds between adjacent samples too.
    const peak=((v+topLift*slope)**2+(.48*v+.38*slope)**2)/(2*1.62*slope)
    if(hub+peak+slope*(roof(i)-m[14])>=0)return true
   }
  }
  return false
 }
 return (camera,frame,count)=>{
  carOnly.value=-1
  g.setDrawRange(0,count)
  if(!count||!track||!floor||!frame||!camera?.isPerspectiveCamera)return
  const m=camera.matrixWorld.elements
  forward.set(-m[8],-m[9],0).normalize()
  let slope=Infinity
  for(let i=0;i<4;i++){
   ray.set(i&1?1.04:-1.04,i&2?1.04:-1.04,0)
    .applyMatrix4(camera.projectionMatrixInverse).transformDirection(camera.matrixWorld)
   const d=ray.dot(forward)
   if(d<=0)return
   if(ray.z<0)slope=Math.min(slope,-d/ray.z)
  }
  if(!Number.isFinite(slope)||slope<.01)slope=0
  slope=Math.min(slope,1)
  const ride=visible(frame.car.s,m,slope),lead=visible(frame.lead.s,m,slope)
  if(!ride||!lead){
   carOnly.value=ride?0:4
   g.setDrawRange(0,ride||lead?count/2:0)
  }
 }
}
// Solid angle mean of the phase function is one. The 1/4 is the ratio
// of a grain's projected area to its surface area. The forward lobe
// redistributes a fraction of reflected power near the solar direction.
const fragment=`
 varying vec4 streak,light;
 varying vec2 sweep;
 varying float grainDither;
 uniform vec3 source;
 void main(){
  vec2 d=(gl_PointCoord-.5)*streak.x;
  vec2 q=vec2(dot(d,sweep),dot(d,vec2(-sweep.y,sweep.x)))*streak.yz;
  float h=max(0.,1.-dot(q,q));
  float tau=streak.w*h*h*h;
  // Round the very thin tails stochastically at one pixel. The phase
  // stays fixed for each slot across frames, eyes and shutter samples.
  // The expected optical depth is unchanged at every pixel.
  if(grainDither>=0.){
   float noise=fract(grainDither+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   tau=floor(tau*65536.+noise)/65536.;
   // Fine grains have no resolved night side. Zero weight cannot
   // affect the blend, including on the outer edge of a packet.
   if(tau==0.)discard;
   gl_FragColor=vec4(light.rgb,1.-exp(-tau));
   return;
  }
  // Only resolved clods have a distinct night side. A fine bundle
  // has no common surface normal or opaque centre.
  vec3 tint=light.rgb;
  if(light.a>0.){
   vec2 xy=q.x*sweep+q.y*vec2(-sweep.y,sweep.x);
   vec3 n=normalize(floor(4.*vec3(xy.x,-xy.y,sqrt(h))+.5));
   tint*=mix(1.,max(0.,dot(n,mat3(viewMatrix)*source)),light.a);
  }
  gl_FragColor=vec4(tint,1.-exp(-tau));
 }`
export function curtain(sun,grains,shade=dustOcclusion(sun),strip=contactStrip()){
 const count=budgets.at(-1),g=grainGeometry(drawBudget(3))
 const hand=new T.Vector4(0,0,0,0)
 const shared={...strip,grainHand:{value:hand},grainShare:{value:1},now:{value:0}}
 shade.prepare(shared,count)
 const viewer=new T.Vector3(),height={value:1080},exposure={value:0},closeArea={value:0}
 const carOnly={value:-1},ranges=flightRanges(g,strip,carOnly)
 const uniforms={...shared,...grains?.uniforms,...shade.uniforms,height,exposure,
  carOnly,closeArea,
  grainSlots:{value:count},grainBranches:{value:branches[3]},
  viewer:{value:viewer},source:{value:new T.Vector3(sun.x,sun.y,sun.z)}}
 const mat=new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  vertexShader:(grains?.vertex??volumeRead+grainShadow+'float grainReturn(vec3 p){return 0.;}')+shade.receive+launchGLSL+`
   uniform float height,exposure,closeArea;
   uniform vec3 source,viewer;
   uniform int carOnly;
   varying vec4 streak,light;
   varying vec2 sweep;
   varying float grainDither;
   float localSun(vec3 p,float r){
    if(r==0.)return grainSun(p);
    // Three equidistant PCF samples on the solar plane. Their variance
    // along each axis is r²/10, matching the packet's cubic profile.
    vec2 h=vec2(.4472136,0.)*r;
    vec2 b=vec2(-.5,.8660254)*h.x;
    return (grainSun(p+vec3(h,0.)*dustBasis)+grainSun(p+vec3(b,0.)*dustBasis)
           +grainSun(p-vec3(h+b,0.)*dustBasis))/3.;
   }
   float packetSun(vec3 p,float r){
    return min(siteDisc(p),localSun(p,r));
   }
   void main(){
    gl_Position=vec4(2.,2.,2.,1.);gl_PointSize=1.;
    float radius,area,id;
    vec3 p,v;
    // Restore the original IDs and blend order of all four wheels,
    // including each high-flight branch. Never renumber random seeds.
    int slot=gl_VertexID;
    if(carOnly>=0)slot=(slot>>2)*8+carOnly+(slot&3);
    if(!eject(slot,p,v,radius,area,id))return;
    vec4 eye=viewMatrix*vec4(p,1.);
    if(eye.z>=-.06)return;
    vec4 ndc=projectionMatrix*eye;
    if(any(greaterThan(abs(ndc.xy),vec2(1.04*ndc.w))))return;
    vec3 rel=mat3(viewMatrix)*(v-viewer);
    float scale=.5*height*projectionMatrix[1][1]/(-eye.z);
    vec2 drift=(rel.xy-rel.z*eye.xy/eye.z)*vec2(1.,-1.);
    float extent=.5*exposure*length(drift)*scale;
    bool fine=radius<.00015;
    // From a 2 cm patch, assume a fixed launch cone (tan = .05)
    // above 1 m/s, retaining 5 cm/s of scatter on low arcs. Use the
    // original kick even at the apex or after a skip. Coherence is
    // limited to 2.3 s or 25 cm, whichever comes first.
    float dispersion=.05*max(1.,grainLift);
    float support=min(.25,.01+dispersion*min(grainAge,2.3));
    // The integral of (1 - d²)^3 over an ellipse is pi*a*b/4.
    float footprint=4.*area/3.14159265;
    float radiusM=fine?max(support,sqrt(footprint*packetCount/.04)):radius;
    float r=max(2.1,radiusM*scale);
    // Match second moments: kernel variance a²/10, shutter variance
    // extent²/3. Stretching divides the peak by the same length ratio.
    float major=sqrt(r*r+(10./3.)*extent*extent);
    // A close packet must not fill the visor. Limit the ellipse, not
    // just its short axis, and fade out this limit beyond one metre.
    // Preserve projected mass until the central optical depth reaches
    // the same .04 bound used for the uninterrupted dispersion kernel.
    bool closePacket=fine&&eye.z>-1.5&&r*major>closeArea;
    if(closePacket){
     float shrink=mix(sqrt(closeArea/(r*major)),1.,smoothstep(1.,1.5,-eye.z));
     r*=shrink;
     major*=shrink;
    }
    float peak=footprint*scale*scale/(r*major);
    if(closePacket)peak=min(peak,.04);
    // Importance sampling limits overdraw from wide translucent tails.
    // Use the same slots in both eyes, with reciprocal area weighting.
    if(fine&&r>3.){
     // A group wider than 6% of the frame can show up as a single
     // disc against the sky. Thin those groups less, conserving area.
     float limit=mix(.022,.002,smoothstep(.03,.08,r/height));
     // A fixed peak limit would discard the extra overlap, bringing
     // each surviving disc back to its former opacity. Reduce the
     // limit by the support area ratio above the dense low arcs:
     // 0.65 and 1.45 m are the apices at 1.45 and 2.17 m/s.
     float rise=grainAge*(grainLift-.5*grainG*grainAge);
     float ratio=(.01+.05*min(grainAge,2.3))/support;
     limit=min(limit,.022*mix(1.,ratio*ratio,smoothstep(.65,1.45,rise)));
     float keep=clamp(peak*packetCount/limit,.015625,1.);
     if(pick(uint(slot)^0x29cf75a3u)>=keep)return;
     peak/=keep;
    }
    // Fade unresolved groups through the last two metres to the eye.
    // Do this after sampling so the compensation cannot undo the fade.
    // Individual clods and the physical sun/conservation pass are unchanged.
    if(fine){
     float fade=smoothstep(0.,2.,length(eye.xyz));
     peak*=fade*fade*fade;
    }
    sweep=normalize(drift+vec2(.000001,0.));
    grainDither=fine?pick(uint(slot)^0xfd1b73c5u):-1.;
    gl_PointSize=ceil(2.*major);
    gl_Position=ndc;
    float beam=packetSun(p,fine&&grainBranches>1?radiusM:0.)*dustTransmission(p);
    float mu=clamp(dot(normalize(p-cameraPosition),source),-1.,1.);
    float lobe=.75*pow(1.25-mu,-1.5);
    float phase=.71+.29*lobe;
    // Only the direct beam has the solar forward lobe. In shade the
    // grains receive the same surveyed ground return as the apron spray
    // and the Earth flux used by the scene. Split the energy between
    // colour and optical depth as before, including at zero irradiance.
    float earth=${(.000119*(sun.earth??0)).toExponential()};
    float back=grainReturn(p);
    float sunlit=beam+back+earth;
    vec3 flux=vec3(phase*beam+back)+earth*vec3(${new T.Color(0x9fc2ff).toArray()});
    streak=vec4(gl_PointSize,1./major,1./r,peak*sqrt(sunlit));
    light=vec4(vec3(${reflectance.map(singleGrain)})*${SENSOR/(4*Math.PI)}*flux/max(.000001,sqrt(sunlit)),
     fine?0.:smoothstep(1.,2.,radius*scale));
   }`,fragmentShader:fragment})
 const root=new T.Points(g,mat),viewport=new T.Vector4()
 root.name='wheel-grains'
 root.frustumCulled=false
 let current,range=0
 root.onBeforeRender=(renderer,scene,camera)=>{
  ranges(camera,current,range)
  grains?.refresh()
  height.value=renderer.getCurrentViewport(viewport).w
  // pi*r*major covers 4.8% of one eye, leaving a rasterization margin.
  closeArea.value=.048*viewport.z*viewport.w/Math.PI
 }
 function update(t,density=3,motion=false,ride,frame,headset=false){
  // Once even the oldest slot was born over paving, both eye passes and
  // the solar pass would reject every vertex before reading the lane.
  const n=t<=0||t>=(headset?lastLaunch:rideDuration())+flightWindow?0:budgets[density]
  shared.now.value=t
  shared.grainShare.value=n?count/n:1
  uniforms.grainSlots.value=n
  uniforms.grainBranches.value=branches[density]
  exposure.value=motion?shutter:0
  if(motion&&ride)viewer.set(ride.v*Math.cos(ride.yaw),ride.v*Math.sin(ride.yaw),0)
  else viewer.set(0,0,0)
  current=frame
  range=n?drawBudget(density):0
  g.setDrawRange(0,range)
  if(frame){
   const {car:a,lead:b}=frame,s=g.boundingSphere
   s.center.set((a.x+b.x)/2,(a.y+b.y)/2,(a.z+b.z)/2)
   // Maximum translation plus kick, hub, tread and vertical excursion.
   s.radius=flightWindow*(speed+Math.hypot(1.60,1.10))+5+.5*Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)
  }
  shade.update(frame,n)
 }
 function stopAt(point,radius=0){
  if(!point||radius<=0)hand.set(0,0,0,0)
  else hand.set(point.x,point.y,point.z,radius)
 }
 return {root,update,stopAt}
}
