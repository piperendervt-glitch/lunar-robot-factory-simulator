// Ray tracing for the rooms: a bounding tree and one worker of the bake.
import {parentPort,workerData,isMainThread} from 'node:worker_threads'
const {sqrt,PI,cos,sin,min,max,abs}=Math

export function buildTree(P,n){
 // P: 9 floats per triangle. Returns reordered indices and flat nodes.
 const ids=new Int32Array(n),C=new Float32Array(3*n),L=new Float32Array(3*n),H=new Float32Array(3*n)
 for(let i=0;i<n;i++){ids[i]=i;for(let k=0;k<3;k++){const a=P[9*i+k],b=P[9*i+3+k],c=P[9*i+6+k];L[3*i+k]=min(a,b,c);H[3*i+k]=max(a,b,c);C[3*i+k]=(a+b+c)/3}}
 const box=new Float32Array(12*n+12),link=new Int32Array(4*n+4);let used=1
 const stack=[[0,0,n]],B=16
 while(stack.length){
  const [node,s,e]=stack.pop()
  const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],cl=[1e9,1e9,1e9],ch=[-1e9,-1e9,-1e9]
  for(let i=s;i<e;i++){const t=3*ids[i];for(let k=0;k<3;k++){lo[k]=min(lo[k],L[t+k]);hi[k]=max(hi[k],H[t+k]);cl[k]=min(cl[k],C[t+k]);ch[k]=max(ch[k],C[t+k])}}
  for(let k=0;k<3;k++){box[6*node+k]=lo[k]-1e-5;box[6*node+3+k]=hi[k]+1e-5}
  let best=(e-s)*1.0,ax=-1,cut=0
  const area=(a,b)=>{const x=max(0,b[0]-a[0]),y=max(0,b[1]-a[1]),z=max(0,b[2]-a[2]);return x*y+y*z+z*x},whole=area(lo,hi)||1e-9
  if(e-s>3)for(let k=0;k<3;k++){
   const w=ch[k]-cl[k];if(w<1e-6)continue
   const num=new Int32Array(B),bl=Array.from({length:B},()=>[1e9,1e9,1e9]),bh=Array.from({length:B},()=>[-1e9,-1e9,-1e9])
   for(let i=s;i<e;i++){const t=3*ids[i],b=min(B-1,Math.floor((C[t+k]-cl[k])/w*B));num[b]++;for(let q=0;q<3;q++){bl[b][q]=min(bl[b][q],L[t+q]);bh[b][q]=max(bh[b][q],H[t+q])}}
   const right=new Float64Array(B);let a=[1e9,1e9,1e9],b=[-1e9,-1e9,-1e9],m=0
   for(let i=B-1;i>0;i--){for(let q=0;q<3;q++){a[q]=min(a[q],bl[i][q]);b[q]=max(b[q],bh[i][q])}m+=num[i];right[i]=m*area(a,b)}
   a=[1e9,1e9,1e9];b=[-1e9,-1e9,-1e9];m=0
   for(let i=0;i<B-1;i++){for(let q=0;q<3;q++){a[q]=min(a[q],bl[i][q]);b[q]=max(b[q],bh[i][q])}m+=num[i];const c=1+(m*area(a,b)+right[i+1])/whole;if(m&&m<e-s&&c<best){best=c;ax=k;cut=cl[k]+w*(i+1)/B}}
  }
  if(ax<0&&e-s>8){ax=0;let w=0;for(let k=0;k<3;k++)if(ch[k]-cl[k]>w){w=ch[k]-cl[k];ax=k}cut=null}
  if(ax<0){link[2*node]=s;link[2*node+1]=e-s;continue}
  let m
  if(cut===null){const part=ids.subarray(s,e),arr=Array.from(part).sort((p,q)=>C[3*p+ax]-C[3*q+ax]);part.set(arr);m=(s+e)>>1}
  else{let i=s,j=e-1;while(i<=j){if(C[3*ids[i]+ax]<cut)i++;else{const t=ids[i];ids[i]=ids[j];ids[j]=t;j--}}m=i;if(m===s||m===e)m=(s+e)>>1}
  const c=used;used+=2
  link[2*node]=c;link[2*node+1]=0
  stack.push([c,s,m],[c+1,m,e])
 }
 return {ids,box:box.slice(0,6*used),link:link.slice(0,2*used)}
}
export function tracer({P,ids,box,link}){
 // Triangles in leaf order: corner and two edges.
 const n=ids.length,T=new Float32Array(9*n)
 for(let i=0;i<n;i++){const t=9*ids[i];for(let k=0;k<3;k++){T[9*i+k]=P[t+k];T[9*i+3+k]=P[t+3+k]-P[t+k];T[9*i+6+k]=P[t+6+k]-P[t+k]}}
 const st=new Int32Array(96),hit={t:0,i:-1,u:0,v:0,back:false}
 function shoot(ox,oy,oz,dx,dy,dz,far,any){
  const ix=1/dx,iy=1/dy,iz=1/dz
  let sp=0,node=0,best=far;hit.i=-1
  const slab=b=>{
   const x0=(box[b]-ox)*ix,x1=(box[b+3]-ox)*ix,y0=(box[b+1]-oy)*iy,y1=(box[b+4]-oy)*iy,z0=(box[b+2]-oz)*iz,z1=(box[b+5]-oz)*iz
   const a=max(min(x0,x1),min(y0,y1),min(z0,z1)),z=min(max(x0,x1),max(y0,y1),max(z0,z1))
   return z>=a&&z>0&&a<best?a:Infinity}
  if(slab(0)===Infinity)return false
  for(;;){
   const c=link[2*node],m=link[2*node+1]
   if(m){
    for(let i=c;i<c+m;i++){
     const t=9*i,e1x=T[t+3],e1y=T[t+4],e1z=T[t+5],e2x=T[t+6],e2y=T[t+7],e2z=T[t+8]
     const px=dy*e2z-dz*e2y,py=dz*e2x-dx*e2z,pz=dx*e2y-dy*e2x,det=e1x*px+e1y*py+e1z*pz
     if(abs(det)<1e-12)continue
     const f=1/det,sx=ox-T[t],sy=oy-T[t+1],sz=oz-T[t+2],u=f*(sx*px+sy*py+sz*pz)
     if(u<0||u>1)continue
     const qx=sy*e1z-sz*e1y,qy=sz*e1x-sx*e1z,qz=sx*e1y-sy*e1x,v=f*(dx*qx+dy*qy+dz*qz)
     if(v<0||u+v>1)continue
     const d=f*(e2x*qx+e2y*qy+e2z*qz)
     if(d>1e-4&&d<best){if(any)return true;best=d;hit.i=ids[i];hit.t=d;hit.u=u;hit.v=v;hit.back=det<0}
    }
    if(!sp)break
    node=st[--sp];continue
   }
   const a=slab(6*c),b=slab(6*c+6)
   if(a<b){if(b<Infinity)st[sp++]=c+1;node=c}
   else if(b<Infinity){if(a<Infinity)st[sp++]=c;node=c+1}
   else{if(!sp)break;node=st[--sp]}
  }
  return hit.i>=0
 }
 return {shoot,hit}
}
if(!isMainThread&&workerData?.room){
 const d=workerData,{shoot,hit}=tracer(d),{P,S,N,count,mat,albedo,glow,twin,leafy,lamps,E,direct,aim,uv,mode,vid,W,counter,sizes}=d
 // S: sample points (pos) N: normals. E: light at each sample (rgb).
 let s0=1
 const rand=()=>{s0^=s0<<13;s0^=s0>>>17;s0^=s0<<5;return (s0>>>0)/4294967296}
 const CH=512,gold=.6180339887,sil=.7548776662,plas=.5698402910
 function light(tri,u,v,out){
  // Incident light stored at a point of another surface.
  const w=1-u-v,m=mode[tri]
  if(m){const a=3*vid[3*tri],b=3*vid[3*tri+1],c=3*vid[3*tri+2];for(let k=0;k<3;k++)out[k]=w*E[a+k]+u*E[b+k]+v*E[c+k];return}
  const q=6*tri,x=w*uv[q]+u*uv[q+2]+v*uv[q+4],y=w*uv[q+1]+u*uv[q+3]+v*uv[q+5],i=d.texel[Math.floor(y)*W+Math.floor(x)]
  if(i<0){out[0]=out[1]=out[2]=0;return}
  for(let k=0;k<3;k++)out[k]=E[3*i+k]
 }
 const tmp=[0,0,0],beams=d.beams.map((b,i)=>b?i:-1).filter(i=>i>=0)
 function lampLight(i){
  const o=3*i
  let r=0,g=0,b=0,ax=0,ay=0,az=0
  // A leaf sends on half of what it takes in, from either side.
  for(let way=1;way>=(twin[i]?-1:1);way-=2){
  const nx=way*N[o],ny=way*N[o+1],nz=way*N[o+2],step=way<0?.006:0,x=S[o]+step*nx,y=S[o+1]+step*ny,z=S[o+2]+step*nz
  for(let l=0;l<lamps.length;l+=16){
   const cx=lamps[l],cy=lamps[l+1],cz=lamps[l+2],lx=lamps[l+9],ly=lamps[l+10],lz=lamps[l+11],area=lamps[l+12],half=lamps[l+13]
   const X=cx-x,Y=cy-y,Z=cz-z,rr=X*X+Y*Y+Z*Z,reach=half+1e-3
   // Behind either plane altogether.
   if(-(X*lx+Y*ly+Z*lz)<=0||X*nx+Y*ny+Z*nz<-reach)continue
   const rough=area*max(lamps[l+14],lamps[l+15],0)/max(rr,half*half*.3)
   if(rough<.03)continue
   // Faint lamps are asked one time in four and count fourfold.
   const faint=rough<.8
   if(faint&&rand()>.25)continue
   const k=faint?1:rough>60?5:rough>10?4:rough>2.5?3:2,boost=faint?4:1
   const j0=rand(),j1=rand()
   for(let a=0;a<k;a++)for(let c=0;c<k;c++){
    const u=(a+(j0+c*gold)%1)/k*2-1,v=(c+(j1+a*sil)%1)/k*2-1
    const px=X+lamps[l+3]*u+lamps[l+6]*v,py=Y+lamps[l+4]*u+lamps[l+7]*v,pz=Z+lamps[l+5]*u+lamps[l+8]*v
    const r2=px*px+py*py+pz*pz,R=sqrt(r2),dx=px/R,dy=py/R,dz=pz/R
    const cs=dx*nx+dy*ny+dz*nz,cl=-(dx*lx+dy*ly+dz*lz)
    if(cs<=0||cl<=0)continue
    if(shoot(x,y,z,dx,dy,dz,R-.004,true))continue
    const gather=d.lampSpot[l/16],f=boost*cs*(gather?cl**(1+gather):cl)*area/(max(r2,1e-4)*k*k),q=d.lampRGB,c3=3*(l/16)
    r+=f*q[c3];g+=f*q[c3+1];b+=f*q[c3+2]
    const w=f*q[c3+1]
    ax+=w*dx;ay+=w*dy;az+=w*dz
   }
  }
  // Sunlight through an opening. Four rays tell shade from light, the rest
  // are only asked where these differ.
  for(const m of beams){
   const B=d.beams[m],[wx,wy,wz]=B.way,cs=-(wx*nx+wy*ny+wz*nz)
   if(cs<=0)continue
   const s=wz>=0?1:-1,q=-1/(s+wz),e=wx*wy*q,j0=rand(),j1=rand()
   let seen=0,n=0
   for(const [from,to] of [[0,5],[5,37]]){
    if(from&&(seen===0||seen===n))break
    for(let k=from;k<to;k++){
     const r=B.spread*sqrt((k*gold+j0)%1),a=TAU*((k*sil+j1)%1),c=r*cos(a),h=r*sin(a)
     const X=-wx+c*(1+s*wx*wx*q)+h*e,Y=-wy+c*s*e+h*(s+wy*wy*q),Z=-wz-c*s*wx-h*wy,l=sqrt(X*X+Y*Y+Z*Z)
     n++;if(shoot(x,y,z,X/l,Y/l,Z/l,1e3,false)&&mat[hit.i]===m&&!hit.back)seen++
    }
   }
   if(!seen)continue
   const f=B.lux*cs*seen/n
   r+=f*B.rgb[0];g+=f*B.rgb[1];b+=f*B.rgb[2];ax-=f*B.rgb[1]*wx;ay-=f*B.rgb[1]*wy;az-=f*B.rgb[1]*wz
  }
  }
  direct[o]=r;direct[o+1]=g;direct[o+2]=b;aim[o]=ax;aim[o+1]=ay;aim[o+2]=az
 }
 function gather(i,rays,store,last){
  const o=3*i
  store[o]=store[o+1]=store[o+2]=0
  for(let way=1;way>=(twin[i]?-1:1);way-=2){
  const nx=way*N[o],ny=way*N[o+1],nz=way*N[o+2],step=way<0?.006:0,x=S[o]+step*nx,y=S[o+1]+step*ny,z=S[o+2]+step*nz
  const s=nz>=0?1:-1,a=-1/(s+nz),bb=nx*ny*a,tx=1+s*nx*nx*a,ty=s*bb,tz=-s*nx,ux=bb,uy=s+ny*ny*a,uz=-ny
  let r=0,g=0,b=0,back=0,ax=0,ay=0,az=0
  const j0=rand(),j1=rand()
  for(let k=0;k<rays;k++){
   const p=(k+j0)/rays,q=TAU*((k*gold+j1)%1),R=sqrt(p),h=sqrt(1-p),c=R*cos(q),e=R*sin(q)
   const dx=c*tx+e*ux+h*nx,dy=c*ty+e*uy+h*ny,dz=c*tz+e*uz+h*nz
   if(!shoot(x,y,z,dx,dy,dz,1e3,false))continue
   const t=hit.i
   if(hit.back&&!leafy[mat[t]]){back++;continue}
   const m=3*mat[t]
   if(glow[m]+glow[m+1]+glow[m+2]>0)continue
   light(t,hit.u,hit.v,tmp)
   const er=albedo[m]*tmp[0],eg=albedo[m+1]*tmp[1],eb=albedo[m+2]*tmp[2]
   r+=er;g+=eg;b+=eb
   if(last){ax+=eg*dx;ay+=eg*dy;az+=eg*dz}
  }
  const n=max(1,rays-back)
  store[o]+=r/n;store[o+1]+=g/n;store[o+2]+=b/n
  if(last){aim[o]+=ax/n;aim[o+1]+=ay/n;aim[o+2]+=az/n;d.hidden[i]=back>rays*.45?1:0}
  }
 }
 // How shut in a spot is: the share of what lies ahead that is closer than
 // 40 cm, the nearest counting most.
 function shut(i){
  const o=3*i,nx=N[o],ny=N[o+1],nz=N[o+2],s=nz>=0?1:-1,a=-1/(s+nz),bb=nx*ny*a,R=64,j=rand();let q=0,n=0
  for(let k=0;k<R;k++){
   const p=(k+.5)/R,t=TAU*((k*gold+j)%1),r=sqrt(p),h=sqrt(1-p),c=r*cos(t),e=r*sin(t)
   if(shoot(S[o],S[o+1],S[o+2],c*(1+s*nx*nx*a)+e*bb+h*nx,c*s*bb+e*(s+ny*ny*a)+h*ny,-c*s*nx-e*ny+h*nz,.4,false)&&!hit.back&&!leafy[mat[hit.i]])q+=1-hit.t/.4
   n++
  }
  d.cove[i]=min(255,255*q/n*1.5)
 }
 const TAU=2*PI
 function probe(i){
  const o=3*i,x=d.probes[o],y=d.probes[o+1],z=d.probes[o+2],q=12*i,R=512;let back=0
  const c=new Float64Array(12)
  for(let k=0;k<R;k++){
   const h=1-2*(k+.5)/R,r=sqrt(1-h*h),a=TAU*k*gold,dx=r*cos(a),dy=r*sin(a),dz=h
   if(!shoot(x,y,z,dx,dy,dz,1e3,false))continue
   if(hit.back&&!leafy[mat[hit.i]]){back++;continue}
   const m=3*mat[hit.i];let v=[0,0,0]
   if(glow[m]+glow[m+1]+glow[m+2]>0)v=[glow[m],glow[m+1],glow[m+2]].map(e=>min(e,60000))
   else{light(hit.i,hit.u,hit.v,tmp);v=tmp.map((e,j)=>e*albedo[m+j]/PI)}
   for(let j=0;j<3;j++){c[j]+=v[j]*.282095;c[3+j]+=v[j]*.488603*dy;c[6+j]+=v[j]*.488603*dz;c[9+j]+=v[j]*.488603*dx}
  }
  for(let j=0;j<12;j++)d.sh[q+j]=c[j]*4*PI/max(1,R-back)
  d.shBad[i]=back>R*.25?1:0
 }
 parentPort.on('message',({job,rays,last,serial})=>{
  const n=job==='probe'?sizes.probes:count
  for(;;){
   const a=Atomics.add(counter,serial,1)*CH
   if(a>=n)break
   const e=min(n,a+CH)
   s0=(a*2654435761^serial*40503)|1
   for(let i=a;i<e;i++)job==='lamps'?lampLight(i):job==='probe'?probe(i):job==='cove'?shut(i):gather(i,rays,d.next,last)
  }
  parentPort.postMessage(serial)
 })
}
