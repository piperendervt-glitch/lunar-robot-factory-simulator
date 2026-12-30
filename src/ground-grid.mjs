import {PlaneGeometry,BufferAttribute} from 'three'
import {SCALE} from './terrain.mjs'

// The full 10 cm working grid is surrounded by closed square rings.
// Match the two boundaries in angular order, including the dense middle
// of each side. A stretched row spanning 100 m could miss the entire
// slope supporting the remote reactor, even when its feet were correct.
export const N=385
const mid=(N-1)/2,segments=128
// Graded approaches have metre-scale features well beyond the square.
// Sample each ring from the same survey as the 10 cm cells. Retain
// twice the angular resolution through the approach to the workshops.
const fineEnd=240
const fineRows=(80-48)+(156-80)/2+(fineEnd-156)/4-1
function ringStep(r,trail){
 if(trail)return r<80?1:r<156?2:r<600?4:12
 return r<100?2:r<600?4:12
}
// Reuse a compact membership table on the excursion. Each wheel can
// touch the same 10 cm cell several times in one frame. This set holds
// only indices of the square centre and its neighbours, never the rings.
export function centreChanges(){
 const present=new Uint8Array(N*N),list=new Uint32Array(N*N)
 let epoch=1,size=0
 return {
  reset(){
   if(++epoch===256){present.fill(0);epoch=1}
   size=0
   return this
  },
  get size(){return size},
  has(i){return present[i]===epoch},
  add(i){
   if(present[i]!==epoch){present[i]=epoch;list[size++]=i}
   return this
  },
  [Symbol.iterator](){return list.subarray(0,size).values()}
 }
}
// Signed metres, relative to the original survey. The shader receives
// the same displacement as the geometry, including when a cut is filled.
export function putHeight(p,disturbed,base,i,dz){
 const z=Math.fround(base[i]+dz)
 if(p.getZ(i)===z&&disturbed.getX(i)===Math.fround(dz))return false
 p.setZ(i,z)
 disturbed.setX(i,dz)
 return true
}
export function axis(i,trail=false){
 const d=Math.abs(i)-13*SCALE
 if(trail&&d>0)return Math.sign(i)*(13+.5*d+Math.max(0,d-54)*.5)
 return d<=0?i/SCALE:Math.sign(i)*(13+.5*d+d*d/961)
}
// On a quadratic surface a triangle through the three exact heights
// has a mean vertical bias of (fxx*dx² + fyy*dy² + fxy*dx*dy)/12
// for our +XY diagonal. Estimate this from the unchanged survey and
// offset the coarse posts before drawing or seating rocks. Keep the
// working square and the stitch fixed. Skip pitch changes, where a
// plain second difference would mistake a constant slope for a bend.
export function fitTourSurface(base,p){
 for(let j=1;j<N-1;j++){
  const y=Math.abs(j-mid)
  if(y===130||y===184)continue
  for(let i=1;i<N-1;i++){
   const x=Math.abs(i-mid)
   if(x===130||x===184||x<130&&y<130)continue
   const k=i+N*j,z=base[k]
   const xx=base[k-1]+base[k+1]-2*z,yy=base[k-N]+base[k+N]-2*z
   const xy=(base[k-N+1]-base[k-N-1]+base[k+N-1]-base[k+N+1])*.25
   // Fit halfway towards the mean to retain accuracy at the posts.
   // Do not create new extrema or move a post by more than
   // 0.8 percent of the larger interval on sharp cut banks.
   const limit=x>184||y>184 ? .008 : .004
   const low=Math.min(z,base[k-1],base[k+1],base[k-N],base[k+N])
   const high=Math.max(z,base[k-1],base[k+1],base[k-N],base[k+N])
   const bias=Math.max(-limit,Math.min(limit,(xx+yy+xy)/24))
   p.setZ(k,Math.max(low,Math.min(high,z-bias)))
  }
 }
 for(let i=0;i<N*N;i++)base[i]=p.getZ(i)
}
// The fractional index of a distance from the centre, the inverse of axis().
export function indexAt(v,trail=false){
 const s=Math.abs(v)-13
 if(trail&&s>0)return Math.sign(v)*(13*SCALE+2*s-Math.max(0,s-27))
 return s<=0?v*SCALE:Math.sign(v)*(13*SCALE+480.5*(Math.sqrt(.25+4*s/961)-.5))
}
// Height of the triangles as they are drawn, which differ from the survey
// between two nodes. x and y count from the centre of the grid.
export function drawnHeight(p,x,y,trail=false){
 const u=indexAt(x,trail)+mid,v=mid-indexAt(y,trail)
 const i=Math.max(0,Math.min(N-2,Math.floor(u))),j=Math.max(0,Math.min(N-2,Math.floor(v)))
 const X=k=>axis(k-mid,trail),Y=k=>axis(mid-k,trail)
 const s=(x-X(i))/(X(i+1)-X(i)),t=(Y(j)-y)/(Y(j)-Y(j+1)),at=i+N*j
 const a=p.getZ(at),b=p.getZ(at+N),c=p.getZ(at+N+1),d=p.getZ(at+1)
 return s+t<=1?a+s*(d-a)+t*(b-a):c+(1-s)*(b-c)+(1-t)*(d-c)
}
// Elevation on the actual triangle under a distant jack. Between the
// square survey rings the angular and radial interpolation coordinates
// are not Cartesian. Split on the same diagonal as terrainMesh.
export function ringHeight(p,outer,x,y,survey,trail=false){
 const r=Math.max(Math.abs(x),Math.abs(y))
 // Outside the last regular ring of the tour only a display shell
 // remains. It has no regular row indices and supplies no contacts.
 if(r<(trail?49:50)||r>=(trail?2816:6400)||r>=768&&!outer)return survey
 let origin=50,spacing=2,row=0,first=N*N,width=segments
 if(r>=768){
  p=outer;first=0;origin=768;spacing=16
  if(r>=1280){row=32;origin=1280;spacing=64}
 }else if(trail){
  if(r<fineEnd){
   width=256
   origin=49;spacing=1
   if(r>=80){row=31;origin=80;spacing=2}
   if(r>=156){row=69;origin=156;spacing=4}
  }else{
   first+=1024*fineRows
   origin=fineEnd;spacing=4
   if(r>=600){row=(600-fineEnd)/4;origin=600;spacing=12}
  }
 }else if(r>=600){row=150;origin=600;spacing=12}
 else if(r>=100){row=25;origin=100;spacing=4}
 const band=Math.floor((r-origin)/spacing),low=origin+band*spacing
 const side=y===r?0:x===r?1:y===-r?2:3
 const u=(1+[x,-y,-x,y][side]/r)*width/2
 const i=Math.floor(u),s=u-i,t=(r-low)/spacing
 const n=width*4,k=(side*width+i)%n,j=(k+1)%n
 const base=first+n*(row+band)
 // The last fine row meets the coarse ring with three triangles
 // per coarse edge. Interpolate the two wedges and the middle fan.
 if(width===256&&low===fineEnd-spacing){
  const left=k-k%2,mid=p.getZ(base+left+1)
  const out=base+n,a=p.getZ(out+left/2),b=p.getZ(out+(left/2+1)%(n/2))
  const u=(s+k%2)*r
  if(u<=low*(1-t))return a*t+mid*u/low+p.getZ(base+left)*(1-t-u/low)
  if(2*r-u<=low*(1-t)){
   const v=(2*r-u)/low
   return b*t+mid*v+p.getZ(base+(left+2)%n)*(1-t-v)
  }
  const v=(u-low*(1-t))/(2*fineEnd)
  return mid*(1-t)+a*(t-v)+b*v
 }
 // Mirror the angular coordinate on the first half of each tour side.
 // The distant shell starts at 768 m and retains its original diagonal.
 const flip=trail&&r<768&&i<width/2
 const left=flip?j:k,right=flip?k:j
 const a=p.getZ(base+n+left),d=p.getZ(base+right)
 const along=(flip?1-s:s)*r/low
 if(along+t<=1)return p.getZ(base+left)*(1-along-t)+d*along+a*t
 const back=(flip?s:1-s)*r/(low+spacing)
 return a*back+d*(1-t)+p.getZ(base+n+right)*(t-back)
}
// Three's computeVertexNormals for plain arrays of a mesh this large.
export function faceNormals({index,attributes:{position,normal}}){
 const t=index.array,p=position.array,n=normal.array
 n.fill(0)
 for(let i=0;i<t.length;i+=3){
  const a=3*t[i],b=3*t[i+1],c=3*t[i+2]
  const ux=p[c]-p[b],uy=p[c+1]-p[b+1],uz=p[c+2]-p[b+2]
  const vx=p[a]-p[b],vy=p[a+1]-p[b+1],vz=p[a+2]-p[b+2]
  const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx
  n[a]+=x;n[a+1]+=y;n[a+2]+=z
  n[b]+=x;n[b+1]+=y;n[b+2]+=z
  n[c]+=x;n[c+1]+=y;n[c+2]+=z
 }
 for(let i=0;i<n.length;i+=3){
  const k=1/(Math.sqrt(n[i]*n[i]+n[i+1]*n[i+1]+n[i+2]*n[i+2])||1)
  n[i]*=k;n[i+1]*=k;n[i+2]*=k
 }
 normal.needsUpdate=true
}
export function terrainMesh(trail=false){
 const mesh=new PlaneGeometry(1,1,N-1,N-1)
 const indices=Array.from(mesh.index.array),xy=[]
 for(let j=0;j<N;j++)for(let i=0;i<N;i++)xy.push(axis(i-mid,trail),axis(mid-j,trail))
 const first=xy.length/2
 for(let r=48+ringStep(48,trail);r<=768;r+=ringStep(r,trail)){
  const segments=trail&&r<fineEnd?256:128
  const outer=xy.length/2,inner=outer-4*segments
  for(let side=0;side<4;side++){
   const row=side*segments
   const out=i=>outer+(row+i)%(4*segments)
   const edge=i=>[i,N-1+i*N,N*N-1-i,(N-1-i)*N][side]
   let k=0
   for(let i=0;i<segments;i++){
    const q=2*i/segments-1
    const [x,y]=[[q,1],[1,-q],[-q,-1],[-1,q]][side]
    xy.push(r*x,r*y)
    const a=out(i),b=out(i+1)
    if(outer===first){
     while(k<N-1&&axis(k+1-mid,trail)/48<=q+1/segments){
      indices.push(edge(k),edge(k+1),a)
      k++
     }
     indices.push(a,edge(k),b)
     if(i===segments-1)while(k<N-1){
      indices.push(edge(k),edge(k+1),b)
      k++
     }
    }else if(trail&&r===fineEnd){
     const prior=j=>outer-1024+(2*(row+i)+j)%1024
     indices.push(prior(0),prior(1),a,a,prior(1),b,b,prior(1),prior(2))
    }else{
     const c=inner+row+i,d=inner+(row+i+1)%(4*segments)
     // Radial edges lean away from the side midpoint. Split across
     // the shorter diagonal to avoid long, obtuse facets at corners.
     if(trail&&i<segments/2)indices.push(c,d,b,c,b,a)
     else indices.push(c,d,a,a,d,b)
    }
   }
  }
 }
 mesh.setIndex(indices)
 for(const [name,n] of [['position',3],['normal',3],['uv',2]])
  mesh.setAttribute(name,new BufferAttribute(new Float32Array(n*xy.length/2),n))
 return {mesh,xy:new Float32Array(xy)}
}
