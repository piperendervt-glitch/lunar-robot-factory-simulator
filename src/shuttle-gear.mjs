// S04 undercarriage and single, gimballed thrust chamber. The contact
// plates, valve seats, injector and cooling passages are of the L27 family.
import {basis,plus,mix} from './cargo-lander-geometry.mjs'
import {shoe} from './cargo-lander-struts.mjs'
import {engine} from './cargo-lander-thrust.mjs'
import {shuttleSpec} from './shuttle-spec.mjs'

const {sin,cos,PI,hypot}=Math,tau=2*PI,sides=[-1,1]
const polar=(a,r,z,t=0)=>[r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),z]

// Separate jackets, with the folded return standing proud of the barrel.
// Align the ends with the gland faces and put the slack in the middle.
function jacket(b,A,B,r,R,m,seed){
 if(!b.fine){b.rod(A,B,r,m,8,R,false);return}
 const [u,v]=basis(A,B),n=hypot(...plus(A,B,-1))>.6?16:9
 const at=(a,f,d=0)=>{
  const x=tau*a+seed+.074*sin(f*6+seed)
  const h=f+.006*sin(x*7+seed)+.009*cos(3*x-f)
  const flap=.005*cos(21*h+seed+1.62*sin(9*x+4*h))+.006*sin(8*x+35*h+1.3*cos(11*x-4*h))
  const radius=r+(R-r)*f+flap*(.26+.74*sin(f*PI))+d
  return plus(plus(mix(A,B,h),u,radius*cos(x)),v,radius*sin(x))
 }
 b.grid(24,n,(a,f)=>b.vert(at(a,f),m,.98-.11*cos(f*7+seed)))
 b.grid(1,n,(a,f)=>b.vert(at(a*.024,f,.006),'silver'))
 b.grid(4,3,(a,f)=>b.vert(at(.12*a-.047,.22+.042*f,-.006+.014*sin(a*PI)+.009*f*a),'bronze'))
}

// Two stays tie the piston housing to separate bottom stringers. The
// over-centre link folds inboard and locks against a saddle on the stay.
function stay(b,q,p,s){
 const {rod,ball,fine}=b
 const A=p(.272,0,.232*s),B=polar(q,4.26,1.52,1.64*s),line=t=>mix(A,B,t)
 const D=p(.435,-.155,.156*s),E=line(.52)
 const K=plus(mix(D,E,.38),[0,0,.103])
 if(!fine){
  rod(A,B,.089,'gold',6,.077,false)
  b.pipe([D,K,E],.043,'dark',4)
  return
 }
 const section=(a,h,r,m,to=r,n=12)=>rod(line(a),line(h),r,m,n,to,false)
 section(.029,.965,.068,'carbon',.059)
 section(.106,.825,.084,'gold',.076)
 for(const [a,h,r,t,m] of [[.088,.12,.068,.091,'steel'],[.483,.503,.086,.088,'brushed'],
  [.503,.537,.098,.098,'dark'],[.537,.558,.09,.085,'brushed'],
  [.784,.803,.08,.081,'steel'],[.817,.849,.084,.059,'alloy']]){
  section(a-.002,a,.059,m,r)
  section(a,h,r,m,t)
  section(h,h+.002,t,m,.058)
 }
 // Exposed trim nuts, forked eyes, and a pin passing through each end.
 const [u,v]=basis(A,B)
 for(const end of [0,1]){
  const l=(t,x=0,y=0)=>plus(plus(line(end?1-t:t),u,x),v,y)
  rod(l(.013),l(.069),.045,'steel',10)
  rod(l(.053),l(.07),.067,'titanium',6)
  rod(l(.035),l(.047),.058,'brushed',6)
  ball(l(0),.081,'chrome',10)
  for(const side of sides){
   rod(l(0,.075*side),l(.036,.034*side),.036,'alloy',8,.028)
   rod(l(0,.051*side),l(0,.098*side),.062,'brushed',10)
  }
  rod(l(0,-.104),l(0,.116),.028,'dark',10)
  rod(l(0,.112),l(0,.123),.032,'steel',6)
 }
 const [,,axis]=basis(E,K),lug=plus(E,axis,.124)
 rod(E,lug,.057,'steel',10)
 rod(p(.435,-.09,.105*s),D,.056,'brushed',10)
 rod(D,K,.052,'carbon',10,.042)
 rod(mix(D,K,.13),mix(D,K,.25),.057,'brushed',12)
 rod(lug,K,.033,'alloy',10)
 rod(mix(lug,K,.39),mix(lug,K,.9),.041,'chrome',12)
 for(const c of [D,K,lug]){
  const pin=t=>plus(c,u,t)
  rod(pin(-.071),pin(.071),.063,'brushed',12)
  rod(pin(-.084),pin(.082),.033,'dark',6)
 }
 b.pipe([plus(K,u,.085),plus(K,v,.079),plus(mix(K,lug,.18),v,.066),mix(K,lug,.29)],.009,'steel',6)
}

