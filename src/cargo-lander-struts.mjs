import {basis,plus,mix} from './cargo-lander-geometry.mjs'

const {sin,cos,PI,hypot,min,abs}=Math
const polar=(a,r,z,t=0)=>[r*cos(a)-t*sin(a),r*sin(a)+t*cos(a),z]
const sides=[-1,1],tau=PI*2

// A spherical rod end is carried between two clevis tangs. Each end
// has a tapered sleeve and a short exposed section of stud for trim.
function link(b,A,B,r,m){
 const {rod,fine}=b
 if(!fine){rod(A,B,r,m,6,r,false);return}
 const length=hypot(...plus(B,A,-1))
 const [u,v,w]=basis(A,B)
 const step=min(r,length/11)
 rod(plus(A,w,4*step),plus(B,w,-4*step),r,m,12,r,false)
 for(const sign of sides){
  const p=(a=0,i=0,j=0)=>plus(plus(plus(sign>0?A:B,w,a*step*sign),u,i*r),v,j*r)
  const shaft=(a,h,R,T,M,n=10,c=false)=>rod(p(a),p(h),R*r,M,n,T*r,c)
  shaft(3.45,4.45,1.1,1.06,'brushed',12,true)
  shaft(2.84,3.46,.61,1.09,'titanium')
  shaft(1.38,2.92,.39,.39,'steel')
  shaft(2.25,2.68,.74,.74,'alloy',6,true)
  for(const a of [1.77,1.97,2.74])shaft(a,a+.08,.45,.45,'dark',8)
  shaft(1.17,1.62,.88,.45,'brushed',8,true)
  // Split yoke, eye of the mating bracket, through pin and keeper.
  rod(p(0,-.49),p(0,.49),.85*r,'dark',12)
  for(const s of sides){
   rod(p(.02,.76*s),p(1.29,.47*s),.29*r,'brushed',6,.43*r,false)
   rod(p(0,.48*s),p(0,1.03*s),.66*r,'alloy',10)
  }
  rod(p(0,-1.11),p(0,1.36),.355*r,'steel',10)
  rod(p(0,-1.21),p(0,-1.04),.48*r,'dark',6)
  rod(p(0,1.04),p(0,1.16),.46*r,'titanium',8)
  b.pipe([p(.63,1.31,.09),p(.35,1.25),p(-.48,1.25),p(-.58,1.37),
   p(-.49,1.45),p(-.32,1.31)],r*.067,'steel',4)
 }
}

// A plate with a bored centre and bevelled sides. Build the inner
// cylindrical wall too, so a through hole remains visible at a slant.
function web(b,q,R,Z,T,outer,hole,thick,m='brushed'){
 const n=outer<.1?16:24,at=(a,d,t)=>polar(q,R+d*cos(a),Z+d*sin(a),T+t)
 const rim=a=>outer/Math.max(abs(cos(a)),abs(sin(a)))/1.09
 const e=min(.009,thick*.18)
 b.grid(n,1,(u,v)=>b.vert(at(u*tau,hole,(v-.5)*thick),'dark'))
 b.grid(n,1,(u,v)=>b.vert(at(u*tau,rim(u*tau),(v-.5)*(thick-2*e)),m),true)
 for(const s of sides){
  b.grid(n,1,(u,v)=>b.vert(at(u*tau,v?rim(u*tau)-e:hole,s*thick/2),m),s<0)
  b.grid(n,1,(u,v)=>b.vert(at(u*tau,rim(u*tau)-e*v,s*(thick/2-e*(1-v))),m),s>0)
 }
}

