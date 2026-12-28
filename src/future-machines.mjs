// The shop jigs and the field machines use the same wheels, pin centres
// and load paths. Assembly progress adds parts, never stretches them.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,stock,tilt,along,lathe,mix} from './mesh.mjs'
import {both,beam,cable,wheel,screw,steel,rim,alloy,dark,seal,foil,safety,white,edge,tau} from './heavy-geometry.mjs'
import {craneSpec,carrierSpec,paverSpec,headSpec,roverAt} from './future-machine-spec.mjs'
import {rideDuration} from './future-ride.mjs'
import {MOON,clamp} from './physics.mjs'
import {rolling} from './heavy.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {cabin,glazing} from './future-rover.mjs'
import {shiftFinish} from './future-machine-finish.mjs'
import {solarBox} from './future-batches.mjs'

const {sin,cos,sqrt,hypot,atan2}=Math
const paint=[white,'d4d6d6','e0dfdb'],half=tau/4
export function wheels(m,l){
 for(const [x,y,z] of m.wheels)tilt([x,y,z],-Math.sign(y)*half,()=>{
  stock(m.D/2.2,m.b/.8,()=>wheel(l,l===2&&!m.arm))
 })
}

export function pin(x,y,z,r,l){
 const n=[6,10,18][l]
 R([x-1.32*r,y,z],[x+1.32*r,y,z],r,dark,n)
 if(l)for(const s of both){
  R([x+1.22*r*s,y,z],[x+1.42*r*s,y,z],.8*r,steel,n)
  R([x+1.41*r*s,y,z],[x+1.57*r*s,y,z],.53*r,rim,8)
 }
}
export function ram(a,b,l){
 along(a,b,L=>{
  if(!l){C(0,0,L/2,.105,L,alloy,6);return}
  const f=L/1.99
  stock(1,f,()=>screw(l,false))
  tilt([0,0,L],Math.PI,()=>stock(1,f,()=>screw(l,true)))
 })
}

// The six legs bolt to two independent three-wheel side frames. The
// screwed links anchor on the cheeks of each pin, clear of the bearing.
export function carrier(progress=1,l=1,m=carrierSpec){
 const top=m.height,hip=m.track-m.spread
 wheels(m,l)
 for(const [x,y,z] of m.wheels){
  const s=Math.sign(y),A=[x,hip*s,top-.79],K=[x,y-.53*s,4.99],F=[x,y-.53*s,z]
  R(F,[x,y,z],.185,steel,l?14:6)
  pin(...F,.24,l)
  if(progress<.2)continue
  pin(...K,.305,l)
  for(const [u,v] of [[F,K],[K,A]]){
   beam(u,v,.33,.31,white)
   if(!l)continue
   for(const t of both){
    const lift=([X,Y,Z])=>[X+t*.176,Y,Z]
    beam(lift(u),lift(v),.042,.36,edge)
   }
   for(let j=1;j<6;j++){
    const h=j/6
    beam(mix(u,v,h-.009),mix(u,v,h+.009),.398,.377,j===1?safety:steel)
   }
  }
  pin(...A,.351,l)
  if(progress<.38)continue
  const drives=[
   [[x,1.34*s,top-.84],mix(A,K,.59)],
   [mix(A,K,.63),mix(K,F,.35)],
   [mix(F,K,.47),[x,y-1.04*s,z+.381]]]
  for(let j=0;j<3;j++){
   const d=j===1?-1:1
   const ends=drives[j].map(p=>[p[0]+d*.348,p[1],p[2]])
   ram(...ends,l)
   if(l)for(let i=0;i<2;i++)R(drives[j][i],ends[i],.087,dark,8)
  }
  beam(F,drives[2][1],.206,.235,steel)
  if(l&&progress>=.8){
   cable([[x,1.22*s,top-.59],[x+.267,hip*s,top-.39],[x+.258,y-.24*s,5.37],
    [x+.243,y-.245*s,4.76],[x+.233,y-.223*s,1.163],[x+.071,y-.418*s,.84]],.046)
   if(l===2)for(let j=0;j<10;j++){
    const a=tau*j/10
    R([x-.399,K[1]+.21*cos(a),K[2]+.21*sin(a)],[x-.435,K[1]+.21*cos(a),K[2]+.21*sin(a)],.026,edge,6)
   }
  }
 }
 if(progress<.32)return
 for(const s of both){
  B(0,hip*s,top-.569,8.71,.398,.784,alloy,l?.044:0)
  for(const x of m.axles){
   B(x,1.824*s,top-.65,.53,1.455,.61,dark)
   if(l){
    for(const t of both)beam([x+.85*t,2.46*s,top-.31],[x,1.319*s,top-.728],.133,.147,alloy)
    B(x,1.938*s,top-.173,.719,1.228,.205,paint[Math.round(Math.abs(x))%3],.06)
   }
  }
 }
 if(progress<.5)return
 for(let j=-4;j<=4;j++)B(.991*j,0,top-.432,.158,4.92,.475,steel)
 B(0,0,top-.238,8.62,4.68,.131,dark)
 if(l)for(let j=-5;j<=5;j++){
  const x=j*.768
  B(x,0,top-.132,.754,4.631,.114,paint[(j+6)%3],.026)
  for(const s of both){
   B(x,s*2.036,top-.05,.427,.246,.096,edge,.013)
   if(l===2)for(const u of both)C(x+u*.165,s*2.036,top-.012,.032,.024,rim,6)
  }
 }
 for(const s of both){
  B(0,s*2.516,top-.069,8.783,.312,.138,safety)
  if(progress<.95)continue
  for(const t of both){
   B(4.36*t,s*2.46,top-.505,.311,.59,.605,alloy,.05)
   R([4.47*t,s*2.464,top-.466],[4.594*t,s*2.464,top-.466],.111,'112333',l?14:6)
  }
 }
}

