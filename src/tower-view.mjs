// The tall control tower and its closed way to the base. SI, local origin
// on the ground floor. The cab is an octagon with one tilted pane a side;
// below it four columns brace the round pressure shaft.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,lathe,tilt,along,loft} from './mesh.mjs'
import {both,beam,ring,steel,rim,alloy,dark,seal,foil,safety,white,edge} from './heavy-geometry.mjs'
import {cable,plinth,seat,bolts} from './works-shapes.mjs'
import {HIGH,WAY,towerBase,alongWay,wayLength} from './tower.mjs'
import {dock} from './realism.mjs'
import {clamp} from './physics.mjs'

const {PI,cos,sin,max,min,floor,round,tan,atan2,hypot,abs}=Math,tau=2*PI
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4()
const shift=(m,...a)=>m.clone().multiply(M().makeTranslation(...a)),yaw=a=>M().makeRotationZ(a)
const paint=[white,'d4d6d6','e0dfdb'],panel='1a242e'
const around=(n,fn,a=0)=>{for(let i=0;i<n;i++)group([0,0,0],a+tau*i/n,()=>fn(i))}
const G=HIGH.gate,S=HIGH.shaft,N=HIGH.rings,pitch=(HIGH.cab.z-G.h)/N,sr=S.r+.12
// Prism on the +X side of an octagon. Rows are [z, apothem, half width].
const plate=([z,a,h],[Z,A,H],t,k,y=0)=>loft([-t,0].map(d=>[[a+d,y-h,z],[a+d,y+h,z],[A+d,y+H,Z],[A+d,y-H,Z]]),k)
const half=a=>a*tan(PI/8)

