// The fixed works of the port: propellant plant, control tower and the
// ring of lamps. SI. Tank jackets and lettering are those of the tank yard
// of the tour, at the size of this plant.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,along,lathe} from './mesh.mjs'
import {both,beam,cable as straight,steel,rim,alloy,dark,seal,foil,safety,white,edge} from './heavy-geometry.mjs'
import {vessel,formula} from './future-depot.mjs'
import {LAMPS,lampAt,DEPOT_TANKS} from './heavy-spec.mjs'
import {LIT,coupling} from './depot.mjs'
import {lineOf} from './heavy-build.mjs'
import {SENSOR} from './exposure.mjs'
import {dock} from './realism.mjs'
import {clamp} from './physics.mjs'
import {home} from './home-view.mjs'
import {shelter} from './shell-view.mjs'

const {PI,cos,sin,hypot,atan2,max,min,ceil,floor}=Math
const V=(...a)=>new T.Vector3(...a),M=()=>new T.Matrix4()
const shift=(m,...a)=>m.clone().multiply(M().makeTranslation(...a))
const yaw=a=>M().makeRotationZ(a)
const stone='878682',pale='c2c4c2',panel='1a242e'
// Pipes and cables turn on a radius of four diameters. Every corner is cut
// back by the same length on both sides and closed with a short curve.
function cable(points,r,k=seal){
 const out=[points[0]]
 for(let i=1;i<points.length-1;i++){
  const [a,b,c]=[points[i-1],points[i],points[i+1]]
  const u=b.map((v,j)=>a[j]-v),w=b.map((v,j)=>c[j]-v),p=hypot(...u),q=hypot(...w)
  const d=min(8*r,.45*p,.45*q),turn=(u[0]*w[0]+u[1]*w[1]+u[2]*w[2])/(p*q||1)
  if(turn<-.985||d<.01){out.push(b);continue}
  for(const t of [0,.25,.5,.75,1])out.push(b.map((v,j)=>v+(1-t)**2*d*u[j]/p+t*t*d*w[j]/q))
 }
 out.push(points.at(-1))
 straight(out,r,k)
}
// Highest ground under a rectangle, and the lowest, for its foundation.
function seat(road,x,y,w,d){
 let top=-Infinity,low=Infinity
 for(let i=0;i<=6;i++)for(let j=0;j<=6;j++){
  const z=road(x+w*(i/6-.5),y+d*(j/6-.5))
  top=max(top,z);low=min(low,z)
 }
 return {top,low}
}
// Fired tiles on a bed of the same material. The bed reaches the ground.
function plinth(w,d,depth,nx,ny,l){
 B(0,0,-.06-depth/2,w,d,depth,'6f6d68',l?.12:0,l?.08:0)
 const a=(w-.3)/nx,b=(d-.3)/ny
 if(!l){B(0,0,-.03,w-.3,d-.3,.06,stone);return}
 for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)
  B((i-(nx-1)/2)*a,(j-(ny-1)/2)*b,-.04,a-.02,b-.02,.08,(i*5+j*3)%7<2?'7d7b77':(i+2*j)%5?stone:'908e89',.03,.015)
}
function bolts(x,y,z,n,r,size=.022){
 for(let i=0;i<n;i++)C(x+r*cos(i*2*PI/n),y+r*sin(i*2*PI/n),z,size,.03,rim,6)
}

