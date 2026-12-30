// The entire survey stays resident. A seek, film cut or second eye only
// changes uniforms. No per-particle state, ring upload or integration.
import * as T from 'three'
import {unzlibSync} from 'three/examples/jsm/libs/fflate.module.js'
import {plan} from './future-plan.mjs'
import {speed} from './future-ride.mjs'
import {flightGLSL} from './future-grain-flight.mjs'

export function contactStrip(input){
 if(!input){
  if(typeof __GRAIN_LANE__==='undefined')return {}
  const raw=atob(__GRAIN_LANE__)
  input=new Uint8Array(raw.length)
  for(let j=0;j<raw.length;j++)input[j]=raw.charCodeAt(j)
 }
 const n=8192,bytes=unzlibSync(input)
 const path=new Float32Array(bytes.buffer,bytes.byteOffset,n*16)
 const h=new Int16Array(bytes.buffer,bytes.byteOffset+path.byteLength,n*81)
 // Half floats store only the transverse relief. Preserve the absolute
 // centreline in full precision, especially at the steel sill.
 for(let row=0;row<81;row++){
  let mm=0
  for(let j=row*n;j<(row+1)*n;j++){
   mm+=h[j]
   h[j]=T.DataUtils.toHalfFloat(.001*mm)
  }
 }
 const track=new T.DataTexture(path,n,4,T.RGBAFormat,T.FloatType)
 const floor=new T.DataTexture(new Uint16Array(h.buffer,h.byteOffset,h.length),n,81,T.RedFormat,T.HalfFloatType)
 floor.minFilter=floor.magFilter=T.LinearFilter
 floor.needsUpdate=track.needsUpdate=true
 return {grainTrack:{value:track},grainFloor:{value:floor}}
}

// Stratify the emission by ejection speed. The short low arcs need more
// launches per second than the rare high arcs at the same live count.
export const budgets=[196608,196608,360448,655360]
// Subdivide the high, sparse quarter. The lower arcs already overlap
// densely. The two eyes always use the same branches.
export const branches=[1,4,4,4]
export const drawBudget=density=>budgets[density]*(1+(branches[density]-1)/4)
// A mass quantile, not a number quantile. The fine tail extends to
// ~12 micrometres diameter. The slope of the tails and the maximum
// kg/s available per wheel on loose soil at cruise are assumptions.
export const medianRadius=35e-6,solidDensity=3000,looseRate=.48
// At 52,538 launches per second per wheel, a 1.75% clod fraction
// and mean clod mass of 52.2 mg give about 48 g/s before load scaling.
export const fineFraction=.9825
export const fineLimit=.000149
export const grainRadius=q=>Math.min(fineLimit,medianRadius*2**(5*(q-.5)))
export const projectedArea=(mass,r)=>3*mass/(4*solidDensity*r)
// The high paths can be separated by whole metres. Sample them by
// cross section, not mass, so no single packet monopolizes the light.
// For r(q) = rMin exp(k q), integral dq/r = (1/rMin - 1/r)/k.
// Include the atom where the original distribution hits its upper cap.
const k=5*Math.LN2,rMin=grainRadius(0),qLimit=Math.log(fineLimit/rMin)/k
export const meanInverse=((1/rMin-1/fineLimit)/k+(fineFraction-qLimit)/fineLimit)/fineFraction
export const opticalRadius=q=>Math.min(fineLimit,1/Math.max(1/fineLimit,1/rMin-q*fineFraction*k*meanInverse))
const {radius,tread}=plan.car,head=plan.cars[1].s
// Sintered paving sheds no soil. The tyres run clean from the crossing on.
const last=plan.track.at(-1),end=last.s
const mouth=plan.roads.map(line=>line[0]).reduce((a,b)=>
 Math.hypot(b.x-last.x,b.y-last.y)<Math.hypot(a.x-last.x,a.y-last.y)?b:a)
