// Reference-pose sheet coordinates. Only the temporary index is welded.
// The order of the non-indexed corners is also the address used by baked
// exposure, the projection cameras, dust and moving links.
import {BufferAttribute,Vector3} from 'three'
import {panelCount,serial} from './panel-layout.mjs'

const tau=2*Math.PI,sharp=Math.cos(Math.PI/6),far=1000
const next=i=>i%3===2?i-2:i+1
const root=(sets,i)=>{
 while(sets[i]!==i)i=sets[i]=sets[sets[i]]
 return i
}
function join(sets,i,j){
 i=root(sets,i);j=root(sets,j)
 sets[Math.max(i,j)]=Math.min(i,j)
}
function random(i){
 i=Math.imul(i^(i>>>16),0x7feb352d)
 i=Math.imul(i^(i>>>15),0x846ca68b)
 return ((i^(i>>>16))>>>0)/4294967296
}

// A 0.05 mm grid. Resolve hash collisions by checking the full integer
// triple, including negative and distant coordinates.
function corners(p){
 const positions=new Map(),q=Int32Array.from(p,x=>Math.round(x*20000))
 const ids=new Int32Array(p.length/3)
 for(let i=0;i<q.length;i+=3){
  const x=q[i],y=q[i+1],z=q[i+2]
  let key=Math.imul(x,73856093)^Math.imul(y,19349663)^Math.imul(z,83492791)
  for(;;key++){
   const j=positions.get(key)
   if(j===undefined){positions.set(key,i);ids[i/3]=i/3;break}
   if(x===q[j]&&y===q[j+1]&&z===q[j+2]){ids[i/3]=j/3;break}
  }
 }
 return ids
}

// Recover the exact correspondence of each emitted facet to its two
// profile stations. A pole has just one triangle instead of a split quad.
function bands(turns){
 const band=[]
 for(const turn of turns){
  const {n,profile,scale}=turn
  let t=turn.start/3
  if(turn.caps){
   for(let j=0;j<2;j++){
    const cap={turn,flat:true}
    for(let i=0;i<n-2;i++)band[t++]=cap
   }
  }
  for(let k=1;k<profile.length;k++){
   const [z0,r0]=profile[k-1],[z1,r1]=profile[k]
   const count=turn.wrap||r0&&r1?2:r0||r1?1:0
   const row={turn,start:t*3,step:count*3,fromPole:r0===0,z0:z0*scale,z1:z1*scale,r:(r0+r1)*scale/2,flat:z0===z1}
   for(let i=0;i<n*count;i++)band[t++]=row
  }
 }
 return band
}

function topology(p,color,band,dist){
 const ids=corners(p),n=ids.length,edges=new Map(),crease=new Int8Array(n)
 const charts=Int32Array.from({length:n/3},(_,i)=>i),parts=charts.slice()
 const normal=new Float32Array(n),twiceArea=new Float32Array(n/3)
 const a=new Vector3(),b=new Vector3(),c=new Vector3()
 for(let i=0;i<n;i+=3){
  a.fromArray(p,3*i);b.fromArray(p,3*i+3).sub(a);c.fromArray(p,3*i+6).sub(a)
  twiceArea[i/3]=b.cross(c).length()
  b.normalize().toArray(normal,i)
 }
 // Each half-edge is indexed by the opposite corner, so its barycentric
 // distance is just the interpolated altitude at that one corner.
 crease.fill(1)
 for(let i=0;i<n;i++){
  const j=next(i),k=next(j),x=ids[j],y=ids[k],key=y*n+x
  const h=edges.get(key)
  if(h===undefined){edges.set(x*n+y,i);continue}
  edges.delete(key)
  const f=Math.floor(i/3),g=Math.floor(h/3)
  join(parts,f,g)
  a.fromArray(normal,3*f);b.fromArray(normal,3*g)
  const dot=a.dot(b),row=band[f]
  const same=color[3*i]===color[3*h]&&color[3*i+1]===color[3*h+1]&&color[3*i+2]===color[3*h+2]
  if(same&&(dot>sharp+1e-6||row&&row===band[g]&&!row.flat&&!row.turn.wrap)){
   join(charts,f,g)
   crease[i]=crease[h]=0
  }else{
   // Coplanar paint changes bound a chart but do not round the sheet.
   c.fromArray(p,3*i).sub(a.fromArray(p,3*j))
   crease[i]=crease[h]=dot>.999999?2:c.dot(b)>0?-1:1
  }
 }
 const recess=[]
 for(let i=0;i<n;i++)if(Math.abs(crease[i])===1){
  const j=next(i),k=next(j),f=Math.floor(i/3)
  const length=a.fromArray(p,3*j).distanceTo(b.fromArray(p,3*k))
  const height=length?twiceArea[f]/length:0
  if(crease[i]<0){recess.push(i,height);continue}
  const d=9*f+i%3
  dist[d]=dist[d+3]=dist[d+6]=0
  dist[3*i+i%3]=height
 }
 const groups=[]
 for(let f=0;f<charts.length;f++)(groups[root(charts,f)]??=[]).push(f)
 return {groups,parts,normal,crease,recess:new Float32Array(recess)}
}

