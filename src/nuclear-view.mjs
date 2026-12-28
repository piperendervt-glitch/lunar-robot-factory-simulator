// A fission plant after the layout of NASA's study: core at the back, conical
// shield, four converters in an open frame, upright folding radiators over
// them, the voltage converter at the base end with its own radiator on a
// boom, and a connection box 1 km of cable away. SI. +X looks at the base.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,lathe,tilt,along,loft} from './mesh.mjs'
import {both,beam,cable as straight,ring,steel,rim,alloy,dark,seal,foil,safety,white,edge} from './heavy-geometry.mjs'
import {cable,plinth,bolts} from './works-shapes.mjs'
import {nuclearSpec,LEAF,wingPlaces} from './nuclear.mjs'
import {lineOf} from './heavy-build.mjs'

const {PI,cos,sin,hypot,atan2,max,min,ceil,round,abs}=Math,tau=2*PI
const M=()=>new T.Matrix4(),yaw=a=>M().makeRotationZ(a)
const coat='dfddd6',copper='a8734a',yellow='c9a23a',paint=[white,'d4d6d6','e0dfdb']
const around=(n,fn,a=0)=>{for(let i=0;i<n;i++)group([0,0,0],a+tau*i/n,()=>fn(i))}
const AXIS=1.95,LOW=.95,TOP=2.95,HALF=.95
const lying=(x,X,fn)=>along([x,0,AXIS],[X,0,AXIS],fn)

// ---- frame ---------------------------------------------------------------
function frame(l){
 const xs=[-5.5,-4.1,-2.7,-1.35,0,1.35,2.7,4.1,5.5],n=l===2?14:8
 for(const s of both)for(const z of [LOW,TOP]){
  if(z===TOP)R([-2.7,s*HALF,z],[5.5,s*HALF,z],.055,white,n)
  else R([-5.5,s*HALF,z],[5.5,s*HALF,z],.065,white,n)
 }
 for(const [i,x] of xs.entries()){
  const high=x>-3
  R([x,-HALF,LOW],[x,HALF,LOW],.045,white,n)
  if(high)R([x,-HALF,TOP],[x,HALF,TOP],.04,white,n)
  for(const s of both){
   if(high)R([x,s*HALF,LOW],[x,s*HALF,TOP],.045,white,n)
   if(high&&i<xs.length-1&&l)R(i%2?[x,s*HALF,LOW]:[x,s*HALF,TOP],i%2?[xs[i+1],s*HALF,TOP]:[xs[i+1],s*HALF,LOW],.028,alloy,n)
   if(l===2)for(const z of high?[LOW,TOP]:[LOW])C(x,s*HALF,z,.085,.13,edge,14,.012)
  }
  if(l&&i<xs.length-1)R([x,-HALF,LOW],[xs[i+1],HALF,LOW],.022,alloy,8)
 }
 // The frame ends in raking stays towards the core.
 for(const s of both)R([-2.7,s*HALF,TOP],[-4.1,s*HALF,LOW],.045,white,n)
 // Six legs with screw feet spread to the edge of the tiles.
 for(const x of [-4.9,0,4.9])for(const s of both){
  const foot=[x,s*1.95,.16]
  beam([x,s*HALF,LOW],[x,s*1.95,.52],.13,.11,white)
  if(l)beam([x,s*HALF,TOP*(x<-3?0:.62)+LOW*(x<-3?1:0)],[x,s*1.88,.62],.06,.06,alloy)
  C(x,s*1.95,.42,.075,.42,steel,l?20:10);C(...foot,.045,.34,rim,l?16:8)
  C(x,s*1.95,.035,.26,.07,steel,l?32:12,l?.018:0)
  if(l){C(x,s*1.95,.1,.1,.06,edge,20,.012);bolts(x,s*1.95,.075,6,.2)}
  if(l===2){for(let j=0;j<7;j++)C(x,s*1.95,.17+j*.02,.051,.008,edge,16)}
 }
 if(!l)return
 // Cable tray along the port side.
 B(1.4,HALF+.12,LOW+.1,8.2,.2,.03,alloy);for(const s of both)B(1.4,HALF+.12+s*.1,LOW+.14,8.2,.015,.09,edge)
 for(let j=0;j<4;j++)straight([[-2.6,HALF+.06+j*.04,LOW+.135],[5.4,HALF+.06+j*.04,LOW+.135]],.016,j%2?seal:'4a4039')
}

