// Heights and granular reflectance on a torus. Keep the generator closed
// over its arguments: its compiled source also runs in the offline worker.
export function makeTile(span){
 if(span!==12.8&&span!==1.5)throw new RangeError('Unknown relief span')
 const side=1024,count=side*side,dx=span/side,limit=span===12.8?.016:.0035
 let state=span===12.8?348191:2335179
 const random=()=>((state=Math.imul(state,1664525)+1013904223|0)>>>0)/4294967296
 const wrap=(x,y)=>(x&1023)+((y&1023)<<10)
 const clamp=x=>Math.min(1,Math.max(0,x))
 const ease=x=>x*x*(3-2*x)
 const encode=x=>Math.round(255*clamp(x))
 const z=new Float32Array(count),rough=new Float32Array(count),fuzz=new Float32Array(count)
 const blanket=new Uint8Array(count),albedo=new Float32Array(count),data=new Uint8Array(count*4)
 // Integer winding numbers let the grids cross both seams at different
 // angles. Amplitudes here, as for the stamps below, are in texels.
 function layer(field,n,a,b,amplitude){
  const grid=new Float32Array(n*n),m=n-1
  for(let i=0;i<grid.length;i++)grid[i]=amplitude*(random()-.5)
  for(let y=0,k=0;y<side;y++)for(let x=0;x<side;x++,k++){
   const u=(a*x+b*y)*n/side,v=(a*y-b*x)*n/side
   const i=Math.floor(u),j=Math.floor(v),t=ease(u-i),s=ease(v-j)
   const l=i&m,r=(i+1)&m,lo=n*(j&m),hi=n*((j+1)&m)
   field[k]+=(1-s)*((1-t)*grid[lo+l]+t*grid[lo+r])+s*((1-t)*grid[hi+l]+t*grid[hi+r])
  }
 }
 layer(rough,4,1,0,1.1)
 layer(rough,8,1,2,.81)
 layer(rough,16,3,-1,.55)
 layer(z,4,1,-1,.42)
 layer(z,16,1,0,.31)
 layer(z,16,1,2,.19)
 layer(z,64,1,-1,.108)
 layer(z,64,3,1,.072)
 layer(z,256,1,-1,.042)
 layer(fuzz,256,2,1,1.6)
 for(let k=0;k<count;k++){
  rough[k]=clamp(.49+rough[k])
  fuzz[k]+=.44*(random()-.5)
 }

 // Stratified inverse CDF for N(>d) per square metre, cut off at both
 // ends. A brighter, crumblier blanket affects placement, never the count.
 function population(c,p,min,max,impact){
  const top=(max*dx)**(-p),range=(min*dx)**(-p)-top
  const n=Math.round(c*span*span*range)
  return Array.from({length:n},(_,i)=>{
   const diameter=(top+range*(i+random())/n)**(-1/p)
   let x,y
   do{
    x=side*random();y=side*random()
    const k=wrap(x,y)
    if(impact||random()<.16+.58*rough[k]+blanket[k]/255)break
   }while(true)
   return {x,y,diameter,angle:random()*Math.PI*2,fresh:random()**4}
  })
 }
 const craters=population(.079,2,8,192,true)
 for(const {x,y,diameter,angle,fresh} of craters){
  const radius=.5*diameter/dx,ext=Math.ceil(2.1*radius)
  const ax=Math.cos(angle)/radius,ay=Math.sin(angle)/radius,aspect=.72+.28*random()
  const depth=Math.min(.91,radius*(.005+.013*random()+.068*fresh))
  for(let j=Math.floor(y)-ext;j<=y+ext;j++)for(let i=Math.floor(x)-ext;i<=x+ext;i++){
   const u=ax*(i-x)+ay*(j-y),v=(ax*(j-y)-ay*(i-x))/aspect
   const r=Math.sqrt(u*u+v*v)
   if(r>2.1)continue
   const k=wrap(i,j),notch=Math.sin(4*u-2*v)*Math.sin(5*v+2*u)
   const t=r*(1+.055*notch+.045*v+.03*fuzz[k]),a=clamp(1-t*t)
   // Worn rims widen, lose material and break up. The little ejecta
   // fans also leave patches bare on the downrange side.
   const lip=clamp(1-((t-1)/(.51-.28*fresh))**2)
   z[k]+=depth*(lip*lip*(.08+.29*fresh)*clamp(.72+.61*notch+.2*v)-a*a)
   const debris=fresh*ease(clamp((r-.7)*4))*ease(clamp(2.1-r))*(.9+.55*notch-.26*u)
   blanket[k]=Math.max(blanket[k],encode(debris))
  }
 }

 // The bed follows the bowl. Loose material above it is an upper
 // envelope: touching particles retain a crease where their flanks meet.
 const cover=new Float32Array(count)
 function particle(x,y,r,h,angle,rock){
  const ax=Math.cos(angle)/r,ay=Math.sin(angle)/r,aspect=1+random()*(rock?.84:.63)
  const colour=rock?.44*(random()-.64):.13*(random()-.46)
  const extent=(rock?1.6:1.18)*r,endX=x+extent,endY=y+extent
  for(let j=Math.ceil(y-extent);j<=endY;j++)for(let i=Math.ceil(x-extent);i<=endX;i++){
   const u=ax*(i-x)+ay*(j-y),v=(ax*(j-y)-ay*(i-x))*aspect
   const k=wrap(i,j)
   const d=rock?Math.max(u,-u-.1*v,v,-v,.74*u+.65*v,-.58*u-.79*v,.75*v-.55*u):
    u*u+v*v+.12*u*v
   const edge=1-d+fuzz[k]*(rock?.09:.28)
   if(edge<=0)continue
   const top=h*(rock?Math.min(.84+.2*u-.14*v,1.75*edge):edge*(1.37-.43*edge))
   if(top>cover[k]){
    cover[k]=top
    albedo[k]=colour
   }
  }
 }
 // Random centres overlap. Most exposed surfaces are only the caps of
 // grains embedded in their neighbours, with sparse isolated voids.
 for(let n=0;n<216000;n++){
  const x=side*random(),y=side*random(),k=wrap(x,y)
  const r=1.1+1.88*random()
  particle(x,y,r,r*(.006+.021*random())*(.57+.8*rough[k]),random()*Math.PI,false)
 }
 // Friable clods tend to collect in rubble-rich areas and around young
 // impacts. Two or three partly buried lobes share a raised centre.
 for(let n=0;n<37000;n++){
  const x=side*random(),y=side*random(),k=wrap(x,y)
  if(random()>.12+.48*rough[k]+1.25*blanket[k]/255)continue
  const r=1.4+4.6*random()**2,h=r*(.022+.065*random()**3)
  const angle=2*Math.PI*random(),lobes=random()<.55?2:3
  for(let l=0;l<lobes;l++){
   const a=angle+l*2*Math.PI/lobes
   particle(x+.37*r*Math.cos(a),y+.37*r*Math.sin(a),r*(.42+.46*random()),h*(.5+.5*random()),a,false)
  }
 }
 const pebbles=population(.013,2.11,3,14,false)
 for(const {x,y,diameter,angle} of pebbles){
  const r=.5*diameter/dx
  particle(x,y,r,r*(.055+.16*random()**2),angle,true)
 }
 const scale=span===12.8?.89:1.35
 for(let k=0;k<count;k++){
  const h=dx*scale*(z[k]+cover[k]-.047)
  data[4*k]=encode(.5+.5*h/limit)
  z[k]=limit*(2*data[4*k]/255-1)
 }
 for(let y=0,k=0;y<side;y++)for(let x=0;x<side;x++,k++){
  const a=z[wrap(x-1,y)],b=z[wrap(x+1,y)],c=z[wrap(x,y-1)],d=z[wrap(x,y+1)]
  data[4*k+1]=encode(.5+(a-b)/(1.2*dx))
  data[4*k+2]=encode(.5+(c-d)/(1.2*dx))
  const crest=(z[k]-.25*(a+b+c+d))/(dx*scale)
  data[4*k+3]=encode(.49+albedo[k]+2.8*crest+.14*blanket[k]/255+.18*fuzz[k]+.07*(rough[k]-.5))
 }
 return {span,limit,data,z,blanket,craters,pebbles}
}