// ---- propellant plant ---------------------------------------------------
const LANE=-.35
function stand([x,y,r,top],i,l){
 const fine=l===2,k=r/1.84,base=1.1,h=(top-base)/k-1.32
 const tint=i<2?'34424c':'125378'
 for(let j=0;j<4;j++)group([x,y,0],PI/4+j*PI/2,()=>{
  const q=.79*r
  B(q,0,.05,.42,.42,.1,steel,l?.05:0)
  C(q,0,base/2+.2,.085,base+.34,white,l?16:8)
  if(l){beam([q,0,.32],[q*.36,0,base+.06],.07,.07,edge);bolts(q,0,.11,4,.15)}
 })
 C(x,y,base+.05,r*.9,.18,dark,l?32:12,l?.02:0)
 group([x,y,base],0,()=>vessel(h,1.84,fine),k)
 const band=base+k*(h+.38)
 if(l)group([x,y,0],0,()=>lathe([[band,r+.014],[band+.09,r+.014]],tint,fine?64:24))
 if(fine)group([x,y,base],0,()=>formula(i<2?'H2':'O2',h*.72,tint),k)
 // Relief valve, vent mast and the level gauge.
 C(x,y,top+.17,.11,.3,alloy,l?16:8)
 if(!l)return
 C(x,y,top+.36,.17,.09,safety,16,.012)
 R([x,y,top+.24],[x+.42,y+.42,top+.24],.045,alloy,10)
 R([x+.42,y+.42,top+.22],[x+.42,y+.42,top+1.05],.045,alloy,10)
 C(x+.42,y+.42,top+1.1,.09,.09,dark,12)
 // Ladder on the lane side, from the slab to the dome.
 const Y=y-r-.12
 for(const s of both)R([x+s*.2,Y,.02],[x+s*.2,Y,top-.12],.022,safety,8)
 for(let z=.3;z<top-.14;z+=.3)R([x-.2,Y,z],[x+.2,Y,z],.014,alloy,6)
 for(const z of [base+.5,top-.5])for(const s of both)R([x+s*.2,Y,z],[x+s*.2,y-r+.02,z],.018,alloy,6)
 // Bottom outlet with its shutoff valve, down to the rack.
 const pts=[[x,y,base-.05],[x,y,.62],[x,y-r-.55,.62],[x,y-r-.55,2.5],[x,.18,2.5]]
 cable(pts,.062,foil)
 C(x,y-r-.55,1.25,.13,.24,i<2?'34424c':'125378',16,.02)
 R([x,y-r-.55,1.25],[x,y-r-.86,1.25],.024,rim,8)
 tilt([x,y-r-.88,1.25],PI/2,()=>{
  lathe([[-.018,.15],[.018,.15],[.018,.12],[-.018,.12],[-.018,.15]],safety,20)
  for(let j=0;j<3;j++)group([0,0,0],j*PI/3,()=>B(0,0,0,.26,.024,.02,safety))
 })
 for(let j=1;j<pts.length-1;j++)C(...pts[j],.074,.1,alloy,12)
}
// Two rows of tall panels, edge on to the ground so that they see the sky
// and shed the heat of the stacks and the liquefier.
function radiators(l){
 const n=14,w=1.5
 for(let i=0;i<=7;i++){
  const x=(i-3.5)*3
  B(x,6.1,.06,.4,.6,.12,steel,l?.04:0)
  B(x,6.1,2.55,.12,.14,5,edge)
  if(l){beam([x,5.3,.06],[x,6.05,2.4],.06,.06,alloy);B(x,5.3,.05,.26,.26,.1,steel)}
 }
 for(let i=0;i<n;i++){
  const x=(i-(n-1)/2)*w
  B(x,6.1,3.2,w-.08,.05,3.5,panel)
  if(l)for(const s of both)B(x,6.1+s*.031,3.2,w-.16,.012,3.42,i%3?'202c38':'25323f')
  if(l===2){
   for(let j=0;j<5;j++)B(x+(j-2)*.27,6.1-.045,3.2,.02,.02,3.4,'41505e')
   for(const z of [1.52,4.88])C(x,6.1,z,.03,.1,alloy,10)
  }
 }
 for(const z of [1.35,5.02]){
  R([-10.6,6.1,z],[10.6,6.1,z],.07,foil,l?14:6)
  if(l)for(let i=0;i<n;i++)C((i-(n-1)/2)*w,6.1,z,.09,.1,alloy,10)
 }
 if(l){cable([[-10.6,6.1,1.35],[-10.9,6.1,1.35],[-10.9,.35,1.35],[-10.9,.35,2.5]],.06,foil);cable([[10.6,6.1,5.02],[10.9,6.1,5.02],[10.9,.35,5.02],[10.9,.35,2.5]],.06,foil)}
}
// Pipe bridge down the middle. Bare ends would frost, so each run is
// wrapped, and the wraps are clipped at every support.
const runs=[[-.36,.075,foil],[-.13,.055,'d4d6d6'],[.07,.055,foil],[.27,.04,alloy],[.42,.028,seal]]
function rack(l){
 for(let i=0;i<=7;i++){
  const x=-10.5+i*3
  for(const s of both){B(x,s*.62,.04,.3,.3,.08,steel);B(x,s*.62,1.25,.1,.1,2.4,white)}
  B(x,0,2.36,.12,1.5,.12,edge)
  if(l){
   beam([x,-.6,.2],[x,.6,2.25],.035,.035,alloy)
   if(i<7){beam([x,.62,2.3],[x+3,.62,2.3],.06,.08,edge);beam([x,-.62,2.3],[x+3,-.62,2.3],.06,.08,edge)}
  }
 }
 for(const [y,r,k] of runs){
  R([-10.9,y,2.5],[10.9,y,2.5],r,k,l?14:6)
  if(l===2)for(let i=0;i<=7;i++)B(-10.5+i*3,y,2.45,.05,2*r+.05,.1,steel)
  if(l===2)for(let x=-10;x<10.7;x+=1.18)C2(x,y,2.5,r+.007,k===foil?rim:edge)
 }
}
const C2=(x,y,z,r,k)=>R([x-.018,y,z],[x+.018,y,z],r,k,14)
// Three closed cabinets of the stacks, each with its power leads, gas
// separators and a service door facing the free edge.
function electrolyser(x,l){
 const y=-3.5
 B(x,y,.08,2.5,2.3,.16,steel,l?.05:0,l?.02:0)
 B(x,y,1.24,2.2,1.9,2.16,white,l?.07:0,l?.03:0)
 if(!l)return
 B(x,y,2.36,2.26,1.96,.08,edge,.07,.02)
 for(const s of both){
  B(x+s*.54,y-.965,1.24,1.0,.03,1.92,'d4d6d6',.03)
  B(x+s*.1,y-1.0,1.24,.05,.05,.34,dark,.015)
  for(const z of [.5,1.98])B(x+s*1.02,y-.985,z,.05,.04,.14,steel)
 }
 B(x,y-.985,2.12,.7,.02,.12,safety)
 // Louvre slots and the vessel tops that stand out of the roof.
 for(let j=0;j<7;j++)B(x+1.11,y+.1,.7+.16*j,.02,1.1,.07,dark)
 for(const s of both){
  C(x+s*.5,y+.42,2.78,.27,.8,'dcdcd8',24,.06);for(const z of [2.52,3.04])C(x+s*.5,y+.42,z,.287,.06,alloy,24,.012)
  C(x+s*.5,y+.42,3.22,.1,.1,alloy,12)
  cable([[x+s*.5,y+.42,3.22],[x+s*.5,y+.42,3.4],[x+s*.5,s>0?-.13:.07,3.4],[x+s*.5,s>0?-.13:.07,2.52]],.036,alloy)
 }
 // Copper bus and its cover, down to the rectifier side.
 B(x-1.14,y-.1,1.7,.1,.5,.9,dark,.02)
 if(l===2){
  bolts(x-.95,y-.85,.17,1,0);bolts(x+.95,y-.85,.17,1,0);bolts(x-.95,y+.85,.17,1,0);bolts(x+.95,y+.85,.17,1,0)
  cable([[x-1.17,y+.1,1.4],[x-1.3,y+.1,.9],[x-1.3,y+1.4,.2],[x-1.3,-.4,.2],[x-1.3,.42,.4],[x-1.3,.42,2.48]],.028,seal)
  for(let j=0;j<4;j++)C(x-.75+.5*j,y-.99,.3,.035,.02,rim,8)
 }
}
// Vacuum cold box with its compressor beside it.
function liquefier(x,l){
 const y=-3.4
 B(x,y,.08,3,2.5,.16,steel,l?.05:0,l?.02:0)
 group([x-.55,y,.16],0,()=>{
  C(0,0,.18,.86,.36,dark,l?32:12)
  lathe([[.36,0],[.36,.84],[2.86,.84],[3.05,.72],[3.17,.42],[3.2,0]],white,l?48:12)
  if(!l)return
  for(const z of [.44,1.62,2.84])lathe([[z-.05,.84],[z-.05,.9],[z+.05,.9],[z+.05,.84]],alloy,48)
  if(l===2)for(let i=0;i<24;i++)for(const z of [1.68,2.9])C(.875*cos(i*PI/12),.875*sin(i*PI/12),z,.018,.03,rim,6)
  C(0,0,3.26,.2,.14,alloy,20,.02)
  C(.42,0,3.18,.08,.3,foil,16);C(-.34,.24,3.18,.06,.34,foil,16)
  tilt([0,-.87,1.1],PI/2,()=>{C(0,0,.03,.26,.08,edge,24,.015);C(0,0,.08,.18,.02,dark,24)})
 })
 if(!l)return
 cable([[x-.13,y,3.4],[x-.13,y,3.62],[x-.13,-.36,3.62],[x-.13,-.36,2.55]],.05,foil)
 cable([[x-.89,y+.24,3.4],[x-.89,y+.24,3.5],[x-.89,.07,3.5],[x-.89,.07,2.52]],.04,foil)
 // Compressor: motor, two stages and the coolers between them.
 B(x+.92,y,.36,.9,1.9,.4,edge,.04)
 along([x+.92,y-.85,.84],[x+.92,y+.05,.84],h=>{C(0,0,h/2,.3,h,dark,24,.03);if(l===2)for(let i=0;i<18;i++)group([0,0,0],i*PI/9,()=>B(.31,0,h/2,.05,.014,h*.8,dark))})
 along([x+.92,y+.08,.84],[x+.92,y+.86,.84],h=>{C(0,0,h*.3,.36,h*.42,alloy,24,.03);C(0,0,h*.78,.27,h*.4,alloy,24,.03)})
 cable([[x+.92,y+.3,1.2],[x+.92,y+.3,1.62],[x+.32,y+.3,1.62]],.045,foil)
 cable([[x+.92,y+.72,1.08],[x+.92,y+.72,1.9],[x+.3,y+.3,1.9]],.036,foil)
 B(x+1.2,y-.5,1.42,.34,.5,.62,white,.03);B(x+1.2,y-.76,1.46,.24,.02,.34,'172440')
 for(const v of [-.9,.9])for(const u of [.55,1.29])C(x+u,y+v,.18,.05,.1,seal,10)
}
function service(l){
 // Melt water from the base is kept warm in a jacketed drum.
 const x=8.4,y=2.5
 for(const s of both)B(x+s*.9,y,.42,.3,1.7,.84,edge,l?.03:0)
 along([x-1.7,y,1.62],[x+1.7,y,1.62],h=>{
  lathe([[0,0],[.04,.42],[.16,.75],[.36,.92],[h-.36,.92],[h-.16,.75],[h-.04,.42],[h,0]],'e0dfdb',l?48:12)
  if(l)for(const q of [.4,h/2,h-.4])lathe([[q-.03,.92],[q-.03,.955],[q+.03,.955],[q+.03,.92]],alloy,48)
 })
 // Switchgear of the 120 kW feeder and the control cabinet.
 const X=9.5,Y=-3.5
 B(X,Y,.08,3.2,2,.16,steel,l?.05:0)
 for(let i=0;i<3;i++){
  B(X+(i-1)*1,Y,1.16,.96,1.3,2,i===1?'d4d6d6':white,l?.05:0,l?.02:0)
  if(!l)continue
  B(X+(i-1)*1,Y-.665,1.2,.84,.02,1.8,'e6e7e6',.02)
  B(X+(i-1)*1+.3,Y-.69,1.2,.04,.04,.26,dark,.01)
  for(let j=0;j<5;j++)B(X+(i-1)*1,Y-.68,.42+.07*j,.5,.014,.03,dark)
  C(X+(i-1)*1-.25,Y-.68,1.86,.03,.02,i?'3f7f5a':'c58a2e',10)
 }
 if(!l)return
 cable([[x-1.2,y-.3,2.5],[x-1.2,y-.3,2.9],[x-1.2,.27,2.9],[x-1.2,.27,2.54]],.04,foil)
 cable([[X-1,Y+.4,2.16],[X-1,Y+.4,2.7],[X-1,.42,2.7],[X-1,.42,2.53]],.04,seal)
 // Camera mast over the lane.
 C(11.4,-6.3,2,.05,4,white,12);B(11.4,-6.3,.06,.36,.36,.12,steel,.03)
 B(11.4,-6.18,4.04,.16,.32,.14,white,.03);tilt([11.4,-6.01,4.04],-PI/2,()=>C(0,0,0,.05,.06,'172440',16))
}
// Where the two product lines leave the plinth, on the pad side.
export function routeOut(t){
 const [a,b]=lineOf(t),s=b.y<t.y?-1:1,pts=[[t.x+LANE,t.y+s*.8],[t.x+LANE,t.y+s*7.7]]
 if(Math.abs(a.x-t.x)>9)pts.push([t.x+Math.sign(a.x-t.x)*12.9,t.y+s*7.7])
 pts.push([a.x,a.y])
 return {pts,a,b}
}
// A low covered way for two wrapped lines. Rovers drive over it.
const section=2.5
function duct(l){
 const w=.42
 for(const s of both)for(const [i,k] of [[0,'6f6d68'],[1,safety]])if(i===0||l){
  if(i===0)along([0,0,0],[section,0,0],()=>0)
  if(i===0)group([section/2,s*(w-.1),.052],0,()=>tilt([0,0,0],-s*.35,()=>B(0,0,0,section-.03,.34,.05,l?edge:steel)))
  else B(section/2,s*.25,.118,section-.05,.03,.012,k)
 }
 B(section/2,0,.1,section-.03,.52,.05,l?'9aa3aa':steel,l?.02:0)
 if(l){for(const s of both){R([0,s*.11,.06],[section,s*.11,.06],.05,foil,8)}
  for(const s of both)for(const u of [.2,section-.2])C(u,s*.2,.13,.02,.014,rim,6)}
}
function outlet(l){
 // The hose stand: a post with a swivel, two reels and the couplings.
 B(0,0,.1,1.5,1.3,.2,steel,l?.05:0,l?.02:0)
 B(-.2,0,.9,.34,.5,1.5,white,l?.05:0,l?.02:0)
 for(const s of both)along([.1,s*.42,1.15],[.1,s*.42-s*.26,1.15],h=>{
  C(0,0,.02,.56,.04,edge,l?32:12);C(0,0,h-.02,.56,.04,edge,l?32:12);C(0,0,h/2,.2,h,dark,20)
 })
 if(!l)return
 C(-.2,0,1.78,.09,.3,alloy,16);C(-.2,0,1.98,.13,.1,safety,20,.02)
 R([-.2,0,1.86],[.55,0,1.98],.05,alloy,12)
 for(const s of both){cable([[-.7,s*.11,.1],[-.42,s*.11,.1],[-.42,s*.11,.7],[-.3,s*.11,.9]],.05,foil);B(-.2,s*.262,1.2,.22,.02,.3,s>0?'34424c':'125378')}
}
const coil=l=>()=>{
 // Two hoses wound on their reels.
 for(const s of both)along([.1,s*.42,1.15],[.1,s*.42-s*.26,1.15],h=>{
  for(let r=.26;r<.5;r+=.09)for(let q=.06;q<h-.02;q+=.075)lathe([[q-.034,r],[q,r+.034],[q+.034,r],[q,r-.034],[q-.034,r]],r>.4?foil:seal,l===2?28:12)
 })
}
function depot(api,w,t,p){
 const {piece,l,road,metal,soil}=api,{top,low}=seat(road,t.x,t.y,24,14),z=top+.14,depth=z-low+.25
 const f=M().makeTranslation(t.x,t.y,z)
 piece('plinth',f,()=>plinth(24,14,depth,8,6,l),metal,1,depth.toFixed(2))
 if(p>.12)piece('rack',f,()=>rack(l))
 DEPOT_TANKS.forEach((q,i)=>{if(p>.2+.1*i)piece('tank'+i,f,()=>stand(q,i,l))})
 if(p>.5)piece('radiators',f,()=>radiators(l))
 for(let i=0;i<3;i++)if(p>.6+.05*i)piece('stack'+i,f,()=>electrolyser(-9.2+2.95*i,l))
 for(let i=0;i<2;i++)if(p>.75+.06*i)piece('cold'+i,f,()=>liquefier(2.4+3.2*i,l))
 if(p>.88)piece('service',f,()=>service(l))
 if(!t.pad||p<.9)return
 const {pts,b}=routeOut(t),line=[...pts,[b.x,b.y]],spots=[]
 for(let i=2;i<line.length;i++){
  const [x,y]=line[i-1],[X,Y]=line[i],d=hypot(X-x,Y-y),n=max(1,Math.round(d/section)),a=atan2(Y-y,X-x)
  for(let j=0;j<n;j++)spots.push([x+(X-x)*j/n,y+(Y-y)*j/n,x+(X-x)*(j+1)/n,y+(Y-y)*(j+1)/n,a])
 }
 // From the rack to the ground at the edge of the plinth.
 if(l){
  const s=Math.sign(pts[1][1]-t.y),edgeZ=road(...pts[1])+.06-z
  piece('drop',f,()=>{
   for(const q of both){
    const x=LANE+q*.11
    cable([[x,q>0?-.36:.07,2.5],[x,s*.95,2.5],[x,s*.95,.16],[x,s*6.9,.16],[x,s*7.25,edgeZ+.02],[x,s*7.72,edgeZ]],.05,foil)
    C(x,s*.95,1.3,.09,.2,q>0?'34424c':'125378',14,.015)
   }
   for(let y=1.6;y<6.9;y+=1.3)B(LANE,s*y,.05,.42,.12,.1,steel)
  },metal,1,[s,edgeZ.toFixed(2)].join())
 }
 const n=spots.length
 for(const [x,y,X,Y,a] of spots){
  const h=road(x,y),H=road(X,Y),d=hypot(X-x,Y-y)
  piece('duct',M().compose(V(x,y,h),new T.Quaternion().setFromEuler(new T.Euler(0,-atan2(H-h,d),a,'ZYX')),V(hypot(d,H-h)/section,1,1)),()=>duct(l),metal,96)
 }
 const a=atan2(t.pad.y-b.y,t.pad.x-b.x),foot=M().makeTranslation(b.x,b.y,road(b.x,b.y)).multiply(yaw(a))
 piece('outlet',foot,()=>outlet(l))
 const ship=t.fill&&w.landers.find(k=>k.x===t.fill.x&&k.y===t.fill.y)
 if(!ship||t.fill.rover==null||!l){if(l)piece('coil',foot,coil(l));return}
 // The hose lies on the pad, passes the rover at the coupling and rises to
 // the service panel of the ship.
 const c=coupling(t,ship),r=w.rovers[t.fill.rover],near=r&&hypot(r.x-c.x,r.y-c.y)<1.5
 if(!near){piece('coil',foot,coil(l));return}
 const q=[ship.x+4.2,ship.y,road(ship.x,ship.y)+1.78]
 piece('fuelHose',M(),()=>{
  for(const s of both){
   const from=V(.55,s*.1,1.9).applyMatrix4(foot),list=[from.toArray()],n=16
   for(let i=1;i<=n;i++){
    const u=i/n,x=from.x+(c.x-from.x)*u-s*.12*sin(a)+.5*sin(u*PI*2)*sin(a),y=from.y+(c.y-from.y)*u+s*.12*cos(a)-.5*sin(u*PI*2)*cos(a)
    list.push([x,y,max(road(x,y)+.05,from.z*(1-u*5))])
   }
   // The service panel is on the east side. Go round outside the feet and
   // away from the two boxes, which stand to the north.
   const at=atan2(c.y-ship.y,c.x-ship.x),end=at>PI/2?-2*PI:0,begin=end?at-2*PI:at,turn=0-begin
   const R0=hypot(c.x-ship.x,c.y-ship.y)+s*.12,steps=ceil(Math.abs(turn)/.12)
   for(let i=1;i<=steps;i++){const a=begin+turn*i/steps,x=ship.x+R0*cos(a),y=ship.y+R0*sin(a);list.push([x,y,road(x,y)+.05])}
   const m=list.at(-1)
   for(let i=1;i<=8;i++){const u=i/8;list.push([m[0]+(q[0]-m[0])*u,m[1]+(q[1]+s*.312-m[1])*u,m[2]+(q[2]-m[2])*u**4])}
   cable(list,.045,s>0?foil:seal)
  }
 },metal,1,[c.x,c.y,q[0]].join())
}