// ---- ground floor --------------------------------------------------------
function gate(l){
 const n=l===2?72:l?36:16,r=G.r
 ring(-.1,.08,r+.2,.34,steel,n,l?.02:0)
 lathe([[.08,r-.03],[2.5,r-.03]],dark,n)
 lathe([[2.42,r],[2.52,r+.07],[2.66,r+.05],[2.86,r-.3],[2.98,sr+.55],[3.02,sr+.1]],paint[2],n)
 if(!l)lathe([[.08,r],[2.42,r]],paint[0],n)
 else around(24,i=>{
  // Bolted cover panels, left out where a door or a leg stands.
  const a=tau*i/24
  if(max(abs(cos(a)),abs(sin(a)))>.96)return
  const w=2*r*tan(PI/24)-.03
  for(const [z,h,j] of [[.62,1.04,0],[1.78,1.2,1]]){
   B(r-.005,0,z,.05,w,h,paint[(i+j)%3],l===2?.03:0,l===2?.012:0)
   if(l===2)for(const s of both)for(const q of both)R([r+.018,s*(w/2-.05),z+q*(h/2-.06)],[r+.03,s*(w/2-.05),z+q*(h/2-.06)],.014,rim,6)
  }
 })
 if(!l)return
 for(const z of [.12,2.46])ring(z-.05,z+.05,r+.08,.08,alloy,n,.012)
 around(12,i=>cable([[r+.04,0,2.6],[r-.24,0,2.86],[sr+.5,0,2.985],[sr+.12,0,3.02]],.028,i%3?alloy:edge),PI/12)
 // Air and water plant beside the wall, under a hood.
 group([0,0,0],PI/4+.36,()=>{
  B(r+.5,0,.62,.8,1.3,1.1,paint[1],.05,.02);B(r+.5,0,1.2,.88,1.4,.06,edge,.05)
  for(let j=0;j<7;j++)B(r+.905,(j-3)*.16,.66,.012,.11,.72,dark)
  for(const s of both)cable([[r+.3,s*.42,1.2],[r+.3,s*.42,1.5],[r-.02,s*.42,1.5]],.05,foil)
 })
 group([0,0,0],PI/4-.4,()=>{
  for(const s of both){C(r+.42,s*.3,.8,.25,1.3,foil,l===2?28:14,.05);C(r+.42,s*.3,1.5,.06,.12,alloy,12);ring(.4,.46,.262,.02,alloy,20)}
  cable([[r+.42,-.3,1.55],[r+.42,-.3,1.72],[r+.42,.3,1.72],[r+.42,.3,1.55]],.022,alloy)
  cable([[r+.42,.0,1.72],[r+.2,0,1.72],[r-.02,0,1.72]],.022,alloy)
 })
}
// Way out to the side of the plinth. A way of the base ends on its flange.
const port=(joined,l)=>()=>{
 const z=WAY.axis+.18,n=l===2?48:l?28:12,e=HIGH.port
 along([G.r-.16,0,z],[e-.08,0,z],h=>{
  C(0,0,h/2,WAY.r-.02,h,paint[1],n)
  if(l)for(const u of [.24,.62,1])ring(u-.03,u+.03,WAY.r+.04,.07,alloy,n,.012)
 })
 along([e-.14,0,z],[e,0,z],h=>{
  ring(0,h,WAY.r+.12,.2,steel,n,l?.02:0)
  if(!joined)C(0,0,h-.03,WAY.r-.06,.08,paint[0],n,l?.02:0)
  if(l)for(let i=0;i<24;i++)group([0,0,0],tau*i/24,()=>C(WAY.r+.045,0,h+.012,.026,.03,rim,6))
 })
 for(const s of both){B(e-.5,s*.66,.12,.26,.2,.5,steel,l?.03:0);if(l)B(e-.5,s*.66,-.09,.42,.36,.07,edge,.03)}
 if(!l||joined)return
 for(let i=0;i<6;i++){const a=tau*i/6;beam([e+.02,.16*cos(a),z+.16*sin(a)],[e+.02,.84*cos(a),z+.84*sin(a)],.05,.04,edge)}
 R([e-.02,0,z],[e+.07,0,z],.18,dark,20);R([e+.09,-.2,z],[e+.09,.2,z],.022,safety,10)
}
// Splayed legs from the corners of the plinth to the four columns.
function legs(l){
 around(4,()=>{
  const d=5.05,c=2.75
  B(d,0,.02,.7,.7,.12,steel,l?.05:0)
  beam([d,0,.05],[c,0,G.h+pitch*.98],.24,.2,white)
  beam([d-1.02,0,1.32],[sr+.1,0,G.h+.5],.1,.1,edge)
  if(!l)return
  bolts(d,0,.1,6,.27,.03);B(d-.06,0,.2,.34,.3,.3,edge,.04)
  R([d-.02,-.2,.24],[d-.02,.2,.24],.06,rim,14)
  // Jack that lifted the shaft while the rings were set in below it.
  // It stands on a bracket of the ring frame of the ground floor.
  B(c-.12,0,G.h-.05,.7,.46,.14,steel,.04);for(const s of both)loft([[[G.r-.06,s*.17-.02,2.94],[c+.2,s*.17-.02,2.94],[c+.2,s*.17-.02,2.84],[G.r-.06,s*.17-.02,2.0]],[[G.r-.06,s*.17+.02,2.94],[c+.2,s*.17+.02,2.94],[c+.2,s*.17+.02,2.84],[G.r-.06,s*.17+.02,2.0]]],edge)
  C(c,0,G.h+.62,.13,1.1,alloy,20,.02);C(c,0,G.h+1.36,.07,.7,rim,16);B(c,0,G.h+.06,.42,.42,.1,steel,.04)
 },PI/4)
}

