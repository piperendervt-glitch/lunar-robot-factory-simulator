// The 22 t excavator, after NASA's RASSOR and IPEx: one arm at each end
// carries two half drums that dig towards each other, so the machine needs
// little weight of its own. +X forward, +Y port, Z up. SI.
import {box as B,cyl as C,rod as R,group,tilt,lathe,sheet,loft,facets} from './mesh.mjs'
import {plate,soft,round,slot,lay,at,pipe,hose,studs,flank,end,profile,figures,stripes,railing} from './forge.mjs'
import {amber,coal,red,white,turned,worn,shell,lead,glass,both,tau,PI,cos,sin,min,max,spin,hoop,lamp,head,aerial,beacon,ladder,louvres} from './rig-parts.mjs'
export {wheel,sleeve,plunger} from './rig-parts.mjs'

// Pin of the arm and of its two rams. Heights of the last two are above it.
export const pivot=[1.65,0,2.52],reach=2.45,drop=1.60
export const eye=[.72,.42,.521],lug=[1.094,.42,.478]
// Eight rings of three scoops. Rows of one half wind towards the middle, so
// that a scoop meets the ground every fifteen degrees.
export const half=[.17,1.755],scoops=both.flatMap(s=>[0,1,2,3].map(k=>({
 z:s*(half[0]+(half[1]-half[0])*(k+.5)/4),turn:tau/3*((k*2+(s<0?1:0))%8)/8,s,k})))
const width=(half[1]-half[0])/4,skin=.785

export function drum(l){
 const fine=l===2,n=fine?56:l?24:10
 if(!l){for(const s of both)C(0,0,s*(half[0]+half[1])/2,.87,half[1]-half[0],worn,n);return}
 for(const s of both){
  // The outer end is let in behind its cheek.
  const [a,b]=[s*half[0],s*(half[1]-.13)].sort((p,q)=>p-q)
  lathe([[a,0],[a,skin],[b,skin],[b,0]],shell,n);C(0,0,s*(half[1]-.128),.78,.01,coal,n)
  hoop(min(s*(half[1]-.14),s*half[1]),max(s*(half[1]-.14),s*half[1]),skin,.02,shell,n)
  for(let k=0;k<=4;k++){
   const z=s*(half[0]+width*k)
   hoop(z-.011,z+.011,k===0||k===4?.868:.85,.08,worn,n)
  }
  // Outer cheek: a cut plate over dark mesh, bolted to the hub.
  const swirl=i=>{
   const p=[],q=[],a=tau*i/5
   for(let j=0;j<=7;j++){const t=j/7,r=.3+.47*t;p.push([r,a+.95*t]);q.push([r,a+.95*t+.62*sin(PI*min(1,.16+.84*t))*(.55+.35*t)+.08])}
   return [...p,...q.reverse()].map(([r,b])=>[r*cos(b),r*sin(b)])
  }
  at([0,0,s*(half[1]+.012)],()=>plate(round(0,0,.868,n),.022,worn,{holes:Array.from({length:5},(_,i)=>swirl(i)),bev:fine?.004:0}))
  if(fine){
   // The mesh behind it keeps stones out of the reaction bearing.
   for(let j=-8;j<=8;j++){const u=j*.09,v=Math.sqrt(max(0,.76**2-u*u));for(const t of both)B(t>0?u:0,t>0?0:u,s*(half[1]-.02),t>0?.012:2*v,t>0?2*v:.012,.006,coal)}
  }
  at([0,0,s*half[1]],()=>{const f=()=>{
    C(0,0,.05,.25,.07,coal,fine?36:14,fine?.012:0);C(0,0,.1,.15,.05,red,fine?28:12,fine?.012:0)
    if(fine){studs(10,.205,.085,.022,turned);studs(5,.1,.125,.02,turned);C(0,0,.135,.04,.03,turned,12)}
   };s>0?f():tilt([0,0,0],PI,f)})
  // Inner cheek with ribs down to the neck of the drive.
  spin(fine?10:6,()=>B(.5,0,s*(half[0]-.012),.5,.035,.05,worn))
  hoop(min(s*half[0],s*(half[0]-.05)),max(s*half[0],s*(half[0]-.05)),.29,.1,coal,fine?36:14)
 }
 for(const {z,turn} of scoops)for(let i=0;i<3;i++)group([0,0,z],turn+tau*i/3,()=>scoop(l))
}
// One scoop. Its plate lifts off the shell over a sixth of a turn and ends
// in a toothed lip at angle zero, with the mouth open ahead of it.
const lift=1.05,crown=.912
function scoop(l){
 const fine=l===2,n=fine?9:3,w=width-.03
 const ramp=j=>{const t=j/n,a=-lift*(1-t),r=skin+.006+(crown-skin-.006)*t*t*(3-2*t);return [r*cos(a),r*sin(a),r,a]}
 sheet(Array.from({length:n+1},(_,j)=>{const [x,y]=ramp(j);return both.map(s=>[x,y,s*w/2])}),worn)
 if(!l)return
 for(const s of both){
  const side=Array.from({length:n+1},(_,j)=>{const [x,y,,a]=ramp(j);return [[(skin-.004)*cos(a),(skin-.004)*sin(a),s*w/2],[x,y,s*w/2]]})
  sheet(side,worn)
 }
 // Dark throat a little behind the lip.
 facets([[[skin-.01,-.05,-w/2],[skin-.01,-.05,w/2],[crown-.012,-.05,w/2],[crown-.012,-.05,-w/2]].map(p=>p)],coal)
 B(crown-.006,.012,0,.016,.07,w,turned)
 if(!fine){B(crown,.055,0,.02,.05,w*.8,turned);return}
 for(let j=0;j<5;j++){
  const z=w*((j+.5)/5-.5)
  // Bolted tooth: a wedge that wears towards its root.
  loft([[-.026,.03],[.026,.03]].map(([d])=>[[crown-.016,.02,z+d],[crown+.008,.02,z+d],[crown+.006,.085,z+d*.7],[crown-.006,.09,z+d*.7]]),turned)
 }
 for(let j=0;j<4;j++)R([crown-.02,-.035,w*((j+.5)/4-.5)],[crown+.012,-.035,w*((j+.5)/4-.5)],.012,coal,6)
 for(const s of both)B(crown-.055,-.012,s*(w/2-.004),.1,.05,.012,worn)
}

