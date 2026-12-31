import {SOIL,clamp,reloadFactor} from './physics.mjs'
import {SITES,elevation} from './lola.mjs'
import {worksDelta,earthHeight} from './earthworks.mjs'
import {slabSurface,slabbed} from './slabs.mjs'
import {roughHeight,rocksNear,rocksInSquare,roughSoil} from './rough.mjs'

export const crater=[[-6,-7,2.3,.63],[5,-6,1.72,.45],[6,3.8,1.95,.7],[1,6,2.3,.5],[-10,4,2.5,.54],[13,-3,3.5,1.2]]
// The distant deposit is on a measured slope. The near one is a
// hypothetical cold trap smaller than one LOLA pixel. Both ice grades
// are scenario assumptions, never observations of ore.
export const ICE_BASIN=SITES[0].ice
export const NEAR_ICE={x:24,y:-11,r:9.9,depth:1.32525}
export function iceGrade(x,y,seed=554){
 const margin=Math.max(5-Math.hypot(x-ICE_BASIN.x,y-ICE_BASIN.y),
                       3-Math.hypot(x-NEAR_ICE.x,y-NEAR_ICE.y))
 if(margin<=0)return 0
 return (.056+.026*Math.sin(x/3+seed)*Math.cos(y/4-seed))*clamp(margin)
}
const smooth=t=>t*t*(3-2*t)
// Integrate a piecewise linear radial slope. This adds a small crater
// to the interpolated measured slope, leaving the original grade intact.
function microCrater(x,y){
 const d=Math.hypot(x-NEAR_ICE.x,y-NEAR_ICE.y)
 if(d>=NEAR_ICE.r)return 0
 const t=clamp(d-1.3),u=clamp(d-9.2,0,.7)
 return .171*(t*t*.5+clamp(d-2.3,0,6.9)+u-u*u/1.4)-NEAR_ICE.depth
}
export function ground(x,y,w){
 // The station's legacy planning forms need a numerical reference plane.
 // They must not regenerate the simulator's unobserved elevation field.
 if(w?.terrain?.estimated)return 0
 const dz=elevation(x,y)+terrainDelta(x,y,w)+(x>14&&x<34&&y< -1&&y> -21?microCrater(x,y):0)
 const rr=(x+2)*(x+2)+y*y
 if(rr>=22*22)return w?.terrain?.rough?dz+roughHeight(w.terrain.rough,x,y):dz
 const k=clamp((Math.max(Math.abs(y)-1.9,x-1.4,-x-8)-.2)*.48)
 let v=.06*Math.sin(.72*x+.4*y)+.035*Math.cos(y*1.7)+.02*Math.sin(2*x-y*2)+.16*Math.sin(x*.32+y*.47)+.006*Math.sin(6*x+2*y)*Math.cos(5*y)
 v+=.36*Math.exp(-((x-3.4)**2+(y-.1)**2)/3.2)
 for(const [a,b,r,h] of crater){const q=((x-a)**2+(y-b)**2)/(r*r);if(q<2)v+=h*(.28*Math.exp(-((q-1)**2)*12)-Math.max(0,1-q)**1.3)}
 const a=smooth(clamp((Math.sqrt(rr)-14)/8))
 return dz+(1-a)*k*v
}

// Slabs and impacts need the original relief without replaying themselves.
function natural(x,y,t){
 const z=ground(x,y)
 return t.rough?z+roughHeight(t.rough,x,y):z
}

