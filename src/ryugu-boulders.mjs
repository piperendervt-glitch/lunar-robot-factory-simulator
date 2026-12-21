// Display only. Each catalogue ID defines one height field inside the
// collision cap, sampled on successively finer subsets of a fixed disc.
import * as T from 'three'
import {rocks,radius,WORLD} from './ryugu-world.mjs'

const {PI,sin,cos,min,max,abs,sqrt,atan2,floor,imul}=Math,rad=PI/180
function hash(id,x,y=0){
 let h=imul(id,0x9e3779b1)^imul(x,0x85ebca6b)^imul(y,0xc2b2ae35)
 h=imul(h^(h>>>16),0x7feb352d)
 h=imul(h^(h>>>15),0x846ca68b)
 return ((h^(h>>>16))>>>0)/4294967296
}
const grain=Float32Array.from({length:4096},(_,i)=>hash(i,0))
function noise(id,x,y){
 const i=floor(x),j=floor(y)
 x-=i;y-=j
 x*=x*(3-2*x);y*=y*(3-2*y)
 const k=id*1013+i+67*j
 return (grain[k&4095]*(1-x)+grain[(k+1)&4095]*x)*(1-y)+
        (grain[(k+67)&4095]*(1-x)+grain[(k+68)&4095]*x)*y
}

// Map nested square grids to the disc. Equal angle increments around
// each square avoid thin slivers and the singular fan at the summit.
function disc(n){
 const samples=[],indices=[]
 for(let j=-n/2;j<=n/2;j++)for(let i=-n/2;i<=n/2;i++){
  const k=samples.length,d=max(abs(i),abs(j)),r=d*2/n
  const t=!d?0:PI/4*(abs(i)>=abs(j)?j/i+(i<0?4:0):(j>0?2:6)-i/j)
  samples.push({r,x:cos(t),y:sin(t)})
  if(i===-n/2||j===-n/2)continue
  const a=k-n-2,b=k-n-1,c=k-1
  // Across a corner of a square, use the shorter diagonal.
  if((i>0)===(j>0))indices.push(a,b,k,a,k,c)
  else indices.push(a,b,c,b,k,c)
 }
 return {samples,indices:new Uint16Array(indices)}
}
const grids=[4,8,16,32,64].map(disc)

function fracture({id,u,lon}){
 const rand=k=>hash(id,k)
 const rough=rand(1)<.6,split=rand(2)<.22,slab=!split&&rand(3)<.25
 const shade=(rough?.96:1.06)+.09*(rand(4)-.5)
 const t=rand(5)*2*PI,c=cos(t),s=sin(t)
 // Rotate the tangent frame once per rock.
 const [x,y,z]=u,e=-sin(lon*rad),f=cos(lon*rad),g=sqrt(x*x+y*y)
 const ex=e*c-f*z*s,ey=f*c+e*z*s,ez=g*s
 const nx=-e*s-f*z*c,ny=-f*s+e*z*c,nz=g*c
 const cuts=[],faces=4+floor(4*rand(6))
 for(let i=0;i<faces;i++){
  const angle=2*PI*(i+.52*rand(10+i))/faces
  const edge=.78+.20*rand(20+i)
  cuts.push({x:cos(angle),y:sin(angle),edge,slope:(1.02+1.09*rand(30+i))/edge})
 }
 function reach(x,y){
  let d=1
  for(const plane of cuts){
   const dot=x*plane.x+y*plane.y
   if(dot*d>plane.edge)d=plane.edge/dot
  }
  if(slab&&abs(y)*d>.78)d=.78/abs(y)
  return d
 }
 // A tilted cleavage face and an occasional opposite pair of steep
 // flanks leave a slab. A fracture can separate two raised shoulders.
 const slope=.69+.43*rand(7),offset=.16+.27*rand(8),drop=.46-.16*rand(9)
 const width=.16+.27*rand(40),lean=.68*rand(41)-.34,axis=rand(42)<.5?1:-1
 return {rough,split,slab,shade,ex,ey,ez,nx,ny,nz,cuts,reach,slope,offset,drop,width,lean,axis}
}

// Loose debris uses the same clipped outline as the buried edge.
export function footprint(rock){
 const {ex,ey,ez,nx,ny,nz,reach}=fracture(rock)
 return (x,y,z)=>{
  const i=ex*x+ey*y+ez*z,j=nx*x+ny*y+nz*z,d=sqrt(i*i+j*j)||1
  return rock.a*reach(i/d,j/d)
 }
}

