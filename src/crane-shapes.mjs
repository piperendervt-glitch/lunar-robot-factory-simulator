// The 25 m crane, after large crawler cranes and the tension stays of NASA's
// lightweight surface manipulation system. Everything above the slewing
// ring is in the frame of the upper works. +X forward, +Y port, Z up. SI.
import {box as B,cyl as C,rod as R,group,tilt,lathe,loft,facets} from './mesh.mjs'
import {plate,soft,round,slot,lay,at,pipe,hose,studs,flank,end,profile,figures,stripes,railing} from './forge.mjs'
import {amber,coal,red,white,turned,worn,lead,foil,lens,both,PI,cos,sin,hypot,min,spin,hoop,lamp,head,aerial,beacon,ladder,sheave,winch,guard,locker,station,grate,ram} from './rig-parts.mjs'
import {CRANE as m} from './heavy-spec.mjs'

const L=m.arm
export const mast=8.18,apex=-1.748
// Fixed stays from the boom tip to the floating sheaves, and where both
// tackles hang on the head of the mast.
export const stay=18.6,crown=[apex,mast+.284],luffAt=[-.27,-.09,.09,.27]
export const hoistAt=[.795,3.426],luffWinch=[-1.354,3.3]

// ---- boom ---------------------------------------------------------------
// Half width and half height of the lattice at x. It closes on the foot
// pins in side view and on the sheaves of the head in both.
const section=x=>x<2.4?[.5+.1*x/2.4,.09+.46*x/2.4]:x>22.6?[.3+.3*(L-x)/2.4,.17+.38*(L-x)/2.4]:[.6,.55]
const joints=[2.4,7.45,12.5,17.55,22.6]
export function boom(l){
 const fine=l===2,n=fine?12:l?7:4,r=l?.052:.085,q=l?.027:.05
 const at4=(x,i)=>{const [w,h]=section(x);return [x,(i&1?1:-1)*w,(i&2?1:-1)*h]}
 for(let i=0;i<4;i++){
  R(at4(.35,i),at4(2.4,i),r,amber,n);R(at4(22.6,i),at4(L-.35,i),r,white,n)
  for(let k=0;k<4;k++)R(at4(joints[k]+(l?.1:0),i),at4(joints[k+1]-(l?.1:0),i),r,k===3?white:amber,n)
 }
 // One continuous zigzag per face, turning at the chords.
 const nodes=[.75,1.55,2.4],step=l?16:8
 for(let k=1;k<=step;k++)nodes.push(2.4+20.2*k/step)
 nodes.push(23.4,24.2)
 for(const [a,b,g] of [[0,2,0],[1,3,0],[2,3,1],[0,1,1]])for(let k=0;k+1<nodes.length;k++){
  const flip=(k+g)%2,white4=nodes[k]>17.5
  R(at4(nodes[k],flip?a:b),at4(nodes[k+1],flip?b:a),q,white4?white:amber,fine?8:4)
 }
 // Foot: two forged eyes on a box frame. Head: cheek plates.
 for(const s of both){
  profile(s*.5,()=>plate(soft([[-.17,-.17,.16],[.2,-.17,.1],[1.1,-.33],[1.1,.33],[.2,.17,.1],[-.17,.17,.16]],.03,fine?4:2),.1,amber,{bev:fine?.012:0,holes:l?[round(0,0,.085,fine?20:8),soft([[.42,-.09],[.88,-.17],[.88,.17],[.42,.09]],.05,2)]:[]}))
  profile(s*.3,()=>plate(soft([[22.95,-.42],[24.5,-.23],[25.25,-.16,.14],[25.25,.26,.14],[24.6,.4],[22.95,.42]],.04,fine?3:1),.045,white,{bev:fine?.008:0,holes:l?[slot(23.4,0,.5,.4,.1,3),slot(24.12,.02,.46,.3,.1,3)]:[]}))
 }
 B(1.05,0,0,.1,1.0,.5,amber)
 // Main sheaves on the tip pin and the rest sheave the rope comes in over.
 lay([L,0,0],'y',()=>{C(0,0,0,.07,.78,turned,fine?18:8);for(const s of both)C(0,0,s*.37,.13,.05,coal,fine?20:8)})
 for(const s of both)lay([L,s*.16,0],'y',()=>sheave(.3,.075,l))
 lay([L-1.05,0,.52],'y',()=>{sheave(.19,.07,l);C(0,0,0,.035,.66,turned,8)})
 for(const s of both)profile(s*.13,()=>plate(soft([[L-1.3,.3],[L-.8,.3],[L-.98,.6],[L-1.12,.6]],.04,2),.03,coal))
 // Eyes of the stays.
 for(const s of both)profile(s*.386,()=>plate(soft([[L-.3,.02],[L+.12,.02],[L+.1,.26],[L-.1,.28]],.05,3),.04,red,{holes:l?[round(L,.191,.035,8)]:[]}))
 if(!l)return
 // Forked pin joints between the shipped lengths.
 for(const x of joints)for(let i=0;i<4;i++){
  const [,y,z]=at4(x,i)
  B(x,y,z,.3,.13,.13,coal,.03,fine?.012:0)
  lay([x,y,z],'y',()=>{C(0,0,0,.038,.2,red,fine?12:6);if(fine)for(const s of both)C(0,0,s*.105,.05,.014,turned,12)})
 }
 for(const x of joints)for(const [a,b] of [[0,1],[2,3],[0,2],[1,3]])R(at4(x,a),at4(x,b),.034,x>17?white:amber,fine?8:4)
 // Work lamps and a camera under the head look down the rope.
 for(const s of both)group([24.35,s*.42,-.3],0,()=>tilt([0,0,0],1.2,()=>lamp([0,0,0],l,.085)))
 beacon([24.3,0,.42],l)
 if(!fine)return
 // Walkway of light mesh between the lower chords, with a hand line.
 for(let k=0;k<4;k++){
  const a=joints[k]+.2,b=joints[k+1]-.2
  for(const s of both)B((a+b)/2,s*.2,-.51,b-a,.03,.05,worn)
  const c=Math.round((b-a)/.24)
  for(let i=0;i<=c;i++)B(a+(b-a)*i/c,0,-.5,.03,.4,.02,worn)
 }
 for(const s of both)R([2.4,s*.57,.02],[22.6,s*.57,.02],.009,lead,5)
 // Loom along the port lower chord, clipped at every second node.
 for(const [z,r] of [[-.47,.02],[-.43,.014]])hose([[.2,.4,-.02],[1.2,.46,z+.22],...Array.from({length:9},(_,i)=>[2.6+2.5*i,.5,z+(i%2?.02:0)]),[23.6,.36,-.3]],r,lead,6,3)
 flank([15,.665,0],1,()=>{plate(slot(0,0,1.9,.42,.05,3),.016,white,{bev:.004});at([0,.01,.009],()=>figures('20T  25M',.2,coal))})
 flank([15,-.665,0],-1,()=>{plate(slot(0,0,1.9,.42,.05,3),.016,white,{bev:.004});at([0,.01,.009],()=>figures('20T  25M',.2,coal))})
}
// One stay, unit direction z, of joined flat bars. Its length never changes.
export function stays(l){
 const n=4,a=stay/n
 for(let k=0;k<n;k++){
  B(0,0,a*(k+.5),l?.022:.04,l?.07:.09,a-.2,coal)
  if(l)for(const e of [a*k+.08,a*(k+1)-.08])B(0,0,e,.05,.1,.2,amber,.03)
  if(l===2)for(const e of [a*k+.06,a*(k+1)-.06])lay([0,0,e],'x',()=>C(0,0,0,.028,.11,turned,10))
 }
}
// Floating sheaves of the luffing tackle. z points at the mast.
export function bridle(l){
 for(const s of both){B(0,s*.4,-.05,.14,.05,.42,amber,.03);B(0,s*.418,-.22,.06,.05,.2,red)}
 for(const y of luffAt)lay([0,y,.04],'y',()=>sheave(.17,.06,l))
 lay([0,0,.04],'y',()=>C(0,0,0,.035,.92,turned,l===2?12:6))
 B(0,0,-.2,.09,.8,.09,amber,.02)
}

