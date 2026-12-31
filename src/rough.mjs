const rad=Math.PI/180,smooth=t=>t*t*(3-2*t)
export function roughState(seed,keep=[]){
 const list=keep.map(({x,y,r})=>({x,y,r}))
 if(!list.some(p=>!p.x&&!p.y&&p.r>=60))list.unshift({x:0,y:0,r:60})
 return {seed,keep:list}
}
export function fade(rough,x,y){
 let f=1
 for(let i=0;i<rough.keep.length;i++){
  const p=rough.keep[i]
  const dx=x-p.x,dy=y-p.y,d2=dx*dx+dy*dy
  f=Math.min(f,(Math.sqrt(d2)-p.r)/20)
 }
 return smooth(Math.max(0,f))
}

// Each square owns its draws. Adding a neighbour or dropping a cached
// square must never advance another square's generator.
function mix(n){
 n=Math.imul(n^n>>>16,0x7feb352d)
 n=Math.imul(n^n>>>15,0x846ca68b)
 return (n^n>>>16)>>>0
}
const hash=(seed,i,j)=>mix(seed+Math.imul(i,0x9e3779b1)+Math.imul(j,0x85ebca77))
function random(seed,i,j){
 let n=hash(seed,i,j)
 return ()=>mix(n=n+0x9e3779b9|0)/4294967296
}
function poisson(mean){
 const cdf=[]
 let p=Math.exp(-mean),s=p
 for(let k=1;s<1-1e-12;k++){
  cdf.push(s)
  p*=mean/k;s+=p
 }
 return u=>{
  let n=0
  while(u>cdf[n])n++
  return n
 }
}
function band(min,max,step,seed){
 const a=min**-2,b=max**-2
 return {step,max,seed,a,b,count:poisson(.077*(a-b)*step*step)}
}
const bands=[band(2,4,8,12345),band(4,8,16,23456),band(8,20,32,34567)]
const caches=new WeakMap()
function cache(rough){
 let c=caches.get(rough)
 if(!c){
  c={bins:new Array(16384),rocks:new Array(2048)}
  caches.set(rough,c)
 }
 return c
}
// A far ray may visit thousands of squares just once. Replace a single
// slot on a miss so it cannot flush the whole local working set.
const slot=(map,i,j)=>(i+Math.imul(j,1619))&(map.length-1)
function lookup(map,i,j){
 const p=map[slot(map,i,j)]
 if(p&&p.i===i&&p.j===j)return p.list
}
function save(map,i,j,list){
 map[slot(map,i,j)]={i,j,list}
 return list
}
// For a height bin, reject misses by inverse area before evaluating depth.
function gather(rough,b,i,j,u,v,r,list,half=2){
 const draw=random(rough.seed+b.seed,i,j)
 const n=b.count(draw())
 for(let k=0;k<n;k++){
  const x=(i+draw())*b.step,y=(j+draw())*b.step
  const inv=b.a+(b.b-b.a)*draw(),age=draw()
  if(r==null){
   const dx=Math.max(0,Math.abs(x-u)-half),dy=Math.max(0,Math.abs(y-v)-half)
   if((dx*dx+dy*dy)*inv>=1)continue
  }else if((x-u)**2+(y-v)**2>r*r)continue
  if(!fade(rough,x,y))continue
  const d=1/Math.sqrt(inv)
  list.push({x,y,d,depth:d*.02*Math.exp(Math.log(9)*age)})
 }
}
export function cratersNear(rough,x,y,r){
 if(!rough)return []
 const out=[]
 for(let k=0;k<bands.length;k++){
  const b=bands[k],s=b.step
  for(let i=Math.floor((x-r)/s);i*s<=x+r;i++)for(let j=Math.floor((y-r)/s);j*s<=y+r;j++){
   gather(rough,b,i,j,x,y,r,out)
  }
 }
 return out
}
// Keep the summation order fixed even where two bins share a rim.
function nearby(rough,x,y){
 const c=cache(rough),u=Math.floor(x/4),v=Math.floor(y/4)
 const old=lookup(c.bins,u,v)
 if(old)return old
 const list=[]
 for(let k=0;k<bands.length;k++){
  const b=bands[k],s=b.step,m=b.max
  for(let i=Math.floor((4*u-m)/s);i*s<4*u+4+m;i++)
   for(let j=Math.floor((4*v-m)/s);j*s<4*v+4+m;j++){
    gather(rough,b,i,j,4*u+2,4*v+2,null,list)
   }
 }
 return save(c.bins,u,v,list)
}
// A coarse survey should lose an unresolved bowl and its rim together.
export function craterScale(d,min){
 return d<=min?0:d>=1.5*min?1:smooth(2*(d/min-1))
}
export function profile(q){
 if(q<=.25)return 4*q-1
 // Continue the bowl's slope 4k, rounding to a crest no higher than .0288 D.
 const t=2*Math.sqrt(q)-1
 return t<.16?t*(2-t/.16):.16*smooth((1-t)/.84)
}
export function roughHeight(rough,x,y,min=0){
 if(!rough||min>=20)return 0
 const f=fade(rough,x,y)
 if(!f)return 0
 return heightOf(nearby(rough,x,y),x,y,f,min)
}
function heightOf(list,x,y,f,min){
 let z=0
 for(const p of list){
  const q=((x-p.x)**2+(y-p.y)**2)/(p.d*p.d)
  if(q>=1||p.d<=min)continue
  z+=p.depth*profile(q)*(min?craterScale(p.d,min):1)
 }
 return f*z
}