// ---- core and shield -----------------------------------------------------
export function trefoil(r){
 // Sign in local XY, looking along +Z.
 C(0,0,0,r,.012,yellow,40);C(0,0,.008,r*.16,.006,dark,20)
 for(let i=0;i<3;i++){
  const a=tau*i/3+PI/2,n=8,arc=(q)=>Array.from({length:n+1},(_,j)=>{const b=a+(j/n-.5)*PI/3;return [q*cos(b),q*sin(b)]})
  const o=arc(r*.82),k=arc(r*.26).reverse(),p=[...o,...k]
  // Quads, because a sector with a bitten-out centre is not convex.
  for(let j=0;j<n;j++)loft([.006,.012].map(z=>[p[j],p[j+1],p[2*n-j],p[2*n+1-j]].map(([x,y])=>[x,y,z])),dark)
 }
}
function core(l){
 const n=l===2?64:l?36:16
 // Beryllium oxide reflector with eight control drums, canned in steel.
 lying(-5.25,-4.1,h=>{
  C(0,0,h/2,.52,h,alloy,n,l?.03:0)
  if(!l)return
  for(const z of [.1,h/2,h-.1])ring(z-.03,z+.03,.55,.05,steel,n,.01)
  around(8,i=>{
   C(.43,0,h/2,.125,h+.02,i%2?edge:steel,l===2?28:14)
   // Drum drives stand off at the cold end, away from the heat.
   C(.43,0,-.12,.04,.24,rim,12);C(.43,0,-.36,.085,.26,dark,l===2?24:12,.014);C(.43,0,-.51,.06,.05,steel,16)
   if(l===2)for(let j=0;j<5;j++)C(.43,0,-.45+j*.045,.092,.012,edge,20)
  })
  C(0,0,-.2,.16,.4,steel,24,.02);C(0,0,-.43,.1,.1,safety,20,.014)
  ring(-.25,-.22,.6,.6-.33,edge,n);
  around(16,()=>C(.575,0,-.235,.014,.05,rim,6),PI/16)
 })
 // Cage that carries the core on the frame.
 for(const x of [-5.5,-4.1]){
  for(const s of both){beam([x,s*HALF,LOW],[x,s*.5,AXIS+.35],.07,.07,white);if(l)beam([x,s*.5,AXIS+.35],[x,-s*.02,AXIS+.72],.05,.05,white)}
 }
 if(l)for(const s of both)for(const z of [AXIS+.35])R([-5.5,s*.5,z],[-4.1,s*.5,z],.035,white,12)
 if(!l)return
 for(const s of both)for(const x of [-5.1,-4.3])beam([x,s*.5,AXIS],[x,s*HALF,LOW],.05,.05,edge)
 group([-5.86,0,LOW+.02],0,()=>{B(0,0,0,.05,1.5,.42,coat,.01);for(const s of both)R([-.0,s*.6,0],[.36,s*.85,0],.02,alloy)})
 push90([-5.9,0,LOW+.02],()=>trefoil(.19))
}
// Local Z along -X, local Y up.
function push90(p,fn){group(p,-PI/2,()=>tilt([0,0,0],PI/2,fn))}
function shield(l){
 const n=l===2?72:l?40:18,x0=-3.98,L=1.12
 // The cone widens towards the plant and keeps everything behind it in shade.
 lying(x0,x0+L,h=>{
  const r=z=>.56+.3*z/h
  lathe([[0,0],[0,r(0)-.02],[.02,r(0)],[h-.02,r(h)],[h,r(h)-.02],[h,0]],rim,n)
  if(!l)return
  for(const z of [.05,.32,.6,.86,h-.05])ring(z-.02,z+.02,r(z)+.03,.05,z>.8||z<.1?steel:alloy,n,.008)
  around(12,()=>along([r(.05)+.005,0,.05],[r(h-.05)+.005,0,h-.05],k=>B(0,0,k/2,.03,.05,k,edge)))
  if(l===2)around(24,()=>{C(r(h)-.06,0,h+.012,.016,.03,rim,6)})
 })
 for(const s of both)for(const x of [x0+.18,x0+L-.15])beam([x,s*.55,AXIS-.4],[x,s*HALF,LOW],.07,.07,steel)
}
// Heat leaves in sodium pipes that wind round the shield, wrapped in foil.
function heat(l,t){
 const n=t==='stirling'?8:4,r=t==='stirling'?.035:.06
 for(let i=0;i<n;i++){
  const a=tau*(i+.5)/n,p=(x,k,b=0)=>[x,k*cos(a+b),AXIS+k*sin(a+b)]
  cable([p(-4.12,.3),p(-4.03,.42),p(-3.95,.64),p(-3.4,.76,.12),p(-2.8,.95,.2),p(-2.55,.8,.2),p(-2.3,.45,.2)],l?r+.018:r,l?foil:alloy)
 }
 if(l)for(const s of both){beam([-2.26,s*.42,AXIS+.42],[-2.7,s*HALF,TOP],.045,.045,alloy);beam([-2.26,s*.42,AXIS-.42],[-2.7,s*HALF,LOW],.045,.045,alloy)}
 lying(-2.36,-2.16,h=>{C(0,0,h/2,.6,h,foil,l?40:14,l?.03:0);if(l)around(12,()=>C(.5,0,h,.02,.03,rim,6))})
}

