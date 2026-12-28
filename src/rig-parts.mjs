// Parts that every working machine of the yard shares: the driven wheel,
// the electric ram, lamps, camera head and grab rails. SI.
import {box as B,cyl as C,rod as R,group,tilt,lathe,along,place} from './mesh.mjs'
import {plate,soft,round,slot,lay,at,pipe,hose,studs,flank,end,profile,figures,stripes} from './forge.mjs'

// Enamel colours can be made on the spot: roasted ilmenite gives the ochre,
// iron oxide the red, anorthite and titania the white, scale the black.
export const amber='b86e08',coal='2f3438',red='9a1c0c',white='e3e2dc',film='b99f63',turned='b9bdc0',
 worn='7f7b74',shell='5c5a56',lead='1c1e20',foil='e8aa42',lens='112333',glass='050911',lampface='f2f0e6',cloth='dcdcd8',steel='bdc4c8'
export const both=[-1,1],tau=2*Math.PI
export const {PI,cos,sin,hypot,min,max}=Math
export const spin=(n,fn,from=0)=>{for(let i=0;i<n;i++)group([0,0,0],from+tau*i/n,()=>fn(i))}
export const hoop=(lo,hi,r,t,tint,n,b=0)=>lathe(b?[[lo,r-t],[lo,r-b],[lo+b,r],[hi-b,r],[hi,r-b],[hi,r-t],[lo,r-t]]:
 [[lo,r-t],[lo,r],[hi,r],[hi,r-t],[lo,r-t]],tint,n)
// Turned flange with its screws. Local z is the axis, the face looks up.
export function flange(r,h,tint,n,l,head=.045*r){
 C(0,0,h/2,r,h,tint,l===2?32:l?16:8,l===2?.18*h:0)
 if(l===2)studs(n,.84*r,h,head,turned)
}

// ---- wheel ------------------------------------------------------------
// 2.2 m across the bars and 0.8 m wide, for a turned axle on z. +z faces
// outboard. A cut disc carries two deep hoops and a rolled skin. Bent bars
// on the skin bite, and shed the soil towards both edges.
export const bars=30
export function wheel(l){
 if(!l){C(0,0,0,1.1,.8,'454e56',30);C(0,0,.05,.8,.72,amber,14);C(0,0,.41,.33,.06,coal,8);return}
 const fine=l===2,n=fine?60:30
 for(const s of both){
  hoop(s*.31-.055,s*.31+.055,1.043,.115,coal,n,fine?.014:0)
  if(fine)hoop(s*.31-.075,s*.31+.075,.952,.03,worn,n)
 }
 // Thin rolled skin that the bars are riveted to.
 hoop(-.37,.37,1.024,.016,shell,n)
 spin(bars,i=>{
  // Each bar is a folded strip: two legs meet in a point, ends turned down.
  for(const s of both)tilt([1.0655,0,s*.2],s*.33,()=>{
   B(0,0,0,.069,.1,.425,'454e56',fine?.02:0)
   if(fine)B(-.037,0,s*.105,.03,.15,.13,coal)
  })
 })
 // The disc. Six windows leave spokes that widen towards the rim.
 const window=(a0,a1,r0,r1)=>soft([[r0,a0+.05],[r1,a0],[r1,(a0+a1)/2],[r1,a1],[r0,a1-.05]].map(([r,a])=>[r*cos(a),r*sin(a)]),fine?.07:.03,fine?4:1)
 const holes=Array.from({length:6},(_,i)=>window(tau*i/6+.16,tau*(i+1)/6-.16,.5,.84))
 at([0,0,.16],()=>plate(round(0,0,.93,fine?48:24),fine?.05:.07,amber,{holes,bev:fine?.008:0}))
 if(fine){
  at([0,0,-.2],()=>plate(round(0,0,.93,36),.035,amber,{holes}))
  spin(6,()=>{
   profile(0,()=>plate([[.36,.13],[.36,.31],[.5,.25],[.9,.2],[.9,.13]],.04,amber))
   profile(0,()=>plate([[.36,-.17],[.36,.13],[.92,.13],[.92,-.17]],.03,coal))
  })
  // Clamping ring of the tyre with its screws.
  at([0,0,.345],()=>{hoop(0,.026,.985,.075,turned,60,.005);studs(30,.948,.026,.016,coal)})
 }else hoop(.33,.37,.985,.09,turned,n)
 // Drive in the hub: motor inboard, gear ring, output flange, cap.
 lathe([[-.42,0],[-.42,.27],[-.36,.3],[-.18,.3],[-.16,.37],[.2,.37],[.24,.34],[.29,.34],[.3,.25],[.36,.23],[.375,0]],coal,fine?32:12)
 if(fine){
  at([0,0,.29],()=>{hoop(0,.018,.335,.07,turned,40,.004);studs(12,.3,.018,.024,coal)})
  spin(16,()=>B(.305,0,-.27,.03,.02,.15,'454e56'))
  at([0,0,.372],()=>{C(0,0,.012,.15,.024,red,28,.006);studs(6,.11,.024,.018,turned);C(0,0,.034,.045,.02,turned,12)})
 }else C(0,0,.385,.15,.03,red,12)
}

