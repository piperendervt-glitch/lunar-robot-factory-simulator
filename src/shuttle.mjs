// S04, the scheduled crew shuttle. The sister of the cargo lander L27: same
// foot, same bell, same stock and paint, with a pressurised cabin for twelve
// where the other carries its pods. SI units, local Z up, hatch towards +X,
// legs on the diagonals. Eight bays of 45 degrees, the hatch in bay 0.
import * as T from 'three'
import {builder,plus,mix,basis} from './cargo-lander-geometry.mjs'
import {finish,CREW_LABELS as LABELS} from './cargo-lander-finish.mjs'
import {shuttleSpec} from './shuttle-spec.mjs'
import {shoe} from './cargo-lander-struts.mjs'
import {engine} from './cargo-lander-thrust.mjs'

const {cos,sin,PI,abs,min,max,hypot}=Math,tau=2*PI,sides=[-1,1]
const around=(n,fn)=>Array.from({length:n},(_,i)=>fn(tau*i/n,i))
const polar=(q,r,z,t=0)=>[r*cos(q)-t*sin(q),r*sin(q)+t*cos(q),z]
const {sill,head,half,feet}=shuttleSpec
// Radius by height. The nose leans away from the pilots' windows.
const outline=[[4.1,5.05],[4.2,5.2],[5.28,5.2],[5.4,5.08],[5.44,4.92],[5.6,4.93],[7.52,4.86],[7.78,4.74],[7.9,4.5],
 [8.0,4.42],[8.7,4.16],[9.6,3.62],[10.35,3.02],[10.42,2.78],[11.1,2.46],[11.8,1.98],[12.4,1.46],[12.85,.98],[13.12,.6],[13.26,.28],[13.3,0]]
export function radius(z){
 let i=1;while(i<outline.length-1&&outline[i][0]<z)i++
 const [a,r]=outline[i-1],[b,s]=outline[i],k=min(1,max(0,(z-a)/(b-a)));return r+(s-r)*k
}
const shift=z=>.62*max(0,min(1,(z-8.7)/4.6))**1.5
const on=(a,z,d=0,t=0)=>{const p=polar(a,radius(z)+d,z,t);p[0]+=shift(z);return p}