// ---- arm ----------------------------------------------------------------
// Swan neck between the pin and the drive of the drums, box section.
const bend=[[-.3,-.12,.12],[-.16,-.29,.12],[.12,-.29,.12],[.55,-.1,.3],[1.2,-.08,.4],[1.62,-.42,.3],[2.12,-1.6,.12],[2.24,-1.9,.14],[2.62,-1.94,.16],[2.78,-1.62,.14],[2.56,-1.12,.3],[1.98,-.08,.45],[1.3,.33,.4],[.55,.31,.3],[.12,.3,.12],[-.2,.24,.12]]
const neck=soft(bend,.1,4),plain=soft(bend.filter((_,i)=>i%2===0||i===5),0)
export function arm(l){
 const fine=l===2,n=fine?32:l?16:8
 const holes=l?[slot(.62,.11,.36,.17,.08,4),slot(1.12,.13,.3,.17,.08,4),soft([[1.52,-.02],[1.78,-.14],[1.98,-.52],[1.86,-.6],[1.62,-.24]],.06,3),soft([[2.02,-.74],[2.18,-.78],[2.34,-1.18],[2.24,-1.24]],.05,3)]:[]
 if(!l)profile(0,()=>plate(plain.map(p=>p.slice(0,2)),.25,amber))
 else for(const s of both)profile(s*.115,()=>plate(neck,.026,amber,{holes,bev:fine?.007:0}))
 // Dark web between the two cheeks, seen through the windows.
 if(l)profile(0,()=>plate(neck.map(([x,z])=>[x*.985+.012,z*.96-.02]),.2,coal))
 // Pin with wide journals, clamped by split caps.
 lay([0,0,0],'y',()=>{
  C(0,0,0,.2,1.36,coal,n)
  for(const s of both){
   C(0,0,s*.44,.275,.22,white,n,fine?.02:0);C(0,0,s*.6,.235,.1,'454e56',n,fine?.015:0);C(0,0,s*.685,.15,.05,turned,n,fine?.012:0)
   if(fine)at([0,0,s*.7],()=>studs(6,.1,s>0?.01:-.022,.024,coal))
  }
 })
 // Yoke for the pair of rams, on gussets that stand on the neck.
 for(const s of both)profile(s*.17,()=>plate(soft([[.72,.2],[1.5,.12],[1.24,.52],[lug[0]+.1,lug[2]+.13],[lug[0]-.1,lug[2]+.13],[.95,.42]],.05,3),.034,amber,{bev:fine?.007:0,holes:l?[round(lug[0]+.02,.27,.065,fine?18:8)]:[]}))
 lay([lug[0],0,lug[2]],'y',()=>{C(0,0,0,.1,1.02,coal,n);for(const s of both){C(0,0,s*.27,.135,.06,turned,n,fine?.01:0);C(0,0,s*.515,.1,.03,turned,n)}})
 // Reduction gear between the half drums. Its motors lie along the neck.
 lay([reach,0,-drop],'y',()=>{
  C(0,0,0,.36,.27,coal,fine?44:n,fine?.02:0)
  for(const s of both)C(0,0,s*.15,.285,.05,'454e56',n)
  if(fine)for(const s of both)spin(16,()=>C(.325,0,s*.137,.017,.02,turned,6))
 })
 if(!l)return
 for(const s of both){
  // Motor pods outside the cheeks, with a guard over the terminal box.
  const a=[1.93,s*.2,-.3],b=[2.2,s*.2,-.97]
  R(a,b,.085,'454e56',n);R(a,a.map((v,i)=>v+(b[i]-v)*.14),.098,coal,n);R(a.map((v,i)=>v+(b[i]-v)*.86),b.map((v,i)=>v+(v-a[i])*.06),.1,coal,n)
  if(!fine)continue
  for(let j=0;j<8;j++){const t=.2+.075*j;R(a.map((v,i)=>v+(b[i]-v)*t),a.map((v,i)=>v+(b[i]-v)*(t+.02)),.1,coal,20)}
  hose([[.1,s*.2,.36],[.4,s*.17,.37],[.75,s*.12,.39],[1.28,s*.1,.4],[1.72,s*.12,.17],[1.88,s*.2,-.1],[1.93,s*.24,-.28]],.021,lead,8)
  hose([[.1,s*.26,.33],[.4,s*.21,.35],[.75,s*.07,.385],[1.28,s*.045,.395],[1.76,s*.05,.13],[2.12,s*.05,-.32],[2.42,s*.05,-.92],[2.52,s*.08,-1.24]],.017,lead,7)
  for(const [x,z] of [[.75,.355],[1.28,.352],[1.72,.12],[2.1,-.32]])B(x,s*.09,z+.03,.05,.1,.035,turned,.01)
 }
 if(fine){
  // Row of weld studs and the plate with the lifting limits.
  for(const s of both)for(const [x,z] of [[.36,.24],[.36,-.1],[1.36,.24],[1.4,-.03],[2.36,-1.42],[2.2,-1.5]])lay([x,s*.13,z],'y',()=>C(0,0,0,.016,.02,turned,6))
 }
 for(const s of both)flank([1.5,s*.1285,.2],s,()=>{if(fine)figures('MAX 6T',.055,coal)})
}
// Load inside the two half drums. A segment holds the mass at rest, behind
// the mesh of the outer cheek.
export function fill(kg,l,rho){
 const r=skin-.01,L=half[1]-half[0]-.07,area=kg/(2*rho*2*L)
 let a=0,b=PI
 for(let i=0;i<16;i++){const m=.5*(a+b);if(r*r*(m-.5*sin(2*m))<area)a=m;else b=m}
 const n=l===2?34:12
 for(const s of both)loft([half[1]-.06,half[0]+.01].map(v=>s*v).sort((p,q)=>q-p).map(y=>Array.from({length:n+1},(_,j)=>{
  const u=a*(2*j/n-1);return [r*sin(u),y,-r*cos(u)]
 })),worn)
}
// Soil held in one mouth, in the frame of its scoop.
export function mouth(l){
 const n=l===2?10:3,w=width-.05
 sheet([-.045,.0,.06].map((y,i)=>Array.from({length:n+1},(_,j)=>{
  const t=j/n,taper=min(1,5*min(t,1-t)),pile=taper*(.62+.3*sin(5.1*j)+.1*cos(11*j))
  return [i===1?skin+.03+.075*pile:i===2?skin+.006+.05*pile:skin+.02,y+.03*sin(7*j+i),w*(.5-t)]
 })),worn)
}