// ---- electric ram -----------------------------------------------------
// Screw jack: gearbox and motor beside the sleeve at its foot, a chromed
// rod out of a wiped gland. The eye of either half is at its origin.
export function eye(r,w,l,tint=coal){
 lay([0,0,0],'x',()=>{
  C(0,0,0,r,w,tint,l===2?20:10,l===2?.08*w:0)
  if(!l)return
  C(0,0,0,.52*r,w+.05,turned,l===2?16:8,.01)
 })
}
export function sleeve(l,L=1.14,k=1){
 const n=l===2?22:l?12:6
 eye(.12*k,.13*k,l)
 lathe([[.07*k,0],[.07*k,.085*k],[.16*k,.125*k],[.33*k,.125*k],[.35*k,.1*k],[L-.13*k,.1*k],[L-.12*k,.118*k],[L-.01,.118*k],[L,.075*k],[L,0]],white,n)
 if(!l)return
 hoop(L-.09*k,L-.05*k,.124*k,.02*k,coal,n)
 // Motor folded back along the sleeve on the same gearbox.
 B(0,-.12*k,.245*k,.2*k,.32*k,.17*k,coal,.04*k,l===2?.012:0)
 C(0,-.215*k,.5*k,.078*k,.38*k,'454e56',n,l===2?.012:0)
 if(l!==2)return
 at([0,-.215*k,0],()=>{for(let j=0;j<6;j++)hoop((.37+.047*j)*k,(.386+.047*j)*k,.089*k,.014*k,coal,20)
  C(0,0,.7*k,.06*k,.03*k,red,14,.005)})
 hose([[.03*k,-.27*k,.62*k],[.06*k,-.31*k,.45*k],[.07*k,-.29*k,.2*k],[.05*k,-.16*k,.05*k]],.016,lead,6)
 at([0,0,.335*k],()=>studs(8,.112*k,0,.012,turned))
}
export function plunger(l,L=1.12,k=1){
 const n=l===2?20:l?10:6
 eye(.12*k,.13*k,l)
 lathe([[.06*k,0],[.06*k,.088*k],[.17*k,.088*k],[.19*k,.058*k],[L,.058*k],[L,0]],turned,n)
 if(l===2)hoop(.1*k,.15*k,.098*k,.03*k,coal,16)
}
// The two halves drawn between their pins, for machines drawn in one piece.
export function ram(a,b,l,k=1,pin){
 along(a,b,L=>{
  const f=max(.53*L+.03,.62*L-.1*k)
  sleeve(l,f,k)
  tilt([0,0,L],PI,()=>plunger(l,f,k))
 },pin)
}