// ---- control tower ------------------------------------------------------
function mast(l){
 const H=16.2,a=1.5,n=9
 B(0,0,-.35,6.6,6.6,.9,'6f6d68',l?.12:0);
 for(const s of both)for(const q of both)B(s*2.1,q*2.1,.14,2,2,.1,stone,l?.05:0)
 const corner=k=>[[-1,-1],[1,-1],[1,1],[-1,1]][k%4]
 for(let k=0;k<4;k++){
  const [u,v]=corner(k),[U,V0]=corner(k+1)
  B(u*a,v*a,.24,.6,.6,.12,steel,l?.04:0)
  R([u*a,v*a,.1],[u*a,v*a,H],l?.1:.13,white,l?16:6)
  // Outriggers to the corners of the footing.
  beam([u*2.9,v*2.9,.2],[u*a,v*a,3.6],.13,.13,edge)
  if(l){B(u*2.9,v*2.9,.2,.5,.5,.14,steel,.04);bolts(u*2.9,v*2.9,.29,4,.17,.03);bolts(u*a,v*a,.32,6,.22,.03)}
  for(let i=0;i<n;i++){
   const z=.3+i*H/n*.98,Z=z+H/n*.98
   if(l||i%2===0)R([u*a,v*a,Z],[U*a,V0*a,Z],.055,edge,l?10:5)
   R(i%2?[u*a,v*a,z]:[U*a,V0*a,z],i%2?[U*a,V0*a,Z]:[u*a,v*a,Z],l?.045:.07,alloy,l?10:5)
   if(l===2)B(u*a,v*a,Z,.27,.27,.22,edge,.03)
  }
 }
 if(!l)return
 // Ladder with safety hoops on the south face, and the cable tray.
 for(const s of both)R([s*.23,-a-.2,.2],[s*.23,-a-.2,H+.9],.026,safety,8)
 for(let z=.5;z<H+.8;z+=.32)R([-.23,-a-.2,z],[.23,-a-.2,z],.016,alloy,6)
 for(let z=2.6;z<H;z+=1.2){
  const pts=Array.from({length:9},(_,i)=>[.42*cos(PI+i*PI/8),-a-.2+.62*sin(PI+i*PI/8),z])
  cable(pts,.014,safety)
 }
 for(let i=0;i<6;i++)R([a-.2-.07*i,a+.08,.3],[a-.2-.07*i,a+.08,H],.02,i%2?seal:foil,6)
 for(let z=1;z<H;z+=1.8)B(a-.38,a+.05,z,.56,.05,.06,steel)
}
function head(l){
 const H=16.2
 // Deck with grating, rail and the closed equipment room.
 B(0,0,H+.1,5,5,.2,edge,l?.35:0,l?.04:0)
 B(0,0,H+1.5,3.3,3.3,2.5,white,l?.4:0,l?.08:0)
 B(0,0,H+2.86,3.7,3.7,.22,edge,l?.45:0,l?.05:0)
 // The band of camera ports looks at the pads. Nobody works up here.
 B(0,0,H+2.06,3.36,3.36,.62,'172440',l?.42:0)
 if(!l)return
 for(let k=0;k<4;k++)group([0,0,0],k*PI/2,()=>{
  for(let i=0;i<=3;i++)B(1.69,(i-1.5)*.86,H+2.06,.06,.08,.66,white,.01)
  for(const z of [.72,1.25])R([2.4,-2.1,H+z],[2.4,2.1,H+z],.025,safety,10)
  for(let i=0;i<=5;i++)R([2.4,-2.1+i*.84,H+.18],[2.4,-2.1+i*.84,H+1.25],.024,safety,8)
  R([2.4,2.1,H+1.25],[2.1,2.4,H+1.25],.025,safety,8)
  B(2.4,0,H+.28,.02,4.2,.14,edge)
  for(const s of both)beam([1.5,s*1.5,H-1.5],[2.35,s*1.5,H],.08,.08,edge)
  // Radiator of the electronics and two sector antennas on each side.
  B(1.7,0,H+.95,.05,1.8,.9,panel);for(let j=-4;j<=4;j++)B(1.74,j*.2,H+.95,.02,.02,.86,'41505e')
  B(1.9,1.35,H+3.35,.1,.3,1,'e6e7e6',.03);R([1.75,1.35,H+2.95],[1.75,1.35,H+3.8],.03,steel,8)
 })
 // Dish to the Earth and the whip antennas.
 group([-1.05,1.05,H+2.97],.6,()=>{
  C(0,0,.3,.09,.6,alloy,16)
  tilt([0,0,.75],-1.25,()=>{
   lathe([[.02,0],[.05,.3],[.16,.6],[.27,.78],[.3,.78],[.18,.6],[.02,.3],[-.02,0]],'dcdcd8',40)
   for(let j=0;j<3;j++)group([0,0,0],j*2*PI/3,()=>R([.62,0,.17],[.03,0,.7],.012,alloy,6))
   C(0,0,.7,.06,.12,dark,14)
  })
 })
 for(const [x,y] of [[1.2,1.3],[-1.4,-1.2],[1.35,-1.35]])R([x,y,H+2.95],[x,y,H+4.6],.018,rim,8)
}
function radar(l){
 C(0,0,.35,.26,.7,alloy,l?24:8,.03);C(0,0,.78,.34,.2,dark,l?24:8,.03)
 // Slotted bar with a curved reflector.
 const row=(z,r)=>Array.from({length:l?19:7},(_,i)=>{const u=i/(l?18:6)*2-1;return [u*1.75,r-.42*(1-u*u)*.4,z]})
 for(let i=0;i<5;i++)cable(row(1.02+.17*i,.2-.02*(i-2)**2),.02,white)
 for(let i=0;i<=6;i++){const u=i/3-1;R([u*1.7,.2-.168*(1-u*u)-.05,1],[u*1.7,.2-.168*(1-u*u)-.05,1.72],.022,edge,6)}
 B(0,.04,1.36,3.3,.02,.66,'cfd2d3');B(0,-.52,1.3,.5,.16,.14,dark,.03)
 for(const s of both)R([s*.2,-.5,1.28],[s*.5,.05,1.1],.024,alloy,8)
 B(0,-.1,.95,.5,.7,.14,edge,.03)
}
function tower(api,w,t,p){
 const {piece,l,road,metal}=api,{top}=seat(road,t.x,t.y,6.4,6.4),f=M().makeTranslation(t.x,t.y,top+.08)
 piece('mast',f,()=>mast(l))
 if(p<.6)return
 piece('head',f,()=>head(l))
 if(p>.85)piece('radar',shift(f,.35,-.35,19.17).multiply(yaw(t.lit?w.t*1.1%(2*PI):.7)),()=>radar(l))
 if(t.lit&&l){
  // Two red obstruction lamps and the status lamp over the door.
  api.lamp(1,.09,.03,.35)
  piece('beacon',f,()=>{for(const s of both)C(s*1.62,s*1.62,19.36,.1,.2,'f0f0e8',16,.03)},api.lamps)
 }
 api.supply(V(1.5,1.7,.3).applyMatrix4(f),V(dock.x,dock.y,road(dock.x,dock.y)+.23))
}

