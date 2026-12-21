// node tools/ryugu-shape.mjs  (no network or dependencies)
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'

const source=new URL('../research/ryugu-shape/source/SHAPE_SFM_49k_v20180804.obj',import.meta.url)
const output=new URL('../src/ryugu-data.mjs',import.meta.url)
const rad=Math.PI/180
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2]
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
const norm=v=>Math.hypot(...v)
const sub=(a,b)=>a.map((v,i)=>v-b[i])
const unit=v=>{const r=norm(v);return v.map(x=>x/r)}

// Assumption about this particular OBJ, see research/ryugu-shape/README.md.
// Rotate by pi about X so that the spin points down in game coordinates.
export const matrix=[[1000,0,0],[0,-1000,0],[0,0,-1000]]
export const gamePoint=v=>matrix.map(row=>dot(row,v))

// Bucket the spherical projection of each triangle on six cube faces.
// A ray inside a triangle has non-negative expansion coefficients in
// its three vertex vectors. Their sum is the reciprocal intersection
// distance for a unit ray. Test both windings and retain the last wall.
function index(faces,maxChord){
 const n=96,cell=x=>Math.max(0,Math.min(n-1,Math.floor((x+1)*n/2)))
 const bins=Array.from({length:6*n*n},()=>[])
 const key=(axis,sign,i,j)=>((axis*2+(sign<0))*n+j)*n+i
 for(const triangle of faces){
  const [a,b,c]=triangle
  const p=cross(b,c),q=cross(c,a),r=cross(a,b),det=dot(a,p)
  const plane=[p,q,r].map(v=>v.map(x=>x/det))
  const u=triangle.map(unit)
  for(let k=0;k<3;k++){
   // Within a projected triangle the unit ray differs from each
   // vertex direction by at most maxChord. On a dominant face the
   // component in the direction of that face is >= 1/sqrt(3).
   const sign=Math.sign(a[k])
   if(u.some(v=>sign*v[k]<1/Math.sqrt(3)-maxChord))continue
   const project=i=>triangle.map(v=>v[i%3]/v[k])
   const x=project(k+1),y=project(k+2)
   if(Math.min(...x)>1||Math.max(...x)<-1||Math.min(...y)>1||Math.max(...y)<-1)continue
   for(let j=cell(Math.min(...y));j<=cell(Math.max(...y));j++)
    for(let i=cell(Math.min(...x));i<=cell(Math.max(...x));i++)
     bins[key(k,sign,i,j)].push(plane)
  }
 }
 return (u,hits)=>{
  let k=0
  if(Math.abs(u[1])>Math.abs(u[k]))k=1
  if(Math.abs(u[2])>Math.abs(u[k]))k=2
  const i=cell(u[(k+1)%3]/u[k]),j=cell(u[(k+2)%3]/u[k])
  let outer=0
  for(const [p,q,r] of bins[key(k,u[k],i,j)]){
   const a=dot(p,u),b=dot(q,u),c=dot(r,u)
   if(Math.min(a,b,c)<-1e-12)continue
   const distance=1/(a+b+c)
   if(hits)hits.push(distance)
   outer=Math.max(outer,distance)
  }
  if(!outer)throw Error('Ray missed the surface at '+u)
  return outer
 }
}

export function survey(){
 const bytes=readFileSync(source)
 const sha256=createHash('sha256').update(bytes).digest('hex')
 const vertices=[],faces=[],ranges=matrix.map(()=>[Infinity,-Infinity])
 let volume=0,area=0,min=Infinity,max=0,edge=0,maxChord=0,back=0,backArea=0
 const lengths=[]
 const moment=[0,0,0]
 for(const line of bytes.toString().trim().split(/\r?\n/)){
  const [kind,...args]=line.trim().split(/\s+/)
  if(kind==='v'&&args.length===3){
   const xyz=args.map(Number),v=gamePoint(xyz)
   vertices.push(v)
   min=Math.min(min,norm(v));max=Math.max(max,norm(v))
   xyz.forEach((x,k)=>{
    ranges[k][0]=Math.min(ranges[k][0],x)
    ranges[k][1]=Math.max(ranges[k][1],x)
   })
  }else if(kind==='f'&&args.length===3){
   const tri=args.map(n=>vertices[n-1]),[a,b,c]=tri
   faces.push(tri)
   const dV=dot(a,cross(b,c))/6,dA=norm(cross(sub(b,a),sub(c,a)))/2
   if(dV<0){back++;backArea+=dA}
   volume+=dV;area+=dA
   for(let k=0;k<3;k++){
    moment[k]+=(a[k]+b[k]+c[k])*dV/4
    const p=tri[k],q=tri[(k+1)%3]
    const length=norm(sub(p,q))
    lengths.push(length)
    edge+=length
    maxChord=Math.max(maxChord,norm(sub(unit(p),unit(q))))
   }
  }else throw Error('Unexpected OBJ record '+line)
 }
 if(maxChord>=1/Math.sqrt(3))throw Error('Enlarge cube bins for longer edges')
 const centroid=moment.map((m,i)=>m/volume*(i?-1:1))
 lengths.sort((a,b)=>a-b)
 const medianEdge=(lengths[lengths.length/2-1]+lengths[lengths.length/2])/2
 const stats={sha256,vertices:vertices.length,faces:faces.length,ranges,min,max,
  volume,area,mean:Math.cbrt(3*volume/(4*Math.PI)),centroid,edge:edge/lengths.length,medianEdge,maxChord,back,backArea}
 return {vertices,faces,stats,ray:index(faces,maxChord)}
}