// ---- upper works ----------------------------------------------------------
export function slewRing(l){
 const fine=l===2,n=fine?72:l?28:12
 lathe([[1.72,1.12],[1.72,1.42],[1.86,1.42],[1.86,1.36],[2.05,1.36],[2.05,1.12]],coal,n)
 lathe([[2.07,1.0],[2.07,1.32],[2.3,1.32],[2.3,1.22],[2.42,1.22],[2.42,1.0]],turned,n)
 if(!l)return
 spin(fine?96:32,()=>B(1.44,0,1.955,.07,fine?.04:.11,.13,worn))
 if(fine){spin(36,()=>C(1.27,0,2.32,.022,.03,coal,6));spin(36,()=>C(1.39,0,1.885,.022,.03,turned,6))}
}
export function upper(l,stage=2){
 const fine=l===2,n=fine?24:l?12:6
 slewRing(l)
 // Bed: two deep girders cut from plate run from the boom foot to the
 // counterweight. Cross walls close them into a box.
 const girder=soft([[-5.2,2.46],[1.25,2.46],[1.25,2.72],[.42,3.1],[.2,3.36,.12],[-.2,3.36,.12],[-.5,2.98],[-5.2,2.86]],.06,fine?3:1)
 const holes=l?[-1.05,-1.75,-2.45,-3.4,-4.1,-4.7].map(x=>slot(x,2.67,.42,.2,.09,fine?4:2)):[]
 for(const s of both){
  profile(s*.68,()=>plate(girder,.06,white,{holes:[...holes,...(l?[round(0,3.15,.1,fine?24:10)]:[])],bev:fine?.012:0}))
  profile(s*.32,()=>plate(soft([[-.5,2.46],[.6,2.46],[.42,3.1],[.2,3.36,.12],[-.2,3.36,.12],[-.5,2.98]],.04,2),.05,white,{holes:l?[round(0,3.15,.1,fine?24:10)]:[]}))
  lay([0,s*.68,3.15],'y',()=>{C(0,0,0,.17,.13,coal,n,fine?.02:0);C(0,0,0,.1,.24,turned,n,fine?.02:0)})
 }
 lay([0,0,3.15],'y',()=>C(0,0,0,.08,1.5,turned,n))
 B(-.5,0,2.44,3.6,2.3,.07,coal)
 for(const x of [1.2,-.75,-2.1,-3.0])B(x,0,2.66,.06,1.32,.36,coal)
 // Slewing drives mesh with the ring at two places.
 for(const [x,y] of [[1.02,-1.02],[-1.02,-1.02]]){
  C(x,y,2.62,.19,.36,white,n,fine?.02:0);C(x,y,2.95,.14,.34,coal,n,fine?.02:0)
  if(fine){for(let j=0;j<5;j++)group([x,y,0],0,()=>hoop(2.84+.05*j,2.86+.05*j,.165,.03,coal,18));group([x,y,2.8],0,()=>studs(10,.165,0,.02,turned));C(x,y,3.14,.06,.05,red,12)}
 }
 if(stage<1)return
 frame(l);house(l)
 if(stage<2)return
 skip(l)
}
// Mast: a braced A of tapered boxes, with rods in tension at the back.
function frame(l){
 const fine=l===2,n=fine?20:l?10:5
 const mixp=(a,b,t)=>a.map((v,i)=>v+(b[i]-v)*t)
 for(const s of both){
  const foot=[.05,s*.98,2.72],back=[-2.35,s*.98,2.82],top=[apex,s*.44,mast]
  leg(foot,top,.24,.15,s,l);R(back,top,l?.06:.08,amber,n)
  if(l){
   for(const p of [foot,back]){B(p[0],p[1],p[2]-.12,.42,.32,.12,coal,.05);for(const t of both)profile(p[1]+t*.1,()=>plate(soft([[p[0]-.17,p[2]-.1],[p[0]+.17,p[2]-.1],[p[0]+.09,p[2]+.13],[p[0]-.09,p[2]+.13]],.06,3),.035,coal))
    lay(p,'y',()=>C(0,0,0,.05,.3,red,fine?14:6))}
   for(let k=1;k<4;k++){const a=mixp(foot,top,k/4),b=mixp(back,top,(k-.5)/4+.05);R(a,b,.032,amber,fine?10:5)}
  }
 }
 const F=k=>s=>mixp([.05,s*.98,2.72],[apex,s*.44,mast],k)
 for(const k of l?[.36,.66]:[.5]){const f=F(k);R(f(-1),f(1),.06,amber,n);if(l){const g=F(k+.27);R(f(-1),g(1),.028,amber,fine?8:4);R(f(1),g(-1),.028,amber,fine?8:4)}}
 // Crosshead with the fixed sheaves of the luffing tackle.
 for(const s of both)profile(s*.43,()=>plate(soft([[apex-.3,mast-.2],[apex+.3,mast-.2],[apex+.24,mast+.42],[apex-.24,mast+.42]],.12,fine?4:2),.06,amber,{bev:fine?.01:0}))
 lay([crown[0],0,crown[1]],'y',()=>{C(0,0,0,.06,1.0,turned,n);for(const s of both)C(0,0,s*.48,.11,.04,coal,n)})
 for(const y of luffAt)lay([crown[0],y,crown[1]],'y',()=>sheave(.24,.065,l))
 if(!l)return
 aerial([apex,-.43,mast+.4],.8,l);beacon([apex,.43,mast+.42],l)
 for(const s of both)tilt([apex+.34,s*.3,mast-.08],.5,()=>lamp([0,0,0],l,.1))
 // Ladder up the back of the mast for the riggers.
 ladder([[-2.42,0,2.95],[apex-.32,0,mast-.25]],.42,l,amber,[0,1,0])
}
function leg(a,b,w0,w1,s,l){
 const n=l?1:1,d=b.map((v,i)=>v-a[i]),k=hypot(...d),z=d.map(v=>v/k),x=[z[2],0,-z[0]],q=hypot(...x),u=x.map(v=>v/q),v=[z[1]*u[2]-z[2]*u[1],z[2]*u[0]-z[0]*u[2],z[0]*u[1]-z[1]*u[0]]
 const ring=(p,w,h)=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([i,j])=>p.map((c,m)=>c+i*w/2*u[m]+j*h/2*v[m]))
 loft([ring(a,w0,.2),ring(a.map((c,i)=>c+.12*d[i]),w0*1.12,.2),ring(b,w1,.13)],amber)
}
// Winches, power and controls on the bed, and the stand of the operator.
function house(l){
 const fine=l===2
 for(const [[x,z],r,k] of [[hoistAt,.27,'4b4d4e'],[luffWinch,.29,'55524d']]){
  lay([x,0,z],'y',()=>winch(r,.92,l,k))
  for(const s of both)profile(s*.55,()=>plate(soft([[x-.4,2.86],[x+.4,2.86],[x+.2,z+.22],[x-.2,z+.22]],.12,fine?4:2),.05,coal,{bev:fine?.01:0}))
 }
 locker([-2.75,.15],[-2.15,-1.3],[2.62,3.85],-1,l,{doors:4,text:'CR25',size:.2})
 locker([-2.75,-.55],[1.3,2.15],[2.62,3.6],1,l,{doors:3,text:'CR25',size:.2})
 for(const s of both){B(-1.3,s*1.7,2.52,2.9,.9,.1,coal);if(l)for(const x of [-2.5,-1.3,-.1])B(x,s*1.15,2.5,.14,1.2,.14,coal)}
 // Port side: walkway to the stand in front of the lockers.
 grate(-.5,.72,1.16,2.12,2.6,l);if(l)railing([[-.46,2.1,2.6],[.72,2.1,2.6]],amber,l,1.02)
 at([1.3,1.64,2.6],()=>station(l));for(const y of [1.25,2.0])B(.9,y,2.5,1.7,.09,.14,coal)
 B(1.0,1.1,2.5,.6,1.0,.12,coal)
 if(!l)return
 for(const s of both)lamp([1.32,s*.52,2.6],l,.09)
 if(!fine)return
 for(const s of both){
  hose([[-.3,s*1.28,3.0],[-.35,s*1.05,2.95],[-.7,s*.85,2.9],[-1.0,s*.72,2.98]],.024,lead,8)
  hose([[.0,s*1.28,2.9],[.15,s*1.0,2.86],[.5,s*.86,2.8],[.8,s*.76,3.0]],.02,lead,8)
 }
 hose([[.8,-.76,3.1],[.6,-.62,3.35],[.3,-.55,3.4],[.1,.35,3.34],[.25,.42,3.2]],.02,lead,8)
}
// Skip for soil as counterweight: 5 by 2.5 by 2.4 m inside. A pressed steel
// box on the tail of the bed, emptied through two gates in the floor.
function skip(l){
 const fine=l===2,x=-m.counter,z0=2.7,h=m.tray/12.5,top=z0+h
 B(x,0,z0-.09,2.62,5.1,.16,coal)
 for(const s of both){wall(s,2.55,5.0,x,z0,h,l,true);wall(s,2.55,2.6,x,z0,h,l,false)}
 for(const s of both){
  pipe([[x-1.3,s*2.56,top],[x+1.3,s*2.56,top]],.06,coal,.1,l===2?12:6);pipe([[x+s*1.3,-2.56,top],[x+s*1.3,2.56,top]],.06,coal,.1,l===2?12:6)
  for(const t of both){B(x+t*1.31,s*2.56,z0+h/2,.13,.13,h+.1,white,.02)
   if(l){B(x+t*1.31,s*2.56,z0+.03,.18,.18,.2,coal,.03);B(x+t*1.31,s*2.56,top-.02,.18,.18,.16,coal,.03)}}
  // Tie rods from the head of the mast carry the weight.
  R([x+1.2,s*2.2,top-.05],[apex-.12,s*.44,mast+.05],l?.035:.06,coal,l===2?10:5)
  if(l){lay([x+1.2,s*2.2,top-.02],'y',()=>C(0,0,0,.06,.16,red,fine?14:6));profile(s*2.2,()=>plate(soft([[x+.95,top-.4],[x+1.34,top-.4],[x+1.34,top+.02],[x+1.14,top+.09]],.05,2),.05,amber))}
 }
 // Gates and their rams under the floor.
 for(const s of both){B(x,s*1.25,z0-.21,1.5,1.1,.08,worn);if(l)ram([x-.95,s*1.25,z0-.3],[x+.35,s*1.25,z0-.3],l===2?1:0,.5)}
 if(!l)return
 end([x-1.42,0,z0+.16],-1,()=>stripes(4.9,.24,amber,.5,.012))
 end([x-1.43,0,z0+1.35],-1,()=>{plate(slot(0,0,2.1,.62,.06,3),.02,white,{bev:fine?.005:0});at([0,0,.0115],()=>figures('MAX 45T',.3,coal))})
 for(const s of both)lay([x-1.4,s*2.1,z0+.5],'x',()=>{C(0,0,0,.08,.06,red,fine?18:8)})
 ladder([[x-1.52,1.95,z0-.05],[x-1.52,1.95,top+.05]],.42,l,amber,[0,1,0])
}
// Trapezoidal pressing. long: the walls to fore and aft, else the ends.
function wall(s,half,w,x,z0,h,l,long){
 const n=l?Math.round(w/(l===2?.42:.84)):1,a=w/n,d=l?.055:0,line=[]
 for(let i=0;i<n;i++){const u=-w/2+a*i;line.push([u+.06*a,0],[u+.16*a,d],[u+.52*a,d],[u+.62*a,0])}
 line.unshift([-w/2,0]);line.push([w/2,0])
 const off=long?1.27:half-.03
 // A strip each side of the sheet, 30 mm apart.
 const p=(u,v,z)=>long?[x+s*(off+v),s*u,z]:[x-s*u,s*(off+v),z]
 const quads=[]
 for(let i=0;i+1<line.length;i++){const [a0,b0]=line[i],[a1,b1]=line[i+1]
  quads.push([p(a0,b0,z0),p(a1,b1,z0),p(a1,b1,z0+h),p(a0,b0,z0+h)],[p(a0,b0-.03,z0+h),p(a1,b1-.03,z0+h),p(a1,b1-.03,z0),p(a0,b0-.03,z0)])}
 facets(quads,white)
}

