// The fusion works. The laboratory is laid out like PFRC-2 of Princeton: a
// clear vessel between superconducting rings, end cells with pumps, and
// radio-frequency cabinets. The hypothetical plant puts a larger device in a
// vault, inside a bin of soil. The mill follows the heat pipe ovens drawn up
// for volatiles from lunar soil. SI, local origin on the deck.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,lathe,tilt,along,loft,sheet} from './mesh.mjs'
import {both,beam,cable as straight,ring,steel,rim,alloy,dark,seal,foil,safety,white,edge} from './heavy-geometry.mjs'
import {cable,plinth,bolts,seat} from './works-shapes.mjs'
import {LEAF} from './nuclear.mjs'
import {LAB,MILL,BIN,PLANT,bermLevel} from './fusion.mjs'
import {leaf,knuckle,scissor,wingFoot,box,boxLevel,strings,trefoil} from './nuclear-view.mjs'
import {lineOf} from './heavy-build.mjs'

const {PI,cos,sin,hypot,max,min,ceil,round,abs}=Math,tau=2*PI
const M=()=>new T.Matrix4(),at=(m,...p)=>m.clone().multiply(M().makeTranslation(...p))
const coat='dfddd6',copper='a8734a',glass='c9d3d3',iron='6e6a66',zinc='a19d96',ceramic='c9c2b4',wire='4a4039'
const around=(n,fn,a=0)=>{for(let i=0;i<n;i++)group([0,0,0],a+tau*i/n,()=>fn(i))}
const fine=(l,a,b,c)=>l===2?a:l?b:c
const lie=(x,X,y,z,fn)=>along([x,y,z],[X,y,z],fn)

// ---- shared cabinets and machines ------------------------------------------
// Front towards -Y. The louvres, handle and lamp of the port works.
function cabinet(x,y,w,d,h,l,k=coat,lamp='3f7f5a'){
 B(x,y,.06,w+.04,d+.04,.12,steel,l?.02:0)
 B(x,y,.12+h/2,w,d,h,k,l?.04:0,l?.018:0)
 if(!l)return
 B(x,y-d/2-.008,.12+h/2,w-.12,.02,h-.14,'e6e7e6',.02)
 B(x+w*.32,y-d/2-.03,.14+h/2,.03,.035,.24,dark,.01)
 for(let j=0;j<6;j++)B(x-.03,y-d/2-.022,.32+.055*j,w*.5,.012,.022,dark)
 C(x-w*.3,y-d/2-.02,h-.06,.022,.02,lamp,10)
 if(l===2)for(const a of both)for(const b of both)R([x+a*(w/2-.1),y-d/2-.01,.12+h/2+b*(h/2-.12)],[x+a*(w/2-.1),y-d/2-.03,.12+h/2+b*(h/2-.12)],.012,rim,6)
}
// One 100 kW amplifier: cabinet, cooling lines and the copper coax feed.
function amplifier(x,y,l){
 cabinet(x,y,.92,.9,1.78,l,coat,'c58a2e')
 if(!l)return
 for(let j=0;j<8;j++)B(x,y+(j-3.5)*.1,1.93,.7,.02,.06,edge)
 C(x-.24,y+.1,1.98,.11,.1,alloy,fine(l,28,16),.012);C(x-.24,y+.1,2.08,.085,.14,copper,fine(l,28,16))
 for(const s of both)R([x+.2+s*.07,y+.45,.35],[x+.2+s*.07,y+.58,.35],.028,s>0?foil:alloy,10)
}
function battery(x,y,l){
 B(x,y,.09,1.0,.7,.14,steel,l?.02:0)
 B(x,y,.6,.94,.64,.86,dark,l?.03:0,l?.014:0)
 if(!l)return
 for(let i=0;i<4;i++){B(x+(i-1.5)*.225,y-.326,.6,.2,.014,.76,edge,.015);for(let j=0;j<3;j++)B(x+(i-1.5)*.225,y-.336,.42+j*.18,.13,.01,.05,dark)}
 for(const s of both){B(x,y+s*.14,1.06,.8,.04,.03,copper);for(let i=0;i<4;i++)C(x+(i-1.5)*.225,y+s*.14,1.045,.026,.05,s>0?copper:rim,10)}
}
// Compressor and cold head line of a cryocooler.
function cooler(x,y,l){
 B(x,y,.08,.9,.8,.1,steel,l?.02:0)
 for(const s of both)C(x+s*.2,y,.46,.16,.64,s>0?alloy:rim,fine(l,32,18,10),l?.05:0)
 if(!l)return
 for(const s of both){for(let j=0;j<6;j++)ringAt(x+s*.2,y,.3+j*.05,.18,.03,.012,edge,fine(l,32,18));C(x+s*.2,y,.8,.05,.08,dark,12)}
 cable([[x-.2,y,.84],[x-.2,y,.98],[x+.2,y,.98],[x+.2,y,.84]],.024,foil)
}
const ringAt=(x,y,z,r,t,h,k,n)=>group([x,y,0],0,()=>ring(z-h/2,z+h/2,r,t,k,n))
// Gas bottle on its foot, valve and collar.
function bottle(x,y,z,r,h,k,l){
 group([x,y,z],0,()=>{
  lathe([[0,0],[.02,r*.7],[.08,r],[h-.12,r],[h-.03,r*.6],[h,r*.25],[h+.05,r*.25],[h+.05,0]],coat,fine(l,32,18,10))
  if(!l)return
  ring(h-.24,h-.15,r+.004,.02,k,fine(l,32,18));C(0,0,h+.09,.02,.09,rim,10);B(.03,0,h+.1,.07,.03,.03,safety,.006)
 })
}

