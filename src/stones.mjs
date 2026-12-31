import {parkFootprint} from './park-space.mjs'
import * as T from 'three'
import {lunar} from './regolith.mjs'
import {solarShader} from './shadows.mjs'
import {wearerReceiver} from './wearer-shadow.mjs'
import {localLight,photoFlag} from './photo-light.mjs'
import {onDeck} from './building-space.mjs'
import {townBlocked} from './town-space.mjs'
import {paved,pressed,terrainDelta} from './terrain.mjs'
import {SERVICE} from './services.mjs'
import {landerWall} from './traverse.mjs'
import {ejecta,STEP,LIMIT} from './soil-relief.mjs'
import {horizonShader} from './gravel.mjs'
import {reliefFunctions} from './soil-shader.mjs'
import {rockBatches,fractureLight} from './scan-rocks.mjs'
import {reserveStones,releaseStones,streamStones} from './future-stone-buffer.mjs'
import {fragmentField} from './cinematic-soil-fragments.mjs'
import {missionFacet} from './mission-soil.mjs'

// Loose stones that stand on the ground and throw their own shadows.
// Surveyor 1 counted N = 3e5 y^-1.77 fragments of at least y mm on 100 m²
// (JPL Technical Report 32-1023, 1966). That site was a blocky one. A third
// of its count is an assumption for a site chosen for landing.
export const SLOPE=1.77,SHARE=.35
export const stoneCount=mm=>SHARE*3e5*mm**-SLOPE/100
// Below this range there is a finer local population and then the
// ground's own optical relief. Larger blocks could stop a wheel and
// would have to be in the simulation first.
export const SMALLEST=30,LARGEST=140
export const perMetre=stoneCount(SMALLEST)-stoneCount(LARGEST)
const wide=SMALLEST**-SLOPE,narrow=LARGEST**-SLOPE
export const diameter=u=>(narrow+u*(wide-narrow))**(-1/SLOPE)/1000
// Target projected diameter, in radians. The last stones recede into
// the soil over a range of distances, with no shared outer edge.
export const REACH=66,TILE=10
const chipAngle=.0056
export const smallestAt=(d,density)=>(density>2?.03:.05)*Math.max(1,d/11)
export function stoneScale(d,size,density,smallChips=false){
 const min=smallestAt(0,density)
 if(size<min&&!smallChips)return 0
 const ratio=d*(size<min?chipAngle:min/11)/size
 const t=Math.max(0,Math.min(1,(ratio-.67)/.61))
 return 1-t*t*(3-2*t)
}

// The headset survey advances in 3 m waves. Prepare another metre
// beyond that, including the entire taper, before a tile becomes visible.
const xrGuard=4,xrReach=21
export const xrStoneSlots=(1+Math.ceil(2*(xrReach+xrGuard)/TILE))**2
export function xrStoneScale(distance,size){
 return (1-T.MathUtils.smoothstep(distance,17,xrReach))*stoneScale(1.2*distance,size,1)
}

// One centre-eye solution for both eyes and the shadow cameras. Reuse
// the original vertices, never integrate rounded changes from the last
// frame. Only touches the varying part of the buffer when walking.
function approach(tile,eye){
 if(!tile.full||!tile.mesh.visible)return
 if(tile.fromX===eye.x&&tile.fromY===eye.y&&tile.fromZ===eye.z)return
 tile.fromX=eye.x;tile.fromY=eye.y;tile.fromZ=eye.z
 const p=tile.mesh.geometry.attributes.position
 let first=p.count,last=0
 for(const part of tile.parts){
  const {x,y,z,from,to,size}=part
  if(part.down)continue
  const d=Math.sqrt((eye.x-x)**2+(eye.y-y)**2+(eye.z-z)**2)
  const scale=xrStoneScale(d,size)
  if(scale===(part.scale??1))continue
  part.scale=scale
  first=Math.min(first,from);last=Math.max(last,to)
  for(let i=3*from;i<3*to;i+=3){
   p.array[i]=x+scale*(tile.full[i]-x)
   p.array[i+1]=y+scale*(tile.full[i+1]-y)
   p.array[i+2]=z+scale*(tile.full[i+2]-z)
  }
 }
 movedVertices(p,first,last)
}

// A wheel and the headset can move different stones in the same frame.
// Retain all pending changes, including on a tile culled for several draws.
function movedVertices(p,first,last){
 if(last<=first)return
 const range=p.updateRanges[0]
 if(range){
  const start=Math.min(range.start,3*first)
  range.count=Math.max(range.start+range.count,3*last)-start
  range.start=start
 }else p.addUpdateRange(3*first,3*(last-first))
 p.needsUpdate=true
}