// Sparse 10 cm bilinear basis functions. A node contributes exactly 0.01 m³
// per metre of height change. Negative coordinates use the same grid.
export const SCALE=10
export const inField=(x,y)=>Math.max(Math.abs(x),Math.abs(y))<=1100
// The signed east index must fit in half a row, including at ±12.5 km.
// Even the largest corner address is well inside the exact integer range.
export const STRIDE=524288
const key=(i,j)=>i+STRIDE*j
export const terrainState=()=>({rev:0,trackRev:0,footRev:0,dz:{},pressure:{},spent:[]})
export function upgradeTerrain(w){
 const old=32768,t=w.terrain
 const rekey=k=>{
  const j=Math.round(k/old)
  return key(k-old*j,j)
 }
 for(const map of ['dz','pressure','road','passes'])if(t?.[map]){
  const next={}
  for(const k in t[map])next[rekey(k)]=t[map][k]
  t[map]=next
 }
 for(const r of w.rovers||[])if(r.lastLane!=null)r.lastLane=rekey(r.lastLane)
}
// Several collectors can excavate before the next horizon or footing
// check. A gap (including a reload) always requires a fresh full survey.
const edits=new WeakMap()
export function lastEdit(t,from=t.rev-1){
 const trail=edits.get(t),n=t.rev-from
 if(!trail||!(n>0&&n<=trail.length)||trail.at(-1).rev!==t.rev)return
 const last=trail.at(-1)
 if(n===1)return last
 if(last.from===from)return last.bound
 let r=last.radius
 for(let i=2;i<=n;i++){
  const a=trail.at(-i)
  if(a.rev!==t.rev-i+1)return
  r=Math.max(r,Math.hypot(a.x-last.x,a.y-last.y)+a.radius)
 }
 last.from=from
 return last.bound={rev:t.rev,x:last.x,y:last.y,radius:r}
}
export function changed(t,x,y,radius){
 const trail=edits.get(t)||[]
 if(trail.length>=16)trail.shift()
 trail.push({rev:++t.rev,x,y,radius:radius+Math.SQRT2/SCALE})
 edits.set(t,trail)
 const box=extents.get(t.dz)
 if(box&&box.rev===t.rev-1)box.rev=t.rev
}
function* nodes(field){
 for(const [index,value] of Object.entries(field??{})){
  const j=Math.round(index/STRIDE)
  yield [(index-j*STRIDE)/SCALE,j/SCALE,value]
 }
}
// The same without an object for each node, for a view that starts afresh.
export function eachNode(field,visit){
 for(const index in field){
  const j=Math.round(index/STRIDE)
  visit(index-j*STRIDE,j,field[index])
 }
}
export const terrainNodes=w=>nodes(w.terrain?.dz)
export const pressureNodes=w=>nodes(w.terrain?.pressure)
// The 1.6 m wide slab follows each surveyed leg. The end of a partly
// laid leg is a hard cutoff, not a disc of finished road ahead of work.
export function paved(w,x,y){
 if(w.terrain?.slabs&&slabbed(w,x,y))return true
 if(!w.lines?.length)return false
 for(const l of w.lines){
  if(l.kind!=='road'||!l.built)continue
  const points=l.corners||l.points
  for(let i=1;i<points.length;i++){
   const a=points[i-1],b=points[i]
   if(a.s>=l.built)break
   const dx=b.x-a.x,dy=b.y-a.y
   const t=((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy)
   if(t<0&&i===1||t>1&&i===points.length-1)continue
   const u=clamp(t),at=a.s+(b.s-a.s)*u
   if(at>l.built||(x-a.x-u*dx)**2+(y-a.y-u*dy)**2>.8**2)continue
   return true
  }
 }
 return false
}
// Centreline traffic is counted on the planner grid. A tyre remaining
// within one 0.5 m cell contributes one passage independent of speed.
const lane=(x,y)=>key(Math.round(2*x),Math.round(2*y))
export function roadFactor(w,x,y){
 if(paved(w,x,y))return 7
 const t=w.terrain
 return Math.max(sample(t?.road,x,y),.005*(t?.passes?.[lane(x,y)]||0))
}
export function looseSoil(w,x,y){
 const {f,phi,c}=roughSoil(w.terrain.rough,x,y)
 return f===1&&phi===SOIL.phi&&c===SOIL.c?SOIL:{...SOIL,kc:SOIL.kc*f,kphi:SOIL.kphi*f,phi,c}
}
export function rockVisible(w,{x,y}){
 const t=w.terrain
 return !!t?.rough&&!sample(t.dz,x,y)&&!sample(t.road,x,y)&&!paved(w,x,y)&&
  !(t.slabs?.length&&slabSurface(t.slabs,x,y)[1])&&!t.works?.some(e=>earthHeight(e,x,y))
}
export function rocksInTile(w,i,j,min=0){
 const list=rocksInSquare(w.terrain?.rough,i,j,min)
 return list.length?list.filter(p=>rockVisible(w,p)):list
}
export function rocksAt(w,x,y,r){
 const rough=w.terrain?.rough
 return rough?rocksNear(rough,x,y,r).filter(p=>rockVisible(w,p)):[]
}
// A turning wheel can leave the chord by at most bend*t*(1-t). Bound
// the squared contact radius by R² + extra*t*(1-t), exact at both
// ends. Its clearance is quadratic, including when backing away.
export function rockContact(w,x,y,u,v,r,D,bend=0){
 const dx=u-x,dy=v-y,d2=dx*dx+dy*dy
 for(const p of rocksAt(w,(x+u)/2,(y+v)/2,r+1.5+Math.sqrt(d2)/2+bend/4)){
  if(p.h<=.45*D)continue
  const R=r+p.d/2,extra=bend*(2*R+bend/4)
  const a=p.x-x,b=p.y-y,k=a*dx+b*dy+extra/2
  if(d2&&k<=0)continue
  const t=d2+extra?Math.min(1,k/(d2+extra)):0
  if((a-dx*t)**2+(b-dy*t)**2<R*R+extra*t*(1-t))return true
 }
 return false
}
function sample(field,x,y){
 if(!field||Math.abs(x)*SCALE>=STRIDE/2-1)return 0
 x*=SCALE;y*=SCALE
 const i=Math.floor(x),j=Math.floor(y),k=key(i,j),u=x-i,v=y-j
 return ((field[k]||0)*(1-u)+(field[k+1]||0)*u)*(1-v)+
        ((field[k+STRIDE]||0)*(1-u)+(field[k+STRIDE+1]||0)*u)*v
}
// The terrain archive keeps object keys for compatibility. Use numerical
// keys for the hot read path, including negative grid coordinates.
export function numericSample(field,x,y){
 if(Math.abs(x)*SCALE>=STRIDE/2-1)return 0
 x*=SCALE;y*=SCALE
 const i=Math.floor(x),j=Math.floor(y),k=key(i,j),u=x-i,v=y-j
 return ((field.get(k)||0)*(1-u)+(field.get(k+1)||0)*u)*(1-v)+
        ((field.get(k+STRIDE)||0)*(1-u)+(field.get(k+STRIDE+1)||0)*u)*v
}
// Replay compact crater records onto the 10 cm nodes. Keeping the raster
// out of the save avoids tens of thousands of entries per impact.
const grids=new WeakMap()
function stamp(grid,{x,y,radius,depth,escaped},t){
 const {field}=grid
 const extent=1.4*radius
 const west=Math.ceil((x-extent)*SCALE),east=Math.floor((x+extent)*SCALE)
 const south=Math.ceil((y-extent)*SCALE),north=Math.floor((y+extent)*SCALE)
 include(grid,west,south)
 include(grid,east,north)
 const nodes=[]
 let cut=0,fill=0,total=0,weight=0
 for(let i=west;i<=east;i++)for(let j=south;j<=north;j++){
  const X=i/SCALE,Y=j/SCALE,q=Math.hypot(X-x,Y-y)/radius
  if(q>=1.4)continue
  const k=key(i,j),z=natural(X,Y,t)+(field.get(k)||0)
  const bowl=Math.max(0,1-q*q)
  const rim=Math.abs(q-1)<.25?.5+.5*Math.cos((q-1)*Math.PI/.25):0
  const u=clamp((1.4-q)/.45),mix=.92*u*u*(3-2*u)
  nodes.push({k,z,bowl,rim,mix})
  total+=z*mix;weight+=mix;cut+=bowl;fill+=rim
 }
 // Relax the old relief towards its weighted mean without importing
 // soil. Normalize both the cut and the returning mass on the lattice.
 const volume=Math.PI*radius**2*depth/2*SCALE**2,mean=total/weight
 for(const {k,z,bowl,rim,mix} of nodes)
  field.set(k,(field.get(k)||0)+mix*(mean-z)+volume*((1-escaped)*rim/fill-bowl/cut))
}
// Negative lattice keys are string properties. Avoid four such lookups
// at every distant horizon sample when all excavation is at the dock.
// Keep the full bilinear support of each node, including on tile edges.
const extents=new WeakMap()
function include(box,i,j){
 box.left=Math.min(box.left,i-1);box.right=Math.max(box.right,i+1)
 box.bottom=Math.min(box.bottom,j-1);box.top=Math.max(box.top,j+1)
}
function earthworks(t,x,y){
 if(!t?.dz)return 0
 if(!t.rev){
  // A loaded grid may already have data without a revision number.
  for(const k in t.dz)return sample(t.dz,x,y)
  return 0
 }
 let box=extents.get(t.dz)
 // The bridge edits a height field in place. An older record of the same
 // field then reads the current ground, without indexing every node again.
 if(!box||box.rev<t.rev){
  box={rev:t.rev,left:Infinity,right:-Infinity,bottom:Infinity,top:-Infinity,field:new Map()}
  for(const k of Object.keys(t.dz)){
   const j=Math.round(k/STRIDE)
   box.field.set(+k,t.dz[k])
   include(box,k-j*STRIDE,j)
  }
  extents.set(t.dz,box)
 }
 return x*SCALE<box.left||x*SCALE>box.right||y*SCALE<box.bottom||y*SCALE>box.top?0:numericSample(box.field,x,y)
}
export function terrainDelta(x,y,w){
 const t=w?.terrain
 if(!t?.slabs?.length)return rawDelta(x,y,w)
 // A graded job sets the surface itself, whatever lay there before.
 const [h,f]=slabSurface(t.slabs,x,y),old=f<1?rawDelta(x,y,w):0
 return f?old+f*(h-natural(x,y,t)-old):old
}
function rawDelta(x,y,w){
 const t=w?.terrain
 const z=earthworks(t,x,y)+(t?.works?worksDelta(t.works,x,y):0)
 if(!t?.impacts)return z
 if(!grids.has(t))grids.set(t,{applied:0,field:new Map(),left:Infinity,right:-Infinity,bottom:Infinity,top:-Infinity})
 const grid=grids.get(t)
 // An impact can be hundreds of metres from every permanent receiver.
 // Cover the entire stamp rectangle plus one bilinear support node on
 // every side. Outside this union all four sampled heights are zero.
 while(grid.applied<t.impacts.length)stamp(grid,t.impacts[grid.applied++],t)
 if(x*SCALE<grid.left||x*SCALE>grid.right||y*SCALE<grid.bottom||y*SCALE>grid.top)return z
 return z+numericSample(grid.field,x,y)
}
export function impactGround(w,{x,y,radius,depth,escaped}){
 if(!inField(x,y))return
 const t=w.terrain
 ;(t.impacts??=[]).push({x,y,radius,depth,escaped})
 for(const field of [t.pressure,t.road])for(const [a,b] of nodes(field))if(Math.hypot(a-x,b-y)<1.4*radius)
  delete field[key(Math.round(a*SCALE),Math.round(b*SCALE))]
 for(const [a,b] of nodes(t.passes))if(Math.hypot(5*a-x,5*b-y)<1.4*radius+.35)
  delete t.passes[lane(5*a,5*b)]
 changed(t,x,y,1.4*radius);t.trackRev++
}
// Greatest pressure, Pa, that a wheel or foot has left at a place.
export const pressed=(w,x,y)=>sample(w.terrain?.pressure,x,y)
export const stiffness=(x,y,w,b,D)=>reloadFactor(sample(w?.terrain?.pressure,x,y),b,D)
// Four nodes determine each foot's bilinear pressure. A fresh tyre
// impression elsewhere can advance footRev without touching any of them.
export function watchPressure(t,feet){
 const keys=new Set()
 for(const {x,y} of feet){
  const k=key(Math.floor(x*SCALE),Math.floor(y*SCALE))
  keys.add(k);keys.add(k+1);keys.add(k+STRIDE);keys.add(k+STRIDE+1)
 }
 const indices=Array.from(keys,String),values=indices.map(k=>t.pressure?.[k])
 let rev=t.trackRev
 return ()=>{
  if(rev===t.trackRev)return true
  for(let i=0;i<indices.length;i++)if(t.pressure?.[indices[i]]!==values[i])return false
  rev=t.trackRev
  return true
 }
}
// A worker reply is the same ground with a few more cuts. Keep the rasterized
// craters and the bounds of recent edits with the new terrain record.
export const editsSince=(t,rev)=>(edits.get(t)||[]).filter(a=>a.rev>rev).map(({rev,x,y,radius})=>({rev,x,y,radius}))
export function continueTerrain(from,to,trail){
 if(grids.has(from))grids.set(to,grids.get(from))
 edits.set(to,[...(edits.get(from)||[]),...trail].slice(-16))
}
// The worker reports only the nodes changed by one batch. Heights are final
// values, in the order of their first change.
let journal
export function recordEdits(t){
 const dz=t.dz,writes={}
 journal={dz,writes}
 return ()=>{
  journal=null
  return t.dz===dz?writes:null
 }
}
// Recent changes of one height field, for views that follow it. A view last
// drawn at any revision from "from" on needs just these nodes.
const recent=new WeakMap()
export function changedNodes(t,since){
 const a=recent.get(t.dz)
 return a&&a.to===t.rev&&a.from<=since?a.writes:null
}
// Last revision that can have changed the ground within r of a place, so that
// a model standing there is not refitted for a cut elsewhere. Edits are kept
// per 4 m square. Without a record every revision counts.
const squares=new WeakMap(),SQUARE=4*SCALE
export function groundRev(t,x,y,r){
 if(t.workRev)return t.rev+'/w'+t.workRev
 const a=squares.get(t.dz),hits=t.impacts?.length||0
 if(!a||a.rev!==t.rev)return t.rev+'/'+hits
 let rev=a.base
 const side=v=>Math.floor(v*SCALE/SQUARE)
 for(let i=side(x-r-.2);i<=side(x+r+.2);i++)for(let j=side(y-r-.2);j<=side(y+r+.2);j++)
  rev=Math.max(rev,a.cells.get(key(i,j))||0)
 return rev+'/'+hits
}
export function replayEdits(dz,writes,from,to){
 const box=extents.get(dz),fresh=box?.rev===from,keys=Object.keys(writes)
 for(const k of keys){
  dz[k]=writes[k]
  if(!fresh)continue
  const j=Math.round(k/STRIDE)
  include(box,k-j*STRIDE,j)
  box.field.set(+k,writes[k])
 }
 if(fresh)box.rev=to
 let places=squares.get(dz)
 if(places?.rev!==from)squares.set(dz,places={base:from,cells:new Map()})
 places.rev=to
 for(const k of keys){
  const j=Math.round(k/STRIDE)
  places.cells.set(key(Math.floor((k-j*STRIDE)/SQUARE),Math.floor(j/SQUARE)),to)
 }
 let a=recent.get(dz)
 if(!a||a.to!==from||a.size>4000)recent.set(dz,a={from,to,size:0,writes:{}})
 Object.assign(a.writes,writes)
 a.size+=keys.length;a.to=to
}
function move(t,k,dz){
 if(!dz)return
 const box=extents.get(t.dz),j=Math.round(k/STRIDE)
 if(box)include(box,k-j*STRIDE,j)
 t.dz[k]=(t.dz[k]||0)+dz
 if(journal?.dz===t.dz)journal.writes[k]=t.dz[k]
 if(box)box.field.set(k,t.dz[k])
 if(t.road)delete t.road[k]
 if(t.passes){
  delete t.passes[lane((k-j*STRIDE)/SCALE,j/SCALE)]
 }
 if(k in t.pressure){
  delete t.pressure[k] // loose fill or newly exposed soil
  t.trackRev=(t.trackRev||0)+1
 }
}
// Contact coordinates match the six hubs in the renderer. Peak pressure
// saturates for repeated passes under the same load, independent of speed.
export function tread(w,r,W,length,width){
 if(paved(w,r.x,r.y)){
  delete r.lastLane
  return
 }
 const now=lane(r.x,r.y)
 if(now!==r.lastLane){
  const passes=w.terrain.passes??={}
  if(r.lastLane!=null)passes[r.lastLane]=Math.min(8,(passes[r.lastLane]||0)+1)
  r.lastLane=now
 }
 const map=w.terrain.pressure,hx=Math.cos(r.a),hy=Math.sin(r.a),p=W/(width*length)
 const pressure=Math.hypot(r.x,r.y)>25?Math.round(p):p
 // Sample both sides of each track, inset by half a grid cell.
 const edge=(width-1/SCALE)/2
 for(const x of [-.418,0,.418])for(const y of [-.457-edge,-.457+edge,.457-edge,.457+edge]){
  const i=Math.round((r.x+x*hx-y*hy)*SCALE),j=Math.round((r.y+x*hy+y*hx)*SCALE),k=key(i,j)
  if((map[k]||0)<pressure){
   map[k]=pressure
   w.terrain.trackRev=(w.terrain.trackRev||0)+1
   if(Math.max(Math.abs(i),Math.abs(j))<=16*SCALE)w.terrain.footRev=(w.terrain.footRev||0)+1
  }
 }
}
// Distribute successive scoops over a surveyed patch with a smooth rim.
// Cache only the normalized stencil: a resumed run recomputes identical weights.
const stencils=new WeakMap()
export function excavate(w,s,kg,radius){
 let stencil=stencils.get(s)
 if(!stencil){
  let sum=0
  stencil=[]
  for(let i=Math.ceil((s.x-radius)*SCALE);i<=(s.x+radius)*SCALE;i++)
   for(let j=Math.ceil((s.y-radius)*SCALE);j<=(s.y+radius)*SCALE;j++){
    const q=Math.hypot(i/SCALE-s.x,j/SCALE-s.y)/radius
    if(q>=1)continue
    const weight=1+Math.cos(Math.PI*q)
    stencil.push({k:key(i,j),weight});sum+=weight
   }
  for(const a of stencil)a.weight*=SCALE**2/(SOIL.rho*sum)
  stencils.set(s,stencil)
 }
 for(const a of stencil)move(w.terrain,a.k,-kg*a.weight)
 changed(w.terrain,s.x,s.y,radius)
}
export const addSoil=(w,x,y,kg,radius)=>excavate(w,{x,y},-kg,radius)

// Scatter the volume swept by a strip of the edge onto the same four
// basis functions used by ground(). Their integrals sum to one grid
// square, even for diagonal cuts or movements shorter than one square.
export function sweepBlade(w,edge,metres){
 if(!(metres>0&&edge.depth>0))return 0
 const t=w.terrain
 let volume=0
 for(const tooth of edge.teeth){
  if(!(tooth.depth>0))continue
  const x=(tooth.x+edge.hx*metres/2)*SCALE,y=(tooth.y+edge.hy*metres/2)*SCALE
  const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j
  const dv=tooth.depth*metres/SCALE,dz=-dv*SCALE**2
  move(t,key(i,j),dz*(1-u)*(1-v))
  move(t,key(i+1,j),dz*u*(1-v))
  move(t,key(i,j+1),dz*(1-u)*v)
  move(t,key(i+1,j+1),dz*u*v)
  volume+=dv
 }
 changed(t,edge.x,edge.y,edge.width/2+metres)
 return volume*SOIL.rho
}

// After a pass loose soil falls into the trench. Transfer half the
// excess drop between neighbouring 10 cm nodes. This puts the pair
// at the friction angle without changing their combined mass.
export function slumpHeight(delta){
 const repose=Math.tan(SOIL.phi)/SCALE
 return Math.abs(delta)>repose?(delta-Math.sign(delta)*repose)/2:0
}
export function settleCut(w,x,y,radius){
 const t=w.terrain,patch=[],span=Math.ceil(radius*SCALE),n=2*span+1
 const i=Math.round(x*SCALE)-span,j=Math.round(y*SCALE)-span
 for(let row=0;row<n;row++)for(let col=0;col<n;col++){
  const u=i+col,v=j+row
  patch.push({k:key(u,v),z:ground(u/SCALE,v/SCALE,w),fixed:paved(w,u/SCALE,v/SCALE)})
 }
 let moved=false
 function relax(a,b){
  if(a.fixed||b.fixed||!(a.k in t.dz||b.k in t.dz))return
  const h=slumpHeight(a.z-b.z)
  if(!h)return
  a.z-=h;b.z+=h
  move(t,a.k,-h);move(t,b.k,h);moved=true
 }
 for(let k=0;k<n*n;k++){
  if(k%n)relax(patch[k],patch[k-1])
  if(k>=n)relax(patch[k],patch[k-n])
 }
 if(moved)changed(t,x,y,Math.SQRT2*(span+.5)/SCALE)
}

// Each strip is one blade wide. The last one can partly overlap the prior
// strip: only fresh ground in the player's rectangle is cut.
export function strip(g,blade){
 const width=Math.round(g.width*SCALE),pitch=Math.round(blade.w*SCALE)
 const left=Math.round((g.x-g.width/2)*SCALE)+g.pass*pitch,span=Math.min(pitch,width-g.pass*pitch)
 const first=Math.round((g.y-g.height/2)*SCALE)
 return {left,span,first,end:first+Math.round(g.height*SCALE),center:(left+(span-1)/2)/SCALE}
}
export function depthNeeded(w,g){
 let d=0
 for(let i=g.left;i<g.left+g.span;i++)d=Math.max(d,ground(i/SCALE,g.row/SCALE,w)-g.z)
 return d
}
// Move only material actually swept by the blade. Use equal grid areas
// and fill the lowest nodes of the forward wedge first, retaining all spoil.
export function push(w,g,blade){
 const t=w.terrain,road=t.road??={}
 for(let i=g.left;i<g.left+g.span;i++)road[key(i,g.row)]=1
 if(!g.cut)return 0
 let spoil=0
 for(let i=g.left;i<g.left+g.span;i++){
  const dz=ground(i/SCALE,g.row/SCALE,w)-g.edge
  if(dz>0){move(t,key(i,g.row),-dz);road[key(i,g.row)]=1;spoil+=dz}
 }
 if(!spoil)return 0
 const kg=spoil*SOIL.rho/SCALE**2
 const front=[]
 for(let i=g.left;i<g.left+g.span;i++)for(let j=g.row+1;j<=g.row+blade.w*SCALE;j++){
  front.push({k:key(i,j),z:ground(i/SCALE,j/SCALE,w)})
 }
 front.sort((a,b)=>a.z-b.z)
 let n=1,level=front[0].z
 while(n<front.length){
  const volume=(front[n].z-level)*n
  if(volume>spoil)break
  spoil-=volume;level=front[n++].z
 }
 level+=spoil/n
 for(let i=0;i<n;i++)move(t,front[i].k,level-front[i].z)
 changed(t,g.center,g.row/SCALE,2*blade.w)
 return kg
}
