// The paver, after slipform pavers and cold milling machines: a clean cased
// body on a dark frame, one tall reel for its power lead, a grader blade
// with a roller ahead and a microwave shoe behind. +X forward, Z up. SI.
import {box as B,cyl as C,rod as R,group,tilt} from './mesh.mjs'
import {plate,soft,round,slot,lay,at,pipe,hose,studs,flank,end,profile,figures,stripes} from './forge.mjs'
import {amber,coal,red,white,turned,worn,lead,film,both,PI,cos,sin,spin,hoop,lamp,aerial,beacon,ladder,louvres,guard,station} from './rig-parts.mjs'
import {PAVER as m} from './heavy-spec.mjs'

const W=m.swath
// Centre of the reel. A single row of 60 mm lead in eight spiral stacks.
export const spool=[-1.28,0,3.2],flangeR=1.27
export function chassis(l,stands=false){
 const fine=l===2,n=fine?24:l?12:6
 profile(0,()=>plate(soft([[-3.2,1.0],[-2.75,.74],[2.75,.74],[3.2,1.0],[3.2,1.5],[-3.2,1.5]],.07,fine?3:1),2.3,coal,{bev:fine?.03:0}))
 for(const s of both){
  profile(s*1.27,()=>plate(soft([[-3.3,1.06],[-2.85,.82],[2.85,.82],[3.3,1.06],[3.3,1.5],[-3.3,1.5]],.06,fine?3:1),.12,amber,{bev:fine?.014:0,
   holes:l?[-1.2,1.2].flatMap(x=>[slot(x-.3,1.16,.42,.26,.1,3),slot(x+.3,1.16,.42,.26,.1,3)]):[]}))
  for(const x of m.axles){
   lay([x,s*1.45,m.D/2],'y',()=>{C(0,0,0,.24,.34,coal,n,fine?.02:0);C(0,0,s*-.06,.31,.06,turned,n)
    if(fine&&s>0)at([0,0,-.03],()=>studs(12,.27,0,.02,coal))})
   if(l)for(const t of both)profile(s*1.36,()=>plate(soft([[x+t*.52,1.42],[x+t*.3,1.42],[x+t*.08,1.1],[x+t*.24,.94]],.05,2),.05,coal))
   guard([x,m.D/2],1.0,1.5,2.42,s,l,-.95,.95)
  }
 }
 if(stands)for(const s of both)for(const t of both){B(2.6*s,.95*t,.37,.37,.37,.74,worn);B(2.6*s,.95*t,.06,.61,.61,.12,amber)}
}
export function body(l){
 const fine=l===2,n=fine?24:l?12:6
 chassis(l)
 // Front hood over the blade drives, sloped so that the stand sees down.
 profile(0,()=>plate(soft([[.86,1.52],[3.1,1.52],[3.1,1.72],[2.72,2.05],[.86,2.05]],.06,fine?4:1),2.76,white,{bev:fine?.03:0}))
 // Case of the seven microwave sources, across the full width.
 profile(0,()=>plate(soft([[-.12,1.52],[.86,1.52],[.86,3.32],[.74,3.46],[.0,3.46],[-.12,3.32]],.06,fine?4:1),2.9,white,{bev:fine?.03:0}))
 // Cradle deck under the reel.
 profile(0,()=>plate(soft([[-3.1,1.52],[-.12,1.52],[-.12,1.9],[-2.9,1.9],[-3.1,1.76]],.05,fine?3:1),2.76,white,{bev:fine?.025:0}))
 for(const s of both){
  // Stripe along the body, doors and the unit number.
  profile(s*1.384,()=>plate([[-2.95,1.6],[3.06,1.6],[3.06,1.7],[-2.95,1.7]],.008,amber))
  if(l){
   flank([.37,s*1.452,2.55],s,()=>{
    for(const u of both)at([u*.23,0,.004],()=>{plate(slot(0,0,.42,1.42,.05,3),.014,white,{bev:fine?.004:0})
     if(!fine)return
     B(-u*.16,-.1,.014,.025,.14,.02,coal,.008);for(let j=0;j<9;j++)B(0,-.6+.045*j,.01,.28,.014,.012,coal);for(const v of both)B(u*.18,v*.5,.012,.03,.1,.02,coal,.006)})
    at([0,.42,.0125],()=>figures(s>0?'PV4':'PV4',.2,coal))
    at([0,.12,.0125],()=>{plate(slot(0,0,.56,.13,.015,2),.004,amber);if(fine)figures('120KW',.07,coal)})
   })
   flank([1.9,s*1.384,1.86],s,()=>{plate(slot(0,0,1.3,.24,.04,2),.012,white);if(fine)for(let j=0;j<5;j++)B(0,-.075+.037*j,.01,1.1,.012,.012,coal)})
   flank([-1.7,s*1.39,1.78],s,()=>stripes(2.3,.11,amber,.22))
  }
  // Pillow blocks and A frames of the reel.
  for(const t of both)profile(s*.62,()=>plate(soft([[spool[0]+t*.95,1.88],[spool[0]+t*.7,1.88],[spool[0]+t*.02,3.02],[spool[0],3.36],[spool[0]+t*.17,3.34]],.03,1),.08,coal))
  lay([spool[0],s*.62,spool[2]],'y',()=>{C(0,0,0,.2,.16,white,n,fine?.02:0);C(0,0,s*.1,.11,.06,turned,n)})
  // Lift arm brackets, fore and aft.
  for(const [x,y] of [[2.133,1.273],[-2.133,.933]])if(l)for(const t of both)profile(s*(y+t*.13),()=>plate(soft([[x-.24,1.4],[x+.24,1.4],[x+.16,2.32],[x-.16,2.32]],.1,fine?4:2),.05,coal,{bev:fine?.01:0}))
 }
 // Reel drive, slip ring and the arm that lays the lead behind the machine.
 lay([spool[0],-.92,spool[2]],'y',()=>{C(0,0,0,.24,.34,coal,n,fine?.02:0);C(0,0,-.24,.17,.18,white,n,fine?.02:0)})
 pipe([[spool[0]-.2,.95,3.0],[-2.2,1.35,3.05],[-2.55,1.62,2.75]],.06,amber,.4,n)
 lay([-2.55,1.66,2.62],'x',()=>{hoop(-.05,.05,.2,.05,red,fine?28:10);for(const s of both)C(s*.09,0,0,.035,.12,turned,8)})
 R([-2.2,1.35,3.05],[-2.2,1.2,1.9],.05,amber,n)
 // Waveguides leave the case at the top and run down to the stern.
 for(let j=-3;j<=3;j++){
  const y=j*.4
  if(Math.abs(j)<2)continue
  pipe([[-.1,y,3.1],[-.32,y,3.1],[-.36,y*1.04,2.1],[-2.95,y*1.04,2.02],[-3.15,y*1.04,1.9]],.055,film,.16,fine?8:5,fine?4:1)
 }
 at([.37,0,3.475],()=>louvres(.62,2.5,8,l))
 at([1.62,0,2.07],()=>station(l,{w:1.9,d:1.3}))
 if(!l)return
 for(const s of both){
  ladder([[1.0,s*2.62,.45],[1.0,s*2.5,1.6],[1.0,s*1.5,2.12]],.5,l,amber)
  for(const t of both)group([0,0,0],t>0?0:PI,()=>lamp([t>0?3.16:3.18,t*s*1.05,1.62],l,.09))
  end([3.22,s*.6,1.28],1,()=>{plate(slot(0,0,1.1,.28,.04,2),.05,amber,{bev:fine?.01:0});at([0,0,.027],()=>stripes(1.06,.26,coal,.24))})
  if(fine){hose([[2.2,s*.9,1.9],[2.5,s*1.02,2.12],[2.6,s*1.2,1.9],[2.3,s*1.25,1.75]],.022,lead,7);hose([[-2.3,s*.6,1.95],[-2.5,s*.7,2.15],[-2.6,s*.85,1.95],[-2.3,s*.92,1.72]],.022,lead,7)}
 }
 beacon([.4,1.3,3.47],l);aerial([.05,-1.3,3.44],.75,l)
 C(m.cab[0]-.12,m.cab[1],m.cab[2]-.75,.05,.95,coal,n)
}
// One spiral stack per layer. Local axis y.
export function reel(l){
 const fine=l===2,n=fine?48:l?24:12
 lay([0,0,0],'y',()=>{
  C(0,0,0,.55,.52,coal,n);C(0,0,0,1.1,.47,lead,n)
  if(fine)for(let k=0;k<8;k++)hoop(-.23+.058*k,-.186+.058*k,1.125,.05,lead,44)
  for(const s of both){
   const f=()=>{
    hoop(.255,.31,flangeR,.07,amber,n,fine?.01:0)
    if(l)hoop(.26,.3,.9,.05,amber,n)
    spin(fine?12:l?8:6,()=>{B((flangeR+.22)/2,0,.285,flangeR-.22,.055,.045,amber);if(fine)B(.42,0,.31,.24,.1,.02,amber,.03)})
    C(0,0,.3,.27,.08,amber,n,fine?.015:0);C(0,0,.36,.16,.1,coal,n)
    if(fine)studs(10,.22,.34,.022,turned)
   }
   s>0?f():tilt([0,0,0],PI,f)
  }
 })
}
// Mouldboard. The origin is that of its lift arms.
export function blade(l){
 const fine=l===2,n=fine?14:l?7:3,H=W/2
 const curve=Array.from({length:n+1},(_,i)=>{const q=-.78+1.45*i/n;return [.62-.66*cos(q),.02+.66*sin(q)]})
 profile(0,()=>plate([...curve,...curve.map(([x,z])=>[x-.045,z]).reverse()],W-.02,amber))
 // Bolted cutting edge that wears, and side plates that hold the windrow.
 profile(0,()=>plate([[.12,-.505],[.19,-.505],[.165,-.33],[.12,-.33]],W,turned))
 for(const s of both)profile(s*(H+.01),()=>plate(soft([[-.16,-.45],[.36,-.45],[.42,-.36],[.3,.1],[.12,.46],[-.12,.46]],.06,fine?4:1),.035,white,{bev:fine?.007:0}))
 // Torque tube, ribs and lugs behind.
 R([-.12,-H+.04,.14],[-.12,H-.04,.14],.085,coal,fine?20:8);R([-.1,-H+.04,-.26],[-.1,H-.04,-.26],.06,coal,fine?16:6)
 if(l)for(let j=-3;j<=3;j++)profile(j*.6,()=>plate(soft([[-.24,-.36],[.07,-.43],[-.06,-.18],[-.08,.05],[-.05,.27],[.04,.44],[-.2,.3]],.03,2),.045,coal))
 for(const s of both)for(const t of both)profile(s*1.3+t*.12,()=>plate(soft([[-.42,-.13],[-.1,-.2],[-.1,.2],[-.42,.13]],.1,fine?4:2),.05,coal))
 for(const s of both)lay([-.27,s*1.3,0],'y',()=>C(0,0,0,.075,.4,turned,fine?18:8))
 // Vibrating roller that closes the graded bed.
 lay([-.522,0,-.135],'y',()=>{C(0,0,0,.329,W-.1,worn,fine?44:l?22:10,fine?.015:0);for(const s of both){C(0,0,s*(H-.02),.2,.06,coal,fine?24:8);C(0,0,s*(H+.03),.09,.06,red,fine?16:6)}})
 for(const s of both)profile(s*(H+.02),()=>plate(soft([[-.62,-.2],[-.45,-.22],[-.06,.02],[-.08,.2],[-.24,.2]],.06,fine?3:1),.04,coal))
 if(l){
  if(fine)for(let j=0;j<16;j++)R([.16,(j-7.5)*.25,-.42],[.195,(j-7.5)*.25,-.42],.022,coal,6)
  for(const s of both)flank([.12,s*(H+.03),-.02],s,()=>stripes(.4,.14,amber,.16))}
}
// Seven applicators in a row under one frame, with a smooth roller ahead.
export function shoe(l){
 const fine=l===2,n=fine?24:l?12:6,H=W/2
 lay([.842,0,.078],'y',()=>{C(0,0,0,.418,W-.06,worn,fine?52:l?26:10,fine?.015:0);for(const s of both){C(0,0,s*(H-.01),.26,.05,coal,n);C(0,0,s*(H+.03),.1,.06,red,n)}})
 // Choke: hanging strips of steel close the gap to the ground all round.
 B(0,0,-.13,1.0,W-.04,.356,coal,l?.04:0)
 if(fine)for(let j=0;j<40;j++)for(const s of both)B(s*.507,(j-19.5)*.1,-.17,.014,.085,.26,worn)
 profile(0,()=>plate(soft([[-.56,.02],[.52,.02],[.52,.2],[.4,.36],[-.46,.36],[-.56,.2]],.04,fine?3:1),W-.02,white,{bev:fine?.02:0}))
 for(const s of both){
  profile(s*(H-.0),()=>plate(soft([[-.6,-.26],[.56,-.26],[.98,.02],[.98,.18],[.56,.4],[-.5,.4],[-.6,.28]],.06,fine?3:1),.05,amber,{bev:fine?.008:0}))
  profile(s*1.3,()=>plate(soft([[-.3,.34],[1.0,.3],[1.0,.52],[.3,.66],[-.2,.6]],.06,fine?3:1),.14,amber,{bev:fine?.012:0}))
  lay([.9,s*1.3,.42],'y',()=>C(0,0,0,.075,.34,turned,n))
  if(l)flank([0,s*(H+.03),.12],s,()=>stripes(.8,.16,coal,.2))
 }
 if(!l)return
 for(let j=-3;j<=3;j++){
  const y=j*W/7
  // Source with its cooling collar, launcher and flexible guide.
  group([0,0,0],0,()=>{
   C(-.02,y,.42,.17,.12,turned,n);C(-.02,y,.55,.13,.16,film,n,fine?.012:0)
   if(fine){for(let k=0;k<4;k++)at([-.02,y,0],()=>hoop(.49+.04*k,.505+.04*k,.17,.05,coal,22));at([-.02,y,.48],()=>studs(8,.15,0,.016,coal))}
   C(-.02,y,.67,.075,.1,coal,n)
   if(fine)B(-.36,y,.39,.12,.34,.06,coal,.02)
  })
 }
 pipe([[-.42,-H+.2,.46],[-.42,H-.2,.46]],.035,coal,.1,n)
 for(const s of both)lamp([-.62,0,0].map((v,i)=>i===1?s*1.7:i===2?.3:.4),l,.05)
}
// Pressed arm between a tool and the frame, L long along local z.
export function liftArm(L,l){
 B(0,0,L/2,.2,.13,L,amber)
 if(l)for(const s of both)B(s*.1,0,L/2,.03,.17,L,amber)
}
// Flexible waveguide number j. The two maps place points of the shoe and
// of the body, so the guide bends with the shoe.
export function guide(j,l,shoe,frame){
 const y=j*W/7
 hose([...[[-.02,y,.7],[.05,y,.93],[.35,y*.95,1.08]].map(shoe),...[[-3.45,y*.8,1.72],[-3.02,y*.74,1.74],[-2.8,y*.74,1.72]].map(frame)],.05,j%2?lead:film,l===2?10:5,l===2?5:2)
}
