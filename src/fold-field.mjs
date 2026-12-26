// Unit square on a torus. One height, in fractions of a repeat, per
// displaced knot. Rasterise the plane once per triangle, with no averaging
// across its edges. This function, including its RNG, runs in a worker.
export function foilHeight(n,type=0){
 const area=n*n,h=new Float32Array(area),sx=new Float32Array(area),sy=new Float32Array(area)
 let state=739391+type*3927
 const rand=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const wrap=(x,y)=>(x+n)%n+n*((y+n)%n)
 function triangle(a,b,c){
  const [x,y,z]=a,dx=b[0]-x,dy=b[1]-y,dz=b[2]-z
  const u=c[0]-x,v=c[1]-y,w=c[2]-z,den=dx*v-dy*u
  const p=(dz*v-dy*w)/den,q=(dx*w-dz*u)/den
  for(let j=Math.ceil(Math.min(y,b[1],c[1]));j<=Math.max(y,b[1],c[1]);j++){
   for(let i=Math.ceil(Math.min(x,b[0],c[0]));i<=Math.max(x,b[0],c[0]);i++){
    const t=(i-x)*v-(j-y)*u,r=dx*(j-y)-dy*(i-x)
    if(t<0||r<0||t+r>den)continue
    const k=wrap(i,j)
    h[k]+=(z+p*(i-x)+q*(j-y))/n
    sx[k]-=p;sy[k]-=q
   }
  }
 }
 function grid(cols,rows,amplitude){
  const knots=Array.from({length:cols*rows},()=>[(rand()-.5)*.54,(rand()-.5)*.54,(rand()-.5)*amplitude*n/rows])
  function node(i,j){
   const [dx,dy,z]=knots[i%cols+(j%rows)*cols]
   return [(i+dx)*n/cols,(j+dy)*n/rows,z]
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
   const a=node(i,j),b=node(i+1,j),c=node(i+1,j+1),d=node(i,j+1)
   if(rand()<.5){triangle(a,b,c);triangle(c,d,a)}
   else{triangle(a,b,d);triangle(b,c,d)}
  }
 }
 // Loose film, circumferential wrap, textile shell and rolled stock.
 // For a wrap the axial compression shortens the pitch along v.
 const layers=[[[5,6,.36],[14,17,.325],[51,49,.184]],
               [[6,11,.41],[14,28,.27],[35,64,.18]],
               [[4,5,.17],[15,10,.086],[44,34,.052]],
               [[4,4,.032],[8,11,.015],[36,39,.006]]]
 for(const layer of layers[type])grid(...layer)
 // Narrow triangular tucks from the pin to several scattered ends.
 // End the taper with zero height, including at the cut of the torus.
 const strength=[.46,.42,.24,.064][type]
 for(let pin=0;pin<4;pin++){
  const x=pin?rand()*n:0,y=pin?rand()*n:0
  const direction=rand()*6.283,pleats=3+Math.floor(rand()*4),span=1.5+rand()*2.85
  for(let k=0;k<pleats;k++){
   const a=direction+span*(k+rand())/pleats,l=n*(.038+.15*rand()),w=n*(.004+.011*rand())
   const c=Math.cos(a),s=Math.sin(a),tip=[x+c*l,y+s*l,0]
   const mid=[x+.26*c*l,y+.26*s*l,w*strength*(rand()<.5?-1:1)*(.4+.48*rand())]
   const left=[mid[0]-w*s,mid[1]+w*c,0],right=[mid[0]+w*s,mid[1]-w*c,0]
   triangle([x,y,0],mid,left);triangle([x,y,0],right,mid)
   triangle(mid,tip,left);triangle(mid,right,tip)
  }
 }
 return {h,sx,sy}
}

// Linear texture filtering preserves the first and raw second moments.
// A stores signed height for close fold occlusion. Each material has
// its own slope range to keep even shallow sheet angles in 8 bits.
export function encodeFolds(n,make){
 const out=new Uint8ClampedArray(16*n*n)
 for(let type=0;type<4;type++){
  const {h,sx,sy}=make(n,type),scale=[.92,.95,.48,.102][type]
  for(let i=0;i<n*n;i++){
   const j=4*(i+type*n*n)
   const k=1/Math.max(scale,Math.sqrt(sx[i]*sx[i]+sy[i]*sy[i]))
   const x=sx[i]*k,y=sy[i]*k
   out[j]=128+127*x;out[j+1]=128+127*y
   out[j+2]=255*(x*x+y*y)
   out[j+3]=128+h[i]*3400/scale
  }
 }
 return new Uint8Array(out.buffer)
}

export function buildFolds(n,accept){
 if(typeof Worker==='undefined')return
 const code='const result=('+encodeFolds+')('+n+',('+foilHeight+'));postMessage(result,[result.buffer])'
 const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
 try{
  const worker=new Worker(url)
  worker.onmessage=({data})=>{worker.terminate();accept(data)}
  worker.onerror=()=>worker.terminate()
  return worker
 }finally{URL.revokeObjectURL(url)}
}