function fragment(rock,level){
 const {id,u:[x,y,z],a,r}=rock,{samples,indices}=grids[level]
 const {rough,split,slab,shade,ex,ey,ez,nx,ny,nz,cuts,reach,slope,offset,drop,width,lean,axis}=fracture(rock)
 const position=new Float32Array(3*samples.length),color=new Float32Array(position.length)
 const planes=new Uint8Array(samples.length)
 let k=0
 for(const p of samples){
  const d=p.r*reach(p.x,p.y),v=p.x*d,w=p.y*d
  // Heights in units of a. Preserve the exact summit and seal the
  // rim under the terrain despite its piecewise linear interpolation.
  let h=1-d*d,dark=1,face=0,chips=0
  if(p.r===1)h=-.06/a
  else if(p.r){
   const roof=1.027-slope*v+lean*w
   if(roof<h){face=1;h=roof}
   for(let i=0;i<cuts.length;i++){
    const plane=cuts[i],cut=(plane.edge-plane.x*v-plane.y*w)*plane.slope
    if(cut<h){face=2+i;h=cut}
   }
   const lumps=noise(id,v*4,w*4)
   // One or both sides of the inclined upper plate have broken away.
   // A steep wall meets the lower ledge before the buried rim. Shifting
   // both breaks off centre exposes different flanks in silhouette.
   const fault=(rough?.15:.064)*(lumps-.5)
   const cross=axis*(w+lean*v)+fault
   const bank=slab?max(cross,-cross-.09):cross
   const wall=.84+4.4*(width-bank),shelf=.68-.64*bank+.26*v
   if(max(wall,shelf)<h){h=max(wall,shelf);face=wall>shelf?10:11}
   const lid=1.032+.68*v+.34*cross
   if(lid<h){face=12;h=lid}
   const layer=v+.35*w+.034*sin(8*w+id)+fault
   const groove=split?max(0,1-abs(layer-offset)/.154):0
   const ledge=split?0:max(0,min(1,11*(layer-offset)))
   const step=max(0,min(1,17*(-layer-.29-width*.38)))
   // Ridged chips at three scales. Taper at the summit and buried
   // edge to keep the highest point intact without a flat basal shelf.
   const crust=.28*abs(lumps-.45)+.11*noise(id,w*11,-v*11)+.045*noise(id,v*27,w*27)
   const relief=crust*(rough?1:.28)
   const taper=min(1,(1-p.r)*5)
   h-=min(1,d*d*38,h*(.86+.99*taper))*min(.47,.47*groove+drop*ledge+.14*step+relief)
   chips=max(0,.08-.35*crust)*taper
   if(groove)face=layer<offset?13:14
   if(ledge>0&&ledge<1)face=15
   dark=1-.36*groove-.4*ledge*(1-ledge)
  }
  planes[k/3]=face
  // Solve for the same chord distance as the world (the local ground
  // radius also depends on direction). Check the last iterate explicitly
  // so that steep changes in the measured field cannot overshoot the cap.
  let R=r,X,Y,Z,rho
  for(let j=0;j<=6;j++){
   const scale=2*a/((j===6?WORLD.max:R)+r)
   const l=d*d*scale*scale,q=1-.5*l,b=scale*sqrt(1-.25*l)
   X=x*q+(ex*v+nx*w)*b
   Y=y*q+(ey*v+ny*w)*b
   Z=z*q+(ez*v+nz*w)*b
   R=radius(atan2(Z,sqrt(X*X+Y*Y))/rad,atan2(Y,X)/rad)
   rho=d*scale*(R+r)/(2*a)
   if(rho<=1.00001&&abs(rho-d)<.003)break
  }
  // A hard clamp on deep cuts would expose a smooth second paraboloid.
  // Keep the chip ridges there too and round their join over 4% of a.
  // Both terms vanish at the embedded rim.
  const cap=1-rho*rho,low=cap-.47+chips
  const join=max(0,min(.04,1-p.r)-abs(h-low))
  h=min(cap,max(h,low)+join*join/.16)
  const height=R+a*h,albedo=shade*dark*(.55+.45*min(1,max(0,h*a/.22)))
  position[k]=X*height;position[k+1]=Y*height;position[k+2]=Z*height
  color[k]=.046*albedo;color[k+1]=.045*albedo;color[k+2]=.044*albedo
  k+=3
 }
 // Smooth the local relief, favouring neighbouring triangles on the
 // same cut plane to keep the planar type's ridges narrow.
 const normal=new Float32Array(position.length)
 for(let k=0;k<indices.length;k+=3){
  const i=3*indices[k],j=3*indices[k+1],l=3*indices[k+2]
  const ax=position[j]-position[i],ay=position[j+1]-position[i+1],az=position[j+2]-position[i+2]
  const bx=position[l]-position[i],by=position[l+1]-position[i+1],bz=position[l+2]-position[i+2]
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx
  const p=planes[i/3],q=planes[j/3],r=planes[l/3]
  const a=rough?1:.12+(p===q)+(p===r),b=rough?1:.12+(q===r)+(q===p),c=rough?1:.12+(r===p)+(r===q)
  normal[i]+=a*x;normal[i+1]+=a*y;normal[i+2]+=a*z
  normal[j]+=b*x;normal[j+1]+=b*y;normal[j+2]+=b*z
  normal[l]+=c*x;normal[l+1]+=c*y;normal[l+2]+=c*z
 }
 for(let i=0;i<normal.length;i+=3){
  const x=normal[i],y=normal[i+1],z=normal[i+2],k=1/sqrt(x*x+y*y+z*z)
  normal[i]=x*k;normal[i+1]=y*k;normal[i+2]=z*k
 }
 return {id,level,position,color,normal,kind:rough?1:2,indices}
}

