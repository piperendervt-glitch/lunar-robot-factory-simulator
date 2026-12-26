import {basis,mix,plus} from './cargo-lander-geometry.mjs'

const {cos,sin,PI,hypot}=Math,tau=2*PI,sides=[-1,1]
const around=(n,fn)=>Array.from({length:n},(_,i)=>fn(tau*i/n,i))
const radial=q=>(r,z,t=0)=>[r*cos(q)-t*sin(q),r*sin(q)+t*cos(q),z]

// Turn a section around the optical or nozzle axis. The profile doubles
// back inside the barrel so the recessed surfaces really are occluded.
function turned(b,start,end,profile,n=32){
 const [u,v,w]=basis(start,end)
 const at=(h,r=0,a=0)=>plus(plus(plus(start,w,h),u,r*cos(a)),v,r*sin(a))
 for(let j=1;j<profile.length;j++){
  const [h,r]=profile[j-1],[z,d,m]=profile[j],l=hypot(z-h,d-r)
  b.grid(n,1,(x,y)=>{
   const a=x*tau,q=(z-h)/l
   const normal=plus(plus(w.map(k=>k*(r-d)/l),u,q*cos(a)),v,q*sin(a))
   b.vert(y?at(z,d,a):at(h,r,a),m,1,a*(d+r)*.5,y?z:h,normal)
  })
 }
 return at
}

// A single continuous spherical coated window inside each retaining ring.
function lens(b,on,h,r,depth){
 const R=(r*r+depth*depth)/(2*depth),z=h+depth-R
 const centre=on(z)
 b.grid(40,6,(u,v)=>{
  const d=(1-v)*r,p=on(z+Math.sqrt(R*R-d*d),d,u*tau)
  b.vert(p,'glass',1,u,v,p.map((x,i)=>(x-centre[i])/R))
 })
}

// Wrap the three-valve manifold in a single jacket. Around the long
// perimeter a pair of draw tapes catches the folds at either end.
function jacket(b,at,q){
 const loop=[]
 around(4,a=>{
  const t=.35*Math.sign(cos(a+PI/4)),z=.28*Math.sign(sin(a+PI/4))
  for(let i=0;i<=2;i++)loop.push([t+.041*cos(a+PI*i/4),z+.041*sin(a+PI*i/4)])
 })
 const seam=loop.flatMap((p,i)=>[p,mix(p,loop[(i+1)%12],.5)])
 const courses=[[4.055,0],[4.055,.94],[4.088,1],[4.117,.99],[4.21,1],[4.32,1],
  [4.397,.99],[4.422,1],[4.455,.965],[4.462,.88],[4.462,.52],[4.462,0]]
 b.grid(seam.length,courses.length-1,(u,v,i,j)=>{
  const [r,f]=courses[j],k=i%seam.length,[t,z]=seam[k]
  const wave=sin(15*k+3*j+q)+.7*sin(2*k+6*j+q)
  const a=f*(1+wave*(j===4||j===5?.009:.002))
  b.vert(at(r+(j>8?.002*wave*f:0),7.19+a*z,a*t),'silver',
   (.86+.095*wave)*(j===3||j===6?.62:1))
 })
 // Roll both edges of the overlap back into the top of the jacket.
 b.grid(6,3,(u,v)=>b.vert(at(4.093+.318*u,7.502+.02*sin(PI*v)*sin(PI*u)**.25,
  v*.057-.019),'gold'))
}

