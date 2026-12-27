import {clamp} from './physics.mjs'
import {ejectaBed,adoptEjecta} from './future-ejecta.mjs'

const ease=x=>clamp(x)**2*(3-2*clamp(x))
// Texture X points down-sun. Stratify the cumulative diameter law to keep
// the sparsely populated upper tail stable on the small periodic sample.
const cells=384,pitch=.018,period=cells*pitch,chipPitch=.0008
const slopeRange=.21,horizonRange=.56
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

export {cells,pitch,period,chipPitch,granuleStep,rollStep,ledgeStep,finesVariance,slopeRange,horizonRange}

// A tightly packed strip can be transferred to the main thread in one
// operation. The survey worker and synchronous fallback run the very same
// arithmetic. Pass the sparse rock lookup back with the optical tiles
// so the geometric stones do not require a second survey.
export function opticalBeds(){
 const w=cells+32
 const data=new Uint8Array(4*w*w*8)
 const cover=hiddenFraction(fragmentShadows(data,w,0,looseBed(),true))
 fragmentShadows(data,w,w,fragmentBed(true),true)
 fragmentShadows(data,w,2*w,impactBed(),true)
 // One of three small impacts survives infill.
 fragmentShadows(data,w,3*w,impactBed(3),'walls')
 fragmentShadows(data,w,4*w,granuleBed(),true)
 fragmentShadows(data,w,5*w,rollingBed(),'rolls')
 const field=ejectaBed()
 fragmentShadows(data,w,6*w,field.hollows,'ejecta')
 fragmentShadows(data,w,7*w,field.z,'ejecta')
 return {data,cover,coarse:field.coarse}
}

export function copyBeds(data,width,start,coverRow,beds=opticalBeds()){
 const stride=(cells+32)*4
 for(let i=0;i<beds.cover.length;i++)data[4*(i+coverRow*width)]=beds.cover[i]
 adoptEjecta(beds.coarse)
 for(let j=0;j<8*(cells+32);j++)
  data.set(beds.data.subarray(j*stride,(j+1)*stride),4*width*(start+j))
}