// ---- converters ----------------------------------------------------------
function stirling(l,big){
 // Four pairs of opposed free pistons, in two rows on isolators.
 const k=big?1.18:1,n=l===2?40:l?24:12
 for(let i=0;i<4;i++){
  const x=-1.55+1.18*(i>>1),y=i%2?.46:-.46
  for(const z of [AXIS])group([x,y,z],0,()=>{
   for(const s of both)along([0,0,0],[0,0,s*.72*k],h=>{
    // hot end, regenerator, cooler, alternator case
    lathe([[0,.13],[.1,.16],[.2,.16],[.21,.2],[.31,.2],[.32,.235],[.62*k,.235],[.68*k,.2],[.72*k,.08],[.72*k,0]],s>0?alloy:rim,n)
    if(!l)return
    ring(.205,.225,.25,.09,steel,n);ring(.315,.345,.27,.08,steel,n)
    for(let j=0;j<5;j++)ring(.232+j*.016,.24+j*.016,.225,.04,edge,n)
    around(10,()=>C(.253,0,.355,.012,.03,rim,6))
    for(let j=0;j<4;j++)ring(.41+j*.05,.422+j*.05,.245,.02,edge,n)
    group([0,0,0],s>0?.6:2.3,()=>{B(.26,0,.5,.09,.12,.14,dark,.012);cable([[.3,0,.44],[.36,0,.3],[.36,0,.05]],.014,'4a4039')})
   })
   along([0,-.2,0],[0,.2,0],h=>{C(0,0,h/2,.17,h,foil,n,l?.025:0);if(l){for(const z of [.05,h-.05])ring(z-.015,z+.015,.19,.03,steel,n);for(const z of [0,h])around(8,()=>C(.12,0,z,.012,.03,rim,6))}})
   if(l)for(const s of both){B(0,s*.27,-.02,.5,.03,.1,edge,.008);for(const q of both)R([q*.22,s*.27,0],[q*.32,s*.34,LOW-AXIS],.016,steel,10)}
  })
  if(l)cable([[-2.18,y*.8,AXIS+.1],[x-.35,y*.55,AXIS+.02],[x-.1,y,AXIS]],.05,foil)
 }
}
function brayton(l,big){
 // Two gas loops with two turbine sets each: turbine, compressor and
 // generator on one shaft, recuperator above, cooler below.
 const n=l===2?40:l?24:12
 for(let i=0;i<4;i++){
  const x=-1.45+1.25*(i>>1),s=i%2?1:-1,y=s*.45
  along([x-.5,y,AXIS-.32],[x+.5,y,AXIS-.32],h=>{
   lathe([[0,.05],[.02,.13],[.16,.2],[.26,.2],[.3,.13],[.36,.13],[.4,.17],[.86,.17],[.9,.12],[h,.1],[h,0]],alloy,n)
   if(!l)return
   ring(.17,.25,.235,.08,steel,n,.01);ring(.41,.44,.2,.05,steel,n);ring(.82,.85,.2,.05,steel,n)
   for(let j=0;j<8;j++)ring(.47+j*.042,.482+j*.042,.182,.02,edge,n)
  })
  B(x,y,AXIS+.5,.95,.5,.62,paint[(i+1)%3],l?.04:0,l?.02:0)
  if(!l)continue
  for(let j=0;j<4;j++)B(x+(j-1.5)*.24,y+s*.258,AXIS+.5,.035,.02,.58,edge)
  for(const z of [.24,.76])B(x,y+s*.262,AXIS+z,.96,.025,.04,steel)
  cable([[x-.36,y,AXIS-.14],[x-.36,y,AXIS+.02],[x-.36,y,AXIS+.2]],.075,foil)
  cable([[x-.2,y+s*.2,AXIS-.32],[x-.2,y+s*.36,AXIS-.32],[x-.2,y+s*.36,AXIS+.1],[x-.2,y+s*.2,AXIS+.22]],.055,foil)
  cable([[x+.38,y,AXIS+.8],[x+.38,y,AXIS+.92],[x+.56,y,AXIS+.92],[x+.56,y,AXIS-.7]],.055,alloy)
  cable([[-2.18,y*.7,AXIS+.05],[x-.62,y,AXIS-.05],[x-.5,y,AXIS-.3]],.065,foil)
  for(const q of both)R([x+q*.3,y,AXIS-.48],[x+q*.36,y+s*.2,LOW],.018,steel,10)
 }
}
// Pumps, expansion tanks and the coolant mains of the radiators.
function coolant(l,wings){
 for(const s of both){
  const y=s*.72
  cable([[-1.9,y*.5,1.2],[-1.6,y,1.2],[4.0,y,1.2]],.05,s>0?foil:alloy)
  for(const [x,side] of wings)if(!side||side===s)cable([[x+s*.35-.6,y,1.2],[x+s*.35-.6,y,TOP-.25],[x+s*.35-.6,(side||s)*.5,TOP+.12]],.042,s>0?foil:alloy)
 }
 if(!l)return
 for(const s of both){
  along([1.35,s*.38,1.42],[1.95,s*.38,1.42],h=>{C(0,0,h/2,.14,h,dark,28,.02);ring(.04,.1,.17,.05,steel,28,.01);for(let j=0;j<6;j++)ring(.18+j*.05,.195+j*.05,.152,.02,edge,28)})
  R([1.65,s*.38,1.28],[1.65,s*.72,1.2],.04,foil,12)
  C(2.55,s*.42,1.52,.17,.62,white,28,.06);C(2.55,s*.42,1.86,.04,.1,alloy,12)
  B(1.65,s*.38,1.1,.5,.26,.05,steel,.01)
 }
}