// Invert rideChain's cruise branch. The lead car reaches the crossing
// 18 m earlier. Round up past the millimetre and float shader rounding.
export const lastLaunch=Math.ceil(2+end/speed)
// Conservative outer bounds on the same two rideChain ramps as the
// shader. The tender must travel eight metres on the unbroken floor
// before the first tyre can meet dirt. Leave a millisecond for rounding.
export const firstSoil=Math.min(4,Math.sqrt(64/speed))-.001
export const leadStart=(head-18)/speed-.001
export const leadEnd=Math.ceil(2+(end-18)/speed)
export const launchGLSL=`
 uniform sampler2D grainTrack,grainFloor;
 uniform float now,grainShare,tenderTime;
 uniform int grainSlots,grainBranches;
 vec2 launchCentre,launchDirection;
 float chain,grainAge,packetCount,grainLift;
 vec4 lane(float s,int row){
  float x=clamp(s*8.,0.,8190.99);
  ivec2 ij=ivec2(int(x),row);
  return mix(texelFetch(grainTrack,ij,0),texelFetch(grainTrack,ij+ivec2(1,0),0),fract(x));
 }
 float dustFloor(vec2 xy){
  vec2 delta=xy-launchCentre;
  float s=chain+dot(delta,launchDirection);
  vec4 frame=lane(s,0);
  float y=dot(xy-frame.xy,vec2(-frame.w,frame.z));
  float crown=lane(s,1).x;
  return crown+textureLod(grainFloor,vec2((s*8.+.5)/8192.,.5+8.*y/81.),0.).r;
 }
 ${flightGLSL}
 // A reversible integer permutation gives stable 24-bit uniforms on
 // different shader backends. Adjacent wheels have unrelated seeds.
 uint permute(uint k){
  k^=k>>16u;k*=0x7feb352du;k^=k>>15u;k*=0x846ca68bu;
  return k^(k>>16u);
 }
 float pick(uint k){return float(permute(k)>>8u)/16777216.;}
 const float cruise=${speed};
 float rideChain(float t,out float velocity,out float drive){
  // The first halt lies beyond the soil, so one launch ramp is enough.
  float ramp=clamp(t*.25,0.,1.);
  velocity=cruise*ramp;
  drive=t<4.?1.:0.;
  return t<4.?2.*cruise*ramp*ramp:cruise*(t-2.);
 }
 bool eject(int slot,out vec3 p,out vec3 velocity,out float r,out float area,out float carID){
  // Extra ranges map onto the fourth group of each 32 slots. Keep all
  // eight wheels together, with one birth, soil sample and total area.
  // The sun pass samples the parents only, each at its original weight.
  int child=0;
  if(grainSlots>0&&slot>=grainSlots){
   int span=grainSlots>>2,index=slot-grainSlots;
   child=1+index/span;
   index=index%span;
   slot=(index>>3)*32+24+(index&7);
  }
  carID=float((slot>>2)&1);
  int wheel=slot&3;
  float side=float((wheel&1)*2-1),axle=wheel>1?1.:-1.;
  uint id=permute(uint(slot)+81391u);
  float group=.25*(float((slot>>3)&3)+pick(id)),phase=pick(id+1u);
  // One slot holds a short, a medium or a long flight. The age window
  // covers the full up/down arc, grade and single rebound of each class.
  float period=group<.45?1.08:(group<.75?1.85:4.0);
  // The escort follows the base clock. The boarding transition starts
  // the tender on its own frame, sometimes a fraction of a tick ahead.
  float stamp=carID==0.?tenderTime:now;
  float event=floor(stamp/period-phase);
  float birth=period*(event+phase);
  uint k=permute(id^uint(int(event)));
  float size=pick(k+4u);
  if(child>0&&size>${fineFraction})return false;
  packetCount=group>=.75&&size<=${fineFraction}?float(max(1,grainBranches)):1.;
  float age=stamp-birth;
  grainAge=age;
  float v,drive;
  chain=rideChain(birth-carID*${(head-18)/speed},v,drive)+carID*${head.toFixed(3)};
  if(v<.015||chain<8.||chain>${end.toFixed(3)})return false;
  vec4 base=lane(chain,0),grade=lane(chain,1);
  launchCentre=base.xy;launchDirection=normalize(base.zw);
  vec2 left=vec2(-launchDirection.y,launchDirection.x);
  vec4 pair=lane(chain,2+(wheel>>1));
  vec2 hubXY=base.xy+(side<0.?pair.xy:pair.zw);
  if(chain<20.&&hubXY.x<${(plan.airlock.x+plan.airlock.length/2+.22).toFixed(3)})return false;
  float transverse=2.*pick(k)-1.;
  float edge=transverse*transverse;
  float speedFraction=v/cruise;
  // Static wheel load plus sprung acceleration, axle and corner transfer.
  // The 0.8 m mass centre is an estimate; the wheelbase is 3.1 m.
  float curvature=tan(grade.y)/3.1;
  float corner=v*v*curvature;
  float load=clamp(1.+(grade.z*speedFraction*speedFraction-.8*(axle*drive*cruise/4./1.55+side*corner/1.075))/grainG,.35,1.65);
  float slip=clamp(.06+.11*abs(drive)+.34*abs(grade.y)+.44*abs(grade.w),.04,.29);
  float rim=v/(1.-slip);
  // Two opposed windings of the 88-wire tyre. The mesh sheds a pulse
  // as each intersection clears the trailing lip of the footprint.
  float tooth=.5+.5*cos(88.*chain/${radius}+transverse*3.14);
  float bank=.5+.32*sin(.0855*chain-2.21)+.18*sin(.26*chain);
  float loose=(.62+.38*bank)*(.63+.37*edge);
  float quota=speedFraction*load*loose*(.63+.37*tooth)*(.71+slip);
  float seed=pick(k+1u);
  // Separate velocity strata, not copies offset on the screen. At the
  // fast end invert a taper with zero probability density at the limit.
  // The first and second strata retain their measured low profile.
  float branch=float(child)/packetCount;
  if(group>=.75){
   seed=fract(seed+branch);
   seed=1.-(1.-.5*seed)*sqrt(1.-seed);
  }
  float lift=group<.45?.24+.36*seed:(group<.75?.60+.44*seed:1.45+1.00*seed);
  float aft=.14+.08*lift/2.45;
  float arm=${radius};
  // Mesh normal speed is 30-40% of rim speed at the trailing lip.
  // A moving wire striking stationary fines can impart (1+e) times
  // its normal speed. Assume e=.4 for this fast, rebounding fraction.
  float wire=rim*aft/arm;
  float upward=min(lift,group<.75?wire:wire*(1.+.4))*(.90+.10*tooth);
  grainLift=upward;
  float speedBack=min(1.60,rim*(.03+.21*fract(pick(k+2u)+branch)+.56*slip));
  // Two opposed windings throw part of the fast material inward.
  float winding=fract(pick(k+3u)-branch);
  float spread=side*min(1.10,rim*(.022+.126*winding+.057*edge)+.08*abs(corner));
  if(group>=.75)spread=side*clamp(rim*(.36*winding-.18)+.08*corner,-1.10,1.10);
  float steer=atan(axle*1.55*curvature,1.-side*1.075*curvature);
  vec2 forward=cos(steer)*launchDirection+sin(steer)*left;
  vec2 across=vec2(-forward.y,forward.x);
  vec2 xy=hubXY-forward*aft+across*transverse*${tread/2};
  // Round cap of the first fired street. Check the contact across the
  // tread as well as the trailing lip, not the centre of the car.
  if(chain>360.){
   vec2 mouth=vec2(${mouth.x.toFixed(3)},${mouth.y.toFixed(3)});
   vec2 touch=hubXY+across*transverse*${tread/2};
   if(min(touch.x,xy.x)<=mouth.x||min(length(touch-mouth),length(xy-mouth))<=${plan.road.width/2})return false;
  }
  vec2 kick=-forward*speedBack+across*spread;
  // Mass per time slot = kg/s * period / slots per wheel. For a bundle
  // of spheres the summed projected area is 3 m / (4 rho r).
  r=min(${fineLimit},${medianRadius}*exp2(5.*(size-.5)));
  // Fast wire impacts lift heavier parcels. The shares sum to 1:
  // .45*.6 + .30*.85 + .25*1.9, independently of the slot budget.
  float share=group<.45?.6:(group<.75?.85:1.9);
  float mass=${looseRate}*share*quota*period*grainShare/${(budgets.at(-1)/8).toFixed(1)};
  if(group>=.75&&size<=${fineFraction}){
   r=1./max(${1/fineLimit},${1/rMin}-size*${k*meanInverse});
   mass*=r*${meanInverse};
  }
  area=3.*mass/(${(4*solidDensity).toFixed(1)}*r*packetCount);
  // A sparse separate population of 0.3-5 mm clods. Their actual
  // sphere cross sections are measured separately from the fine mass.
  if(size>${fineFraction}){
   r=.00015+.00235*pick(k+6u);
   area=3.14159265*r*r*quota*grainShare;
  }
  float z=dustFloor(xy);
  return grainFlight(vec3(xy,z+r+.009),vec3(kick,upward),vec3(hubXY,z),
   launchDirection,v,side,axle,age,r,pick(k+5u),p,velocity);
 }
`