function random(i,j){
 let a=Math.imul(i,374761393)^Math.imul(j,668265263)^0x5bd1e995
 return ()=>{
  a=a+0x6d2b79f5|0
  let t=Math.imul(a^a>>>15,1|a)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
 }
}
// Impacts throw stones out in patches. The mean of the pattern is one.
function patch(x,y){
 const at=(i,j)=>random(i+4096,j-977)()
 const i=Math.floor(x/9),j=Math.floor(y/9),s=x/9-i,t=y/9-j
 const u=s*s*(3-2*s),v=t*t*(3-2*t)
 return .25+1.5*((at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v)
}
// The fresh ejecta field covers 10.38% in an area-weighted mean.
// Thin the Poisson process at the candidate location, not the cell
// centre, so even a 15 cm crater can have a little pile on one side.
const scattered=.56,thrown=(1-scattered)/.1038
function scatter(i,j,rnd,count,chip){
 const out=[],mean=count*patch(i+.5,j+.5)*(scattered+thrown)
 // Poisson: count how many exponential gaps fit into the mean.
 for(let sum=-Math.log(1-rnd());sum<mean;sum-=Math.log(1-rnd())){
  const x=i+rnd(),y=j+rnd()
  if(rnd()*(scattered+thrown)>scattered+thrown*ejecta(x,y))continue
  const d=chip?(wide+rnd()*chipRange)**(-1/SLOPE)/1000:diameter(rnd())
  out.push({x,y,d,shape:rnd()*SHAPES|0,turn:2*Math.PI*rnd(),
   long:chip?.54+.44*rnd():.52+.48*rnd(),flat:chip?.34+.32*rnd():.39+.46*rnd(),
   sunk:chip?.4+.21*rnd():.3+.36*rnd(),tone:rnd(),lean:(chip?.24:.54)*(rnd()-.5)})
 }
 return out
}
export const stonesOf=(i,j)=>scatter(i,j,random(i,j),perMetre,false)
// Blocks left at the verges of the early wheel trail, before the
// machine that fires paved roads existed. Only sampled by the excursion.
// A finer assumed population on this route only. Normalise the truncated
// cumulative law to 26 pieces of 10 cm or larger per 100 square metres.
export const trailSlope=2.1
const limit=.03**-trailSlope
const trailDensity=.26*(limit-1)/(.1**-trailSlope-1)
export function trailStones(i,j){
 const rnd=random(i+856,j-331),out=[]
 // The eroded rims in the soil tile retain much of the fine ejecta.
 // Thin at the actual position, so a cluster can cross tile boundaries.
 const loose=.41,rim=(1-loose)/.1038,mean=trailDensity*patch(i+.5,j+.5)*(loose+rim)
 for(let sum=-Math.log(1-rnd());sum<mean;sum-=Math.log(1-rnd())){
  const x=i+rnd(),y=j+rnd()
  if((loose+rim)*rnd()>loose+rim*ejecta(x,y))continue
  const d=(1+rnd()*(limit-1))**(-1/trailSlope)
  out.push({trail:true,x,y,d,shape:rnd()*SHAPES|0,turn:2*Math.PI*rnd(),
   long:.41+.59*rnd(),flat:.18+(d>=.3?.76:.59)*rnd()**1.55,sunk:d>=.3?1/3:.52+.22*rnd(),tone:rnd(),
   lean:.84*(rnd()-.5),roll:.68*(rnd()-.5)})
 }
 return out
}

// Between the 2–6 mm optical relief and the original 30 mm blocks,
// sample the fine Surveyor population in three independent streams.
// A distant tile need not allocate its finer bands. Moving closer
// adds particles without changing the larger ones or the mission.
const bands=[6,10,17,30]
export function trailSplinters(i,j,band){
 const lo=bands[band],hi=bands[band+1],low=lo**-SLOPE,high=hi**-SLOPE
 const rnd=random(i+4919*band+1657,j-7781),out=[]
 const mean=(stoneCount(lo)-stoneCount(hi))*patch(i+.5,j+.5)
 for(let gap=-Math.log(1-rnd());gap<mean;gap-=Math.log(1-rnd())){
  const x=i+rnd(),y=j+rnd(),d=(high+(low-high)*rnd())**(-1/SLOPE)*.001
  out.push({trail:true,x,y,d,shape:rnd()*SHAPES|0,turn:2*Math.PI*rnd(),
   long:.51+.48*rnd(),flat:.14+.27*rnd(),sunk:.56+.18*rnd(),tone:rnd(),
   lean:.58*(rnd()-.5),roll:.51*(rnd()-.5)})
 }
 return out
}
// Full silhouette and shadow at four pixels. Recede only over the
// preceding pixel, after the mm band has taken over the fine relief.
export const trailScale=(d,size,focal)=>T.MathUtils.smoothstep(focal*size/d,3,4)

// Fines settle into broad, shallow, rounded caps in the vehicle trail.
export function aggregateProfile(s,z,near,scale){
 const d=Math.min(.05,s.d)*scale
 return {trail:true,clod:true,rounded:true,x:s.x,y:s.y,turn:s.turn,shape:s.shape,long:s.long,tone:s.tone,
  z,near,d,flat:.085+.12*s.flat,sunk:.5,lean:0,roll:0,albedo:.11+.02*s.tone}
}

// Crumbly aggregates left by the blade and along the shoulders.
// Count per m², with D in metres: .86 ((D/.10)^-2.55 - 1.8^-2.55).
// Group sizes so that only near cells need their finer population.
const clodBands=[17,25,42,75,180]
export function trailClods(i,j,band){
 if(band===undefined)return clodBands.slice(1).flatMap((_,k)=>trailClods(i,j,k))
 const rnd=random(i+247+8641*band,j-9165),out=[]
 const lo=(clodBands[band]/100)**-2.55,hi=(clodBands[band+1]/100)**-2.55
 const mean=.86*(lo-hi)*patch(i+.5,j+.5)
 for(let gap=-Math.log(1-rnd());gap<mean;gap-=Math.log(1-rnd())){
  const x=i+rnd(),y=j+rnd(),d=.1*(hi+rnd()*(lo-hi))**(-1/2.55)
  out.push({trail:true,clod:true,x,y,d,shape:rnd()*SHAPES|0,turn:2*Math.PI*rnd(),
   long:.63+.37*rnd(),flat:.19+.40*rnd()**2,sunk:.43+.085*rnd(),tone:rnd(),
   lean:.18*(rnd()-.5),roll:.18*(rnd()-.5)})
 }
 return out
}

// Smaller splinters arrive in the same ejecta patches without advancing
// the stream for the larger blocks. At 14 mm the geometry overlaps the
// 4.4–20.5 mm pebbles in the finer of the two relief maps.
const chipMin=14,chipRate=stoneCount(chipMin)-stoneCount(SMALLEST)
const chipRange=chipMin**-SLOPE-wide
const chipReach=Math.SQRT1_2*TILE+1.28*(SMALLEST/1000)/chipAngle
export const chipsOf=(i,j)=>scatter(i,j,random(i+5217,j-13339),chipRate,true)

const SHAPES=24
// For each break clip a square on that plane against every other
// half-space. Neighbouring triangles in the resulting polygon share a
// normal. A broad fracture at the top also truncates the cast shadow.
function shapes(detail,trail=false){
 return Array.from({length:SHAPES},(_,k)=>{
  const rnd=random(k,31),sides=5+k%3,planes=[],out=[]
  function cut(x,y,z,d){planes.push(new T.Plane(new T.Vector3(x,y,z),-d).normalize())}
  const roof=.69+.16*rnd()
  // Broad splinters expose a flatter fracture, while the steeper
  // ridges retain their oblique roof even in silhouette.
  const tilt=trail?[.075,.21,.42,.72][k%4]:.15
  cut(tilt*(rnd()-.5),tilt*(rnd()-.5),1,roof)
  cut(0,0,-1,.91)
  for(let i=0;i<sides;i++){
   const a=(i+.41*rnd())*2*Math.PI/sides
   if(trail){
    // Terminate each ridge on a different inclined fracture. Carry the
    // largest breaks through every level, including the far silhouette.
    cut(Math.cos(a),Math.sin(a),.13+.19*rnd(),.67+.29*rnd())
    const b=a+.69*(rnd()-.5)
    cut(Math.cos(b),Math.sin(b),.35+.62*rnd(),.82+.39*rnd())
   }else cut(Math.cos(a),Math.sin(a),.3*(rnd()-.46),.69+.23*rnd())
  }
  // Progressively chip the edges without replacing the larger cuts.
  for(let i=0;i<[0,3,7,13][detail];i++){
   const a=2.4*i+.55*rnd(),b=.42+.66*rnd()
   const offset=i<7?.4+.39*rnd():.52+.27*rnd()
   cut(Math.cos(a),Math.sin(a),b,offset+b*roof)
  }
  // A second shallow break catches grazing light across part of the
  // upper face, leaving the rest as a broad dusty table.
  if(detail===3){
   const a=2.4*k
   cut(.14*Math.cos(a),.14*Math.sin(a),1,roof+.018)
  }
  for(const face of planes){
   const n=face.normal,p=n.clone().multiplyScalar(-face.constant)
   const x=new T.Vector3(0,Math.abs(n.z)>.8?1:0,Math.abs(n.z)>.8?0:1).cross(n).setLength(3)
   const y=new T.Vector3().crossVectors(n,x)
   let poly=[]
   for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]])poly.push(p.clone().addScaledVector(x,s).addScaledVector(y,t))
   for(const plane of planes){
    if(plane===face||!poly.length)continue
    const next=[]
    let a=poly.at(-1),da=plane.distanceToPoint(a)
    for(const b of poly){
     const db=plane.distanceToPoint(b)
     if((da>0)!==(db>0))next.push(a.clone().lerp(b,da/(da-db)))
     if(db<=0)next.push(b)
     a=b;da=db
    }
    poly=next
   }
   for(let i=2;i<poly.length;i++)for(const v of [poly[0],poly[i-1],poly[i]])out.push(v.x,v.y,v.z)
  }
  let extent=1
  for(let i=0;i<out.length;i+=3)extent=Math.max(extent,Math.hypot(out[i],out[i+1]))
  for(let i=0;i<out.length;i+=3){out[i]/=extent;out[i+1]/=extent}
  return Float32Array.from(out)
 })
}
// Above the ground only, with a little left below for slopes.
const buried=-.28
const forms=[],form0=(n,trail)=>forms[n+(trail?4:0)]??=shapes(n,trail)
// The shuttle can start above the entire survey. Warm the same 24
// fracture templates even when the first tile contains no visible rocks.
export const prepareXRStones=()=>form0(3,true)
const caps=[]
const physical=new WeakMap()
function stoneForm(s,n){
 if(s.physical){
  const a=form0(n,false)[s.shape]
  if(!physical.has(a)){
   // Preserve the simulation radius and exposed height at every LOD.
   let r=0,top=0
   for(let i=0;i<a.length;i+=3){
    r=Math.max(r,Math.hypot(a[i],a[i+1]))
    top=Math.max(top,a[i+2])
   }
   physical.set(a,a.map((v,i)=>i%3===2?v/top:v/r))
  }
  return physical.get(a)
 }
 if(!s.clod)return form0(n,s.trail)[s.shape]
 const crusted=s.windrow||s.shape%3!==0
 const index=s.shape+(crusted?1:0)*SHAPES
 if(caps[index])return caps[index]
 // The lower half is buried. An offset summit and a rolled shoulder
 // follow the sloping bed. Keep the same outline in the shadow pass.
 const rnd=random(127,s.shape),v=[],nSide=8+s.shape%3
 const summit=[.51*(rnd()-.5),.47*(rnd()-.5),.75+.23*rnd()]
 const ring=Array.from({length:nSide},(_,i)=>{
  const phi=(i+.42*rnd())*2*Math.PI/nSide
  const r=.885+.115*rnd()+.074*Math.cos(3*phi+s.shape)
  return [r*Math.cos(phi),r*Math.sin(phi),-.068-.068*rnd()]
 })
 if(crusted){
  // A broken crust has an irregular ledge below the crest, rather
  // than a pointed peak on every piece.
  const crust=ring.map(([x,y])=>[x*(.35+.47*rnd()),y*(.35+.47*rnd()),summit[2]*(.49+.48*rnd())])
  for(let i=0;i<nSide;i++){
   const j=(i+1)%nSide
   v.push(...summit,...crust[i],...crust[j],...ring[i],...ring[j],...crust[i],...crust[i],...ring[j],...crust[j])
  }
 }else for(let i=0;i<nSide;i++)v.push(...summit,...ring[i],...ring[(i+1)%nSide])
 return caps[index]=Float32Array.from(v)
}
// Fine soil banked against the exposed perimeter. The outer vertices
// follow the drawn terrain and end just below it. Include the bank in
// the same triangles for the depth pass, rays and wheel burial.
const sides=12
function bank(s,r,height,vertex,sun){
 // Shadow-side hollows retain loose fines. Extend the toe of a large
 // block on the lee side, with the mound crest against the buried edge.
 const drift=s.trail&&s.d>=.3&&sun
 const x0=drift?s.x-.43*r*sun.x:s.x,y0=drift?s.y-.43*r*sun.y:s.y
 const z0=drift?height(x0,y0)+r*.16:s.z+.05*r
 function edge(i){
  const a=2*Math.PI*i/sides,b=r*(1.17+.16*Math.sin(5*a+s.shape))
  const x=b*Math.cos(a),y=b*s.long*Math.sin(a),c=Math.cos(s.turn),d=Math.sin(s.turn)
  let u=c*x-d*y,v=d*x+c*y
  if(drift){
   const lee=Math.max(0,-(u*sun.x+v*sun.y))
   u-=lee*.68*sun.x;v-=lee*.68*sun.y
  }
  const nx=.07*u/b,ny=.07*v/b
  return [s.x+u,s.y+v,height(s.x+u,s.y+v)-(drift?.066:.025)*r,nx,ny,Math.sqrt(1-nx*nx-ny*ny),.133,.13,.126]
 }
 let prev=edge(0)
 for(let i=1;i<=sides;i++){
  const next=edge(i)
  let nx=0,ny=0,nz=1
  if(drift){
   // Use the actual faces of the lee bank. An upward normal on a
   // steep downslope admits grazing sunlight along a buried fracture.
   const a=prev[0]-x0,b=prev[1]-y0,c=prev[2]-z0
   const u=next[0]-x0,v=next[1]-y0,w=next[2]-z0
   nx=b*w-c*v;ny=c*u-a*w;nz=a*v-b*u
   const k=1/Math.max(1e-9,Math.hypot(nx,ny,nz))
   nx*=k;ny*=k;nz*=k
   for(const p of [prev,next]){p[3]=nx;p[4]=ny;p[5]=nz}
  }
  vertex(x0,y0,z0,nx,ny,nz,.087,.085,.082)
  vertex(...prev);vertex(...next)
  prev=next
 }
}
// Projected size, referred to a 1080-line picture at a 46 degree FOV.
const detail=s=>s.clod?0:s.near<47*s.d?3:s.near<83*s.d?2:s.near<155*s.d?1:0
export function stoneMesh(list,height,sun){
 return stoneParts(list,height,sun).next().value
}
// Keep a single allocation and weld boundary between slices. Yield only
// after a complete stone and its bank have entered the draft.
function* stoneParts(list,height,sun,limit=Infinity){
 let count=0
 for(const s of list)count+=s.bankOnly?9*sides:
  stoneForm(s,detail(s)).length+(height&&detail(s)?9*sides:0)
 const pos=new Float32Array(count),nor=new Float32Array(count),col=new Float32Array(count),parts=[]
 const bed=new Int16Array(count)
 let end=0,stop=limit,dx,dy,base
 function vertex(x,y,z,a,b,c,r,g,t){
  pos[end]=x;pos[end+1]=y;pos[end+2]=z
  nor[end]=a;nor[end+1]=b;nor[end+2]=c
  col[end]=r;col[end+1]=g;col[end+2]=t
  // Slope under the stone and height above that local plane, for the
  // horizon test shared with the ground. Units are metres and gradients.
  bed[end]=dx*32767;bed[end+1]=dy*32767
  bed[end+2]=32767*Math.max(0,Math.min(1,z-base.z-(x-base.x)*dx-(y-base.y)*dy))
  end+=3
 }
 const p=new Float64Array(9)
 for(const s of list){
  if(end>=stop){stop=end+limit;yield}
  const from=end/3,level=detail(s),form=s.bankOnly?[]:stoneForm(s,level)
  const r=s.d/2,c=Math.cos(s.turn),n=Math.sin(s.turn)
  let lift=r*s.flat*(1-2*s.sunk)
  base=s
  dx=height?Math.max(-1,Math.min(1,10*(height(s.x+.1,s.y)-s.z))):0
  dy=height?Math.max(-1,Math.min(1,10*(height(s.x,s.y+.1)-s.z))):0
  // A slab settles partway into the local bed. Keep a limit on the
  // tilt so that a block on the lip of a steep bank still protrudes.
  const slope=Math.max(.001,Math.abs(dx),Math.abs(dy))
  const settle=s.physical?0:s.trail?Math.min(.96,.4/slope):Math.min(.72,.16/slope)
  const tone=s.lunarFracture??(s.clod?s.albedo??.12:s.trail?.12+.024*s.tone:.065+.106*s.tone*s.tone)
  const warm=(s.trail?.01:.026)*Math.sin(5.7*s.shape),worn=s.trail?(s.d>=.1?.24:.048):.063+.075*s.sunk
  const pitch=s.trail?s.flat*s.lean:.48*s.lean,roll=s.trail?s.flat*(s.roll||0):0
  if(s.clod)lift=r*s.flat*(1-2*s.sunk)
  else if(s.trail&&!s.bankOnly){
   // Measure the actual tilted fracture rather than a bounding sphere.
   let low=Infinity,high=-Infinity
   for(let j=0;j<form.length;j+=3){
    const h=s.flat*form[j+2]+pitch*form[j]+roll*s.long*form[j+1]
    low=Math.min(low,h);high=Math.max(high,h)
   }
   lift=-r*(low+s.sunk*(high-low))
  }
  for(let i=0;i<form.length;i+=9){
   let low=true
   for(let k=0;k<9;k+=3){
    const x=form[i+k]*r,y=form[i+k+1]*r*s.long,z=form[i+k+2]*r*s.flat+pitch*x+roll*y
    p[k]=x*c-y*n;p[k+1]=x*n+y*c
    const bed=dx*p[k]+dy*p[k+1]
    // The broken rim disappears into the fines. Applying the summit's
    // tilt to the rim too can leave a whole light-facing edge in air.
    p[k+2]=s.rounded&&form[i+k+2]<0?bed-.065*r:z+lift+settle*bed
    if(p[k+2]-bed>buried*r)low=false
   }
   if(low&&!s.physical&&!(s.trail&&s.d>=.3))continue
   const ax=p[3]-p[0],ay=p[4]-p[1],az=p[5]-p[2],bx=p[6]-p[0],by=p[7]-p[1],bz=p[8]-p[2]
   let nx=ay*bz-az*by,ny=az*bx-ax*bz,nz=ax*by-ay*bx
   const l=Math.sqrt(nx*nx+ny*ny+nz*nz)||1
   nx/=l;ny/=l;nz/=l
   for(let k=0;k<9;k+=3){
    // Edges are worn: turn each corner a little towards the ball.
    const qx=p[k],qy=p[k+1],bed=dx*qx+dy*qy,qz=p[k+2]-lift,q=worn/Math.sqrt(qx*qx+qy*qy+qz*qz)
    let ex=nx+q*qx,ey=ny+q*qy,ez=nz+q*qz
    if(s.clod){
     // A paraboloid turns continuously through twice the mean rise
     // at the rim. Keep a little of each weathered fracture.
     const u=form[i+k+2]>0?0:2*s.flat/r
     const facet=.49
     ex=facet*nx+(1-facet)*(u*qx-dx);ey=facet*ny+(1-facet)*(u*qy-dy);ez=facet*nz+1-facet
    }
    const e=Math.sqrt(ex*ex+ey*ey+ez*ez)
    // The exposed break has more contrast than the dusty foot.
    const top=Math.min(1,Math.max(0,(p[k+2]-bed)/(.24*r)))
    const t=s.clod?tone:s.trail?.086+Math.sqrt(top)*(tone-.086):.046+top*(tone+(.134-tone)*.7*Math.max(0,nz)**4-.046)
    vertex(s.x+qx,s.y+qy,s.z+p[k+2],ex/e,ey/e,ez/e,t*(1+warm),.985*t,t*(.97-1.5*warm))
   }
  }
  if(height&&(level||s.bankOnly))bank(s,r,height,vertex,sun)
  parts.push({x:s.x,y:s.y,z:s.z,from,to:end/3,...(s.xr&&{size:s.d})})
 }
 return {position:pos.subarray(0,end),normal:nor.subarray(0,end),color:col.subarray(0,end),bed:bed.subarray(0,end),parts}
}