// ---- radiators -----------------------------------------------------------
// One leaf: two honeycomb faces over heat pipes, a manifold at each fold.
export function leaf(l){
 const {w,h}=LEAF
 B(0,0,h/2,w,.034,h-.1,coat,l?.012:0)
 for(const z of [.05,h-.05])R([-w/2,0,z],[w/2,0,z],.035,alloy,l===2?16:8)
 if(!l)return
 for(const s of both)B(s*(w/2-.012),0,h/2,.03,.055,h-.1,alloy)
 // Heat pipes show through the face sheets as low ridges.
 const n=l===2?14:7
 for(let i=0;i<n;i++)for(const s of both)B((i-(n-1)/2)*w/(n+.4),s*.0185,h/2,l===2?.028:.036,.005,h-.18,'cfcdc6')
 if(l<2)return
 for(const s of both)for(const z of [.36,h/2,h-.36])B(0,s*.0195,z,w-.08,.006,.022,'bdbcb6')
 for(const s of both)for(const z of [.1,h-.1])for(let i=0;i<9;i++)R([(i-4)*w/9.4,s*.016,z],[(i-4)*w/9.4,s*.026,z],.011,rim,6)
}
export function knuckle(l,s){
 // Hinge pins of the scissor, and the hose that crosses the fold.
 for(const q of both){
  R([q*(LEAF.w/2-.02),-.06,0],[q*(LEAF.w/2-.02),.06,0],.055,edge,16)
  C(q*(LEAF.w/2+.06),0,0,.036,.13,steel,14);R([q*(LEAF.w/2-.05),0,0],[q*(LEAF.w/2+.14),0,0],.026,rim,12)
 }
 if(l===2)for(const q of both)cable([[q*.98,.0,-.16],[q*.98,s*.13,-.1],[q*.98,s*.15,0],[q*.98,s*.13,.1],[q*.98,0,.16]],.018,foil)
}
// Pairs of crossed bars push the leaves up from a screw at the foot.
export function scissor(l){
 const {w,h,fold}=LEAF,x=w/2+.11,z=h*cos(fold)
 for(const q of both){
  for(const s of both)beam([q*(x+(s>0?.025:-.025)),-s*.26,.02],[q*(x+(s>0?.025:-.025)),s*.26,z-.02],.032,.06,s>0?alloy:edge)
  if(l)R([q*(x-.06),0,z/2],[q*(x+.06),0,z/2],.03,steel,14)
  if(l===2)for(const s of both)for(const e of [.02,z-.02])R([q*(x-.05),s*.26,e],[q*(x+.05),s*.26,e],.022,rim,10)
 }
}
export function wingFoot(l){
 const w=LEAF.w
 for(const s of both)B(0,s*.3,.05,w+.5,.08,.1,steel,l?.015:0)
 for(const q of both)B(q*(w/2+.11),0,.05,.14,.72,.12,steel,l?.02:0)
 if(!l)return
 along([-w/2-.02,0,.1],[w/2+.02,0,.1],h=>C(0,0,h/2,.03,h,rim,14))
 for(const q of both){
  C(q*(w/2+.11),0,.17,.06,.14,dark,20,.012)
  along([q*(w/2+.11),-.32,.15],[q*(w/2+.11),.32,.15],h=>{C(0,0,h/2,.022,h,rim,12);if(l===2)for(let j=1;j<22;j++)C(0,0,j*h/22,.027,.009,steel,12)})
 }
 along([-.25,.42,.12],[.35,.42,.12],h=>{C(0,0,h/2,.09,h,dark,24,.015);C(0,0,h+.05,.055,.1,steel,20)})
}