// Keep only the most recently visited neighbourhood, with immutable
// chunks so repeating the same location produces the same bytes.
let previous=new Map(),centre,region
function neighbourhood(x,y,z){
 // Invalidate before leaving a 50 m margin on the same 370 m inner
 // search sphere used by the world. This keeps catalogue order stable.
 if(!centre||(centre.x-x)**2+(centre.y-y)**2+(centre.z-z)**2>(50/370)**2){
  centre={x,y,z}
  region=rocks().filter(({u,a})=>(x-u[0])**2+(y-u[1])**2+(z-u[2])**2<=((210+a)/370)**2)
 }
 return region
}
export function boulders(focus){
 const next=new Map(),parts=[]
 const lat=(focus?.lat||0)*rad,lon=(focus?.lon||0)*rad,R=focus?radius(focus.lat,focus.lon):0
 const x=cos(lat)*cos(lon),y=cos(lat)*sin(lon),z=sin(lat)
 let vertices=0,corners=0
 for(const rock of focus?neighbourhood(x,y,z):rocks()){
  if(!focus&&rock.diameter<5)break
  let level=0
  if(focus){
   const u=rock.u,d2=(x-u[0])**2+(y-u[1])**2+(z-u[2])**2
   const d=sqrt(d2)*(R+rock.r)*.5-rock.a
   if(d>160)continue
   const q=d/rock.a
   level=q<3?4:q<8?3:q<18?2:q<50||d<64?1:0
  }
  const old=previous.get(rock.id)
  const part=old?.level===level?old:fragment(rock,level)
  if(focus)next.set(rock.id,part)
  parts.push(part)
  vertices+=part.position.length/3
  corners+=part.indices.length
 }
 if(focus)previous=next
 const g=new T.BufferGeometry(),ids=new Float32Array(vertices),kind=new Float32Array(vertices)
 const position=new Float32Array(vertices*3),color=new Float32Array(vertices*3),normal=new Float32Array(vertices*3)
 const idx=vertices>65535?new Uint32Array(corners):new Uint16Array(corners)
 let start=0,j=0
 for(const part of parts){
  position.set(part.position,3*start);normal.set(part.normal,3*start);color.set(part.color,3*start)
  const end=start+part.position.length/3
  ids.fill(part.id,start,end);kind.fill(part.kind,start,end)
  for(let i=0;i<part.indices.length;i++)idx[j++]=part.indices[i]+start
  start=end
 }
 g.setIndex(new T.BufferAttribute(idx,1))
 g.setAttribute('position',new T.BufferAttribute(position,3))
 g.setAttribute('color',new T.BufferAttribute(color,3))
 g.setAttribute('normal',new T.BufferAttribute(normal,3))
 g.setAttribute('blockId',new T.BufferAttribute(ids,1))
 g.setAttribute('kind',new T.BufferAttribute(kind,1))
 g.userData.rocks=ids
 return g
}