function material(relief,sunlight,layers){
 const m=new T.MeshStandardMaterial({vertexColors:true,roughness:1,metalness:0})
 m.userData.hardware=true
 m.onBeforeCompile=sh=>{
  sh.uniforms.uRelief=relief;sh.uniforms.uSunSoil=sunlight
  const grains=m.defines.PHOTO_TILES
  sh.uniforms.uStrata=layers
  const vary='varying vec3 vStone; varying vec3 vBed;\n'
  sh.vertexShader='attribute vec3 bed;\n'+vary+sh.vertexShader.replace('#include <begin_vertex>','$&\nvStone=position;vBed=bed;')
  sh.fragmentShader=vary+(grains?reliefFunctions:horizonShader)+`
   float stoneSeed(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
   vec4 stoneNoise(vec3 p){
    vec3 i=floor(p),f=fract(p),u=f*f*(3.-2.*f),v=6.*f*(1.-f);
    float a=stoneSeed(i),b=stoneSeed(i+vec3(1,0,0)),c=stoneSeed(i+vec3(0,1,0)),d=stoneSeed(i+vec3(1,1,0));
    float e=stoneSeed(i+vec3(0,0,1)),g=stoneSeed(i+vec3(1,0,1)),h=stoneSeed(i+vec3(0,1,1)),k=stoneSeed(i+1.);
    float q0=mix(mix(a,b,u.x),mix(c,d,u.x),u.y),q1=mix(mix(e,g,u.x),mix(h,k,u.x),u.y);
    vec3 slope=v*vec3(mix(mix(b-a,d-c,u.y),mix(g-e,k-h,u.y),u.z),mix(mix(c-a,d-b,u.x),mix(h-e,k-g,u.x),u.z),q1-q0);
    return vec4(slope,mix(q0,q1,u.z));
   }
   `+lunar(sh.fragmentShader,true,'stoneDust')
   .replace('#include <normal_fragment_maps>',`
    // Pits and grains of a broken face, 3, 9 and 27 millimetres across.
    // Coordinates near the stone keep enough digits a kilometre from the base.
    float stoneStep=length(fwidth(vStone));
    float soilSun=1.;
    if(stoneStep<.056&&vBed.z<${2*LIMIT}&&uSunSoil.z>-.05){
     vec2 p=vStone.xy;
     #ifdef PHOTO_TILES
     // A stone protrudes above its bed. Use the same horizon as the
     // soil at its foot, lowering it over a typical clod width.
     vec2 uv=(p+vec2(1.1,1.37)*sin(mat2(.073,.127,.142,-.053)*p))/12.8;
     float incidence=uSunSoil.z-dot(vBed.xy,uSunSoil.xy);
     float vis=sunlit(uv,0.,max(0.,log2(max(.001,stoneStep)*80.)),incidence+vBed.z/.075,uSunSoil.xy);
     #else
     vec2 uv=soilUV(p);
     float lod=max(0.,log2(max(.001,stoneStep)/${STEP}));
     float h=textureLod(uRelief,uv,lod).r+vBed.z/${2*LIMIT};
     float incidence=uSunSoil.z-dot(vBed.xy,uSunSoil.xy);
     float vis=horizonDisc(uv,soilRay(p),h,incidence,lod,stoneStep);
     #endif
     soilSun=mix(vis,1.,smoothstep(.018,.056,stoneStep));
    }
    vec3 stoneAt=vStone-floor(vStone/8.)*8.;
    vec4 lump=stoneNoise(stoneAt*37.+3.)*(1.-smoothstep(.006,.02,stoneStep));
    vec4 coarse=stoneNoise(stoneAt*110.)*(1.-smoothstep(.002,.007,stoneStep));
    vec4 grain=stoneNoise(stoneAt*330.+7.)*(1.-smoothstep(.0007,.0025,stoneStep));
    vec3 bump=(viewMatrix*vec4(.36*lump.xyz+.33*coarse.xyz+.21*grain.xyz,0.)).xyz;
    #ifdef PHOTO_TILES
     // Fine dust softens the breaks in a rock face. Do not turn each
     // grain into a separate unlit facet at grazing incidence.
     float settled=smoothstep(.7,.99,dot(normal,viewMatrix[2].xyz));
     bump*=mix(.16,.031,settled);
     // Powder on the flat tops retains the tonal texture of the
     // surrounding fines, without turning the face into bumps.
     vec2 sand=mat2(.8,-.6,.6,.8)*vStone.xy/1.5;
     vec4 dust=tapSoil(sand,5.,max(0.,log2(max(.001,stoneStep)*420.)))-.5;
     diffuseColor.rgb*=1.+settled*clamp(2.1*dust.a+.45*dust.r,-.33,.26);
    #endif
    normal=normalize(normal-bump+normal*dot(normal,bump));
    // Upward faces collect fines. The less dusty sides have a weaker
    // opposition surge and retain their shape even with the Sun behind us.
    stoneDust=.26+.63*smoothstep(.04,.9,dot(normal,viewMatrix[2].xyz));
    #if defined(TRAIL_STONES) || defined(PHOTO_MISSION)
     // The first millimetre at the foot sees fines on the adjoining
     // side of the contact. Half of the hemisphere is occluded there.
     diffuseColor.rgb*=.5+.5*smoothstep(0.,.0016,vBed.z);
     // The same grey fines coat the blocks and the trail. Preserve
     // the measured slope response without a boost on the upper rim.
     stoneDust=.95;
     float chips=.36;
    #elif defined(PHOTO_TILES)
     // A dusty fracture is porous. Reduce the brilliant side-facing
     // facets under low light without lifting unilluminated faces.
     float facing=max(0.,dot(normal,mat3(viewMatrix)*uSunSoil.xyz));
     // The edge exposed above a shallow regolith bank catches the
     // grazing sun. Keep that small facet distinct from its long shadow.
     float exposed=smoothstep(.0004,.004,vBed.z);
     diffuseColor.rgb*=mix(.95+.37*exposed,.32+.32*exposed,smoothstep(.06,.59,facing));
     stoneDust=mix(stoneDust,.94,.47);
     float chips=.55;
    #else
     float chips=1.;
    #endif
    diffuseColor.rgb*=1.+chips*(.6*(lump.w-.5*(1.-smoothstep(.006,.02,stoneStep)))
     +.49*(coarse.w-.5*(1.-smoothstep(.002,.007,stoneStep)))+.42*(grain.w-.5*(1.-smoothstep(.0007,.0025,stoneStep))));`)
  if(m.defines.TRAIL_STONES||m.defines.PHOTO_MISSION)sh.fragmentShader=fractureLight(sh.fragmentShader)
  solarShader(sh,true);wearerReceiver(sh);localLight(sh,m)
 }
 m.customProgramCacheKey=()=>'loose stones'
 return m
}