// ---- power conversion ----------------------------------------------------
function control(l,q){
 const x=4.55,n=q.kw===100?4:3
 for(let i=0;i<n;i++){
  const u=x-.85+i*1.7/(n-1)
  B(u,0,1.62,1.7/(n-1)-.05,1.5,1.2,paint[i%3],l?.04:0,l?.018:0)
  if(!l)continue
  for(const s of both){
   B(u,s*.758,1.62,1.7/(n-1)-.17,.02,1.04,'e6e7e6',.02)
   B(u+.14,s*.775,1.62,.03,.035,.2,dark,.008)
   for(let j=0;j<5;j++)B(u-.04,s*.772,1.24+j*.045,.3,.012,.018,dark)
   if(l===2)for(const a of both)for(const b of both)R([u+a*.22,s*.76,1.62+b*.47],[u+a*.22,s*.782,1.62+b*.47],.012,rim,6)
  }
 }
 // Resistor bank that burns what the base does not take.
 group([x-1.95,0,2.3],0,()=>{
  B(0,0,-.32,.62,1.3,.05,steel,.01)
  const m=l===2?13:l?7:3
  for(let i=0;i<m;i++)B(0,(i-(m-1)/2)*1.2/m,0,.56,.022,.52,'6c5a50',.004)
  if(l)for(const s of both)for(const z of both)R([s*.22,-.62,z*.17],[s*.22,.62,z*.17],.016,copper,8)
 })
 if(!l)return
 bolts(x,0,2.24,8,.42,.018)
 // Battery and the 1 kW panel that wake the plant without the base.
 B(x+.45,0,2.42,.6,.9,.34,dark,.03,.015);for(let j=0;j<6;j++)B(x+.45,(j-2.5)*.14,2.605,.5,.05,.03,edge)
 // 3 kV bushings and the four strings on their reels.
 for(let i=0;i<4;i++){
  const y=(i-1.5)*.36
  R([5.42,y,1.5],[5.68,y,1.5],.05,'c9c2b4',18)
  for(let j=0;j<4;j++)R([5.47+j*.05,y,1.5],[5.49+j*.05,y,1.5],.075,'c9c2b4',18)
  cable([[5.68,y,1.5],[5.86,y,1.46],[5.9,y,1.1],[5.92,y,.1],[6.1,y*.8,.045],[6.4,y*.6,.03]],.021,'4a4039')
 }
}
const drum=l=>()=>{
 // Reels of the four strings, emptied on the way to the base.
 for(let i=0;i<4;i++){
  const x=2.3+.5*(i>>1)*1.9,s=i%2?1:-1
  along([x,s*1.02,.55],[x,s*1.3,.55],h=>{
   for(const z of [.012,h-.012])ring(z-.012,z+.012,.4,.3,alloy,l?36:14)
   C(0,0,h/2,.13,h,steel,l?24:10)
   if(l){for(const z of [.012,h-.012])around(6,()=>B(.24,0,z,.24,.05,.018,edge));for(let j=0;j<3;j++)ring(.05+j*.05,.09+j*.05,.17,.05,'4a4039',28,.008)}
  })
  if(l)for(const u of both)beam([x+u*.22,s*1.16,.06],[x,s*1.16,.55],.04,.04,steel)
 }
}
function boom(l,q){
 // Radiator of the electronics, out of the warm view of the big ones.
 const area=q.cycle==='stirling'?18:6,x=5.25,m=area===18?3:1,H=5
 R([x,0,2.2],[x,0,2.4+H],.07,white,l===2?20:10)
 if(l){
  for(let z=2.7;z<2.3+H;z+=.9)ring3(x,z)
  for(const s of both)R([x,s*.7,2.25],[x,0,4.1],.022,alloy,10)
  R([x-.75,0,2.25],[x,0,4.1],.022,alloy,10)
 }
 for(let i=0;i<m;i++)for(const s of both){
  const z=2.4+H-.55-i*1.24,w=1.25
  B(x,s*(w/2+.13),z,.026,w,1.16,coat,l?.01:0)
  if(!l)continue
  for(const u of both)B(x,s*(w/2+.13)+u*(w/2-.012),z,.042,.025,1.16,alloy)
  for(let j=0;j<7;j++)for(const u of both)B(x+u*.0145,s*(w/2+.13)+(j-3)*.165,z,.004,.024,1.08,'cfcdc6')
  R([x,0,z+.4],[x,s*.2,z+.4],.03,edge,12);R([x,0,z-.4],[x,s*.2,z-.4],.03,edge,12)
 }
 if(!l)return
 for(const s of both)cable([[x+.09,s*.03,2.25],[x+.09,s*.03,2.4+H-.2]],.018,foil)
}
const ring3=(x,z)=>C(x,0,z,.095,.07,alloy,18,.012)
function array(l){
 // Tilted to the low Sun of the south.
 group([3.55,0,3.05],0,()=>{
  for(const s of both){R([0,s*.6,-.1],[.1,s*.6,.55],.022,alloy);R([.55,s*.6,-.1],[.1,s*.6,.55],.018,alloy)}
  group([.12,0,.62],PI/2,()=>tilt([0,0,0],1.12,()=>{
   B(0,0,0,2.2,1.2,.025,edge,.02);for(let i=0;i<10;i++)for(let j=0;j<5;j++)B((i-4.5)*.212,(j-2)*.226,.0145,.202,.216,.004,'13203a')
  }))
 })
}

