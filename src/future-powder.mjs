// Optical heights only. No displacement in the contact or survey grids.
// Three successive octaves per tile. RMS differences grow as lag^H.
// See Geophysical Research Letters 2021GL094931. Extension past the CE-4
// decimetre range is a rendering assumption, not site survey data.
import {impactSites,gradedApron,natural} from './future-relief.mjs'
import {cells,fragmentShadows} from './future-beds.mjs'
import {plan} from './future-plan.mjs'
import {lunarSky} from './future-sky.mjs'

const {floor,min,max,abs,sqrt,sin,cos}=Math
const smooth=u=>u<=0?0:u>=1?1:u*u*(3-2*u)
const mix=(a,b,u)=>a+(b-a)*u
const width=cells+32,wrap=(i,j)=>((i%cells+cells)%cells)+((j%cells+cells)%cells)*cells
export const powderWeight=d=>smooth((d-3.28)/.55)
// The displaced cross section of one rut is sink*tread. Approximately
// one quarter survives as loose soil on its inward flank after slumping.
// A biquadratic mound (1-u²)² integrates to 16/15 over [-1,1].
export const shoulderArea=plan.car.sink*plan.car.tread/4
const H=.69
const sun=lunarSky(plan.utc),c=sun.x/Math.hypot(sun.x,sun.y),s=sun.y/Math.hypot(sun.x,sun.y)
function octaveTile(step,seed){
 const z=new Float32Array(cells*cells)
 for(const spacing of [2,4,8]){
  const n=cells/spacing
  // rms of one smoothed, bilinearly interpolated uniform deviate
  // is (26/35)/sqrt(3). Heights in m converted to texels.
  const height=.00088*(step*spacing/.005)**H*sqrt(3)*35/26/step
  const r=Float32Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)*height)
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
   const x=i/spacing,y=j/spacing,a=floor(x),b=floor(y),u=smooth(x-a),v=smooth(y-b)
   const right=(a+1)%n,top=(b+1)%n
   z[i+j*cells]+=mix(mix(r[a+b*n],r[right+b*n],u),mix(r[a+top*n],r[right+top*n],u),v)
  }
 }
 return {z,step}
}

// One metre survey of where ejecta can survive. Use the actual bowls,
// their mapped ages, and the curvature across 12 and 36 m profiles.
// Positive curvature traps fines, exposed convex shoulders shed them.
function exposure(){
 const X=plan.route.map(p=>p.x),Y=plan.route.map(p=>p.y)
 const x0=floor(min(...X))-82,y0=floor(min(...Y))-82
 const w=floor(max(...X))-x0+83,h=floor(max(...Y))-y0+83
 const rim=new Float32Array(w*h),floorCover=new Float32Array(w*h)
 for(const p of impactSites()){
  const x=p.x-x0,y=p.y-y0,f=(p.lip-.068)/.157
  const reach=min(20,2.4*p.r+2)
  if(x< -reach||x>=w+reach||y< -reach||y>=h+reach)continue
  for(let j=max(0,Math.ceil(y-reach));j<=min(h-1,y+reach);j++)
   for(let i=max(0,Math.ceil(x-reach));i<=min(w-1,x+reach);i++){
    const a=(i-x)*p.c+(j-y)*p.s,b=(j-y)*p.c-(i-x)*p.s
    const r=sqrt(a*a+1.23*b*b),k=i+w*j
    const fan=.65+.35*sin(4*a+2*b)*cos(5*b-1.8*a)
    const distance=max(0,r-1)*p.r
    rim[k]=max(rim[k],sqrt(f)*fan*smooth((r-.49)/.45)*(1-smooth(distance/(reach-p.r))))
    floorCover[k]=max(floorCover[k],(1-f)*(1-smooth(r)))
   }
 }
 const data=new Uint8Array(w*h)
 const stride=3,n=Math.ceil(w/stride)+14,m=Math.ceil(h/stride)+14
 const base=Float32Array.from({length:n*m},(_,k)=>natural(x0+(k%n-7)*stride,y0+(floor(k/n)-7)*stride))
 const curve=(k,d)=>base[k]-.25*(base[k-d]+base[k+d]+base[k-n*d]+base[k+n*d])
 const grade=base.map((_,k)=>.62*Math.tanh(curve(k,2)/.21)+.38*Math.tanh(curve(k,6)/.85))
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const u=i/stride+7,v=j/stride+7,k=floor(u)+n*floor(v),t=i+j*w
  const a=u-floor(u),b=v-floor(v)
  const slope=mix(mix(grade[k],grade[k+1],a),mix(grade[k+n],grade[k+n+1],a),b)
  const yard=max(abs(i+x0-gradedApron.x)-gradedApron.halfWidth,abs(j+y0-gradedApron.y)-gradedApron.halfLength)
  const stripped=smooth((yard+5)/6)
  // Grading removes projecting rock and leaves a thinner loose fraction.
  const rms=mix(.44,1,stripped)*(.91+.63*slope+2.46*rim[t]-.68*floorCover[t])
  data[t]=Math.round(255*min(1,max(.18,rms)/3))
 }
 return {w,h,x0,y0,data}
}
let cached
export function powderBed(){
 return cached??={...exposure(),levels:[.0025,.02,.16].map((step,i)=>octaveTile(step,512691+7351*i))}
}
export function powderScale(bed,x,y){
 const {data,w,h,x0,y0}=bed
 x-=x0;y-=y0
 const i=floor(x),j=floor(y),k=i+j*w
 if(i<0||j<0||i>=w-1||j>=h-1)return 1
 return mix(mix(data[k],data[k+1],x-i),mix(data[k+w],data[k+w+1],x-i),y-j)*3/255
}
export function powderHeight(bed,x,y){
 const u=-c*x-s*y,v=s*x-c*y
 let h=0
 for(const {step,z} of bed.levels){
  const a=u/step-.5,b=v/step-.5,i=floor(a),j=floor(b)
  h+=step*mix(mix(z[wrap(i,j)],z[wrap(i+1,j)],a-i),mix(z[wrap(i,j+1)],z[wrap(i+1,j+1)],a-i),b-j)
 }
 return h*powderScale(bed,x,y)
}

