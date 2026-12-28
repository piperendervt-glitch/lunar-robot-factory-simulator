// Bakes one room: node tools/rooms/bake.mjs home [draft]
// Builds the model, unwraps its large faces, traces the light of its lamps
// with all returns, surveys where one can stand, and writes src/rooms/<name>.bin
// plus two light maps, which encode.py turns into WebP.
import {Worker} from 'node:worker_threads'
import {writeFileSync,mkdirSync} from 'node:fs'
import {packed} from './pack.mjs'
import {performance} from 'node:perf_hooks'
import {buildTree,tracer} from './trace.mjs'
import {stock,finishes,pictures,finishOf} from './kit.mjs'

const name=process.argv[2],draft=process.argv[3]==='draft'
const {room}=await import('./'+name+'.mjs'),W=draft?2048:room.map||2048
const t0=performance.now(),tick=m=>console.log(((performance.now()-t0)/1000).toFixed(1)+' s',m)
const shared=(T,n)=>new T(new SharedArrayBuffer(n*T.BYTES_PER_ELEMENT))
const {hypot,floor,ceil,max,min,abs,PI}=Math

const raw=stock(room.build)
// Drop slivers. Read the finish back from its colour.
let n=0
// Clear glass stops no light worth counting. It is set aside here and drawn
// last, over the rest.
const clear=[]
// A leaf tells its place on the blade in the second byte of its colour.
const code0=new Uint8Array(raw.length/18),turn0=new Uint8Array(raw.length/18);let lastCode=-1,lastRaw=-9
const P0=new Float32Array(raw.length/2),mat0=new Uint8Array(raw.length/18),FN=new Float32Array(raw.length/6)
for(let i=0;i<raw.length;i+=18){
 const cd=Math.round(raw[i+4]*255),second=cd&&cd===lastCode&&lastRaw===i-18;lastCode=second?-1:cd;lastRaw=i
 const p=[0,1,2].map(k=>[raw[i+6*k],raw[i+6*k+1],raw[i+6*k+2]]),u=p[1].map((v,k)=>v-p[0][k]),v=p[2].map((q,k)=>q-p[0][k])
 const c=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],a=hypot(...c)
 if(a<1e-9)continue
 const own=finishOf(Math.round(raw[i+5]*255))
 if(finishes[own].two===3){clear.push({p,n:c.map(v=>v/a),m:own});continue}
 p.forEach((q,k)=>q.forEach((x,j)=>{P0[9*n+3*k+j]=x}))
 for(let k=0;k<3;k++)FN[3*n+k]=c[k]/a
 code0[n]=cd;turn0[n]=second?1:0
 mat0[n]=own;n++
}
const P=shared(Float32Array,9*n);P.set(P0.subarray(0,9*n))
const mat=shared(Uint8Array,n);mat.set(mat0.subarray(0,n))
const leafy=Uint8Array.from(finishes,f=>f.two===2?1:0)
tick(n+' triangles')
// Corner normals, smooth below 38 degrees within one finish.
const key=(i)=>Math.round(P[i]*5000)+','+Math.round(P[i+1]*5000)+','+Math.round(P[i+2]*5000)
const corners=new Map(),keys=new Array(3*n)
for(let t=0;t<n;t++)for(let k=0;k<3;k++){const q=key(9*t+3*k)+','+mat[t];keys[3*t+k]=q;let l=corners.get(q);if(!l)corners.set(q,l=[]);l.push(t)}
const VN=new Float32Array(9*n),areaOf=t=>{const o=9*t,u=[0,1,2].map(k=>P[o+3+k]-P[o+k]),v=[0,1,2].map(k=>P[o+6+k]-P[o+k]);return hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0])/2}
const area=Float32Array.from({length:n},(_,t)=>areaOf(t))
for(let t=0;t<n;t++)for(let k=0;k<3;k++){
 let x=0,y=0,z=0
 for(const s of corners.get(keys[3*t+k])){const d=FN[3*t]*FN[3*s]+FN[3*t+1]*FN[3*s+1]+FN[3*t+2]*FN[3*s+2];if(d>(leafy[mat[t]]?-2:.788)){const a=area[s]+1e-7;x+=a*FN[3*s];y+=a*FN[3*s+1];z+=a*FN[3*s+2]}}
 const l=hypot(x,y,z)||1;VN[9*t+3*k]=x/l;VN[9*t+3*k+1]=y/l;VN[9*t+3*k+2]=z/l
}
// Charts: coplanar faces of one finish joined over shared edges.
const parent=Int32Array.from({length:n},(_,i)=>i),find=i=>{while(parent[i]!==i)i=parent[i]=parent[parent[i]];return i}
{const edges=new Map()
for(let t=0;t<n;t++)for(let k=0;k<3;k++){
 const a=keys[3*t+k],b=keys[3*t+(k+1)%3],e=a<b?a+'|'+b:b+'|'+a,o=edges.get(e)
 if(!o){edges.set(e,[t]);continue}
 for(const s of o)if(FN[3*t]*FN[3*s]+FN[3*t+1]*FN[3*s+1]+FN[3*t+2]*FN[3*s+2]>.99985)parent[find(t)]=find(s)
 o.push(t)
}}
const charts=new Map();for(let t=0;t<n;t++){const r=find(t);let c=charts.get(r);if(!c)charts.set(r,c=[]);c.push(t)}
// Faces against a wall, under a cabinet or outside the shell are never
// seen. They still stop light, but need no light map and are not drawn.
const tree=buildTree(P,n),unseen=new Uint8Array(n);let dark=0
{const {shoot,hit}=tracer({P,...tree}),dirs=Array.from({length:20},(_,k)=>{const p=(k+.5)/20,a=2*PI*k*.6180339887,r=Math.sqrt(p);return [r*Math.cos(a),r*Math.sin(a),Math.sqrt(1-p)]})
const spots=[[.33,.33],[.04,.04],[.92,.04],[.04,.92],[.48,.48],[.04,.48],[.48,.04]]
for(let t=0;t<n;t++){
 if(leafy[mat[t]])continue
 const o=9*t,N=[FN[3*t],FN[3*t+1],FN[3*t+2]],U=abs(N[2])<.9?[-N[1],N[0],0]:[0,-N[2],N[1]],l=hypot(...U);for(let k=0;k<3;k++)U[k]/=l
 const V=[N[1]*U[2]-N[2]*U[1],N[2]*U[0]-N[0]*U[2],N[0]*U[1]-N[1]*U[0]];let seen=false
 for(const [u,v] of spots){
  const w=1-u-v,p=[0,1,2].map(k=>w*P[o+k]+u*P[o+3+k]+v*P[o+6+k]+N[k]*.002)
  for(const d of dirs){
   if(shoot(...p,d[0]*U[0]+d[1]*V[0]+d[2]*N[0],d[0]*U[1]+d[1]*V[1]+d[2]*N[1],d[0]*U[2]+d[1]*V[2]+d[2]*N[2],1e3,false)&&(!hit.back||leafy[mat[hit.i]])&&hit.t>.012){seen=true;break}
  }
  if(seen)break
 }
 if(!seen){unseen[t]=1;dark++}
}}
tick(dark+' faces never seen')
// Flat faces with straight rims: corner, long side, two sizes. The shader
// finds the distance to the rim from these, for wear, rounding and joints.
const plates=[0,0,0,0,0,0,0,0],plateOf=new Uint16Array(n)
for(const all of charts.values()){
 const m=mat[all[0]];if(finishes[m].glow||leafy[m]||plates.length>8*65000)continue
 const tris=all.filter(t=>!unseen[t]);if(!tris.length)continue
 const t=all[0],N=[FN[3*t],FN[3*t+1],FN[3*t+2]]
 let best=0,L
 for(const s of all)for(let k=0;k<3;k++){const a=9*s+3*k,b=9*s+3*((k+1)%3),e=[0,1,2].map(j=>P[b+j]-P[a+j]),l=hypot(...e)*(max(abs(e[0]),abs(e[1]),abs(e[2]))/hypot(...e)>.999?1:.4);if(l>best){best=l;const q=hypot(...e);L=e.map(v=>v/q)}}
 // First axis along the shader's own first axis on this plane.
 const z=abs(N[2])>=max(abs(N[0]),abs(N[1])),first=z?[1,0,0]:abs(N[0])>=abs(N[1])?[0,1,0]:[1,0,0],second=z?[0,1,0]:[0,0,1]
 const M=[N[1]*L[2]-N[2]*L[1],N[2]*L[0]-N[0]*L[2],N[0]*L[1]-N[1]*L[0]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
 let [U,V]=abs(dot(L,first))>=abs(dot(M,first))?[L,M]:[M,L];if(dot(U,first)<0)U=U.map(v=>-v);if(dot(V,second)<0)V=V.map(v=>-v)
 let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9,a=0
 for(const s of all){a+=area[s];for(let k=0;k<3;k++){const o=9*s+3*k,p=[P[o],P[o+1],P[o+2]],u=dot(p,U),v=dot(p,V);u0=min(u0,u);u1=max(u1,u);v0=min(v0,v);v1=max(v1,v)}}
 const w=u1-u0,h=v1-v0
 // Facets of a round thing share their normals with the next one.
 const flat=tris.every(s=>{for(let k=0;k<3;k++)if(VN[9*s+3*k]*N[0]+VN[9*s+3*k+1]*N[1]+VN[9*s+3*k+2]*N[2]<.9995)return false;return true})
 if(!flat||min(w,h)<.012||a<.86*w*h)continue
 const at=plates.length/8,d=dot([P[9*t],P[9*t+1],P[9*t+2]],N),o=[0,1,2].map(k=>U[k]*u0+V[k]*v0+N[k]*d)
 plates.push(...o,w,...U,h);for(const s of tris)plateOf[s]=at
}
tick(plates.length/8+' plates')
const mode=shared(Uint8Array,n),uv=shared(Float32Array,6*n),list=[]
const glowing=finishes.map(f=>!!f.glow)
for(const all of charts.values()){
 const tris=all.filter(t=>!unseen[t]);if(!tris.length)continue
 const t=tris[0],N=[FN[3*t],FN[3*t+1],FN[3*t+2]]
 // Axes along the longest edge.
 let best=0,U
 for(const s of tris)for(let k=0;k<3;k++){const a=9*s+3*k,b=9*s+3*((k+1)%3),e=[0,1,2].map(j=>P[b+j]-P[a+j]),l=hypot(...e);if(l>best){best=l;U=e.map(v=>v/l)}}
 const V=[N[1]*U[2]-N[2]*U[1],N[2]*U[0]-N[0]*U[2],N[0]*U[1]-N[1]*U[0]]
 let u0=1e9,u1=-1e9,v0=1e9,v1=-1e9,a=0
 for(const s of tris){a+=area[s];for(let k=0;k<3;k++){const o=9*s+3*k,u=P[o]*U[0]+P[o+1]*U[1]+P[o+2]*U[2],v=P[o]*V[0]+P[o+1]*V[1]+P[o+2]*V[2];u0=min(u0,u);u1=max(u1,u);v0=min(v0,v);v1=max(v1,v)}}
 const long=max(u1-u0,v1-v0)
 if(long<.34||glowing[mat[t]]||leafy[mat[t]]||a<.004){for(const s of tris)mode[s]=1;continue}
 list.push({tris,U,V,u0,v0,w:u1-u0,h:v1-v0,a})
}
// Skyline packing with one size for all, reduced until everything fits.
let scale=(room.texel||.022)*(draft?1.7:1),placed
for(;;scale*=1.06){
 for(const c of list){const d=scale*(c.a>12?room.coarse||1.9:c.a>2?1.35:1);c.d=d;c.pw=max(2,ceil(c.w/d)+1)+2;c.ph=max(2,ceil(c.h/d)+1)+2;c.turn=c.ph>c.pw;if(c.turn)[c.pw,c.ph]=[c.ph,c.pw]}
 if(list.some(c=>c.pw>W))continue
 const order=[...list].sort((a,b)=>b.ph-a.ph||b.pw-a.pw)
 let sky=[[0,0,W]];placed=true
 for(const c of order){
  let by=1e9,bi=-1,bx=0
  for(let i=0;i<sky.length;i++){
   const x=sky[i][0];if(x+c.pw>W)break
   let y=0,r=c.pw;for(let j=i;j<sky.length&&r>0;j++){y=max(y,sky[j][1]);r-=j===i?sky[j][0]+sky[j][2]-x:sky[j][2]}
   if(y+c.ph<=W&&y<by){by=y;bi=i;bx=x}
  }
  if(bi<0){placed=false;break}
  c.x=bx;c.y=by
  const next=[];for(const [x,y,w] of sky){const a=max(x,bx+c.pw),b=x+w;if(x<bx)next.push([x,y,min(w,bx-x)]);if(b>a)next.push([a,y,b-a])}
  next.push([bx,by+c.ph,c.pw]);next.sort((a,b)=>a[0]-b[0]);sky=next.reduce((l,s)=>{const q=l.at(-1);if(q&&q[1]===s[1]&&q[0]+q[2]===s[0])q[2]+=s[2];else l.push(s);return l},[])
 }
 if(placed)break
}
tick(list.length+' charts at '+(scale*100).toFixed(1)+' cm')
// Sample points. Texels first, then the corners of small faces.
const texel=shared(Int32Array,W*W).fill(-1),pts=[],nrm=[],chartOf=[],twins=[]
const push=(p,q,c)=>{pts.push(...p);nrm.push(...q);chartOf.push(c);return chartOf.length-1}
for(const [ci,c] of list.entries()){
 const map=(p)=>{let u=(p[0]*c.U[0]+p[1]*c.U[1]+p[2]*c.U[2]-c.u0)/c.d+1.5,v=(p[0]*c.V[0]+p[1]*c.V[1]+p[2]*c.V[2]-c.v0)/c.d+1.5;return c.turn?[c.x+v,c.y+u]:[c.x+u,c.y+v]}
 const best=new Map()
 for(const t of c.tris){
  const q=[0,1,2].map(k=>map([P[9*t+3*k],P[9*t+3*k+1],P[9*t+3*k+2]]))
  q.forEach((v,k)=>{uv[6*t+2*k]=v[0];uv[6*t+2*k+1]=v[1]})
  const x0=max(c.x,floor(min(...q.map(v=>v[0]))-1.5)),x1=min(c.x+c.pw-1,ceil(max(...q.map(v=>v[0]))+1)),y0=max(c.y,floor(min(...q.map(v=>v[1]))-1.5)),y1=min(c.y+c.ph-1,ceil(max(...q.map(v=>v[1]))+1))
  const D=(q[1][0]-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(q[1][1]-q[0][1])
  if(!D)continue
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const X=x+.5,Y=y+.5
   let u=((X-q[0][0])*(q[2][1]-q[0][1])-(q[2][0]-q[0][0])*(Y-q[0][1]))/D,v=((q[1][0]-q[0][0])*(Y-q[0][1])-(X-q[0][0])*(q[1][1]-q[0][1]))/D,far=0
   if(u<0||v<0||u+v>1){
    // Nearest point of the triangle in the plane of the map.
    let b=1e9,B
    for(let k=0;k<3;k++){const a=q[k],e=q[(k+1)%3],dx=e[0]-a[0],dy=e[1]-a[1],s=max(0,min(1,((X-a[0])*dx+(Y-a[1])*dy)/(dx*dx+dy*dy||1))),d=hypot(X-a[0]-s*dx,Y-a[1]-s*dy);if(d<b){b=d;B=k===0?[s,0]:k===1?[1-s,s]:[0,1-s]}}
    if(b>1.6)continue
    far=b;[u,v]=B
    // Come in a little from the rim, off the neighbouring face.
    u=u*.98+.0067;v=v*.98+.0067
   }
   const i=y*W+x,o=best.get(i);if(o&&o[0]<=far)continue
   best.set(i,[far,t,u,v])
  }
 }
 for(const [i,[,t,u,v]] of best){
  const w=1-u-v,o=9*t,p=[],q=[]
  for(let k=0;k<3;k++){p.push(w*P[o+k]+u*P[o+3+k]+v*P[o+6+k]);q.push(w*VN[o+k]+u*VN[o+3+k]+v*VN[o+6+k])}
  const l=hypot(...q)||1
  texel[i]=push(p.map((x,k)=>x+FN[3*t+k]*.0015),q.map(x=>x/l),ci)
 }
}
const texels=chartOf.length
const vid=shared(Int32Array,3*n),verts=new Map()
for(let t=0;t<n;t++)if(mode[t]&&!unseen[t])for(let k=0;k<3;k++){
 const o=9*t+3*k,q=[VN[o],VN[o+1],VN[o+2]],K=keys[3*t+k]+'/'+q.map(v=>Math.round(v*50)).join()
 let i=verts.get(K)
 if(i===undefined){
  // A corner touches its neighbours. Sample a little inside the face.
  const c=[0,1,2].map(j=>(P[9*t+j]+P[9*t+3+j]+P[9*t+6+j])/3),p=[0,1,2].map(j=>P[o+j]+(c[j]-P[o+j])*.12+FN[3*t+j]*.003)
  verts.set(K,i=push(p,q,-1));if(leafy[mat[t]])twins.push(i)
 }
 vid[3*t+k]=i
}
const count=chartOf.length,S=shared(Float32Array,3*count),N=shared(Float32Array,3*count);S.set(pts);N.set(nrm)
tick(texels+' texels, '+(count-texels)+' corners')
const albedo=new Float32Array(3*finishes.length),glow=new Float32Array(3*finishes.length)
finishes.forEach((f,i)=>f.rgb.forEach((v,k)=>{albedo[3*i+k]=f.metal>.5?v*.8:v;glow[3*i+k]=f.glow?f.glow[k]:0}))
// Lamps: pairs of glowing triangles as rectangles, larger than 1 cm².
const lampList=[],lampRGB=[],lampSpot=[];let flux=0
for(let t=0;t<n;t++)if(glowing[mat[t]]&&!unseen[t]){
 const pair=t+1<n&&mat[t+1]===mat[t]&&find(t)===find(t+1)&&abs(area[t]-area[t+1])<1e-5+area[t]*.01
 const o=9*t,p=[0,1,2].map(k=>[P[o+3*k],P[o+3*k+1],P[o+3*k+2]]),f=finishes[mat[t]].glow
 // Quads are written a,b,c then a,c,d.
 const d=pair?[P[o+15],P[o+16],P[o+17]]:null
 const c=pair?p[0].map((v,k)=>(v+p[1][k]+p[2][k]+d[k])/4):p[0].map((v,k)=>(v+p[1][k]+p[2][k])/3)
 const u=pair?p[1].map((v,k)=>(v-p[0][k])/2):p[1].map((v,k)=>(v-p[0][k])*.35),v=pair?p[2].map((q,k)=>(q-p[1][k])/2):p[2].map((q,k)=>(q-p[0][k])*.35)
 const a=pair?area[t]+area[t+1]:area[t]
 if(pair)t++
 if(a<1e-4)continue
 // Gathered light is brighter ahead for the same lumens.
 const spot=finishes[mat[t]].spot||0,k=1+spot/2
 lampList.push(...c,...u,...v,FN[3*t],FN[3*t+1],FN[3*t+2],a,hypot(...u)+hypot(...v),k*f[1],k*max(f[0],f[2]));lampRGB.push(...f.map(v=>v*k));lampSpot.push(spot);flux+=PI*a*f[1]
}
// Displays shine as well, with their mean brightness.
for(const q of pictures)if(q.cd){
 const c=Math.cos(q.yaw),s=Math.sin(q.yaw),a=Math.cos(q.tilt),b=Math.sin(q.tilt),nx=[s*a,-c*a,b],f=q.tint.map(v=>v*q.cd*q.mean)
 lampList.push(q.x+nx[0]*.004,q.y+nx[1]*.004,q.z+nx[2]*.004,c*q.w/2,s*q.w/2,0,-s*b*q.h/2,c*b*q.h/2,a*q.h/2,...nx,q.w*q.h,(q.w+q.h)/2,f[1],max(f[0],f[2]));lampRGB.push(...f);lampSpot.push(0)
}
tick(lampList.length/16+' lamps, '+Math.round(flux)+' lm')
// Light where somebody may stand, for the suit and other moving things.
const g=room.probes,probes=[],bx=room.bounds
const dims=[0,1,2].map(k=>Math.round((bx[1][k]-bx[0][k])/g[k])+1),step=[0,1,2].map(k=>(bx[1][k]-bx[0][k])/(dims[k]-1))
for(let z=0;z<dims[2];z++)for(let y=0;y<dims[1];y++)for(let x=0;x<dims[0];x++)probes.push(bx[0][0]+step[0]*x,bx[0][1]+step[1]*y,bx[0][2]+step[2]*z)
const np=probes.length/3
const E=shared(Float32Array,3*count),direct=shared(Float32Array,3*count),next=shared(Float32Array,3*count),aim=shared(Float32Array,3*count),hidden=shared(Uint8Array,count),cove=shared(Uint8Array,count)
const counter=new Int32Array(new SharedArrayBuffer(256)),sh=shared(Float32Array,12*np),shBad=shared(Uint8Array,np)
const twin=shared(Uint8Array,count);for(const i of twins)twin[i]=1
const data={room:name,P,S,N,count,mat,twin,leafy,albedo,glow,lamps:new Float32Array(lampList),lampRGB:new Float32Array(lampRGB),lampSpot:new Float32Array(lampSpot),beams:finishes.map(f=>f.beam||null),E,direct,next,aim,hidden,cove,uv,mode,vid,texel,W,counter,
 probes:new Float32Array(probes),sh,shBad,sizes:{probes:np},...tree}
const crew=Array.from({length:12},()=>new Worker(new URL('./trace.mjs',import.meta.url),{workerData:data}))
let serial=0
function run(job,rays=0,last=false){
 serial++
 return Promise.all(crew.map(w=>new Promise((ok,bad)=>{w.once('message',ok);w.once('error',bad);w.postMessage({job,rays,last,serial})})))
}
// Smooth one component within its chart, for the grain of the rays.
function smooth(A,times){
 for(let q=0;q<times;q++){
  const B=A.slice(0,3*texels)
  for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){
   const i=texel[y*W+x];if(i<0)continue
   let r=0,g=0,b=0,w=0
   for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
    const j=texel[(y+v)*W+x+u];if(j<0||chartOf[j]!==chartOf[i]||hidden[j]&&!hidden[i])continue
    const k=(2-abs(u))*(2-abs(v));r+=k*B[3*j];g+=k*B[3*j+1];b+=k*B[3*j+2];w+=k
   }
   A[3*i]=r/w;A[3*i+1]=g/w;A[3*i+2]=b/w
  }
 }
}
await run('lamps');E.set(direct);tick('lamps')
const passes=draft?[16,16,32]:[48,64,64,64,320]
for(const [k,rays] of passes.entries()){
 const last=k===passes.length-1
 await run('gather',rays,last)
 if(last){smooth(next,draft?4:2);smooth(direct,1);smooth(aim,2)}
 for(let i=0;i<3*count;i++)E[i]=direct[i]+next[i]
 tick('bounce '+(k+1))
}
await run('cove');tick('corners')
await run('probe');tick(np+' probes')
crew.forEach(w=>w.terminate())
// Covered texels take the light of the nearest open one in the chart.
{let open=0
for(let q=0;q<24;q++){let left=0
 const was=hidden.slice()
 for(let y=1;y<W-1;y++)for(let x=1;x<W-1;x++){const i=texel[y*W+x];if(i<0||!was[i])continue
  let r=0,g=0,b=0,w=0,a=[0,0,0]
  for(const [u,v] of [[1,0],[-1,0],[0,1],[0,-1]]){const j=texel[(y+v)*W+x+u];if(j<0||was[j]||chartOf[j]!==chartOf[i])continue;r+=E[3*j];g+=E[3*j+1];b+=E[3*j+2];for(let k=0;k<3;k++)a[k]+=aim[3*j+k];w++}
  if(w){E[3*i]=r/w;E[3*i+1]=g/w;E[3*i+2]=b/w;for(let k=0;k<3;k++)aim[3*i+k]=a[k]/w;hidden[i]=0;open++}else left++
 }
 if(!left)break}
tick(open+' covered texels filled')}
for(let q=0;q<8;q++)for(let i=0;i<np;i++)if(shBad[i]===1){
 const x=i%dims[0],y=floor(i/dims[0])%dims[1],z=floor(i/dims[0]/dims[1]);let w=0;const s=new Float64Array(12)
 for(const [a,b,c] of [[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]]){const X=x+a,Y=y+b,Z=z+c;if(X<0||Y<0||Z<0||X>=dims[0]||Y>=dims[1]||Z>=dims[2])continue;const j=X+dims[0]*(Y+dims[1]*Z);if(shBad[j]===1)continue;for(let k=0;k<12;k++)s[k]+=sh[12*j+k];w++}
 if(w){for(let k=0;k<12;k++)sh[12*i+k]=s[k]/w;shBad[i]=2}
}
// Floors and walls in 10 cm cells, one map for each storey.
const cell=.1,x0=bx[0][0],y0=bx[0][1],nx=ceil((bx[1][0]-x0)/cell),ny=ceil((bx[1][1]-y0)/cell),levels=room.levels.map(({z,top=1.85,from=.42})=>({z,top,from,floor:new Float32Array(nx*ny).fill(NaN),wall:new Uint8Array(nx*ny)}))
function cover(t,fn){
 const o=9*t,p=[0,1,2].map(k=>[P[o+3*k],P[o+3*k+1],P[o+3*k+2]])
 const i0=max(0,floor((min(p[0][0],p[1][0],p[2][0])-x0)/cell)),i1=min(nx-1,floor((max(p[0][0],p[1][0],p[2][0])-x0)/cell)),j0=max(0,floor((min(p[0][1],p[1][1],p[2][1])-y0)/cell)),j1=min(ny-1,floor((max(p[0][1],p[1][1],p[2][1])-y0)/cell))
 for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
  let a=p
  for(const [k,at,s] of [[0,x0+i*cell,1],[0,x0+(i+1)*cell,-1],[1,y0+j*cell,1],[1,y0+(j+1)*cell,-1]]){
   const b=[];for(let q=0;q<a.length;q++){const A=a[q],C=a[(q+1)%a.length],u=(A[k]-at)*s,v=(C[k]-at)*s;if(u>=0)b.push(A);if(u>=0!==v>=0){const w=u/(u-v);b.push(A.map((e,m)=>e+(C[m]-e)*w))}}
   a=b;if(!a.length)break
  }
  if(a.length)fn(j*nx+i,min(...a.map(q=>q[2])),max(...a.map(q=>q[2])),a)
 }
}
for(const L of levels){
 for(let t=0;t<n;t++)if(FN[3*t+2]>.9)cover(t,(i,lo,hi,a)=>{
  let s=0;for(let q=0;q<a.length;q++){const A=a[q],C=a[(q+1)%a.length];s+=A[0]*C[1]-C[0]*A[1]}
  if(abs(s)/2<cell*cell*.3)return
  if(hi>L.z-.25&&hi<L.z+(L.high??.3)&&!(L.floor[i]>hi))L.floor[i]=hi})
 for(let t=0;t<n;t++)cover(t,(i,lo,hi)=>{const f=L.floor[i];if(f===f&&hi>f+L.from&&lo<f+L.top)L.wall[i]=1})
}
const walk=levels.map(L=>{const f=new Int16Array(nx*ny);for(let i=0;i<nx*ny;i++)f[i]=L.floor[i]===L.floor[i]?L.wall[i]?-32767:Math.round(L.floor[i]*1000):-32768;return f})
tick('floors: '+walk.map(f=>f.filter(v=>v>-32767).length*cell*cell).map(v=>v.toFixed(0)+' m²'))