// Short, uncharted machine parts only need the three convex distances.
// Use the same crease classification as the unfolded stock. This keeps
// diagonals of a planar face out of the specular response.
export function convexDistances(g){
 if(g.attributes.edgeDist)return
 const p=g.attributes.position.array
 const d=new Float32Array(p.length).fill(far)
 topology(p,g.attributes.color.array,[],d)
 g.setAttribute('edgeDist',new BufferAttribute(d,3))
}

// Fill otherwise unused lanes near a fan diagonal with distances to the
// neighbouring boundary lines. Never extend one through a re-entrant corner.
function completeFan(faces,rim,uv,dist,crease){
 if(faces.length<2||rim.length>128||faces.length*rim.length>32768)return
 const lines=[]
 for(const i of rim){
  const j=4*next(i),k=4*next(next(i))
  let x=uv[j+1]-uv[k+1],y=uv[k]-uv[j]
  const l=Math.hypot(x,y)
  if(!l)continue
  x/=l;y/=l
  const h=x*uv[j]+y*uv[j+1]
  if(x*uv[4*i]+y*uv[4*i+1]>=h)lines.push({x,y,h,owner:Math.floor(i/3)})
 }
 const required=[0,0,0],free=[],optional=[]
 for(const f of faces){
  // A fan rooted on the perimeter has a third boundary vertex opposite
  // the rim. Reserve an interpolant for it, even across a very long fan.
  const start=9*f
  free.length=optional.length=0
  for(let k=0;k<3;k++)if(crease[3*f+k]!==1)free.push(start+k)
  required.fill(-1)
  for(const {x,y,h,owner} of lines){
   if(f===owner)continue
   const j=12*f
   const a=x*uv[j]+y*uv[j+1]-h,b=x*uv[j+4]+y*uv[j+5]-h,c=x*uv[j+8]+y*uv[j+9]-h
   const lo=Math.min(a,b,c)
   if(Math.abs(lo)>.00001)continue
   const v=lo===a?0:lo===b?1:2
   if(crease[next(3*f+v)]!==1&&crease[next(next(3*f+v))]!==1){
    if(required[v]<0&&free.length)required[v]=free.pop()
    const k=required[v]
    if(k<0)continue
    dist[k]=Math.min(dist[k],Math.max(0,a))
    dist[k+3]=Math.min(dist[k+3],Math.max(0,b))
    dist[k+6]=Math.min(dist[k+6],Math.max(0,c))
   }else optional.push([a,b,c,a+b+c])
  }
  // Keep the closest neighbouring lines in the remaining lanes.
  if(optional.length>free.length)optional.sort((a,b)=>b[3]-a[3])
  while(free.length&&optional.length){
   const k=free.pop(),line=optional.pop()
   for(let j=0;j<3;j++)dist[k+3*j]=Math.max(0,line[j])
  }
 }
}

function planar(faces,p,normal,crease,uv,dist,cap,info){
 const a=new Vector3(),b=new Vector3(),u=new Vector3(),v=new Vector3(),axis=new Vector3()
 let longest=0,borders=0
 const rim=[]
 for(const f of faces){
  axis.add(a.fromArray(normal,3*f))
  for(let i=3*f;i<3*f+3;i++)if(crease[i]){
   borders++
   if(crease[i]===1)rim.push(i)
   a.fromArray(p,3*next(i));b.fromArray(p,3*next(next(i))).sub(a)
   if(b.lengthSq()>longest*1.00001){longest=b.lengthSq();u.copy(b)}
  }
 }
 if(!longest||!axis.lengthSq())return 0
 axis.normalize()
 // Allow shallow embossing (the foil skirts are folded by up to 32°).
 // Reject strongly curved charts where this projection would fold over.
 for(const f of faces)if(a.fromArray(normal,3*f).dot(axis)<.8)return 0
 v.crossVectors(axis,u).normalize()
 u.crossVectors(v,axis)
 let left=Infinity,right=-Infinity,top=-Infinity,bottom=Infinity
 for(const f of faces)for(let i=3*f;i<3*f+3;i++){
  a.fromArray(p,3*i)
  const x=a.dot(u),y=a.dot(v)
  left=Math.min(left,x);right=Math.max(right,x)
  bottom=Math.min(bottom,y);top=Math.max(top,y)
 }
 const w=right-left,h=top-bottom
 // Local Z is up. Orient the stencil without changing either chart axis.
 // On horizontal sheets retain the orientation of the reference edge.
 const rotation=Math.abs(u.z)>Math.abs(v.z)?(u.z<0?3:4):(v.z<-.001?2:1)
 if(Math.min(w,h)>=.22)info[12*faces[0]+3]=rotation
 let rectangle=borders===4&&rim.length===4
 for(const f of faces)for(let i=3*f;i<3*f+3;i++){
  a.fromArray(p,3*i)
  const x=a.dot(u)-left,y=a.dot(v)-bottom
  uv[4*i]=x;uv[4*i+1]=y;uv[4*i+2]=w;uv[4*i+3]=h
  if(Math.min(x,w-x)>1e-5||Math.min(y,h-y)>1e-5)rectangle=false
 }
 // For a rectangular plate the fragment shader uses all four UV limits.
 if(rectangle)return 1
 completeFan(faces,rim,uv,dist,crease)
 return cap?3:0
}