export function deck(m,l,progress,bare=false){
 const width=2*m.track-m.b-.39,length=m.axles.at(-1)*2+m.D+.08
 B(0,0,1.142,length,width-.27,.537,dark,l?.134:0)
 for(const s of both){
  const y=s*(width/2-.122)
  B(0,y,1.226,length,.25,.635,white)
  for(const a of both)B(0,y,1.226+.328*a,length,.317,.056,edge)
  if(l)for(let i=0;i<8;i++){
   const a=length/8,x=a*(i-3.5)
   B(x,y,1.227,a-.044,.282,.541,paint[i%3],.016)
   if(l===2)for(const d of both)for(const t of both)
    R([x+.408*a*d,y+.13*s,1.23+.191*t],[x+.408*a*d,y+.163*s,1.23+.191*t],.025,steel,6)
  }
 }
 for(const x of m.axles){
  R([x,-m.track,m.D/2],[x,m.track,m.D/2],.19,edge,l?14:6)
  if(l)for(const s of both){
   const y=(m.track-m.b/2-.187)*s
   B(x,y,m.D/2,.631,.321,.657,steel,.087)
   for(const t of both)R([x+.547*t,y,m.D/2+.499],[x,y,m.D/2],.081,alloy,8)
  }
 }
 if(bare);
 else if(progress>=.35)wheels(m,l)
 else for(const s of both)for(const t of both){
  B(.38*s*length,.32*t*width,.48,.369,.374,.96,edge)
  B(.38*s*length,.32*t*width,.062,.608,.612,.124,safety)
 }
 B(0,0,1.604,length,width,.157,alloy)
 if(l)for(let i=0;i<12;i++){
  const x=length/12*(i-5.5)
  B(x,0,1.711,length/12-.018,width-.08,.072,paint[(i+1)%3],.025)
 }
}

