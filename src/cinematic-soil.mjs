// Additional profile of the lookout in the desktop excursion only. All
// coordinates stay in the survey frame (metres), including at a handoff
// between the near grid, the rings and a worker-prepared replacement.
import {lookout} from './future-growth.mjs'

const {south,top,radius,west,east}=lookout
const centre=(west+east)/2,outer=radius+19.5
const {abs,max,min,floor,sqrt,imul}=Math
const s=t=>t<0?0:t>1?1:t*t*(3-2*t)
function hash(i,j){
 let t=imul(i,0x74249bc1)^imul(j,0x3841d629)
 t=imul(t^(t>>>16),0x7feb352d);t=imul(t^(t>>>15),0x846ca68b)
 return ((t^(t>>>16))>>>0)/4294967296
}
function n(x,y){
 const i=floor(x),j=floor(y),u=s(x-i),v=s(y-j)
 return (1-v)*((1-u)*hash(i,j)+u*hash(i+1,j))+v*((1-u)*hash(i,j+1)+u*hash(i+1,j+1))-.5
}
function bowl(x,y,d,k){
 const a=x/d+k,b=y/d+7*k,i=floor(a),j=floor(b)
 const r=hash(i,j)
 if(r>.65)return 0
 const h=hash(i+6,j+15),m=hash(j-12,i)
 const dx=a-i-.22-.56*m,dy=b-j-.21-.58*h,R=.115+.21*hash(i-52,j+13)
 const v=(dx+dy*(r-.32))**2+dy*dy*(.73+.69*m)
 if(v>2.6*R*R)return 0
 const t=sqrt(v)/R
 const lip=s(1-abs(t-1)/.52)
 return d*R*(.18+.29*h)*(.20*lip*(1+(dx-dy)*.92)-s(1-t))
}
function layer(a,b){
 const x=a-centre,y=b-south
 const strength=s((33-abs(x-3))/10)*s((36-abs(y))/13)*(1-s((a-322)/9))
 if(strength===0)return 0
 // Compact wheel lines, not the entire turning apron.
 const cross=abs(sqrt(x*x+min(y,0)**2)-radius)
 const lane=s((cross-1.7)/3.1)
 const wheel=.31+.69*s((abs(cross-1.075)-.19)/.39)
 const pin=max(0,min(16,Math.round((b+2044)/2.4)))
 const pad=s((Math.hypot(a-318.9,b+2044-2.4*pin)-.235)/.47)
 const fine=1-s((max(abs(a-314),abs(b+2053))-10.7)/3)
 const x0=x+.24*n(.57*x,.64*y),y0=y+.19*n(.61*y,.57*x)
 const u=.798*x0-.602*y0,v=.602*x0+.798*y0
 const low=.17*n(x/4.1,y/4.1)+.089*n(u/1.65,v/1.65)+.11*n(u/8+5,v/8)
 const broad=low+bowl(u,v,5.45,22)*.65
 const close=.038*n(x0/.57,y0/.57)+.014*n(u/.287,v/.287)+bowl(x0,y0,1.86,100)*.87+bowl(u,v,.99,403)*.72
 return pad*strength*( (.26+.74*lane)*broad+wheel*(.64+.42*lane)*fine*close )
}

// Blend the south face into the tangent of the U-turn's shoulder. Retain
// the level road, and use the same evaluation under the observer's feet.
function shoulder(x,y,z){
 const u=x-centre,v=max(0,south-y),r=sqrt(u*u+v*v)
 const weight=s((r-radius-4)/1.05)*s((outer-r)/10)*s((south+9-y)/9)
 if(!weight)return z
 const crown=radius+5.25-.19*u/r+.45*v/r*(1+.5*u/r)
 const d=max(0,r-crown)
 return z+weight*(top-.405*(sqrt(10.24+d*d)-3.2)-z)
}

// A sharp step at the base of Hangar 2 used to cross the 2 m rings as
// triangles sticking out of the wall. Continue the lower apron just
// inside the foundation. Blend out before the neighbouring slab.
function foundation(x,y,z){
 const run=min(x-390,y+1969)
 if(run>=3.6)return z
 const fall=s((y+1977)/6)*s((429-x)/4)*s((x-384)/4)*s((-1938-y)/4)
 const d=max(0,x-390),under=min(-197.02,-200.52+.086*d+.0013*d*d)
 return z+fall*s((3.6-run)/3.5)*s((z-under+.25)/.58)*(min(z,under)-z)
}

const onSummit=(x,y)=>abs(x-centre)<outer&&abs(y-south)<36
const byHangar=(x,y)=>x>384&&x<429&&y> -1977&&y< -1938
export function cinematicHeight(x,y,z){
 if(onSummit(x,y))return shoulder(x,y,z)+layer(x,y)
 return byHangar(x,y)?foundation(x,y,z):z
}

// Called only on a newly surveyed, undisturbed draw grid, never on live
// pressure or tyre marks. The worker and the immediate fallback share
// this path. Differentiate the correction, including the blend into the
// old survey's slopes, so lighting is independent of the current LOD.
export function cinematicSurvey({x:ox,y:oy,position:p,normal,base,slopes}){
 if(abs(ox-350)>330||abs(oy+2000)>330)return
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)
  if(!onSummit(x,y)&&!byHangar(x,y))continue
  const z=base[i],a=slopes[2*i],b=slopes[2*i+1]
  const h=.089
  const dx=(cinematicHeight(x-h,y,z+a*h)-cinematicHeight(x+h,y,z-a*h))/(2*h)
  const dy=(cinematicHeight(x,y-h,z+b*h)-cinematicHeight(x,y+h,z-b*h))/(2*h)
  base[i]=cinematicHeight(x,y,z)
  p.setZ(i,base[i])
  slopes[2*i]=dx;slopes[2*i+1]=dy
  const inv=1/sqrt(1+dx*dx+dy*dy)
  normal.setXYZ(i,dx*inv,dy*inv,inv)
 }
}