// ---- pad lamps ----------------------------------------------------------
function post(l){
 // Local +X looks at the pad. The shield keeps the light off the approach.
 B(-.02,0,.05,.66,.6,.14,steel,l?.05:0,l?.02:0)
 B(-.1,0,.5,.13,.18,.84,white,l?.03:0)
 B(0,0,1.1,.3,.62,.34,dark,l?.05:0,l?.03:0)
 B(.03,0,1.31,.46,.68,.05,edge,l?.02:0)
 if(!l)return
 bolts(-.02,.2,.13,1,0);bolts(-.02,-.2,.13,1,0);bolts(-.26,0,.13,1,0)
 for(let i=-4;i<=4;i++)B(-.2,i*.066,1.1,.12,.016,.3,steel)
 cable([[-.17,.05,.12],[-.19,.05,.6],[-.18,.05,.98]],.016,seal)
 B(-.1,0,.78,.15,.2,.06,safety)
}
const lens=()=>B(.156,0,1.1,.02,.52,.24,'f2f2ea',.02)
const FLUX=LIT*1000*135/LAMPS
// Light that the fired surface returns. The surface is flat and open, so
// the sum over the lamps gives the same answer as a shadowed light.
function pool(){
 return new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3,
  uniforms:{ring:{value:28}},
  vertexShader:`varying vec2 at;void main(){at=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 at;uniform float ring;
   void main(){
    float e=0.;
    for(int i=0;i<${LAMPS};i++){
     float a=(float(i)+.5)*${(2*PI/LAMPS).toFixed(6)};
     vec3 q=vec3(ring*cos(a),ring*sin(a),1.1)-vec3(at,0.);
     vec2 inward=-vec2(cos(a),sin(a));
     float d=length(q),aim=max(0.,dot(-q/d,normalize(vec3(inward,-.16))));
     e+=${(FLUX/PI).toFixed(1)}*aim*q.z/(d*d*d);
    }
    gl_FragColor=vec4(vec3(1.,.965,.9)*e*${(.17/PI/136000*SENSOR).toExponential(5)},1.);
   }`})
}
function lights(api,w,t,p){
 const {piece,l,road,support,metal}=api,n=ceil(LAMPS*clamp(p))
 for(let i=0;i<n;i++){
  const [u,v]=lampAt(t,i),x=t.x+u,y=t.y+v
  const m=M().makeTranslation(x,y,support(x,y,road(x,y))).multiply(yaw(atan2(-v,-u)))
  piece('post',m,()=>post(l),metal,LAMPS)
  if(t.lit)api.lamp(1,.965,.9,FLUX/(PI*.125)/136000)
  piece(t.lit?'lens':'lensOff',m,lens,t.lit?api.lamps:metal,LAMPS)
 }
 if(l&&p>=1)piece('ringCable',M(),()=>{
  const pts=Array.from({length:LAMPS*16+1},(_,i)=>{const a=(i/16+.5)*2*PI/LAMPS,r=t.ring+.42,x=t.x+r*cos(a),y=t.y+r*sin(a);return [x,y,road(x,y)+.03]})
  cable(pts,.022,seal)
 },metal,1,w.terrain?.rev)
 if(p>=1)api.glow(t,t.lit,pool,()=>new T.CircleGeometry(t.ring-1.5,72),m=>{m.uniforms.ring.value=t.ring})
}
export const works={depot,tower,lights,home,shelter}