// ---- shaft ---------------------------------------------------------------
function course(l){
 const n=l===2?56:l?28:12,h=pitch
 lathe([[0,sr],[h,sr]],paint[1],n)
 if(!l)return
 for(const z of [.05,h-.05])ring(z-.05,z+.05,sr+.12,.13,z<1?steel:alloy,n,.012)
 around(l===2?16:8,i=>{B(sr+.03,0,h/2,.07,.045,h-.2,i%2?edge:alloy)
  if(l===2)for(const z of [.05,h-.05])R([sr+.075,.13,z-.07],[sr+.075,.13,z+.07],.014,rim,6)
 },PI/16)
 // One small window a storey. It climbs round the shaft with the stair.
 along([sr-.02,0,h*.56],[sr+.1,0,h*.56],u=>{ring(0,u,.24,.08,steel,l===2?28:16,.012);C(0,0,u-.05,.17,.03,'12222c',l===2?28:16)})
}
function bay(l){
 const h=pitch,q=1.95,c=k=>[[1,1],[-1,1],[-1,-1],[1,-1]][k%4].map(v=>v*q)
 for(let k=0;k<4;k++){
  const a=c(k),b=c(k+1)
  R([...a,0],[...a,h],l?.1:.13,white,l?16:6)
  R([...a,h],[...b,h],.05,edge,l?10:5)
  R([...a,.05],[...b,h-.03],l?.032:.055,alloy,l?8:4)
  if(!l)continue
  R([...b,.05],[...a,h-.03],.032,alloy,8)
  const m=[(a[0]+b[0])/2,(a[1]+b[1])/2]
  B(m[0],m[1],h/2,.13,.13,.13,steel,.02)
  B(a[0],a[1],h-.02,.28,.28,.2,edge,.05)
  // Strut from the node to the ring flange.
  const s=sr/hypot(...a);beam([...a,h-.05],[a[0]*s,a[1]*s,h-.05],.09,.09,edge)
  if(l===2)for(const t of both)C(a[0]+t*.1,a[1]-t*.1,h+.095,.022,.03,rim,6)
 }
}
// Ladder with hoops on the south, services on the east, radiators on the
// two sides that look along the row of columns.
function riser(top,l){
 const lo=G.h+.1,Y=-sr-.34
 if(l){
  for(const s of both)R([s*.22,Y,lo],[s*.22,Y,top],.024,safety,8)
  for(let z=lo+.2;z<top;z+=.31)R([-.22,Y,z],[.22,Y,z],.014,alloy,l===2?8:4)
  for(let z=lo+2.1;z<top;z+=l===2?1.03:2.05){
   cable(Array.from({length:9},(_,i)=>[.4*cos(PI+i*PI/8),Y+.58*sin(PI+i*PI/8),z]),.014,safety)
   for(const s of both)R([s*.22,Y,z],[s*.22,-sr-.05,z],.018,steel,6)
  }
  for(let i=0;i<7;i++){const y=(i-3)*.1;R([sr+.26,y,lo-.4],[sr+.26,y,top],i<2?.045:.024,i<2?foil:i%2?seal:alloy,8)}
  for(let z=lo+.4;z<top;z+=pitch/2)B(sr+.21,0,z,.06,.8,.05,steel)
 }
}
function radiators(l){
 for(const s of both)group([0,0,0],s>0?PI/2:PI,()=>{
  const x=2.16
  for(let j=0;j<4;j++){
   const y=(j-1.5)*.9
   B(x,y,2.05,.045,.84,4.0,panel,0)
   if(l){B(x+.026,y,2.05,.01,.78,3.9,j%2?'202c38':'25323f');for(let i=-2;i<=2;i++)if(l===2)B(x+.034,y+i*.15,2.05,.014,.016,3.8,'41505e')}
  }
  for(const z of [.02,4.08]){R([x,-1.84,z],[x,1.84,z],.05,foil,l?12:5);if(l)for(let j=0;j<5;j++)C(x,(j-2)*.9,z,.065,.09,alloy,10)}
 })
}

// Light behind a small window.
const pane=(a,b,r)=>along(a,b,h=>C(0,0,h/2,r,h,'ffffff',20))