// The same atlas as the treads. Down-sun gradient, gradient second
// moment, horizon and cross-sun gradient all have identical support.
// A four-sigma range fits each band into the existing 8-bit encoding.
const scale=[1.54,.8,.42]
export function powderAtlas(){
 const bed=powderBed()
 const rows=width*bed.levels.length
 return {w:bed.w,h:rows+bed.h,write(data,w,y){
  for(const [i,{z}] of bed.levels.entries()){
   const row=y+i*width,a=scale[i]
   fragmentShadows(data,w,row,z.map(h=>h*.56/a),'ejecta')
   for(let j=0;j<width;j++)for(let x=0;x<width;x++){
    const k=4*(x+w*(row+j))
    const dx=(data[k]-128)/127,dy=(data[k+3]-128)/127
    data[k+1]=Math.round(255*min(1,.5*(dx*dx+dy*dy)))
   }
  }
  for(let j=0;j<bed.h;j++)for(let i=0;i<bed.w;i++)
   data[4*(i+w*(y+rows+j))]=bed.data[i+bed.w*j]
  return `
   vec2 sandCell=vWorld.xy-vec2(${bed.x0}.,${bed.y0}.);
   vec2 edgeSand=min(sandCell,vec2(${bed.w-1}.,${bed.h-1}.)-sandCell);
   float lateral=abs(sideOffset);
   float away=station>0.?smoothstep(3.28,3.83,lateral):1.;
   float naturalBed=away*(1.-max(max(footTraffic,wear),max(tr,fade)));
   // Preserve the actual cuts, the boot zones, and the fired pads.
   // The untouched spaces between marks share the bordering soil.
   float routeSand=0.,traffic=0.;
   if(station>${plan.road.threshold.toFixed(3)}&&lateral<3.83){
    float stamp=max(max(channel,bank),max(max(tr,fade),footTraffic));
    routeSand=(1.-smoothstep(0.,.05,stamp))*smoothstep(${plan.road.threshold.toFixed(3)},${(plan.road.threshold+2).toFixed(3)},station);
    routeSand*=1.-away;
    // The worn edge wanders with the six earlier pairs of tyre beds.
    // Its transition width is 0.5 to 1.5 m, centred on the blade pass.
    float halfSpan=.25+.5*patchiness;
    float centre=3.08+.25*(wear-.5)+.13*(fine-.58);
    traffic=routeSand*(1.-smoothstep(centre-halfSpan,centre+halfSpan,lateral));
   }
   float powder=min(1.,naturalBed+routeSand)*
     (1.-max(pathSteps,bootShade))*smoothstep(0.,20.,min(edgeSand.x,edgeSand.y));
   vec2 sandSlope=vec2(0.);
   float sandShade=0.;
   if(powder>0.){
    float rough=textureLod(earlyBed,(sandCell+vec2(.5,${y+rows+.5}))/layoutSize,0.).r*3.;
    // Half-filled older channels and lips are still picked out by
    // the stored transverse gradient. Pressure removes loose peaks.
    float pressed=traffic*smoothstep(.04,.94,history.z);
    rough*=1.-.56*pressed;
    // Average two halves of an oblique footprint. Use the mip moments
    // to retain slope variance and the fraction behind the horizon
    // when individual summits no longer span a pixel.
    vec2 frame=-vWorld.xy*bedAxes;
    float variance=0.,shadow=0.;
    vec2 broadGrade=vec2(0.);
    for(int j=0;j<3;j++){
     float pitchM=j==0?.0025:j==1?.02:.16;
     float peak=j==0?${scale[0]}:j==1?${scale[1].toFixed(2)}:${scale[2]};
     vec2 uv=vec2(16.,${y+16}.+float(j)*${width}.)+${cells}.*fract(frame/(${cells}.*pitchM));
     float mip=max(0.,log2(max(areaPixel,.42*longAxis)/pitchM));
     vec2 offset=clamp(.25*rakeAxis/pitchM,vec2(-12.),vec2(12.));
     vec4 p=.5*(textureLod(earlyBed,(uv-offset)/layoutSize,min(4.,mip))+
                textureLod(earlyBed,(uv+offset)/layoutSize,min(4.,mip)));
     // At the last mip continue towards the measured ensemble,
     // not a level, fully illuminated surface.
     float resolved=1.-smoothstep(3.,5.,mip);
     vec2 grade=(p.ra*255.-128.)*(peak/127.)*resolved;
     float second=mix(.0625,p.g,resolved)*peak*peak;
     variance+=max(0.,second-.5*dot(grade,grade));
     if(j==2)broadGrade=grade;
     else sandSlope+=grade;
     // Means over the three 384-square tiles are .1797, .1797, .1791.
     shadow+=mix(.18,p.b,resolved)*peak;
    }
    // The D^-2.55 population of partially buried clods has about
    // 0.0028 m² of exposed frontal area per m² (sum of 2/3 D h).
    // It stops casting discrete shadows at three to four pixels.
    // Integrate shadow overlap as Poisson coverage at the local rise.
    float unresolved=smoothstep(.00425,.01667,shortAxis);
    float beam=max(.025,bankRise);
    float clods=1.-exp(-.0028*unresolved*(1.-pressed)/beam);
    // The cap slope RMS is .08781 at full cover. Only its unresolved
    // fraction contributes here; add the independent grain variance.
    float spread=sqrt(variance*rough*rough+.04+.08781*.08781*unresolved);
    float hidden=occludedBed(shadow*rough-bankRise,spread);
    sandShade=mix(hidden*shadow*rough/(shadow*rough+spread),1.,clods);
    // Project the surviving inclination onto the sunlit part of the
    // footprint. Its angular width is bounded by the beam above the
    // mean plane and the unresolved slope distribution.
    float tangent=beam/length(vec2(beam,spread));
    // A broad resolved slope tilts the entire distribution of fine
    // facets. Differentiate .5*(beam+sqrt(beam²+spread²)) with
    // respect to that tilt. Do not flatten a resolvable ridge when
    // only the grains upon it have fallen below one pixel.
    sandSlope=bedAxes*(sandSlope*tangent+.5*(1.+tangent)*broadGrade)*rough;
    if(traffic>0.&&trackCentre<0.){
     // Low inner windrow, in metres. Integrate an increasingly wide
     // footprint without changing the displaced cross section.
     float gap=-trackCentre-${plan.car.tread/2};
     float width=.18+.1*patchiness;
     float radius=length(vec2(width,.5*crossPixel));
     float u=clamp((gap-width)/radius,-1.,1.);
     float area=${shoulderArea}*traffic*(1.-.5*history.z)*mix(1.,${.005/plan.car.sink},graded);
     float shoulderSlope=3.75*area*u*(1.-u*u)/(radius*radius);
     sandSlope-=sign(sideOffset)*trailAxis*shoulderSlope;
    }
   }
  `
 }}
}