// The same parts at another size, for the one large bell.
function scaled(b,k,o){
 const at=p=>p.map((v,i)=>v*k+o[i])
 return {...b,vert:(p,...a)=>b.vert(at(p),...a),box:(p,s,m,e=0,y=0)=>b.box(at(p),s.map(v=>v*k),m,e*k,y),
  rod:(p,q,r,m,n,t=r,c)=>b.rod(at(p),at(q),r*k,m,n,t*k,c),pipe:(p,r,m,n)=>b.pipe(p.map(at),r*k,m,n),ball:(p,r,m,n)=>b.ball(at(p),r*k,m,n)}
}
function mark(b,a,z,w,h,label,d){
 const row=LABELS.indexOf(label)
 b.grid(8,1,(u,v)=>b.vert(on(a+(u-.5)*w/radius(z),z+(v-.5)*h,d),'ink',1,u,1-(row+1-v)/LABELS.length))
}
function hull(b){
 const {fine,box,rod,pipe}=b
 // A piece of skin between two angles and two heights, d proud of the hull.
 const skin=(a0,a1,z0,z1,m,d=0,n=fine?max(1,Math.ceil(abs(a1-a0)*16)):max(1,Math.ceil(abs(a1-a0)*4)),k=1,shade=1)=>
  b.grid(n,k,(u,v)=>{const a=a0+(a1-a0)*u,z=z0+(z1-z0)*v;b.vert(on(a,z,d),m,shade,a*4.9,z)})
 // A plate with thickness: face, and four edges down to the hull.
 function plate(a0,a1,z0,z1,m,d=.03,edge='brushed',k=1){
  skin(a0,a1,z0,z1,m,d,undefined,k)
  if(!fine)return
  const e=.012,n=max(1,Math.ceil(abs(a1-a0)*16))
  b.grid(n,1,(u,v)=>b.vert(on(a0+(a1-a0)*u,z0-e*(1-v),d*v),edge))
  b.grid(n,1,(u,v)=>b.vert(on(a0+(a1-a0)*u,z1+e*v,d*(1-v)),edge))
  b.grid(k,1,(u,v)=>b.vert(on(a0-.003*(1-v),z1+(z0-z1)*u,d*v),edge))
  b.grid(k,1,(u,v)=>b.vert(on(a1+.003*(1-v),z0+(z1-z0)*u,d*v),edge))
 }
 const hoop=(z,h,d,m,n=fine?96:24)=>{
  const s=[[0,-.02],[0,d],[h,d],[h,-.02]]
  b.grid(n,3,(u,v,i,j)=>b.vert(on(tau*u,z+s[j][0],s[j][1]),m))
 }
 const bolt=(a,z,d,r=.018,m='steel')=>rod(on(a,z,d),on(a,z,d+.014),r,m,6)
 // Revolved surfaces that no panel covers.
 const turn=(prof,m,n=fine?96:24,s=0)=>b.grid(n,prof.length-1,(u,v,i,j)=>{const [r,z]=prof[j];b.vert([r*cos(tau*u)+s,r*sin(tau*u),z],m,1,u*tau*r,z)})

 // --- Service ring, the widest part: radiators, tanks, waist thrusters.
 for(let i=0;i<16;i++){
  const a=i*PI/8+PI/16,w=PI/16-.012
  const m=['ivory','paint','ivory','silver','paint','ivory','dark','paint'][i%8]
  plate(a-w,a+w,4.22,5.26,m,.02)
  if(!fine)continue
  for(const s of sides)for(const z of [4.3,4.73,5.18])bolt(a+s*(w-.012),z,.02)
  if(i%4===1)for(let k=0;k<7;k++)box(on(a,4.42+k*.1,.05),[.05,1.25,.03],'alloy',.008,a)
  if(i%4===2){plate(a-.08,a+.08,4.45,5.0,'alloy',.036);rod(on(a+.055,4.72,.03),on(a+.055,4.72,.055),.03,'dark',10)}
  if(i%4===3)for(const s of sides)box(on(a+s*.07,4.74,.03),[.05,.1,.72],'brushed',.01,a+s*.07)
 }
 skin(0,tau,4.2,5.28,'dark',0,fine?96:24)
 turn([[2.2,4.02],[4.6,3.98],[5.05,4.1],[5.2,4.2]],'dark')
 hoop(5.28,.05,.02,'brushed');hoop(4.17,.05,.02,'brushed')
 turn([[5.2,5.28],[5.08,5.4],[4.92,5.44]],'paint')
 if(fine)for(let i=0;i<48;i++){const a=(i+.5)*tau/48;rod(on(a,5.35,.0),on(a,5.375,.02),.02,'steel',6)}
 for(const q of around(4,q=>q))waist(b,q+PI/8)

 // --- The cabin belt: one bay at a time.
 const inner=.15
 for(let i=0;i<8;i++){
  const c=i*PI/4,A=c-PI/8,B=c+PI/8
  // Post on the bay line, with a rail grip.
  plate(B-.028,B+.028,5.5,7.72,'brushed',.045,'dark',6)
  if(fine)for(let z=5.6;z<7.7;z+=.26)for(const s of sides)bolt(B+s*.018,z,.045,.013)
  if(!i){hatch(b,skin,plate);continue}
  // Four strips round the opening, each split so that it follows the hull.
  const edge=(z,s)=>c+s*(half[0]+(half[1]-half[0])*min(1,max(0,(z-sill)/(head-sill))))
  const m=i%2?'paint':'ivory'
  skin(A+.028,B-.028,5.44,sill,m,0,undefined,3);skin(A+.028,B-.028,head,7.78,m,0,undefined,3)
  for(const s of sides)b.grid(fine?4:1,fine?6:1,(u,v)=>{
   const z=sill+(head-sill)*v,p=edge(z,s),q=s<0?A+.028:B-.028,a=s<0?q+(p-q)*u:p+(q-p)*u
   b.vert(on(a,z),m,1,a*4.9,z)
  })
  // Reveal, gasket and frame.
  const ring=(z0,z1,k)=>[[-1,0],[1,0],[1,1],[-1,1],[-1,0]].flatMap(([s,t],j,l)=>j===4?[]:Array.from({length:6},(_,q)=>{
   const [e,f]=l[j+1],u=q/6,S=s+(e-s)*u,t2=t+(f-t)*u,z=z0+(z1-z0)*t2;return [c+(edge(z,1)-c+k)*S,z]})).concat([[c-(edge(z0,1)-c+k),z0]])
  const strip=(P,Q,d,e,m)=>b.grid(P.length-1,1,(u,v,x,y)=>{const [a,z]=(y?Q:P)[x];b.vert(on(a,z,y?e:d),m)})
  const O=ring(sill,head,0),F=ring(sill-.07,head+.07,.016),G=ring(sill+.03,head-.03,-.007)
  strip(F,O,.035,.035,'dark');strip(F.map(p=>p),ring(sill-.075,head+.075,.0175),.035,0,'dark')
  strip(O,O,.035,-inner,'black');strip(O,G,-inner,-inner,'rubber')
  if(fine)for(let k=0;k<F.length-1;k+=1){const [a,z]=F[k],[p,q]=O[k];bolt((a+p)/2,(z+q)/2,.035,.013)}
  if(shuttleSpec.shut.includes(i)){
   // Sunward bays: slats down.
   for(let k=0;k<(fine?13:4);k++){
    const n=fine?13:4,z=sill+.06+(k+.5)*(head-sill-.12)/n,w=edge(z,1)-c-.008,h=(head-sill)/n*.62
    b.grid(fine?8:2,1,(u,v)=>b.vert(on(c+(2*u-1)*w,z+(v-.5)*h,-.10+v*.055),'alloy',.9))
    b.grid(fine?8:2,1,(u,v)=>b.vert(on(c+(2*u-1)*w,z+h/2-.012*v,-.045-v*.03),'brushed'))
   }
   skin(c-half[0],c+half[0],sill,head,'black',-inner)
  }else b.window.push(i)
  // Little visor over every window, and the step below it.
  b.grid(fine?12:3,1,(u,v)=>b.vert(on(c+(2*u-1)*(half[1]+.05),head+.12-.05*v,.02+.16*v),'paint'))
  b.grid(fine?12:3,1,(u,v)=>b.vert(on(c+(1-2*u)*(half[1]+.05),head+.12-.05*v-.012,.02+.16*v),'dark'))
  if(fine){
   for(const s of sides)box(on(c+s*(half[1]+.046),head+.08,.08),[.16,.014,.07],'alloy',.004,c+s*.27)
   // Rail to clip a tether to.
   const rail=[-1,-.5,0,.5,1].map(s=>on(c+s*.27,5.66,.13));pipe(rail,.019,'accent',10)
   for(const s of [-1,0,1])rod(on(c+s*.27,5.66,0),on(c+s*.27,5.66,.13),.014,'steel',8)
   plate(c+.18,c+.30,7.5,7.66,'alloy',.02);plate(c-.31,c-.2,7.5,7.66,i%3?'enamel':'accent',.02)
  }
 }
 hoop(5.44,.06,.03,'brushed');hoop(7.76,.05,.05,'brushed');hoop(7.86,.06,.03,'dark')
 // Three laps of cloth under the shoulder, as on the deck of the L27.
 if(fine)for(let k=0;k<3;k++)b.grid(128,3,(u,v)=>{const a=u*tau;b.vert(on(a,7.9+.04*k+.03*v,.05-.03*v+.006*sin(33*a+k*2)*sin(PI*v)),'silver',.85)})

 // --- Upper hull: tiles in staggered rows, the pilots' windows to the west.
 const rows=[[8.02,8.62,16,0],[8.64,9.2,16,.5],[9.22,9.78,12,0],[9.8,10.33,12,.5]]
 skin(0,tau,7.95,10.36,'dark',0,fine?96:24,6)
 for(const [z0,z1,n,o] of rows)for(let i=0;i<n;i++){
  const c=(i+o)*tau/n,w=PI/n-.008,west=abs(Math.atan2(sin(c-PI),cos(c-PI)))
  if(z0<9.3&&z0>8.1&&west<.46)continue
  const tone=(i*7+Math.round(z0*10))%9
  plate(c-w,c+w,z0,z1,tone<4?'ivory':tone<7?'paint':tone<8?'silver':'dark',.022+.008*(tone%3),'dark',2)
  if(!fine)continue
  for(const s of sides)for(const z of [z0+.06,z1-.06])bolt(c+s*(w-.014),z,.03,.012,'alloy')
  if(tone===2)plate(c-w*.55,c+w*.55,z0+.14,z1-.14,'alloy',.04)
  if(tone===5)for(let k=0;k<4;k++)box(on(c,z0+.14+k*.09,.04),[.03,w*5,.022],'dark',.005,c)
 }
 cockpit(b,skin,plate)
 // --- Nose: a smooth white cap over the docking ring.
 hoop(10.33,.1,.03,'dark');hoop(10.36,.03,.06,'brushed')
 const seams=6
 for(let i=0;i<seams;i++){
  const a=i*tau/seams+.2
  b.grid(fine?16:4,fine?20:7,(u,v)=>{const z=10.42+2.88*(1-(1-v)**1.7),p=a+.01+u*(tau/seams-.02);b.vert(on(p,z,.015*min(1,(13.3-z)*3)),'ivory',1,p,z)})
 }
 skin(0,tau,10.42,13.2,'dark',-.004,fine?72:18,14)
 if(fine){
  for(const z of [11.0,11.85])b.grid(96,1,(u,v)=>b.vert(on(tau*u,z+.018*v,.0165),'dark'))
  for(let i=0;i<12;i++){const a=i*tau/12+.1;bolt(a,10.55,.015);bolt(a,10.92,.015,.014)}
  // Star tracker, valve covers, a pair of blade aerials.
  for(const a of [.9,2.4,-1.7]){rod(on(a,10.75,-.02),on(a,10.75,.045),.1,'alloy',24);rod(on(a,10.75,.045),on(a,10.75,.05),.07,'glass',24)}
 }
 for(const s of sides){const p=on(PI+s*1.1,11.5,0),e=plus(p,[.12*cos(PI+s*1.1),.12*sin(s*1.1+PI),.62]);rod(p,e,.03,'dark',8,.008);b.ball(e,.02,'accent',8)}
 // Lamp on the shoulder, lit for the approach.
 for(const a of [.42,-.42-PI/2]){
  const p=on(a,9.0,.02),q=on(a,9.0,.26)
  rod(p,q,.2,'dark',24,.235);rod(q,plus(q,plus(q,p,-1),.08),.235,'brushed',24,.235);b.lamps.push({p:plus(q,plus(q,p,-1),.09),d:plus(q,p,-1),r:.2})
  if(fine)for(let k=0;k<4;k++)rod(plus(q,polar(a+PI/2,.2*cos(k*PI/2+.7),.2*sin(k*PI/2+.7))),plus(p,polar(a+PI/2,.26*cos(k*PI/2+.7),.26*sin(k*PI/2+.7))),.014,'steel',6)
 }
 // Ladder rungs from the ring to the top, clear of the hatch.
 for(let z=5.7;z<10.3;z+=.3)for(const a of [PI*.625]){
  pipe([on(a-.045,z,.01),on(a-.045,z,.11),on(a+.045,z,.11),on(a+.045,z,.01)],.014,'accent',8)
 }
 mark(b,PI*.375,8.3,1.35,.4,'S04',.052);mark(b,-PI*.625,8.3,1.35,.4,'S04',.052)
 mark(b,.2,7.62,.55,.12,'CREW',.012);mark(b,-PI/4,5.56,.62,.1,'CAUTION',.012)

 below(b,turn)
 around(4,q=>leg(b,q+PI/4))
 engine(scaled(b,1.72,[0,0,.92]),[0,0,0])
}
function hatch(b,skin,plate){
 const {fine,box,rod}=b,a=PI/8-.028
 // A flat docking frame stands out of the round wall.
 skin(-a,a,5.44,7.78,'paint',0,undefined,4)
 const X=5.16,W=.78,Z0=5.42,Z1=7.6
 box([X-.2,0,(Z0+Z1)/2],[.42,2*W+.36,Z1-Z0+.2],'dark',.05)
 for(const s of sides)box([X+.03,s*(W+.05),(Z0+Z1)/2],[.12,.16,Z1-Z0+.16],'brushed',.03)
 for(const z of [Z0-.03,Z1+.02])box([X+.03,0,z],[.12,2*W+.24,.14],'brushed',.03)
 box([X+.045,0,6.5],[.04,1.3,2.02],'ivory',.03);box([X+.07,0,6.86],[.03,.52,.6],'dark',.04)
 box([X+.082,0,6.86],[.012,.4,.48],'glass',.004)
 if(!fine)return
 for(const s of sides)for(const z of [5.75,6.4,7.2]){box([X+.07,s*.57,z],[.05,.16,.1],'alloy',.012);rod([X+.1,s*.62,z-.07],[X+.1,s*.62,z+.07],.024,'steel',12)}
 rod([X+.06,.36,6.2],[X+.13,.36,6.2],.06,'dark',20);box([X+.14,.22,6.2],[.03,.34,.05],'accent',.012)
 for(let i=0;i<9;i++)for(const s of sides)rod([X+.09,s*(W+.05),5.5+i*.255],[X+.11,s*(W+.05),5.5+i*.255],.022,'steel',6)
 for(const s of sides){b.pipe([[X+.02,s*1.06,5.6],[X+.12,s*1.06,5.62],[X+.12,s*1.06,7.1],[X+.02,s*1.06,7.12]],.022,'accent',10)}
 // Soft seal that the mouth of the bridge closes on.
 b.pipe([[X+.1,-W+.06,Z0+.06],[X+.1,W-.06,Z0+.06],[X+.1,W-.06,Z1-.08],[X+.1,-W+.06,Z1-.08],[X+.1,-W+.06,Z0+.06]],.03,'rubber',10)
}
// Two raked windows under a fold-out visor, and one to look down at the pad.
function cockpit(b,skin,plate){
 const {fine,box,rod}=b
 plate(PI-.62,PI+.62,8.66,9.2,'dark',.03,'dark',4)
 for(const s of sides){
  const c=PI+s*.29
  plate(c-.235,c+.235,8.72,9.14,'brushed',.07,'dark',4)
  b.grid(fine?8:2,fine?4:1,(u,v)=>b.vert(on(c+(u-.5)*(.4-.06*v),8.78+.3*v,.076),'glass'))
  if(fine)for(let k=0;k<5;k++)rod(on(c+(k-2)*.1,9.115,.07),on(c+(k-2)*.1,9.115,.082),.013,'steel',6)
 }
 const n=fine?16:4
 for(const [z,m,f] of [[0,'ivory',1],[-.02,'dark',-1]])b.grid(n,2,(u,v)=>b.vert(on(PI+f*(u-.5)*1.24,9.3+z-.02*v,.02+.42*v),m))
 b.grid(n,1,(u,v)=>b.vert(on(PI+(u-.5)*1.24,9.26-.02+.02*v,.44),'accent'))
 for(const s of sides)rod(on(PI+s*.55,9.0,.03),on(PI+s*.55,9.26,.36),.022,'chrome',10)
}
// Waist thrusters: they take off the forward speed of the approach.
function waist(b,q){
 const {fine,box,rod}=b,at=(d,z,t=0)=>polar(q,5.2+d,z,t)
 box(at(.13,4.76),[.34,.86,.74],'dark',.05,q);box(at(.28,4.76),[.06,.7,.6],'paint',.03,q)
 for(const [t,z,dt,dz,dr] of [[-.2,4.9,-.5,.1,.5],[.2,4.9,.5,.1,.5],[0,4.58,0,-.35,.6]]){
  const p=at(.26,z,t),e=at(.26+.42*dr,z+.42*dz,t+.42*dt)
  rod(p,mix(p,e,.4),.05,'brushed',fine?20:8,.05);rod(mix(p,e,.4),e,.055,'titanium',fine?24:8,.13,false)
  rod(mix(p,e,.98),mix(p,e,.5),.122,'soot',fine?24:8,.045,true)
  if(fine)rod(mix(p,e,.95),e,.134,'steel',24,.137,false)
 }
 if(fine)for(const s of sides)for(const z of [4.5,5.02])rod(at(.31,z,s*.29),at(.325,z,s*.29),.018,'steel',6)
}
function below(b,turn){
 const {fine,box,rod,pipe}=b
 // Heat shield cone round the bell, and four fairings between the legs.
 turn([[1.35,2.36],[1.62,2.42],[2.3,3.1],[2.55,4.02]],'black',fine?64:16)
 turn([[1.3,2.34],[1.36,2.3],[1.64,2.36],[1.66,2.43]],'brushed',fine?64:16)
 for(let i=0;i<4;i++){
  const q=i*PI/2,n=fine?10:3
  // Outer face leans in towards the bell, open at the foot.
  const face=(u,v,d=0)=>{const w=.5-.16*(1-v),r=2.75+2.1*v**.8+d;return polar(q+(u-.5)*2*w*.92,r,2.75+1.32*v)}
  b.grid(n,fine?8:2,(u,v)=>b.vert(face(u,v),i%2?'dark':'char',1,u*3,v*1.4))
  b.grid(n,fine?8:2,(u,v)=>b.vert(face(1-u,v,-.05),'black'))
  b.grid(n,1,(u,v)=>b.vert(face(u,0,-.05*(1-v)),'brushed'))
  if(fine){
   for(const u of [.2,.5,.8])b.grid(1,8,(p,v)=>b.vert(face(u+(p-.5)*.012,v,.006),'brushed'))
   for(let k=0;k<9;k++)for(const u of [.03,.97]){const p=face(u,.06+k*.11,.004);rod(p,plus(p,polar(q,.014,0)),.018,'steel',6)}
  }
 }
 for(const q of around(4,q=>q+PI/4)){
  // Propellant spheres sit in the open quarters behind the legs.
  for(const s of sides){
   const c=polar(q+s*.34,2.55,3.18)
   b.grid(fine?48:10,fine?28:6,(u,v)=>{const a=u*tau,h=(v-.5)*PI,d=[cos(a)*cos(h),sin(a)*cos(h),sin(h)],w=1+.006*sin(9*a+7*h)*sin(5*h+a*3);b.vert(plus(c,d,.6*w),s>0?'gold':'silver',1,a,h)})
   rod(plus(c,[0,0,.55]),plus(c,[0,0,1]),.09,'brushed',12)
   if(fine){pipe([plus(c,[0,0,-.6]),plus(c,[0,0,-.72]),polar(q+s*.3,1.95,2.5),polar(q+s*.36,1.5,2.56)],.035,'brushed',10)}
  }
 }
}
function strut(b,A,B,r,m){
 // Hydraulic ram: sleeve, bright rod, a fork at both ends.
 const {rod,fine}=b,p=t=>mix(A,B,t)
 rod(p(.06),p(.62),r,m,fine?18:6);rod(p(.6),p(.95),r*.56,'chrome',fine?14:6)
 if(!fine)return
 rod(p(.6),p(.64),r*1.16,'dark',18);rod(p(.08),p(.12),r*1.14,'brushed',18)
 const [u]=basis(A,B)
 for(const e of [A,B]){rod(plus(e,u,-r*1.7),plus(e,u,r*1.7),r*.62,'steel',12);b.ball(e,r*1.02,'brushed',14);for(const s of sides)rod(plus(e,u,s*r*1.7),plus(e,u,s*r*2),r*.9,'dark',6)}
}
// The leg folds at a knee: arm out from the hull, shin straight down.
function leg(b,q){
 const {rod,fine,box,pipe}=b,at=(r,z,t=0)=>polar(q,r,z,t)
 shoe(b,q)
 const ankle=at(feet,.36),knee=at(7.42,3.42),root=at(4.28,3.86)
 const shin=t=>mix(ankle,knee,t),arm=t=>mix(root,knee,t)
 const n=fine?28:8
 rod(shin(.03),shin(.34),.09,'chrome',n);rod(shin(.3),shin(.9),.165,'carbon',n,.185)
 rod(shin(.28),shin(.36),.19,'brushed',n);rod(shin(.84),shin(.93),.215,'titanium',n)
 for(const s of sides){
  const off=v=>plus(v,at(0,0,s*.21))
  rod(off(arm(.04)),off(arm(.93)),.105,'ivory',fine?20:6,.088)
  if(!fine)continue
  rod(off(arm(.02)),off(arm(.1)),.135,'brushed',20);rod(off(arm(.86)),off(arm(.95)),.115,'brushed',20)
  rod(off(arm(.5)),off(arm(.53)),.118,'dark',20)
  strut(b,plus(shin(.4),at(0,0,s*.13)),at(5.9,3.38,s*.32),.062,'alloy')
 }
 if(fine)for(let k=0;k<4;k++){const p=arm(.2+k*.2);box(p,[.1,.44,.07],'alloy',.015,q)}
 // Knee: a drum with a cover, root: two lugs under the ring.
 rod(plus(knee,at(0,0,-.36)),plus(knee,at(0,0,.36)),.27,'dark',fine?36:10)
 for(const s of sides){
  rod(plus(knee,at(0,0,s*.36)),plus(knee,at(0,0,s*.42)),.22,'brushed',fine?36:10)
  box(plus(root,at(-.06,.06,s*.22)),[.5,.12,.5],'alloy',.03,q)
  if(fine){rod(plus(knee,at(0,0,s*.42)),plus(knee,at(0,0,s*.45)),.11,'accent',24);for(let k=0;k<6;k++){const a=k*PI/3,p=plus(knee,at(.165*cos(a),.165*sin(a),s*.42));rod(p,plus(p,at(0,0,s*.018)),.02,'steel',6)}}
 }
 rod(plus(root,at(0,0,-.36)),plus(root,at(0,0,.36)),.12,'steel',fine?24:8)
 strut(b,at(3.6,3.02),mix(root,knee,.62),.105,'ivory')
 for(const s of sides)strut(b,polar(q+s*.42,4.3,3.92),plus(arm(.72),at(0,0,s*.24)),.07,'brushed')
 // Foil sleeve over the shin, and the lines that run down to the brake.
 if(fine){
  const [u,v]=basis(ankle,knee)
  b.grid(28,20,(x,y)=>{const t=.4+.42*y,a=x*tau,r=.2+.012*sin(17*y*6+3*sin(2*a))+.008*sin(5*a+y*30);b.vert(plus(plus(shin(t),u,r*cos(a)),v,r*sin(a)),'gold',1,a*.2,y*1.3)})
  for(const s of sides)pipe([at(4.4,3.95,s*.06),at(5.6,3.92,s*.07),at(6.9,3.78,s*.1),at(7.62,3.76,s*.12),at(7.86,3.4,s*.1),at(7.8,2.2,s*.1),at(7.94,1.0,s*.09),at(7.9,.55,s*.08)],s>0?.022:.016,s>0?'black':'steel',10)
  for(const t of [.38,.6,.83])box(plus(shin(t),at(.2,0)),[.06,.26,.06],'alloy',.012,q)
 }
}
const caches=new WeakMap()
// upper: what a passenger's own cabin takes the place of. lower: the ring and
// everything under it, which can be seen from the windows.
export function shuttle(kit,fine=false){
 if(!caches.has(kit))caches.set(kit,new Map())
 const cache=caches.get(kit),id=+fine
 if(!cache.has(id)){
  const b=builder(fine,true);b.window=[];b.lamps=[]
  hull(b)
  const glass=builder(fine,true)
  for(const i of b.window){
   const c=i*PI/4
   glass.grid(fine?12:4,fine?6:2,(u,v)=>{const z=sill+(head-sill)*v,w=half[0]+(half[1]-half[0])*v+.004;glass.vert(on(c+(2*u-1)*w,z,-.11),'glass')})
  }
  const g=b.geometry(),cut=split(g,5.42)
  cache.set(id,{lower:cut[0],upper:cut[1],glass:glass.geometry(),lamps:b.lamps,triangles:b.triangles})
 }
 const parts=cache.get(id),root=new T.Group()
 root.name='shuttle'
 for(const k of ['lower','upper','glass']){
  const mesh=new T.Mesh(parts[k],finish(kit,'crew'))
  mesh.name=k;mesh.castShadow=mesh.receiveShadow=true;root.add(mesh)
  // Seen from inside, the baked cabin stands in for the hull. Its shadow stays,
  // that of the panes too: the blinds are shut on the side of the Sun.
  mesh.onBeforeShadow=()=>mesh.geometry.setDrawRange(0,Infinity)
  mesh.onAfterShadow=()=>{if(mesh.userData.unseen)mesh.geometry.setDrawRange(0,0)}
 }
 root.userData={lamps:parts.lamps,triangles:parts.triangles}
 return root
}
// Triangles by the height of their middle. Both halves share the vertices.
function split(g,z){
 const p=g.attributes.position,all=g.index.array,part=[[],[]]
 for(let i=0;i<all.length;i+=3){
  const m=(p.getZ(all[i])+p.getZ(all[i+1])+p.getZ(all[i+2]))/3
  part[m>z?1:0].push(all[i],all[i+1],all[i+2])
 }
 return part.map(list=>{const q=new T.BufferGeometry();for(const [k,a] of Object.entries(g.attributes))q.setAttribute(k,a);q.setIndex(list);q.boundingBox=g.boundingBox;return q})
}