// ---- connection box ------------------------------------------------------
export function box(l){
 const W=2.8,D=1.6,H=1.2
 for(const u of both)for(const s of both){C(u*1.15,s*.58,.12,.05,.24,rim,l?14:8);C(u*1.15,s*.58,.03,.17,.06,steel,l?24:10,l?.012:0)}
 for(const s of both)B(0,s*.58,.27,W-.1,.12,.12,steel,l?.015:0)
 B(0,0,.33+H/2,W,D,H,white,l?.06:0,l?.03:0)
 if(!l)return
 for(let i=0;i<4;i++)for(const s of both){
  const u=(i-1.5)*.67
  B(u,s*(D/2+.008),.93,.6,.02,1.0,i%2?'e6e7e6':paint[1],.02);B(u+.22,s*(D/2+.03),.93,.03,.035,.2,dark,.008)
  for(let j=0;j<5;j++)B(u-.04,s*(D/2+.022),.56+j*.04,.34,.012,.016,dark)
  if(l===2)for(const a of both)for(const b of both)R([u+a*.26,s*(D/2+.01),.93+b*.44],[u+a*.26,s*(D/2+.03),.93+b*.44],.011,rim,6)
 }
 // Fins on the roof, and a hood over them against dust.
 for(let i=0;i<(l===2?26:12);i++)B((i-(l===2?12.5:5.5))*(l===2?.1:.216),0,1.63,.012,1.3,.18,alloy)
 // 3 kV side: insulators in a guard. Base side: DC sockets.
 for(let i=0;i<4;i++){
  const y=(i-1.5)*.34
  R([-W/2,y,.85],[-W/2-.24,y,.85],.045,'c9c2b4',18);for(let j=0;j<4;j++)R([-W/2-.05-j*.045,y,.85],[-W/2-.066-j*.045,y,.85],.07,'c9c2b4',18)
  cable([[-W/2-.24,y,.85],[-W/2-.38,y,.8],[-W/2-.42,y,.4],[-W/2-.46,y,.06],[-W/2-.7,y*.8,.03]],.021,'4a4039')
 }
 for(let i=0;i<3;i++){const y=(i-1)*.4;R([W/2,y,.7],[W/2+.12,y,.7],.07,dark,20);R([W/2+.12,y,.7],[W/2+.15,y,.7],.085,safety,20);cable([[W/2+.14,y,.7],[W/2+.32,y,.64],[W/2+.36,y,.3],[W/2+.4,y,.05],[W/2+.8,y*.6,.03]],.034,seal)}
 for(const s of both)R([-W/2-.55,s*.78,.02],[-W/2-.55,s*.78,1.0],.022,safety,10)
 for(const z of [.55,1.0])R([-W/2-.55,-.78,z],[-W/2-.55,.78,z],.018,safety,10)
 C(W/2-.16,.62,1.72,.03,.5,white,12);C(W/2-.16,.62,2.0,.055,.08,'c58a2e',16,.012)
}
const STEP=16
export function strings(api,w,t,thick=1){
 // Four strings lie side by side on the ground, a little loose. Sections
 // near the camera are round, the rest are thin, and very far ones rest.
 const {piece,cam,road,metal}=api,[a,b]=lineOf(t),c=cos(t.a),s=sin(t.a)
 const from={x:a.x+.35*c,y:a.y+.35*s},to={x:b.x-2.05*c,y:b.y-2.05*s},d=hypot(to.x-from.x,to.y-from.y),n=ceil(d/STEP)
 const u=(to.x-from.x)/d,v=(to.y-from.y)/d,rev=w.terrain?.rev
 // Both ends gather to the fan of the bushings.
 const at=(m,i)=>{
  const e=min(1,m/9,(d-m)/9),loose=e*(.22*sin(m*.31+i*2.1)+.13*sin(m*.83+i*4.7)),k=((i-1.5)*(.22+e*.2)+loose)
  const x=from.x+u*m-v*k,y=from.y+v*m+u*k
  return [x,y,road(x,y)+.018]
 }
 for(let j=0;j<n;j++){
  const lo=j*STEP,hi=min(d,lo+STEP),m=(lo+hi)/2,x=from.x+u*m,y=from.y+v*m
  const away=hypot(cam.x-x,cam.y-y,(cam.z-road(x,y)))
  if(away>420)continue
  const fine=away<45
  piece('string'+(fine?'N':'F')+j,M(),()=>{
   const count=round((hi-lo)/(fine?.8:4))||1
   for(let i=0;i<4;i++)straight(Array.from({length:count+1},(_,q)=>at(lo+(hi-lo)*q/count,i)),(fine?.02:.028)*thick,'4a4039')
  },metal,1,rev)
 }
}