function leg(b,q){
 const {rod,ball,box,fine}=b,at=(r,z,t)=>polar(q,r,z,t)
 const foot=at(shuttleSpec.feet,.34),head=at(5.28,4.62)
 const [,,w]=basis(foot,head),radial=-w[0]*cos(q)-w[1]*sin(q)
 const p=(f,d=0,t=0)=>plus(mix(foot,head,f),at(d*w[2],d*radial,t))
 const shaft=(a,h,r,m,t=r,n=22)=>rod(p(a),p(h),r,m,n,t)
 shoe(b,q)
 // The wiping lip stops at .184. The lower shoulder ends at .067,
 // leaving .501 m of vertical compression before the faces touch.
 shaft(.014,.063,.13,'brushed',.105)
 shaft(.049,.223,.091,'chrome')
 shaft(.061,.067,.119,'steel')
 shaft(.184,.222,.134,'dark',.163)
 shaft(.216,.363,.155,'brushed',.168)
 shaft(.345,.932,.148,'carbon',.16)
 shaft(.902,.965,.17,'titanium',.117)
 shaft(.95,1,.116,'brushed',.143)
 jacket(b,p(.359),p(.57),.168,.172,'gold',q+.32)
 jacket(b,p(.623),p(.706),.173,.176,'silver',q-1.4)
 jacket(b,p(.718),p(.907),.171,.181,'gold',q+.72)
 if(fine){
  for(const [a,h,r,m] of [[.184,.008,.139,'rubber'],[.193,.007,.149,'brushed'],
   [.214,.012,.166,'alloy'],[.231,.03,.164,'titanium'],[.264,.031,.174,'dark'],
   [.296,.008,.17,'steel'],[.344,.014,.177,'brushed'],[.563,.015,.18,'alloy'],
   [.578,.027,.164,'chrome'],[.607,.018,.182,'steel'],[.7,.02,.183,'dark'],
   [.9,.014,.19,'steel'],[.923,.009,.161,'black']])shaft(a,a+h,r,m)
 }
 // Trunnions at the deck and at the two-stay pivot.
 ball(head,.222,'chrome',22)
 const top=(t,r=0,z=0)=>plus(head,at(r,z,t))
 rod(top(-.394),top(.394),.098,'dark',24)
 const cross=t=>p(.272,0,t)
 rod(cross(-.337),cross(.337),.077,'steel',20)
 for(const s of sides){
  box(top(.269*s,-.139),[.48,.115,.418],'alloy',.038,q)
  box(cross(.156*s),[.198,.106,.214],'alloy',.018,q)
  rod(cross(.286*s),cross(.351*s),fine?.098:.117,'dark',16)
  stay(b,q,p,s)
  rod(top(.216*s),top(.344*s),.183,'brushed',24)
  if(!fine)continue
  rod(top(.346*s),top(.37*s),.139,'carbon',20)
  rod(top(.366*s),top(.383*s),.112,'chrome',20)
  rod(top(.379*s),top(.408*s),.066,'steel',6)
  for(const z of [-.132,.132])rod(top(.321*s,-.274,z),top(.364*s,-.274,z),.031,'steel',6)
  rod(cross(.335*s),cross(.354*s),.088,'brushed',16)
  rod(cross(.35*s),cross(.369*s),.059,'steel',6)
  // The lower lever folds against the back of the upper fork at full extension.
  const arm=t=>p(t,-.055,.164*s)
  const elbow=p(.362,-.036,.263*s)
  rod(arm(.305),elbow,.029,'brushed',8)
  rod(elbow,arm(.424),.026,'titanium',8)
  rod(plus(elbow,at(-.055,0)),plus(elbow,at(.05,0)),.04,'steel',10)
 }
 // Route a pressure line and the deployment switch lead off the sliding
 // portion. Split clamps keep the lines off both ends of every jacket.
 const run=[p(.219,.144,.04),p(.25,.176,.089),p(.315,.162,.121),p(.353,.15,.125),
  p(.479,.166,.12),p(.575,.153,.139),p(.714,.161,.125),p(.904,.164,.126),p(.957,.108,.138),top(.253)]
 if(!fine){b.pipe([run[0],run[1],run[2],run[7],run[9]],.026,'black',4);return}
 b.pipe(run,.016,'black',8)
 b.pipe(run.map(pt=>plus(pt,at(.015,.009,-.03))),.01,'steel',6)
 for(const i of [1,3,5,6,7,8]){
  const pt=run[i]
  rod(plus(pt,at(-.067,-.033,-.045)),plus(pt,at(.013,.007,.009)),.031,'alloy',10)
  rod(plus(pt,at(.012,.007,.005)),plus(pt,at(.026,.014,.014)),.015,'steel',6)
 }
}
export function legs(b){
 for(let i=0;i<4;i++)leg(b,(i+.5)*PI/2)
}