function reaction(b,q,mark){
 const {box,rod,pipe,fine}=b,at=radial(q)
 if(fine){
  jacket(b,at,q)
  box(at(3.94,7.19),[.282,.35,.326],'gold',.02,q)
  for(const [t,z] of [[-.32,6.929],[.32,6.929],[0,7.436]]){
   // The two open truss bays have their bulkhead 12 cm further in.
   const r=t&&cos(q)<0?3.84:4.003
   const end=at(4.08,z+(t?.045:-.045),t*.75)
   box(at(r-.046,z,t),[.092,.173,.118],'dark',.008,q)
   rod(at(r-.005,z,t),end,.048,'brushed',12,.036)
   for(const s of sides)rod(at(r-.002,z,t+s*.067),at(r+.014,z,t+s*.067),.014,'steel',6)
  }
  box(at(4.465,7.411),[.016,.435,.113],'ivory',.006,q)
  mark(b,at(4.475,7.411),q,.386,.087,'CAUTION')
  for(const s of sides){
   box(at(4.322,7.418,.392*s),[.107,.034,.093],'alloy',.007,q)
   rod(at(4.32,7.418,.408*s),at(4.32,7.418,.467*s),.03,'steel',8)
   pipe([at(4.32,7.418,.464*s),at(4.291,7.418,.49*s),at(4.194,7.402,.508*s),
    at(4.091,7.345,.551*s),at(4.044,7.304,.56*s),at(3.79,7.304,.56*s)],.016,'black')
  }
 }else box(at(4.119,7.19),[.72,.798,.653],'silver',0,q)
 for(const t of [-1,0,1]){
  const start=at(t?4.247:4.47,7.155,t*.391),tip=at(t?4.247:4.81,7.155,t*.731)
  if(!fine){
   rod(start,tip,.086,'alloy',6,.14,false)
   rod(tip,mix(start,tip,1.007),.13,'black',6)
   continue
  }
  // Octagonal shield folded back against the jacket. Only the throat,
  // skirt and rim see enough heat to show the sequence of oxide bands.
  turned(b,start,tip,[[-.015,.174],[.004,.174,'dark'],[.009,.167,'brushed'],
   [.009,.132,'titanium']],8)
  const on=turned(b,start,tip,[[.007,.144],[.032,.144,'brushed'],[.032,.083,'soot'],
   [.108,.083,'dark'],[.128,.069,'steel'],[.174,.075,'blueHeat'],[.232,.103,'temper'],
   [.276,.12,'titanium'],[.323,.134,'straw'],[.326,.14,'brushed'],[.34,.14,'temper'],
   [.34,.129,'steel'],[.239,.095,'soot'],[.157,.046,'blueHeat'],[.155,0,'rubber']])
  around(6,a=>rod(on(.031,.122,a),on(.043,.122,a),.011,'dark',6))
 }
}

// Cut a chamfer and a socket into one continuous hex head. In particular
// there is no second cap intersecting the face of a shallow fastener.
function capScrew(b,seat,tip,r){
 const h=hypot(...plus(tip,seat,-1))
 turned(b,seat,tip,[[0,r],[h*.83,r,'dark'],[h,.83*r,'steel'],
  [h,.43*r,'alloy'],[h*.85,.43*r,'dark'],[h*.85,0,'rubber']],6)
}

