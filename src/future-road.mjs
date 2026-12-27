import {EXCAVATOR} from './heavy.mjs'
import * as T from 'three'
import {residual} from './track-surface.mjs'
import {clamp,SOIL,SUN_RADIUS} from './physics.mjs'
import {SENSOR} from './exposure.mjs'
import {panelLight} from './future-lock-light.mjs'
import {poolWeight,servicePools,screenedAlbedo,firedTile} from './future-sun-grid.mjs'
import {ENGINES,FEET} from './cargo-lander.mjs'
import {timetable} from './future-sign-state.mjs'
import {walkingPath} from './future-crew.mjs'
import {soleStrip,soleShader,passageMap} from './future-dressing.mjs'
import {spillField} from './future-spill.mjs'
import {gradedApron} from './future-relief.mjs'
import {ejectaBed,ejectaStep} from './future-ejecta.mjs'
import {footprint,rimGrid} from './future-apron-light.mjs'
import {markerPools,landingFlood,luxStep} from './future-lighting.mjs'
import {bankHorizon,horizonSize,clodLight} from './future-trail-light.mjs'
import {stoneMesh} from './stones.mjs'
import {cleared,futureGround,forecourt} from './future-plan.mjs'
import {roadDust} from './future-tracks.mjs'

// The pave head leaves staggered plates in each 4 m pass, with a
// separate, thicker core. Keep every joint on the survey triangles.
function landingSurface(plan){
 const [first,...other]=plan.pads
 const offset=p=>`vWorld.xy-vec2(${p.x.toFixed(3)},${p.y.toFixed(3)})`
 const jets=ENGINES.map(([x,y])=>`distance(siteXY,vec2(${x.toFixed(5)},${y.toFixed(5)}))`)
 return `
  vec2 siteXY=${offset(first)};
  ${other.map(p=>`{
   vec2 q=${offset(p)};
   if(dot(q,q)<dot(siteXY,siteXY))siteXY=q;
  }`).join('\n')}
  float rSite=length(siteXY);
  vec3 pixelSpan=max(vec3(.001),fwidth(vec3(vWorld.xy,rSite)));
  vec2 apronXY=${offset(plan.pads[plan.lander.pad])};
  float apronPower=0.;
  if(dot(apronXY,apronXY)<${(first.diameter/2+11)**2}.){
   // This area never overlaps a streetlight. The same byte holds
   // higher apron irradiance with its own scale in lux per count.
   apronPower=fieldPower*${(255*luxStep*SENSOR/(136000*Math.PI)).toFixed(6)};
   fieldPower=0.;
  }
  float apron=1.-smoothstep(${first.diameter/2}.-pitch,${first.diameter/2}.+pitch,rSite+.21*(rock-.58));
  if(apron>0.){
   vec2 tile=vec2(${plan.road.swath}.,3.);
   vec2 cell=siteXY/tile+.5;
   cell.y+=.5*mod(floor(cell.x),2.);
   vec2 jointXY=(.5-abs(fract(cell)-.5))*tile;
   float coreEdge=abs(rSite-${first.core}.);
   // Integrate each recessed joint across its own projected width.
   // A grazing view stretches one floor axis much more than the other.
   vec3 border=vec3(jointXY,coreEdge);
   vec3 halfGap=vec3(.032,.032,.049)+.024*(fine-.58);
   vec3 seam=clamp((halfGap-border)/pixelSpan+.5,vec3(0.),min(vec3(1.),2.*halfGap/pixelSpan));
   float joint=max(seam.x,max(seam.y,seam.z));
   vec3 key=fract(floor(cell.xyx)*vec3(.1031,.103,.0973));
   key+=dot(key,key.yzx+33.33);
   float firing=(fract((key.x+key.y)*key.z)-.5)*(1.-smoothstep(.54,2.4,pitch));
   float gritTone=.106*(rock-.58)+.079*(fine-.58);
   // Radial outflow scours away the loose dust above the fused surface.
   vec2 ray=siteXY/max(.25,rSite);
   float width=max(.0001,pitch/max(3.,rSite));
   vec2 washUV=ray+.00047*siteXY;
   float wash=textureLod(map,washUV*.227,log2(max(1.,width*181.))).r;
   float fines=textureLod(map,ray*.73+washUV*.11,log2(max(1.,width*716.))).r;
   float fan=smoothstep(.553,.643,.62*wash+.38*fines)*smoothstep(3.,8.,rSite)
    *(1.-smoothstep(11.,32.,rSite+18.*(rock-.58)));
   float core=1.-smoothstep(3.,${first.core}.,rSite+12.*(wash-.58));
   float nearest=${jets.reduce((a,b)=>`min(${a},${b})`)};
   float jetMark=1.-smoothstep(.55,2.5,nearest+.73*(fine-.58));
   float rho=mix(${firedTile.plain},${firedTile.core},core);
   rho=mix(rho,${firedTile.jet},jetMark);
   rho=clamp(rho*(1.-.39*fan)+(.038*firing+gritTone)*(1.-.76*jetMark),.021,.16);
   // The three-axle tug stops 18 m north of the parked L27.
   // Its leading axle reaches 16.36 m, wheel centres 2.64 m apart.
   float tread=abs(abs(apronXY.x-${(plan.lander.x-plan.pads[plan.lander.pad].x).toFixed(3)}+.076*(fine-.58))-1.32);
   float track=(1.-smoothstep(.14,.26+.31*pitch,tread))*smoothstep(16.2,16.52,apronXY.y)
    *(1.-smoothstep(58.,58.4,apronXY.y));
   float rib=cos(31.416*siteXY.y)*(1.-smoothstep(.04,.17,pitch));
   rho=mix(rho,.11+.01*rib,track*.91);
   // Faded clearance ring and approach marks outside the scour.
   float rim=1.-smoothstep(.28,.42+.44*pitch,abs(rSite-${first.diameter/2-2}.));
   float lead=1.-smoothstep(.13,.22+.45*pitch,min(abs(siteXY.x),abs(siteXY.y)));
   float stripe=max(rim,lead*smoothstep(17.,27.,rSite))/(1.+.62*pitch);
   vec3 fired=vec3(.999,1.,1.006)*rho;
   fired=mix(fired,vec3(.32,.293,.231),stripe*clamp(.87+2.8*(rock-.58)-.74*fan,.02,1.));
   diffuseColor.rgb=mix(diffuseColor.rgb,fired*(1.-.86*joint),apron);
   paved=apron>.5;
   fade=max(fade,apron);
  }
 `
}

// A short history of traffic predating the paver. Cross sections are
// half a metre apart. Each has six independent pairs of worn wheel beds,
// squeezed together at the cargo door. Recent grouser cuts still come
// from the moving wheels through the regular pressure and print history.
const across=24,span=6,step=.5,extent=span*across*2
const ease=x=>clamp(x)**2*(3-2*clamp(x))
export function trailSection(car,s,threshold,profile,centre,opposite){
 const {sin,cos,abs}=Math
 const wheel=Math.abs(car.wheels[0][1]),b=car.tread
 const ramp=ease((s-threshold)/20)
 const shift=ramp*(.16*sin(s*.131)+.14*cos(s*.047)+.067*sin(.399*s))
 const half=2.21+ramp*(.795+.24*cos(s*.093)+.179*sin(s*.213)+.07*cos(s*.508))
 const spread=half-wheel-.248
 const pressure=new Float32Array(extent),lip=new Float32Array(extent)
 const depth=residual(car.pressure,b)
 for(let j=0;j<6;j++){
  const u=2*j/5-1
  const drift=.41*sin(s*(.088+.012*j)+2.154*j)+.17*cos(.259*s+1.28*j)+.061*sin(s*.571+3.816*j)
  const track=shift+spread*u+drift*(1-.56*Math.abs(u))*(.25+.75*ramp)
  if(j===0)centre?.(track)
  if(j===5)opposite?.(track)
  const strength=.66+.16*sin(.18*s+4.93*j)+.12*sin(.49*s+2.2*j)
  for(const side of [-1,1]){
   const x=track+side*wheel
   const lo=Math.ceil((x-b+span)*across),hi=(x+b+span)*across
   for(let i=lo;i<hi;i++){
    const d=abs(i/across-span-x)/b
    pressure[i]+=strength*(1-ease((d-.159)/.51))
    lip[i]+=strength*(1-ease(abs(d-.595)/.322))
   }
  }
 }
 const at=i=>depth*(.27*Math.min(1,lip[i])-(1-Math.exp(-pressure[i]*1.26)))
 for(let i=1;i<extent-1;i++){
  const x=i/across-span-shift
  const edge=x<0?.84+.088*cos(s*.343):.806+.149*sin(s*.22)
  const worn=1-ease(.5+(abs(x)-half)/(2*edge))
  const slope=(at(i-1)-at(i+1))*across/2
  profile(i,worn,slope,Math.min(1,pressure[i]),Math.min(1,lip[i]))
 }
}

// Texture X points down-sun. Stratify the cumulative diameter law to keep
// the sparsely populated upper tail stable on the small periodic sample.
const cells=384,pitch=.018,period=cells*pitch,chipPitch=.0008
const slopeRange=.21,horizonRange=.56
// A slumped horizon covers an annulus of the projected hemisphere.
// Only its far, sunward-facing half can send a first reflection.
export const hollowReturn=(slope,incidence)=>.12*.5*slope*slope/(1+slope*slope)*clamp(incidence)
// Projected view of a concavity, blue sky excluded. A tangent of .5
// occupies 10% of the projected hemisphere on its sun-facing half.
export function wallReturn(rise,grade,horizon){
 return hollowReturn(horizon,(rise+grade)/Math.sqrt((1+rise*rise)*(1+grade*grade)))
}
export const hollowPenumbra=(height,angle)=>[height/Math.tan(angle+SUN_RADIUS),height/Math.tan(angle-SUN_RADIUS)]
export function pitSection(q,age){
 const diameter=(.8**-2.7+q*(.05**-2.7-.8**-2.7))**(-1/2.7)
 return {diameter,depth:diameter*(.2-.15*age)}
}
// Heights in texels. Use an eroded basin and its broken lip, not a
// separate black mark. A second tile carries millimetre-sized fragments.
// In both tiles the Sun is at -X, independent of the calendar bearing.
export function fragmentBed(chips=false){
 let seed=7519
 const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 const z=new Float32Array(cells*cells)
 // D^-2 cumulative count on 2–6 mm, with mean aspect 0.75. Allow
 // for overlaps by working with the uncovered fraction exp(-area).
 const range=.002**-2-.006**-2,area=.75*Math.PI*.5*Math.log(3)/range
 // About 33 bowls plus 4.8 exposed aggregates above 5 cm per m²
 // before rolling. Their footprints overlap rather than tiling.
 const count=Math.round(chips?-Math.log(.96)*(cells*chipPitch)**2/area:period*period*33)
 for(let t=0;t<count;t++){
  const cx=cells*rand(),cy=cells*rand(),fresh=rand()**4,q=(t+rand())/count
  const {diameter,depth}=pitSection(q,1-fresh)
  const aspect=.53+.44*rand(),r=chips?.5/Math.sqrt(.006**-2+q*range)/chipPitch:diameter*.5/pitch
  const angle=2*Math.PI*rand(),a=Math.cos(angle)/r,b=Math.sin(angle)/r,reach=1.55*r
  // Fines fill as much as 70% of an old hollow. New impacts still
  // have the full one-fifth diameter depth at the point of impact.
  const h=chips?r*(.11+.43*rand()**2):depth/pitch*(.30+.70*fresh)
  for(let i=Math.floor(cx-reach);i<=cx+reach;i++)for(let j=Math.floor(cy-reach);j<=cy+reach;j++){
   const u=(i-cx)*a+(j-cy)*b,v=((j-cy)*a-(i-cx)*b)/aspect
   const k=(j+cells)%cells*cells+(i+cells)%cells
   if(chips){
    const edge=Math.max(Math.abs(u),Math.abs(v),Math.abs(.76*u-.64*v),Math.abs(.72*v+.68*u))
    z[k]=Math.max(z[k],h*Math.min(.83+.18*u-.21*v,2.6*(1-edge)))
   }else{
    const q=u*u+v*v
    if(q>=2.4)continue
    const lobe=Math.sin(4*u+2*v+cx)*Math.cos(5*v-2*u+cy)
    const t=Math.sqrt(q)*(1+.078*lobe+.03*v)
    const rim=clamp(1-((t-1)/(.36-.16*fresh))**2)
    z[k]+=h*((.096+.19*fresh)*rim*rim*(.69+.64*lobe)-clamp(1-t*t)**2)
   }
  }
 }
 return z
}