// Stay usable from file:// and with a single embedded HTML distribution.
// The optional horizon pass receives the same decoded heights as the GPU.
export async function soilTiles(extra){
 function generate(make,process,spans){
  return spans.map(span=>{
   const tile=make(span)
   const {limit,data,blanket}=tile
   return {span,limit,data,blanket,extra:process?.(tile)}
  })
 }
 function send(tiles){
  const buffers=[]
  for(const {data,blanket,extra} of tiles){
   buffers.push(data.buffer,blanket.buffer)
   if(extra)buffers.push(extra.buffer)
  }
  self.postMessage(tiles,buffers)
 }
 async function run(spans){
  const code=`(${send})((${generate})(${makeTile},${extra??'undefined'},[${spans}]))`
  const url=URL.createObjectURL(new Blob([code],{type:'text/javascript'}))
  let worker
  try{
   worker=new Worker(url)
   return await new Promise((resolve,reject)=>{
    worker.onmessage=e=>resolve(e.data)
    worker.onerror=e=>reject(new Error(e.message))
   })
  }finally{
   worker?.terminate()
   URL.revokeObjectURL(url)
  }
 }
 const spans=[12.8,1.5]
 if(typeof Worker==='undefined')return generate(makeTile,extra,spans)
 if(navigator.hardwareConcurrency>=4)return (await Promise.all(spans.map(span=>run([span])))).flat()
 return run(spans)
}