export function rigging(m,l){
 const H=m.pin
 C(0,0,1.936,1.986,.541,edge,l?32:12)
 C(0,0,2.262,1.751,.286,dark,l?32:12)
 C(0,0,2.395,1.89,.156,steel,l?32:12)
 if(l)for(let j=0;j<28;j++)group([0,0,0],tau*j/28,()=>{
  B(1.938,0,2.161,.167,.126,.201,alloy)
  if(l===2)C(1.945,0,2.26,.047,.061,steel,6)
 })
 B(-.205,0,2.562,3.456,3.214,.251,white,.082)
 for(const s of both){
  B(0,.565*s,H-.261,.781,.341,1.025,edge,.047)
  R([0,.434*s,H],[0,.871*s,H],.214,alloy,l?14:6)
 }
}
export const mast=8.18,apex=-1.748
export function support(l){
 for(const s of both){
  const tip=[apex,.47*s,mast]
  for(const x of [-1.442,-.158])beam([x,1.294*s,2.663],tip,.162,.203,alloy)
  if(l)for(let j=0;j<5;j++){
   const a=mix([-1.442,1.294*s,2.663],tip,j/5)
   const b=mix([-.158,1.294*s,2.663],tip,(j+1)/5)
   beam(a,b,.068,.066,steel)
  }
  R([apex,.289*s,mast],[apex,.652*s,mast],.311,edge,l?18:8)
  R([apex,.36*s,mast],[apex,.58*s,mast],.321,dark,l?18:8)
 }
 R([apex,-.747,mast],[apex,.747,mast],.121,steel,l?12:6)
 // Pair of separately braked drums, one for the boom and one to lift.
 for(const x of [-1.354,.797]){
  R([x,-.817,3.135],[x,.817,3.135],.372,dark,l?18:8)
  for(const s of both){
   B(x,.959*s,2.957,.436,.207,.663,steel)
   R([x,.77*s,3.135],[x,1.152*s,3.135],.461,edge,l?18:8)
   R([x,1.148*s,3.135],[x,1.294*s,3.135],.251,alloy,l?16:6)
  }
  if(l)for(let j=-9;j<=9;j++)R([x,j*.079-.015,3.135],[x,j*.079+.015,3.135],.387,steel,12)
 }
}
export function crane(progress=1,l=1,m=craneSpec,reach=m.arm*cos(m.parkAngle)){
 deck(m,l,progress)
 if(progress<.5)return
 const slew=m.target?atan2(m.target.y-m.y,m.target.x-m.x)-m.yaw:0
 group([0,0,0],slew,()=>{
  rigging(m,l)
  if(progress<.66)return
  support(l)
  if(progress<.8)return
  balance(m,l)
  boom(m,l,reach)
 })
}
// Ballast can be dumped through two floor gates. The 5 x 2.5 x 2.4 m
// liner carries 30 m³ when full, and travels empty between sites.
export function balance(m,l){
 const x=-m.counter,base=2.708,top=base+m.tray/12.5
 for(const s of both){
  beam([x-1.26,1.183*s,2.491],[-.6,1.183*s,2.491],.316,.361,edge)
  R([x-1.144,1.919*s,top],[apex,.489*s,mast],l?.046:.072,steel,l?8:5)
  B(x,2.55*s,(base+top)/2,2.639,.103,top-base,alloy)
  B(x+1.30*s,0,(base+top)/2,.103,5.019,top-base,paint[s+1])
  B(x,1.246*s,base-.091,2.508,2.492,.184,dark)
  if(l){
   B(x,2.554*s,top,2.794,.207,.139,edge)
   B(x+1.303*s,0,top,.201,5.284,.146,edge)
   for(let j=-3;j<=3;j++){
    B(x+1.358*s,j*.826,base+1.206,.097,.085,2.509,steel)
    if(l===2)for(const z of [base+.117,top-.204])
     R([x+1.394*s,j*.826,z],[x+1.446*s,j*.826,z],.028,rim,6)
   }
   for(const t of both){
    beam([x,2.644*s,base+.166],[x+t*1.211,2.644*s,top-.053],.113,.097,steel)
    B(x+t*1.196,2.617*s,base+1.144,.086,.106,2.361,edge)
    if(l===2)for(const z of [base+.15,base+1.12,top-.092]){
     R([x+t*1.196,2.628*s,z],[x+t*1.196,2.711*s,z],.041,rim,6)
    }
   }
   for(const d of [-1,0,1])B(x+d*.799,2.622*s,base+.069,.755,.194,.144,steel)
   for(const t of both)R([x+t*.396,2.593*s,top-.354],[x+t*.396,2.781*s,top-.354],.049,steel,8)
   R([x-.403,2.769*s,top-.354],[x+.403,2.769*s,top-.354],.049,safety,8)
  }
 }
 if(m.ballast)B(x,0,base+m.ballast/37500,2.496,4.996,m.ballast/18750,'514f4d')
}
function boom(m,l,reach){
 const rise=sqrt(m.arm*m.arm-reach*reach),H=m.pin+rise
 const n=l?14:6
 // Triangular lattice with narrow heel and crown. All three chords
 // terminate on the end pins. One tie on each side steadies the jib.
 const at=(i,k)=>{
  const f=i/n,b=Math.min(1,i*.69,(n-i)*.69)
  const u=k===2?1.06*b:0,v=k===2?0:(1-k*2)*(.324+.268*b)
  return [f*reach-u*rise/m.arm,v,m.pin+rise*f+u*reach/m.arm]
 }
 for(let j=0;j<=n;j++)for(let k=0;k<3;k++){
  const a=at(j,k),next=(k+1)%3
  if(j<n){
   R(a,at(j+1,k),l?.074:.138,j%7===0?safety:white,l?9:5)
   if(j%2)R(a,at(j+1,next),l?.046:.091,alloy,5)
   else R(at(j,next),at(j+1,k),l?.046:.091,alloy,5)
  }
  if(j&&j<n&&(l||j%2===0))R(a,at(j,next),.048,edge,6)
  if(l&&j%2===0){
   const q=at(Math.min(n,j+.091),k),p=at(Math.max(0,j-.091),k)
   R(p,q,.095,j%4===0?edge:safety,8)
  }
 }
 for(const s of both){
  const a=[apex,.418*s,mast+.284]
  R([-1.44,.414*s,3.339],a,l?.034:.059,dark,6)
  R(a,[reach,.386*s,H+.191],l?.039:.063,steel,6)
  R([reach,.235*s,H],[reach,.503*s,H],.351,edge,l?18:8)
  R([reach,.28*s,H],[reach,.426*s,H],.362,dark,l?18:8)
  if(l){
   R([reach,.503*s,H],[reach,.553*s,H],.159,steel,12)
   beam([reach,.524*s,H-.281],[reach,.524*s,H+.25],.079,.057,safety)
  }
 }
 R([reach,-.616,H],[reach,.616,H],.103,alloy,l?12:6)
 R([.795,0,3.426],[reach,0,H+.17],l?.031:.065,edge,6)
 if(m.target?.onArm!=null&&l){
  const loom=[[.197,1.426,2.661],[.111,1.364,3.271],[0,.619,m.pin+.463]]
  for(let j=1;j<=n;j++){
   const [x,y,z]=at(j,0)
   loom.push([x,y+.087,z])
  }
  loom.push([reach,.061,H])
  cable(loom,.041,foil)
 }
 if(!m.target){
  // The inactive block is reeved up to the nose and locked.
  R([reach,0,H],[reach,0,H-1.192],.078,dark,6)
  group([reach,0,H-1.27],0,()=>block(l))
 }
}
export function block(l){
 B(0,0,0,.465,.532,.431,edge,.074)
 for(const s of both){
  B(0,.268*s,.044,.491,.083,.41,safety,l?.071:0)
  R([0,.274*s,.058],[0,.354*s,.058],.112,dark,l?12:6)
 }
 C(0,0,-.246,.106,.232,alloy,l?12:6)
 tilt([0,0,-.493],half,()=>lathe([[-.053,.108],[-.053,.204],[.053,.204],[.053,.108],[-.053,.108]],steel,l?16:8,.994,5.321))
}
// A parked head sits on four short skids. Its seven generator cassettes
// surround a screened applicator. The crane picks it up by three lugs.
export function sinterHead(l=1,m=headSpec){
 const top=m.height
 B(0,0,.347,1.629,1.465,.491,seal,l?.117:0)
 B(0,0,.674,1.731,1.557,.237,edge,l?.078:0)
 for(const s of both){
  B(0,.684*s,.081,1.742,.186,.162,steel)
  for(const t of both)B(.744*t,.695*s,.352,.116,.159,.581,alloy)
 }
 C(0,0,.991,.714,.544,dark,l?14:7)
 if(l)for(let j=0;j<7;j++)group([0,0,0],tau*j/7,()=>{
  B(.573,0,1.063,.333,.426,.557,paint[j%3],.032)
  for(let i=0;i<4;i++)B(.747,0,.896+i*.089,.043,.318,.039,edge)
  if(l===2)cable([[.668,0,1.333],[.707,0,1.387],[.415,0,1.394],[.311,0,1.265]],.025)
 })
 C(0,0,1.339,.499,.142,steel,l?16:8)
 C(0,0,1.459,.234,.196,dark,l?12:6)
 for(let i=0;i<3;i++)group([0,0,0],tau*i/3,()=>{
  B(.548,0,top-.169,.152,.133,.338,alloy,.035)
  if(l)R([.548,-.081,top-.046],[.548,.081,top-.046],.046,safety,8)
 })
}
// Blade, distributor, compaction roller and the shielded firing shoe are
// encountered in that order by each metre of a strip.
export function paver(l=1,m=paverSpec){
 deck(m,l,1)
 const W=m.swath
 B(0,0,2.202,4.776,3.169,.914,edge,l?.096:0)
 for(const s of both){
  const y=s*W*.467
  for(const t of both){
   const a=[t*2.133,t>0?1.273*s:.933*s,1.693],b=[t*4.304,y*.698,.604]
   beam(a,b,.184,.253,white)
   ram([a[0],a[1],a[2]+.503],mix(a,b,.754),l)
   if(l)R([b[0],b[1]-.191,b[2]],[b[0],b[1]+.191,b[2]],.183,steel,12)
  }
  B(0,1.692*s,2.193,4.631,.244,.988,white,.051)
  if(l)for(let i=0;i<8;i++){
   const x=(i-3.5)*.571
   B(x,1.827*s,2.198,.536,.079,.934,paint[i%3],.042)
   for(let j=0;j<4;j++)B(x,1.87*s,2.109+.128*j,.422,.047,.068,edge)
   if(l===2)for(const t of both)R([x+t*.18,1.858*s,1.863],[x+t*.18,1.917*s,1.863],.019,steel,6)
  }
 }
 // The shoes are raised to transport clearance. Their lower lips are
 // exactly 4 m wide. Two rear shield plates cover the hot edge.
 group([4.39,0,.616],half,()=>tilt([0,0,0],-.221,()=>B(0,0,0,W,.163,.883,steel)))
 B(4.296,0,.179,.237,W,.121,edge)
 R([3.868,-W/2,.481],[3.868,W/2,.481],.329,alloy,l?22:8)
 R([-3.772,-W/2,.537],[-3.772,W/2,.537],.418,steel,l?22:8)
 B(-4.614,0,.459,1.013,W,.617,dark,.058)
 B(-4.614,0,.785,.947,W-.035,.154,alloy)
 if(l)for(let j=-3;j<=3;j++){
  const y=j*W/7
  B(-4.633,y,.496,.995,.526,.507,paint[(j+4)%3],.026)
  B(-5.131,y,.516,.053,.478,.293,edge)
  B(-4.633,y,1.022,.763,.489,.34,white,.033)
  cable([[-4.644,y,1.179],[-4.379,y,1.373],[-3.619,y*.743,1.667],[-2.276,y*.73,1.844]],.052,j%2?seal:foil)
 }
 for(const x of [-1.179,1.179]){
  R([x,-1.414,3.628],[x,1.414,3.628],.716,seal,l?28:12)
  if(l)for(let j=-9;j<=9;j++)R([x,j*.126-.037,3.628],[x,j*.126+.037,3.628],.731,'454e56',18)
  for(const s of both){
   R([x,1.26*s,3.628],[x,1.415*s,3.628],.893,alloy,l?24:12)
   R([x,1.413*s,3.628],[x,1.835*s,3.628],.221,dark,l?16:6)
   for(const t of both)beam([x+.548*t,1.581*s,2.649],[x,1.581*s,3.628],.142,.146,edge)
   if(l)for(let j=0;j<8;j++){
    const a=tau*j/8
    beam([x,1.439*s,3.628],[x+.832*cos(a),1.439*s,3.628+.832*sin(a)],.061,.045,edge)
   }
  }
 }
}