function lamp(b,q){
 const {box,rod,pipe,fine}=b,at=radial(q)
 const block=(r,z,w,d,h,m)=>box(at(r,z),[d,w,h],m,.01,q)
 if(fine){
  block(3.991,6.145,.62,.151,.216,'silver')
  // Relieve both lower corners. With a rectangular backplate the
  // underside cuts through the tilted lens and both retaining rings.
  block(4.074,6.204,.66,.122,.157,'alloy')
  block(4.133,6.202,.65,.013,.144,'rubber')
  block(4.148,6.205,.654,.021,.142,'brushed')
  block(4.096,6.09,.137,.117,.095,'alloy')
  capScrew(b,at(4.15,6.084),at(4.169,6.084),.018)
  block(4.162,6.224,.16,.013,.065,'dark')
  for(const s of sides){
   const p=(r,t,z)=>at(r,z,t*s)
   box(p(3.995,.354,6.17),[.188,.089,.14],'steel',.011,q)
   rod(p(4.08,.355,6.17),p(4.101,.355,6.17),.024,'titanium',6)
   for(const t of [.103,.285])capScrew(b,p(4.155,t,6.248),p(4.174,t,6.248),.013)
  }
  // Cable gland, braided return, and two P clips on the apron lip.
  rod(at(4.09,6.145,-.315),at(4.09,6.145,-.401),.046,'dark',8)
  rod(at(4.09,6.145,-.384),at(4.09,6.145,-.422),.043,'chrome',32)
  for(const k of [-1,1]){
   const m=k<0?'steel':'black'
   const path=[at(4.09,6.145+k*.011,-.418),at(4.08,6.146+k*.012,-.489),
    at(4.027,6.181+k*.014,-.576),at(4.001,6.165+k*.014,-.764),
    at(3.975,6.12+k*.012,-.86),at(3.9,6.106+k*.011,-.894)]
   pipe(path,.011,m)
   for(const p of path.slice(1,-1))b.ball(p,.011,m,8)
  }
  rod(at(3.889,6.107,-.891),at(3.992,6.107,-.891),.046,'titanium',8)
  rod(at(3.979,6.107,-.891),at(3.998,6.107,-.891),.038,'brushed',32)
  for(const t of [-.617,-.768]){
   const r=t<-.7?4.003:4.021
   box(at((3.925+r)/2,6.171,t),[r-3.924,.028,.114],'dark',.005,q)
   box(at(r+.012,6.171,t),[.026,.028,.087],'brushed',.005,q)
  }
 }else block(4.026,6.161,.67,.264,.24,'brushed')
 for(const s of sides){
  // The two barrels look out along the adjacent struts. The centre
  // of each lens remains at the paired landing light station.
  const p=at(4.169,6.153,s*.111),e=at(4.21,6.01,s*.235)
  if(fine){
   rod(at(4.15,6.153,.111*s),p,.075,'brushed',32,.075,false)
   b.ball(p,.078,'dark',12)
  }
  if(!fine){
   rod(p,mix(p,e,1.18),.122,'dark',6,.121)
   continue
  }
  // Close the back of the tilted barrel against its pivot. Seat the
  // glass behind an unbroken satin lip with enough stock for a bevel.
  const on=turned(b,p,e,[[0,.067],[0,.107,'alloy'],[.071,.125,'titanium'],[.083,.132,'steel'],
   [.101,.132,'brushed'],[.101,.117,'alloy'],[.133,.117,'carbon'],[.133,.124,'black'],
   [.166,.124,'dark'],[.17,.129,'steel'],[.188,.129,'brushed'],[.192,.122,'steel'],
   [.211,.122,'dark'],[.217,.116,'alloy'],[.217,.102,'steel'],[.188,.096,'black'],
   [.184,.087,'brushed'],[.174,.087,'black']],40)
  lens(b,on,.174,.087,.026)
 }
}

function cameras(b){
 const {box,rod,pipe,fine}=b
 if(fine){
  box([0,3.93,5.876],[1.01,.283,.272],'gold',.024)
  box([0,4.105,5.851],[1.09,.216,.335],'paint',.021)
  box([0,4.211,5.85],[1.077,.02,.323],'black',.008)
  box([0,4.229,5.85],[1.073,.023,.318],'brushed',.008)
  for(const s of sides){
   box([.456*s,3.997,5.98],[.137,.27,.176],'alloy',.019)
   for(const x of [.477,.186])capScrew(b,[x*s,4.238,5.97],[x*s,4.26,5.97],.016)
   rod([.53*s,4.136,5.939],[.612*s,4.136,5.939],.04,'steel',8)
   pipe([[.61*s,4.136,5.939],[.673*s,4.088,5.945],[.73*s,3.99,5.979],[.73*s,3.9,6.099]],.022,'black')
  }
 }else box([0,4.017,5.852],[1.09,.45,.332],'paint')
 for(const x of [-.356,0,.356]){
  const p=[x,4.173,5.857],e=[x,4.35,5.59],r=x?.089:.061
  if(!fine){rod(p,e,.15,'dark',6,.119);continue}
  const on=turned(b,p,e,[[0,0],[0,.145,'dark'],[.098,.157,'alloy'],[.125,.157,'brushed'],[.125,.144,'titanium'],
   [.177,.144,'dark'],[.185,.15,'chrome'],[.207,.15,'steel'],[.207,.136,'black'],[.231,.136,'carbon'],
   [.243,.124,'dark'],[.293,.124,'black'],[.312,.114,'brushed'],[.312,.105,'dark'],
   [.266,.105,'rubber'],[.258,r,'chrome'],[.245,r,'black']],40)
  lens(b,on,.245,r,.023)
  around(12,a=>rod(on(.131,.143,a),on(.176,.143,a),.006,'alloy',6))
 }
}

