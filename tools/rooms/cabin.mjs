// The passenger cabin of the crew shuttle S04: one round room, a seat at
// every window, five more round the core. Own axes of the craft: hatch
// towards +x, floor at 0, that is 5.35 m over the feet of the landing gear.
import {B,C,R,lathe,sheet,loft,group,tilt,along,M,lamp,cushion,rail,pipe,picture,helmet,both,TAU,ball,lookout} from './kit.mjs'
import {shuttleSpec as S} from '../../src/shuttle-spec.mjs'
const {sin,cos,PI,min,max,abs}=Math
const wall=4.6,H=S.ceiling-S.floor,sill=S.sill-S.floor,head=S.head-S.floor
const at=(a,r,z)=>[r*cos(a),r*sin(a),z]
// Seen from the middle: angles run down so that the faces look inwards.
const skin=(a0,a1,z0,z1,m,r=wall,n=Math.max(1,Math.ceil(abs(a1-a0)*14)))=>sheet([z0,z1].map(z=>Array.from({length:n+1},(_,i)=>at(a1+(a0-a1)*i/n,typeof r==='function'?r(z):r,z))),m)
const halfAt=z=>S.half[0]+(S.half[1]-S.half[0])*min(1,max(0,(z-sill)/(head-sill)))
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
  for(const z of [.42,1.05,1.7])group([0,0,z],Z,()=>B(wall-.078,0,0,.012,.30,.03,M.enamelGrey,.004))
  group([0,0,0],Z,()=>{for(const z of [.72,1.52])B(wall-.12,0,z,.10,.05,.05,M.steelDark,.01);R([wall-.17,0,.62],[wall-.17,0,1.62],.019,M.orange,14)})
  if(!i){hatch();continue}
  const l=A+.052,r=Z-.052
  // Lining under and over the window, the locker lids in it.
  skin(l,r,.10,sill-.05,M.enamel);skin(l,r,0,.10,M.charcoal,wall-.004);skin(l,r,head+.04,H,M.enamel)
  for(const s of both)sheet(Array.from({length:9},(_,k)=>{const z=sill-.05+(head-sill+.09)*k/8,e=c+s*(halfAt(z)+.012),o=s<0?l:r;return s<0?[at(e,wall,z),at(o,wall,z)]:[at(o,wall,z),at(e,wall,z)]}),M.enamel)
  // Deep reveal, a soft roll round it and the pane.
  const ring=(k,q)=>[...[-1,-.5,0,.5].map(u=>[c+u*(halfAt(sill)+k),sill-q]),...[0,.25,.5,.75].map(v=>{const z=sill-q+(head-sill+2*q)*v;return [c+halfAt(z)+k,z]}),...[1,.5,0,-.5].map(u=>[c+u*(halfAt(head)+k),head+q]),...[0,.25,.5,.75,1].map(v=>{const z=head+q-(head-sill+2*q)*v;return [c-halfAt(z)-k,z]})]
  const inner=ring(.012,.05),pane=ring(-.004,-.01),O=(l,r)=>l.map(([a,z])=>at(a,r,z))
  sheet([O(inner,wall),O(pane,wall+.19)],M.charcoal)
  {const p=O(ring(.018,.058),wall-.018);for(let k=1;k<p.length;k++)R(p[k-1],p[k],.024,M.rubber,10)}
  const w=z=>halfAt(z)-.004
  if(S.shut.includes(i)){
   const n=26
   for(let k=0;k<n;k++){const z=sill+.03+(k+.5)*(head-sill-.05)/n,h=.036,a=w(z);sheet([[z-h/2,.10],[z+h/2,.135]].map(([q,d])=>Array.from({length:9},(_,j)=>at(c+a-2*a*j/8,wall+d,q))),M.enamelGrey)}
   skin(c-w(sill)-.01,c+w(sill)+.01,sill,head,M.black,wall+.16);group([0,0,0],c,()=>B(wall+.09,0,sill+.05,.03,.5,.03,M.steel,.006))
  }else{
   // A flat pane, from edge to edge of an opening in a round wall.
   sheet([sill-.01,head+.01].map(z=>[1,-1].map(q=>at(c+q*(halfAt(z)+.004),wall+.176,z))),M.glassClear)
   // Slats folded up under the head.
   for(let k=0;k<7;k++)skin(c-w(head),c+w(head),head-.012-k*.011,head-.004-k*.011,M.enamelGrey,wall+.09)
  }
  // Ledge below the window, warm wood, with a place for a cup.
  loft([[-1,0],[-.5,0],[0,0],[.5,0],[1,0]].map(([u])=>{const a=c+u*.30;return [at(a,wall-.15,sill-.075),at(a,wall+.01,sill-.075),at(a,wall+.01,sill-.045),at(a,wall-.15,sill-.045)]}),M.bamboo)
  group([0,0,0],c,()=>{for(const s of both){B(wall-.012,s*.62,.27,.02,1.12,.28,M.enamelGrey,.012,.006);B(wall-.028,s*.62,.36,.012,.16,.025,M.steel,.004)}
   // Air outlet over the head of the window.
   B(wall-.03,0,head+.20,.05,1.3,.10,M.charcoal,.01);for(let k=0;k<13;k++)B(wall-.058,-.6+k*.1,head+.20,.012,.012,.085,M.steelDark)})
 }
 // Ceiling: a shallow dish with ribs, light behind the inner lip.
 lathe([[H-.02,1.2],[H-.02,3.9],[H,wall+.02]],M.whiteSoft,96)
 for(let i=0;i<24;i++)group([0,0,0],i*TAU/24,()=>B(3.05,0,H-.035,2.3,.03,.03,M.enamelGrey))
 lathe([[H-.17,2.40],[H-.215,2.42],[H-.215,2.66],[H-.17,2.68],[H-.17,2.665],[H-.20,2.65],[H-.20,2.43],[H-.17,2.415]],M.enamel,96)
 for(let i=0;i<8;i++)group([0,0,0],i*TAU/8,()=>R([2.54,0,H-.20],[2.54,0,H-.02],.012,M.steelDark,10))
 for(let i=0;i<16;i++)group([0,0,0],i*TAU/16,()=>lamp(2.54,0,H-.185,.14,.94,.01,420,'warm','+z'))
 // Little lights over the seats and at the floor.
 for(let i=1;i<8;i++){const p=at(i*PI/4,3.35,H-.055);group([...p.slice(0,2),0],0,()=>C(0,0,p[2],.055,.05,M.steelDark,24,.01));lamp(p[0],p[1],p[2]-.027,.05,.05,.004,34,'warm','-z',{spot:6})}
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
  // The lit rail to leave by.
  for(const z of [.98,1.42])B(x-.17,-w-.10,z,.12,.05,.05,M.steelDark,.01);R([x-.24,-w-.10,.85],[x-.24,-w-.10,1.55],.018,M.steel,14)
 })
 picture('S04',x-.156,0,h+.075,1.1,.12,-PI/2,{});picture('GATE',wall-.01,1.24,1.55,.30,.42,-PI/2-.27,{cd:60,mean:.25})
 lamp(x-.30,0,H-.03,.06,1.1,.01,260,'neutral')
}
// A reclining seat with a harness. Local +x is the way it faces.
function seat(tint){
 for(const s of both){B(-.02,s*.22,.05,.62,.06,.05,M.steelDark,.012,.01);R([.12,s*.22,.07],[.02,s*.22,.33],.024,M.steel,12);R([-.22,s*.22,.07],[-.12,s*.22,.33],.024,M.steel,12)}
 B(-.02,0,.345,.54,.56,.05,M.charcoal,.05,.02)
 cushion(.0,0,.415,.54,.52,.12,M[tint],.05,.02)
 tilt([0,0,0],0,()=>along([-.24,0,.40],[-.42,0,1.18],l=>{
  // z runs up the back from here, y stays across.
  void l
 },[0,1,0]))
 const back=(u,z,d)=>[-.25-.21*(z-.4)+d,u,z]
 loft([.40,.62,.9,1.10,1.17].map((z,i)=>{const w=[.24,.27,.27,.25,.22][i];return [back(-w,z,-.08),back(w,z,-.08),back(w,z,-.02),back(-w,z,-.02)]}),M.charcoal)
 for(const [z,h,w,t] of [[.60,.30,.45,.085],[.905,.29,.45,.08],[1.235,.19,.31,.09]])group([-.25-.21*(z-.4)+.035,0,z],0,()=>cushion(0,0,0,t,w,h,M[tint],.03,.0))
 for(const s of both)R(back(s*.07,1.1,-.05),back(s*.07,1.2,-.05),.011,M.chrome,10)
 for(const s of both){
  B(-.06,s*.315,.62,.40,.065,.045,M.bambooDark,.02,.012);R([-.19,s*.315,.36],[-.17,s*.315,.60],.018,M.steelDark,12)
  // Harness lying ready over the back and on the cushion.
  let a;for(const p of [back(s*.10,1.12,.03),back(s*.11,.9,.092),back(s*.10,.64,.095),[-.16,s*.13,.49],[.02,s*.17,.492]]){if(a)group([0,0,0],0,()=>loft([a,p].map(q=>[[q[0],q[1]-.022,q[2]],[q[0],q[1]+.022,q[2]],[q[0]+.006,q[1]+.022,q[2]+.003],[q[0]+.006,q[1]-.022,q[2]+.003]]),M.rust));a=p}
  B(.03,s*.17,.497,.06,.05,.014,M.chrome,.01,.004)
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
   cushion(1.03,0,.50,.44,.92,.12,M.navy,.05,.02);cushion(.83,0,.84,.09,.86,.44,M.navy,.04,.0)
   for(const s of both)B(1.0,s*.53,.56,.40,.05,.05,M.bambooDark,.02,.01)
  })
  group([0,0,0],a+PI/5,()=>{B(.775,0,1.52,.03,.36,.62,M.enamelGrey,.02,.01);B(.795,0,1.52,.012,.05,.20,M.steel,.006);R([.90,-.30,1.72],[.90,.30,1.72],.016,M.steel,12);for(const s of both)R([.77,s*.30,1.72],[.90,s*.30,1.72],.012,M.steelDark,8)})
 }
 // Ladder and its opening towards the back of the room.
 group([0,0,0],PI,()=>{for(const s of both)R([1.42,s*.23,.0],[1.42,s*.23,H-.03],.02,M.steel,14);for(let k=1;k<8;k++)R([1.42,-.23,k*.29],[1.42,.23,k*.29],.015,M.steel,12);C(1.55,0,H-.028,.42,.02,M.black,48);lathe([[H-.06,0],[H-.06,0]],M.black,4)})
}
export const room={
 build(){
  shell();core()
  for(let i=1;i<8;i++)group([0,0,0],i*PI/4,()=>group([3.24,0,0],0,()=>seat(['navy','rust'][i%2])))
  // Hand luggage and a helmet under way.
  for(const [i,m,s] of [[2,'moss',1],[5,'rust',-1],[6,'navy',1]])group([0,0,0],i*PI/4+s*.21,()=>{cushion(3.2,0,.20,.30,.50,.36,M[m],.05,.02);R([3.2,-.10,.41],[3.2,.10,.41],.012,M.black,8)})
  helmet(...at(PI*.75,1.03,.565),2.0)
  // Height and speed for the passengers, beside every open window.
  for(const i of [1,2,6,7]){const a=i*PI/4-.352,p=at(a,wall-.055,1.42);picture('DESCENT',p[0],p[1],p[2],.24,.32,a-PI/2,{cd:22,mean:.18});group([0,0,1.42],a,()=>B(wall-.035,0,0,.036,.27,.35,M.black,.012))}
 },
 bounds:[[-4.8,-4.8,0],[4.8,4.8,2.4]],probes:[.8,.8,.6],texel:.016,map:2048,
 levels:[{z:0}],
 data:{gain:6,key:45,share:.5,door:{x:2.9,y:0,yaw:PI},grip:[wall-.36,-.82,1.2],grit:.1,wear:.35,air:56,envs:[{at:[2.35,-1.6,1.3],box:[[-4.3,-4.3,0],[4.3,4.3,H]]}],floor:'none'}
}