// Under a wheel, a foot or a slab a stone is pressed into the soil. In dug
// or dumped ground it went with the soil.
export function gone(w,x,y){
 return pressed(w,x,y)>500||Math.abs(terrainDelta(x,y,w))>.008||paved(w,x,y)||onDeck(x,y,w)
}
export function covered(w,x,y,fragment){
 if(w.cleared)return w.cleared(x,y,false,fragment)
 const pad=w.port
 if(pad&&Math.abs(x-pad.x)<1.6*SERVICE.tile&&Math.abs(y-pad.y)<1.6*SERVICE.tile)return true
 return landerWall(x,y)||townBlocked(w,x,y,.12)||w.landers?.some(l=>Math.hypot(l.x-x,l.y-y)<1.5)||
  parkFootprint(w,x,y,.12)||w.winter?.towers.some(t=>Math.hypot(t.x-x,t.y-y)<1)||!!w.fission&&Math.hypot(w.fission.x-x,w.fission.y-y)<1
}

export function stoneField(scene,relief,sunlight,layers,cinematic=false){
 const group=new T.Group(),mat=material(relief,sunlight,layers),tiles=new Map()
 const scans=rockBatches(group,relief,sunlight)
 let lens=0,changed=false,projection=0,cone=0
 const axis=new T.Vector3()
 group.name='loose stones';scene.add(group)
 let free
 function makeTile(){
  const mesh=new T.Mesh(new T.BufferGeometry(),mat)
  mesh.castShadow=mesh.receiveShadow=true;mesh.visible=false;mesh.matrixAutoUpdate=false
  group.add(mesh)
  return mesh
 }
 group.userData.visitGeometry=session=>{
  if(free)return
  prepareXRStones()
  free=reserveStones(tiles,makeTile,xrStoneSlots)
  session?.addEventListener('end',()=>{releaseStones(tiles,free);free=undefined},{once:true})
 }
 let key='',queue=[],seen,checked=0,eye,mission=false
 const pending=[]
 let batch=0,age=0,layout,groundId,deferred=false,continuous=false,partial,offscreen=false
 function build(tile,w,density,height,split){
  const {list,rocks}=selectStones(tile,w,density,height,{lens,projection,axis,cone,eye,cinematic,mission},scans.place,mat.defines.PHOTO_TILES)
  // In the headset an unusually dense rim can contain many thousands
  // of facets. Keep its previous visible mesh until the draft is whole.
  if(split&&list.length>27){
   partial={tile,rocks,source:stoneParts(list,height,sunlight.value,9000)}
  }else pending.push({tile,rocks,...stoneMesh(list,height,sunlight.value)})
 }
 function upload({tile,rocks,position,normal,color,bed,parts,bounds}){
  if(rocks?.length||tile.rocks?.length)changed=true
  tile.rocks=rocks
  tile.parts=parts
  tile.full=parts[0]?.size?position.slice():null
  tile.fromX=undefined
  tile.mesh.visible=position.length>0
  if(!position.length)return
  const g=tile.mesh.geometry,next=(g.attributes.position?.version||0)+1
  const arrays={position,normal,color,bed}
  if(bounds||free){
   streamStones(g,arrays,!!free)
   if(bounds)g.boundingSphere=new T.Sphere(new T.Vector3().fromArray(bounds),bounds[3])
   else g.computeBoundingSphere()
  }else{
   if(g.attributes.position)g.dispose()
   for(const [name,array] of Object.entries(arrays)){
    const a=new T.BufferAttribute(array,3,name==='bed');a.version=next
    g.setAttribute(name,a)
   }
   g.setDrawRange(0,Infinity)
   g.computeBoundingSphere()
  }
 }
 // One that a wheel has just reached. Keep the vertices, so that the tree of
 // the rays only needs to follow them.
 function sink(tile,w){
  const p=tile.mesh.geometry.attributes.position
  let first=p.count,last=0
  for(const s of tile.parts){
   if(s.down||!(w.wheelCover?w.wheelCover(s.x,s.y):gone(w,s.x,s.y)))continue
   s.down=true
   first=Math.min(first,s.from);last=Math.max(last,s.to)
   for(let i=s.from;i<s.to;i++)p.setXYZ(i,s.x+.001*(p.getX(i)-s.x),s.y+.001*(p.getY(i)-s.y),s.z-.3+.001*(p.getZ(i)-s.z))
  }
  movedVertices(p,first,last)
 }
 // height: of the surface as it is drawn.
 function update(w,ox,oy,density,height,show=true,camera={x:ox,y:oy,z:height(ox,oy)},optic,postpone=false,field){
  const broken=!w.cleared&&!!mat.defines.PHOTO_MISSION
  if(mission!==broken){
   // A new finish changes both the fractures and the scan transforms.
   // Keep deterministic candidate cells, discard even offscreen batches
   // left over from the previous finish before the next colour/depth pass.
   mission=broken
   key='';layout=null
   queue.length=pending.length=age=0
   partial=null
   for(const t of tiles.values()){
    t.mesh.visible=false;t.rocks=null;t.parts=[]
   }
   scans.publish([])
  }
  group.visible=show&&(density>1||!!w.cleared)
  if(!group.visible)return
  lens=scans.select(optic,!queue.length,!!w.cleared)
  // Use the same 1080-line projection as the scanned specimens.
  // The headset uses the centre-eye metric instead of a scan lens.
  projection=w.cleared&&optic&&density>=2?540*optic.zoom/Math.tan(optic.fov*Math.PI/360):0
  photoFlag(mat,'TRAIL_STONES',!!w.cleared)
  const objects=[density,lens,mat.defines.PHOTO_TILES,w.terrain.impacts?.length||0,w.buildings?.length||0,w.habitats?.length||0,w.landers?.length||0,
   w.port?.x,w.port?.y,!!w.driver,w.winter?.towers.length||0,w.park?.units.length?w.rev:0,Math.round(projection)].join()
  const now=ox+','+oy+','+objects+(w.terrain.rough?JSON.stringify(w.terrain.rough):'')
  const travel=eye?Math.hypot(camera.x-eye.x,camera.y-eye.y,camera.z-eye.z):Infinity
  // Keep the field under the observer, even when the inspection target
  // is many tens of metres away. Build a complete wave before the next
  // one. This also limits updates of the ray trees on a moving camera.
  if(now!==key||density===2&&groundId!==w.terrain.dz||(!queue.length||offscreen&&travel>=15)&&travel>3){
   // For a moving observer at High, keep the existing CPU work budget,
   // publishing the changes to the colour and shadow passes together.
   // Initial population, a new world and changes of quality stay eager.
   continuous=travel<15&&layout===objects&&groundId===w.terrain.dz
   batch=density===2&&continuous?4:1
   layout=objects;groundId=w.terrain.dz
   partial=null
   age=pending.length=0
   key=now
   eye={x:camera.x,y:camera.y,z:camera.z}
   if(projection){
    axis.set(0,0,-1).applyQuaternion(optic.quaternion)
    cone=Math.cos(Math.atan(540*Math.hypot(1,optic.aspect)/projection)+.25)
   }
   const reach=w.cleared?(density<2?xrReach+xrGuard:40):density>2?(mission?48:REACH):.6*REACH
   const wanted=new Set()
   for(let i=Math.floor((eye.x-reach)/TILE);i<=Math.floor((eye.x+reach)/TILE);i++)for(let j=Math.floor((eye.y-reach)/TILE);j<=Math.floor((eye.y+reach)/TILE);j++){
    const x=Math.max(i*TILE,Math.min(eye.x,(i+1)*TILE)),y=Math.max(j*TILE,Math.min(eye.y,(j+1)*TILE))
    if(Math.hypot(x-eye.x,y-eye.y)<reach)wanted.add(i+','+j)
   }
   for(const [k,t] of tiles)if(!wanted.has(k)){
    if(t.rocks?.length)changed=true
    if(free){t.mesh.visible=false;free.push(t.mesh)}
    else{group.remove(t.mesh);t.mesh.geometry.dispose()}
    tiles.delete(k)
   }
   for(const k of wanted)if(!tiles.has(k)){
    const [i,j]=k.split(',').map(Number),mesh=free?.pop()??makeTile()
    tiles.set(k,{i,j,mesh,parts:[]})
   }
   const far=t=>Math.hypot((t.i+.5)*TILE-eye.x,(t.j+.5)*TILE-eye.y)
   queue=[...tiles.values()].sort((a,b)=>far(b)-far(a))
   w.gravel?.cancel()
   offscreen=continuous&&w.liveSurvey&&w.gravel?.active&&field&&
    w.gravel.submit(queue,field,ox,oy,w,density,{lens,projection,axis,cone,eye,cinematic},scans.view(),sunlight.value,TILE)
  }
  // Keep the same set of visible tiles on fast and slow frames. The
  // closest tiles include banks and the most detailed facets, so charge
  // more of the fixed work budget to them.
  const start=performance.now(),headset=w.cleared&&density<2
  // Don't combine a pressure-window slide with a wave of new tiles.
  // Keep the old geometry at the handoff, and never starve the queue.
  if(continuous&&postpone&&!deferred&&queue.length){
   deferred=true
   if(headset)for(const t of tiles.values())approach(t,camera)
   return
  }
  deferred=false
  if(offscreen&&(!w.gravel.active||!w.liveSurvey)){
   w.gravel.cancel()
   offscreen=false
  }
  for(let budget=headset?4:6;queue.length&&budget>0;){
   const tile=queue.pop()
   const d=Math.hypot((tile.i+.5)*TILE-eye.x,(tile.j+.5)*TILE-eye.y)
   budget-=d<18?6:d<30?3:1
   if(offscreen){
    const draft=w.gravel.take(tile)
    if(!draft){queue.push(tile);break}
    scans.accept(draft.rocks)
    pending.push({...draft,tile})
    continue
   }
   // A new tile first needs Poisson thinning across 100 cells. Split
   // that pass from tessellation during a continuous headset ride.
   if(continuous&&headset&&!tile.candidates){
    tile.candidates=candidates(tile,trailStones)
    queue.push(tile)
    break
   }
   if(!partial){
    build(tile,w,density,height,continuous&&headset)
    // Pair the previous visible mesh with its original shadow until
    // every slice of the candidate list has been tessellated.
    if(partial){queue.push(tile);break}
   }
   if(partial){
    const next=partial.source.next()
    if(!next.done){queue.push(tile);break}
    pending.push({tile,rocks:partial.rocks,...next.value})
    partial=null
   }
   if(headset&&performance.now()-start>.65)break
  }
  const rev=w.terrain.rev+'/'+w.terrain.trackRev
  if(!queue.length||++age>=batch||rev!==seen){
   for(const update of pending)upload(update)
   age=pending.length=0
  }
  if(rev!==seen&&start-checked>400){
   seen=rev;checked=start
   for(const t of tiles.values()){
    if(t.parts.length)sink(t,w)
    if(lens&&t.rocks)for(const r of t.rocks)
     if(!r.down&&(w.wheelCover?w.wheelCover(r.x,r.y):gone(w,r.x,r.y)))r.down=changed=true
   }
  }
  if(headset)for(const t of tiles.values())approach(t,camera)
  if(lens&&changed)scans.publish(tiles.values())
  changed=false
 }
 return {update,group,material:mat,busy:()=>queue.length,
  light(install){install(mat);scans.light(install)}}
}

