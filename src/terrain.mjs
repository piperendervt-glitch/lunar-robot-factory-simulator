import {SOIL,clamp,reloadFactor} from './physics.mjs'

export const crater=[[-6,-7,2.3,.63],[5,-6,1.72,.45],[6,3.8,1.95,.7],[1,6,2.3,.5],[-10,4,2.5,.54],[13,-3,3.5,1.2]]
// Mare surface: gentle metre-scale relief (about 5° RMS between craters), fresh bowl craters with
// raised rims, a low ejecta mound east of the nose, and hills beyond the work zone.
export function ground(x,y,w){
 const r=Math.hypot(x+2,y),k=clamp((Math.max(Math.abs(y)-1.9,x-1.4,-x-8)-.2)*.48)
 let v=.06*Math.sin(.72*x+.4*y)+.035*Math.cos(y*1.7)+.02*Math.sin(2*x-y*2)+.16*Math.sin(x*.32+y*.47)+.006*Math.sin(6*x+2*y)*Math.cos(5*y)
 v+=.36*Math.exp(-((x-3.4)**2+(y-.1)**2)/3.2)
 for(const [a,b,r,h] of crater){const q=((x-a)**2+(y-b)**2)/(r*r);if(q<2)v+=h*(.28*Math.exp(-((q-1)**2)*12)-Math.max(0,1-q)**1.3)}
 return terrainDelta(x,y,w)+k*(v+clamp((r-12)/12)*(.8+1.4*Math.sin(.44*x+.21*y)*Math.sin(y*.38)+.08*Math.sin(x*2+y)))
}

// Sparse 10 cm bilinear basis functions. A node contributes exactly 0.01 m³
// per metre of height change. Negative coordinates use the same grid.
export const SCALE=10
export const inField=(x,y)=>Math.max(Math.abs(x),Math.abs(y))<=30
const STRIDE=1024,key=(i,j)=>i+STRIDE*j
export const terrainState=()=>({rev:0,trackRev:0,dz:{},pressure:{},spent:[]})
function* nodes(field){
 for(const [index,value] of Object.entries(field??{})){
  const j=Math.round(index/STRIDE)
  yield [(index-j*STRIDE)/SCALE,j/SCALE,value]
 }
}
export const terrainNodes=w=>nodes(w.terrain?.dz)
export const pressureNodes=w=>nodes(w.terrain?.pressure)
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
 for(const [a,b] of pressureNodes(w))if(Math.hypot(a-x,b-y)<1.4*radius)
  delete t.pressure[key(Math.round(a*SCALE),Math.round(b*SCALE))]
 t.rev++;t.trackRev++
}
export const stiffness=(x,y,w,b,D)=>reloadFactor(sample(w?.terrain?.pressure,x,y),b,D)
function move(t,k,dz){
 if(!dz)return
 t.dz[k]=(t.dz[k]||0)+dz
 if(k in t.pressure){
  delete t.pressure[k] // loose fill or newly exposed soil
  t.trackRev=(t.trackRev||0)+1
 }
}
// Contact coordinates match the six hubs in the renderer. Peak pressure
// saturates for repeated passes under the same load, independent of speed.
export function tread(w,r,W,length,width){
 const map=w.terrain.pressure,hx=Math.cos(r.a),hy=Math.sin(r.a),pressure=W/(width*length)
 // Sample both sides of each track, inset by half a grid cell.
 const edge=(width-1/SCALE)/2
 for(const x of [-.418,0,.418])for(const y of [-.457-edge,-.457+edge,.457-edge,.457+edge]){
  const i=Math.round((r.x+x*hx-y*hy)*SCALE),j=Math.round((r.y+x*hy+y*hx)*SCALE),k=key(i,j)
  if((map[k]||0)<pressure){
   map[k]=pressure
   w.terrain.trackRev=(w.terrain.trackRev||0)+1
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
 w.terrain.rev++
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
 if(!g.cut)return 0
 const t=w.terrain
 let spoil=0
 for(let i=g.left;i<g.left+g.span;i++){
  const dz=ground(i/SCALE,g.row/SCALE,w)-g.edge
  if(dz>0){move(t,key(i,g.row),-dz);spoil+=dz}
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
 t.rev++
 return kg
}
