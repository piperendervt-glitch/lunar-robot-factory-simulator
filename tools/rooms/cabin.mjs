// The passenger cabin of the crew shuttle S04: one round room, a seat at
// every window, five more round the core. Own axes of the craft: hatch
// towards +x, floor at 0, that is 5.35 m over the feet of the landing gear.
import {B,C,R,lathe,sheet,loft,group,tilt,along,M,lamp,cushion,picture,helmet,both,TAU} from './kit.mjs'
import {shuttleSpec as S} from '../../src/shuttle-spec.mjs'
const {sin,cos,PI,min,max,abs}=Math
const wall=4.6,H=S.ceiling-S.floor,sill=S.sill-S.floor,head=S.head-S.floor
const at=(a,r,z)=>[r*cos(a),r*sin(a),z]
// Seen from the middle: angles run down so that the faces look inwards.
const skin=(a0,a1,z0,z1,m,r=wall,n=Math.max(1,Math.ceil(abs(a1-a0)*14)))=>sheet([z0,z1].map(z=>Array.from({length:n+1},(_,i)=>at(a1+(a0-a1)*i/n,typeof r==='function'?r(z):r,z))),m)
const halfAt=z=>S.half[0]+(S.half[1]-S.half[0])*min(1,max(0,(z-sill)/(head-sill)))
// Interior fittings are baked into the room's single opaque draw.
// No hardware is assembled while the visitor is aboard.
const screw=(x,y,z)=>{R([x+.004,y,z],[x-.004,y,z],.014,M.steelDark,8);R([x-.004,y,z],[x-.008,y,z],.009,M.alloy,6)}
const bezel=(x,y,z,w,h,m)=>B(x,y,z,.024,w,h,m,.01,.005)
const row=(n,f)=>Array.from({length:n+1},(_,i)=>f(i/n))
function frame(c){
 // A captive pressure flange. The land, insulating joint and two
 // different seal lips each follow the taper of the pressure opening.
 const ring=(r,d)=>{
  const p=(q,z)=>at(c+q*(halfAt(z)+d/wall),r,z)
  return [...row(14,u=>p(2*u-1,sill-d)),...row(8,u=>p(1,sill-d+(head-sill+2*d)*u)).slice(1),
          ...row(14,u=>p(1-2*u,head+d)).slice(1),...row(8,u=>p(-1,head+d-(head-sill+2*d)*u)).slice(1)]
 }
 let prev=ring(wall+.19,-.010)
 for(const [r,d,m] of [[4.605,-.003,M.charcoal],[4.579,.004,M.stainless],[4.565,.015,M.rubber],
    [4.563,.027,M.orange],[4.540,.035,M.steelDark],[4.539,.091,M.steelDark],
    [4.554,.103,M.alloy],[4.582,.114,M.enamelGrey],[4.605,.114,M.charcoal]]){
  const next=ring(r,d)
  sheet([prev,next],m)
  prev=next
 }
 for(const s of both){
  const z=s<0?sill-.063:head+.063
  for(let i=-6;i<=6;i++)group([0,0,0],c+i*(halfAt(z)+.009)/6,()=>screw(4.538,0,z))
  for(let i=0;i<8;i++){
   const q=sill+.08+i*(head-sill-.16)/7
   group([0,0,0],c+s*(halfAt(q)+.014),()=>screw(4.538,0,q))
  }
  const guide=[sill,head].map(q=>at(c+s*(halfAt(q)-.002),4.636,q))
  R(...guide,.017,M.steel,10)
 }
}
function services(i,c){
 // Under-sill storage, two push catches per lid and ribbed foot supports.
 group([0,0,0],c,()=>{
  for(const side of both){
   const y=side*.58
   B(4.442,y,.25,.235,1.154,.317,M.charcoal,.02,.008)
   B(4.32,y,.25,.025,1.14,.30,M.enamel,.012,.008)
   for(const u of both){
    const v=y+u*.435
    bezel(4.304,v,.295,.106,.055,M.steelDark)
    B(4.287,v,.297,.014,.066,.018,M.steel,.005)
    B(4.301,v,.124,.018,.133,.023,M.alloy)
    screw(4.307,v,.37)
   }
   B(4.08,side*.225,.034,.408,.328,.046,M.steelDark,.03,.01)
   for(let i=0;i<6;i++)B(3.916+i*.064,side*.225,.061,.028,.31,.012,M.rubber,.006)
  }
  B(4.394,0,.423,.26,2.364,.045,M.enamelGrey,.02,.011)
  B(4.26,0,.426,.041,2.35,.052,M.blue,.018,.008)
  for(const s of both){
   B(4.258,s*1.118,.426,.047,.065,.059,M.alloy,.01,.006)
   B(4.257,s*.81,.426,.05,.054,.06,M.alloy,.01,.005)
  }
  // Diffuser under a lipped shelf, carried by the locker housing.
  B(4.29,0,.382,.038,.81,.037,M.charcoal,.009)
  lamp(4.269,0,.382,.005,.745,.018,13,'neutral','-x')
  B(4.505,0,2.219,.1,1.402,.163,M.enamelGrey,.022,.012)
  bezel(4.45,0,2.218,1.302,.109,M.charcoal)
  for(let k=-9;k<=9;k++)B(4.435,k*.067,2.219,.023,.023,.093,M.steel,.004)
  // Roller housing and its end plates.
  R([4.549,-1.063,1.998],[4.549,1.063,1.998],.054,M.enamel,20)
  for(const t of both)B(4.555,t*1.064,2,.16,.071,.152,M.alloy,.022,.008)
 })
 // Seat placard fixed to the retaining bar, away from the glazing.
 const q=at(c,4.228,.426)
 picture('ROW'+i,...q,.29,.047,c-PI/2,{})
}
function shell(){
 C(0,0,-.05,4.75,.1,M.floorDark,96)
 // Aisle between the core and the outer seats, with a lit rim.
 lathe([[.004,1.35],[.012,1.36],[.012,2.62],[.004,2.63]].reverse(),M.carpet,96)
 for(let i=0;i<48;i++){const a=(i+.5)*TAU/48;group([0,0,0],a,()=>B(2.72,0,.006,.05,.16,.012,i%2?M.orange:M.steel,.01))}
 for(let i=0;i<8;i++){
  const c=i*PI/4,A=c-PI/8,Z=c+PI/8
  // Padded post on the bay line.
  const post=[-.052,-.040,.040,.052],depth=[0,.075,.075,0]
  for(let k=0;k<3;k++)sheet([0,H].map(z=>[2,1,0].slice(0,2).map((_,j)=>at(Z+post[k+1-j],wall-depth[k+1-j],z))),M.whiteSoft)
  group([0,0,0],Z,()=>{
   for(const z of [.31,.89,1.47,2.05]){
    B(4.51,0,z,.05,.324,.568,M.enamel,.015,.006)
    for(const side of both)screw(4.483,side*.125,z+.238)
   }
   for(const z of [.66,1.62]){
    B(4.441,0,z,.13,.102,.078,M.steelDark,.025,.01)
    C(4.376,0,z,.039,.092,M.alloy,12,.009)
   }
   R([4.376,0,.66],[4.376,0,1.62],.025,M.blue,16)
   for(const z of [.728,1.552])C(4.376,0,z,.027,.022,M.enamel,14)
  })
  if(!i){hatch();continue}
  const l=A+.052,r=Z-.052
  // Lining under and over the window, the locker lids in it.
  skin(l,r,.10,sill-.05,M.enamel);skin(l,r,0,.10,M.charcoal,wall-.004);skin(l,r,head+.04,H,M.enamel)
  for(const s of both)sheet(Array.from({length:9},(_,k)=>{const z=sill-.05+(head-sill+.09)*k/8,e=c+s*(halfAt(z)+.012),o=s<0?l:r;return s<0?[at(e,wall,z),at(o,wall,z)]:[at(o,wall,z),at(e,wall,z)]}),M.enamel)
  frame(c)
  services(i,c)
  if(S.shut.includes(i)){
   // A folded sheet keeps the opaque blind continuous at a grazing angle.
   const n=18
   sheet(row(2*n,u=>{
    const z=sill-.03+u*(head-sill+.06),r=4.697+.029*(Math.round(u*2*n)%2)
    return row(12,v=>at(c+(1-2*v)*(halfAt(z)+.009),r,z))
   }),M.oat)
   group([0,0,0],c,()=>{B(4.62,0,sill+.045,.035,.4,.062,M.steel,.014);B(4.594,0,sill+.046,.04,.204,.023,M.blue,.01)})
  }else{
   // Keep the cover clear of the retaining land around the opening.
   sheet([sill-.012,head+.012].map(z=>[1,-1].map(q=>at(c+q*(halfAt(z)+.004),wall+.176,z))),M.glassClear)
  }
 }
 // Ceiling: a shallow dish with ribs, light behind the inner lip.
 lathe([[H-.02,1.2],[H-.02,3.9],[H,wall+.02]],M.whiteSoft,96)
 for(let i=0;i<24;i++)group([0,0,0],i*TAU/24,()=>B(3.05,0,H-.035,2.3,.03,.03,M.enamelGrey))
 lathe([[H-.17,2.40],[H-.215,2.42],[H-.215,2.66],[H-.17,2.68],[H-.17,2.665],[H-.20,2.65],[H-.20,2.43],[H-.17,2.415]],M.enamel,96)
 for(let i=0;i<8;i++)group([0,0,0],i*TAU/8,()=>R([2.54,0,H-.20],[2.54,0,H-.02],.012,M.steelDark,10))
 for(let i=0;i<16;i++)group([0,0,0],i*TAU/16,()=>lamp(2.54,0,H-.185,.14,.94,.01,410,'neutral','+z'))
 // Downlights in paired detachable trays with a central return grille.
 for(let i=0;i<8;i++)group([0,0,0],i*PI/4,()=>{
  B(3.38,0,H-.075,.67,.93,.082,M.charcoal,.052,.021)
  B(3.38,0,H-.117,.648,.896,.042,M.enamel,.041,.014)
  B(3.38,0,H-.14,.416,.337,.019,M.steelDark,.009)
  for(let k=-4;k<=4;k++)B(3.38+.042*k,0,H-.156,.019,.31,.024,M.alloy,.004)
  for(const s of both){
   B(3.38,s*.301,H-.148,.544,.161,.023,M.steelDark,.01)
   lamp(3.38,s*.301,H-.161,.496,.118,.006,128,'neutral')
   for(const t of both)C(3.38+s*.27,t*.393,H-.143,.014,.014,M.stainless,8)
  }
 })
 for(const r of [1.76,2.134,2.929,3.81,4.213])lathe([[H-.021,r-.011],[H-.043,r-.007],[H-.043,r+.007],[H-.021,r+.011]],M.enamelGrey,96)
 for(let i=0;i<16;i++)group([0,0,0],(i+.5)*TAU/16,()=>lamp(1.262,0,.10,.004,.22,.03,7,'amber','+x'))
}
function hatch(){
 const a=PI/8-.052
 skin(-a,a,0,H,M.enamel)
 const x=wall-.12,w=.72,h=2.06
 group([0,0,0],0,()=>{
  for(const s of both){B(x-.02,s*(w+.10),h/2,.26,.20,h,M.enamelGrey,.05,.02);B(x-.155,s*(w+.10),h/2,.012,.06,h-.3,M.orange,.004)}
  B(x-.02,0,h+.07,.26,2*w+.40,.16,M.enamelGrey,.04,.02)
  B(x+.02,0,h/2+.01,.12,2*w,h,M.sand,.09,.03)
  for(const z of [.35,1.02,1.70])B(x-.055,0,z,.05,2*w-.22,.08,M.enamel,.012,.01)
  for(const s of both)for(const z of [.32,1.05,1.78])B(x-.06,s*(w-.06),z,.07,.16,.09,M.steel,.015,.01)
  tilt([0,0,0],0,()=>{along([x-.05,0,1.42],[x-.10,0,1.42],()=>{C(0,0,.02,.19,.05,M.steelDark,40,.012);C(0,0,.05,.145,.012,M.dim,40)})})
  R([x-.05,.0,.86],[x-.16,.0,.86],.045,M.steelDark,20);R([x-.16,-.23,.86],[x-.16,.23,.86],.019,M.orange,14)
  // Captive locks, a pressure bleed valve and hazard strips.
  for(const s of both){
   for(const z of [.32,1.05,1.78]){
    bezel(4.357,s*.682,z,.21,.112,M.charcoal)
    R([4.346,s*.694,z-.075],[4.346,s*.694,z+.075],.033,M.stainless,14)
    screw(4.34,s*.606,z)
   }
   R([4.314,s*.746,.06],[4.314,s*.746,2.065],.026,M.rubber,12)
   for(let i=0;i<7;i++)B(4.309,s*.82,.125+.052*i,.022,.084,.05,i%2?M.charcoal:M.yellow)
  }
  R([4.42,-.435,1.36],[4.294,-.435,1.36],.069,M.steelDark,18)
  R([4.285,-.53,1.36],[4.285,-.34,1.36],.021,M.red,12)
  bezel(4.395,.398,1.37,.313,.19,M.charcoal)
  picture('S04EXIT',4.38,.398,1.37,.299,.173,-PI/2,{})
  // The lit rail to leave by.
  for(const z of [.98,1.42])B(x-.17,-w-.10,z,.12,.05,.05,M.steelDark,.01);R([x-.24,-w-.10,.85],[x-.24,-w-.10,1.55],.018,M.steel,14)
 })
 picture('S04',x-.156,0,h+.075,1.1,.12,-PI/2,{})
 picture('GATE',...at(.27,4.443,1.55),.30,.42,.27-PI/2,{cd:60,mean:.25})
 group([0,0,0],.27,()=>B(4.507,0,1.55,.12,.337,.465,M.steelDark,.024,.011))
 lamp(x-.30,0,H-.03,.06,1.1,.01,260,'neutral')
}
// A reclining seat with a harness. Local +x is the way it faces.
function seat(tint){
 for(const s of both){B(-.02,s*.22,.05,.62,.06,.05,M.steelDark,.012,.01);R([.12,s*.22,.07],[.02,s*.22,.33],.024,M.steel,12);R([-.22,s*.22,.07],[-.12,s*.22,.33],.024,M.steel,12)}
 B(-.02,0,.345,.54,.56,.05,M.charcoal,.05,.02)
 cushion(.0,0,.415,.54,.52,.12,M[tint],.05,.02)
 // Independent foot locks, seat travel rails and a transverse actuator.
 for(const s of both){
  B(-.028,s*.22,.019,.774,.097,.034,M.alloy,.014,.005)
  for(const x of [-.32,.26])C(x,s*.22,.066,.028,.051,M.steelDark,10,.005)
  R([-.178,s*.22,.22],[.049,s*.22,.22],.019,M.steelDark,10)
 }
 R([.03,-.24,.29],[.03,.24,.29],.029,M.steelDark,12)
 const back=(u,z,d)=>[-.25-.21*(z-.4)+d,u,z]
 loft([.40,.62,.9,1.10,1.17].map((z,i)=>{const w=[.24,.27,.27,.25,.22][i];return [back(-w,z,-.08),back(-w,z,-.02),back(w,z,-.02),back(w,z,-.08)]}),M.enamelGrey)
 for(const [z,h,w,t] of [[.60,.30,.45,.085],[.905,.29,.45,.08],[1.235,.19,.31,.09]])group([-.25-.21*(z-.4)+.035,0,z],0,()=>cushion(0,0,0,t,w,h,M[tint],.03,.0))
 for(const s of both)R(back(s*.07,1.1,-.05),back(s*.07,1.2,-.05),.011,M.chrome,10)
 for(const s of both){
  // Rail over the shell joint, head wings and pivot-capped armrest.
  R(back(s*.202,.43,-.09),back(s*.202,1.136,-.09),.021,M.steel,10)
  for(const z of [.56,.89,1.07])screw(...back(s*.202,z,-.111))
  B(-.381,s*.169,1.224,.16,.048,.226,M.navy,.022,.012)
  B(-.06,s*.315,.612,.42,.077,.049,M.steelDark,.021,.012)
  B(-.06,s*.315,.644,.40,.072,.031,M.navy,.023,.01)
  R([-.185,s*.245,.57],[-.185,s*.357,.57],.042,M.alloy,16)
  R([-.185,s*.358,.57],[-.185,s*.367,.57],.025,M.blue,12)
  R([-.19,s*.315,.36],[-.17,s*.315,.60],.018,M.steelDark,12)
  // Harness lying ready over the back and on the cushion.
  let a;for(const p of [back(s*.10,1.12,.03),back(s*.11,.9,.092),back(s*.10,.64,.095),[-.16,s*.13,.49],[.02,s*.17,.492]]){if(a)group([0,0,0],0,()=>loft([a,p].map(q=>[[q[0],q[1]-.022,q[2]],[q[0],q[1]+.022,q[2]],[q[0]+.006,q[1]+.022,q[2]+.003],[q[0]+.006,q[1]-.022,q[2]+.003]]),M.rust));a=p}
  B(.03,s*.17,.497,.079,.056,.017,M.steel,.01,.004)
  B(.048,s*.17,.509,.025,.04,.01,M.red,.003)
 }
}
function core(){
 // Air, power and the ladder to the pilots' deck in one round trunk.
 lathe([[0,1.25],[.05,1.26],[.40,1.26],[.44,1.22],[.44,.80]],M.enamelGrey,72)
 lathe([[.44,.80],[1.02,.78]],M.charcoal,64);lathe([[1.02,.76],[2.05,.76],[2.22,.92],[H-.02,1.3]],M.enamel,64)
 for(const z of [1.02,2.04])lathe([[z-.012,.775],[z-.012,.80],[z+.012,.80],[z+.012,.775]],M.orange,64)
 for(let i=0;i<5;i++){
  const a=i*TAU/5+PI/5
  group([0,0,0],a,()=>{
   // Each spoke carries two restraint anchors and a shoulder pad.
   for(const s of both){
    R([.745,s*.294,1.03],[.825,s*.294,1.365],.025,M.steel,10)
    B(1.079,s*.306,.555,.314,.06,.039,M.charcoal,.014)
    B(1.17,s*.31,.58,.071,.055,.02,M.stainless,.006)
   }
   cushion(.824,0,1.26,.109,.635,.235,M.navy,.04,0,5)
   cushion(1.03,0,.50,.44,.92,.12,M.navy,.05,.02);cushion(.83,0,.84,.09,.86,.44,M.navy,.04,.0)
   for(const s of both)B(1.0,s*.53,.56,.40,.05,.05,M.bambooDark,.02,.01)
  })
  group([0,0,0],a+PI/5,()=>{B(.775,0,1.52,.03,.36,.62,M.enamelGrey,.02,.01);B(.795,0,1.52,.012,.05,.20,M.steel,.006);R([.90,-.30,1.72],[.90,.30,1.72],.016,M.steel,12);for(const s of both)R([.77,s*.30,1.72],[.90,s*.30,1.72],.012,M.steelDark,8)})
 }
 // Ventilation, crew switches and the labelled emergency kit.
 for(let i=0;i<5;i++){
  const c=i*TAU/5
  group([0,0,0],c,()=>{
   B(.795,0,1.899,.141,.522,.208,M.enamelGrey,.025,.007)
   B(.866,0,1.899,.024,.465,.148,M.charcoal,.008)
   for(let j=-5;j<=5;j++)B(.881,.039*j,1.899,.026,.015,.132,M.steel,.004)
   for(const t of both)B(.861,t*.243,1.49,.034,.049,.414,M.blue,.013,.004)
   B(.828,0,1.491,.106,.419,.29,M.charcoal,.015,.007)
   for(const t of both)B(.891,t*.145,1.398,.027,.058,.043,t<0?M.red:M.alloy,.009)
  })
  picture(['S04AIR','S04MED','S04OXY','S04FIRE','S04PATCH'][i],...at(c,.885,1.524),.389,.143,c+PI/2,{})
 }
 // Ladder and its opening towards the back of the room.
 group([0,0,0],PI,()=>{for(const s of both)R([1.42,s*.23,.0],[1.42,s*.23,H-.03],.02,M.steel,14);for(let k=1;k<8;k++)R([1.42,-.23,k*.29],[1.42,.23,k*.29],.015,M.steel,12);C(1.55,0,H-.05,.42,.047,M.steelDark,40);C(1.55,0,H-.08,.396,.032,M.enamel,40);B(1.64,0,H-.115,.056,.245,.047,M.blue,.015)})
}
export const room={
 build(){
  shell();core()
  for(let i=1;i<8;i++)group([0,0,0],i*PI/4,()=>group([3.24,0,0],0,()=>seat('navy')))
  // Hand luggage and a helmet under way.
  for(const [i,m,side] of [[2,'moss',1],[5,'rust',-1],[6,'navy',1]])group([0,0,0],i*PI/4+side*.21,()=>{
   cushion(3.2,0,.20,.30,.50,.36,M[m],.05,.02)
   for(const s of both){
    B(3.2,s*.151,.407,.318,.041,.014,M.blue)
    for(const t of both)B(3.2+t*.157,s*.151,.205,.014,.041,.404,M.blue)
   }
   R([3.2,-.10,.41],[3.2,.10,.41],.012,M.black,8)
  })
  helmet(...at(PI*.75,1.03,.565),2.0)
  // Height and speed for the passengers, beside every open window.
  for(let i=1;i<S.bays;i++)if(!S.shut.includes(i)){
   const a=i*PI/4-.312,p=at(a,wall-.214,1.42)
   picture('DESCENT',...p,.24,.32,a-PI/2,{cd:22,mean:.18})
   group([0,0,1.42],a,()=>{
    B(wall-.122,0,0,.172,.274,.36,M.steelDark,.017,.011)
    for(const s of both)R([4.502,s*.096,-.12],[4.581,s*.096,-.35],.019,M.steel,10)
   })
  }
 },
 bounds:[[-4.8,-4.8,0],[4.8,4.8,2.4]],probes:[.8,.8,.6],texel:.016,map:2048,
 levels:[{z:0}],
 data:{gain:6,key:45,share:.5,door:{x:2.9,y:0,yaw:PI},grip:[wall-.36,-.82,1.2],grit:.1,wear:.35,air:56,envs:[{at:[2.35,-1.6,1.3],box:[[-4.3,-4.3,0],[4.3,4.3,H]]}],floor:'none'}
}