// ---- lamps, cameras, rails --------------------------------------------
// Work lamp: finned housing, bezel and visor. It looks along +x.
export function lamp(p,l,r=.11){
 lay(p,'x',()=>{
  lathe([[-1.5*r,0],[-1.5*r,.62*r],[-.5*r,1.05*r],[0,1.12*r],[.12*r,1.12*r],[.12*r,.92*r],[.02*r,.9*r]],coal,l===2?18:8)
  C(0,0,.01*r,.9*r,.05*r,lampface,l===2?18:8)
  if(l===2)for(let j=0;j<3;j++)hoop((-1.3+.25*j)*r,(-1.2+.25*j)*r,(1+.1*j)*r,.3*r,'454e56',14)
 })
}
// Pan head with two eyes, a ranging window and a visor, looking along +x.
export function head(l){
 const fine=l===2
 C(-.12,0,-.24,.075,.16,coal,fine?20:8,fine?.01:0)
 C(-.12,0,-.15,.12,.05,turned,fine?24:8,fine?.008:0)
 profile(0,()=>plate(soft([[-.34,-.13],[.02,-.13],[.06,-.06],[.06,.12],[-.3,.12],[-.34,.06]],.03,3),.62,white,{bev:fine?.02:0}))
 B(-.12,0,.137,.5,.68,.02,white,fine?.04:0)
 for(const s of both)lay([.06,.2*s,.01],'x',()=>{
  lathe([[-.02,.085],[.035,.085],[.035,.064],[.012,.06]],coal,fine?28:10)
  C(0,0,.01,.06,.012,glass,fine?24:10)
  if(fine)hoop(.012,.016,.045,.004,turned,20)
 })
 lay([.06,0,.02],'x',()=>{C(0,0,.012,.045,.024,coal,fine?20:8);C(0,0,.026,.033,.006,lens,fine?20:8)})
 if(!fine)return
 for(const s of both){
  B(-.14,s*.319,-.01,.2,.012,.13,coal,.02)
  for(let j=0;j<5;j++)B(-.14,s*.328,-.055+.023*j,.17,.012,.008,'454e56')
 }
 for(const s of both)for(const t of both)lay([.06,.283*s,t*.09],'x',()=>C(0,0,.004,.009,.008,turned,6))
 hose([[-.34,.12,-.04],[-.42,.14,-.06],[-.42,.1,-.22],[-.25,.05,-.32]],.016,lead,7)
}
// Whip aerials and a turning beacon.
export function aerial(p,h,l){
 const [x,y,z]=p
 C(x,y,z+.03,.035,.06,coal,l===2?12:6);R([x,y,z],[x,y,z+h],l===2?.007:.014,lead,l===2?6:4)
}
export function beacon(p,l){
 at(p,()=>{C(0,0,.025,.065,.05,coal,l===2?20:8);lathe([[.05,.05],[.12,.05],[.145,.035],[.15,0]],red,l===2?20:8)})
}
// Ladder with round rungs between two bent stringers. Path runs upwards.
export function ladder(path,w,l,tint=amber,axis=[1,0,0]){
 const off=(p,k)=>p.map((v,i)=>v+axis[i]*k)
 for(const s of both)pipe(path.map(p=>off(p,s*w/2)),l===2?.022:.03,tint,.1,l===2?10:5,l===2?4:1)
 if(!l)return
 let left=.15
 for(let i=0;i<path.length-1;i++){
  const [a,b]=[path[i],path[i+1]],d=hypot(...a.map((v,j)=>b[j]-v))
  for(let s=left;s<d;s+=.27){const p=a.map((v,j)=>v+(b[j]-v)*s/d);R(off(p,-w/2),off(p,w/2),l===2?.017:.024,turned,l===2?8:5)}
  left=.27-(d-left)%.27
 }
}
// Louvred cover on a face, w by h about the origin, for air-less cooling:
// each blade is a radiating strip that looks at the sky.
export function louvres(w,h,n,l,tint=white){
 plate(soft([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],.02,2),.02,coal)
 if(l)for(let j=0;j<n;j++){
  const y=-h/2+h*(j+.5)/n
  tilt([0,y,.022],.6,()=>B(0,0,0,.94*w,.8*h/n,.008,tint))
 }
}
// ---- lifting gear ---------------------------------------------------------
// Grooved sheave about local z.
export function sheave(r,w,l,tint=coal){
 const h=w/2
 if(!l){C(0,0,0,r,w,tint,10);return}
 lathe([[-h,.76*r],[-h,r],[-.55*h,r],[0,r-.55*w],[.55*h,r],[h,r],[h,.76*r],[-h,.76*r]],tint,l===2?32:14)
 plate(round(0,0,.78*r,l===2?28:12),.4*w,tint,{holes:l===2?Array.from({length:6},(_,i)=>round(.5*r*cos(tau*i/6),.5*r*sin(tau*i/6),.15*r,10)):[]})
 C(0,0,0,.26*r,1.15*w,turned,l===2?18:8,l===2?.1*w:0)
}
// Grooved rope drum about local z between two bearing plates, with its
// gear at one end and the motor and brake behind that.
export function winch(r,L,l,rope='4b4d4e'){
 const n=l===2?30:l?14:8
 C(0,0,0,r,L,rope,n)
 for(const s of both)C(0,0,s*(L/2+.02),1.32*r,.04,coal,n,l===2?.008:0)
 if(l===2)for(let j=0;j<Math.floor(L/.09);j++)hoop(-L/2+.09*j+.02,-L/2+.09*j+.068,r+.012,.03,j%7===6?coal:rope,26)
 C(0,0,L/2+.16,1.12*r,.22,white,n,l===2?.03:0)
 C(0,0,L/2+.42,.62*r,.36,coal,n,l===2?.02:0)
 if(!l)return
 if(l===2){
  for(let j=0;j<6;j++)hoop(L/2+.3+.045*j,L/2+.318+.045*j,.72*r,.12*r,coal,22)
  at([0,0,L/2+.27],()=>studs(12,.98*r,0,.02,turned))
  at([0,0,L/2+.6],()=>studs(6,.36*r,0,.02,turned))
 }
 C(0,0,L/2+.62,.3*r,.05,red,l===2?16:8)
}
// Guard over a wheel whose axle lies along y. The angles run from the
// vertical, forward positive. t is the side the rolled edge faces.
export function guard([x,z],r,y0,y1,t,l,from=-1.25,to=1.25,tint=white){
 const b=[[y0,r-.012],[y0,r],[y1-.035,r],[y1,r-.03],[y1,r-.085],[y1-.012,r-.085],[y1-.012,r-.036],[y1-.04,r-.012]]
 const q=t>0?b:b.map(([y,v])=>[-y,v]).reverse()
 lay([x,0,z],'y',()=>lathe([...q,q[0]],tint,l===2?26:l?10:5,from,to-from))
}
// Equipment case with a chamfered roof, doors on one flank and a radiator
// on top. s is the side of the doors.
export function locker([x0,x1],[y0,y1],[z0,z1],s,l,{doors=2,text='',size=.14}={}){
 const fine=l===2,c=.1,y=(y0+y1)/2,w=y1-y0,x=(x0+x1)/2,L=x1-x0,h=z1-z0,face=s>0?y1:y0
 profile(y,()=>plate(soft([[x0,z0],[x1,z0],[x1,z1-c],[x1-c,z1],[x0+c,z1],[x0,z1-c]],.03,2),w,white,{bev:fine?.022:0}))
 B(x,y,z0-.03,L-.12,w-.1,.08,coal)
 at([x,y,z1+.012],()=>louvres(L-.34,w-.22,Math.max(4,Math.round((w-.22)/.075)),l))
 if(!l)return
 flank([x,face,(z0+z1-c)/2],s,()=>{
  const d=(L-.16)/doors,H=h-c-.16
  for(let i=0;i<doors;i++)at([(i-(doors-1)/2)*d,0,.004],()=>{
   plate(slot(0,0,d-.05,H,.05,3),.014,white,{bev:fine?.004:0})
   if(!fine)return
   const k=i%2?1:-1
   for(const v of both)B(k*(d/2-.06),v*.32*H,.012,.03,.09,.02,coal,.006)
   B(-k*(d/2-.07),0,.014,.03,.12,.02,coal,.008)
   for(let j=0;j<4;j++)B(0,-.36*H+.035*j,.01,.5*d,.012,.01,coal)
  })
  if(text)at([doors%2?0:-d/2,.27*H,.0125],()=>figures(text,min(size,(d-.24)/(.95*text.length)),coal))
  at([0,-(h-c)/2+.035,.001],()=>stripes(L-.1,.055,amber,.15))
 })
}
// Stand for one suited operator: floor, rails, console and a sunshade. The
// origin is the middle of the floor and the operator looks along +x.
export function station(l,{w=1.1,d=1.15}={}){
 const fine=l===2,n=fine?12:6
 grate(-d/2,d/2,-w/2,w/2,0,l)
 for(const s of both){
  const p=[[-d/2+.03,s*(w/2-.03),0],[-d/2+.03,s*(w/2-.03),2.2]],q=[[d/2-.03,s*(w/2-.03),0],[d/2-.03,s*(w/2-.03),1.35],[d/2-.2,s*(w/2-.03),2.24]]
  pipe(p,.028,amber,.1,n);pipe(q,.028,amber,.25,n)
  for(const z of [.55,1.05])R([-d/2+.03,s*(w/2-.03),z],[d/2-.03,s*(w/2-.03),z],.018,amber,n)
 }
 for(const z of [.55,1.05])R([d/2-.03,-w/2+.03,z],[d/2-.03,w/2-.03,z],.018,amber,n)
 // Roof of quilted cloth over a sheet, turned down at the front.
 profile(0,()=>plate(soft([[-d/2-.08,2.22],[d/2+.02,2.24],[d/2+.2,2.12],[d/2+.22,2.15],[d/2+.05,2.3],[-d/2-.08,2.29]],.02,2),w+.14,white,{bev:fine?.01:0}))
 if(!l)return
 // Console with two displays, hand controllers and a rest for the hips.
 C(d/2-.24,0,.45,.05,.9,coal,n);B(d/2-.24,0,.02,.24,.24,.03,coal,.03)
 group([d/2-.2,0,1.0],0,()=>{
  profile(0,()=>plate(soft([[-.12,-.08],[.1,-.08],[.12,.12],[.04,.3],[-.02,.3],[-.14,.02]],.03,2),.62,coal,{bev:fine?.012:0}))
  if(!fine)return
  for(const s of both){
   place([-.075,s*.15,.165],[0,-1,0],[.394,0,.919],[-.919,0,.394],()=>{plate(slot(0,0,.24,.17,.015,2),.012,lens)})
   C(-.2,s*.3,.03,.02,.16,lead,10);C(-.2,s*.3,.12,.026,.05,red,10);B(-.13,s*.3,-.05,.2,.06,.03,coal)
  }
 })
 if(fine)pipe([[-d/2+.05,-w/2+.05,1.0],[-.1,-.3,1.0],[-.1,.3,1.0],[-d/2+.05,w/2-.05,1.0]],.035,lead,.18,10)
 for(const s of both)lamp([d/2+.16,s*(w/2-.12),2.07],l,.065)
}
// Open grating with toe boards.
export function grate(x0,x1,y0,y1,z,l,edge=amber){
 const X=(x0+x1)/2,Y=(y0+y1)/2,W=x1-x0,D=y1-y0
 B(X,Y,z-.035,W,D,.02,'454e56')
 for(const s of both){B(X,Y+s*D/2,z-.01,W+.05,.04,.1,edge);B(X+s*W/2,Y,z-.01,.04,D,.1,edge)}
 if(l!==2)return
 const a=Math.round(W/.12),b=Math.round(D/.19)
 for(let i=1;i<a;i++)B(x0+W*i/a,Y,z-.014,.018,D-.04,.024,worn)
 for(let i=1;i<b;i++)B(X,y0+D*i/b,z-.013,W-.04,.012,.022,worn)
}