// ---- running gear ---------------------------------------------------------
export function chassis(l){
 const fine=l===2,n=fine?24:l?12:6
 // Belly tank of plate between the axles, sloped at both ends.
 profile(0,()=>plate(soft([[-2.36,1.0],[-2.05,.62],[2.05,.62],[2.36,1.0],[2.36,1.42],[-2.36,1.42]],.06,2),2.1,coal,{bev:fine?.03:0}))
 for(const s of both){
  profile(s*1.13,()=>plate(soft([[-2.42,1.02],[-2.1,.78],[2.1,.78],[2.42,1.02],[2.42,1.44],[-2.42,1.44]],.05,2),.1,white,{bev:fine?.014:0,
   holes:l?[-1.05,-.62,.62,1.05].map(x=>slot(x,1.12,.28,.3,.09,3)):[]}))
  // Axle: trumpet on a sprung swing link, brake disc against the wheel.
  for(const t of both){
   lay([1.65*t,0,1.1],'y',()=>at([0,0,0],()=>{
    const f=()=>{lathe([[1.05,.31],[1.12,.31],[1.2,.24],[1.42,.2],[1.44,.33],[1.47,.33],[1.47,.12],[1.6,.12],[1.6,0]],'454e56',n)
     if(fine)studs(12,.27,1.12,.022,turned)}
    s>0?f():tilt([0,0,0],PI,f)
   }))
   if(!l)continue
   profile(s*1.27,()=>plate(soft([[1.65*t-.2,.98],[1.65*t+.02,.9],[1.65*t+.2,1.0],[1.65*t+.16,1.3],[.72*t+.1,1.36],[.72*t-.1,1.24]].map(p=>p),.07,3),.07,amber,{bev:fine?.012:0}))
   lay([.72*t,s*1.27,1.3],'y',()=>C(0,0,0,.09,.16,turned,n))
   if(fine)hose([[1.2*t,s*1.19,1.4],[1.36*t,s*1.3,1.44],[1.5*t,s*1.4,1.35],[1.56*t,s*1.42,1.18]],.018,lead,7)
  }
 }
 // End beams carry the shackles, the marker bars and two low lamps.
 for(const s of both){
  end([2.44*s,0,1.16],s,()=>{
   plate(soft([[-1.18,-.17],[1.18,-.17],[1.18,.2],[-1.18,.2]],.05,2),.09,amber,{bev:fine?.012:0})
   if(l)for(const t of both)at([t*.8,.015,.046],()=>stripes(.62,.22,coal,.2))
   if(fine)for(const t of both)for(const y of [-.12,.15])at([t*1.12,y,.045],()=>C(0,0,.008,.02,.016,turned,6))
  })
  if(!l)continue
  for(const t of both){
   lay([2.52*s,t*.36,1.06],'y',()=>{hoop(-.03,.03,.09,.035,red,fine?20:10);C(0,0,0,.03,.12,turned,8)})
   B(2.48*s,t*.36,1.1,.08,.16,.12,coal,.02)
  }
 }
}

