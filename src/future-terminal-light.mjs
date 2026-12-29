// The terminal is outside the works survey. Its painted wall is only
// five metres from the visitor. Project the fixed, closed exterior in
// one-metre patches, without the moving bridge, ship or emissive panes.
import {integrateApron,sunPatches} from './future-apron-light.mjs'
import {roofGrid} from './future-sun-grid.mjs'
import {lift,hall,origin,turn,toWorld} from './arrival-spec.mjs'

const [cx,cy]=toWorld(lift.x,lift.y)
export const terminalGrid={x:2*Math.round(cx/2)-24,y:2*Math.round(cy/2)-24,step:1,w:48,h:48}
const u=Math.cos(turn),v=Math.sin(turn)
// The opaque deck overhang and the lift landing intercept light on
// the way down from the facade. Keep the space under the hall open.
function blocked(x,y,z,p){
 const t=(origin.z-.12-z)/(p.z-z)
 if(!(t>0&&t<1))return false
 const a=x+t*(p.x-x)-origin.x,b=y+t*(p.y-y)-origin.y
 const X=u*a+v*b,Y=u*b-v*a
 return Math.abs(X)<hall.w&&Y>=hall.y0&&Y<=hall.y1||
  Math.abs(X-lift.x)<1.15&&Math.abs(Y-lift.y)<1.3
}

export function terminalLight(survey,sun,building){
 const {x,y,w,h}=terminalGrid
 const {patches,shaded}=sunPatches(sun,survey,[building],{x:cx,y:cy})
 const data=survey.image.data,top=roofGrid([],survey)
 const grid=()=>new Float32Array(w*h)
 const X=grid(),Y=grid(),Z=grid(),A=grid(),B=grid(),C=grid()
 const index=(a,b)=>(a-120)/2+512*((b+2480)/2)
 function ground(a,b){
  const k=index(a&~1,b&~1),i=a&1,j=512*(b&1)
  return .25*(top[k]+top[k+i]+top[k+j]+top[k+i+j])
 }
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const k=i+j*w,a=x+i,b=y+j
  const dx=.5*(ground(a-1,b)-ground(a+1,b)),dy=.5*(ground(a,b-1)-ground(a,b+1))
  const nz=1/Math.sqrt(1+dx*dx+dy*dy)
  X[k]=a;Y[k]=b;Z[k]=ground(a,b)
  A[k]=dx*nz;B[k]=dy*nz;C[k]=nz
 }
 // The two-metre ground survey already includes the solar horizon,
 // local soil reflectance and cosine of incidence.
 for(let j=y-24;j<=y+h+24;j+=4)for(let i=x-24;i<=x+w+24;i+=4){
  const k=index(i,j),z=top[k],flux=data[k*4+1]
  if(!flux||shaded(i,j,z))continue
  const dx=.25*(top[k-1]-top[k+1]),dy=.25*(top[k-512]-top[k+512])
  const nz=1/Math.sqrt(1+dx*dx+dy*dy),area=16/nz
  patches.push({x:i,y:j,z,nx:dx*nz,ny:dy*nz,nz,area,flux:flux*area,soil:true})
 }
 return integrateApron(terminalGrid,patches,top,{X,Y,Z,A,B,C},grid(),null,blocked)
}