const quadU=[0,1,1,0,1,0],quadV=[0,0,1,0,1,1],flipped=[0,2,1,3,5,4]
const fromU=[.5,1,0],fromV=[0,1,1],toU=[0,1,.5],toV=[0,0,1]
function unwrap(faces,band,uv,info,crease,dist){
 let lo=Infinity,hi=-Infinity,r=0
 const turn=band[faces[0]].turn
 for(const f of faces){
  const b=band[f]
  if(b?.turn!==turn||b.flat)return 0
  lo=Math.min(lo,b.z0,b.z1);hi=Math.max(hi,b.z0,b.z1)
  r+=b.r
 }
 const w=Math.abs(turn.sweep)*r/faces.length,h=hi-lo
 if(!w||!h)return 0
 for(const f of faces){
  const b=band[f]
  const U=b.step===6?quadU:b.fromPole?fromU:toU
  const V=b.step===6?quadV:b.fromPole?fromV:toV
  for(let i=3*f;i<3*f+3;i++){
   const col=Math.floor((i-b.start)/b.step),j=(i-b.start)%b.step,k=turn.sweep<0?flipped[j]:j
   uv[4*i]=(col+U[k])*w/turn.n;uv[4*i+1]=(V[k]?b.z1:b.z0)-lo
   uv[4*i+2]=w;uv[4*i+3]=h
   info[4*i+3]=far
  }
 }
 // Across each diagonal also carry the opposite convex end of the quad.
 for(const f of faces){
  const b=band[f]
  if(b.step!==6)continue
  const first=(3*f-b.start)%6===0,j=3*f+(first?3:-3)
  const other=j+(first?0:turn.sweep<0?1:2)
  if(crease[other]!==1)continue
  const channel=first?(turn.sweep<0?2:1):(turn.sweep<0?1:2)
  if(crease[3*f+channel])continue
  const y=uv[4*next(other)+1],height=dist[3*other+other%3]
  for(let i=3*f;i<3*f+3;i++)info[4*i+3]=uv[4*i+1]===y?0:height
 }
 return Math.abs(turn.sweep)===tau?2:4
}