function dish(b){
 const {fine,rod}=b
 const c=[4.565,-1.28,7.396],w=[.8,-.48,.36],p=d=>plus(c,w,d)
 const [u,v]=basis(c,p(1))
 const on=(r,a,h)=>plus(plus(p(h),u,r*cos(a)),v,r*sin(a))
 rod([3.83,-1.22,7.359],c,.113,'dark',32)
 b.ball(p(-.095),.176,'steel',18)
 const n=fine?54:14
 for(const side of sides)b.grid(n,fine?10:3,(s,t)=>{
  const r=.735*t
  b.vert(on(r,tau*s,.221*t*t+.021*side),side>0?'ivory':'alloy')
 },side>0)
 const lip=around(n,a=>on(.735,a,.22))
 b.pipe([...lip,lip[0]],.027,'steel',6)
 around(3,a=>rod(on(.632,a,.182),p(.617),.019,'alloy',6))
 rod(p(.57),p(.753),.108,'dark',32,.073)
 if(!fine)return
 around(12,a=>rod(on(.115,a,-.045),on(.72,a,.183),.017,'brushed',6))
 rod(p(.664),p(.742),.092,'silver',32,.088)
 rod(p(.749),p(.765),.064,'brushed',32)
 rod(p(.765),p(.769),.048,'black',32)
 rod(p(-.164),p(-.036),.194,'brushed',32,.216)
 for(const s of sides){
  rod([3.95,-1.26+s*.271,7.571],p(-.122),.043,'steel',10)
 }
 b.pipe([[3.885,-1.31,7.24],[4.173,-1.31,7.236],[4.28,-1.202,7.268],p(-.114)],.019,'black')
}

function power(b){
 const {box,rod,pipe,fine}=b
 for(const s of sides){
  const x=s*3.51,tip=[x,-2.29,9.36]
  rod([x,-2.29,7.66],tip,.045,'carbon',12)
  box(tip,[.385,.285,.223],'dark',.016)
  box(plus(tip,[0,.143,-.01]),[.31,.018,.149],'ivory',.005)
  rod([x,-2.29,9.46],[x,-2.29,11.08],.023,'alloy',10,.011)
  rod([x,-2.29,9.46],[x,-2.29,9.64],.057,'brushed',18)
  rod([x,-2.29,9.187],[x,-2.29,9.245],.068,'steel',14)
  pipe([[x,-2.426,9.28],[x,-2.447,9.234],[x,-2.349,9.116],[x,-2.349,7.73]],.013,'black',6)
  // Keep the low edge of the canted bezel clear of the mounting plate.
  const start=[x,-2.145,9.35],aim=plus(start,[-.31*s,1.18,-1.65])
  if(!fine){
   rod(start,mix(start,aim,.061),.079,'dark',6,.074)
   continue
  }
  turned(b,start,aim,[[0,0],[0,.081,'dark'],[.091,.076,'brushed'],[.127,.075,'black'],
   [.128,.064,'steel'],[.106,.06,'alloy'],[.112,.028,'glass'],[.112,0,'ivory']])
  for(const z of [7.729,8.278])rod([x,-2.29,z],[x,-2.29,z+.058],.068,'steel',14)
  for(const t of sides){
   box([x+t*.181,-2.151,9.36],[.03,.023,.169],'alloy',.006)
   for(const z of [9.312,9.398])rod([x+t*.18,-2.141,z],[x+t*.18,-2.13,z],.01,'steel',6)
   box([x+t*.106,-2.302,9.251],[.053,.117,.059],'brushed',.006)
  }
  box([x,-2.435,9.36],[.356,.028,.21],'silver',.006)
 }
 // The dark battery tray conducts heat to one outboard radiator.
 box([-4.053,.9,6.86],[.241,1.04,1.022],'dark',.024)
 if(!fine){
  box([-4.213,.9,6.86],[.094,.96,.994],'brushed')
  return
 }
 box([-3.919,.9,6.86],[.088,.941,.94],'gold',.011)
 box([-4.18,.9,6.86],[.029,1.015,.995],'paint',.01)
 for(const t of sides){
  const y=.9+.489*t
  box([-4.213,y,6.86],[.061,.033,.98],'brushed',.006)
  for(const s of sides){
   const z=6.86+s*.412
   box([-3.961,y,z],[.178,.144,.083],'steel',.012)
   rod([-4.229,y,z],[-4.253,y,z],.013,'dark',6)
  }
 }
 for(let j=0;j<17;j++)
  box([-4.226,.9,6.422+j*.055],[.082,.936,.017],'brushed',.005)
 for(const t of sides){
  const z=6.86+t*.328
  pipe([[-3.94,.072,z],[-4.06,.094,z],[-4.103,.168,z],[-4.103,.428,z]],.023,'steel')
  rod([-4.103,.313,z],[-4.103,.392,z],.038,'dark',10)
 }
}