// Densely settled, rounded aggregates. Heights in texels. A cubic
// shoulder meets the bedding with zero gradient at both ends. Overlaps
// keep the higher cap rather than building pointed piles.
const granuleStep=.005
export function granuleBed(){
 const z=new Float32Array(cells*cells)
 let seed=75238
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const scale=(cells*granuleStep)**2
 const mean=.8*Math.PI*.5*Math.log(5)/(.01**-2-.05**-2)
 const count=Math.round(-Math.log(.4)*scale/mean)
 for(let t=0;t<count;t++){
  const x=rand()*cells,y=rand()*cells,r=.5/(granuleStep*Math.sqrt(.05**-2+(.01**-2-.05**-2)*rand()))
  const angle=2*Math.PI*rand(),c=Math.cos(angle)/r,s=Math.sin(angle)/r
  const aspect=.6+.4*rand(),height=r*(.08+.19*rand())
  for(let i=Math.ceil(x-r);i<=x+r;i++)for(let j=Math.ceil(y-r);j<=y+r;j++){
   const u=(i-x)*c+(j-y)*s,v=((j-y)*c-(i-x)*s)/aspect
   const d=Math.sqrt(u*u+v*v)
   if(d>=1)continue
   const k=(i+cells)%cells+cells*((j+cells)%cells)
   z[k]=Math.max(z[k],height*(1-d)**2*(1+2*d))
  }
 }
 return z
}

// Broken deposits in the graded layer. Heights in units of 12.5 mm.
// An octave toward the fine end has 2^2.25 = 4.76 times as many crests.
const rollStep=.0125
// Keep the measured RMS slope of the undulating surface, even where
// we also resolve individual grains. Subtract the independent settled
// powder, chip and cap variances at their ungraded thicknesses.
const finesVariance=((.122*.42)**2+(.036*.54)**2+.08781**2)/.1278**2
export function deposits(){
 let seed=29384
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const lo=.075,hi=.56,p=2.25,range=lo**-p-hi**-p
 const area=Math.PI*.76/4*p/(p-2)*(lo**(2-p)-hi**(2-p))/range
 // Account for overlap in clusters. The densities and slope range
 // retain the 80% cover and 0.1278 RMS grade of the unsorted soil.
 const count=Math.round(-Math.log(.101)*(cells*rollStep)**2/area)
 const out=[]
 for(let n=0;n<count;n++){
  // Periodic densities at 2.4 and 4.8 m change the packing alone.
  let x,y
  do{
   x=rand()*cells;y=rand()*cells
   const a=2*Math.PI*x/cells,b=2*Math.PI*y/cells
   if(rand()<.48+.29*Math.sin(a+.75*Math.sin(b))+.21*Math.cos(2*b-a))break
  }while(true)
  const diameter=(hi**-p+range*(n+rand())/count)**(-1/p)
  out.push({x,y,diameter,aspect:.52+.48*rand(),angle:2*Math.PI*rand(),slope:.083+.173*rand()})
 }
 return out
}
export function rollingBed(){
 const z=new Float32Array(cells*cells)
 for(const {x,y,diameter,aspect,angle,slope} of deposits()){
  const radius=.5*diameter/rollStep,height=Math.min(.030/rollStep,radius*slope*aspect)
  const a=Math.cos(angle)/radius,b=Math.sin(angle)/radius
  for(let j=Math.ceil(y-radius);j<=y+radius;j++)for(let i=Math.ceil(x-radius);i<=x+radius;i++){
   const u=a*(i-x)+b*(j-y),v=((j-y)*a-(i-x)*b)/aspect
   const h=1-u*u-v*v+.19*u*v+.11*v*Math.sin(6*u+angle)
   if(h<=0)continue
   const k=(i+cells)%cells+cells*((j+cells)%cells)
   z[k]=Math.min(.029999/rollStep,z[k]+height*h*h*(1-z[k]*rollStep/.03))
  }
 }
 return z
}

// Unconsolidated fines between the impacts. Three overlapping scales
// of slumped powder with a half-range of 4, 10 and 14 millimetres.
// Average four uncorrelated heights with a cubic falloff; build
// *one* surface before computing both derivatives and the horizon.
export function looseBed(){
 const z=fragmentBed()
 let seed=4267
 for(const [spacing,mm] of [[2,4],[4,10],[8,14]]){
  const n=cells/spacing
  const r=Float32Array.from({length:n*n},()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)*mm/(pitch*1000))
  for(let j=0;j<cells;j++)for(let i=0;i<cells;i++){
   const x=i/spacing,y=j/spacing,u=Math.floor(x),v=Math.floor(y)
   const a=ease(x-u),b=ease(y-v),s=(u+1)%n,t=(v+1)%n
   const low=r[u+n*v]*(1-a)+r[s+n*v]*a
   const high=r[u+n*t]*(1-a)+r[s+n*t]*a
   z[i+cells*j]+=low*(1-b)+high*b
  }
 }
 return z
}

// Impacts smaller than the spacing of the outer survey rings. Heights
// and the solar horizon share the same raster. The slump preferentially
// erodes one flank, leaving a narrow, discontinuous ejecta apron.
const ledgeStep=.55
// Depth to the undisturbed surface along the minor diameter. Age
// rounds the rim as well as reducing its height. Even the freshest
// bowl has room below D/5 for the lip and for asymmetric slumping.
export function wornImpact(radius,aspect,fresh){
 return {depth:2*radius*aspect*(.05+.055*fresh),width:.53-.21*fresh}
}
export function impactBed(interval=1){
 const z=new Float32Array(cells*cells)
 let seed=435049
 const random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const count=480
 for(let i=0;i<count;i++){
  const x=random()*cells,y=random()*cells
  const r=(1+(15**1.7-1)*(i+random())/count)**(-1/1.7)*15/ledgeStep
  const fresh=random()**3,aspect=.64+.35*random(),angle=random()*Math.PI*2
  if(i%interval!==Math.floor(interval/2))continue
  const c=Math.cos(angle)/r,s=Math.sin(angle)/r
  const {depth,width}=wornImpact(r,aspect,fresh)
  for(let a=Math.floor(x-1.7*r);a<x+1.7*r;a++)for(let b=Math.floor(y-1.7*r);b<y+1.7*r;b++){
   const u=(a-x)*c+(b-y)*s,v=((b-y)*c-(a-x)*s)/aspect
   if(u*u+v*v>2.78)continue
   const slump=.5+.5*Math.sin(4*u+2.1*v)*Math.cos(4*v-2*u)
   const scallop=Math.sin(13*u+9*v+x)*Math.cos(14*v-7*u+y)
   const d=Math.sqrt(u*u+v*v)*(1+.13*slump-.055*v+.049*scallop)
   const lip=clamp(1-((d-1)/width)**2)
   z[(a+cells)%cells+cells*((b+cells)%cells)]+=depth*(
    (.08+.11*fresh)*lip*lip*(1-slump*slump)*(.78+.22*scallop)-clamp(1-d*d)**2*(1+.14*u))
  }
 }
 return z
}

// Tangent to the upper hull towards -X. A full period of earlier
// samples suffices since every repeated peak is farther away. Store
// the slope, so a graded pad and a hillside see different shadows.
export function fragmentShadows(data,w,start,z=fragmentBed(),pack=false){
 const stride=cells+32,blocked=new Uint8Array(stride**2)
 const stack=new Int32Array(2*cells),byte=x=>Math.round(255*clamp(x))
 const scale=pack==='rolls'||pack==='ejecta'?horizonRange:slopeRange
 const line=new Float32Array(2*cells+55)
 const next=pack==='walls'||pack==='rolls'?new Uint16Array(line.length):null
 for(let j=0;j<cells;j++){
  // Copy the wrap once per row, outside the tangent searches.
  const row=z.subarray(j*cells,(j+1)*cells)
  line.set(row);line.set(row,cells);line.set(row.subarray(0,55),2*cells)
  // An opposite lip hides every lower point behind it. Link each
  // sample to the nearest higher one to skip all such candidates.
  if(next)for(let i=line.length-1;i>=cells;i--){
   let k=i+1
   while(k<line.length&&line[k]<=line[i])k=next[k]
   next[i]=k
  }
  let head=-1
  for(let x=0;x<2*cells;x++){
   const h=line[x]
   while(head>0&&(line[stack[head]]-h)*(x-stack[head-1])<=(line[stack[head-1]]-h)*(x-stack[head]))head--
   if(x>=cells){
    const i=x-cells
    const k=4*((start+j+16)*w+i+16)
    const dx=(line[x+1]-line[x-1])*.5/scale
    data[k]=byte(dx)
    data[k+1]=byte(-dx)
    const horizon=(line[stack[head]]-h)/(x-stack[head])
    const gap=byte(horizon/horizonRange)
    blocked[(j+16)*stride+i+16]=gap
    if(pack){
     data[k+2]=gap
     const dy=z[(j+1)%cells*cells+i]-z[(j+cells-1)%cells*cells+i]
     data[k+3]=Math.round(128+127*Math.max(-1,Math.min(1,dy*.5/scale)))
     if(pack==='ejecta'){
      // The first two horizon moments give the fraction occupied
      // by an isolated ridge, even after averaging in a mip level.
      data[k]=Math.round(128+127*Math.max(-1,Math.min(1,dx)))
      data[k+1]=byte((gap/255)**2)
     }else if(next){
      // Signed gradient, facing horizon, shading horizon, cross-slope.
      // A receiver high on one wall sees a different opposite profile
      // from a point on the floor. Search 55 cells along the floor.
      let far=0
      for(let i=next[x];i<=x+55;i=next[i]){
       const rise=line[i]-h
       if(rise>far*(i-x))far=rise/(i-x)
      }
      data[k]=Math.round(128+127*Math.max(-1,Math.min(1,dx)))
      data[k+1]=byte(far/horizonRange)
     }
    }
   }
   stack[++head]=x
  }
 }
 // Periodic overlap for bilinear and reduced-resolution reads.
 for(let i=0;i<cells+32;i++)for(let j=0;j<cells+32;j++){
  if(i>=16&&i<cells+16&&j>=16&&j<cells+16)continue
  const k=4*((start+j)*w+i),q=4*((start+16+(j+cells-16)%cells)*w+16+(i+cells-16)%cells)
  data[k]=data[q];data[k+1]=data[q+1]
  if(pack){data[k+2]=data[q+2];data[k+3]=data[q+3]}
  blocked[j*(cells+32)+i]=blocked[(16+(j+cells-16)%cells)*(cells+32)+16+(i+cells-16)%cells]
 }
 return blocked
}

// Fraction of a full 384² period behind the local solar horizon,
// tabulated by tangent, without counting the bilinear border twice.
export function hiddenFraction(tile){
 const count=new Uint32Array(256),stride=cells+32
 for(let j=16;j<cells+16;j++)for(let i=16;i<cells+16;i++)count[tile[i+j*stride]]++
 const table=new Uint8Array(256)
 let hidden=0
 for(let i=255;i>=0;i--){
  table[i]=Math.round(255*hidden/(cells*cells))
  hidden+=count[i]
 }
 return table
}