// ---- lower works ------------------------------------------------------------
export function lower(l,stands=false){
 const fine=l===2,n=fine?24:l?12:6
 // Body under the ring and four arms out to the side frames.
 const body=soft([[-1.5,-1.2],[-1.2,-1.5],[1.2,-1.5],[1.5,-1.2],[1.5,1.2],[1.2,1.5],[-1.2,1.5],[-1.5,1.2]],.1,2)
 at([0,0,1.36],()=>plate(body,.62,coal,{bev:fine?.03:0}))
 C(0,0,1.69,1.44,.08,coal,fine?48:n)
 for(const s of both)for(const t of both){
  const [a,b]=[[t*1.05,s*1.15],[t*2.1,s*2.02]],d=[b[0]-a[0],b[1]-a[1]],k=hypot(...d),u=[-d[1]/k*.24,d[0]/k*.24]
  loft([[a,1.06,1.62],[b,1.1,1.5]].map(([[x,y],z0,z1])=>[[x-u[0],y-u[1],z0],[x+u[0],y+u[1],z0],[x+u[0],y+u[1],z1],[x-u[0],y-u[1],z1]]).map(r=>s*t>0?r:r),white)
 }
 for(const s of both){
  // Side frame with windows, and two rocking bogies.
  profile(s*2.1,()=>plate(soft([[-3.3,1.12],[-2.7,.96],[2.7,.96],[3.3,1.12],[3.3,1.5],[2.9,1.66],[-2.9,1.66],[-3.3,1.5]],.08,fine?3:1),.26,white,{bev:fine?.02:0,
   holes:l?[-1.05,0,1.05].map(x=>slot(x,1.31,.62,.26,.1,fine?4:2)):[]}))
  for(const t of both){
   const c=t*2.1
   profile(s*2.32,()=>plate(soft([[c-1.28,.9,.18],[c-1.05,.72,.18],[c-.4,1.0],[c+.4,1.0],[c+1.05,.72,.18],[c+1.28,.9,.18],[c+1.05,1.16,.15],[c+.35,1.52,.15],[c-.35,1.52,.15],[c-1.05,1.16,.15]],.08,fine?4:2),.11,amber,{bev:fine?.014:0,holes:l?[slot(c-.5,1.17,.34,.13,.06,3),slot(c+.5,1.17,.34,.13,.06,3)]:[]}))
   lay([c,s*2.34,1.33],'y',()=>{C(0,0,0,.17,.2,coal,n,fine?.015:0);C(0,0,s*.11,.1,.05,turned,n);if(fine&&s>0)at([0,0,.1],()=>studs(8,.135,0,.018,turned))})
  }
  for(const x of m.axles)lay([x,s*2.42,m.D/2],'y',()=>{C(0,0,0,.2,.2,coal,n);C(0,0,s*-.16,.15,.2,'454e56',n)})
  if(l){
   // Steps, deck over the frame, and the number of the unit.
   grate(-2.4,2.4,s>0?1.84:-2.36,s>0?2.36:-1.84,1.74,l,coal)
   for(const x of m.axles)guard([x,m.D/2],1.0,2.42,3.13,s,l,-.62,.62)
   ladder([[0,s*2.98,.35],[0,s*2.9,1.2],[0,s*2.42,1.76]],.46,l,amber)
  }
 }
 // Battery cases between the frames at both ends, wrapped against the cold.
 for(const t of both){
  profile(0,()=>plate(soft([[t*1.62,1.0],[t*3.25,1.0],[t*3.35,1.14],[t*3.35,1.5],[t*3.2,1.62],[t*1.62,1.62]],.05,2),2.9,foil,{bev:fine?.03:0}))
  B(t*2.5,0,1.65,1.5,2.7,.05,white,.04)
  end([t*3.42,0,1.2],t,()=>{plate(soft([[-1.75,-.16],[1.75,-.16],[1.75,.16],[-1.75,.16]],.05,2),.12,amber,{bev:fine?.014:0})
   if(l){at([0,0,.062],()=>stripes(3.4,.3,coal,.42))}})
  if(!l)continue
  for(const s of both){
   group([0,0,0],t>0?0:PI,()=>lamp([3.5,s*1.2,1.48],l,.09))
   lay([t*3.52,s*.75,1.08],'y',()=>{hoop(-.03,.03,.1,.035,red,fine?20:8);C(0,0,0,.03,.14,turned,8)})
   if(fine)hose([[t*1.7,s*1.3,1.62],[t*1.5,s*1.5,1.72],[t*1.35,s*1.8,1.62],[t*1.2,s*2.0,1.56]],.022,lead,8)
  }
 }
 if(stands)for(const s of both)for(const t of both){B(3.1*s,1.5*t,.5,.37,.37,1,worn);B(3.1*s,1.5*t,.06,.61,.61,.12,amber)}
}