export function instruments(b,mark){
 around(4,q=>{
  reaction(b,q+PI/4,mark)
  lamp(b,q)
 })
 power(b)
 cameras(b)
 dish(b)
}

// The antislip insert wears through at the outer edge of each tread.
// A separate face on the folded lip keeps the metal visible from below.
function tread(b,at,z,r,t,j){
 const contact=(u,k)=>{
  const wear=sin(PI*u)**.5
  const nick=sin(17*k+13*j+39*t)
  return [.033-.009*wear+.004*nick,.25+.65*wear+.1*nick]
 }
 for(const lip of [false,true])b.grid(7,2,(u,v,k,i)=>{
  const [edge,shade]=contact(u,k)
  const [x,h]=(lip?[[edge,.023],[.044,.012],[.041,.004]]:
   [[-.03,.017],[-.025,.023],[edge,.023]])[i]
  const y=.244*(.5-u),turn=k===0||k===7
  b.vert(at(r+(turn?.89:1)*x,z+(turn?.58:1)*h,t+y),lip?'brushed':'carbon',lip?shade:1,x,y)
 })
}

function couplingWear(b,y,z,t){
 // Eccentric rings left on the paint by the rotation of the coupling.
 // Constrain the upper arc below the propellant stencil.
 b.grid(52,3,(u,v,i,j)=>{
  const a=tau*u,k=i%52
  const mark=.5+.24*cos(4*a+t)+.26*sin(17*a+2*t)
  const width=.014+(.029+.009*sin(23*k))*mark*(1-Math.max(0,sin(a)))
  const r=.205+(1-v)*width
  b.vert([3.979,y+r*cos(a),z+r*sin(a)],'paint',
   j===0?1:j===3?.32:.87-.65*mark)
 })
 // The high points of the locking rim are burnished through the oxide.
 for(const q of [.29,2.24,4.38])b.grid(9,1,(u,v)=>{
  const a=q+.34*t+u*(1+.34*cos(q+t))
  const r=.12+(.5-v)*.017*sin(PI*u)**.42
  b.vert([4.1385,y+r*cos(a),z+r*sin(a)],'steel')
 })
}

