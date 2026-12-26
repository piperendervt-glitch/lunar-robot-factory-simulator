// Run with node tools/suitgen/bake.mjs. All lengths in this file are mm.
// The material lattice is twice as dense in both directions as the game mesh.
// Its seam lines, fixed ends and allowances are part of the cut, not animated.
import {readFileSync,writeFileSync} from 'node:fs'
import {patterns} from './patterns.mjs'
import {stitch} from './join.mjs'

const {max,min,sqrt,round,PI,sin,cos,exp}=Math
const clamp=(x,a,b)=>min(b,max(a,x))
const bell=x=>exp(-x*x)
function drape({name,side,fallen,n,m,fit,creases}){
 const rows=m*2,cols=n*2,count=cols*(rows+1)
 const addr=(i,j)=>j*cols+(i+cols)%cols
 const scalar=()=>new Float64Array(count)
 const x=scalar(),y=scalar(),z=scalar(),nx=scalar(),ny=scalar(),pin=scalar()
 const ease=scalar(),press=scalar(),shade=scalar(),seed=scalar()
 let random=731873+side*173+(fallen?103:0)
 const rand=()=>((random=Math.imul(1664525,random)+1013904223>>>0)/4294967296-.5)
 // A few pressed fold lines bias the direction in which the excess cloth
 // buckles. Vary the starting tucks on opposite sleeves.
 const lines=creases.map(([a,h,w,l,t])=>[a+.36*rand(),h+20*rand(),w,l,t+.21*rand()])
 for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
  const k=addr(i,j),a=i*2*PI/cols,t=j/rows
  const X=cos(a),Y=sin(a),angle=Math.atan2(Y,X*(side||1))
  const [r,s,h,excess,lock=0,ao=1,cx=0,cy=0]=fit(t,X*(side||1),Y,angle)
  x[k]=cx*(side||1)+X*r
  y[k]=cy+Y*s
  z[k]=h
  nx[k]=X
  ny[k]=Y
  const edge=clamp(min(rows-j,j)/6,0,1)
  pin[k]=1-edge*(1-lock)
  ease[k]=edge*excess
  press[k]=min(10,r*.09)
  shade[k]=ao
  let bias=.065*rand()
  for(const [b,u,w,len,slope] of lines){
   const arc=Math.atan2(sin(angle-b),cos(angle-b))*(r+s)/2
   const f=(h-u-arc*slope-arc*arc*.00085)/w
   bias+=bell(arc/len)*(4.7*bell((f-1.33)*.86)-7.8*bell(f*1.35))
  }
  seed[k]=bias*edge
 }
 // Distance constraints for warp, weft and bias. Add warp length where
 // the wearer shortens the inside of a bend. Pin the seams to the shell.
 const X=x.slice(),Y=y.slice(),Z=z.slice()
 const springs=[]
 function link(a,b,stiffness,allowance){
  const dx=X[b]-X[a],dy=Y[b]-Y[a],dz=Z[b]-Z[a]
  springs.push(a,b,stiffness,sqrt(dx*dx+dy*dy+dz*dz)*(1+allowance))
 }
 for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
  const k=addr(i,j),q=addr(i+1,j),slack=ease[k]
  x[k]+=nx[k]*seed[k]
  y[k]+=ny[k]*seed[k]
  link(k,q,.40,.15*slack)
  if(j<rows){
   link(k,k+cols,.485,slack)
   link(k,q+cols,.17,.43*slack)
   link(q,k+cols,.17,.43*slack)
  }
 }
 const cords=Float64Array.from(springs),d=scalar()
 // A damped position-based solve. Project against the inflated inner layer
 // in each local tangent plane, limit shear at the interlining, and penalise
 // bending via the Laplacian of the displacement. Reverse sweep every pass.
 for(let step=0;step<88;step++){
  const reverse=step%2
  for(let r=0;r<cords.length;r+=4){
   const i=reverse?cords.length-r-4:r
   const a=cords[i],b=cords[i+1]
   const dx=x[b]-x[a],dy=y[b]-y[a],dz=z[b]-z[a]
   const c=cords[i+2]*(1-cords[i+3]/sqrt(dx*dx+dy*dy+dz*dz))
   x[a]+=c*dx
   y[a]+=c*dy
   z[a]+=c*dz
   x[b]-=c*dx
   y[b]-=c*dy
   z[b]-=c*dz
  }
  for(let k=0;k<count;k++)d[k]=(x[k]-X[k])*nx[k]+(y[k]-Y[k])*ny[k]
  for(let j=0;j<=rows;j++)for(let i=0;i<cols;i++){
   const k=j*cols+i
   if(!j||j===rows){x[k]=X[k];y[k]=Y[k];z[k]=Z[k];continue}
   const lap=(d[addr(i+1,j)]+d[addr(i-1,j)]+d[k+cols]+d[k-cols])*.25-d[k]
   const free=1-pin[k]
   const displacement=free*clamp(d[k]*.985+.214*lap+.048*seed[k],-press[k],12.8)
   const shear=free*.94*((y[k]-Y[k])*nx[k]-(x[k]-X[k])*ny[k])
   x[k]=X[k]+nx[k]*displacement-ny[k]*shear
   y[k]=Y[k]+ny[k]*displacement+nx[k]*shear
   z[k]=Z[k]+free*(.96*(z[k]-Z[k])-.061)
  }
 }
 // The back plate holds the centre of the cover taut against the liner.
 // Follow the hatch pitch here, before generating normals and AO.
 if(name==='hut')for(let k=0;k<count;k++){
  if(y[k]>-110)continue
  const f=bell(x[k]/95)*clamp(min((z[k]-36)/46,(355-z[k])/69),0,1)
  y[k]+=.87*f*(-176+(z[k]-25)*.02618-y[k])
 }
 // Restrict the displacement field with a tent kernel. Bake signed normals
 // and estimate visibility from the elevation of ridges along eight rays.
 const data=Buffer.alloc(n*(m+1)*10)
 let cursor=0
 for(let j=0;j<=rows;j+=2)for(let i=0;i<cols;i+=2){
  const k=addr(i,j),im=addr(i-1,j),ip=addr(i+1,j),jm=max(0,j-1)*cols+i,jp=min(rows,j+1)*cols+i
  const smooth=a=>j&&j<rows?.56*a[k]+.11*(a[im]+a[ip]+a[jm]+a[jp]):a[k]
  const u=x[ip]-x[im],v=y[ip]-y[im],w=z[ip]-z[im]
  const p=x[jp]-x[jm],q=y[jp]-y[jm],r=z[jp]-z[jm]
  const a=v*r-w*q,b=w*p-u*r,c=u*q-v*p,s=1/sqrt(a*a+b*b+c*c)
  let occlusion=0
  for(let dj=-1;dj<=1;dj++)for(let di=-1;di<=1;di++)if(dj||di){
   let horizon=0
   for(const span of [2,4,7]){
    const row=j+span*dj
    if(row<0||row>rows)break
    const h=addr(i+span*di,row),dx=x[h]-x[k],dy=y[h]-y[k],dz=z[h]-z[k]
    horizon=max(horizon,s*(dx*a+dy*b+dz*c)/sqrt(dx*dx+dy*dy+dz*dz))
   }
   occlusion+=horizon/8
  }
  // Contact with another panel is independent of the wrinkle. Reserve
  // at most four percent for the latter and eight for the fine relief.
  const ao=shade[k]*clamp(1-.14*occlusion+min(0,d[k]*.001),.96,1)
  for(const component of [x,y,z]){data.writeInt16LE(round(smooth(component)*32),cursor);cursor+=2}
  for(const component of [a,b,c])data.writeInt8(round(component*s*127),cursor++)
  data.writeUInt8(round(clamp(ao,0,1)*255),cursor++)
 }
 return [name+side+Number(fallen),[n,m,data.toString('base64')]]
}
const cloth={}
for(const fallen of [false,true])for(const pattern of patterns(fallen)){
 const [key,data]=drape(pattern)
 cloth[key]=data
}
for(const fallen of [false,true])stitch(cloth,fallen)
// Normals can agree with an inside-out surface. Check the geometric
// winding of both triangles against the cut's outward radial direction
// after quantisation, independently of their shading normals.
for(const [name,[n,m,source]] of Object.entries(cloth)){
 const buf=Buffer.from(source,'base64')
 for(let j=0;j<m;j++)for(let i=0;i<n;i++){
  const a=(j*n+i)*10,b=(j*n+(i+1)%n)*10,c=a+n*10,d=b+n*10
  const angle=2*PI*(i+.5)/n
  for(const [q,r] of [[b,d],[d,c]]){
   const delta=(p,k)=>buf.readInt16LE(p+k)-buf.readInt16LE(a+k)
   const x=delta(q,2)*delta(r,4)-delta(q,4)*delta(r,2)
   const y=delta(q,4)*delta(r,0)-delta(q,0)*delta(r,4)
   if(x*cos(angle)+y*sin(angle)<=0)throw Error('Inverted panel '+name+' at '+i+','+j)
  }
 }
}
const output='// Generated by tools/suitgen/bake.mjs\nexport const cloth='+JSON.stringify(cloth,null,1)+'\n'
if(output.length>3500000)throw Error('Cloth data budget exceeded')
const target=new URL('../../src/suit-cloth-data.mjs',import.meta.url)
if(process.argv.includes('--check')){
 if(readFileSync(target,'utf8').replaceAll('\r\n','\n')!==output)throw Error('Rebake the pressure suit')
}else writeFileSync(target,output)
console.log('Suit cloth',output.length,'bytes')