const sink=m=>m.wheels?rolling(m.mass+(m.load||0)+(m.ballast||0),0,0,m).z:0
// A small-angle pendulum hangs below a fixed 25 m lattice boom. Integrate
// phase over the paid-out length analytically to first order in payout/L.
// This has no accumulated frame error when cutting to another take.
const sling=1.67
export function hoist(m,t){
 const {x,y,z}=m.target
 const reach=hypot(x-m.x,y-m.y)
 if(reach>m.arm)throw new RangeError('crane reach')
 const tip=m.z-sink(m)+m.pin+sqrt(m.arm**2-reach**2)
 const drop=tip-z
 if(drop<sling)throw new RangeError('hoist clearance')
 if(m.target.onArm!=null)return {reach,tip,drop,x,y,z}
 const w=tau/44,payout=.82,run=drop+payout*sin(w*t)
 const phase=sqrt(MOON.g/drop)*(t-payout*(1-cos(w*t))/(2*w*drop))
 const theta=.018*sin(phase),d=run*sin(theta)
 return {reach,tip,drop:run,x:x+d*(m.y-y)/reach,y:y+d*(x-m.x)/reach,z:tip-run*cos(theta)}
}

function tile({tile:width,tileDepth:h}){
 const r=width/sqrt(3)
 lathe([[0,0],[0,r-.019],[.018,r],[h-.025,r],[h-.01,r-.015],[h+.05,0]],'918879',6)
 // Three edge grabs. A short upper sling meets the closed hook.
 for(let i=0;i<3;i++)group([0,0,0],tau*(i+.5)/3,()=>{
  const a=width/2
  B(a-.104,0,-.022,.302,.156,.047,edge)
  B(a+.021,0,h-.069,.061,.146,.247,alloy)
  B(a-.041,0,h+.029,.19,.139,.064,safety)
  R([a-.066,0,h+.046],[0,0,sling-.578],.024,dark,8)
 })
 C(0,0,sling-.575,.079,.081,steel,10)
 group([0,0,sling],0,()=>block(1))
}

