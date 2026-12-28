// Assembly geometry exporter. Right-handed model space, Z up, distances in game metres.
const TAU=2*Math.PI
// Synchronous construction scope. The exporter, collision tests and low
// preset continue to request the original lightweight reference meshes.
export let detailed=false
export function withDetail(fn){
 const previous=detailed
 detailed=true
 try{return fn()}finally{detailed=previous}
}
export const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]],mul=(a,t)=>[a[0]*t,a[1]*t,a[2]*t]
const sub=(a,b)=>add(a,mul(b,-1)),norm=a=>mul(a,1/(Math.hypot(...a)||1)),cross=([x,y,z],[a,b,c])=>[y*c-z*b,z*a-x*c,x*b-y*a]
export const mix=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f)
const origin=[0,0,0],I=[1,0,0],J=[0,1,0],K=[0,0,1]
let offset,A,B,C,triangles=new Float32Array(786432),pos=0,bands,turns
const vec=(x,y,z)=>[x*A[0]+y*B[0]+z*C[0],x*A[1]+y*B[1]+z*C[1],x*A[2]+y*B[2]+z*C[2]]
const point=(x,y,z)=>add(offset,vec(x,y,z))
function push(p,x,y,z,fn){const old=[offset,A,B,C];offset=point(...p);[A,B,C]=[vec(...x),vec(...y),vec(...z)];fn();[offset,A,B,C]=old}
export function group(p,ang,fn,size=1){const c=size*Math.cos(ang),s=size*Math.sin(ang);push(p,[c,s,0],[-s,c,0],[0,0,size],fn)}
// Reuse a turned stock pattern with independent diameter and axial pitch.
export function stock(radial,axial,fn){push(origin,[radial,0,0],[0,radial,0],[0,0,axial],fn)}
export function tilt(p,a,fn){let s=Math.sin(a),c=Math.cos(a);push(p,I,[0,c,s],[0,-s,c],fn)}
export function along(a,b,fn,pin){
 const d=sub(b,a),z=norm(d)
 // Use the joint pin as the radial datum on an articulated link. Choosing
 // world up instead would flip the painted cylinder as it swings past vertical.
 const x=norm(cross(z,pin||(Math.abs(z[2])>.997?J:K)))
 push(a,x,cross(z,x),z,()=>fn(Math.hypot(...d)))
}
const colors=new Map()
function color(v){if(!colors.has(v)){let n=parseInt(v.replace('!',''),16);colors.set(v,[n>>16,(n>>8)&255,n&255])}return colors.get(v)}
function vert(p,r,g,b){
 if(pos+6>=triangles.length){let t=new Float32Array(triangles.length*2);t.set(triangles);triangles=t}
 triangles[pos++]=p[0];triangles[pos++]=p[1];triangles[pos++]=p[2];triangles[pos++]=r/255;triangles[pos++]=g/255;triangles[pos++]=b/255
}
function face(points,tint,flip=false){
 // The exporter always collects both sides. Compute the actual normals
 // once, on the final float32 positions in the packed geometry.
 const a=points[0],rgb=color(tint),r=Math.min(255,rgb[0]),g=rgb[1],b=rgb[2]
 for(let j=1;j<points.length-1;j++){vert(a,r,g,b);vert(points[j+(flip?1:0)],r,g,b);vert(points[j+(flip?0:1)],r,g,b)}
}
function solid(rings,tint,round=false){
 face(rings[rings.length-1],tint)
 face(rings[0],tint,true)
 for(let k=1;k<rings.length;k++){
 let a=rings[k-1],b=rings[k]
 if(round&&a.length>=10)bands?.push([pos/6,a.length,false])
 for(let i=0;i<a.length;i++){let j=(i+1)%a.length;face([a[i],a[j],b[j],b[i]],tint)}
 }
}
// Convex sections in matching vertex order, e.g. the two cut faces of a voussoir.
export function loft(rings,tint){
 solid(rings.map(r=>r.map(p=>point(...p))),tint)
}
// Rows of an open surface. Repeat a column explicitly to close a tube.
export function sheet(rings,tint){
 // The foil wraps close each row explicitly around local Z. Preserve their
 // common cut line through the small folds, including the unlit side.
 if(turns&&rings[0]?.length>3&&rings.every(row=>row[0]===row.at(-1)&&row.every(p=>p[2]===row[0][2]))){
  const profile=rings.map(row=>[row[0][2],Math.hypot(row[0][0],row[0][1])])
  turns.push({start:pos/6,n:rings[0].length-1,profile,scale:Math.hypot(...C),sweep:TAU,wrap:true})
 }
 let a
 for(const row of rings){
  const b=row.map(p=>point(...p))
  if(a)for(let i=1;i<b.length;i++)face([a[i-1],a[i],b[i],b[i-1]],tint)
  a=b
 }
}
export function box(x,y,z,w,l,h,tint,cut=0,bev=0){
 cut=Math.min(w*.45,l*.45,cut);bev=Math.min(h*.42,cut*.75,bev)
 const ring=(a,d=0)=>{let u=w/2-d,v=l/2-d,k=Math.max(.001,cut-d*.55)
 let pts=cut?[[-u+k,-v],[u-k,-v],[u,-v+k],[u,v-k],[u-k,v],[-u+k,v],[-u,v-k],[-u,-v+k]]:[[-u,-v],[u,-v],[u,v],[-u,v]]
 return pts.map(p=>point(x+p[0],y+p[1],z+a))}
 let m=h/2
 solid(bev?[ring(-m,bev),ring(-m+bev),ring(m-bev),ring(m,bev)]:[ring(-m),ring(m)],tint)
}
export function cyl(x,y,z,r,h,tint,n=16,bev=0){
 const ring=(a,R=r)=>Array.from({length:n},(_,i)=>point(x+R*Math.cos(TAU*i/n),y+R*Math.sin(TAU*i/n),z+a))
 let m=h/2;bev=Math.min(m*.86,bev)
 if(turns){
  const profile=bev?[[-m,r-bev],[-m+bev,r],[m-bev,r],[m,r-bev]]:[[-m,r],[m,r]]
  turns.push({start:pos/6,n,profile,scale:Math.hypot(...C),sweep:TAU,caps:true})
 }
 solid(bev?[ring(-m,r-bev),ring(-m+bev),ring(m-bev),ring(m,r-bev)]:[ring(-m),ring(m)],tint,true)
}
export function rod(a,b,r,col,n=12,pin){along(a,b,l=>cyl(0,0,l/2,r,l,col,n),pin)}
// Revolve an open [height, radius] profile about local Z. Trace the outside
// upwards, then come back down the inside for a hollow shell with a lip.
export function lathe(profile,tint,n=24,start=0,sweep=TAU){
 if(turns)turns.push({start:pos/6,n,profile,scale:Math.hypot(...C),sweep})
 const ring=([z,r])=>Array.from({length:n+1},(_,i)=>{
  const a=start+sweep*i/n
  return point(r*Math.cos(a),r*Math.sin(a),z)
 })
 let a=ring(profile[0])
 for(let k=1;k<profile.length;k++){
  const b=ring(profile[k])
  if(n>=10&&Math.abs(sweep)===TAU&&profile[k-1][1]&&profile[k][1])bands?.push([pos/6,n,sweep<0])
  for(let i=0;i<n;i++){
   const q=[a[i],a[i+1],b[i+1],b[i]]
   if(!profile[k-1][1])q.shift()
   if(!profile[k][1])q.pop()
   if(q.length>2)face(q,tint,sweep<0)
  }
  a=b
 }
}
// Any right-handed frame, for plates that are cut flat and mounted upright.
export function place(p,x,y,z,fn){push(p,x,y,z,fn)}
// Flat polygons in local coordinates, wound towards the outside.
export function facets(list,tint){for(const q of list)face(q.map(p=>point(...p)),tint)}
// A round section carried along a path. All rings have the same count.
export function swept(rings,tint){solid(rings.map(r=>r.map(p=>point(...p))),tint,true)}
// Emit unlit world-space triangles for the perspective renderer, including back faces.
export function geometry(fn,smoothBands,turnRanges,borrow=false){
 bands=smoothBands
 turns=turnRanges
 ;[offset,A,B,C]=[origin,I,J,K];pos=0
 try{fn();return borrow?triangles.subarray(0,pos):triangles.slice(0,pos)}finally{bands=turns=undefined}
}