// ---- cab -----------------------------------------------------------------
const sill=.95,head=2.4,A=[3.58,3.66,4.06,4.1]
function flare(l){
 const n=l===2?72:l?36:16
 lathe([[-2.7,sr+.02],[-2.5,sr+.16],[-1.2,2.86],[-.42,3.56],[-.3,3.64]],paint[2],n)
 if(!l)return
 for(const [z,r] of [[-2.52,sr+.2],[-1.2,2.93],[-.36,3.68]])ring(z-.045,z+.045,r,.1,alloy,n,.012)
 around(16,i=>{
  cable([[sr+.2,0,-2.46],[2.88,0,-1.19],[3.6,0,-.4]],.036,i%4?edge:steel)
  // Louvres of the machinery floor between every other pair of ribs.
  if(i%2)return
  group([0,0,0],PI/16,()=>along([2.4,0,-1.72],[2.76,0,-1.34],h=>{
   const m=h/2
   B(0,.02,m,.66,.05,h+.16,dark,.02)
   for(const s of both){B(s*.33,.05,m,.045,.08,h+.2,edge);B(0,.05,m+s*(h/2+.09),.7,.08,.045,edge)}
   if(l===2)for(let j=0;j<7;j++)tilt([0,.06,h*(j+.5)/7],.5,()=>B(0,0,0,.6,.07,.012,alloy))
  }))
 })
}
function walls(l){
 around(8,i=>{
  const w0=half(A[0]),w1=half(A[1]),w2=half(A[2]),w3=half(A[3]),post=.17
  plate([-.32,A[0],w0],[sill,A[1],w1],.12,paint[1])
  plate([head,A[2],w2],[head+.42,A[3],w3],.14,paint[1])
  // Corner posts lean out with the glass.
  for(const s of both)plate([sill,A[1],post/2],[head,A[2],post/2],.17,paint[0],s*(w1-post/2)),
   beam([A[1]-.09,s*(w1-.06),sill],[A[2]-.09,s*(w2-.06),head],.15,.2,paint[0])
  if(!l)return
  const e=.028
  // Frame round the pane, with its clamps.
  for(const [z,a,h] of [[sill+.02,A[1],w1-.1],[head-.02,A[2],w2-.1]])B(a+.01,0,z,.13,2*h,.1,steel,.02)
  for(const s of both)beam([A[1]+.01,s*(w1-.2),sill],[A[2]+.01,s*(w2-.2),head],.07,.1,steel)
  if(l===2)for(let j=-6;j<=6;j++)for(const [z,a] of [[sill+.02,A[1]],[head-.02,A[2]]])R([a+.07,j*.2,z],[a+.095,j*.2,z],.02,rim,6)
  // Cover panels under the sill and over the pane.
  for(let j=0;j<3;j++){
   const y=(j-1)*.92
   B(A[0]+.045+e,y,.3,.04,.87,.98,paint[(i+j)%3],l===2?.03:0,l===2?.012:0)
   if(l===2)for(const s of both)for(const q of both)R([A[0]+.09,y+s*.38,.3+q*.42],[A[0]+.105,y+s*.38,.3+q*.42],.014,rim,6)
  }
  B(A[3]+.02,0,head+.22,.04,2*w3-.3,.3,i%2?paint[0]:paint[2],l===2?.03:0)
  // Washing pipe over the pane keeps the dust off.
  R([A[2]+.14,-w2+.25,head+.05],[A[2]+.14,w2-.25,head+.05],.022,alloy,8)
  if(l===2)for(let j=-4;j<=4;j++)R([A[2]+.14,j*.28,head+.05],[A[2]+.11,j*.28,head-.02],.012,rim,6)
 })
}
function walkway(l){
 const a=4.28,b=3.62
 around(8,()=>{
  const z=-.36
  plate([z,a,half(a)],[z+.1,a,half(a)],.06,edge)
  loft([[[b,-half(b),z],[a,-half(a),z],[a,half(a),z],[b,half(b),z]],[[b,-half(b),z+.05],[a,-half(a),z+.05],[a,half(a),z+.05],[b,half(b),z+.05]]],l?'6b747b':edge)
  if(!l)return
  for(const h of [.62,1.12])R([a-.05,-half(a-.05),z+h],[a-.05,half(a-.05),z+h],.022,safety,8)
  for(let j=0;j<4;j++)R([a-.05,half(a-.05)*(2*j/4-1),z],[a-.05,half(a-.05)*(2*j/4-1),z+1.12],.022,safety,8)
  if(l===2)for(let j=-7;j<=7;j++)B((a+b)/2,j*.22,z+.056,a-b-.12,.02,.012,alloy)
  for(const s of both)beam([2.95,s*.8,-1.12],[a-.1,s*.9,z],.07,.06,edge)
 })
}
function roof(l){
 const z=head+.42,a=4.42,n=l?8:8
 const oct=(r,h)=>Array.from({length:n},(_,i)=>{const t=tau*(i+.5)/n,q=r/cos(PI/8);return [q*cos(t),q*sin(t),h]})
 loft([oct(a-.1,z),oct(a,z+.05),oct(a,z+.17),oct(a-.08,z+.22)],paint[0])
 loft([oct(a-.3,z+.2),oct(2.1,z+.44),oct(1.2,z+.47)],'cfd1d0')
 C(0,0,z+.56,.95,.24,steel,l?36:10,l?.03:0)
 if(!l){C(0,0,z+1.0,.3,.8,white,8);return}
 for(let i=0;i<n;i++)group([0,0,0],tau*(i+.5)/n,()=>{
  cable([[a/cos(PI/8)-.12,0,z+.23],[2.26,0,z+.45],[1.26,0,z+.5]],.035,alloy)
  R([4.25,0,z+.2],[4.25,0,z+1.05],.024,safety,8)
 })
 around(n,()=>{
  const r=4.25*cos(PI/8)
  for(const h of [.62,1.05])R([r,-half(r),z+h],[r,half(r),z+h],.022,safety,8)
  R([r,0,z+.2],[r,0,z+1.05],.02,safety,8)
  B(a+.005,0,z+.11,.02,2*half(a)-.5,.05,safety)
 })
 // Radar pedestal and the ring of sector antennas.
 lathe([[z+.66,.62],[z+.72,.4],[z+1.36,.3],[z+1.42,.42],[z+1.5,.42]],white,l===2?36:18)
 around(6,()=>{B(.52,0,z+.86,.3,.05,.36,edge);if(l===2)C(.72,0,z+.7,.03,.05,rim,6)})
 for(let k=0;k<4;k++)group([0,0,0],PI/4+k*PI/2,()=>{
  R([3.2,0,z+.3],[3.2,0,z+1.95],.045,steel,12)
  for(const s of both){B(3.3,s*.24,z+1.42,.12,.26,.96,'e6e7e6',.05);if(l===2)for(const h of [1.1,1.74])R([3.2,0,z+h],[3.26,s*.2,z+h],.02,alloy,6)}
 })
 // Dish to the Earth, equipment boxes, whips and the lifting eyes.
 group([-1.7,1.55,z+.42],.6,()=>{
  C(0,0,.42,.1,.84,alloy,16);B(0,0,.05,.6,.6,.08,steel,.05)
  tilt([0,0,1.02],-1.25,()=>{
   lathe([[.02,0],[.06,.34],[.2,.7],[.34,.92],[.38,.92],[.23,.7],[.03,.34],[-.02,0]],'dcdcd8',l===2?48:24)
   for(let j=0;j<3;j++)group([0,0,0],j*tau/3,()=>R([.74,0,.21],[.03,0,.84],.014,alloy,6))
   C(0,0,.84,.07,.14,dark,14);C(0,0,-.1,.16,.18,edge,16)
  })
 })
 for(const [x,y,w,d,h] of [[1.75,1.5,.9,.62,.6],[1.7,-1.6,.7,.9,.46]]){
  B(x,y,z+.4+h/2,w,d,h,paint[1],.04,.015);B(x,y,z+.42+h,w+.06,d+.06,.04,edge,.04)
  for(let j=-3;j<=3;j++)B(x-w/2-.006,y+j*.075,z+.4+h*.52,.012,.05,h*.6,dark)
  cable([[x*.8,y*.8,z+.5],[x*.55,y*.55,z+.52],[x*.4,y*.4,z+.62]],.03,seal)
 }
 for(const [x,y,h] of [[-1.9,-1.7,4.3],[-2.2,-1.1,3.6],[2.45,.2,3.9]]){C(x,y,z+.5,.05,.24,dark,10);R([x,y,z+.5],[x,y,z+h],.016,rim,6)}
}
// Seen through the panes: floor, desks with screens, chairs and the lift.
function inside(l){
 const floorTint='525252'
 C(0,0,-.02,3.4,.05,floorTint,l?32:8)
 if(!l){C(0,0,1.1,.85,2.2,'9c9c9c',8);return}
 for(const s of both)B(s*.72,0,1.15,.06,1.5,2.3,'b8b8b8',.01)
 B(0,.72,1.15,1.5,.06,2.3,'afafaf',.01);B(0,-.72,2.2,1.5,.06,.24,'afafaf');for(const s of both)B(s*.34,-.72,1.03,.64,.04,2.02,'959595',.02)
 // Racks and a notice board on the three blind sides of the lift.
 for(const s of both)for(let j=0;j<2;j++){
  B(s*.93,(j-.5)*.66,1,.36,.6,1.9,'5c5c5c',.03)
  for(let k=0;k<6;k++)B(s*1.115,(j-.5)*.66,.28+k*.29,.012,.52,.23,k%2?'3a3a3a':'474747',.01)
 }
 B(.0,.765,1.5,.9,.03,.7,'7a7a7a',.02);B(-.2,.785,1.52,.3,.01,.42,'cdcdcd');B(.2,.785,1.55,.3,.01,.36,'c0c0c0')
 for(let i=0;i<8;i++)if(i!==6)group([0,0,0],i*PI/4,()=>{
  const x=2.95
  B(x,0,.36,.44,1.86,.7,'8b8b8b',.03);loft([[[x-.34,-.98,.72],[x+.3,-.98,.8],[x+.3,.98,.8],[x-.34,.98,.72]],[[x-.34,-.98,.76],[x+.3,-.98,.84],[x+.3,.98,.84],[x-.34,.98,.76]]],'c4c4c4')
  // Chair on a post, at every other desk.
  if(i%2)return
  C(x-.95,0,.24,.05,.44,'4d4d4d',10);C(x-.95,0,.03,.28,.04,'4d4d4d',16)
  B(x-.95,0,.48,.46,.46,.09,'403e3c',.08,.03);B(x-1.18,0,.82,.08,.42,.56,'403e3c',.03,.02)
 })
 ring(head+.36,head+.4,3.5,3.4,'8e8e8e',32)
}
function glows(l){
 for(let i=0;i<8;i++)if(i!==6)group([0,0,0],i*PI/4,()=>{
  for(let j=0;j<3;j++)group([2.98,(j-1)*.62,.98],0,()=>{
   // Screens face the person at the desk.
   B(.06,0,.02,.03,.56,.32,'232323',.01);B(.042,0,.02,.006,.52,.28,(i+j)%3?'2b4b56':'3c5044')
  })
 })
 for(const s of both)for(let j=0;j<2;j++)for(let k=0;k<6;k++)for(let q=0;q<3;q++)B(s*1.124,(j-.5)*.66-.18+q*.07,.34+k*.29,.008,.03,.018,(j+k+q)%4?'2f7a4a':'2b5f8a')
 if(l)around(8,()=>B(2.5,0,head+.33,.12,1.7,.03,'ffffff',.01))
}
const glazing=()=>around(8,()=>{const g=.24;plate([sill+.07,A[1]-.02,half(A[1])-g],[head-.07,A[2]-.02,half(A[2])-g],.03,'ffffff')})
function radar(l){
 C(0,0,.35,.26,.7,alloy,l?24:8,.03);C(0,0,.78,.34,.2,dark,l?24:8,.03)
 // Slotted bar with a curved reflector.
 const row=(z,r)=>Array.from({length:l?19:7},(_,i)=>{const u=i/(l?18:6)*2-1;return [u*2.3,r-.5*(1-u*u)*.4,z]})
 for(let i=0;i<5;i++)cable(row(1.02+.19*i,.22-.02*(i-2)**2),.022,white)
 for(let i=0;i<=8;i++){const u=i/4-1;R([u*2.24,.22-.2*(1-u*u)-.05,1],[u*2.24,.22-.2*(1-u*u)-.05,1.8],.022,edge,6)}
 B(0,.04,1.4,4.3,.02,.74,'cfd2d3');B(0,-.55,1.32,.5,.16,.14,dark,.03)
 for(const s of both)R([s*.2,-.53,1.3],[s*.5,.05,1.1],.024,alloy,8)
 B(0,-.1,.95,.5,.7,.14,edge,.03)
}
export function tower(api,w,t,p){
 const {piece,l,road,metal}=api,z=towerBase(w,t,road),f=M().makeTranslation(t.x,t.y,z),low=seat(road,t.x,t.y,8.4,8.4).low
 const depth=max(.3,z-low+.15)
 piece('plinth',shift(f,0,0,-.08),()=>plinth(8.5,8.5,depth,7,7,l),metal,1,depth.toFixed(2))
 if(p<.08)return
 piece('gate',f,()=>gate(l))
 const way=t.ready&&w.heavy.find(o=>o.kind==='passage'&&o.ready&&o.tower===t.id),end=way&&way.points.at(-1)
 for(let k=0;k<4;k++){
  const joined=!!end&&hypot(end[0]-t.x-HIGH.port*cos(k*PI/2),end[1]-t.y-HIGH.port*sin(k*PI/2))<.1
  piece(joined?'joint':'port',f.clone().multiply(yaw(k*PI/2)),port(joined,l),metal,4)
 }
 if(p<.2)return
 // New rings are set in at the bottom, so the finished ones ride up.
 const up=N*clamp((p-.4)/.5),n=floor(up+1e-9),top=G.h+up*pitch
 for(let i=0;i<n;i++){
  const c=shift(f,0,0,top-(i+1)*pitch)
  piece('course',c.clone().multiply(yaw(PI/2+(N-i)*2.4)),()=>course(l),metal,N)
  piece('bay',c,()=>bay(l),metal,N)
  if(t.lit&&l)piece('pane',c.clone().multiply(yaw(PI/2+(N-i)*2.4)),()=>pane([sr,0,pitch*.56],[sr+.075,0,pitch*.56],.165),api.lit(),N)
 }
 if(p>.36)piece('legs',f,()=>legs(l))
 if(p>.93){piece('riser',f,()=>riser(HIGH.cab.z-1.2,l));piece('radiator',shift(f,0,0,G.h+pitch*4+.1),()=>radiators(l))}
 const cab=shift(f,0,0,top)
 piece('flare',cab,()=>flare(l));piece('walls',cab,()=>walls(l));piece('inside',cab,()=>inside(l),t.lit?api.lit():metal)
 if(p>.28){piece('roof',cab,()=>roof(l));piece('walkway',cab,()=>walkway(l));piece('glass',cab,glazing,api.clear())}
 if(p>.95)piece('radar',shift(cab,0,0,head+1.9).multiply(yaw(t.lit?w.t*1.1%tau:.7)),()=>radar(l))
 if(t.lit)piece('glows',cab,()=>glows(l),api.lit())
 if(t.lit&&l){
  // Two red obstruction lamps on the edge of the roof.
  api.lamp(1,.09,.03,.35)
  piece('beacon',cab,()=>{for(const s of both)C(s*3.02,s*3.02,head+1.02,.1,.2,'f0f0e8',16,.03)},api.lamps)
 }
 if(!way)api.supply(V(3.4,3.0,.2).applyMatrix4(f),V(dock.x,dock.y,road(dock.x,dock.y)+.23))
}

