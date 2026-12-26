// For each of eight directions keep a convex upper hull of the rest of
// this line. The first edge of that hull is the tangent to the horizon.
// Scan two periods backwards, so even the last point sees a whole period.
// A third period cannot raise the horizon: the same height occurs nearer.
// Self-contained for use in the tile worker.
export function horizonMoments({z,span}){
 const n=1024,bytes=new Uint8Array(16*n*n)
 const index=new Int32Array(2*n),height=new Float32Array(2*n)
 for(let a=0;a<8;a++){
  const x=Math.round(Math.cos(a*Math.PI/4)),y=Math.round(Math.sin(a*Math.PI/4))
  const inv=n/(span*Math.hypot(x,y)*.125),base=(a>>1)*4*n*n+(a&1)*2
  for(let i=0;i<n;i++){
   let last=-1
   for(let j=2*n-1;j>=0;j--){
    const k=((x?j*x:i)&1023)+(((x?i:0)+y*j&1023)<<10)
    const h=z[k]
    while(last>0&&(height[last]-h)*(index[last-1]-j)<=(height[last-1]-h)*(index[last]-j))last--
    if(j<n){
     const u=Math.min(1,(height[last]-h)*inv/(index[last]-j))
     bytes[base+k*4]=Math.round(u*255)
     bytes[base+k*4+1]=Math.round(u*u*255)
    }
    index[++last]=j;height[last]=h
   }
  }
 }
 return bytes
}

// Lognormal closure for nonnegative horizons. A solar disc, projected
// onto one axis, has variance r²/4. The logistic approximates Φ.
export function sunlit(rise,mean,square,radius=.004653){
 const v=Math.max(0,square-mean*mean),m=Math.max(.0005,mean)
 const s2=Math.log1p(v/(m*m))
 // A single lognormal undercounts the many low horizons among clods.
 // Reduce the curvature below the mean, retaining value and slope at 1.
 const r=Math.max(rise,.00001)/m
 const t=(Math.log(r)+.5*s2+.4*Math.max(0,1-r)**2)/Math.sqrt(s2+(.5*radius/m)**2)
 return 1/(1+Math.exp(-1.7*t))
}