// ---- hook block ---------------------------------------------------------------
// Origin between the sheaves. z runs up the ropes, y along the axle. The
// slings meet .62 m below it.
export function block(l){
 const fine=l===2,n=fine?20:l?10:6
 for(const s of both){
  lay([0,s*.16,.12],'y',()=>sheave(.17,.07,l))
  profile(s*.235,()=>plate(soft([[-.24,-.2],[-.12,-.33],[.12,-.33],[.24,-.2],[.24,.24],[.12,.34],[-.12,.34],[-.24,.24]],.06,fine?4:2),.045,amber,{bev:fine?.01:0,holes:l?[slot(0,-.07,.2,.09,.04,3)]:[]}))
  if(l)flank([0,s*.259,-.24],s,()=>stripes(.3,.11,coal,.12))
  lay([0,s*.262,.12],'y',()=>{C(0,0,0,.085,.05,coal,n);C(0,0,s*.03,.045,.03,turned,n)})
 }
 B(0,0,.12,.12,.2,.52,coal,.02);B(0,0,-.24,.3,.42,.14,coal,.03)
 C(0,0,-.35,.075,.12,turned,n)
 // Forged hook in the plane of the ropes, with its latch.
 const q=fine?16:l?8:5,arc=Array.from({length:q+1},(_,i)=>{const a=PI/2-.25-i/q*4.35;return [.135*cos(a),0,-.555+.135*sin(a)]})
 pipe([[0,0,-.36],[0,0,-.4],...arc.slice(0,1)],.045,red,.05,fine?10:5)
 for(let i=0;i+1<arc.length;i++){const w=.034+.026*sin(PI*min(1,i/q*1.12));R(arc[i],arc[i+1],w,red,fine?12:5)}
 if(l)R([-.1,0,-.47],[.05,0,-.44],.014,turned,6)
 if(fine)for(const s of both)lay([.24,s*.12,-.02],'x',()=>{C(0,0,.02,.05,.05,coal,16);C(0,0,.05,.036,.01,lens,16)})
}
