// Loose fragments below the catalogue limit. A cell owns its samples even
// when the camera crosses a pole or the longitude seam. No solver state.
import * as T from 'three'
import {WORLD,nearby,radius} from './ryugu-world.mjs'
import {footprint} from './ryugu-boulders.mjs'

const {PI,sin,cos,asin,sqrt,abs,min,max,floor,round,imul}=Math,rad=PI/180
function random(seed){
 seed=imul(seed^seed>>>16,0x7feb352d)
 seed=imul(seed^seed>>>15,0x846ca68b)
 return ((seed^seed>>>16)>>>0)/4294967296
}

// A handful of small convex hulls. Offset the crowns, vary the number
// of edges, and tip some of the split faces almost down to the bed.
function fragment(type){
 const points=[],rough=type%2===0,rim=4+type%3,crown=3+(type>>1)
 const rand=i=>random(21991*type+i)
 function ring(n,reach,z,offset){
  for(let i=0;i<n;i++){
   const j=offset+i*3,t=2*PI*(i+rand(j)*.55)/n+offset
   const r=reach*(.79+.21*rand(j+1)),x=r*cos(t),y=r*sin(t)
   points.push(new T.Vector3(x+(offset===60?.32*rand(90)-.16:0),y,
    z+(rand(j+2)-.5)*(rough?.21:.09)+x*(type===3?.6:.18)))
  }
 }
 ring(4,.42,-.31,1)
 ring(rim,.55,.12,30)
 ring(crown,rough?.29:.39,rough?.47:.36,60)
 let span=0
 for(const p of points)for(const q of points)span=max(span,p.distanceTo(q))
 for(const p of points)p.divideScalar(span)
 const faces=[]
 for(let i=0;i<points.length;i++)for(let j=i+1;j<points.length;j++)for(let k=j+1;k<points.length;k++){
  const a=points[i],b=points[j],c=points[k]
  const n=b.clone().sub(a).cross(c.clone().sub(a)).normalize(),reverse=n.dot(a)<0
  if(reverse)n.negate()
  if(points.every(p=>n.dot(p)<=n.dot(a)+1e-8))faces.push({n,vertices:reverse?[a,c,b]:[a,b,c]})
 }
 const pos=[],normals=[],colors=[]
 for(const {n,vertices} of faces)for(const p of vertices){
  // Keep broken edges sharp while hiding diagonals on a common face.
  const normal=new T.Vector3()
  for(const f of faces)if(f.vertices.includes(p)&&n.dot(f.n)>(rough?.42:.88))normal.add(f.n)
  pos.push(...p.toArray())
  normals.push(...normal.normalize().toArray())
  const k=(rough?.94:1.06)*min(1,.81+1.25*p.z)
  colors.push(.046*k,.045*k,.044*k)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 g.setAttribute('kind',new T.BufferAttribute(new Float32Array(pos.length/3).fill(rough?1:2),1))
 return g
}

const shapes=Array.from({length:6},(_,i)=>fragment(i))
const limit=52,base=2.6,reach=44
export const stoneRange=`min(${limit}.,${base}+${reach}.*d)`
// Diameter in metres, cell width in metres, and expected count per
// square metre multiplied by the squared lower diameter of each band.
const bands=[[.041,1.5,.18],[.082,2,.24],[.164,3,.27],[.328,5,.22],[.656,7,.098],[1.312,9,.025]]
function tile(key,lo,width,density,south,step,west,dlon,relief){
 const hi=min(1.99,lo*2),lat0=south+step/2
 const sin0=sin(south*rad),span=sin((south+step)*rad)-sin0
 const rocks=nearby({lat:lat0,lon:west+dlon/2},1.6*width+.34+1.4*hi)
 for(const b of rocks)b.edge=footprint(b)
 const expected=density*(step*rad*WORLD.mean)*(dlon*rad*WORLD.mean*cos(lat0*rad))/(lo*lo)
 const samples=floor(expected+random(key))
 const matrices=new Float32Array(16*samples*(rocks.length?lo<.33?3:2:1)),colors=new Float32Array(3*matrices.length/16)
 const parts=[],shift=floor(random(key+1)*shapes.length)
 let count=0
 for(let shape=0;shape<shapes.length;shape++){
  const begin=count
  for(let i=(shape+shift)%shapes.length;i<matrices.length/16;i+=shapes.length){
   const h=imul(key,0x9e3779b1)+i*16
   const lat=abs(lat0)>80?asin(sin0+span*random(h))/rad:south+step*random(h)
   const lon=west+dlon*random(h+1),r=radius(lat,lon)
   const cb=cos(lat*rad),sb=sin(lat*rad),ca=cos(lon*rad),sa=sin(lon*rad)
   const x=ca*cb,y=sa*cb,z=sb
   const d=lo/sqrt(1-random(h+2)*(1-(lo/hi)**2))
   let gap=Infinity
   for(const b of rocks){
    const u=b.u
    const dist=.5*(b.r+r)*sqrt((x-u[0])**2+(y-u[1])**2+(z-u[2])**2)
    if(dist-b.a<=.34+1.4*d)gap=min(gap,dist-b.edge(x,y,z))
   }
   // Extra samples are talus, restricted to strips at the
   // foot. Keep a margin around the clipped, buried boulder rim.
   if(gap<.6*d+.009||i>=samples&&gap>.34+1.4*d||i>=2*samples&&gap>.2+d)continue
   const dl=.04/(rad*r),da=dl/max(.0001,cb)
   const e=(radius(lat,lon+da)-radius(lat,lon-da))/.08
   const n=(radius(min(90,lat+dl),lon)-radius(max(-90,lat-dl),lon))/.08
   const t=random(h+3)*2*PI,c=cos(t),s=sin(t),slope=e*c+n*s
   const a=1/sqrt(1+slope*slope),b=1/sqrt(1+e*e+n*n)
   // Rotate a tangent in the local slope plane. The third column is
   // the measured terrain normal, with no tilt from the large rocks.
   const xx=a*(-sa*c-ca*sb*s+x*slope),xy=a*(ca*c-sa*sb*s+y*slope),xz=a*(cb*s+z*slope)
   const zx=b*(x+e*sa+n*ca*sb),zy=b*(y-e*ca+n*sa*sb),zz=b*(z-n*cb)
   const w=d*(.49+.5*random(h+4)),height=d*(.43+.57*random(h+5))
   const bed=r+(relief?relief(x*r,y*r,z*r):0)-height*(.02+.1*random(h+6))
   const m=count*16
   matrices[m]=d*xx;matrices[m+1]=d*xy;matrices[m+2]=d*xz
   matrices[m+4]=w*(zy*xz-zz*xy);matrices[m+5]=w*(zz*xx-zx*xz);matrices[m+6]=w*(zx*xy-zy*xx)
   matrices[m+8]=height*zx;matrices[m+9]=height*zy;matrices[m+10]=height*zz
   matrices[m+12]=bed*x;matrices[m+13]=bed*y;matrices[m+14]=bed*z;matrices[m+15]=1
   const k=(.85+.3*random(h+7))*min(1,.64+gap)
   colors[count*3]=colors[count*3+1]=colors[count*3+2]=k
   count++
  }
  parts.push({matrices:matrices.subarray(begin*16,count*16),colors:colors.subarray(begin*3,count*3)})
 }
 return parts
}

let cache=new Map(),previousRelief
export function stones(focus,relief){
 const r=radius(focus.lat,focus.lon),next=new Map(),counts=shapes.map(()=>0)
 if(previousRelief!==relief)cache.clear()
 previousRelief=relief
 for(let band=0;band<bands.length;band++){
  const [lo,width,density]=bands[band],rows=round(PI*WORLD.mean/width),step=180/rows
  // Include two metres of travel past the shader's outer fade radius.
  const angle=asin((min(limit,base+reach*lo*2)+2.1)/r),cap=sin(angle/2)**2
  const first=max(0,floor((focus.lat+90-angle/rad)/step)),last=min(rows-1,floor((focus.lat+90+angle/rad)/step))
  for(let i=first;i<=last;i++){
   const south=i*step-90,north=south+step,cols=round(2*rows*cos((south+step/2)*rad)),dlon=360/cols
   // Bound the covered longitude via the haversine, including rows
   // around either pole where every longitude may need to be drawn.
   const delta=max(0,south-focus.lat,focus.lat-north)
   const den=cos(focus.lat*rad)*cos(max(abs(south),abs(north))*rad)
   const half=den<1e-10?180:2*asin(sqrt(min(1,max(0,(cap-sin(delta*rad/2)**2)/den))))/rad
   const begin=floor((focus.lon-half)/dlon),end=min(begin+cols-1,floor((focus.lon+half)/dlon))
   for(let k=begin;k<=end;k++){
    const j=(k%cols+cols)%cols,key=band*4000000+i*2048+j
    const batch=cache.get(key)??tile(key,lo,width,density,south,step,j*dlon,dlon,relief)
    next.set(key,batch)
    for(let t=0;t<counts.length;t++)counts[t]+=batch[t].matrices.length/16
   }
  }
 }
 cache=next
 const a=focus.lon*rad,b=focus.lat*rad
 const center=new T.Vector3(r*cos(a)*cos(b),r*sin(a)*cos(b),r*sin(b))
 return shapes.map((shape,i)=>{
  // Every matrix is supplied, so skip initializing all to identity.
  const mesh=new T.InstancedMesh(shape,null,0)
  // One conservative bound covers all rows, even across the greatest
  // terrain relief. Avoid a per-instance sphere pass on each rebuild.
  mesh.boundingSphere=new T.Sphere(center.clone(),256)
  mesh.count=counts[i]
  mesh.instanceMatrix=new T.InstancedBufferAttribute(new Float32Array(counts[i]*16),16)
  mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(counts[i]*3),3)
  let offset=0
  for(const batch of next.values()){
   const part=batch[i]
   mesh.instanceMatrix.array.set(part.matrices,offset*16)
   mesh.instanceColor.array.set(part.colors,offset*3)
   offset+=part.matrices.length/16
  }
  return mesh
 })
}