// Pack. Positions in 1/8 mm steps are not needed: 16 bits over the room.
const lo=bx[0].map((v,k)=>min(v,...[0])-1),size=max(...[0,1,2].map(k=>bx[1][k]-lo[k]+1)),all=new Uint32Array(3*(n+clear.length)),unique=new Map(),out=[]
const lum=[];for(let i=0;i<texels;i+=7)lum.push(max(E[3*i],E[3*i+1],E[3*i+2]));lum.sort((a,b)=>a-b)
const top=lum[floor(lum.length*.9995)]*1.05,code=v=>Math.round(255*min(1,max(0,v)/top)**(1/2.6))
const dirOf=i=>{const e=max(1e-6,direct[3*i+1]+next[3*i+1]),l=hypot(aim[3*i],aim[3*i+1],aim[3*i+2])||1,k=min(1,l/e);return [0,1,2].map(j=>Math.round(127.5+127.5*k*aim[3*i+j]/l))}
// Leaves last: they are drawn from both sides. Their corners carry the
// place on the blade, across (.5 is the rib) and along.
let drawn=0,solid=0
for(const leaves of [0,1]){
if(leaves)solid=drawn
for(let t=0;t<n;t++)if(!unseen[t]&&leafy[mat[t]]===leaves)for(let k=0;k<3;k++){
 const o=9*t+3*k,p=[0,1,2].map(j=>Math.round((P[o+j]-lo[j])/size*65535)),q=[0,1,2].map(j=>Math.round(VN[o+j]*127))
 let l
 if(mode[t]){
  const i=vid[3*t+k];let u=0,v=0
  if(leaves&&code0[t]){
   // Corners a, b, c then a, c, d of one piece between rib and edge.
   const c=code0[t]-1,half=c&1,seg=c>>1&15,of=(c>>5)+1,j=turn0[t]?[0,2,3][k]:k,far=j===1||j===2?1:0,low=j>1?1:0
   v=Math.round(65535*(seg+far)/of);u=Math.round(65535*(half?low?1:.5:low?.5:0))
  }
  l=[u,v,code(E[3*i]),code(E[3*i+1]),code(E[3*i+2]),128+(cove[i]>>1),...dirOf(i)]}
 else l=[Math.round(uv[6*t+2*k]/W*65535),Math.round(uv[6*t+2*k+1]/W*65535),0,0,0,0,127,127,127]
 const row=[...p,...q,mat[t],...l,plateOf[t]],K=row.join()
 let i=unique.get(K);if(i===undefined){unique.set(K,i=out.length);out.push(row)}
 all[drawn++]=i
}
}
// Panes. What light there is around them comes from the nearest probe.
const pane=drawn
for(const {p,n:q,m} of clear)for(const v of p){
 const i=[0,1,2].map(k=>max(0,min(dims[k]-1,Math.round((v[k]-bx[0][k])/step[k])))),j=i[0]+dims[0]*(i[1]+dims[1]*i[2])
 const row=[...[0,1,2].map(j=>Math.round((v[j]-lo[j])/size*65535)),...q.map(v=>Math.round(v*127)),m,0,0,...[0,1,2].map(k=>code(.886227*sh[12*j+k])),128,127,127,127,0],K=row.join()
 let u=unique.get(K);if(u===undefined){unique.set(K,u=out.length);out.push(row)}
 all[drawn++]=u
}
const nv=out.length,head={name,vertices:nv,indices:drawn,solid,pane,lo,size,top,texture:W,finishes,pictures,bounds:bx,probes:{dims,step},walk:{x0,y0,nx,ny,cell,levels:levels.map(L=>L.z)},...room.data}
const arrays={},add=(k,a)=>{arrays[k]=a}
add('index',all.subarray(0,drawn))
add('position',Uint16Array.from({length:3*nv},(_,i)=>out[floor(i/3)][i%3]))
add('normal',Int8Array.from({length:3*nv},(_,i)=>out[floor(i/3)][3+i%3]))
add('finish',Uint8Array.from({length:nv},(_,i)=>out[i][6]))
add('atlas',Uint16Array.from({length:2*nv},(_,i)=>out[i>>1][7+(i&1)]))
add('glim',Uint8Array.from({length:4*nv},(_,i)=>out[i>>2][9+(i&3)]))
add('aim',Uint8Array.from({length:3*nv},(_,i)=>out[floor(i/3)][13+i%3]))
add('plate',Uint16Array.from({length:nv},(_,i)=>out[i][16]))
add('plates',Float32Array.from(plates))
add('sh',Float32Array.from(sh))
walk.forEach((f,i)=>add('floor'+i,f))
const z=packed(head,arrays)
mkdirSync('src/rooms',{recursive:true});writeFileSync('src/rooms/'+name+'.bin',z)
const img=Buffer.alloc(W*W*3),dir=Buffer.alloc(W*W*3,127),shut=Buffer.alloc(W*W)
for(let i=0;i<W*W;i++){const j=texel[i];if(j<0)continue;shut[i]=cove[j];const d=dirOf(j);for(let k=0;k<3;k++){img[3*i+k]=code(E[3*j+k]);dir[3*i+k]=d[k]}}
const out2=process.env.ROOM_TMP||'../out/rooms';mkdirSync(out2,{recursive:true})
for(const [k,b] of [['light',img],['aim',dir]])writeFileSync(out2+'/'+name+'-'+k+'.ppm',Buffer.concat([Buffer.from(`P6\n${W} ${W}\n255\n`),b]))
writeFileSync(out2+'/'+name+'-cove.pgm',Buffer.concat([Buffer.from(`P5\n${W} ${W}\n255\n`),shut]))
const lux=[];const fl=finishes.findIndex(f=>f.name==='floor')
for(let i=0;i<texels;i+=11)if(N[3*i+2]>.99&&S[3*i+2]<.05)lux.push(E[3*i+1]);lux.sort((a,b)=>a-b)
tick('file '+(z.length/1e6).toFixed(2)+' MB, '+nv+' vertices, brightest '+top.toFixed(0)+' lx, floor lx 10/50/90%: '+[.1,.5,.9].map(q=>lux[floor(q*lux.length)]?.toFixed(0)).join('/'))