// ---- the device --------------------------------------------------------------
// Rings of tape in steel cases, on feet that hold the pull between them.
function magnet(x,z,R0,T0,W,l,foot=0,crown=true){
 const n=fine(l,72,36,18)
 lie(x-W/2,x+W/2,0,z,h=>{
  ring(0,h,R0,T0,alloy,n,l?.02:0)
  if(!l)return
  for(const q of [.02,h-.02])ring(q-.02,q+.02,R0+.03,.05,steel,n,.006)
  ring(h/2-.03,h/2+.03,R0+.012,.03,copper,n)
  around(fine(l,20,10),()=>{for(const q of [-.004,h+.004])C(R0-T0*.35,0,q,.018,.03,rim,6)})
 })
 if(!l){B(x,0,(z-R0+foot)/2,W,.9,z-R0-foot+.1,steel);return}
 for(const s of both){
  beam([x,s*R0*.72,z-R0*.72],[x,s*R0*.98,foot],W*.8,.09,steel)
  B(x,s*R0*.98,foot+.03,W+.12,.24,.05,edge,.01);bolts(x,s*R0*.98,foot+.06,4,.09,.016)
 }
 if(!crown)return
 // Cold head and current leads on the crown.
 C(x,0,z+R0+.07,.1,.16,alloy,fine(l,28,16),.015);C(x,0,z+R0+.24,.065,.2,rim,fine(l,24,14),.012);C(x,0,z+R0+.38,.085,.1,dark,20,.015)
}
function endCell(x,X,r,z,l,foot=0){
 // Steel tank with flanges, side ports and its turbo pump below.
 const n=fine(l,64,32,16)
 lie(x,X,0,z,h=>{
  C(0,0,h/2,r,h,'c7c8c4',n,l?.03:0)
  if(!l)return
  for(const q of [.04,h-.04]){ring(q-.03,q+.03,r+.06,.09,alloy,n,.008);around(fine(l,24,12),()=>C(r+.03,0,q,.014,.09,edge,6))}
 })
 if(!l)return
 const m=(x+X)/2
 for(const s of both){R([m,s*(r-.03),z],[m,s*(r+.16),z],.11,rim,24);R([m,s*(r+.16),z],[m,s*(r+.2),z],.15,alloy,24);R([m,s*(r+.2),z],[m,s*(r+.212),z],.1,'25323f',24)}
 C(m,0,z-r-.12,.13,.3,alloy,fine(l,28,16));C(m,0,z-r-.32,.18,.2,dark,fine(l,28,16),.02)
 for(let j=0;j<4;j++)ringAt(m,0,z-r-.26-j*.035,.19,.02,.012,edge,28)
 for(const u of [x+.12,X-.12])for(const s of both)beam([u,s*r*.7,z-r*.72],[u,s*r*1.05,foot],.06,.06,steel)
}
// Figure-eight antennas that turn the field, and their coax feeds.
function antenna(x,r,z,l){
 if(!l)return
 for(const s of both)for(const q of both){
  const pts=Array.from({length:21},(_,i)=>{const a=tau*i/20,b=(q>0?0:PI)+.62*sin(a);return [x+s*.21+.17*cos(a),(r+.03)*sin(b),z+(r+.03)*cos(b)]})
  straight(pts,.013,copper)
 }
}

// ---- laboratory ----------------------------------------------------------
const LZ=1.42
function labDevice(l){
 const n=fine(l,56,28,14)
 // Girder under the whole line.
 for(const s of both)B(0,s*.42,.3,6.3,.12,.18,edge,l?.012:0)
 for(const x of [-2.9,-1.45,0,1.45,2.9]){B(x,0,.3,.12,.9,.12,steel);for(const s of both){C(x,s*.42,.12,.05,.24,rim,l?14:8);C(x,s*.42,.03,.13,.05,steel,l?24:10)}}
 // Vessel of clear quartz between two end cells.
 lie(-.86,.86,0,LZ,h=>{
  if(l)for(const q of [.02,h-.02])ring(q-.03,q+.03,.31,.12,alloy,n,.008)
  for(let i=0;i<4;i++)group([0,0,0],PI/4+i*PI/2,()=>R([.29,0,0],[.29,0,h],.014,alloy,8))
 })
 // Copper flux rings hug the quartz.
 for(const x of [-.6,-.36,.36,.6])lie(x-.025,x+.025,0,LZ,h=>ring(0,h,.255,.035,copper,n,l?.005:0))
 antenna(0,.24,LZ,l)
 magnet(-.98,LZ,.66,.26,.2,l,.4);magnet(.98,LZ,.66,.26,.2,l,.4)
 endCell(-2.25,-1.2,.34,LZ,l,.4);endCell(1.2,2.55,.42,LZ,l,.4)
 for(const s of both)magnet(s*2.75,LZ,.4,.16,.14,l,.4)
 if(!l)return
 // Gas feed at one end, a telescope for the light at the other.
 R([-2.25,0,LZ],[-2.95,0,LZ],.09,alloy,20);C(-3.02,0,LZ,.06,.34,rim,16,.01)
 lie(2.55,3.2,0,LZ,h=>{C(0,0,h*.3,.1,h*.6,dark,24,.01);C(0,0,h*.8,.07,h*.4,edge,20,.01)})
 // Interferometer frame: light crosses the vessel twice.
 for(const x of [-.16,.16])for(const s of both)R([x,s*.52,.42],[x,s*.52,LZ+.34],.022,white,12)
 for(const s of both){B(0,s*.52,LZ+.34,.42,.08,.08,coat,.01);B(0,s*.52,LZ,.3,.1,.14,dark,.012);R([0,s*.47,LZ],[0,s*.43,LZ],.03,'25323f',14)}
 // Cable trays to the cabinets.
 for(const x of [-1.6,1.6]){B(x,-1.15,.5,.3,1.5,.03,alloy);for(const s of both)B(x+s*.15,-1.15,.54,.015,1.5,.09,edge);for(let j=0;j<5;j++)straight([[x-.1+j*.05,-1.9,.53],[x-.1+j*.05,-.42,.53]],.014,j%2?seal:wire)}
}
const quartz=l=>()=>lie(-.84,.84,0,LZ,h=>ring(0,h,.215,.012,glass,fine(l,56,28,14)))
function labPower(l){
 for(let i=0;i<3;i++)amplifier(-2.9+i*1.02,-2.45,l)
 cabinet(.55,-2.45,1.0,.9,1.9,l);cabinet(1.62,-2.45,1.0,.9,1.9,l,coat,'3f7f5a')
 battery(3.1,-2.4,l);cooler(3.9,.6,l)
 if(!l)return
 // Three rigid coax lines climb over to the antennas.
 for(let i=0;i<3;i++){
  const x=-3.14+i*1.02,X=(i-1)*.24
  cable([[x,-2.35,2.12],[x,-2.35,2.5+i*.13],[X,-2.35,2.5+i*.13],[X,-.02,2.5+i*.13],[X,-.02,LZ+.27]],.05,copper)
  for(const y of [-1.9,-1.1])B(X,y,2.5+i*.13,.14,.05,.14,edge,.01)
 }
 for(const y of [-1.5,-.75])for(const s of both)R([s*.55,y,.05],[s*.42,y,2.82],.028,white,12)
 for(const y of [-1.5,-.75])R([-.44,y,2.42],[.44,y,2.42],.026,white,12)
 cable([[3.7,.6,.98],[3.7,.6,2.75],[.98,.12,2.75],[.98,.05,2.42]],.026,foil)
 cable([[3.95,.6,.98],[3.95,.6,2.85],[-.98,.16,2.85],[-.98,.05,2.42]],.026,foil)
 cable([[3.1,-2.05,1.08],[3.1,-1.9,1.08],[3.1,-1.9,.06],[-3,-1.85,.06]],.03,seal)
}
function labRadiator(l){
 for(const x of [-1.75,1.75]){B(x,2.9,.05,.4,.6,.1,steel,l?.02:0);B(x,2.9,2.35,.1,.12,4.6,white,l?.015:0);if(l)beam([x,2.35,.08],[x,2.86,2.2],.05,.05,alloy)}
 for(let i=0;i<4;i++){
  const x=(i-1.5)*.85
  B(x,2.9,3.0,.82,.035,2.9,coat,l?.01:0)
  if(l)for(let j=0;j<5;j++)for(const s of both)B(x+(j-2)*.155,2.9+s*.02,3.0,.026,.006,2.8,'cfcdc6')
 }
 for(const z of [1.5,4.5]){R([-1.75,2.9,z],[1.75,2.9,z],.045,foil,l?16:6);if(l)for(let i=0;i<4;i++)C((i-1.5)*.85,2.9,z,.06,.08,alloy,14)}
 if(!l)return
 cable([[1.7,2.9,1.5],[3.4,2.9,1.5],[3.4,2.9,.14],[3.75,1.0,.14]],.032,foil);cable([[1.7,2.9,4.5],[2.05,2.9,4.5],[2.05,2.9,.3],[-3.2,2.5,.2],[-3.2,-1.7,.2]],.032,foil)
}
export function fusionLab(api,w,t,p){
 const {piece,l,road,metal}=api,{top,low}=seat(road,t.x,t.y,10,7),z=top+.12,depth=z-low+.22,f=M().makeTranslation(t.x,t.y,z)
 const put=(name,fn,k)=>piece(name,f,fn,metal,1,k)
 put('plinth',()=>plinth(10,7,depth,6,4,l),depth.toFixed(2))
 if(p>.2)put('device',()=>labDevice(l))
 if(p>.45)put('power',()=>labPower(l))
 if(p>.6&&l)piece('quartz',f,quartz(l),api.clear())
 if(p>.7)put('radiator',()=>labRadiator(l))
 // The gas glows only for the second of the shot.
 const lit=t.last&&w.t>=t.last.t&&w.t-t.last.t<LAB.seconds
 if(lit){api.lamp(1,.16,.4,16000/136000);piece('plasma',f,()=>lie(-.8,.8,0,LZ,h=>lathe([[0,0],[.02,.03],[h*.25,.1],[h/2,.15],[h*.75,.1],[h-.02,.03],[h,0]],'ffffff',24)),api.lamps)}
}