// Scale the L27 thrust chamber at its exit plane. This keeps the common
// three ram mounts in register with the shuttle's larger thermal shield.
export function mainEngine(b){
 const k=1.15/.689,exit=.950001
 if(!b.fine){distantEngine(b,k,exit);return}
 const at=([x,y,z])=>[k*x,k*y,exit+k*z]
 engine({
  fine:true,
  vert:(p,...args)=>b.vert(at(p),...args),
  grid:b.grid,
  box:(p,size,m,d,q)=>b.box(at(p),size.map(a=>k*a),m,d*k,q),
  ball:(p,r,m,n)=>b.ball(at(p),r*k,m,n),
  rod:(p,q,r,m,n,t=r,c)=>b.rod(at(p),at(q),k*r,m,n,k*t,c),
  pipe:(path,r,m,n)=>b.pipe(path.map(at),k*r,m,n)
 },[0,0,0])
 shield(b)
}

// The three external coolant pipes and the projecting forks remain on the
// far model. At an oblique angle they stand well clear of the bell.
function distantEngine(b,k,exit){
 const point=(a,r,h,t=0)=>polar(a,k*r,exit+k*h,k*t)
 const turn=(n,profile,m)=>b.grid(n,profile.length-1,(u,v,i,j)=>b.vert(point(tau*u,...profile[j]),m))
 turn(20,[[.741,0],[.742,.085],[.717,.19],[.687,.315],[.555,.568],[.48,.68],[.36,.8]],'alloy')
 turn(20,[[0,.93],[.2,.93],[.47,.588],[.632,.303],[.689,0],[.741,0]],'titanium')
 for(let i=0;i<3;i++){
  const a=.1+i*tau/3,q=a+.72
  b.pipe([[.734,.022],[.767,.119],[.714,.358],[.578,.611],[.466,.81]]
   .map(([r,h])=>point(q+.18*(h-.043),r,h)),.054,'steel',4)
  b.rod(point(a,.489,.687),point(a,.782,.719),.092,'brushed',6)
  b.box(point(a,.787,.761),[.202,.286,.27],'alloy',0,a)
  b.rod(point(a,.782,.719,-.113),point(a,.782,.719,.113),.045,'dark',4)
  b.pipe([[.655,.65],[.692,.619],[.81,.638],[.846,.676],[.846,.79]].map(c=>point(a,...c)),.021,'steel',4)
  const f=q-.004
  b.pipe([polar(f,.826,2.08),polar(f,1.447,2.197),polar(f,1.552,2.334)],.043,'brushed',4)
  b.box(polar(f,1.55,2.268,.031),[.146,.218,.094],'alloy',0,f)
 }
 shield(b)
}