// ---- the closed way ------------------------------------------------------
// One bay of the tube between two flanges. Local z runs along the way, +y
// is up. Every third bay has a small window.
function span(l,h,view){
 const n=l===2?48:l?26:10,r=WAY.r
 C(0,0,h/2,r-.03,h,paint[1],n)
 if(!l){ring(0,.12,r+.05,.1,alloy,n);return}
 for(const u of [.045,h-.045])ring(u-.045,u+.045,r+.08,.13,u<1?steel:alloy,n,.012)
 for(const u of [h/3,h*2/3])ring(u-.025,u+.025,r+.03,.07,alloy,n,.01)
 if(l===2)for(let i=0;i<20;i++)group([0,0,0],tau*(i+.5)/20,()=>C(r+.035,0,.105,.018,.03,rim,6))
 // Cover sheets on the upper half shield it from small stones.
 for(const [a,b,k] of [[.1,h/3-.03,0],[h/3+.03,h*2/3-.03,1],[h*2/3+.03,h-.1,2]])for(let j=0;j<5;j++){
  const c=PI*(.1+.16*j),d=PI*.152
  if(view&&k===1&&(j===0||j===4))continue
  lathe([[a,r+.02],[a,r+.05],[b,r+.05],[b,r+.02]],paint[(j*2+k)%3],l===2?6:3,c,d)
 }
 // Services on hangers along one side, a cable tray along the other.
 for(const [x,y,k,q] of [[-r-.12,-.34,foil,.055],[-r-.1,-.5,foil,.04],[-r-.06,-.64,alloy,.024]])C(x,y,h/2,q,h,k,l===2?12:6)
 B(r+.13,-.42,h/2,.16,.05,h,steel);for(let j=0;j<4;j++)C(r+.08+j*.034,-.38,h/2,.015,h,j%2?seal:'454e56',6)
 for(const u of [.3,h-.3])for(const s of both)B(s*(r+.08),-.46,u,.24,.07,.05,edge)
 if(view)for(const s of both)along([s*(r-.08),.22,h/2],[s*(r+.1),.22,h/2],d=>{ring(0,d,.22,.07,steel,l===2?28:14,.012);C(0,0,d-.05,.16,.03,'12222c',l===2?28:14)})
}
// Cradle under a flange. The two legs reach to their own piece of ground.
function cradle(l){
 for(const s of both){beam([s*.72,-.78,0],[s*.62,-1.13,0],.12,.16,edge);if(l)B(s*.6,-1.12,0,.24,.1,.22,steel,.02)}
 B(0,-1.13,0,1.44,.1,.14,steel,l?.02:0)
}
const leg=l=>()=>{C(0,0,.5,.052,1,white,l?14:6)}
const foot=l=>()=>{B(0,0,.02,.44,.44,.07,steel,l?.05:0);if(l){C(0,0,.1,.08,.12,edge,14,.01);bolts(0,0,.07,4,.16)}}
// Square corner: a short upright drum with a domed lid.
function corner(l){
 const n=l===2?56:l?28:12,r=1.36,z=WAY.axis
 lathe([[z-1.18,0],[z-1.18,r-.2],[z-1.08,r],[z+1.06,r],[z+1.2,r-.12],[z+1.3,.7],[z+1.33,0]],paint[2],n)
 if(!l)return
 for(const u of [-1.05,1.04])ring(z+u-.05,z+u+.05,r+.07,.12,u<0?steel:alloy,n,.012)
 around(12,()=>B(r+.012,0,z,.03,.05,1.95,edge),PI/12)
 C(0,0,z+1.36,.42,.09,steel,28,.02);R([-.18,0,z+1.47],[.18,0,z+1.47],.018,safety,8)
 for(const s of both)B(s*.18,0,z+1.43,.03,.03,.08,safety)
}
function collar(l){
 const n=l===2?48:l?26:10
 // Bellows between the way and a room that settles on its own feet.
 for(let i=0;i<4;i++)ring(.02+i*.07,.07+i*.07,WAY.r+(i%2?.02:.09),.1,seal,n,l?.012:0)
 ring(.3,.4,WAY.r+.12,.18,steel,n,l?.015:0)
}
export function passage(api,w,t,p){
 const {piece,l,road,support,metal}=api,ps=t.points,L=wayLength(ps),count=t.floor.length-1
 const level=s=>{const u=clamp(s/L)*count,i=min(count-1,floor(u));return t.floor[i]+(t.floor[i+1]-t.floor[i])*(u-i)+WAY.axis}
 let s=0
 const bays=[]
 for(let i=1;i<ps.length;i++){
  const d=hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1]),a=s+(i>1?1.25:.38),b=s+d-(i<ps.length-1?1.25:0),n=max(1,round((b-a)/2.1))
  for(let k=0;k<n;k++)bays.push([a+(b-a)*k/n,a+(b-a)*(k+1)/n,i])
  s+=d
 }
 const shown=max(1,Math.ceil(bays.length*clamp(p/.95))),at=(s,i)=>{
  // Stay on the straight of this stretch, also at its very end.
  const q=alongWay(ps,s);return V(q.x,q.y,level(s))
 }
 const warm=t.ready&&w.habitats?.some(h=>h.home===t.id&&h.on)
 const frame=(a,b)=>{
  const z=b.clone().sub(a).normalize(),x=V(0,0,1).cross(z).normalize().negate(),y=z.clone().cross(x)
  if(y.z<0){x.negate();y.negate()}
  return M().makeBasis(x,y,z).setPosition(a)
 }
 for(const [i,[from,to]] of bays.slice(0,shown).entries()){
  const a=at(from),b=at(to),h=a.distanceTo(b),view=i%3===1,m=frame(a,b)
  // Bays differ by a few centimetres. One shape is stretched to fit.
  m.multiply(M().makeScale(1,1,h/2.1))
  piece(view?'spanView':'span',m,()=>span(l,2.1,view),metal,bays.length)
  if(warm&&view&&l)piece('pane',m,()=>{for(const s of both)pane([s*WAY.r,.22,1.05],[s*(WAY.r+.075),.22,1.05],.155)},api.lit(),bays.length)
  const c=frame(a,b);piece('cradle',c,()=>cradle(l),metal,bays.length)
  for(const s of both){
   const q=V(s*.6,-1.12,0).applyMatrix4(c),g=support(q.x,q.y,road(q.x,q.y)),rise=q.z-g
   if(rise<.06)continue
   piece('leg',M().makeTranslation(q.x,q.y,g).multiply(M().makeScale(1,1,rise)),leg(l),metal,2*bays.length+16)
   piece('foot',M().makeTranslation(q.x,q.y,g),foot(l),metal,2*bays.length+16)
  }
 }
 if(p>.5){
  const a=at(0),b=at(.4);piece('collar',frame(a,b),()=>collar(l))
 }
 if(p>.6){
  let u=0
  for(let i=1;i<ps.length-1;i++){
   u+=hypot(ps[i][0]-ps[i-1][0],ps[i][1]-ps[i-1][1])
   const x=ps[i][0],y=ps[i][1],z=level(u)-WAY.axis
   piece('corner',M().makeTranslation(x,y,z),()=>corner(l),metal,4)
   for(let k=0;k<4;k++){
    const c=x+.95*cos(PI/4+k*PI/2),d=y+.95*sin(PI/4+k*PI/2),g=support(c,d,road(c,d)),rise=z-.04-g
    if(rise<.06)continue
    piece('leg',M().makeTranslation(c,d,g).multiply(M().makeScale(1,1,rise)),leg(l),metal,2*bays.length+16)
    piece('foot',M().makeTranslation(c,d,g),foot(l),metal,2*bays.length+16)
   }
  }
 }
}