// ---- mill -------------------------------------------------------------------
const TILT=[[5.35,.55],[1.9,6.45]]
function hopper(l){
 // Deep box with sloping sides, a grid of bars that keeps stones out.
 const o=[[4.5,-1.55],[7.8,-1.55],[7.8,1.55],[4.5,1.55]],i=[[4.95,-.3],[5.75,-.3],[5.75,.3],[4.95,.3]]
 const wall=(a,b,z,Z,k)=>{for(let q=0;q<4;q++){const r=(q+1)%4;loft([[...[a[q],a[r],b[r],b[q]].map(([x,y],n)=>[x,y,n<2?Z:z])],[...[a[q],a[r],b[r],b[q]].map(([x,y],n)=>[x+(q===1?.05:q===3?-.05:0),y+(q===0?-.05:q===2?.05:0),n<2?Z:z])]],k)}}
 wall(o,i,.42,1.72,zinc)
 for(const s of both){B(6.15,s*1.6,1.72,3.4,.12,.14,edge,l?.015:0)}
 for(const x of [4.45,7.85])B(x,0,1.72,.12,3.3,.14,edge,l?.015:0)
 for(const x of [4.5,7.75])for(const s of both){B(x,s*1.52,.86,.13,.13,1.7,white,l?.012:0);B(x,s*1.52,.03,.36,.36,.06,steel,l?.02:0);if(l)bolts(x,s*1.52,.07,4,.13,.018)}
 if(!l)return
 for(let j=1;j<12;j++)R([4.5+j*.275,-1.55,1.74],[4.5+j*.275,1.55,1.74],.022,rim,l===2?12:6)
 for(const y of [-.75,0,.75])R([4.5,y,1.7],[7.8,y,1.7],.03,edge,10)
 for(const s of both)beam([4.5,s*1.56,.12],[7.75,s*1.56,1.6],.05,.05,alloy)
 B(7.93,0,1.72,.03,2.9,.1,safety)
}
const hopperSoil=q=>()=>{
 const z=.6+1.02*q,k=(z-.42)/1.3,x0=4.95-.42*k,x1=5.75+2*k,y=.3+1.2*k,n=7
 sheet(Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>{const u=i/(n-1),v=j/(n-1),e=min(u,1-u,v,1-v)*2;return [x0+(x1-x0)*u,y-2*y*v,z+.22*k*e+.03*sin(9*u+5*v)]})),'8a857e')
}
function elevator(l){
 // Casing of the bucket chain, on a lattice mast.
 const [[x,z],[X,Z]]=TILT,d=hypot(X-x,Z-z)
 for(const s of both){beam([x,s*.34,z],[X,s*.34,Z],.05,.34,white);if(l)beam([x-.02,s*.38,z],[X-.02,s*.38,Z],.02,.42,edge)}
 for(const [u,v] of TILT){R([u,-.42,v],[u,.42,v],.2,dark,fine(l,28,16,8));if(l)for(const s of both)R([u,s*.42,v],[u,s*.5,v],.1,steel,16)}
 if(!l)return
 R([X,.5,Z],[X,.92,Z],.15,dark,24);R([X,.92,Z],[X,1.0,Z],.09,alloy,16)
 for(let i=1;i<9;i++){const q=i/9,a=x+(X-x)*q,b=z+(Z-z)*q;R([a,-.34,b-.12],[a,.34,b-.12],.02,alloy,8)}
 for(const s of both)beam([3.6,s*.36,3.5],[3.6,s*.9,.05],.08,.08,white)
 R([3.6,-.9,.1],[3.6,.9,.1],.03,alloy,10)
}
const bucket=l=>()=>{B(0,0,0,.05,.5,.2,steel);B(.1,0,-.07,.2,.5,.04,steel);if(l)for(const s of both)B(.08,s*.24,0,.18,.02,.18,alloy)}
function tower(l){
 // Screen floor: fine soil drops into the oven, coarse goes down the chute.
 for(const x of [-.45,2.25])for(const s of both){B(x,s*1.05,2.95,.14,.14,5.9,white,l?.014:0);B(x,s*1.05,.03,.4,.4,.06,steel,l?.02:0);if(l)bolts(x,s*1.05,.07,4,.14,.02)}
 for(const z of [2,4.3,5.85]){for(const s of both)B(.9,s*1.05,z,2.7,.1,.14,edge);for(const x of [-.45,2.25])B(x,0,z,.1,2.1,.14,edge)}
 if(l)for(const s of both)for(const [a,b] of [[.1,2],[2.1,4.2],[4.4,5.8]]){beam([-.45,s*1.05,a],[2.25,s*1.05,b],.045,.045,alloy);if(l===2)beam([2.25,s*1.05,a],[-.45,s*1.05,b],.045,.045,alloy)}
 // Spout from the head of the chain into the drum.
 loft([[[1.35,-.4,6.2],[1.95,-.4,6.2],[1.95,.4,6.2],[1.35,.4,6.2]],[[1.4,-.2,5.5],[1.7,-.2,5.5],[1.7,.2,5.5],[1.4,.2,5.5]]],steel)
 // Cone under the screen, and the lock that seals the oven.
 loft([[[-.35,-.65,4.35],[1.7,-.65,4.35],[1.7,.65,4.35],[-.35,.65,4.35]],[[.35,-.2,3.62],[.75,-.2,3.62],[.75,.2,3.62],[.35,.2,3.62]]].reverse(),alloy)
 if(!l)return
 R([.55,-.36,3.58],[.55,.36,3.58],.2,dark,24);R([.55,.36,3.58],[.55,.7,3.58],.12,edge,20)
 loft([[[-.95,-.3,4.95],[-.5,-.3,4.95],[-.5,.3,4.95],[-.95,.3,4.95]],[[-1.0,-.2,4.6],[-.75,-.2,4.6],[-.75,.2,4.6],[-1.0,.2,4.6]]].reverse(),steel)
 cable([[-.87,0,4.7],[-.87,1.4,3.6],[-.87,1.7,.5]],.13,steel)
 // Rail and ladder.
 for(const s of both){R([-.45,s*1.1,6.75],[2.25,s*1.1,6.75],.02,safety,10);for(const x of [-.45,.9,2.25])R([x,s*1.1,5.9],[x,s*1.1,6.75],.018,safety,8)}
 for(const s of both)R([2.38,s*.2-.7,.1],[2.38,s*.2-.7,6.6],.02,safety,8);for(let z=.3;z<6.5;z+=.3)R([2.38,-.9,z],[2.38,-.5,z],.013,alloy,6)
}
const trommel=l=>()=>lie(-.5,1.55,0,0,h=>{
 const n=fine(l,36,20,10)
 for(const q of [.04,h/2,h-.04])ring(q-.035,q+.035,.52,.05,steel,n)
 around(fine(l,30,16,8),()=>B(.485,0,h/2,.012,.03,h,alloy))
 if(l)for(let j=1;j<14;j++)ring(j*h/14-.008,j*h/14+.008,.495,.02,rim,n)
})
function oven(l){
 const n=fine(l,64,32,16)
 // Hot drum above, the drum that takes the heat back below.
 for(const [z,x,X,r,k] of [[2.72,1.25,-5.35,.8,foil],[1.02,-5.2,1.1,.68,alloy]])lie(x,X,0,z,h=>{
  lathe([[0,0],[.02,r*.55],[.16,r*.94],[.24,r],[h-.24,r],[h-.16,r*.94],[h-.02,r*.55],[h,0]],k===foil?coat:'c7c8c4',n)
  if(!l)return
  for(let j=0;j<8;j++)ring(.3+j*(h-.6)/7-.03,.3+j*(h-.6)/7+.03,r+.03,.05,j%7?alloy:steel,n,.006)
  if(l===2)for(let j=0;j<7;j++)group([0,0,0],.4+j*.9,()=>B(r+.012,0,.3+(j+.5)*(h-.6)/7,.02,.26,.3,'b9bab6',.02))
 })
 for(const x of [-4.6,-2.1,.3]){B(x,0,.05,.4,1.7,.1,steel,l?.02:0);for(const s of both){beam([x,s*.75,.08],[x,s*.86,2.72],.12,.1,white);if(l)beam([x,s*.6,1.02],[x,s*.8,.7],.08,.08,edge)};if(l)B(x,0,1.86,.1,1.7,.08,edge)}
 // Heat pipes carry the heat of the spent soil up into the hot drum.
 for(const s of both)for(let i=0;i<(l?7:3);i++){
  const x=-4.9+i*(l?.86:2.4)
  if(l)cable([[x,s*.5,1.36],[x,s*.98,1.5],[x,s*.98,2.3],[x,s*.6,2.5]],.045,copper);else R([x,s*.9,1.3],[x,s*.9,2.4],.05,copper,6)
 }
 // Turned end: spent soil falls from the upper drum to the lower.
 lie(-5.35,-5.75,0,2.72,h=>C(0,0,h/2,.42,h,zinc,n,l?.03:0));B(-5.6,0,1.86,.46,.6,1.6,zinc,l?.05:0,l?.02:0)
 lie(1.25,1.62,0,2.72,h=>{C(0,0,h/2,.3,h,dark,l?28:12,l?.03:0)})
 if(!l)return
 // Bus bars of the 55 kW heaters.
 for(let j=0;j<3;j++){cable([[1.55,(j-1)*.14,2.9],[1.75,(j-1)*.14,3.02],[1.75,-1.3-(j*.1),3.02],[.2,-1.35-(j*.1),3.02],[.2,-2.5,3.02-(j*.1)],[.2,-2.6,2.3]],.022,copper)}
 // Discharge: a screw to the belt.
 B(1.0,0,.5,.4,.4,.5,steel,.03)
}
function belt(l){
 const x=-6.1,X=-7.85
 for(const s of both)beam([1.3,1.35+s*.26,.42],[X,1.35+s*.26,.95],.05,.12,edge)
 beam([1.3,1.35,.47],[X,1.35,1.0],.44,.03,dark)
 if(!l)return
 for(let i=0;i<=9;i++){const q=i/9,a=1.3+(X-1.3)*q,b=.42+.53*q;R([a,1.1,b],[a,1.6,b],.045,alloy,12);if(i%3===0)for(const s of both)R([a,1.35+s*.27,b],[a,1.35+s*.36,0],.024,white,10)}
 R([X,1.05,.95],[X,.7,.95],.11,dark,20)
}
function gasRoom(l){
 // Two cold boxes in line: 4 K rest gas stays, helium goes on, and helium-3
 // is parted from helium-4 in the second.
 for(const [i,x] of [-4.9,-3.3].entries()){
  const n=fine(l,56,28,14),r=.62-.08*i,h=2.4-.2*i
  C(x,-3.3,.12,r+.1,.2,steel,n,l?.02:0)
  group([x,-3.3,.22],0,()=>{
   lathe([[0,0],[0,r],[h-.3,r],[h-.12,r*.86],[h,r*.45],[h+.02,0]],coat,n)
   if(!l)return
   for(const z of [.12,h*.52,h-.34])ring(z-.04,z+.04,r+.05,.07,alloy,n,.006)
   C(0,0,h+.1,.13,.2,alloy,24,.015);C(0,0,h+.28,.09,.18,dark,20,.015);C(.28,0,h+.02,.05,.2,foil,14)
   if(l===2)around(24,()=>C(r+.02,0,h*.52,.014,.11,edge,6))
  })
 }
 cooler(-2.05,-3.3,l);cabinet(-.95,-3.1,.95,.85,1.9,l);cabinet(.15,-3.1,.95,.85,1.9,l,coat,'c58a2e')
 // Bottles in their rack: the smallest is the product.
 for(let i=0;i<4;i++)bottle(1.45+i*.36,-3.3,.12,.14,1.15,i?'377c94':safety,l)
 B(2,-3.3,.06,1.7,.5,.12,steel,l?.02:0)
 if(!l)return
 for(const z of [.45,1.0])R([1.15,-3.14,z],[2.85,-3.14,z],.02,white,10);for(const x of [1.15,2.85])R([x,-3.14,.1],[x,-3.14,1.3],.026,white,12)
 cable([[-4.4,0,3.5],[-4.4,0,3.8],[-4.4,-2.2,3.8],[-4.9,-3.02,3.8],[-4.9,-3.02,2.6]],.07,foil)
 cable([[-4.62,-3.3,2.85],[-4.62,-3.3,3.1],[-3.3,-3.3,3.1],[-3.3,-3.3,2.85]],.035,alloy)
 cable([[-2.8,-3.3,.7],[-2.62,-3.75,.7],[-2.62,-3.9,.28],[1.0,-3.9,.28],[1.45,-3.7,1.6],[1.45,-3.32,1.6],[1.45,-3.3,1.36]],.016,copper)
 for(const s of both)cable([[-2.05+s*.2,-3.3,.98],[-2.05+s*.2,-3.3,1.3],[-3.0,-3.3+s*.1,1.5+s*.1]],.024,foil)
}
export function heliumMill(api,w,t,p){
 const {piece,l,road,metal,soil}=api,{top,low}=seat(road,t.x,t.y,16,9),z=top+.12,depth=z-low+.22,f=M().makeTranslation(t.x,t.y,z)
 const put=(name,fn,k)=>piece(name,f,fn,metal,1,k)
 put('plinth',()=>plinth(16,9,depth,8,5,l),depth.toFixed(2))
 if(p>.12)put('hopper',()=>hopper(l))
 if(p>.25)put('tower',()=>tower(l))
 if(p>.4)put('oven',()=>oven(l))
 if(p>.55)put('elevator',()=>elevator(l))
 if(p>.65)put('belt',()=>belt(l))
 if(p>.72)put('gas',()=>gasRoom(l))
 const run=t.on&&t.kw>0&&t.soil>0?w.t:0
 if(p>.6)piece('trommel',at(f,0,0,5.15).multiply(M().makeRotationX(run*.6%tau)),trommel(l),metal)
 if(p>.6&&l){
  const [[x,q],[X,Q]]=TILT,d=hypot(X-x,Q-q),n=14,a=-Math.atan2(Q-q,X-x)
  for(let i=0;i<n;i++){const s=((i+run*.7)/n)%1;piece('bucket',at(f,x+(X-x)*s,0,q+(Q-q)*s+.1).multiply(M().makeRotationY(.55)),bucket(l),metal,n)}
 }
 const fill=ceil(8*min(1,(t.soil||0)/MILL.buffer))/8
 if(fill)piece('ore',f,hopperSoil(fill),soil,1,fill)
 // The two leaves of the radiator.
 if(p>.8)for(const [i,x] of [-3.4,-.8].entries()){
  piece('leaf',at(f,x,3.9,.75),()=>leaf(l),metal,2)
  piece('legs',at(f,x,3.9,0),()=>{for(const s of both){beam([s*1.12,0,0],[s*1.12,0,.82],.09,.09,white);B(s*1.12,0,.03,.3,.5,.06,steel,l?.015:0);if(l)beam([s*1.12,-.6,.03],[s*1.12,0,.8],.04,.04,alloy)}
   if(l)cable([[-1.2,0,.8],[-1.32,0,.8],[-1.32,-.5,.2],[-1.32,-2,.12]],.03,foil)},metal,2)
 }
}