export function frame(b,TANKS,tank){
 const {rod,fine,box}=b
 rod([0,0,2.22],[0,0,6.1],1.84,'copper',32)
 rod([0,0,2.17],[0,0,2.39],2.83,'carbon',32)
 rod([0,0,2.31],[0,0,2.52],2.95,'gold',32)
 for(let i=0;i<8;i++){
  const a=i*PI/4,q=a+PI/8
  tank(b,TANKS[i],a)
  const at=(r,h,t)=>polar(q,r,h,t)
  const foot=at(3.57,2.425),head=at(3.78,5.84)
  if(fine){
   link(b,at(3.58,2.565),at(3.77,5.68),.088,'brushed')
   rod(foot,at(3.58,2.585),.058,'alloy',12)
   rod(head,at(3.77,5.66),.058,'alloy',12)
  }else link(b,foot,head,.088,'brushed')
  link(b,at(1.77,2.34),foot,.082,'carbon')
  link(b,at(1.81,5.83),head,.068,'carbon')
  for(const [r,z] of [[3.57,2.383],[3.78,5.856]]){
   box(at(r,z),[.254,.435,.149],'dark',.018,q)
   if(!fine)continue
   for(const s of sides){
    box(at(r,z+s*.092),[.317,.49,.042],'brushed',.006,q)
    box(at(r,z,s*.184),[.302,.04,.203],'alloy',.007,q)
    // The paired reliefs in the outer web look into the recessed core.
    web(b,q-PI/2,-s*.079,z,r+.144,.084,.044,.038)
    for(const t of sides){
     rod(at(r+.15,z+s*.087,t*.179),at(r+.176,z+s*.087,t*.179),.024,'steel',6)
    }
   }
  }
  for(const s of sides){
   const joint=polar(q+s*PI/8,2.94,2.34)
   const toe=mix(foot,joint,.224),heel=mix(foot,joint,.871)
   const lug=at(3.615,2.579,.171*s),seat=at(3.78,5.729,.439*s)
   if(fine){
    link(b,toe,heel,.067,'carbon')
    rod(toe,foot,.05,'alloy',10)
    rod(heel,joint,.048,'brushed',10)
    link(b,lug,seat,.052,'carbon')
    rod(at(3.61,2.485,.171*s),lug,.042,'brushed',10)
    rod(seat,at(3.786,5.95,.454*s),.051,'alloy',10)
    for(const t of sides)rod(at(3.829,5.784,.45*s+.06*t),
      at(3.829,5.814,.45*s+.06*t),.019,'steel',6)
   }else{
    link(b,foot,joint,.067,'carbon')
    link(b,at(3.61,2.49,.172*s),at(3.786,5.95,.454*s),.052,'carbon')
   }
   box(at(3.789,5.839,.45*s),[.194,.182,.076],'brushed',.009,q)
   link(b,at(3.77,5.61),polar(q+s*.312,3.63,5.975),.047,'brushed')
   const cable=s>0
   const path=[at(3.53,2.38,s*.14),at(3.73,2.65,s*.14),at(3.89,5.22,s*.14),
    at(3.98,5.61,s*.165),at(3.95,5.95,s*.22)]
   b.pipe(fine?path:path.slice(-3),cable?.014:.026,cable?'black':'steel')
   if(!fine)continue
   if(cable)b.pipe(path.map(p=>plus(p,at(.007,0,.028))),.009,'alloy',6)
   for(const k of [.03,.46,.92]){
    const p=mix(path[1],path[2],k)
    rod(p,plus(p,[0,0,.035]),cable?.026:.035,'alloy',10)
    const anchor=mix(foot,head,(p[2]-foot[2])/(head[2]-foot[2]))
    rod(anchor,p,.018,'brushed',6)
   }
   for(const j of [0,3]){
    const p=t=>mix(path[j],path[j+1],t)
    rod(p(.19),p(.49),.041,'titanium',10)
    rod(p(.42),p(.58),.052,'brushed',6)
   }
  }
 }
}

export function shoe(b,q){
 const {rod,fine,box}=b
 const at=(z,r=0,a=q)=>plus(polar(q,7.8,z),polar(a,r,0))
 const pad=(z,h,r,to,m)=>rod(at(z),at(h),r,m,56,to)
 pad(0,.051,.816,.854,'dust')
 pad(.051,.125,.854,.826,'brushed')
 pad(.125,.224,.826,.307,'alloy')
 pad(.219,.266,.335,.239,'titanium')
 if(fine){
  pad(.058,.078,.856,.861,'steel')
  pad(.115,.137,.844,.841,'dark')
  for(let i=0;i<12;i++){
   const a=q+tau*i/12
   rod(at(.24,.238,a),at(.133,.778,a),.037,'brushed',6,.015)
   rod(at(.128,.771,a),at(.162,.771,a),.022,'steel',6)
  }
  for(let i=0;i<52;i++){
   const a=i*2.4+q,z=.018+.031*abs(sin(13*i))
   const r=.818+.744*z
   rod(at(z,r,a),at(z+.004,r+.004,a+.037+.026*sin(i*7)),.0026,
    i%5?'titanium':'steel',4,.0007,false)
  }
 }
 b.ball(at(.34),.162,'chrome',24)
 const hub=(d,z,t)=>polar(q,7.8+d,z,t)
 rod(hub(0,.34,-.239),hub(0,.34,.239),.074,'dark',32)
 for(const s of sides){
  box(hub(0,.267,s*.173),[.29,.073,.151],'alloy',.012,q)
  if(fine){
   web(b,q,7.8,.34,s*.173,.122,.076,.075)
   rod(hub(0,.34,.218*s),hub(0,.34,.245*s),.094,'brushed',24)
   rod(hub(0,.34,.244*s),hub(0,.34,.261*s),.055,'dark',6)
  }else box(hub(0,.375,s*.173),[.22,.075,.149],'brushed',0,q)
 }
}