// Keep coordinates and cross sections in a single sampler. The first
// block is a local plan view at 1 m spacing. Each pair of bytes encodes
// a linearly filterable 16-bit chainage or signed normal distance. The
// second block is a strip sampled in those coordinates, with mipmaps
// for oblique looks along a rut. No raised strip or coplanar geometry.
function wornSurface(plan,levels){
 const {route,road,car}=plan
 const walk=walkingPath(plan),startXY=walk.starts[0].map((a,k)=>(a+walk.starts[1][k])*.5)
 const halfWalk=.5*Math.hypot(...walk.starts[0].map((a,k)=>a-walk.starts[1][k]))
 const xs=route.map(p=>p.x),ys=route.map(p=>p.y),length=route.at(-1).s
 const x=Math.floor(Math.min(...xs))-12,y=Math.floor(Math.min(...ys))-12
 const nx=Math.ceil(Math.max(...xs))-x+12,ny=Math.ceil(Math.max(...ys))-y+12
 const start=ny+16,n=Math.ceil((length+4)/step)+1
 const shadows=start+n+16,chips=shadows+cells+32
 const ledges=chips+cells+32,bowls=ledges+cells+32,caps=bowls+cells+32
 const rolls=caps+cells+32
 const ejecta=rolls+cells+32,remote=ejecta+cells+32,bankRows=remote+cells+48
 const w=Math.max(nx,extent+32+footprint.w,cells+32,rimGrid.w+8),h=bankRows+rimGrid.h+8
 const data=new Uint8Array(4*w*h),distance=new Float32Array(w*ny).fill(81)
 for(let i=1;i<route.length;i++){
  const a=route[i-1],b=route[i],dx=b.x-a.x,dy=b.y-a.y
  const l2=dx*dx+dy*dy
  if(l2<1e-9)continue
  for(let v=Math.floor(Math.min(a.y,b.y))-9;v<=Math.max(a.y,b.y)+9;v++)
   for(let u=Math.floor(Math.min(a.x,b.x))-9;u<=Math.max(a.x,b.x)+9;u++){
    const px=u-a.x,py=v-a.y,m=u-x+(v-y)*w
    const f=(dx*px+dy*py)/l2,t=clamp(f)
    const r=(px-t*dx)**2+(py-t*dy)**2
    if(r>=distance[m])continue
    distance[m]=r
    // A ring of zero chainage separates the sign bit from untouched
    // texels. Extend the coordinate beyond the two physical terminals.
    const q=i===1&&f<0||i===route.length-1&&f>1?f:t
    const s=r>49?0:Math.max(0,a.s+q*(b.s-a.s))
    const mm=Math.round(32*s)
    const side=Math.round(32768+3200*(dx*py-dy*px)/Math.sqrt(l2))
    data[m*4]=mm>>8;data[m*4+1]=mm&255
    data[m*4+2]=side>>8;data[m*4+3]=side&255
   }
 }
 for(let j=0;j<n;j++){
  const base=(j+start)*w+8
  trailSection(car,j*step,road.threshold,(i,worn,slope,press,lip)=>{
   const k=(base+i)*4
   data[k]=Math.round(255*worn)
   data[k+1]=Math.round(128+1800*slope)
   data[k+2]=Math.round(255*press)
   data[k+3]=Math.round(255*lip)
  },centre=>{
   // Oldest wheel pair, in signed millimetres. Leave the guard
   // texels beside the filtered cross-section intact.
   const k=(base+extent+25)*4,m=Math.round(32768+1000*centre)
   data[k]=m>>8;data[k+1]=m&255
  },opposite=>{
   const k=(base+extent+25)*4,m=Math.round(32768+1000*opposite)
   data[k+2]=m>>8;data[k+3]=m&255
  })
 }
 const cover=hiddenFraction(fragmentShadows(data,w,shadows,looseBed(),true))
 for(let i=0;i<cover.length;i++)data[4*(i+(ny+7)*w)]=cover[i]
 fragmentShadows(data,w,chips,fragmentBed(true),true)
 fragmentShadows(data,w,ledges,impactBed(),true)
 // One of three small impacts survives infill. The metre-scale
 // depressions on the distant hills retain their full population.
 fragmentShadows(data,w,bowls,impactBed(3),'walls')
 fragmentShadows(data,w,caps,granuleBed(),true)
 fragmentShadows(data,w,rolls,rollingBed(),'rolls')
 const field=ejectaBed()
 fragmentShadows(data,w,ejecta,field.hollows,'ejecta')
 fragmentShadows(data,w,remote,field.z,'ejecta')
 // The clear margin beside the wheel beds holds the reflected solar
 // irradiance at 1/2 lux per count. Read at the surveyed vertices only.
 const f=footprint,u=w-f.w,v=start+64
 const shoes=v+f.h+32
 soleStrip(data,w,shoes,true)
 for(let j=0;j<f.h;j++)for(let i=0;i<f.w;i++){
  const k=4*(u+i+w*(v+j)),q=Math.min(65535,Math.round(levels[i+j*f.w]*2))
  data[k]=q>>8;data[k+1]=q&255
 }
 // Only the excess of the local 2 m survey over its coarse component.
 if(levels.rims)for(let k=0;k<levels.rims.length;k++){
  const j=4*(k%rimGrid.w+w*(bankRows+Math.floor(k/rimGrid.w)))
  const q=Math.min(65535,Math.round(levels.rims[k]*32))
  data[j]=q>>8;data[j+1]=q&255
 }
 const lighting=`
   vec2 stationGrid=clamp((vWorld.xy-vec2(${f.x}.,${f.y}.))/${f.step}.,vec2(0.),vec2(${f.w-1}.,${f.h-1}.));
   vec2 energyUV=(stationGrid+vec2(${u+.5},${v+.5}))/vec2(${w}.,${h}.);
   reflectedSolar=vec3(dot(textureLod(earlyBed,energyUV,0.).rg,vec2(65280.,255.))*${(SENSOR/(2*136000*Math.PI)).toFixed(9)});
   vec2 rimUV=(stationGrid*4.+vec2(.5,${bankRows+.5}))/vec2(${w}.,${h}.);
   float rimLux=dot(textureLod(earlyBed,rimUV,0.).rg,vec2(65280.,255.))/32.;
   reflectedSolar+=vec3(rimLux*${(SENSOR/(136000*Math.PI)).toFixed(9)});
 `
 const spill=spillField(plan,data,w,h,v)
 const texture=new T.DataTexture(data,w,h,T.RGBAFormat)
 texture.minFilter=T.LinearMipmapLinearFilter
 texture.magFilter=T.LinearFilter
 texture.generateMipmaps=texture.needsUpdate=true
 // Both the granular mesh and its optical substrate test the same
 // lip. The east ridge ends at the yard, the works and the solar row.
 const ridge=`
  float intactBed(vec2 p){
   float east=p.x-${gradedApron.x+gradedApron.halfWidth+3}.;
   float end=min(p.y-(${Math.max(...plan.stages.map(s=>s.y+s.length/2))}.),${plan.towers[0].y-10}.-p.y);
   vec2 lockEdge=abs(p-vec2(${plan.airlock.x}.,${plan.airlock.y}.))-vec2(11.,5.5);
   return smoothstep(0.,14.,min(east,end))*smoothstep(0.,5.,max(lockEdge.x,lockEdge.y));
  }
  // Shear rows without bending solar rays. Warp along each axis
  // continuously, using its local scale in the gradient and tangent.
  vec2 ridgeFrame(vec2 frame,out mat2 jac){
   vec3 shift=frame.xyy*vec3(.119,.079,.126);
   vec3 rate=vec3(.18088,.2133,.252)*cos(shift);
   jac=mat2(1.+rate.x,0.,rate.z,1.+rate.y);
   return frame+vec2(1.52,2.7)*sin(shift.xy)+vec2(2.*sin(shift.z),0.);
  }
  vec2 ridgeUV(vec2 p){
   vec2 q=vec2(16.,${ejecta+16}.)+${cells}.*fract(p/${ejectaStep*cells}.);
   return q/vec2(${w}.,${h}.);
  }
  float roofExposure(float incline){
   return mix(.58,1.,smoothstep(.04,.18,incline));
  }
  // On a bank facing the beam, a partly buried splinter's shadow
  // becomes shorter than its diameter. Its fractured top and its
  // fine-covered flank share a pixel. Height / diameter of these
  // small clasts is 0.67 * (0.19 + 0.23 u), median 0.204.
  float shortShadow(float rise){
   return smoothstep(.17,.238,rise);
  }
  // Fit zero and non-zero tangent from moments, preserving the
  // occupied area across mip levels. Soil and clods share this test.
  vec2 ridgeCover(vec4 field,float scale,float rise){
   float second=max(field.g,field.b*field.b);
   float occupancy=field.b*field.b/max(1.e-6,second);
   float horizon=min(1.,second/max(.0001,field.b))*${horizonRange}*scale;
   float spread=length(vec2(${Math.tan(SUN_RADIUS).toFixed(8)},.122*.42));
   float shade=smoothstep(-spread,spread,horizon-rise)*smoothstep(0.,spread,horizon);
   // An unresolved lee face receives at most the beam projected
   // through the supporting patch. Its root shares the same disc.
   float lee=(128.-field.r*255.)*(${horizonRange}/127.)*scale;
   float leeShade=shortShadow(rise)*smoothstep(0.,max(spread,rise),lee);
   return vec2(horizon,max(occupancy*shade,leeShade));
  }
 `
 const stone=`
   float broken=intactBed(position.xy);
   if(broken>0.){
    vec2 uv=clamp(position.xy-vec2(${x-.5},${y-.5}),vec2(.5),vec2(${nx-.5},${ny-.5}))/vec2(${w}.,${h}.);
    vec4 road=textureLod(earlyBed,uv,0.);
    float gap=abs(dot(road.ba,vec2(65280.,255.))-32768.)/3200.;
    if(road.r+road.g>0.)broken*=smoothstep(3.28,3.73,gap);
    if(broken>0.){
     vec2 beam=normalize(uSunSoil.xy);
     mat2 jac;
     vec2 q=ridgeFrame(-position.xy*mat2(beam,vec2(-beam.y,beam.x)),jac);
     float rise=uSunSoil.z-dot(bed.xy,uSunSoil.xy);
     vec2 cover=ridgeCover(textureLod(earlyBed,ridgeUV(q),0.),jac[0].x*roofExposure(length(bed.xy)),rise);
     bedDisc=min(bedDisc,1.-broken*cover.y*(1.-smoothstep(.022,.05,bed.z)));
    }
   }
 `
 return {texture,lighting,spill,ridge,stone,soles:soleShader(plan,walk,w,shoes,h),shader:`
    const vec2 layoutSize=vec2(${w}.,${h}.);
    vec2 roadUV=clamp(vWorld.xy-vec2(${x-.5},${y-.5}),vec2(.5),vec2(${nx-.5},${ny-.5}))/layoutSize;
    vec4 datum=textureLod(earlyBed,roadUV,0.);
    const vec2 decode=vec2(65280.,255.);
    float station=dot(datum.rg,decode)/32.;
    float sideOffset=(dot(datum.ba,decode)-32768.)/3200.;
    vec2 oldPath=vec2(8.5+(sideOffset+${span}.)*${across}.,${start+.5}+station/${step});
    vec2 gradX=dFdx(oldPath)/layoutSize,gradY=dFdy(oldPath)/layoutSize;
    float pixelAcross=fwidth(sideOffset);
    vec4 history=vec4(0.);
    vec2 rutNormal=vec2(0.);
    vec2 trailAxis=vec2(0.);
    if(station>${(road.threshold-1).toFixed(3)}&&station<${(length+3.5).toFixed(4)}&&abs(sideOffset)<5.2){
     float begin=smoothstep(${road.threshold-.4},${road.threshold+.8},station);
     float end=1.-smoothstep(${(length-1).toFixed(4)},${(length+3.4).toFixed(4)},station);
     oldPath.x+=${across}.*(.141*(rock-.58)+.084*(fine-.58));
     vec4 bed=textureGrad(earlyBed,oldPath/layoutSize,gradX,gradY);
     float blur=1.-smoothstep(.065,.34,pixelAcross);
     float influence=begin*end*(1.-fade);
     history=vec4(bed.r,(bed.g*255.-128.)/1800.*blur,bed.ba)*influence;
     vec2 dx=textureLod(earlyBed,roadUV+vec2(.41,0.)/layoutSize,0.).ba;
     vec2 dy=textureLod(earlyBed,roadUV+vec2(0.,.41)/layoutSize,0.).ba;
     vec2 acrossBed=vec2(dot(dx-datum.ba,decode),dot(dy-datum.ba,decode));
     trailAxis=acrossBed*inversesqrt(1.+dot(acrossBed,acrossBed));
     rutNormal=history.y*trailAxis;
    }
    float wear=history.x;
    // Older paths overlap, leaving a rough, relatively unpressed crown.
    // The surviving pair follows the same signed distance field as the
    // passage marks. Integrate across the tyre rather than along it.
    float trackCentre=abs(sideOffset)-${Math.abs(car.wheels[0][1])};
    float flank=abs(trackCentre)-${car.tread/2};
    float crossPixel=max(.007,pixelAcross);
    float lanePair=wear*(1.-smoothstep(.16,.44,crossPixel));
    float floorEdge=flank+.013+.045*(fine-.58);
    float channel=lanePair*(1.-smoothstep(-.02-.5*crossPixel,.02+.5*crossPixel,floorEdge));
    float crestOffset=flank-.08+.068*(fine-.58)+.088*(rock-.58);
    float bank=lanePair*(1.-smoothstep(.009,.092+.5*crossPixel,abs(crestOffset)));
    float compacted=max(channel,wear*(.26+.36*history.z));
    ${passageMap(plan,data,w,h,shoes+800)}
    // Screening and grading remove the large blocks and fill deep pits.
    // Leave overlapping 3 m blade strokes and lightly pressed wheel
    // pairs. Their headings follow the slope, independent of the Sun.
    vec2 yard=vWorld.xy-vec2(${gradedApron.x}.,${gradedApron.y}.);
    vec2 yardEdge=abs(yard)-vec2(${gradedApron.halfWidth}.,${gradedApron.halfLength}.);
    // The same grading pass continues across the surveyed apron to
    // the assembly door. Match the extents used by the height field.
    vec2 courtEdge=abs(vWorld.xy-vec2(${forecourt.x}.,${forecourt.y}.))-vec2(${plan.factory.width/2}.,${forecourt.half}.);
    float workedEdge=min(max(yardEdge.x,yardEdge.y),max(courtEdge.x,courtEdge.y));
    float graded=(1.-smoothstep(-4.,1.,workedEdge+1.3*(rock-.58)))*(1.-fade);
    // Fines settle into the grooves between the levelling strokes.
    // Average their unresolved relief over a distant pixel but keep
    // the broad blade swaths and the later wheel cuts separate.
    float smoothBed=graded*(1.-tr)*(1.-wear)*smoothstep(.056,.31,pitch);
    float scuff=0.;
    if(graded>0.){
     // The operator sweeps back alongside the preceding stroke. The
     // cutting edge overlaps the previous pass by about 30 cm. Slowly
     // varying steering errors and independent wheel loads leave patches
     // of the earlier lip between neighbouring strokes.
     float line=yard.x+.094*yard.y+1.53*sin(.046*yard.y+.81*sin(.066*yard.x))
      +.32*sin(.116*yard.y-.143*yard.x)+.14*(fine-.58);
     float base=floor(line/2.7);
     float cut=0.;
     for(int k=0;k<2;k++){
      float lane=base+float(k);
      vec3 r=fract(lane*vec3(.1337,.1931,.1097)+.239);
      r+=dot(r,r.yzx+17.19);
      r=fract((r.yzz+r.xyx)*r.zxy);
      float load=.5+.5*sin(6.283*r.y+yard.y*(.06+.085*r.x));
      float gap=abs(line-lane*2.7+.27*(r.z-.5)+.36*(load-.5));
      float tread=1.-smoothstep(.119,.27+.29*pitch,abs(gap-.84));
      float fill=1.-smoothstep(1.34,1.62+.23*pitch,gap);
      float lip=1.-smoothstep(.024,.145+.28*pitch,abs(gap-1.43));
      cut=mix(cut,.088*(r.x-.5)+.055*(load-.5)-(.042+.076*r.y)*tread,fill);
      cut+=lip*(.062+.109*load)*r.z;
     }
     float gradedSoil=graded*(1.-tr)*(1.-wear);
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*soilTone*.58,.18*gradedSoil+.38*smoothBed);
     diffuseColor.rgb*=1.+gradedSoil*cut/(1.+1.37*pitch);
     compacted=max(compacted,graded*(.48+.35*tr));
     #ifdef BROAD_BANKS
      // The blade sorts fine grains into streaks. Drag the same
      // angular fragments as the shoulder along the stroke, with a
      // short cross-blade correlation and no regular comb spacing.
      if(pitch<.14){
       vec2 q=vec2(line+.22*rock,yard.y*.11)+.08*(fine-.58);
       vec2 uv=vec2(16.,${shadows+16}.)+${cells}.*fract(q*1.61/${period});
       vec2 brush=textureLod(earlyBed,uv/layoutSize,clamp(log2(pitch*58.),0.,4.)).rg;
       float sweep=(brush.g-brush.r)*(1.-smoothstep(.022,.14,pitch));
       rutNormal+=gradedSoil*sweep*vec2(.036,.004);
       diffuseColor.rgb*=1.+.31*gradedSoil*sweep;
      }
     #endif
    }
    #ifdef BROAD_BANKS
     if(wear>0.&&pitch<.24){
       // A previous approach displaced the same fines now cut by
       // the latest pass. Scale the bar angle and pitch exactly as
       // in the rolling contact map. Loose edges survive longest.
      vec4 stamp=textureLod(earlyBed,vec2(${extent+33.5},oldPath.y)/layoutSize,0.);
      for(int pair=0;pair<2;pair++){
       float turn=(dot(pair==0?stamp.rg:stamp.ba,decode)-32768.)*.001;
       float edge=abs(sideOffset-turn+.042*(fine-.58))-${Math.abs(car.wheels[0][1])};
       float wall=abs(edge)-${car.tread/2};
       float replay=wear*(1.-tr)*(1.-smoothstep(.08,.24,pitch));
       float press=1.-smoothstep(-.038,.025+.28*pitch,wall);
       float crest=1.-smoothstep(.007,.061+.29*pitch,abs(wall-.032));
       float phase=(station+.298*abs(edge)+.035*(fine-.58))/${Math.PI*car.radius/16}+.47*float(pair);
       float offset=fract(phase)-.5;
       float ramp=clamp((abs(offset)-.10)/.165,0.,1.);
       float cut=1.-ramp*ramp*(3.-2.*ramp);
       float resolved=1.-smoothstep(.023,.083,pitch);
       float tooth=(cut-.365)*resolved;
       float load=clamp(.74+1.65*(rock-.58)+1.18*(fine-.58),.22,1.);
       scuff+=replay*load*(crest*.12-press*(.13+.17*tooth));
       float flank=.13*crest*clamp((wall-.032)/.061,-1.,1.)-.064*(1.-smoothstep(.008,.059,abs(wall)));
       // Differentiate a 1.8 mm cut after burial. The V and both
       // shoulders reverse across the centre of each wheel.
       vec2 acrossWheel=trailAxis*sign(edge)*sign(sideOffset-turn);
       vec2 bars=vec2(trailAxis.y,-trailAxis.x)+.298*acrossWheel;
       float face=${(-.0018*6/(.165*Math.PI*car.radius/16)).toFixed(6)}*ramp*(1.-ramp)*sign(offset);
       rutNormal+=replay*load*(acrossWheel*flank+press*resolved*face*bars);
       // Sand ground into the bed at both axle stops.
       float axle=abs(abs(station-${length.toFixed(4)})-${Math.abs(car.wheels[0][0])});
       scuff-=wear*(1.-smoothstep(.16,.72,axle))*(.13*tr+.13*press);
      }
     }
    #endif
    diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*soilTone*.58,wear*(.37-.16*graded));
    diffuseColor.rgb*=1.+wear*(.076+.21*(rock-.58))-.13*history.z+.077*history.w;
    // A thin film of freshly crushed fines survives in the tread.
    // Use the same fine fraction as on the displaced shoulders.
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.138,.137,.134),channel*(.83-.74*graded));
    diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.138,.137,.134),bank*.78);
    // Use the normal albedo of the screened fraction from the
    // irradiation survey. The map mean times its ground tint is .12.
    diffuseColor.rgb*=(1.+scuff)*mix(1.,${screenedAlbedo}/.12,graded);
    // The apron is laid in adjacent blade passes. The returning
    // excavator follows the survey centreline, the service buggy
    // approaches the western inspection stand from the stop.
    vec2 yardSlab=vWorld.xy-vec2(${plan.factory.x}.,${plan.factory.y+plan.factory.length/2}.);
    vec2 slabPixel=max(vec2(.002),fwidth(yardSlab));
    if(max(courtEdge.x,courtEdge.y)<0.&&yardSlab.y>0.){
     float activeBed=(1.-tr)*smoothstep(0.,3.,yardSlab.y)*(1.-smoothstep(66.,70.,yardSlab.y));
     vec2 panelSize=vec2(3.666667,4.);
     vec2 phase=yardSlab+vec2(.013*(fine-.58),.026*(rock-.58));
     vec2 gap=abs(mod(phase+.5*panelSize,panelSize)-.5*panelSize);
     vec2 groove=(1.-smoothstep(vec2(.009),.038+.5*slabPixel,gap))*.046/(.046+slabPixel);
     float loose=clamp(.69+.95*(rock-.58)+1.52*(fine-.58),.18,1.);
     float centre=yardSlab.x+.11*sin(.16*yardSlab.y);
     float towing=yardSlab.x+12.+.81*sin(.116*yardSlab.y)-.18*(yardSlab.y-60.);
     float wall=min(abs(abs(centre)-${EXCAVATOR.track})-.4,abs(abs(towing)-${Math.abs(car.wheels[0][1])})-${car.tread/2});
     wall+=.042*(fine-.58);
     float polished=1.-smoothstep(-.048,.052+slabPixel.x,wall);
     float edge=abs(wall-.082+.089*(rock-.58));
     float heap=1.-smoothstep(.014,.116+.42*slabPixel.x,edge);
     float blade=1.-smoothstep(.021,.113+.25*slabPixel.x,abs(gap.x-.16+.22*(rock-.58)));
     float darken=.59*max(groove.x,groove.y)+.32*polished*loose;
     diffuseColor.rgb*=1.-activeBed*darken;
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.135,.129,.119),
       activeBed*loose*(.55*heap+.29*blade)/(1.+4.*slabPixel.x));
    }
    #ifdef BROAD_BANKS
     // Repeated crossings by pairs with tool cases compact the shallow
     // relief between the two trails. Retain the freshly stamped prints.
     // The worn strip follows the walking route, independent of the
     // current positions of the lamp, observer and walkers.
     vec2 stride=vec2(${walk.u},${walk.v});
     vec2 aisle=vWorld.xy-vec2(${startXY});
     aisle-=stride*clamp(dot(aisle,stride),0.,${walk.step*walk.count});
     float footTraffic=1.-smoothstep(.72,1.83,length(aisle)-${halfWalk}+.12*(fine-.58));
     compacted=max(compacted,.91*footTraffic);
     // Traffic has two broad dark shoulders where loose fines spill
     // off the compacted crown. Follow the worn edge, including drift.
     float shoulder=4.*wear*(1.-wear);
     diffuseColor.rgb*=1.-shoulder*(.23+.105*history.z)*(1.-fade);
     // A finite pixel covers many stones on distant slopes. Preserve
     // their fraction in shadow without drawing subpixel triangles.
     vec2 sunDir=normalize(uSunSoil.xy);
     mat2 bedAxes=mat2(sunDir,vec2(-sunDir.y,sunDir.x));
     vec2 downSun=-vWorld.xy*bedAxes;
     downSun+=.39*sin(regions*4.)+.54*cos(regions.yx*2.5);
     float areaPixel=sqrt(max(1.e-12,abs(determinant(mat2(dFdx(vWorld.xy),dFdy(vWorld.xy))))));
     vec3 bankNormal=inverseTransformDirection(normalize(vNormal),viewMatrix);
     float bankRise=dot(bankNormal,uSunSoil.xyz)/max(.2,bankNormal.z);
     vec3 boots=vec3(0.);
     if(footTraffic+graded+pathSteps>0.&&areaPixel<.082){
      vec3 towardEye=normalize(cameraPosition-vWorld);
      bootSun=sunDir;
      bootRise=bankRise;
      bootEye=towardEye.xy/max(.35,dot(towardEye,bankNormal));
      if(pathSteps>0.){
       mat2 localPath=mat2(pathAxis,vec2(-pathAxis.y,pathAxis.x));
       bootTrail(vec2(alongPath,-sidePath),vec2(1.,0.),128.,1.,true,localPath,pathSteps);
      }
      boots=stepsInSoil(vWorld.xy,max(areaPixel,.001));
      diffuseColor.rgb*=1.+boots.z;
     }
     // Evaluate the two heights against the disc above the local
     // tangent. The grader fills large pits, wheel traffic also
     // pushes small fragments down into the bed. No stain in albedo.
     float depthLeft=(1.-fade)*(1.-.96*max(channel,tr))*(1.-.42*history.z)*(1.-.69*footTraffic);
     // The raked hardstand has a 5 mm layer of fines. Sampling the
     // full 28 mm peak-to-peak bed here made its holes open and close like
     // a mesh in the sunlight passing between the excavation drums.
     // The gradient and the horizon shrink with the same height.
     depthLeft*=(1.-.18*wear)*mix(1.,${(roadDust/.028).toFixed(6)},graded);
     vec2 reliefSlope=vec2(0.);
     float pitCover=0.,grainShadow=0.,rimReturn=0.;
     if(lanePair>0.){
      vec2 axis=sign(sideOffset)*trailAxis;
      float churn=clamp(.5+2.2*(fine-.58)+1.5*(rock-.58),0.,1.);
      // After unloading the same 5 mm bed and 27% slumped lip as
      // trailSection remain. The higher detached pieces are meshes.
      float depth=${residual(car.pressure,car.tread)};
      float chip=.5+.29*sin(4.1*station+sideOffset)+.21*sin(7.6*station-3.*sideOffset);
      float h=depth*.27*clamp(2.*chip+churn-.5,0.,2.)*(1.-graded);
      float cut=dot(axis,sunDir);
      float width=.08+crossPixel;
      float inner=clamp(1.+crestOffset/width,0.,1.);
      float outer=clamp(crestOffset/width,0.,1.);
      float wall=6.*(h*outer*(1.-outer)-(h+depth)*inner*(1.-inner))/width;
      reliefSlope+=axis*sign(trackCentre)*lanePair*wall;
      float towards=sign(cut)*trackCentre;
      float distanceToRim=max(.064,.28-towards);
      // A scoured floor rises to the shoulder on the sun-facing
      // side. The shadow is deepest under the opposing lip.
      float lift=1.-smoothstep(.03,.205,-towards);
      float horizon=(h+lift*depth)*abs(cut)/distanceToRim;
      float spread=.00465+.22*horizon+crossPixel*horizon/distanceToRim;
      float hidden=smoothstep(-spread,spread,horizon-bankRise);
      // Follow the solid floor into the shadow of the broken lip.
      // The grader clears the high clods through the stop.
      grainShadow=hidden*channel*lift;
      // Maximum tangent of a cubic shoulder is 1.5 times its mean.
      float grade=1.5*(h+depth)/width;
      float opposite=(h+depth)/max(.04,.28+towards);
      rimReturn=grainShadow*wallLight(bankRise,grade*abs(cut),opposite+max(0.,-wall*sign(trackCentre*cut)));
      // At grazing emergence the far shoulder projects past its
      // footprint. Project the same physical height on either wheel.
      vec3 eyeRay=normalize(cameraPosition-vWorld);
      float parallax=h*bankNormal.z*dot(axis,eyeRay.xy)/max(.035,dot(bankNormal,eyeRay));
      float overhang=clamp(abs(parallax)-.19,0.,.36);
      float acrossRim=-sign(parallax)*trackCentre-.16;
      float visibleLip=lanePair*smoothstep(0.,.07,overhang)*smoothstep(-.06,.05,acrossRim)
       *(1.-smoothstep(overhang+.015,overhang+.11+crossPixel,acrossRim));
      float darkSide=1.-smoothstep(overhang*.59,overhang+.01,acrossRim);
      grainShadow=max(grainShadow,visibleLip*darkSide*.69);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.145,.144,.141),visibleLip*(1.-darkSide));
     }
     // The 1–5 cm caps continue below the mesh silhouette threshold.
     float range=length(vWorld-cameraPosition);
     // A few millimetres of screened powder also coat the broad
     // undulations. Resolve the loose top of that layer separately
     // from the 28 mm compacted substrate wherever a pixel permits.
     float nearFines=(1.-smoothstep(3.3,5.4,range))*(1.-smoothstep(.004,.009,areaPixel))
                      *(1.-fade)*(1.-.63*max(channel,tr))*(1.-.75*bootShade);
     float handoff=1.-smoothstep(25.,60.,range);
     float sampleWidth=max(areaPixel,.5*length(fwidth(vWorld.xy)));
     // Beyond a single grain the unresolved slopes average to the
     // tangent. A raking ray spans many grains even on a close bank.
     float grains=1.-smoothstep(60.,88.,range)*smoothstep(.009,.046,max(areaPixel,.67*sampleWidth));
     // Looking down, a square pixel can cover the 18 mm powder
     // samples in both axes. Keep the cross-slope signal for long,
     // narrow grazing footprints where one axis still resolves them.
     vec2 pixelFoot=vec2(length(dFdx(vWorld.xy)),length(dFdy(vWorld.xy)));
     float longAxis=max(.0001,max(pixelFoot.x,pixelFoot.y));
     float shortAxis=areaPixel*areaPixel/longAxis;
     float clast=mix(${pitch},.086,smoothstep(.18,.34,length(bankNormal.xy)));
     // Keep the anisotropic rake sampling of the long grazing rays.
     grains*=1.-smoothstep(.5*clast,clast,shortAxis)*smoothstep(.20,.25,shortAxis/longAxis);
     float patchiness=.5+.25*sin(regions.x*4.1+.72*sin(regions.y))+.25*cos(regions.y*3.8);
     // The same 7.5–56 cm undulations as at the blade shoulder.
     // Dense and bare patches alternate on ungraded ground only.
     float churn=depthLeft*(1.-graded)*(1.-wear)*(1.-tr)*smoothstep(4.,7.,range)
       *(1.-smoothstep(44.,78.,range))*smoothstep(.09,.80,patchiness);
     vec2 rakeX=dFdx(downSun),rakeY=dFdy(downSun);
     vec2 rakeAxis=dot(rakeX,rakeX)>dot(rakeY,rakeY)?rakeX:rakeY;
     for(int i=0;i<3;i++){
      float stepSize=i==0?${pitch}:i==1?${chipPitch}:${granuleStep};
      if(i==2&&handoff<=0.)continue;
      // A grazing view sees a long footprint, even when its area
      // is small. Include half the projected extent in the filter.
      // Integrate two half footprints along the long grazing axis.
      // Across the ray the 1–5 cm particles are still resolved.
      float footprint=i==2?max(areaPixel,.5*sampleWidth):sampleWidth;
      float mip=max(0.,log2(footprint/stepSize));
      if(mip>=4.)continue;
      vec2 texel=vec2(16.,i==0?${shadows+16}.:i==1?${chips+16}.:${caps+16}.)+${cells}.*fract(downSun/(${cells}.*stepSize));
      vec4 sampleBed;
      if(i==2&&sampleWidth>areaPixel){
       vec2 offset=.25*rakeAxis/stepSize;
       sampleBed=.5*(textureLod(earlyBed,(texel+offset)/layoutSize,mip)+textureLod(earlyBed,(texel-offset)/layoutSize,mip));
      }else sampleBed=textureLod(earlyBed,texel/layoutSize,mip);
      // The old undisturbed surface has slumped and filled for
      // much longer than a fresh blade stroke or a tyre shoulder.
      float looseAge=1.-max(graded,4.*wear*(1.-wear));
      looseAge*=1.-churn;
      float height=depthLeft*mix(i==0?.72:.79,i==0?.42:.54,looseAge);
      float resolved=grains*(1.-smoothstep(1.,4.,mip));
      if(i==2){
       resolved*=handoff;
       // Dust at the foot, intact aggregates on the exposed caps.
       // Resolved caps already include their full slumped profile.
       height=depthLeft;
      }
      if(i>0)height=mix(height,max(height,1.-compacted),nearFines);
      vec2 slope=vec2(sampleBed.r-sampleBed.g,(sampleBed.a*255.-128.)/127.)*${slopeRange};
      reliefSlope+=bedAxes*slope*height*resolved;
      // Resolve the terminator to the solar radius, broadening
      // by the slope spread of the texels under a distant pixel.
      float horizon=sampleBed.b*${horizonRange}*height;
      // Even when magnified, a centred height difference spans two
      // neighbouring cells. At their midpoint the mean of two
      // independent slopes has variance (1/4+1/4) sigma squared.
      float angular=2.*(i==0?.122:i==1?.036:.08781)*min(1.,.70710678+sampleWidth/stepSize);
      float spread=height*(angular+.5*${slopeRange}*min(sampleBed.r,sampleBed.g));
      float radius=${Math.tan(SUN_RADIUS).toFixed(8)}*(1.+bankRise*bankRise);
      float blur=sqrt(radius*radius+spread*spread);
      float hidden=occludedBed(horizon-bankRise,blur)*smoothstep(0.,blur,horizon)*resolved;
      if(i==0)pitCover=hidden;
      if(hidden>0.){
       // The far wall fills half the projected annulus. Its cosine
       // with the incident beam follows the local secant incline.
       float tilt=max(0.,-slope.x*height);
       float facing=min(${Math.tan(SOIL.phi)},2.*horizon+tilt);
       rimReturn=max(rimReturn,hidden*wallLight(bankRise,facing,horizon+tilt));
      }
      grainShadow=max(grainShadow,hidden);
     }
     // The vertical span of the solar shadow map excludes the upper
     // terraces. Intersect the direct beam with the nearest support in
     // the row, using the local tangent and the angular solar radius.
     vec2 row=vWorld.xy-vec2(${plan.towers[0].x}.,${plan.towers[0].y}.);
     vec2 post=round(row/vec2(60.,400.));
     if(post.x<=0.&&post.x>=-99.&&post.y>=0.&&post.y<=6.&&post.y*100.-post.x<${plan.towers.length}.){
      vec2 base=row-post*vec2(60.,400.);
      vec2 ray=base*bedAxes;
      float gap=-ray.x*bankRise;
      float blur=max(.04,.5*fwidth(ray.y)+abs(ray.x)*${Math.tan(SUN_RADIUS).toFixed(8)});
      float mast=gap<1.5?.69:.27;
      if(ray.x<0.&&gap>0.&&gap<34.)grainShadow=max(grainShadow,clamp(.5+(mast-abs(ray.y))/(2.*blur),0.,min(1.,mast/blur)));
      // Grader access along the row, with a cut on each shoulder.
      float shoulder=abs(base.y+.32*sin(.11*vWorld.x));
      float compact=1.-smoothstep(2.6,4.5,shoulder);
      depthLeft*=1.-compact;
      reliefSlope.y-=.12*sign(base.y)*(1.-smoothstep(0.,1.8,abs(shoulder-4.)));
      diffuseColor.rgb=mix(diffuseColor.rgb,diffuse*soilTone*.47,compact);
     }
     // Ejecta in the 15 cm to 2.5 m band. On steep sunward banks
     // the fresh broken face screens some of the powder behind it.
     // Suppress a small feature if even its shadow fits inside a pixel.
     float broken=depthLeft*(1.-.97*graded)*(1.-smoothstep(.047,.22,areaPixel));
     // On steep banks the mobile fines work downhill and leave a
     // coarser layer exposed. Resolve the same spectrum on a longer
     // baseline (17–69 cm) and integrate its actual solar horizon.
     float incline=length(bankNormal.xy);
     // Fines are retained on the shallow plain. Between half the
     // repose angle and full repose, more of the coarse talus shows
     // through. A 12 degree slope is not a fully exposed scarp.
     float scree=depthLeft*(1.-graded)*smoothstep(${Math.sin(.5*SOIL.phi)},${Math.sin(SOIL.phi)},incline);
     if(scree>0.){
      // Angular scree: the 95th percentile of the sampled gradient
      // (0.353) reaches the soil's 35 degree repose angle on steep
      // banks. Limit even the newly exposed cuts to that angle.
      float height=mix(.42,${(Math.tan(SOIL.phi)/.353).toFixed(5)},smoothstep(.10,.36,incline));
      float coverage=scree*(.64+.31*patchiness);
      float unresolved=smoothstep(60.,96.,range)*smoothstep(.046,.14,areaPixel);
      float shade=0.;
      if(unresolved<1.){
       // Small adjoining fans shear the visible bedding by up to 34°
       // in opposing directions, leaving the long slopes unchanged.
       vec2 fans=downSun+.21*sin(3.17*downSun.yx+regions)+.13*cos(2.82*downSun+.5*regions);
       vec2 texel=vec2(16.,${shadows+16}.)+${cells}.*fract(fans/${cells*.086});
       float mip=clamp(log2(areaPixel/.086),0.,4.);
       vec4 talus=textureLod(earlyBed,texel/layoutSize,mip);
       vec2 grade=vec2(talus.r-talus.g,(talus.a*255.-128.)/127.)*${slopeRange};
       float horizon=min(${Math.tan(SOIL.phi)},talus.b*${horizonRange}*height);
       float spread=.096+.053*min(1.,sampleWidth/.086);
       shade=occludedBed(horizon-bankRise,spread);
       float facing=horizon+max(0.,-grade.x*height);
       rimReturn=max(rimReturn,coverage*shade*wallLight(bankRise,facing,facing)*(1.-unresolved));
       reliefSlope+=bedAxes*grade*(coverage*height*(1.-unresolved));
      }
      if(unresolved>0.){
       // Sub-pixel clods still intercept their share of the beam.
       // Average visibility, not the horizon before a binary test.
       float tangent=clamp(bankRise/(${horizonRange}*height),0.,1.);
       vec2 texel=vec2(.5+255.*tangent,${ny+7.5});
       shade=mix(shade,textureLod(earlyBed,texel/layoutSize,0.).r,unresolved);
      }
      grainShadow=max(grainShadow,shade*coverage);
     }
     float ungraded=intactBed(vWorld.xy);
     float crossRoad=station>0.?abs(sideOffset):8.;
     float clearedEdge=smoothstep(3.28,3.73,crossRoad);
     float groundBand=ungraded*(1.-fade)*(1.-graded)*(1.-wear)*(1.-tr)
       *(1.-smoothstep(.23,.74,areaPixel))*(1.-smoothstep(116.,193.,range));
     if(broken>0.){
      vec2 facets=downSun+.34*sin(1.83*downSun.yx+regions);
      vec2 texel=vec2(16.,${bowls+16}.)+${cells}.*fract(facets/${cells*.046});
      float mip=clamp(log2(areaPixel/.046),0.,4.);
      vec4 scar=textureLod(earlyBed,texel/layoutSize,mip);
      vec2 grade=(scar.ra*255.-128.)*(${slopeRange}/127.);
      // As for a worn hollow in the small-grain bed, the powder
      // fills 70% of an old cut. Exposed talus remains steep.
      float exposedLip=mix(.30,.93,groundBand*clearedEdge*smoothstep(.09,.19,incline));
      // Loose cover drains from the steeper parts of the ridge.
      // Bare hollows retain the original profile up to full depth.
      float stripped=groundBand*clearedEdge*smoothstep(.17,.26,incline);
      float amount=broken*mix(mix(exposedLip*(.62+.38*patchiness),1.,stripped),${(Math.tan(SOIL.phi)/.353).toFixed(5)},scree);
      float horizon=scar.b*${horizonRange}*amount;
      // The two independent upper layers sit on the broad scar.
      // Add their angular variances before integrating the penumbra.
      vec2 sigma=depthLeft*vec2(.122*.42,.08781*.54*handoff);
      float spread=sqrt(.00465*.00465+dot(sigma,sigma));
      float exposed=smoothstep(0.,spread,horizon);
      float shade=occludedBed(horizon-bankRise,spread);
      float opposite=scar.g*${horizonRange}*amount;
      float away=max(0.,-grade.x*amount);
      // In a parabolic hollow the rim derivative is twice the floor
      // secant. Cap the slumped wall at the angle of repose.
      float facing=min(${Math.tan(SOIL.phi)},2.*opposite+away);
      rimReturn=max(rimReturn,shade*exposed*wallLight(bankRise,facing,opposite+away));
      grainShadow=max(grainShadow,broken*shade*exposed*(1.-.3*smoothstep(.005,.09,areaPixel)));
      reliefSlope+=bedAxes*grade*amount;
     }
     if(groundBand>0.&&crossRoad>3.28){
      // A discontinuous windrow outside the last 3.28 m blade pass.
      // Evaluate the gradient of the shallow pushed, slumped shoulder.
      if(crossRoad<5.2){
       float load=.5+.28*sin(.76*station+sign(sideOffset))+.22*cos(2.15*station+regions.y);
       float edge=crossRoad-3.95-.17*sin(.42*station)-.11*(fine-.58);
       float arm=clamp(edge/.47,-1.,1.);
       float high=(.018+.055*load)*groundBand*(1.-smoothstep(.18,.67,crossPixel));
       vec2 pile=vec2(16.,${rolls+16}.)+${cells}.*fract(downSun/9.6);
       vec4 loose=textureLod(earlyBed,pile/layoutSize,clamp(log2(areaPixel/.025),0.,4.));
       float rim=high*(1.-arm*arm)/.073;
       reliefSlope+=sign(sideOffset)*trailAxis*(4.*arm*(1.-arm*arm)*high/.47)
        +bedAxes*(loose.ra*255.-128.)*(rim*${horizonRange}/127.);
       float rise=loose.b*${horizonRange};
       grainShadow=max(grainShadow,rim*occludedBed(rise-bankRise,.08781)*smoothstep(0.,.08781,rise));
      }
      mat2 jac;
      vec2 sampleXY=ridgeFrame(-vWorld.xy*bedAxes,jac);
      vec2 d=.25*jac*rakeAxis;
      float lod=clamp(log2(max(areaPixel,.3*longAxis)/${ejectaStep}),0.,4.);
      vec2 a=ridgeUV(sampleXY+d),b=ridgeUV(sampleXY-d);
      vec2 farShift=vec2(0.,${remote-ejecta}./${h}.);
      float remote=smoothstep(48.,60.,range);
      vec4 bed=vec4(0.);
      if(remote<1.)bed=.5*(textureLod(earlyBed,a,lod)+textureLod(earlyBed,b,lod));
      if(remote>0.)bed=mix(bed,.5*(textureLod(earlyBed,a+farShift,lod)+textureLod(earlyBed,b+farShift,lod)),remote);
      float fraction=groundBand*clearedEdge;
      // On gentler grades fine material covers a larger part of
      // the fractured roof. The same burial lowers the skyline.
      float exposed=roofExposure(incline);
      vec2 slope=(bed.ra*255.-128.)*(exposed*${horizonRange}/127.)*jac;
      reliefSlope+=bedAxes*slope*fraction;
      // Freshly broken highland rock shows through fine regolith
      // on steep facets. The original solar BRDF handles incidence.
      vec2 cover=ridgeCover(bed,jac[0].x*exposed,bankRise);
      float chip=smoothstep(.025,.125,length(slope));
      // For a short shadow resolve the sun-facing break. A low
      // mound of powder exposes just the fine fraction. Use signed
      // facets of the cut and its existing small-scale roughness.
      float cut=slope.x+.15*abs(slope.y)+.19*(rock-.58);
      float breakAngle=clamp(bankRise,.05,.204);
      float facet=smoothstep(.27*breakAngle+.005,breakAngle,cut);
      chip*=mix(1.,.23+.77*facet,shortShadow(bankRise));
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.167,.165,.161),vec3(.345,.343,.337),remote),fraction*chip);
      grainShadow=max(grainShadow,fraction*cover.y);
      float away=max(0.,-slope.x);
      float lit=min(cover.x+away,max(0.,2.*bankRise));
      // A finite face seen one radius away spans 2 atan(1) in
      // azimuth, half the opposing half-plane assumed by wallLight.
      rimReturn=max(rimReturn,.5*fraction*cover.y*wallLight(bankRise,min(.70,2.*lit),lit));
     }
     // Resolve the disturbed bed below the fine dressing. Grading
     // removes the loose fragments but leaves the compacted substrate.
     // The tyre centre compresses this layer to the residual rut depth.
     // At a shallow viewing angle retain the cross-track detail,
     // but average the light intercepted along the longer axis.
     float rollWidth=max(areaPixel,.60*sampleWidth);
     float deposits=max((1.-fade)*(1.-smoothstep(.014,.065,rollWidth)),churn*(1.-smoothstep(.068,.17,rollWidth)));
     if(deposits>0.){
      float pressure=max(max(channel,tr),.58*history.z);
      float substrate=sqrt(1.-${finesVariance.toFixed(6)}*depthLeft*depthLeft);
      float left=substrate*mix(1.,${(roadDust/.03).toFixed(6)},pressure)*(1.-.33*footTraffic);
      left=mix(left,1.,churn);
      // The grader compacts the exposed shoulders too. Loose ridges
      // between the wheel bands do not stand as high as intact talus.
      left*=1.-.28*graded*(1.-pressure)*smoothstep(.005,.025,rollWidth);
      vec2 texel=vec2(16.,${rolls+16}.)+${cells}.*fract(downSun/${cells*rollStep});
      float lod=clamp(log2(rollWidth/${rollStep}),0.,4.);
      vec4 mound;
      if(sampleWidth>areaPixel){
       vec2 halfStep=clamp(rakeAxis*(.25/${rollStep}),vec2(-12.),vec2(12.));
       mound=.5*(textureLod(earlyBed,(texel+halfStep)/layoutSize,lod)+textureLod(earlyBed,(texel-halfStep)/layoutSize,lod));
      }else mound=textureLod(earlyBed,texel/layoutSize,lod);
      vec2 slope=(mound.ra*255.-128.)*(${horizonRange}/127.*left);
      reliefSlope+=bedAxes*slope*deposits;
      // Fit the tangent of the incident and opposite ridges from
      // the same height tile. Integrate over the unresolved grain
      // gradient and the Sun's disc, including the beam seen by the
      // opposite wall. A vehicle or bank can mask both at once.
      float nearRim=mound.b*${horizonRange}*left;
      float opposite=mound.g*${horizonRange}*left;
      float spread=length(vec2(.00465,.08781*left));
      float shade=occludedBed(nearRim-bankRise,spread)*smoothstep(0.,spread,nearRim);
      float away=max(0.,-slope.x);
      float grade=min(${Math.tan(SOIL.phi)},2.*opposite);
      // Equidistant rims lie on either side of the receiver.
      // The ray from one crest to the other climbs two radii.
      float lit=1.-occludedBed(nearRim-2.*bankRise-opposite,spread);
      rimReturn=max(rimReturn,deposits*shade*lit*wallLight(bankRise,grade,opposite+away));
      grainShadow=max(grainShadow,deposits*shade);
     }
     // A scar cut across the surveyed tangent has a broken skyline
     // even inside a single triangle. Carry the slope at the scale of
     // a weathered lip to the solar terminator. No light can pass a
     // blocker in either of the actual solar projections.
     if(abs(bankRise)<.10&&areaPixel>.012&&areaPixel<.35&&max(channel,tr)<1.&&fade<1.){
      vec2 rimUV=vec2(16.,${bowls+16}.)+${cells}.*fract(downSun/${cells*.046});
      vec4 rim=textureLod(earlyBed,rimUV/layoutSize,clamp(log2(areaPixel/.046),0.,4.));
      float grade=(rim.r*255.-128.)*(${slopeRange}/127.);
      float arc=dot(reliefSlope,sunDir);
      wornRim=clamp(.22*arc+.14*grade,-.016,.016)*(1.-fade)*(1.-max(channel,tr))
        *(1.-smoothstep(.05,.10,abs(bankRise)))*smoothstep(.012,.042,areaPixel)*(1.-smoothstep(.12,.35,areaPixel));
     }
     float settled=depthLeft*(1.-graded)*smoothstep(72.,192.,range);
     if(settled>0.){
      vec2 d=downSun+3.7*sin(regions.yx*.82)+1.48*cos(regions*2.);
      vec2 texel=vec2(16.,${ledges+16}.)+${cells}.*fract(d/${cells*ledgeStep});
      float mip=clamp(log2(areaPixel/${ledgeStep}),0.,4.);
      vec4 impact=textureLod(earlyBed,texel/layoutSize,mip);
      vec2 grade=vec2(impact.r-impact.g,(impact.a*255.-128.)/127.)*${slopeRange};
      float horizon=impact.b*${horizonRange}*settled;
      float radius=${Math.tan(SUN_RADIUS).toFixed(8)}*(1.+bankRise*bankRise);
      float penumbra=radius+min(.095,.35*fwidth(horizon));
      float resolved=1.-smoothstep(1.,4.,mip);
      float hidden=smoothstep(-penumbra,penumbra,horizon-bankRise)*smoothstep(0.,penumbra,horizon);
      grainShadow=max(grainShadow,hidden*resolved);
      reliefSlope+=bedAxes*grade*(settled*resolved);
     }
     // A resolved sunward fracture sees the beam at its own angle.
     // The optical grains in a distant pixel share one projected area.
     if(bootShade>0.){
      grainShadow=max(grainShadow,bootShade);
      // The opposite, sun-facing wall reflects into the cut. Only
      // the part above the shadow of the near lip sees direct sun.
      float lit=min(bootView,max(0.,2.*bankRise));
      rimReturn=max(rimReturn,bootShade*wallLight(bankRise,${Math.tan(SOIL.phi)},lit+max(0.,-dot(boots.xy,sunDir))));
     }
     resolvedFace=smoothstep(.022,.12,dot(reliefSlope+boots.xy,sunDir))*(1.-smoothstep(.04,.17,sampleWidth));
     // The same grazing-angle attenuation in both sampling modes.
     float grazingEye=normalize(cameraPosition-vWorld).z;
     diffuseColor.rgb*=1.-.083*(1.-fade)*(1.-smoothstep(.15,.55,grazingEye));
    #endif
   `}
}

