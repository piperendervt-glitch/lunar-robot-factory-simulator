// One additional RGBA layer in the existing array. RG are the gradient
// of a folded sheet, B is the slow change in pigment/finish, A the feed
// of a mill. Work in rows so a quality switch can yield between chunks.
export function* surfaceMap(base,weather=false){
 const {width:n,data}=base.image
 const pixels=new Uint8ClampedArray((weather?16:12)*n*n),height=new Float32Array(n*n)
 pixels.set(data)
 let seed=51321
 const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/2147483648-1)
 const smooth=t=>t*t*(3-2*t)
 function noise(w,h=w){
  const lattice=Float32Array.from({length:w*h},random)
  return (u,v)=>{
   const x=u*w,y=v*h,i=Math.floor(x),j=Math.floor(y)
   const a=smooth(x-i),b=smooth(y-j)
   const c=i%w,d=(i+1)%w,s=j%h*w,t=(j+1)%h*w
   return (1-b)*((1-a)*lattice[s+c]+a*lattice[s+d])+b*((1-a)*lattice[t+c]+a*lattice[t+d])
  }
 }
 const bow=noise(7),fold=noise(13),crimp=noise(53),wash=noise(9),oxide=noise(15),feed=noise(3,34)
 const start=n*n*8
 for(let j=0;j<n;j++){
  const v=j/n
  for(let i=0;i<n;i++){
   const u=i/n,k=i+j*n
   const a=bow(u,v),b=fold(u+.02*a+.03,v)
   // Compression produces ridges at zero crossings. Warp the short
   // ridges with the long ones and close every octave at the repeat.
   height[k]=.009*a+.012*Math.abs(b)+.0021*Math.abs(crimp(u,v+.015*b+.02))
   pixels[start+4*k+2]=128+125*(.7*wash(u,v)+.45*oxide(u,v))
   pixels[start+4*k+3]=128+127*feed(u,v)
  }
  if(j%64===63)yield
 }
 const at=(i,j)=>(j+n)%n*n+(i+n)%n
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){
  const k=start+4*(i+j*n),scale=127*n/(2*1.28*.42)
  pixels[k]=128+scale*(height[at(i-1,j)]-height[at(i+1,j)])
  pixels[k+1]=128+scale*(height[at(i,j-1)]-height[at(i,j+1)])
 }
 if(weather){
  // An ensemble of nested footprints, in order of arrival. The histogram
  // fixes the *area* of the first two deposits, including after mip filtering.
  const patch=noise(7),clump=noise(53),grain=noise(363)
  const bins=new Uint32Array(4096),rank=new Uint16Array(n*n)
  for(let j=0;j<n;j++){
   for(let i=0;i<n;i++){
    const u=i/n,v=j/n,k=i+j*n
    const a=patch(u,v),b=clump(u+.019*(1+a),v),d=grain(u,v)
    height[k]=.35*a+.45*b+.52*d+.28*random()
    bins[rank[k]=Math.floor(2048+1300*height[k])]++
   }
   if(j%32===31)yield
  }
  let total=0
  for(let i=0;i<bins.length;i++){
   const count=bins[i]
   bins[i]=total
   total+=count
  }
  for(let j=0;j<n;j++){
   for(let i=0;i<n;i++){
    const k=i+j*n,p=12*n*n+4*k,r=(bins[rank[k]]++ + .5)/(n*n)
    pixels[p]=127.5+165*(height[at(i-1,j)]-height[at(i+1,j)])
    pixels[p+1]=127.5+165*(height[at(i,j-1)]-height[at(i,j+1)])
    pixels[p+2]=r>.9?255:0
    pixels[p+3]=r>.5?255:0
   }
   if(j%64===63)yield
  }
 }
 const result=base.clone()
 result.source=new base.source.constructor({data:new Uint8Array(pixels.buffer),width:n,height:n,depth:weather?4:3})
 result.needsUpdate=true
 return result
}