function binder(m,l){
 const q=hoist(m,0),head=m.target
 // Three fixed stays arrest rotation of the active tool. Its fourth
 // line brings power down from the insulated lead along the upper chord.
 sinterHead(l,head)
 const bottom=head.height-.04
 for(let j=0;j<3;j++)group([0,0,0],tau*j/3,()=>{
  R([.548,0,bottom],[.133,0,q.drop],.045,dark,6)
  if(l)R([.548,0,bottom],[.533,0,bottom+.36],.075,alloy,8)
 })
 R([0,0,q.drop-.142],[0,0,q.drop+.142],.217,steel,l?14:8)
 cable([[0,0,bottom],[-.712,-.36,bottom+.38],[-.898,-.48,q.drop*.56],[-.231,-.07,q.drop]],.048,foil)
}

function dress(geometry,m,l){
 const {dust,finish,position:p,surf,color}=geometry.attributes
 if(!m.arm){
  for(let i=0;i<p.count;i++)if(p.getZ(i)<0&&m.track&&Math.abs(Math.abs(p.getY(i))-m.track)<.47)p.setZ(i,0)
  shiftFinish(geometry,'body',m,l)
  return
 }
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const down=clamp(1-z*.57)
  const nearTyre=m.track&&Math.abs(Math.abs(y)-m.track)<.47
  if(z<0&&nearTyre)p.setZ(i,0)
  // Far truss members cover more pixels than the individual rods. Keep
  // their mean return down, and roughen highlights below pixel scale.
  if(!l&&m.arm&&z>5.4){
   surf.setXY(i,.12,.89)
   color.setXYZ(i,color.getX(i)*.35,color.getY(i)*.35,color.getZ(i)*.35)
  }
  const dirt=.02+(.33+.054*sin(15*x+19*y))*down
  dust.setX(i,dirt)
  finish.setY(i,Math.round(24+down*(nearTyre?143:59)))
 }
 weatherVertices(geometry,'heavy',null)
}
// A batch per profile and distance band. No per-frame geometry or
// material rebuild. Far machines omit grilles, thin ties and bolt heads.
function batch(root,kit,name,sites,draw){
 const poses=sites.map(m=>new T.Matrix4().makeRotationZ(m.yaw).setPosition(m.x,m.y,m.z-sink(m)))
 const levels=[],band=new Int8Array(sites.length).fill(-1)
 const hidden=new Uint8Array(sites.length),visible=[0,0,0],box=new T.Box3()
 let lens
 function model(l){
  if(!levels[l]){
   const piece=kit.mesh(()=>draw(l,sites[0]),l===2)
   dress(piece.geometry,sites[0],l)
   const a=levels[l]=new T.InstancedMesh(piece.geometry,piece.material,sites.length)
   if(sites.length>1){
    solarBox(a)
    piece.geometry.computeBoundingBox()
    // Keep every machine in both solar projections. Only the screen
    // camera can draw the shorter prefix of this instance buffer.
    let total
    a.onBeforeRender=(r,s,c)=>{total=a.count;if(lens&&c===lens)a.count=visible[l]}
    a.onAfterRender=()=>{a.count=total}
   }
   a.castShadow=a.receiveShadow=true
   a.count=0;a.name=name
   root.add(a)
  }
  return levels[l]
 }
 let first=0
 return (eye,g,start=0,lod=1,camera,volume)=>{
  lens=camera
  let changed=start!==first
  first=start
  const scale=(g.density===3?1.3:g.density===2?1:.61)/lod
  for(let i=start;i<sites.length;i++){
   const m=sites[i],d=hypot(eye.x-m.x,eye.y-m.y,eye.z-m.z)
   // The six large glass cabins straddle the approach to the stop.
   // Keep their hubs and window returns on the same cut as the
   // departing vehicle when transferring it out of this batch.
   const l=d<32*scale&&g.density>1?2:d<139*scale||g.density>1&&name==='rovers'?1:0
   if(l!==band[i]){band[i]=l;changed=true}
   const outside=camera&&sites.length>1?
    +!volume.intersectsBox(box.copy(model(l).geometry.boundingBox).applyMatrix4(poses[i]).expandByScalar(.1)):0
   if(hidden[i]!==outside){hidden[i]=outside;changed=true}
  }
  if(!changed)return
  for(const a of levels)if(a)a.count=0
  visible.fill(0)
  for(let pass=0;pass<2;pass++)for(let i=start;i<sites.length;i++)if(hidden[i]===pass){
   const o=model(band[i])
   o.setMatrixAt(o.count++,poses[i])
   if(!pass)visible[band[i]]=o.count
  }
  for(const a of levels)if(a){
   a.visible=!!a.count
   a.instanceMatrix.needsUpdate=true
   a.boundingBox=null
   if(a.visible)a.computeBoundingSphere()
  }
 }
}
function roverFleet(root,kit,plan){
 const sites=plan.rovers,m=sites[0],depth=sink(m)
 const windows=glazing(kit,sites,sink)
 const docked=batch(root,kit,'rovers',sites,(l,m)=>{
  wheels(m,l)
  cabin(l,m,depth)
 })
 const levels=[],pose=new T.Matrix4().makeRotationZ(m.yaw)
 const unit=new T.Group()
 unit.name='departingRover'
 unit.rotation.z=m.yaw
 root.add(windows,unit)
 function rollingCabin(l){
  if(levels[l])return levels[l]
  const body=kit.mesh(()=>cabin(l,m,depth),l===2)
  dress(body.geometry,m,l)
  // All six driven hubs share one tread and turn through s / radius.
  const tyre=kit.mesh(()=>stock(m.D/2.2,m.b/.8,()=>wheel(l,l===2)),l===2)
  shiftFinish(tyre.geometry,'wheel',m,l)
  for(const [x,y,z] of m.wheels){
   const spin=tyre.clone()
   spin.rotation.order='YXZ'
   spin.rotation.x=-Math.sign(y)*half
   spin.position.set(x,y,z)
   body.add(spin)
  }
  unit.add(body)
  return levels[l]=body
 }
 return (eye,frame,g,lod=1,camera,volume)=>{
  const p=roverAt(plan,(frame.elapsed??rideDuration())-rideDuration())
  unit.visible=p.s>0
  docked(eye,g,+unit.visible,lod,camera,volume)
  if(unit.position.y!==p.y){
   unit.position.set(p.x,p.y,p.z-depth)
   windows.setMatrixAt(0,pose.setPosition(unit.position))
   windows.instanceMatrix.needsUpdate=true
   windows.computeBoundingSphere()
  }
  if(!unit.visible)return
  const scale=(g.density===3?1.3:g.density===2?1:.61)/lod
  const d=hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z)
  const body=rollingCabin(d<32*scale&&g.density>1?2:g.density>1||d<139*scale?1:0)
  for(const model of levels)if(model)model.visible=model===body
  for(const hub of body.children)hub.rotation.y=2*p.s/m.D
 }
}
export function machines(plan,kit){
 const root=new T.Group(),update=[]
 root.name='machines'
 const bank=(name,p,draw)=>{if(p.length)update.push(batch(root,kit,name,p,draw))}
 bank('cranes',plan.cranes.filter(p=>!p.target),(l,m)=>crane(1,l,m))
 bank('carriers',plan.carriers,(l,m)=>carrier(1,l,m))
 bank('pavers',plan.pavers,paver)
 bank('heads',plan.heads.filter(q=>q.onArm==null),sinterHead)
 const rovers=plan.rovers.length?roverFleet(root,kit,plan):null
 const hoists=[]
 for(const m of plan.cranes)if(m.target){
  const {reach,tip}=hoist(m,0),target=m.target
  bank('cranes',[m],l=>crane(1,l,m,reach))
  if(target.onArm!=null){
   bank('heads',[target],l=>binder(m,l))
   continue
  }
  const lift=kit.mesh(()=>tile(plan.homes.find(q=>q.building)),false)
  const falls=kit.mesh(()=>{
   for(const s of both)C(0,s*.175,-.5,.042,1,steel,8)
  },false)
  falls.position.set(target.x,target.y,tip)
  lift.name='suspendedTile';falls.name='hoistLines'
  root.add(lift,falls)
  const down=new T.Vector3(0,0,-1),v=new T.Vector3()
  hoists.push(t=>{
   const q=hoist(m,t)
   lift.position.set(q.x,q.y,q.z)
   v.copy(lift.position).sub(falls.position).normalize()
   falls.quaternion.setFromUnitVectors(down,v)
   falls.scale.z=q.drop-sling
   lift.quaternion.copy(falls.quaternion)
  })
 }
 const matrix=new T.Matrix4(),volume=new T.Frustum()
 return {root,update(eye,frame,g,lod=1,camera){
  if(camera){
   camera.updateMatrixWorld()
   // Allow for subpixel changes in the film projection.
   matrix.copy(camera.projectionMatrix)
   matrix.elements[0]*=.98;matrix.elements[5]*=.98
   volume.setFromProjectionMatrix(matrix.multiply(camera.matrixWorldInverse))
  }
  for(const apply of update)apply(eye,g,0,lod,camera,volume)
  rovers?.(eye,frame,g,lod,camera,volume)
  for(const apply of hoists)apply(frame.time)
 }}
}