// ---- hypothetical plant ----------------------------------------------------
const VX=-12,VZ=1.08,WALL=.05
function core(l){
 const n=fine(l,64,32,16)
 for(const s of both)B(VX,s*.75,.12,7.3,.16,.24,edge,l?.015:0)
 lie(VX-2.3,VX+2.3,0,VZ,h=>{
  ring(0,h,.44,.04,ceramic,n)
  if(l)for(let j=0;j<=8;j++)ring(j*h/8-.02,j*h/8+.02,.47,.04,copper,n)
 })
 for(let i=0;i<8;i++)magnet(VX-2.1+i*.6,VZ,.7,.2,i%7?.2:.3,l,.22,false)
 if(l){R([VX-2.4,0,VZ+.76],[VX+3.9,0,VZ+.76],.045,foil,14);for(let i=0;i<8;i++)C(VX-2.1+i*.6,0,VZ+.72,.07,.09,dark,18,.01)}
 endCell(VX-3.6,VX-2.4,.5,VZ,l,.22);endCell(VX+2.4,VX+3.6,.5,VZ,l,.22)
}
function vault(l){
 // Iron arch in eight sections, its end walls and the way out for pipes.
 const {r,length}=PLANT.vault,n=fine(l,28,16,10),m=l?16:1
 const arc=q=>Array.from({length:n+1},(_,i)=>{const a=PI*i/n;return [q*cos(a),q*sin(a)]})
 for(let j=0;j<m;j++){
  const x=VX-length/2+j*length/m,X=x+length/m-(l?.02:0),k=j%2?r-.03:r
  for(let i=0;i<n;i++){const o=arc(k),q=arc(k-WALL);loft([x,X].map(u=>[o[i],o[i+1],q[i+1],q[i]].map(([y,z])=>[u,y,z])),j%2?iron:steel)}
 }
 for(const s of both){const o=arc(r+.04);loft([-.04,.04].map(q=>o.map(([y,z])=>[VX+s*(length/2+.03)+q,y,z])),iron);if(l)for(const y of [-1,0,1])B(VX+s*(length/2+.1),y,.8,.08,.1,1.6,edge)}
 for(const s of both)B(VX,s*r,.06,length,.3,.12,edge)
}
// Where a sheet has a rib the wall stands out by 6 cm.
function bin(l){
 const {length:L,width:W,height:H}=BIN
 const wall=(len,put)=>{
  const n=max(2,round(len/(l===2?.42:l?.84:3)))
  for(let i=0;i<n;i++)put((i+.5)*len/n-len/2,len/n,l&&i%2?.05:0)
 }
 for(const s of both){
  wall(L,(u,d,o)=>B(VX+u,s*(W/2+o),H/2,d+.002,.03,H,zinc))
  wall(W,(u,d,o)=>B(VX+s*(L/2+o),u,H/2,.03,d+.002,H,zinc))
 }
 // Posts, three walers and the tie rods with their plates.
 const xs=Array.from({length:8},(_,i)=>VX-L/2+i*L/7),ys=[-W/2,-W/4,0,W/4,W/2]
 for(const s of both){
  for(const x of xs)B(x,s*(W/2+.14),H/2+.05,.16,.14,H+.1,edge,l?.012:0)
  for(const y of ys)B(VX+s*(L/2+.14),y,H/2+.05,.14,.16,H+.1,edge,l?.012:0)
  for(const z of [.9,2.8,4.7,6.45]){B(VX,s*(W/2+.12),z,L+.5,.08,.14,rim);B(VX+s*(L/2+.12),0,z,.08,W+.5,.14,rim)}
 }
 if(!l)return
 for(const x of xs.slice(1,-1))for(const z of [2.8,4.7]){R([x,-W/2-.26,z],[x,W/2+.26,z],.022,alloy,l===2?10:6);for(const s of both){B(x,s*(W/2+.225),z,.24,.03,.24,steel,.02);R([x,s*(W/2+.24),z],[x,s*(W/2+.3),z],.04,rim,6)}}
 for(const s of both)for(let z=.4;z<H;z+=.34)R([VX+L/2+.26,s*.22+4.7,z],[VX+L/2+.26,s*.22+4.7,min(H+.2,z+.36)],.02,safety,8)
 for(let z=.4;z<H+.1;z+=.3)R([VX+L/2+.26,4.48,z],[VX+L/2+.26,4.92,z],.014,alloy,6)
 // Warning on the three sides that people can reach.
 for(const s of both)group([VX,s*(W/2+.24),3.75],s>0?PI:0,()=>{B(0,0,0,1.6,.03,1.1,coat,.02);tilt([-.38,-.02,0],PI/2,()=>trefoil(.3));for(let j=0;j<4;j++)B(.36,-.02,.28-j*.18,.62-(j%2)*.16,.01,.06,dark)})
}
const cover=(level,l)=>()=>{
 const {length:L,width:W}=BIN,n=l===2?44:l?26:12,m=l===2?34:l?20:10
 sheet(Array.from({length:n},(_,i)=>Array.from({length:m},(_,j)=>{
  const x=(i/(n-1)-.5)*(L-.02),y=(.5-j/(m-1))*(W-.02)
  // Loose ridges from the spreader. The roof stands out until it is covered.
  return [VX+x,y,max(.02,level+min(1,level)*(.5*(1-(2*x/L)**4)*(1-(2*y/W)**4)-.22+.03*sin(x*2.1+.6*sin(y*1.3))*cos(y*.7+.3)+.012*sin(5.3*y+2.1*x)))]
 })),'8a857e')
}
function lift(l){
 // Receiving hopper, bucket chain up the end wall and the spreader belt.
 const x=VX-BIN.length/2-.62,H=BIN.height
 loft([[[x-.85,-1,1.35],[x+.3,-1,1.35],[x+.3,1,1.35],[x-.85,1,1.35]],[[x-.3,-.3,.3],[x+.2,-.3,.3],[x+.2,.3,.3],[x-.3,.3,.3]]].reverse(),zinc)
 for(const s of both)B(x,s*.3,H/2+.55,.34,.05,H+1.1,white,l?.01:0)
 B(x-.17,0,H/2+1,.03,.56,H+.2,edge);B(x,0,H+1.16,.46,.7,.3,edge,l?.03:0)
 for(const s of both)beam([x+.1,s*.62,H+.72],[VX+6.5,s*.62,H+.72],.09,.18,white)
 for(const u of [VX-7,VX,VX+6.5])for(const s of both){beam([u,s*.62,H+.72],[u,s*(BIN.width/2),H+.08],.08,.08,white)}
 B(VX-1,0,H+.8,14.2,.9,.03,dark)
 if(!l)return
 R([x,.35,H+1.16],[x,.86,H+1.16],.14,dark,24)
 for(let i=0;i<15;i++)R([VX-7.8+i,-.56,H+.74],[VX-7.8+i,.56,H+.74],.045,alloy,12)
 for(const s of both)B(x-.28,s*1.03,1.38,1.2,.06,.1,safety)
}
function duct(l){
 // Hot and cold mains leave the vault under a cover through the front wall.
 const x=VX+PLANT.vault.length/2,X=.4,W=VX+BIN.length/2
 for(const s of both){R([x,s*.42,.75],[X,s*.42,.75],.17,s>0?foil:'c7c8c4',l?24:8);if(l)for(let u=W+.3;u<X;u+=.6)lie(u-.03,u+.03,s*.42,.75,h=>ring(0,h,.19,.03,alloy,24))}
 B(W+.04,0,.78,.12,1.7,1.1,edge,l?.03:0)
 if(!l)return
 for(let i=0;i<5;i++)R([W-.2,-1.1-i*.14,.45],[W+.5,-1.1-i*.14,.45],.05,copper,14)
 for(const u of [W+1.1,W+2.6])for(const s of both)B(u,s*.42,.3,.16,.3,.56,steel,.015)
}
const COLS=17,ROWS=5,PITCH=.78,RISE=.68,EX=.45
const unit=l=>()=>{
 // Two free pistons share one hot end, as in the fission plant.
 const n=fine(l,28,14,8)
 for(const s of both)along([0,0,0],[0,s*.66,0],h=>{
  lathe([[0,.13],[.12,.16],[.2,.16],[.21,.21],[.55,.21],[.62,.17],[.66,0]],s>0?alloy:rim,n)
  if(!l)return
  ring(.2,.225,.235,.06,steel,n);for(let j=0;j<(l===2?4:2);j++)ring(.31+j*.055,.322+j*.055,.22,.02,edge,n)
 })
 R([0,-.13,0],[0,.13,0],.185,foil,n)
 if(l)R([0,0,.15],[0,0,.36],.04,foil,10)
}
function rack(l){
 const x=EX-PITCH*.6,X=EX+(COLS-.4)*PITCH,H=.75+ROWS*RISE
 for(let i=0;i<=(l?COLS:4);i++){const u=x+(X-x)*i/(l?COLS:4);for(const s of both)B(u,s*.5,H/2,.055,.055,H,white);if(l)B(u,0,H,.055,1.05,.055,white)}
 for(let j=0;j<=ROWS;j++)for(const s of both)B((x+X)/2,s*.5,.42+j*RISE,X-x,.05,.05,edge)
 // Hot main through the middle, cold mains along both faces.
 if(l)for(let j=0;j<ROWS;j++)R([x,0,.75+j*RISE+.35],[X,0,.75+j*RISE+.35],.055,foil,12)
 for(const s of both)for(const z of [.32,H+.12])R([x,s*.62,z],[X,s*.62,z],.08,z<1?alloy:foil,l?18:6)
 if(!l)return
 for(const u of [x-.1])cable([[u-.3,0,.75],[u,0,.75],[u,0,H-.1]],.12,foil)
 for(const u of [x,(x+X)/2,X])for(const s of both){B(u,s*.5,.04,.34,.34,.08,steel,.02)}
}
const WX=i=>-1.55+2.75*i,WY=4.9,WZ=1.85,WINGS=18,PANELS=143
function carriers(l){
 // Trestles under the wings, with the coolant mains at hand.
 for(const s of both){
  for(const e of both)B(9.45,s*WY+e*.42,WZ-.12,24.6,.1,.16,white,l?.01:0)
  for(let i=0;i<=9;i++){
   const x=WX(i)-1.37
   for(const e of both){beam([x,s*WY+e*.42,WZ-.1],[x,s*WY+e*.8,.06],.09,.09,white);B(x,s*WY+e*.8,.03,.3,.3,.06,steel,l?.015:0)}
   if(l){R([x,s*WY-.62,.95],[x,s*WY+.62,.95],.03,alloy,10);if(i<9)beam([x,s*WY+.62,.95],[WX(i+1)-1.37,s*WY+.44,WZ-.16],.04,.04,alloy)}
  }
  for(const [e,k] of [[-.2,foil],[.2,alloy]])R([-2.6,s*WY+e,1.2],[21.4,s*WY+e,1.2],.09,k,l?18:6)
  if(!l)continue
  for(let i=0;i<9;i++)for(const [e,k] of [[-.2,foil],[.2,alloy]])cable([[WX(i)+e,s*WY+e,1.2],[WX(i)+e,s*WY+e,WZ+.2]],.04,k)
  cable([[-.2,s*.62,4.27],[-.8,s*.9,4.27],[-.8,s*(WY-.8),4.0],[-.8,s*(WY-.8),1.2],[-.8,s*(WY-.2),1.2]],.08,foil)
  cable([[-.2,s*.62,.32],[-1.3,s*.9,.32],[-1.3,s*(WY-.6),.32],[-1.3,s*(WY+.2),.7],[-1.3,s*(WY+.2),1.2]],.08,alloy)
 }
}
function hall(l){
 // Nine heaters on one side, batteries and coolers on the other.
 for(let i=0;i<9;i++)amplifier(.05+i*1.02,-2.5,l)
 for(let i=0;i<4;i++)battery(1.2+i*1.25,2.5,l)
 cooler(6.6,2.5,l);cooler(7.8,2.5,l)
 for(let i=0;i<8;i++)cabinet(14.8+(i%4)*1.12,i<4?-.55:.62,1.06,.95,1.95,l,i%3===1?'d9d7d0':coat,i%4?'3f7f5a':'c58a2e')
 for(let i=0;i<3;i++)bottle(9.3+i*.4,2.5,.12,.15,1.2,i<2?safety:'377c94',l);B(9.7,2.5,.06,1.4,.5,.12,steel,l?.02:0)
 if(!l)return
 // Coax trunk to the vault.
 for(let i=0;i<9;i++){const x=-.19+i*1.02,q=2.36+(i%5)*.13,y=-2.4-(i>4?.14:0);if(i<9)cable([[x,-2.4,2.1],[x,-2.4,q],[x-.12,y,q],[-2.1-.1*(i%5),y,q],[-2.1-.1*(i%5),y,.45+(i>4?.13:0)],[-2.4,-1.1-(i%5)*.14,.45],[-3.2,-1.1-(i%5)*.14,.45]],.045,copper)}
 for(const x of [1,3.6,6.2]){for(const s of both)R([x,-2.4+s*.62,.05],[x,-2.4+s*.5,3.05],.03,white,10);R([x,-2.95,3.05],[x,-1.85,3.05],.03,white,10)}
 cable([[6.6,2.5,.98],[6.6,2.5,1.35],[-1.7,2.5,1.35],[-1.9,1.3,.5],[-3.3,1.3,.5]],.045,foil)
 cable([[9.3,2.5,1.45],[9.3,2.5,1.62],[-1.9,2.62,1.62],[-2.1,1.5,.5],[-3.3,1.5,.5]],.018,copper)
 B(9,1.35,.2,12,.3,.03,alloy);for(let j=0;j<5;j++)straight([[3,1.25+j*.05,.23],[14.6,1.25+j*.05,.23]],.02,j%2?seal:wire)
}
function portal(s,l,fall){
 // Four strings leave over insulators at the edge of the deck.
 group([16,s*6.55,0],0,()=>{
  for(const u of both){B(u*.95,0,.75,.1,.1,1.5,white,l?.01:0);B(u*.95,0,.03,.3,.3,.06,steel)}
  B(0,0,1.5,2.1,.14,.12,edge,l?.012:0)
  if(!l)return
  for(let i=0;i<4;i++){
   const x=(i-1.5)*.44
   C(x,0,1.31,.045,.26,ceramic,18);for(let j=0;j<4;j++)C(x,0,1.22+j*.055,.075,.02,ceramic,18)
   cable([[x,0,1.18],[x,s*.05,.9],[x,s*.3,.25],[x*.8,s*.42,.045],[x*.7,s*.5,.03],[x*.6+.1,s*.62,-fall*.5],[x*.5+.25,s*.75,.03-fall]],.034,wire)
   cable([[x,0,1.56],[x,-s*.5,1.7],[x,-s*2.6,1.75],[x*.8,-s*4.6,2.3],[x*.7,-s*5.4,2.12]],.03,wire)
  }
 })
}
export function fusionPlant(api,w,t,p){
 const {piece,l,road,metal,soil}=api,{top,low}=seat(road,t.x,t.y,44,14),z=top+.12,depth=z-low+.24,f=M().makeTranslation(t.x,t.y,z)
 const put=(name,fn,k)=>piece(name,f,fn,metal,1,k)
 put('plinth',()=>plinth(44,14,depth,14,5,l),depth.toFixed(2))
 const level=t.ready?bermLevel(t.berm||0):0
 if(p>.08&&level<3)put('core',()=>core(l))
 if(p>.24&&level<2.6)put('vault',()=>vault(l))
 if(p>.32)put('bin',()=>bin(l))
 if(p>.44)put('lift',()=>lift(l))
 if(level>.05){const q=round(level*8)/8||.1;piece('cover',f,cover(q,l),soil,1,q)}
 if(p>.4){put('rack',()=>rack(l));put('duct',()=>duct(l))}
 const engines=COLS*ROWS,done=round(engines*max(0,min(1,(p-.42)/.2)))
 for(let i=0;i<done;i++)piece('engine',at(f,EX+PITCH*(i%COLS),0,.75+RISE*Math.floor(i/COLS)),unit(l),metal,engines)
 if(p>.6)put('hall',()=>hall(l))
 if(p>.66)put('carriers',()=>carriers(l))
 const up=t.ready?1:max(0,min(1,(p-.86)/.14)),fold=PI/2-.03+(LEAF.fold-PI/2+.03)*up
 if(p>.72)for(let i=0;i<WINGS;i++){
  const base=at(f,WX(i%9),WY*(i<9?-1:1),WZ),pitch=LEAF.h*cos(fold),reach=LEAF.h*sin(fold),rows=ceil((PANELS-i)/WINGS)
  piece('wingFoot',base,()=>wingFoot(l),metal,WINGS)
  for(let j=0;j<rows;j++){
   const s=j%2?-1:1
   piece('leaf',at(base,0,-s*reach/2,.16+j*max(pitch,.045)).multiply(M().makeRotationX(-s*fold)),()=>leaf(l),metal,PANELS)
   if(up<1)continue
   piece('scissor',at(base,0,0,.16+j*pitch),()=>scissor(l),metal,PANELS)
   if(l&&j)piece(s>0?'knuckleA':'knuckleB',at(base,0,-s*reach/2,.16+j*pitch),()=>knuckle(l,-s),metal,PANELS)
  }
 }
 if(!t.box||p<.5)return
 const [a,b]=lineOf(t),turn=b.x>a.x?0:PI,h=max(...[[-1.15,-.58],[1.15,-.58],[-1.15,.58],[1.15,.58]].map(([u,v])=>road(b.x+u,b.y+v)))
 const side=b.y>t.y?1:-1,fall=z-road(t.x+16.25,t.y+side*7.3)
 put('portal',()=>portal(side,l,fall),side+fall.toFixed(2))
 piece('box',M().makeTranslation(b.x,b.y,h-.01).multiply(M().makeRotationZ(turn)),()=>box(boxLevel(api,b)),metal,1,boxLevel(api,b))
 strings(api,w,{...t,a:turn},1.7)
}