// A warp of the large banks alone leaves the small soil patches on a
// visible lattice from above. Blend a second view of the same samples,
// rotated 60 degrees and 1.62 times larger. Its slope is transformed
// back to the first frame. Neither set of coordinates follows the eye.
function broadRelief(source){
 return `
  #define WHEEL_TRAIL
  #define NORMAL_ALBEDO
  float resolvedFace=0.;
  float wornRim=0.;
  // The derivative of the same integrated grain incidence used for
  // direct light gives the projected fraction behind the horizon.
  float occludedBed(float delta,float spread){
   return .5+.5*delta*inversesqrt(delta*delta+spread*spread);
  }
  float wallLight(float rise,float grade,float horizon){
   float mu=clamp((rise+grade)*inversesqrt((1.+rise*rise)*(1.+grade*grade)),0.,1.);
   return .12*mu*.5*horizon*horizon/(1.+horizon*horizon);
  }
  vec2 irregularBed(vec2 p){
   vec2 a=mat2(.779,1.607,-1.453,.569)*p;
   return p+.181*sin(a)+.082*cos(1.962*a.yx+.45*a);
  }
  const mat2 bedRotation=mat2(.5,.8660254,-.8660254,.5);
  vec2 secondBed(vec2 uv){
   return irregularBed(.618034*bedRotation*uv+vec2(.531,.217));
  }
  vec4 blendBed(vec4 primary,vec4 other,float weight){
   other.gb=(other.gb-.5)*bedRotation+.5;
   return mix(primary,other,weight);
  }
 `+source
  // Coarse visible slopes share less of a pixel with the surrounding
  // flat soil than the fine optical grains do. Retain their direction
  // up to the width at which the larger clods become unresolved.
  .replace('float grainNL=.5*(rise+',`
   #ifdef BROAD_BANKS
    rise=mix(rise,dot(geometryNormal,directLight.direction),mix(.58,1.,resolvedFace));
   #endif
   $&`)
  .replace('vec4 sampledDiffuseColor=readGround(map,vMapUv);',`
   float surveyBlend=smoothstep(40.,142.,length(cameraPosition-vWorld));
   vec2 regions=mat2(.041,.024,-.026,.071)*vWorld.xy;
   float bedMix=surveyBlend*(.5+.134*sin(regions.x)+.119*cos(regions.y));
   vec2 bedUV=irregularBed(vMapUv);
   vec4 sampledDiffuseColor=mix(readGround(map,bedUV),readGround(map,secondBed(vMapUv)),bedMix);
  `)
  .replace('readGround(map,vMapUv*9.7+.37)','readGround(map,bedUV*9.7+.37)')
  .replaceAll('readGround(normalMap,vNormalMapUv','readGround(normalMap,irregularBed(vNormalMapUv)')
  // At grazing incidence an unresolved patch cannot intercept more
  // sunlight than its projected envelope. One illuminated microfacet
  // screens its neighbours. Otherwise every lit grain inside a lamp's
  // shadow can receive an entire patch's worth of direct sunlight.
  .replace('float disk=smoothstep(-.012,.012,plain)*',`
   float radius=.012;
   #ifdef BROAD_BANKS
    plain+=wornRim;
    float projected=max(0.,plain)+.00465;
    grainNL=mix(min(grainNL,projected),grainNL,max(resolvedFace,smoothstep(.025,.093,plain)));
    // At a rim the tangent itself obscures the disc. A bank with
    // ample depth below the lip sees a sharp terminator, broadened
    // only by the finite solar radius and the receiving pixel.
    radius=mix(radius,${Math.tan(SUN_RADIUS).toFixed(8)}+.5*fwidth(plain),.49);
   #endif
   float disk=smoothstep(-radius,radius,plain)*`)
  .replace('float lod=max(0.,log2(width*80.));',`
   // Integrate the relief and horizon before testing visibility. Even
   // a shallow sun then sees the mean slope instead of isolated holes.
   float opticalWidth=width;
   #ifdef BROAD_BANKS
    opticalWidth=mix(width,max(width,.54*sampleWidth)*2.25,1.-grains);
   #endif
   float lod=max(0.,log2(opticalWidth*80.));`)
  .replace('imprint(p,tr,width,uSunSoil.xyz','imprint(p,tr,max(width,.5*lanePair*pitch),uSunSoil.xyz')
  // On a compacted bed only the fine fraction survives. The spread
  // of its local horizon reaches the receiver over the ray length.
  .replace('(.00465*r+.00018+.075*width)','(r*(wide?.08781*.54:.00465)+.00018+.075*width)')
  // The broad, nearly flat footprint carries the full bar. Along
  // its edge the contact patch tapers through a half-pressure band.
  // Integrate both relief and visibility over that fraction.
  .replace('return vec4(fade*vec3(slope,tone),1.-fade*smoothstep(-1.,1.,q));',`
   if(wide)fade*=smoothstep(.5*smoothstep(0.,1.53,1.05),smoothstep(0.,1.53,1.05),pressure);
   $&`)
  .replace('tg*.018','tg*mix(.018,.005,lanePair)')
  .replace('vec2 q=turn*(p+.24*loose*coarse)/25.6+.21;', 'vec2 q=irregularBed(turn*(p+.24*loose*coarse)/25.6+.21);')
  .replaceAll(/(turn|across)\*p\/(187\.|1271\.)/g,'irregularBed($1*p/$2)')
  .replace('1.87*hill.a+2.11*scarp.a+1.9*scarp.r','1.09*hill.a+1.18*scarp.a+.86*scarp.r')
  // The ordinary and photographic shaders have different relief maps.
  // Explicit mip selection is safe in the distance-dependent branches.
  .replace('vec4 reg=textureLod(uRelief,uv,lod);',`$&
   if(bedMix>0.)reg=blendBed(reg,textureLod(uRelief,secondBed(uv),max(0.,lod-.694)),bedMix);
  `)
  .replace('vec2 bedding=(hill.gb-.5)*across;',`
   if(bedMix>0.){
    hill=blendBed(hill,textureLod(uRelief,secondBed(across*p/187.),max(0.,lod-4.244)),bedMix);
    scar=blendBed(scar,textureLod(uRelief,secondBed(across*across*p/1271.),max(0.,lod-7.004)),bedMix);
   }
   $&`)
  .replace('vec4 dust=tapSoil(dustUV,5.,micro)-.5;',`$&
   if(bedMix>0.){
    reg=blendBed(reg+.5,tapSoil(secondBed(uv),0.,max(0.,lod-.694)),bedMix)-.5;
    dust=blendBed(dust+.5,tapSoil(secondBed(dustUV),5.,max(0.,micro-.694)),bedMix)-.5;
   }
  `)
  .replace('float visible=cover*mix',`
   if(bedMix>0.)cover=mix(cover,sunlit(secondBed(uv),0.,max(0.,lod+1.23*shallow-.694),rise,bedRotation*uSunSoil.xy),bedMix);
   $&`)
  .replace('float farMix=smoothstep(.007,.19,width);',`
   if(bedMix>0.){
    a=blendBed(a+.5,tapSoil(secondBed(vec2(-q.x,q.y)),0.,max(0.,lod-1.694)),bedMix)-.5;
    b=blendBed(b+.5,tapSoil(secondBed(turn*q*.5+.47),0.,max(0.,lod-2.694)),bedMix)-.5;
    c=blendBed(c+.5,tapSoil(secondBed(turn*turn*vec2(q.x,-q.y)*.25+.71),0.,max(0.,lod-3.694)),bedMix)-.5;
   }
   $&`)
  .replace('float crumb=smoothstep',`
   if(bedMix>0.)sand=blendBed(sand+.5,tapSoil(secondBed(turn*dustUV*.36+.57),5.,max(0.,micro-2.164)),bedMix)-.5;
   $&`)
  .replace('vec2 rock=(hill.gb*turn+scarp.gb*turn*turn);',`
   if(bedMix>0.){
    hill=blendBed(hill+.5,tapSoil(secondBed(turn*p/187.),0.,max(0.,lod-4.564)),bedMix)-.5;
    scarp=blendBed(scarp+.5,tapSoil(secondBed(turn*turn*p/1271.),0.,max(0.,lod-7.324)),bedMix)-.5;
   }
   $&`)
}