// ---- superstructure --------------------------------------------------------
const deckZ=2.36
export function upper(l){
 const fine=l===2,n=fine?24:l?12:6
 // Open bin for soil as extra weight, 4.30 by 2.24 m inside.
 B(0,0,1.48,4.42,2.36,.1,coal)
 for(const s of both){
  B(0,s*1.145,1.83,4.4,.05,.64,white);B(s*2.175,0,1.83,.05,2.34,.64,white)
  if(l){
   for(let j=0;j<9;j++)B((j-4)*.52,s*1.188,1.82,.09,.05,.56,white,.02)
   for(let j=0;j<5;j++)B(s*2.218,(j-2)*.5,1.82,.05,.09,.56,white,.02)
  }
  pipe([[-2.2,s*1.17,2.165],[2.2,s*1.17,2.165]],.045,coal,.1,n);pipe([[s*2.2,-1.17,2.165],[s*2.2,1.17,2.165]],.045,coal,.1,n)
 }
 // Unit number on the end walls, clear of the arm.
 if(l)for(const s of both)for(const t of both)end([s*2.247,t*.75,1.83],s,()=>{
  B(0,0,-.006,.72,.36,.012,white,.05);figures('22',.24,coal)
  if(fine)for(const u of both)for(const v of both)C(u*.31,v*.13,.004,.012,.01,turned,6)
 })
 for(const s of both){
  // Bridge under each arm: beam across the bin on two A frames.
  B(1.65*s,0,2.24,.34,2.5,.16,coal,.03,fine?.02:0)
  for(const t of both){
   end([1.65*s,0,0],1,()=>plate(soft([[t*1.2,1.4],[t*1.32,1.4],[t*1.32,2.2],[t*.75,2.32],[t*.75,2.2],[t*1.2,2.12]],.04,2),.2,coal))
   profile(t*.315,()=>plate(soft([[1.65*s-.34,2.3],[1.65*s+.34,2.3],[1.65*s+.24,2.62],[1.65*s+.12,2.8],[1.65*s-.12,2.8],[1.65*s-.24,2.62]],.09,3),.07,white,{bev:fine?.012:0}))
   if(fine)lay([1.65*s,t*.355,2.52],'y',()=>{const f=()=>studs(8,.235,0,.02,turned);t>0?f():tilt([0,0,0],PI,f)})
  }
  // Mudguards. Fines thrown by a bare wheel reach five metres on the Moon.
  for(const t of both){
   // Angles from the vertical, positive to the end with the drum.
   const x0=1.65*s,r=1.235,a0=-PI/2+.3,sweep=PI-.72,flat=[[1.41,r-.012],[1.41,r],[2.215,r],[2.25,r-.03],[2.25,r-.085],[2.238,r-.085],[2.238,r-.036],[2.21,r-.012]]
   lay([x0,0,1.13],'y',()=>lathe((t>0?flat:flat.map(([y,q])=>[-y,q]).reverse()).concat([(t>0?flat:flat.map(([y,q])=>[-y,q]).reverse())[0]]),white,fine?26:l?10:5,s>0?a0:-a0-sweep,sweep))
   if(l)for(const a of [-.85,.75]){const x=x0+s*r*sin(a),z=1.13+r*cos(a);R([x,t*1.16,z-.12],[x,t*1.75,z-.03],.03,coal,n)
    if(fine)B(x,t*1.6,z-.02,.09,.5,.02,coal,.02)}
  }
 }
 // Side decks of open grating, with rails at the height of a hand.
 for(const t of both){
  const y0=1.22,y1=2.2,x=1.28
  B(0,t*(y0+y1)/2,deckZ-.02,2*x,y1-y0,.03,'454e56')
  if(fine){for(let j=0;j<22;j++)B(-x+.06+j*.1175,t*(y0+y1)/2,deckZ+.003,.02,y1-y0-.06,.024,worn);for(let j=0;j<5;j++)B(0,t*(y0+.14+j*.17),deckZ+.004,2*x-.05,.012,.022,worn)}
  for(const s of both){B(s*x,t*(y0+y1)/2,deckZ,.05,y1-y0,.11,amber);R([s*.9,t*1.2,2.02],[s*1.1,t*1.9,deckZ-.03],.035,coal,n)}
  B(-.0,t*y1,deckZ,2*x,.05,.11,amber)
  for(const s of both)railing([[s*.42,t*y1,deckZ],[s*x,t*y1,deckZ],[s*x,t*(y0+.12),deckZ]],amber,l,.95,.9)
  ladder([[0,t*2.33,.38],[0,t*2.24,deckZ+.02],[0,t*2.2,deckZ+.95]],.52,l,amber)
 }
 house(l)
}
// Batteries, drives and radio in one insulated house between the arms.
function house(l){
 const fine=l===2,n=fine?24:l?12:6
 const outline=soft([[-.56,2.32],[.56,2.32],[.6,2.5],[.6,2.86],[.46,3.02],[-.46,3.02],[-.6,2.86],[-.6,2.5]],.05,3)
 profile(0,()=>plate(outline,1.9,white,{bev:fine?.03:0}))
 B(0,0,2.3,1.3,1.6,.1,coal)
 for(const s of both){
  // Eyes of the two rams on the ends of the house.
  for(const t of both)profile(t*eye[1]-.085,()=>plate(soft([[s*.56,2.72],[s*.6,2.72],[s*.83,2.94],[s*.83,3.12],[s*.62,3.14],[s*.5,3.0]],.05,3),.03,coal))
  for(const t of both)profile(t*eye[1]+.085,()=>plate(soft([[s*.56,2.72],[s*.6,2.72],[s*.83,2.94],[s*.83,3.12],[s*.62,3.14],[s*.5,3.0]],.05,3),.03,coal))
  for(const t of both)lay([s*eye[0],t*eye[1],pivot[2]+eye[2]],'y',()=>C(0,0,0,.05,.26,turned,n))
  if(!l)continue
  // Doors on the flanks: seam, hinges, latch, warning panel, number.
  flank([0,s*.95,2.66],s,()=>{
   for(const u of both)at([u*.27,-.02,.004],()=>{
    plate(slot(0,0,.5,.52,.05,3),.014,white,{bev:fine?.004:0})
    if(!fine)return
    for(const v of both)B(u*.235,v*.17,.012,.03,.09,.02,coal,.006)
    B(-u*.2,0,.014,.03,.11,.02,coal,.008)
   })
   at([-.31,.04,.0125],()=>figures('EX22',.088,coal))
   at([.27,.1,.0125],()=>{plate(slot(0,0,.2,.12,.015,2),.004,amber);if(fine)figures('100KWH',.045,coal)})
   at([0,-.31,.001],()=>stripes(1.0,.06,amber,.16))
  })
  for(const t of both)group([0,0,0],s>0?0:PI,()=>lamp([lampAt[0],t*lampAt[1],lampAt[2]],l,.085))
  if(fine){
   pipe([[s*.62,-.3,2.5],[s*.7,-.3,2.5],[s*.7,.3,2.5],[s*.62,.3,2.5]],.014,amber,.05,8,3)
   for(const t of both)hose([[s*.6,t*.6,2.62],[s*.78,t*.62,2.6],[s*1.05,t*.6,2.66],[s*1.4,t*.55,2.78],[s*1.62,t*.24,2.86]],.021,lead,8)
  }
 }
 // The roof radiates: louvred strips on either side of the mast.
 for(const t of both)at([0,t*.63,3.035],()=>louvres(.86,.52,9,l))
 if(!l)return
 // Mast with the camera head, a dish that follows the relay, two aerials.
 C(-.06,0,3.09,.1,.14,coal,n,fine?.015:0)
 at([.06,0,3.42],()=>head(l))
 C(-.4,0,3.12,.045,.2,coal,n);tilt([-.4,0,3.25],-.5,()=>{lathe([[0,.02],[.015,.1],[.05,.2],[.055,.2],[.02,.1],[.005,0]],white,fine?28:12);R([0,0,.01],[0,0,.12],.009,coal,6);C(0,0,.125,.022,.02,coal,8)})
 for(const t of both)aerial([-.5,t*.86,3.0],.62,l)
 beacon([.3,.3,3.03],l)
 // Charging socket behind a flap on the starboard flank, by the bin.
 B(0,-1.2,1.42,.26,.12,.26,coal,.03);lay([0,-1.27,1.42],'y',()=>hoop(-.02,.03,.08,.03,turned,fine?20:8))
}
// Lit glass of the two forward lamps, and its radius.
export const lampAt=[.63,.78,2.9,.076]
export function lampGlow(l){
 const [x,y,z,r]=lampAt
 for(const s of both)lay([x+.006,y*s,z],'x',()=>C(0,0,0,r,.008,'f2f0e6',l===2?24:12))
}
// Clevis brackets are part of the house. The pins that lock them.
export function trunnion(l){
 for(const s of both)lay([eye[0],s*eye[1],pivot[2]+eye[2]],'y',()=>{for(const t of both){C(0,0,t*.115,.075,.022,turned,l===2?18:8);if(l===2)C(0,0,t*.13,.03,.03,red,8)}})
}
