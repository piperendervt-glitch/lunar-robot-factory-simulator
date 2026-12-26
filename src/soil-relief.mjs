// A relief map in metres, shared between the CPU (the ejecta blanket) and
// the WebGL terrain material. No camera grid, simulation state or random
// stream is involved. Tile boundaries wrap even through an impact.
export const SIDE=1024,SPAN=16,STEP=SPAN/SIDE,LIMIT=.019
// RMS of adjacent slopes in the quantised tile, checked in photo71.
export const SLOPE_RMS=.0275
// Fraction of the main height range reserved for each finer layer.
export const CLOD=.029,FINE=.011
const mask=SIDE-1,at=(i,j)=>(i&mask)+SIDE*(j&mask)
const saturate=x=>Math.min(1,Math.max(0,x))
const smooth=x=>x*x*(3-2*x)
const byte=x=>Math.round(saturate(x)*255)
const mix=(a,b,t)=>a+t*(b-a)
const rng=seed=>()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296

// Stratify the quantiles of the truncated cumulative size law. The size
// distribution is independent of age. Freshness skews strongly towards 0.
export function impacts(){
 const random=rng(1742),count=1230,k=-2.18
 return Array.from({length:count},(_,i)=>({
  x:random()*SIDE,y:random()*SIDE,
  diameter:mix(.125**k,1.95**k,(i+random())/count)**(1/k),
  fresh:random()**4,aspect:.73+.27*random(),angle:random()*2*Math.PI
 }))
}

function drape(z,pitch,amplitude,random){
 const n=SIDE/pitch,m=n-1
 const grid=Float32Array.from({length:n*n},()=>amplitude*(random()-.5))
 for(let y=0;y<SIDE;y++){
  const j=Math.floor(y/pitch),s=smooth(y/pitch-j),a=j*n,b=((j+1)&m)*n
  for(let x=0;x<SIDE;x++){
   const i=Math.floor(x/pitch),h=(i+1)&m,t=smooth(x/pitch-i)
   z[x+SIDE*y]+=mix(mix(grid[a+i],grid[a+h],t),mix(grid[b+i],grid[b+h],t),s)
  }
 }
}
function bowl(z,blanket,{x,y,diameter:d,fresh:f,angle,aspect}){
 const radius=.5*d/STEP,r=Math.ceil(radius*2.3)
 const c=Math.cos(angle),s=Math.sin(angle)
 const depth=Math.min(.012,d*(.002+.035*f))
 for(let j=Math.floor(y)-r;j<=y+r;j++)for(let i=Math.floor(x)-r;i<=x+r;i++){
  const u=((i-x)*c-(j-y)*s)/radius,v=((i-x)*s+(j-y)*c)/(radius*aspect)
  const k=at(i,j),a=Math.sqrt(u*u+v*v)
  if(a>2.25)continue
  // Eroded asymmetric rim, with missing sections. The ejecta fall off
  // outwards and do not collect inside the bowl.
  const lobe=Math.sin(6*u+3*v)*Math.sin(5*v-2*u)
  const b=a*(1+.084*lobe+.047*v),t=saturate(b)
  const floor=(1-t*t)**(1.75-.52*f)
  const lip=saturate(1-((b-1)/(.54-.29*f))**2)
  z[k]+=depth*((.045+.48*f)*lip*lip*(.78+.72*lobe)-floor)
  const debris=f*smooth(saturate((a-.72)*4))*smooth(saturate(2.25-a))*(.86+.42*lobe)
  blanket[k]=Math.max(blanket[k],byte(debris))
 }
}
let tile
export function reliefTile(){
 if(tile)return tile
 const n=SIDE*SIDE,z=new Float32Array(n),blanket=new Uint8Array(n),data=new Uint8Array(4*n)
 const random=rng(65537)
 for(const [p,h] of [[128,.013],[32,.006],[8,.0021],[4,.001],[2,.0006]])drape(z,p,h,random)
 for(const crater of impacts())bowl(z,blanket,crater)
 // Small asymmetric hummocks in the ejecta. Their heights take part in
 // the horizon sweep, in contrast to the subpixel grain normals.
 for(let i=0;i<3600;i++){
  const x=random()*SIDE,y=random()*SIDE,amount=blanket[at(x|0,y|0)]/255
  if(random()>.15+amount)continue
  const r=1.8+random()*3.5,h=(.002+.007*random())*(.5+amount)
  for(let j=Math.floor(y-r);j<=y+r;j++)for(let k=Math.floor(x-r);k<=x+r;k++){
   const t=1-((k-x)**2+1.37*(j-y)**2)/(r*r)
   if(t>0)z[at(k,j)]+=h*t*t
  }
 }
 // Fragments of friable clods roughen both the floor and the lips of
 // depressions. Keep these in the same height field as the blockers.
 for(let i=0;i<16000;i++){
  const x=random()*SIDE,y=random()*SIDE,r=1.2+1.7*random()
  const h=(.0003+.0013*random())*(.7+blanket[at(x|0,y|0)]/255)
  for(let j=Math.floor(y-r);j<=y+r;j++)for(let k=Math.floor(x-r);k<=x+r;k++){
   const u=Math.abs(k-x),v=Math.abs(j-y)
   const t=1-Math.max(u,1.28*v,.8*(u+v))/r
   if(t>0)z[at(k,j)]+=h*t
  }
 }
 for(let k=0;k<n;k++){
  data[4*k]=byte(.5+.5*z[k]/LIMIT)
  z[k]=LIMIT*(2*data[4*k]/255-1)
 }
 for(let y=0;y<SIDE;y++)for(let x=0;x<SIDE;x++){
  const k=at(x,y),a=z[at(x-1,y)],b=z[at(x+1,y)],c=z[at(x,y-1)],d=z[at(x,y+1)]
  data[4*k+1]=byte(.5+(a-b)/(.6*STEP))
  data[4*k+2]=byte(.5+(c-d)/(.6*STEP))
  data[4*k+3]=byte(.5+15*z[k]+185*(4*z[k]-a-b-c-d)+.24*blanket[k]/255+.17*(random()-.5))
 }
 return tile={data,z,blanket}
}

// Slow warp shared with the shader. The two independent coordinates keep
// adjacent copies of the relief from lining up along any straight transect.
export function ejecta(x,y){
 const u=x+1.42*Math.sin(.137*y+.061*x),v=y+1.76*Math.sin(.107*x-.043*y)
 return reliefTile().blanket[at(Math.floor(u/STEP),Math.floor(v/STEP))]/255
}

// Probe distances increase with the width of likely blockers. At 1.5
// degrees the last tap reaches beyond even a 38 mm peak-to-trough step.
// Keep the gap smaller than the width of a 5 cm clod right across
// its shadow at grazing incidence, before growing it for larger rims.
export const probes=[STEP,.03125,.05,.074,.102,.137,.18,.225,.25,.28,.315,.35,.39,.43,.48,.53,.59,
 .65,.72,.8,.89,.98,1.08,1.2,1.33,1.48,1.64,1.82,2.02,2.24,2.76,3.4,4.18,4.8]