// A sparse continuation of the larger fractures on the two ridges
// between the solar rows. Keep the landing zones, tower feet, roads
// and rail clear. Only the foot elevation changes with the ring mesh.
function ridgeRocks(plan){
 const list=[]
 let seed=62843,mesh,parts,offsets
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 for(const t of plan.towers){
  if(t.row>1||t.x<plan.lander.x+120)continue
  for(let j=0;j<11;j++){
   const a=t.x+60*rand()-30,b=t.y+13+374*rand()
   const size=1.1+2.8*rand()**3
   for(let i=0;i<5;i++){
    const x=a+(rand()-.5)*6*size,y=b+(rand()-.5)*5*size
    if(Math.abs(x-plan.driver.x)<9||Math.abs(y-t.y-200)>191||cleared(x,y))continue
    const d=i?size*(.27+.44*rand()):size
    list.push({x,y,z:futureGround(x,y),d,trail:true,near:1e4,turn:rand()*6.283,
     shape:Math.floor(24*rand()),long:.48+.49*rand(),flat:.33+.57*rand(),
     lean:rand()-.5,roll:.6*rand()-.3,sunk:.38,tone:rand()})
   }
  }
 }
 return ({support,terrain,stoneMaterial})=>{
  if(!mesh){
   const {position,normal,color,bed,parts:indices}=stoneMesh(list)
   offsets=position.slice()
   parts=indices
   const g=new T.BufferGeometry()
   for(const [name,array] of Object.entries({position,normal,color,bed}))
    g.setAttribute(name,new T.BufferAttribute(array,3,name==='bed'))
   mesh=new T.Mesh(g,stoneMaterial)
   mesh.name='ridge-fractures'
   mesh.receiveShadow=mesh.castShadow=true
   terrain.parent.add(mesh)
  }
  const p=mesh.geometry.attributes.position
  for(const r of parts){
   const dz=support(r.x,r.y,r.z)-r.z
   for(let i=r.from;i<r.to;i++)p.setZ(i,offsets[3*i+2]+dz)
  }
  p.needsUpdate=true
  mesh.geometry.boundingSphere=null
 }
}