function shield(b){
 const {rod,box,grid,fine}=b
 const roll=(profile,m,n=64)=>grid(fine?n:32,profile.length-1,(u,v,i,j)=>{
  const [r,h]=profile[j]
  b.vert(polar(tau*u,r,h),m,1,tau*u*r,h)
 })
 // A clear centre allows a sight line from below up to the injector.
 roll([[.675,2.265],[1.37,2.32],[1.806,2.394],[1.806,2.54]],'black')
 if(!fine){
  roll([[1.29,2.246],[1.82,2.332],[1.82,2.414]],'silver')
  return
 }
 // Pleated carbon boot around the gimbal and a bolted compression ring.
 grid(96,8,(u,v)=>{
  const a=u*tau,r=.682+.676*v
  const crease=.025*sin(27*a+3*v)+.013*cos(39*a-4*v+sin(13*a))
  const h=2.224+.062*v+sin(PI*v)*(crease-.025)
  b.vert(polar(a,r,h),'char',.6+.4*sin(PI*v),a*.88,r)
 })
 roll([[.665,2.245],[.676,2.194],[.71,2.19],[.724,2.203],[.717,2.246]],'steel')
 roll([[1.29,2.309],[1.29,2.264],[1.346,2.25],[1.38,2.262],[1.38,2.319]],'brushed')
 roll([[1.744,2.379],[1.778,2.33],[1.811,2.329],[1.831,2.347],[1.831,2.408],[1.8,2.42]],'steel')
 // Lap the silver panels over the copper backing. Fold the returns under
 // the fasteners and let the unsupported middle sag toward the floor.
 for(let i=0;i<12;i++){
  const q=i*PI/6+.1
  const pt=(u,v,d=0)=>{
   const a=q+u*PI/6,r=1.357+.44*v
   const wrinkle=.014*sin(16*v+23*a+sin(32*a))+.008*cos(31*a-8*v)
   const h=2.281+.067*v-sin(PI*u)*sin(PI*v)*(.042+wrinkle)
   return polar(a,r,h+d)
  }
  grid(8,6,(u,v)=>b.vert(pt(u,v),i%4?'silver':'copper',.71+.29*sin(PI*u)))
  grid(1,6,(u,v)=>b.vert(pt(.048*u,v,-.01),'titanium'))
  for(const v of [.25,.73])rod(pt(.024,v,.011),pt(.024,v,-.025),.014,'brushed',6)
  for(const a of [q,q+PI/12])rod(polar(a,1.334,2.26),polar(a,1.334,2.227),.024,'alloy',6)
  if(i%4!==1)continue
  const a=q+.196
  const fittings=[[.748,2.084],[.818,2.084],[1.07,2.145],[1.447,2.197],[1.52,2.239],[1.552,2.334]]
  // The three outside cooling lines continue over the gimbal boot.
  b.pipe(fittings.map(([r,h])=>polar(a,r,h)),.036,'brushed',10)
  b.pipe(fittings.map(([r,h])=>polar(a,r,h,.072)),.016,'carbon',8)
  box(polar(a,1.55,2.268,.031),[.146,.218,.094],'alloy',.012,a)
  for(const s of sides)rod(polar(a,1.55,2.227,.032+s*.077),polar(a,1.55,2.202,.032+s*.077),.018,'steel',6)
 }
}