// A distant ring samples a 4 m cell just once. Group these sparse
// samples into larger squares and skip unresolved ejecta bands before
// enumerating them. Keep the per-band order of roughHeight.
export function reliefSampler(rough){
 const mid=new Array(4096),far=new Array(4096)
 return (x,y,min)=>{
  if(min<4)return roughHeight(rough,x,y,min)
  if(min>=20)return 0
  const f=fade(rough,x,y)
  if(!f)return 0
  const large=min>=8,s=large?32:16,map=large?far:mid
  const u=Math.floor(x/s),v=Math.floor(y/s)
  let list=lookup(map,u,v)
  if(!list){
   list=[]
   for(let k=large?2:1;k<bands.length;k++){
    const b=bands[k],step=b.step,m=b.max
    for(let i=Math.floor((s*u-m)/step);i*step<s*u+s+m;i++)
     for(let j=Math.floor((s*v-m)/step);j*step<s*v+s+m;j++)
      gather(rough,b,i,j,s*(u+.5),s*(v+.5),null,list,s/2)
   }
   save(map,u,v,list)
  }
  return heightOf(list,x,y,f,min)
 }
}

// Poisson coverage of the union of fresh annuli, from D/2 to 1.5 D.
// Count overlapping ejecta only once when normalizing the intensity.
const fresh=Math.log(.18/.12)/Math.log(9)
const cover=1-Math.exp(-2*Math.PI*2*.077*Math.log(10)*fresh)
const density=d=>.167*(d/.14)**-2.56
const high=density(.15),low=density(3),size=8
const candidates=poisson(size*size*(high-low)*3/(1+2*cover))
// Only the largest band can throw a rock 30 m. Include the half
// diagonal so the nearest corner sees the entire ejecta annulus.
function rims(rough,i,j){
 const x=(i+.5)*size,y=(j+.5)*size,list=[]
 for(const b of bands){
  const s=b.step,r=1.5*b.max+size/Math.SQRT2
  for(let u=Math.floor((x-r)/s);u*s<=x+r;u++)for(let v=Math.floor((y-r)/s);v*s<=y+r;v++)
   gather(rough,b,u,v,x,y,r,list)
 }
 return list.filter(p=>p.depth>=.12*p.d)
}
export function rocksInSquare(rough,i,j,min=0){
 if(!rough||min>3)return []
 // The third of each five draws selects diameter. Jump straight to
 // it without advancing a different stream when distant chips vanish.
 const step=0x9e3779b9,unit=1/4294967296,list=[]
 let n=hash(rough.seed+45678,i,j)+step|0,pits
 const count=candidates(mix(n)*unit)
 // Admit one extra draw at the inverse's rounding boundary.
 const limit=min<=.15?1:(density(min)-low)/(high-low)+unit
 for(let k=0;k<count;k++,n=n+5*step|0){
  const q=mix(n+3*step|0)*unit
  if(q>limit)continue
  const x=(i+mix(n+step|0)*unit)*size,y=(j+mix(n+2*step|0)*unit)*size
  const u=mix(n+5*step|0)*unit,f=fade(rough,x,y)
  if(u>=f)continue
  if(u>=f/3&&!(pits??=rims(rough,i,j)).some(p=>{
   const q=((x-p.x)**2+(y-p.y)**2)/(p.d*p.d)
   return q>=.25&&q<2.25
  }))continue
  const d=.14*((low+(high-low)*q)/.167)**(-1/2.56),a=mix(n+4*step|0)*unit*Math.PI*2
  if(d<min)continue
  list.push({x,y,d,h:.6*d,a})
 }
 return list
}
export function rocksNear(rough,x,y,r){
 if(!rough)return []
 const map=cache(rough).rocks,out=[]
 for(let i=Math.floor((x-r)/size);i*size<=x+r;i++)for(let j=Math.floor((y-r)/size);j*size<=y+r;j++){
  const list=lookup(map,i,j)??save(map,i,j,rocksInSquare(rough,i,j))
  for(const p of list)if((p.x-x)**2+(p.y-y)**2<=r*r)out.push({...p})
 }
 return out
}
function noise(seed,x,y){
 const i=Math.floor(x),j=Math.floor(y),u=smooth(x-i),v=smooth(y-j)
 return ((1-v)*((1-u)*hash(seed,i,j)+u*hash(seed,i+1,j))+
  v*((1-u)*hash(seed,i,j+1)+u*hash(seed,i+1,j+1)))/4294967296
}
export function roughSoil(rough,x,y){
 const f=rough&&fade(rough,x,y)
 if(!f)return {f:1,phi:35*rad,c:170}
 let rim=0
 for(const p of nearby(rough,x,y)){
  const d=Math.sqrt((x-p.x)**2+(y-p.y)**2)/p.d
  if(d<1)rim=Math.max(rim,d<.55?1:smooth((1-d)/.45))
 }
 const soft=noise(rough.seed+56789,x/10,y/10)-.13*rim
 const t=smooth(Math.min(1,Math.max(0,(soft-.23)/.13)))
 const firm=noise(rough.seed+67890,x/10,y/10)
 return {f:1-f+f*(.3+t*(.5+.7*firm)),phi:(35+f*(-5+t*(5+2*firm)))*rad,
  c:170*(1-f)+f*t*(170+180*firm)}
}
