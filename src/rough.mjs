const rad=Math.PI/180,smooth=t=>t*t*(3-2*t)
export function roughState(seed,keep=[]){
 const list=keep.map(({x,y,r})=>({x,y,r}))
 if(!list.some(p=>!p.x&&!p.y&&p.r>=60))list.unshift({x:0,y:0,r:60})
 return {seed,keep:list}
}
function fade(rough,x,y){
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
function gather(rough,b,i,j,u,v,r,list){
 const draw=random(rough.seed+b.seed,i,j)
 const n=b.count(draw())
 for(let k=0;k<n;k++){
  const x=(i+draw())*b.step,y=(j+draw())*b.step
  const inv=b.a+(b.b-b.a)*draw(),age=draw()
  if(r==null){
   const dx=Math.max(0,Math.abs(x-u)-2),dy=Math.max(0,Math.abs(y-v)-2)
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
export function roughHeight(rough,x,y){
 if(!rough)return 0
 const f=fade(rough,x,y)
 if(!f)return 0
 let z=0
 for(const p of nearby(rough,x,y)){
  const q=((x-p.x)**2+(y-p.y)**2)/(p.d*p.d)
  if(q>=1)continue
  if(q<=.25)z+=p.depth*(4*q-1)
  else{
   // Continue the bowl's slope 4k, rounding to a crest no higher than .0288 D.
   const t=2*Math.sqrt(q)-1
   z+=p.depth*(t<.16?t*(2-t/.16):.16*smooth((1-t)/.84))
  }
 }
 return f*z
}

// Poisson coverage of the union of fresh annuli, from D/2 to 1.5 D.
// Count overlapping ejecta only once when normalizing the intensity.
const fresh=Math.log(.18/.12)/Math.log(9)
const cover=1-Math.exp(-2*Math.PI*2*.077*Math.log(10)*fresh)
const density=d=>.167*(d/.14)**-2.56
const high=density(.15),low=density(3),size=8
const candidates=poisson(size*size*(high-low)*3/(1+2*cover))
function rockSquare(rough,map,i,j){
 const old=lookup(map,i,j)
 if(old)return old
 const rand=random(rough.seed+45678,i,j),n=candidates(rand()),list=[]
 const pits=cratersNear(rough,(i+.5)*size,(j+.5)*size,30+size/Math.SQRT2)
  .filter(p=>p.depth>=.12*p.d)
 for(let k=0;k<n;k++){
  const x=(i+rand())*size,y=(j+rand())*size
  const d=.14*((low+(high-low)*rand())/.167)**(-1/2.56),a=rand()*Math.PI*2
  const u=rand(),f=fade(rough,x,y)
  if(u>=f)continue
  if(u>=f/3&&!pits.some(p=>{
   const q=((x-p.x)**2+(y-p.y)**2)/(p.d*p.d)
   return q>=.25&&q<2.25
  }))continue
  list.push({x,y,d,h:.6*d,a})
 }
 return save(map,i,j,list)
}
export function rocksNear(rough,x,y,r){
 if(!rough)return []
 const map=cache(rough).rocks,out=[]
 for(let i=Math.floor((x-r)/size);i*size<=x+r;i++)for(let j=Math.floor((y-r)/size);j*size<=y+r;j++){
  for(const p of rockSquare(rough,map,i,j))if((p.x-x)**2+(p.y-y)**2<=r*r)out.push({...p})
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