// Foil slips over the metal barrels in individual jackets. Rippled
// longitudinal overlap, loose tape tab and local gathering at each end.
function sleeve(b,A,B,r,to,m,seed){
 if(!b.fine){b.rod(A,B,r,m,6,to,false);return}
 const [u,v]=basis(A,B)
 function at(a,h,d=0){
  const theta=a*tau+seed+.055*sin(h*5+seed)
  const edge=.012*sin(4*theta+seed)+.006*cos(13*theta-1.33)
  const fold=.007*sin(17*h+sin(4*theta+21*h)+seed)+.005*sin(7*theta+32*h+cos(11*theta))
  const rad=r+(to-r)*h+fold+d
  return plus(plus(mix(A,B,h+edge*.42),u,rad*cos(theta)),v,rad*sin(theta))
 }
 b.grid(28,22,(a,h)=>b.vert(at(a,h),m,.94+.06*sin(h*17+seed)))
 b.grid(1,22,(a,h)=>b.vert(at(.026*a,h,.006),'silver'))
 b.grid(3,2,(a,h)=>b.vert(at((a-.5)*.146,.78+h*.023,.009+.006*h*a),'bronze'))
}

export function gear(b,q){
 const {rod,fine,box}=b,at=(d,z,t)=>polar(q,d,z,t)
 const ankle=at(7.8,.34),head=at(4.055,6.105),pt=t=>mix(ankle,head,t)
 const line=(a,h,r,m,to=r,n=32)=>rod(pt(a),pt(h),r,m,n,to)
 shoe(b,q)
 line(.006,.056,.131,'brushed',.10)
 line(.045,.21,.084,'chrome')
 line(.154,.193,.119,'dark',.147)
 line(.192,.334,.154,'brushed',.163)
 line(.329,.93,.139,'carbon',.157)
 line(fine?.905:.884,.983,fine?.176:.193,'titanium',.124)
 line(.959,1,.121,'brushed',.16)
 sleeve(b,pt(.338),pt(.552),.155,.165,'gold',q)
 sleeve(b,pt(.589),pt(.67),.167,.169,'silver',q+.89)
 sleeve(b,pt(.684),pt(.891),.17,.18,'gold',q-.38)
 if(fine){
  for(const [t,h,r,m] of [[.052,.011,.109,'dark'],[.062,.006,.107,'chrome'],
   [.154,.008,.127,'steel'],[.167,.01,.139,'rubber'],[.184,.015,.157,'steel'],
   [.212,.05,.166,'titanium'],[.296,.013,.169,'carbon'],[.322,.016,.177,'brushed'],
   [.547,.01,.17,'brushed'],[.555,.031,.153,'chrome'],[.58,.011,.172,'alloy'],
   [.668,.017,.171,'dark'],[.885,.016,.19,'brushed'],[.911,.013,.179,'black']])
   line(t,t+h,r,m)
 }
 b.ball(head,.23,'chrome',24)
 const hub=(d,z,t)=>at(4.055+d,6.105+z,t)
 rod(hub(0,0,-.392),hub(0,0,.392),.105,'dark',32)
 for(const s of sides){
  const p=(t,d,y)=>plus(pt(t),at(d,d*.65,s*y))
  const knee=p(.239,0,.216),root=polar(q+s*PI/8,3.53,2.35)
  const anchor=t=>mix(knee,root,t)
  const mainA=anchor(.039),mainB=anchor(.934)
  if(fine){
   link(b,mainA,mainB,.078,'gold')
   rod(knee,mainA,.057,'alloy',12)
   rod(mainB,root,.062,'alloy',12)
  }else link(b,knee,root,.093,'gold')
  // Saddles stand proud of the insulation. Don't bury a fork inside
  // the longer member it fastens to.
  const mount=(t,other,r)=>{
   const base=anchor(t),[,,axis]=basis(base,other),eye=plus(base,axis,.157)
   if(fine){
    rod(anchor(t-.026),anchor(t+.026),.094,'titanium',16)
    rod(anchor(t-.014),anchor(t+.014),.102,'brushed',16)
   }
   rod(base,eye,r,'alloy',10)
   return eye
  }
  const lock=p(.415,-.195,.116)
  rod(p(.415,-.091,.08),lock,.046,'brushed',10)
  link(b,lock,mount(.48,lock,.041),.045,'carbon')
  const stay=polar(q+s*PI/8,3.728,2.863)
  link(b,mount(.74,stay,.039),stay,.042,'brushed')
  rod(stay,polar(q+s*PI/8,3.588,2.88),.045,'brushed',10)
  box(p(.239,0,.154),[.205,.104,.23],'alloy',.018,q)
  rod(pt(.239),p(.239,0,.31),.083,'steel',20)
  box(hub(-.196,0,.277*s),[.284,.126,.552],'alloy',.023,q)
  if(fine){
   web(b,q,4.055,6.105,.277*s,.233,.107,.103)
   rod(hub(0,0,.33*s),hub(0,0,.373*s),.169,'brushed',32)
   rod(hub(0,0,.375*s),hub(0,0,.4*s),.121,'chrome',32)
   rod(hub(0,0,.401*s),hub(0,0,.425*s),.078,'dark',6)
   for(const h of [-.179,.179]){
    rod(hub(-.212,h,.317*s),hub(-.212,h,.366*s),.032,'steel',6)
    rod(hub(-.055,h,.314*s),hub(-.055,h,.334*s),.025,'dark',6)
   }
   rod(p(.239,0,.284),p(.239,0,.318),.107,'dark',20)
   rod(p(.239,0,.317),p(.239,0,.339),.061,'steel',6)
   b.pipe([p(.228,0,.324),p(.24,0,.327),p(.252,.018,.326),p(.254,0,.323)],.008,'steel',6)
  }else{
   box(hub(.043,0,.277*s),[.32,.106,.44],'brushed',0,q)
  }
  // Over-centre knee links positively lock the extended barrel.
  const h=p(.302,.025,.149),k=p(.337,.138,.158),l=p(.407,.01,.149)
  rod(h,k,.03,'brushed',8)
  rod(k,l,.038,'dark',8)
  rod(k,plus(k,at(0,0,s*.051)),.046,'steel',10)
  if(fine){
   rod(k,plus(k,at(0,0,s*.064)),.024,'dark',6)
   b.pipe([h,p(.318,.021,.165),p(.356,.021,.174),l],.012,'chrome',8)
  }
  if(s>0){
   if(fine){
    const route=[p(.208,.02,.151),p(.256,.079,.166),p(.295,.097,.162),
     p(.359,.087,.167),p(.39,.098,.166),p(.543,.094,.165),
     p(.582,.098,.177),p(.694,.094,.177),p(.881,.084,.184),p(.95,.035,.141)]
    b.pipe(route,.012,'black',6)
    b.pipe(route.map(v=>plus(v,at(.022,.013,-.014))),.007,'steel',6)
    for(const a of [2,4,6,8]){
     const start=route[a]
     rod(start,plus(start,at(-.031,-.022,-.06)),.024,'alloy',8)
     rod(start,plus(start,at(.009,.006,.018)),.012,'steel',6)
    }
   }else{
    b.pipe([p(.23,.074,.17),p(.39,.108,.169),p(.88,.101,.18),p(.95,.035,.141)],.018,'black')
   }
   continue
  }
  const cable=[p(.261,-.068,.152),p(.312,-.083,.198),p(.386,-.02,.183),
   p(.558,-.04,.187),p(.668,-.04,.193),p(.866,-.048,.205),p(.93,-.075,.191),p(.969,-.051,.115)]
  b.pipe(cable,.018,'black',6)
  if(fine){
   b.pipe(cable.map(v=>plus(v,at(.029,.019,.004))),.01,'steel',6)
   for(const p of cable.slice(1,-1)){
    rod(p,plus(p,at(0,0,.082)),.032,'brushed',10)
    rod(p,plus(p,at(0,0,-.024)),.016,'steel',6)
   }
  }
 }
}