export function nuclear(api,w,t,p){
 const {piece,l,road,metal}=api,q=nuclearSpec(t),key=q.kw+q.cycle
 // The ground under the turned rectangle.
 let top=-Infinity,low=Infinity
 for(let i=0;i<=8;i++)for(let j=0;j<=4;j++){
  const u=12.8*(i/8-.5),v=5*(j/4-.5),z=road(t.x+u*cos(t.a)-v*sin(t.a),t.y+u*sin(t.a)+v*cos(t.a))
  top=max(top,z);low=min(low,z)
 }
 const z=top+.1,depth=z-low+.2,f=M().makeTranslation(t.x,t.y,z).multiply(yaw(t.a))
 const put=(name,fn,k=key)=>piece(name,f,fn,metal,1,k)
 put('plinth',()=>plinth(12.8,5,depth,8,3,l),depth.toFixed(2))
 if(p>.2)put('frame',()=>frame(l))
 if(p>.34)put('reels',drum(l))
 if(p>.42)put('control',()=>control(l,q))
 if(p>.5)put('converters',()=>q.cycle==='stirling'?stirling(l,q.kw===100):brayton(l,q.kw===100))
 const places=wingPlaces(q.wings)
 if(p>.58)put('coolant',()=>coolant(l,places))
 if(p>.64)put('shield',()=>{shield(l);heat(l,q.cycle)})
 if(p>.76)put('core',()=>core(l))
 if(p>.84&&l)put('array',()=>array(l))
 if(p>.84)put('boom',()=>boom(l,q))
 // The leaves stay folded until the last crate is in place, then rise.
 const up=t.ready?1:max(0,min(1,(p-.86)/.14)),fold=PI/2-.03+(LEAF.fold-PI/2+.03)*up
 if(p>.7)for(const [i,[x,side]] of places.entries()){
  const base=f.clone().multiply(M().makeTranslation(x,side*.62,TOP+.08))
  piece('wingFoot',base,()=>wingFoot(l),metal,4)
  const pitch=LEAF.h*cos(fold),reach=LEAF.h*sin(fold),rows=ceil((q.panels-i)/q.wings)
  for(let j=0;j<rows;j++){
   const s=j%2?-1:1
   piece('leaf',base.clone().multiply(M().makeTranslation(0,-s*reach/2,.16+j*max(pitch,.045))).multiply(M().makeRotationX(-s*fold)),()=>leaf(l),metal,40)
   if(up===1){
    piece('scissor',base.clone().multiply(M().makeTranslation(0,0,.16+j*pitch)),()=>scissor(l),metal,40)
    if(l&&j)piece(s>0?'knuckleA':'knuckleB',base.clone().multiply(M().makeTranslation(0,-s*reach/2,.16+j*pitch)),()=>knuckle(l,-s),metal,40)
   }
  }
 }
 if(!t.box||p<.5)return
 const [,b]=lineOf(t),h=max(...[[-1.15,-.58],[1.15,-.58],[-1.15,.58],[1.15,.58]].map(([u,v])=>road(b.x+u*cos(t.a)-v*sin(t.a),b.y+u*sin(t.a)+v*cos(t.a))))
 piece('box',M().makeTranslation(b.x,b.y,h-.01).multiply(yaw(t.a)),()=>box(boxLevel(api,b)),metal,1,boxLevel(api,b))
 strings(api,w,t)
}
// The box is far from the plant: it has its own distance to the camera.
export const boxLevel=({cam,road},b)=>{
 const d=hypot(cam.x-b.x,cam.y-b.y,cam.z-road(b.x,b.y))
 return d<30?2:d<140?1:0
}