export function service(b,mark){
 const {fine,box,rod,pipe}=b
 const a=PI/8,at=radial(a),run=(z,t)=>at(4.416+.108*(7.7-z),z,t)
 for(const s of sides){
  const t=.344*s
  rod(run(.45,t),run(7.74,t),.037,'brushed',12)
  pipe([run(7.74,t),at(4.4,8.22,t),at(4.342,8.317,t),
   at(4.18,8.317,t),at(4.08,8.213,t),at(4.08,7.68,t)],.035,'paint',8)
  rod(at(3.54,2.361,.174*s),run(2.36,t),.058,'dark',10)
  rod(at(3.55,2.377,.17*s),run(3.3,t),.039,'brushed',10)
  rod(at(3.79,6.026,.223*s),run(6.89,t),.04,'alloy',10)
  box(at(4.057,7.619,t),[.748,.09,.091],'dark',.019,a)
  rod(at(4.08,7.67,t),at(4.08,7.785,t),.067,'steel',14)
  if(!fine)for(const z of [2.36,3.3,6.89,7.62])box(run(z,t),[.128,.116,.16],'alloy',0,a)
  if(!fine)continue
  for(const z of [2.36,3.3,6.89,7.62]){
   const p=run(z,t)
   box(p,[.115,.116,.16],'alloy',.014,a)
   rod(p,plus(p,at(.075,0,0)),.035,'steel',6)
   rod(run(z-.105,t),run(z-.074,t),.051,'titanium',8)
   rod(run(z+.077,t),run(z+.101,t),.052,'brushed',8)
  }
  rod(run(.432,t),run(.475,t),.045,'titanium',10)
 }
 for(let j=0;j<23;j++){
  const z=.528+.317*j
  box(run(z,0),[.084,.69,.038],j%6===0?'paint':'alloy',.008,a)
  if(!fine)continue
  for(const s of sides){
   rod(run(z,.292*s),run(z,.36*s),.045,'brushed',10)
   rod(run(z,.359*s),run(z,.389*s),.019,'dark',6)
   tread(b,at,z,4.416+.108*(7.7-z),.151*s,j)
  }
 }
 for(const [r,z,w,d] of [[4.161,7.645,.86,.51],[4.324,2.338,.976,1.278]]){
  box(at(r,z),[d,w,.074],'dark',.019,a)
  if(fine)for(let j=0;j<10;j++)box(at(r,z+.039,.091*w*(j-4.5)),[d,.058*w,.025],'steel',.006,a)
 }
 // Coupler covers and their retaining lanyards stop above the toe rail.
 box([3.681,0,1.71],[.509,1.342,.856],'dark',.022)
 box([3.956,0,1.71],[.043,1.302,.826],'paint',.012)
 box([4.046,0,1.368],[.146,1.244,.133],'ivory',.009)
 if(fine){
  box([3.477,0,1.698],[.171,1.358,.778],'gold',.019)
  box([3.934,0,1.71],[.018,1.32,.84],'rubber',.005)
  mark(b,[4.121,0,1.369],0,.828,.106,'KEEP CLEAR')
  for(const t of sides){
   for(const z of [1.507,1.78,2.056]){
    rod([3.966,t*.608,z],[3.995,t*.608,z],.016,'titanium',6)
    rod([3.994,t*.608,z],[3.997,t*.608,z],.008,'black',6)
   }
   rod([4.108,t*.553,1.368],[4.132,t*.553,1.368],.019,'dark',6)
   box([3.62,t*.634,2.109],[.293,.082,.147],'brushed',.012)
   rod([3.73,t*.634,2.102],[3.784,t*.634,2.102],.023,'dark',6)
  }
 }
 for(const t of sides){
  const y=t*.312,z=1.735
  rod([2.778,y,2.308],[3.723,y,2.088],.067,'alloy',10)
  const route=[[3.55,y,z],[3.214,y,z],[3.118,y,1.853],[3.118,y,2.032],[3.039,y,2.179],[2.91,y*.27,2.286]]
  pipe(route,.082,t===1?'brushed':'steel',16)
  if(!fine){
   rod([3.97,y,z],[4.17,y,z],.201,'alloy',8,.14)
   box([4.19,y,z],[.055,.233,.045],'accent')
   continue
  }
  mark(b,[3.98,y,2.028],0,.408,.131,t===1?'LOX':'CH4')
  couplingWear(b,y,z,t)
  const on=turned(b,[3.977,y,z],[4.16,y,z],[[0,.207],[.038,.207,'brushed'],
   [.038,.164,'alloy'],[.072,.164,'dark'],[.072,.177,'chrome'],[.089,.177,'steel'],
   [.094,.156,'brushed'],[.128,.156,'carbon'],[.128,.142,'black'],[.151,.142,'steel'],
   [.16,.13,'brushed'],[.16,.107,'alloy'],[.157,.098,'black'],[.157,0,'dark']],40)
  around(10,a=>rod(on(.038,.184,a),on(.05,.184,a),.012,'dark',6))
  rod(on(.155),on(.201),.057,'chrome',32)
  box([4.19,y,z],[.055,.233,.045],'accent',.008)
  for(const j of sides)rod([4.212,y+j*.073,z],[4.226,y+j*.073,z],.012,'brushed',6)
  pipe([[4.114,y,1.584],[4.132,y+.112*t,1.505],[4.06,y+.205*t,1.48],
   [4.004,y+.232*t,1.507],[3.982,y+.232*t,1.6]],.008,'chrome')
  rod([3.975,y+.232*t,1.598],[4.011,y+.232*t,1.598],.023,'titanium',8)
  for(const x of [3.265,3.394])rod([x,y,z],[x+.046,y,z],.108,'brushed',18)
  rod([3.509,y,1.964],[3.345,y,1.964],.057,'chrome',12)
  pipe([[3.348,y,1.964],[3.288,y,1.979],[3.249,y*.68,2.074],[3.192,y*.6,2.26]],.022,'black')
 }
}
