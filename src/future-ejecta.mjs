// A field of intermediate-sized impacts, aligned with the solar ray. Units of
// height and the two horizontal axes are texels. Nothing here feeds
// the suspension, the excavated volume or the vehicle's collision map.
export const ejectaStep=.0625
const n=384
const span=n*ejectaStep,bin=span/6
let coarse
const wrap=(i,j)=>(i+n)%n+n*((j+n)%n)
const {sin,cos,PI,min,max,sqrt}=Math
const clamp=a=>min(1,max(0,a))

export function ejectaBed(){
 let seed=39642
 const draw=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 // Truncated cumulative N(>D) = c (D^-p - Dmax^-p) per m².
 // The equilibrium crater fit is 0.0084 r^-2 (Icarus 326, Fig. 2).
 // Its extrapolation below 20 m and the rock density are assumptions.
 function sizes(c,p,lo,hi,place){
  const top=hi**-p,span=lo**-p-top
  const count=Math.round(c*(ejectaStep*n)**2*span)
  return Array.from({length:count},(_,k)=>{
   const d=(top+span*(k+draw())/count)**(-1/p)
   return {...place(d),d,t:draw()*2*PI,aspect:.61+.39*draw()}
  })
 }
 const pits=sizes(.0336,2,.32,3.6,()=>({x:n*draw(),y:n*draw(),fresh:draw()**2}))
 const z=new Float32Array(n*n)
 const fresh=[]
 let total=0
 for(const p of pits){
  const {x,y,d,t,aspect,fresh:f}=p
  const r=.5*d/ejectaStep,c=cos(t)/r,s=sin(t)/r
  // Older hollows are filled with fines. A slump breaks through
  // the lip on one side and spreads the eroded rim across the other.
  const depth=2*r*(.05+.05*f),width=.53-.28*f
  for(let j=Math.ceil(y-1.7*r);j<=y+1.7*r;j++)for(let i=Math.ceil(x-1.7*r);i<=x+1.7*r;i++){
   const a=(i-x)*c+(j-y)*s,b=((j-y)*c-(i-x)*s)/aspect
   if(a*a+b*b>2.89)continue
   const cut=.5+.5*sin(3*a+5*b+t)*cos(4*a-2*b)
   const lobe=.066*sin(12*b+x)*cos(9*a+y)+.026*sin(21*a+x)*cos(23*b+y)
   const q=sqrt(a*a+b*b)*(1+.09*cut+.04*b+lobe)
   const edge=max(0,1-((q-1)/width)**2)
   const lip=(.12+.22*f)*edge*edge*max(0,1-1.6*cut*cut)
   z[wrap(i,j)]+=depth*(lip-max(0,1-q*q)**2*(1+.12*a))
  }
  if(f>.36){
   total+=d*d*f
   fresh.push({...p,area:total})
  }
 }
 // Nearest ejecta sit within a few radii. Weight their source by
 // excavated area and freshness. The remaining debris occurs in
 // sparse packets cast farther along a ray, not a uniform drizzle.
 const packets=Array.from({length:19},()=>({x:n*draw(),y:n*draw()}))
 function scatter(d){
  const pick=total*draw()
  const p=fresh.find(a=>a.area>=pick)
  const local=p.d>=d*2.5&&draw()<.82
  const origin=local?p:packets[Math.floor(draw()*packets.length)]
  const a=draw()*2*PI
  const radius=(local?.5*p.d*(1.02+1.38*draw()**2):.3+4.1*draw())/ejectaStep
  return {x:(origin.x+radius*cos(a)+n)%n,y:(origin.y+radius*sin(a)+n)%n,
   local,h:min(.145,d*(.19+.23*draw()))/ejectaStep}
 }
 const stones=sizes(.018,2.6,.165,.72,scatter)
 // A separate interval retains the original large stones when the
 // small fraction is refined. The shallower splinters between them
 // are more easily buried than the blocks projecting above the fines.
 stones.push(...sizes(.018,2.6,.10,.165,scatter))
 const blocks=new Float32Array(n*n)
 for(const {x,y,d,t,aspect,h} of stones){
  const r=.5*d/ejectaStep,c=cos(t)/r,s=sin(t)/r
  // Oblique roof and intersecting fractures. Sink the foot into
  // the adjacent soil and keep only the top of overlapping clasts.
  for(let j=Math.ceil(y-1.5*r);j<=y+1.5*r;j++)for(let i=Math.ceil(x-1.5*r);i<=x+1.5*r;i++){
   const a=(i-x)*c+(j-y)*s,b=((j-y)*c-(i-x)*s)/aspect
   const edge=max(a,-a-.1*b,b,-b,.74*a-.8*b,-.63*a+.77*b,.8*b+.58*a)
   const k=wrap(i,j)
   const loose=d<.165?.67:1
   blocks[k]=max(blocks[k],h*loose*min(.78+.17*a-.23*b,2.3*(1-edge),1))
  }
 }
 const hollows=z.slice()
 for(let i=0;i<z.length;i++)z[i]+=blocks[i]
 if(!coarse){
  coarse=Array.from({length:36},()=>[])
  for(const p of stones)if(p.d>=.25){
   // The optical tile has a half-texel offset at the sample centre.
   const u=(p.x+.5)*ejectaStep%span,v=(p.y+.5)*ejectaStep%span
   coarse[Math.floor(u/bin)+6*Math.floor(v/bin)].push({...p,u,v})
  }
 }
 return {z,hollows,pits,stones,coarse}
}

// The survey can build the lookup alongside the two height rasters.
// Cloning the bins preserves insertion order and double precision.
export function adoptEjecta(bins){
 coarse??=bins
}

// Invert ridgeFrame on each monotone axis. The transform is a row
// shear in the solar frame, so the lee of a real rock still points
// along the shadow in its distant representation.
function axis(q,a,k){
 let f=q
 for(let i=0;i<3;i++)f+=(q-f-a*sin(k*f))/(1+a*k*cos(k*f))
 return f
}
const index=i=>(i%6+6)%6
export function ejectaStones(sun,x,y,radius=60){
 if(!coarse)ejectaBed()
 const norm=Math.hypot(sun.x,sun.y),ux=-sun.x/norm,uy=-sun.y/norm
 const a=x*ux+y*uy,b=y*ux-x*uy,r=radius*(Math.abs(ux)+Math.abs(uy))
 const out=[]
 for(let j=Math.floor((b-r-2.7)/bin);j*bin<=b+r+2.7;j++){
  const v0=Math.floor(j/6)*span
  for(let i=Math.floor((a-r-3.52)/bin);i*bin<=a+r+3.52;i++){
   const u0=Math.floor(i/6)*span
   for(const p of coarse[index(i)+6*index(j)]){
    const u=u0+p.u,v=v0+p.v
    if(Math.abs(u-a)>r+3.52||Math.abs(v-b)>r+2.7)continue
    const fy=axis(v,2.7,.079)
    if(Math.abs(fy-b)>r)continue
    const fx=axis(u-2*sin(.126*fy),1.52,.119)
    const px=ux*fx-uy*fy,py=uy*fx+ux*fy
    if(px<x-radius||px>=x+radius||py<y-radius||py>=y+radius)continue
    const dy=sin(p.t)/(1+.2133*cos(.079*fy))
    const dx=(cos(p.t)-.252*cos(.126*fy)*dy)/(1+.18088*cos(.119*fx))
    const t=Math.atan2(uy*dx+ux*dy,ux*dx-uy*dy)
    out.push({x:px,y:py,d:p.d,t,aspect:p.aspect,h:p.h*ejectaStep,local:p.local})
   }
  }
 }
 return out
}
