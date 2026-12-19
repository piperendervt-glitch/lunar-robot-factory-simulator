import {SOIL,clamp,reloadFactor} from './physics.mjs'

export const crater=[[-6,-7,2.3,.63],[5,-6,1.72,.45],[6,3.8,1.95,.7],[1,6,2.3,.5],[-10,4,2.5,.54],[13,-3,3.5,1.2]]
// Synthetic polar ridge. Preserve metre-scale relief at the pad, blending
// out to the long slopes of a rim and a nearby cold trap. No measured DEM.
export const ICE_BASIN={x:28,y:-42,r:18,depth:1.8}
const basinDistance=(x,y)=>Math.hypot(x-ICE_BASIN.x,y-ICE_BASIN.y)
export function iceGrade(x,y,seed=554){
 const d=basinDistance(x,y)
 if(d>=5)return 0
 return (.056+.026*Math.sin(x/3+seed)*Math.cos(y/4-seed))*clamp(5-d)
}
const smooth=t=>t*t*(3-2*t)
function ridge(x,y,r){
 const q=basinDistance(x,y)/ICE_BASIN.r
 const bowl=q>1.5?0:ICE_BASIN.depth*(.09*Math.exp(-((q-1)**2)*28)-1+smooth(clamp(q)))
 // The distant rim rises in the south. A saddle gives access from the pad.
 const rim=8*Math.exp(-((y+124)**2/2900+x*x/5700))
 const flank=-.012*r-6*(1-Math.exp(-((x-.28*y)**2)/45000))
 const relief=.42*Math.sin(x*.055+y*.029)*Math.sin(y*.05)+.16*Math.cos(.074*x-.045*y)
 // The cold trap lies on a small terrace. Blend it into the ridge over
 // 20 m so the north-west rim is accessible by wheeled vehicles.
 const weight=smooth(clamp((q-1)/1.15))
 return weight*(flank+rim+relief)-(1-weight)*.65+bowl
}
export function ground(x,y,w){
 // The station's legacy planning forms need a numerical reference plane.
 // They must not regenerate the simulator's unobserved elevation field.
 if(w?.terrain?.estimated)return 0
 const r=Math.hypot(x+2,y),dz=terrainDelta(x,y,w)
 if(r>=22)return dz+ridge(x,y,r)
 const k=clamp((Math.max(Math.abs(y)-1.9,x-1.4,-x-8)-.2)*.48)
 let v=.06*Math.sin(.72*x+.4*y)+.035*Math.cos(y*1.7)+.02*Math.sin(2*x-y*2)+.16*Math.sin(x*.32+y*.47)+.006*Math.sin(6*x+2*y)*Math.cos(5*y)
 v+=.36*Math.exp(-((x-3.4)**2+(y-.1)**2)/3.2)
 for(const [a,b,r,h] of crater){const q=((x-a)**2+(y-b)**2)/(r*r);if(q<2)v+=h*(.28*Math.exp(-((q-1)**2)*12)-Math.max(0,1-q)**1.3)}
 const a=smooth(clamp((r-14)/8))
 return dz+(1-a)*k*v+(a?a*ridge(x,y,r):0)
}

// Sparse 10 cm bilinear basis functions. A node contributes exactly 0.01 m³
// per metre of height change. Negative coordinates use the same grid.
export const SCALE=10
export const inField=(x,y)=>Math.max(Math.abs(x),Math.abs(y))<=1100
export const STRIDE=32768
const key=(i,j)=>i+STRIDE*j
export const terrainState=()=>({rev:0,trackRev:0,footRev:0,dz:{},pressure:{},spent:[]})
// One-edit locality for recalculating recently sampled horizon profiles.
// Uncached or older profiles always read the whole field.
const edits=new WeakMap()
export const lastEdit=t=>edits.get(t)
function changed(t,x,y,radius){
 edits.set(t,{rev:++t.rev,x,y,radius:radius+Math.SQRT2/SCALE})
}
function* nodes(field){
 for(const [index,value] of Object.entries(field??{})){
  const j=Math.round(index/STRIDE)
  yield [(index-j*STRIDE)/SCALE,j/SCALE,value]
 }
}
export const terrainNodes=w=>nodes(w.terrain?.dz)
export const pressureNodes=w=>nodes(w.terrain?.pressure)
export function roadFactor(w,x,y){return sample(w.terrain?.road,x,y)}
function sample(field,x,y){
 if(!field||Math.abs(x)*SCALE>=STRIDE/2-1)return 0
 x*=SCALE;y*=SCALE
 const i=Math.floor(x),j=Math.floor(y),k=key(i,j),u=x-i,v=y-j
 return ((field[k]||0)*(1-u)+(field[k+1]||0)*u)*(1-v)+
        ((field[k+STRIDE]||0)*(1-u)+(field[k+STRIDE+1]||0)*u)*v
}
// Replay compact crater records onto the 10 cm nodes. Keeping the raster
// out of the save avoids tens of thousands of entries per impact.
const grids=new WeakMap()
function stamp(field,{x,y,radius,depth,escaped}){
 const extent=1.4*radius
 const west=Math.ceil((x-extent)*SCALE),east=Math.floor((x+extent)*SCALE)
 const south=Math.ceil((y-extent)*SCALE),north=Math.floor((y+extent)*SCALE)
 const nodes=[]
 let cut=0,fill=0,total=0,weight=0
 for(let i=west;i<=east;i++)for(let j=south;j<=north;j++){
  const X=i/SCALE,Y=j/SCALE,q=Math.hypot(X-x,Y-y)/radius
  if(q>=1.4)continue
  const k=key(i,j),z=ground(X,Y)+(field[k]||0)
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
  field[k]=(field[k]||0)+mix*(mean-z)+volume*((1-escaped)*rim/fill-bowl/cut)
}
export function terrainDelta(x,y,w){
 const t=w?.terrain
 const z=sample(t?.dz,x,y)
 if(!t?.impacts)return z
 if(!grids.has(t))grids.set(t,{applied:0,field:{}})
 const grid=grids.get(t)
 while(grid.applied<t.impacts.length)stamp(grid.field,t.impacts[grid.applied++])
 return z+sample(grid.field,x,y)
}
export function impactGround(w,{x,y,radius,depth,escaped}){
 if(!inField(x,y))return
 const t=w.terrain
 ;(t.impacts??=[]).push({x,y,radius,depth,escaped})
 for(const field of [t.pressure,t.road])for(const [a,b] of nodes(field))if(Math.hypot(a-x,b-y)<1.4*radius)
  delete field[key(Math.round(a*SCALE),Math.round(b*SCALE))]
 changed(t,x,y,1.4*radius);t.trackRev++
}
export const stiffness=(x,y,w,b,D)=>reloadFactor(sample(w?.terrain?.pressure,x,y),b,D)
function move(t,k,dz){
 if(!dz)return
 t.dz[k]=(t.dz[k]||0)+dz
 if(t.road)delete t.road[k]
 if(k in t.pressure){
  delete t.pressure[k] // loose fill or newly exposed soil
  t.trackRev=(t.trackRev||0)+1
 }
}
// Contact coordinates match the six hubs in the renderer. Peak pressure
// saturates for repeated passes under the same load, independent of speed.
export function tread(w,r,W,length,width){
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