// Rice-code zig-zag differences of successive latitude strips.
// Pick the shortest code for each group of adjacent longitudes.
function pack(grid,width){
 const values=grid.slice(width,-width),south=grid[0],north=grid.at(-1)
 const bytes=[south&255,south>>8,north&255,north>>8]
 let pending=0,n=0
 function put(bits,length){
  pending|=bits<<n
  n+=length
  while(n>=8){bytes.push(pending&255);pending>>>=8;n-=8}
 }
 for(let i=0;i<values.length;i+=24){
  const block=[]
  for(let j=i;j<Math.min(i+24,values.length);j++){
   const prev=j>=width?values[j-width]:0
   const predicted=prev+(j%width?values[j-1]-(j>=width?values[j-1-width]:0):0)
   const error=values[j]-predicted
   block.push((error<<1)^(error>>31))
  }
  let best=Infinity,k=0
  for(let b=0;b<=15;b++){
   const bits=block.reduce((t,v)=>t+(v>>b)+1+b,0)
   if(bits<best){best=bits;k=b}
  }
  put(k,4)
  for(const x of block){
   for(let j=x>>k;j>0;j--)put(0,1)
   put(1,1)
   put(x&((1<<k)-1),k)
  }
 }
 if(n)put(0,8-n)
 return Buffer.from(bytes).toString('base64')
}

export function convert({ray}){
 const step=.5,scale=50,width=360/step,height=180/step,grid=[]
 let min=Infinity,max=0,maxError=0,squared=0,samplesCount=0
 for(let j=0;j<=height;j++){
  const lat=(j*step-90)*rad,c=Math.cos(lat)
  const polar=j===0||j===height
  for(let i=0;i<(polar?1:width);i++){
   const lon=i*step*rad
   const r=polar?ray([0,0,j===0?-1:1]):ray([c*Math.cos(lon),c*Math.sin(lon),Math.sin(lat)])
   const value=Math.round(r*scale)
   if(polar)grid.push(...Array(width).fill(value))
   else grid.push(value)
   const error=Math.abs(value/scale-r)
   maxError=Math.max(maxError,error)
   squared+=error*error
   samplesCount++
   min=Math.min(min,value/scale);max=Math.max(max,value/scale)
  }
 }
 const packed=pack(grid,width)
 let volume=0,area=0
 const h=step*rad
 // Integrate the actual bilinear surface using two-point Gaussian
 // quadrature in both axes, accounting for meridian convergence.
 const samples=[.5-.5/Math.sqrt(3),.5+.5/Math.sqrt(3)]
 for(let j=0;j<height;j++)for(let i=0;i<width;i++){
  const p=j*width+i,q=j*width+(i+1)%width
  const a=grid[p],b=grid[q],c=grid[p+width],d=grid[q+width]
  for(const y of samples)for(const x of samples){
   const cos=Math.cos((j+y)*h-Math.PI/2)
   const r=((a+(b-a)*x)*(1-y)+(c+(d-c)*x)*y)/scale
   const dx=((b-a)*(1-y)+(d-c)*y)/(h*scale)
   const dy=((c-a)*(1-x)+(d-b)*x)/(h*scale)
   volume+=r**3*cos*h*h/12
   area+=r*Math.hypot(r*cos,dx,dy*cos)*h*h/4
  }
 }
 const stats={min,max,volume,area,mean:Math.cbrt(3*volume/(4*Math.PI)),density:4.5e11/volume,bytes:packed.length,
  samplesCount,maxError,rms:Math.sqrt(squared/samplesCount)}
 const data='// Generated by tools/ryugu-shape.mjs from ISAS/JAXA SfM 49k.\n'+
  'export const STEP='+step+', SCALE='+scale+', VOLUME='+Math.round(volume)+'\n'+
  "export const RYUGU_BYTES='"+packed+"'\n"
 return {stats,data}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const model=survey()
 console.log('OBJ',model.stats)
 const {stats,data}=convert(model)
 console.log('Grid',stats)
 writeFileSync(output,data)
}