function candidates(tile,sample,band){
 const x0=tile.i*TILE,y0=tile.j*TILE,list=[]
 for(let i=x0;i<x0+TILE;i++)for(let j=y0;j<y0+TILE;j++)list.push(...sample(i,j,band))
 return list
}
let fragments
export function selectStones(tile,w,density,height,{lens,projection,axis,cone,eye,cinematic,mission},place,embedded){
 const list=[],rocks=lens?[]:null
 const chips=embedded&&!w.cleared&&density>2&&Math.hypot((tile.i+.5)*TILE-eye.x,(tile.j+.5)*TILE-eye.y)<chipReach
 const fine=chips||w.cleared&&density>=2
 const blocks=tile.candidates??=candidates(tile,w.cleared?trailStones:stonesOf)
 let nearby=chips?blocks.concat(tile.chips??=candidates(tile,chipsOf)):blocks
 if(projection){
  const dx=Math.max(0,Math.abs((tile.i+.5)*TILE-eye.x)-TILE/2)
  const dy=Math.max(0,Math.abs((tile.j+.5)*TILE-eye.y)-TILE/2)
  const x=(tile.i+.5)*TILE,y=(tile.j+.5)*TILE
  // Exclude high aerial cameras and the back of a narrow lens
  // before enumerating millimetre fragments. Allow a full tile of
  // vertical relief between the centre and the nearest corner.
  const dz=height(x,y)-eye.z
  const d=Math.hypot(dx,dy,Math.max(0,Math.abs(dz)-TILE))
  if(d<28&&w.treads?.wheelLips)nearby=nearby.concat(tile.lips??=w.treads.wheelLips(tile.i,tile.j,TILE))
  const facing=(x-eye.x)*axis.x+(y-eye.y)*axis.y+dz*axis.z
  const minSize=3000*d/(facing+1.5*TILE<cone*d?Math.min(935,projection):projection)
  const crumbs=tile.clods??=[]
  for(let band=0;band<clodBands.length-1;band++){
   const upper=clodBands[band+1]
   if(d>=28||Math.min(50,upper)<=minSize){crumbs[band]=null;continue}
   nearby=nearby.concat(crumbs[band]??=candidates(tile,trailClods,band))
  }
  const saved=tile.splinters??=[]
  for(let band=0;band<bands.length-1;band++){
   if(d>=40||bands[band+1]<=minSize){saved[band]=null;continue}
   nearby=nearby.concat(saved[band]??=candidates(tile,trailSplinters,band))
  }
 }
 // The wide headset view resolves fewer facets per metre. Keep the
 // original blocks and fade the smallest angular sizes first.
 const headset=w.cleared&&density<2
 for(const s of nearby){
  const dx=s.x-eye.x,dy=s.y-eye.y,r2=dx*dx+dy*dy
  if(headset){
   // Keep the same fractures and banks at every visible range. Choosing
   // detail from the already faded diameter changes the outline twice.
   if(!xrStoneScale(Math.max(0,Math.sqrt(r2)-xrGuard),s.d))continue
   const z=height(s.x,s.y),d=Math.sqrt(r2+(z-eye.z)**2)
   if(!xrStoneScale(Math.max(0,d-xrGuard),s.d))continue
   if(w.buried?w.buried(s):gone(w,s.x,s.y)||w.underBoot?.(s))continue
   if(!covered(w,s.x,s.y))list.push({...s,z,near:0,xr:true,sunk:s.d>=.1?Math.min(.60,s.sunk):s.sunk})
   continue
  }
  if(s.clod&&r2>=28*28)continue
  // Keep isolated exposed stones. The rest are buried below the
  // optical bed, with their fine debris represented by that surface.
  if(projection&&!s.clod&&s.d>=.1&&s.d<.45&&((s.x*37+s.y*61)%1+1)%1>.066)continue
  if(projection?9*r2>=(s.d*projection)**2:!stoneScale(Math.sqrt(r2),s.d,density,fine))continue
  const z=height(s.x,s.y),d=Math.sqrt(r2+(z-eye.z)**2)
  const facing=dx*axis.x+dy*axis.y+(z-eye.z)*axis.z
  const focal=facing<cone*d?Math.min(935,projection):projection
  let scale=focal?trailScale(d,s.d,focal):stoneScale(d,s.d,density,fine)
  if(s.clod){
   // Only the deposited wheel lips and friable road crumbs use the
   // old distance budget. On loose soil resolve the actual exposed
   // cap (at most 50 mm) until it blends into the optical powder.
   if(!s.windrow&&projection&&w.trail(s.x,s.y)>3.28)
    scale=trailScale(d,Math.min(.05,s.d),focal)
   else scale*=T.MathUtils.smoothstep(28-d,0,13)
  }
  if(s.trail&&d>32)scale*=T.MathUtils.smoothstep(40-d,0,8)
  // By the end of the 48 m local mesh only the brightest few pixels of
  // the largest fragments remain. Let the optical layer take over.
  if(mission&&d>34)scale*=T.MathUtils.smoothstep(48-d,0,14)
  if(scale<.04)continue
  if(w.buried?w.buried(s):gone(w,s.x,s.y)||w.underBoot?.(s))continue
  if(s.windrow){
   if(!w.cleared(s.x,s.y,true))list.push({...s,z,near:d,d:s.d*scale,flat:Math.min(.11,s.flat),albedo:.121})
   continue
  }
  if(projection&&s.clod&&!w.cleared(s.x,s.y,true)){
   const offset=w.trail(s.x,s.y)
   if(Math.abs(offset-1.075)>.24&&(offset>1.4||s.tone<.24)){
    const cap=aggregateProfile(s,z,d,scale)
    if(offset>3.28)cap.albedo=w.clodAlbedo?.(s.x,s.y)??.12
    list.push(cap)
   }
   continue
  }
  if(covered(w,s.x,s.y,density>=2?s:null)){
   // Small friable lumps survive between the current tread rows,
   // especially just outside the contact edge. No intact road rocks.
   if(w.trail&&density>=2&&s.d<.09&&!w.cleared(s.x,s.y,true)){
    const offset=w.trail(s.x,s.y)
    const gap=Math.abs(offset-1.075)
    if(s.clod){
     if(gap>.21+.5*s.d&&(gap<.38||offset<.8&&s.tone<.46))
      list.push({...s,z,near:d,d:s.d*scale,sunk:.49,albedo:.117})
    }else if(offset<3.28&&gap>.24&&(gap<.57||s.tone<(offset<.78?.63:.27)))
     list.push({...s,z,near:d,d:s.d*scale,flat:.22+.23*s.flat,sunk:.63})
   }
   continue
  }
  // A few nearly buried fragments and some exposed splinters, keeping
  // the measured diameter law and the same centre in world space.
  // A slender chip resting in fines shows its upper fracture. A
  // tall, narrow splinter at 2 degrees throws a line tens of times
  // its exposed height, while its unlit side hides the chip itself.
  const sunk=embedded&&!w.cleared?.51+.53*(s.sunk-.30):s.sunk
  // Limit the exposed roof by the short axis, not just the diameter.
  // The highest roof plane is .85 radii above the centre before tilt.
  // A chip lying nearly flush with the bed has little room to lean.
  const flat=embedded&&!w.cleared?Math.min(s.flat*(.22+.25*s.long),.15*s.long/(1.85-2*sunk)):s.flat
  const lean=embedded&&!s.trail?s.lean*.24*s.long:s.lean
  const stone=mission?missionFacet(s,z,d,s.d*scale):{...s,z,near:d,d:s.d*scale,sunk,flat,lean}
  if(s.trail&&!s.clod&&s.d>=.1)stone.sunk=Math.min(.60,sunk)
  if(projection&&!s.clod&&s.d<.10){
   stone.d=Math.min(stone.d,.05)
   stone.flat=Math.min(.16,flat)
  }
  if(s.clod)stone.albedo=w.clodAlbedo?.(s.x,s.y)
  const specimen=lens&&!s.clod&&place(stone,eye,height)
  if(specimen){
   rocks.push(specimen)
   if(stone.d>=(s.trail?.1:.3))list.push({...stone,bankOnly:true})
  }
  else list.push(stone)
 }
 if(cinematic&&projection&&w.cleared&&density>=2){
  fragments??=fragmentField(random,trailStones)
  fragments(tile,w,height,list,eye,projection)
 }
 return {list,rocks}
}