// Keep only weak handles to identical wheels, rails, tools and replacement
// geometries. Independent BufferAttributes let each GPU buffer be disposed.
const cache=new Map()
const reference=new WeakMap()
// Keep the undeformed positions for moving links and rolls. Exposure
// may first be requested after chart preparation and a change of pose.
export function retainPose(g,full){
 if(g.userData.detailed&&!reference.has(g))
  reference.set(g,full||g.attributes.position.array.slice())
}
export const positions=g=>reference.get(g)||g.attributes.position.array
function signature(p,c){
 const bits=new Int32Array(p.buffer,p.byteOffset,p.length)
 let h=p.length
 for(let i=0;i<bits.length;i+=3){
  h=Math.imul(h^bits[i],16777619)
  h=Math.imul(h^bits[i+1],16777619)
  h=Math.imul(h^bits[i+2],16777619)
  h=Math.imul(h^(c[i]*65535),16777619)
 }
 return h
}
function equal(a,b){
 if(a.length!==b.length)return false
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return false
 return true
}
export function attachCharts(g){
 const {position,color,chart}=g.attributes
 if(chart||!g.userData.detailed||!position||!color||g.index)return g
 const p=positions(g),c=color.array,n=position.count,turns=g.userData.turns||[]
 const key=signature(p,c),previous=cache.get(key)?.deref()
 if(previous&&equal(p,positions(previous))&&equal(c,previous.attributes.color.array)
    &&JSON.stringify(turns)===JSON.stringify(previous.userData.turns||[])){
  for(const name of ['chart','chartInfo','edgeDist']){
   const a=previous.attributes[name]
   g.setAttribute(name,new BufferAttribute(a.array,a.itemSize))
  }
  g.userData.recess=previous.userData.recess
 }else{
  const band=bands(turns),uv=new Float32Array(4*n),info=new Float32Array(4*n)
  const dist=new Float32Array(3*n).fill(far)
  const {groups,parts,normal,crease,recess}=topology(p,c,band,dist)
  // Parallel equal rollers and a long orange side guard in one assembly.
  // Limit the painted warning to the two guards next to the nip points.
  const rollers=turns.filter(t=>t.caps&&t.profile.length===2&&
   t.profile[0][1]===.05&&t.profile[1][1]===.05&&Math.abs(t.profile[1][0]-t.profile[0][0]-.64)<1e-5)
  const labels=new Map()
  for(const faces of groups)if(faces){
   const f=faces[0],b=band[f]
   const cap=b&&b.turn.n>=5&&Math.abs(b.turn.sweep)===tau
   const kind=(b&&!b.flat&&unwrap(faces,band,uv,info,crease,dist))||planar(faces,p,normal,crease,uv,dist,cap,info)
   const component=root(parts,f),seed=random(key^f),part=random(key^component^0x318b27)
   if((kind<2||kind===3)&&info[12*f+3]){
    const id=g.attributes.finish?.array[9*f]%32
    const w=uv[12*f+2],h=uv[12*f+3],short=Math.min(w,h)
    const a=short<.35?w:w/panelCount(w),height=short<.35?h:h/panelCount(h)
    const metal=g.attributes.surf?.array[9*f],emit=g.attributes.surf?.array[9*f+2]
    const eligible=id===1?metal>.99&&kind<2&&short>.55:
     id===3?c[9*f]<=.4:id===11?metal<=.9:id===7||id===13?!emit:[2,6,12,14].includes(id)
    // Only a closed end or a fan reaching the pole can carry a full stencil.
    const solid=kind!==3||short>.55&&(!b.step||b.step===3)
    const rotation=info[12*f+3]
    info[12*f+3]=0
    if(eligible&&solid){
     const big=Math.min(a,height)>=.45,area=a*height+(big?1:0)
     const nx=Math.abs(normal[3*f]),ny=Math.abs(normal[3*f+1]),nz=Math.abs(normal[3*f+2])
     const axis=nx>=ny&&nx>=nz?0:ny>=nz?1:2
     const sign=normal[3*f+axis]<0?-1:1
     const item={faces,rotation,part,big,area,light:id===6,side:2*axis+(sign<0?1:0),out:sign*p[9*f+axis]}
     const best=labels.get(component)
     if(!best||area>best.area+1e-6)labels.set(component,{area,items:[item]})
     else if(Math.abs(area-best.area)<1e-6&&best.items.length<2)best.items.push(item)
    }
   }
   for(const t of faces)for(let j=t*12;j<t*12+12;j+=4){
    info[j]=seed;info[j+1]=kind;info[j+2]=part
    if(kind===1&&rollers.length===9&&g.attributes.finish?.array[9*f]===43&&
            uv[f*12+2]>.85&&uv[f*12+3]>=.12)info[j+3]=-1
   }
  }
  // Flat plates and solid ends share the orientation lane. Curved
  // walls retain their original interpolated distance to the rim.
  // One two-digit serial per assembly, painted once on each of its six
  // sides that has a large carrier: white paint first (dark ink reads
  // furthest), then the outermost face, then the larger panel. The lane
  // holds the orientation (1..4) plus 16 times the digits. Every other
  // label keeps its plate and arrow (5..8).
  const sides=new Map()
  const better=(a,b)=>!b||(a.light!==b.light?a.light:
   Math.abs(a.out-b.out)>.01?a.out>b.out:a.area>b.area+1e-6)
  for(const {items} of labels.values())for(const item of items)
   if(item.big&&better(item,sides.get(item.side)))sides.set(item.side,item)
  let lead
  for(const item of sides.values())
   if(!lead||(item.light!==lead.light?item.light:item.area>lead.area+1e-6))lead=item
  const numbered=new Set(sides.values()),digits=lead?16*serial(Math.fround(lead.part)):0
  for(const {items} of labels.values())for(const item of items){
   const lane=item.rotation+(numbered.has(item)?digits:4)
   for(const t of item.faces)for(let j=t*12+3;j<t*12+12;j+=4)info[j]=lane
  }
  g.setAttribute('chart',new BufferAttribute(uv,4))
  g.setAttribute('chartInfo',new BufferAttribute(info,4))
  g.setAttribute('edgeDist',new BufferAttribute(dist,3))
  // Sparse (opposite vertex, altitude in metres) for later dust deposition.
  g.userData.recess=recess
 }
 if(cache.size>=512)cache.delete(cache.keys().next().value)
 cache.set(key,new WeakRef(g))
 return g
}