// Rasterise distance to the surveyed centreline, never a floating road
// ribbon. Both the track map and the sunlight see the original soil mesh.
export function firedRoad(terrain,plan,sun,sheets,levels){
 const ridge=ridgeRocks(plan)
 const survey=bankHorizon(sun),mask=new Uint8Array(horizonSize*horizonSize)
 const horizon=new T.DataTexture(mask,horizonSize,horizonSize,T.RedFormat)
 horizon.magFilter=horizon.minFilter=T.LinearFilter
 let lastX,lastY
 const {width,swath}=plan.road
 const early=wornSurface(plan,levels)
 const roads=plan.roads.filter(line=>line!==plan.route)
 const all=roads.flat(),xs=all.map(q=>q.x),ys=all.map(q=>q.y)
 const x=Math.floor(Math.min(...xs))-12,y=Math.floor(Math.min(...ys))-12
 const w=Math.ceil(Math.max(...xs,860))-x+12,h=Math.ceil(Math.max(...ys))-y+12
 const data=new Uint8Array(w*h).fill(255)
 for(const line of roads)for(let i=1;i<line.length;i++){
  const a=line[i-1],b=line[i]
  const dx=b.x-a.x,dy=b.y-a.y,len=dx*dx+dy*dy
  for(let j=Math.floor(Math.min(a.y,b.y))-7;j<=Math.max(a.y,b.y)+7;j++)
   for(let k=Math.floor(Math.min(a.x,b.x))-7;k<=Math.max(a.x,b.x)+7;k++){
    const u=k-a.x,v=j-a.y,t=Math.min(1,Math.max(0,(u*dx+v*dy)/len))
    const d=Math.sqrt((u-dx*t)**2+(v-dy*t)**2),m=k-x+(j-y)*w
    data[m]=Math.min(data[m],Math.round(d*32))
   }
 }
 const layout=new Uint8Array(2*w*h)
 for(let i=0;i<data.length;i++)layout[i*2]=data[i]
 for(const lamp of plan.lamps)for(let v=-20;v<=20;v++)for(let u=-20;u<=20;u++){
  const i=2*(lamp.x+(lamp.aimX||0)+u-x+(lamp.y+(lamp.aimY||0)+v-y)*w)+1
  const level=poolWeight(Math.hypot(u,v),lamp.aimY)*(lamp.watts/30000)
  layout[i]=Math.min(255,layout[i]+Math.round(160*level))
 }
 servicePools(plan,x,y,w,h,1,(i,power)=>{
  layout[2*i+1]=Math.min(255,layout[2*i+1]+power)
 })
 const active=plan.pads[plan.lander.pad],bank=landingFlood(active)
 for(let v=-bank.reach;v<=bank.reach;v++)for(let u=-bank.reach;u<=bank.reach;u++){
  const sample=bank.sample(u,v)
  if(sample)layout[2*(active.x+u-x+(active.y+v-y)*w)+1]=sample
 }
 const map=new T.DataTexture(layout,w,h,T.RGFormat)

 map.minFilter=map.magFilter=T.LinearFilter
 map.needsUpdate=true
 const material=terrain.material,apply=material.onBeforeCompile
 const plume=material.userData.plume={value:new T.Vector4(9,0,0,0)}
 const pods=material.userData.pods={value:[new T.Vector3(),new T.Vector3()]}
 material.customProgramCacheKey=()=>'fired-road'
 material.onBeforeCompile=shader=>{
  apply(shader)
  sheets.bind(shader)
  shader.uniforms.routeBed={value:map}
  shader.uniforms.earlyBed={value:early.texture}
  shader.uniforms.plume=plume
  shader.uniforms.pods=pods
  shader.uniforms.bankHorizon={value:horizon}
  shader.uniforms.bankOrigin=shader.uniforms.uOrigin
  shader.vertexShader=`
   uniform sampler2D earlyBed;
   varying vec3 reflectedSolar;
   #ifdef BROAD_BANKS
    uniform sampler2D bankHorizon;
    uniform vec2 bankOrigin;
    varying float bankDisc;
   #endif
  `+shader.vertexShader.replace('#include <fog_vertex>',`$&
   ${early.lighting}
   #ifdef BROAD_BANKS
    vec2 slopeXY=vWorld.xy-bankOrigin;
    float border=max(abs(slopeXY.x),abs(slopeXY.y));
    bankDisc=1.;
    if(border<16.){
     vec2 uv=.5+vec2(2.,-2.)*slopeXY/${horizonSize}.;
     bankDisc=mix(textureLod(bankHorizon,uv,0.).r,1.,smoothstep(13.,16.,border));
    }
   #endif`)
  shader.fragmentShader=panelLight+`
   varying vec3 reflectedSolar;
   #ifdef BROAD_BANKS
    varying float bankDisc;
   #endif
   uniform vec4 plume; uniform vec3 pods[2]; uniform sampler2D routeBed,earlyBed;
   ${early.soles}
   ${early.ridge}
  `+broadRelief(shader.fragmentShader)
   .replace('bool paved=false;',`
    bool paved=false;
    vec2 chain=(vWorld.xy-vec2(${x-.5},${y-.5}))/vec2(${w}.,${h}.);
    vec2 lanes=texture2D(routeBed,chain).rg;
    float fieldPower=lanes.g;
    float dist=lanes.r*7.96875;
    float rock=texture2D(map,vWorld.xy*.054).r;
    float pitch=max(.01,length(fwidth(vWorld.xy)));
    float margin=min(1.31,.13+.39*pitch);
    float fade=1.-smoothstep(${width/2}-margin,${width/2}+margin,dist+.46*(rock-.58));
    float joint=1.-smoothstep(.009,.045+pitch,abs(dist-${swath/2}.-.03*(fine-.58)));
    float verge=smoothstep(3.76,4.16,dist);
    float lane=mix(.58,.95,smoothstep(0.,.32,abs(dist-1.08)));
    float tone=mix(.45,.78,rock)*(.6+.52*fine)*(1.-.69*joint/(1.+pitch*8.));
    diffuseColor.rgb*=mix(1.,tone*lane+.18*verge,fade);
    ${landingSurface(plan)}
    ${early.shader}
   `).replace('#include <aomap_fragment>',`$&
    vec3 diffuseReturn=reflectedSolar;
    ${early.spill}
    reflectedLight.indirectDiffuse+=material.diffuseColor*diffuseReturn;
    vec3 displayPoint=vWorld-vec3(${plan.stop.x+timetable.x},${plan.stop.y+timetable.y},${plan.stop.z+timetable.z});
    if(dot(displayPoint,displayPoint)<196.){
     vec3 blue=panelLight(displayPoint,vec3(0.,0.,1.),vec3(0.),vec3(${Math.cos(timetable.yaw)},${Math.sin(timetable.yaw)},0.),4.8,vec3(387.,528.,568.));
     reflectedLight.indirectDiffuse+=material.diffuseColor*blue*RECIPROCAL_PI*(1.-smoothstep(64.,196.,dot(displayPoint,displayPoint)));
    }
    ${markerPools(active)}
    if(apronPower>0.){
     // Local loss of the surrounding lights beneath either deck.
     vec2 deck=vec2(${(plan.lander.x-active.x).toFixed(2)},${(plan.lander.y-active.y).toFixed(2)});
     vec2 parked=apronXY-deck;
     vec2 arriving=apronXY;
     float gap=max(0.,(plume.x-9.)/.39);
     vec2 hull=max(vec2(length(parked),length(arriving))-4.21,0.);
     vec2 shadow=.74/(1.+(hull*hull+vec2(0.,gap*gap))*.18);
     // The shoes are 816 mm in radius at contact. At grazing angles
     // their upturned rims also cut off light from distant towers.
     vec2 foot=vec2(${FEET[0][0].toFixed(5)});
     vec2 edge=vec2(length(abs(parked)-foot),length(abs(arriving)-foot));
     vec2 shade=1.-smoothstep(vec2(.816),vec2(1.43),edge+vec2(0.,gap));
     vec2 openSky=(1.-shadow)*(1.-shade);
     float access=openSky.x*openSky.y;
     // The six-wheel platform interrupts the apron beams below the
     // battery tray. The nearest axle is one of three at 1.64 m pitch.
     vec2 cart=abs(parked-vec2(0.,plume.z));
     vec2 bedGap=max(cart-vec2(1.09,2.37),0.);
     vec2 tyre=vec2(max(0.,abs(cart.x-1.32)-.21),min(cart.y,abs(cart.y-1.64)));
     access*=1.-.79/(1.+dot(bedGap,bedGap));
     access*=smoothstep(.05,.64,length(tyre));
     // Approximate each softened cargo footprint with the same
     // rounded corners as the pod shell. The blocked fraction falls
     // with the projected solid angle as the crane raises its load.
     for(int i=0;i<2;i++){
      vec2 d1=max(abs(parked-pods[i].xy)-vec2(.93,1.83),0.);
      vec2 d2=max(abs(arriving-pods[i].xy)-vec2(.93,1.83),0.);
      vec2 h=vec2(pods[i].z)+vec2(0.,plume.w);
      vec2 falloff=max(vec2(0.),vec2(length(d1),length(d2))-.4);
      vec2 blocked=1./(1.+.26*h*h+3.*falloff*falloff);
      access*=(1.-blocked.x)*(1.-blocked.y);
     }
     // Exhaust removes fines from the vitrified centre. At the edge
     // more of the surface retains the granular phase law of the road.
     float rough=2./(1.+abs(dot(normalize(vNormal),normalize(vViewPosition))));
     float cover=.14+.68*smoothstep(8.,35.,rSite);
     reflectedLight.directDiffuse+=vec3(.995,1.,1.008)*material.diffuseColor*
      (access*apronPower*mix(1.,rough,cover));
     float beam=1.+dot(apronXY,apronXY)/(plume.x*plume.x);
     reflectedLight.directDiffuse+=vec3(1.,.93,.82)*material.diffuseColor*
      (${(SENSOR/Math.PI).toFixed(4)}*plume.y*apron)/(beam*beam);
    }`).replaceAll('1.-.53*tr','(1.-.53*max(tr,compacted))')
    .replace('tone*(.5+.55*loose)','tone*(.5+.55*loose)*(1.-.61*channel)*mix(.5,1.,surveyBlend)')
    .replace('mapN=normalize(vec3(reliefFade',`grit.xy*=1.-.63*fade;
    float patina=1.-.82*tr;
    grit.xy*=1.-.44*compacted*patina;
    grit.xy*=1.-.89*smoothBed;
    grit.xy+=rutNormal*(patina/.34);
    soilReturn=mix(soilReturn,1.,.47*wear*patina);
    reliefFade*=(1.-.57*compacted)*(1.-.17*graded*(1.-tr))*(1.-.69*smoothBed);
    soilReturn=mix(soilReturn,1.,.23*graded*(1.-tr));
    #ifdef BROAD_BANKS
     // Keep the actual boot, tyre and bank gradients. Centimetre
     // relief belongs only to the resolved part of the pixel.
     float granular=mix(.14,1.,grains);
     grit.xy=mix(rutNormal*(patina/.34),grit.xy,max(granular,tr));
     reliefFade*=granular*(1.-.87*channel);
     grit.xy+=boots.xy/.34;
     soilReturn=mix(soilReturn,1.,.37*footTraffic);
     // Residual inclines between survey shots. Warp the 5-30 m crests
     // by longer swells. Opposite slopes redistribute direct light
     // without changing mean soil colour or adding any light in shade.
     vec2 banks=vWorld.xy+2.38*sin(regions.yx*1.71)+1.56*cos(regions*3.19);
     vec3 phase=mat2x3(.123,.516,-1.063,.211,-.296,.604)*banks;
     vec3 crests=cos(phase+vec3(.74,.46,.38)*sin(phase.zxy*.44));
     vec2 rolling=mat3x2(.021,.036,.031,-.018,-.016,.009)*crests;
     float looseBank=(1.-fade)*(1.-.68*compacted)*(1.-.58*tr)*(1.-.87*graded)*(1.-smoothstep(.43,1.8,areaPixel));
     grit.xy+=rolling*(looseBank/.34);
     grit.xy+=reliefSlope/.34;
     #ifdef PHOTO_TILES
      // The same grains as the 1.5 m tile, filtered in world space.
      // Integrate opposing half-pixels along the longer footprint.
      if(nearFines>0.){
       vec2 uv=bedRotation*vWorld.xy/1.5;
       vec2 stepUV=bedRotation*(bedAxes*rakeAxis)*(.25/1.5);
       float lod=max(0.,log2(max(areaPixel,.5*longAxis)*682.667));
       vec4 powder=.5*(tapSoil(uv-stepUV,5.,lod)+tapSoil(uv+stepUV,5.,lod))-.5;
       grit.xy+=nearFines*(powder.gb*bedRotation)*(.6/.34);
       diffuseColor.rgb*=1.+nearFines*powder.a;
      }
     #endif
     soilSun=min(soilSun,min(bankDisc,1.-grainShadow));
    #endif
    mapN=normalize(vec3(reliefFade`)
    .replace('directLight.color=min(directLight.color,directionalLight.color*soilSun);',`
     #ifdef BROAD_BANKS
      // Use the actual beam after the large shadows. Neither the
      // vehicle shadow nor a bank hiding the Sun can charge this rim.
      reflectedLight.indirectDiffuse+=directLight.color*material.diffuseColor*
       (bankDisc*rimReturn*RECIPROCAL_PI);
      ${clodLight}
     #endif
     $&
     if(dustCount>0&&directLight.color.r>0.)directLight.color*=dustTransmission(vWorld);
    `)
 }
 function updateBank(ground){
  const {origin,base}=ground
  const {x,y}=origin.value
  if(x===lastX&&y===lastY)return
  ridge(ground)
  lastX=x;lastY=y
  survey(base,mask)
  horizon.needsUpdate=true
 }
 updateBank.horizon=horizon
 updateBank.early=early
 return updateBank
}
