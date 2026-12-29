// A home for eight. The printed shell is 10 m wide and 10 m high inside.
// Ground floor: suit lobby, table, kitchen, seats, planted light well,
// washroom. Above: a gallery with eight sleeping cabins round the well.
import {B,C,R,lathe,sheet,loft,group,tilt,along,M,lamp,glow,white,cushion,cloth,rnd,reseed,leaf,bush,potAt,mug,plate,bowl,books,bolts,rail,ball,pipe,picture,helmet,tumbler,carafe,jar,lookout,bottle,both,TAU} from './kit.mjs'
const {sin,cos,PI,abs,sqrt,max,min}=Math
const Y0=-14,Y1=12,deck=3.2,well=1.9,front=2.85
const wallX=z=>z<=5?5:sqrt(max(0,25-(z-5)**2))

function shell(){
 // Lining in courses, between ribs every 2.6 m.
 const prof=[[5,0],[5,1.1],[5,2.2],[5,3.6],[5,5]],n=20
 for(let i=1;i<=n;i++){const a=PI*i/n;prof.push([5*cos(a),5+5*sin(a)])}
 prof.push([-5,3.6],[-5,2.2],[-5,1.1],[-5,0])
 const rows=[]
 for(let j=0;j<=10;j++)rows.push(prof.map(([x,z])=>[x,Y0+(Y1-Y0)*j/10,z]))
 // Seen from inside.
 for(let j=0;j<10;j++)for(let i=1;i<prof.length;i++)sheet([[rows[j][i-1],rows[j][i]],[rows[j+1][i-1],rows[j+1][i]]],M.ceramicWhite)
 for(let k=0;k<=10;k++){
  const y=Y0+.14+(Y1-Y0-.28)*k/10,d=.13,w=.12
  for(let i=1;i<prof.length;i++){
   const P=([x,z],o)=>{const a=z<=5?(x>0?0:PI):Math.atan2(z-5,x);return [x-o*cos(a),z-o*sin(a)]}
   const [a,b]=[prof[i-1],prof[i]],[c,e]=[P(a,d),P(b,d)]
   loft([[[a[0],y-w,a[1]],[b[0],y-w,b[1]],[e[0],y-w,e[1]],[c[0],y-w,c[1]]],[[a[0],y+w,a[1]],[b[0],y+w,b[1]],[e[0],y+w,e[1]],[c[0],y+w,c[1]]]].map(r=>r.reverse()),M.ceramicWhite)
  }
 }
 B(0,(Y0+Y1)/2,-.1,10,Y1-Y0,.2,M.floor)
 // End walls of enamelled panels with recessed joints.
 for(const [y,s] of [[Y0,1],[Y1,-1]]){
  B(0,y-s*.15,5,10,.1,10,M.charcoal)
  for(let i=-4;i<4;i++)for(let j=0;j<8;j++){
   const x=i*1.25+.625,z=j*1.25+.625
   if(s>0&&abs(x)<1.7&&z<2.6)continue
   if(z>5&&Math.hypot(abs(x)-.55,z-5.55)>4.9)continue
   B(x,y-s*.045,z,1.225,.09,1.225,z<1.2?M.enamelGrey:M.enamel,.012,.01)
   for(const u of both)for(const v of both)C(x+u*.56,y+s*.002,z+v*.56,.011,.006,M.steel,8)
  }
 }
 // Skirting and a service rail along both sides.
 for(const s of both){
  B(s*4.93,-1,.06,.1,25.6,.12,M.charcoal,.01,.008)
 }
}
function hatch(){
 // The inner face of the round pressure door.
 tilt([0,Y0+.02,1.35],TAU/4,()=>{
  const ringed=(a,b,r0,r1,m)=>lathe([[a,r0],[a,r1],[b,r1],[b,r0],[a,r0]],m,56)
  lathe([[.12,1.30],[-.10,1.30],[-.16,1.36],[-.16,1.66],[-.12,1.72],[.12,1.72]],M.enamel,72)
  B(0,.02,.135,3.7,2.74,.05,M.enamelGrey)
  ringed(-.05,.03,1.27,1.31,M.rubber)
  C(0,0,.03,1.27,.12,M.sand,56,.02)
  for(let i=0;i<28;i++)C(1.51*cos(i*TAU/28),1.51*sin(i*TAU/28),-.175,.02,.03,M.steel,6)
  // Radial ribs, viewport, dogs and the wheel.
  for(let i=0;i<8;i++)group([0,0,0],i*TAU/8+.39,()=>{B(.83,0,-.055,.62,.055,.07,M.sand,.01,.012);B(1.19,0,-.09,.2,.09,.07,M.steel,.012,.012);C(1.03,0,-.09,.035,.09,M.steelDark,12)})
  C(0,.42,-.06,.24,.08,M.steelDark,32,.012);C(0,.42,-.104,.185,.012,M.dim,32)
  C(0,-.16,-.09,.07,.14,M.steelDark,16)
  tilt([0,-.16,-.2],0,()=>{
   let a;for(let i=0;i<=28;i++){const b=[.27*cos(i*TAU/28),.27*sin(i*TAU/28),0];if(a)R(a,b,.016,M.orange,8);a=b}
   for(let i=0;i<3;i++)R([0,0,.04],[.27*cos(i*TAU/3+.5),.27*sin(i*TAU/3+.5),0],.011,M.steel,8)
  })
 })
 for(const s of both){B(s*2.02,Y0+.05,1.35,.34,.14,2.75,M.enamel,.02,.012);B(s*2.02,Y0+.13,1.35,.08,.03,2.6,M.orange,.01,.005)}
 B(0,Y0+.05,2.86,4.38,.14,.24,M.enamel,.02,.012)
 B(0,Y0+.45,.03,2.6,.9,.06,M.floorDark,.03,.01)
 picture('AIR',1.98,Y0+.146,1.62,.24,.32,PI,{cd:95,mean:.25})
 B(1.98,Y0+.132,1.62,.28,.024,.36,M.black,.01)
 picture('LOCK',-1.98,Y0+.146,1.55,.24,.42,PI,{})
 // Lit take-hold rail to leave by.
 for(const z of [.98,1.42])B(1.62,Y0+.2,z,.05,.2,.05,M.steelDark,.01)
 R([1.62,Y0+.3,.85],[1.62,Y0+.3,1.55],.018,M.steel,14)
 lamp(0,Y0+.42,2.7,1.5,.1,.03,1500,'neutral')
 B(0,Y0+.42,2.74,1.6,.17,.06,M.charcoal,.01)
}
function lobby(){
 // Benches, boot trays, lockers and two suits' worth of hanging gear.
 for(const s of both){
  const x=s*4.52
  for(let i=0;i<4;i++){
   const y=-13.2+i*.72
   B(x+s*.03,y,1.12,.75,.70,2.1,M.enamel,.014,.01)
   B(x-s*.352,y,1.12,.018,.66,2.02,i===2&&s<0?M.blue:M.enamelGrey,.008,.004)
   for(let k=0;k<5;k++)B(x-s*.363,y,1.86+k*.034,.006,.34,.012,M.black)
   B(x-s*.375,y-.26,1.12,.03,.022,.18,M.steel,.006,.006)
   picture('L'+(s<0?i+1:i+5),x-s*.364,y+.18,1.66,.12,.12,s*-PI/2+0,{})
  }
  B(x+s*.03,-12.12,2.24,.78,2.98,.09,M.charcoal,.02,.01)
  B(s*3.62,-12.1,.44,.36,2.2,.045,M.bamboo,.02,.012)
  for(const y of [-13,-11.2])B(s*3.62,y,.21,.28,.05,.42,M.steelDark,.01)
  B(s*3.62,-12.1,.03,.42,2.1,.04,M.rubber,.02,.01)
 }
 // Boots standing in the trays.
 for(const [x,y,a,m] of [[-3.6,-12.7,.1,'charcoal'],[-3.58,-12.45,.02,'charcoal'],[-3.63,-11.5,-.1,'rust'],[-3.6,-11.27,.05,'rust'],[3.6,-12.2,3.1,'moss'],[3.6,-11.96,3.2,'moss']])group([x,y,.05],a,()=>{
  B(0,0,.012,.29,.10,.024,M.rubber,.035,.004);cushion(.03,0,.065,.23,.095,.09,M[m],.03,.015,4);C(-.075,0,.15,.05,.2,M[m],12,.02)
 })
 // Helmets wait on the lockers and the bench, air stands ready by the door.
 for(const s of both)for(let i=0;i<4;i++)if(i!==(s>0?2:1))helmet(s*4.40,-13.15+i*.70,2.285,(s>0?PI:0)+[.3,-.2,.1,-.35][i])
 helmet(-3.62,-11.95,.463,.5);helmet(3.60,-12.75,.463,2.7)
 for(const s of both)for(let i=0;i<3;i++)bottle(s*(2.55+.21*i),Y0+.24,.0,.085,1.1,['blue','blue','green'][i])
 for(const s of both){B(s*2.76,Y0+.16,.80,.70,.03,.05,M.chrome,.006);B(s*2.76,Y0+.36,.80,.70,.012,.05,M.chrome,.004)}
 lookout(4.55,-11.25,2.62,PI*.75+PI/2,.30);lookout(-4.55,5.35,2.62,PI*.25,.30)
 // Rug
 B(0,-11.9,.012,2.6,1.7,.02,M.navy,.04,.006)
}
function gallery(){
 // Deck: a ring of floor around the open well.
 const T=.2,z=deck-T/2
 for(const s of both){
  B(s*(5+well)/2,-1.8,z,5-well,19.6,T-.03,M.enamel)
  B(s*(5+well)/2,-1.8,deck-.012,5-well,19.6,.024,M.bamboo)
  for(let i=0;i<9;i++)B(s*3.45,-11.4+i*2.42,deck-T-.06,3.1,.09,.12,M.charcoal,.012,.01)
  B(s*(well+.02),-1.8,z-.02,.09,19.6,T+.06,M.charcoal,.012,.01)
  // Deck lamps under the gallery, in line with the beams.
  for(let i=0;i<8;i++){
   const y=-10.19+i*2.42
   B(s*3.35,y,deck-T-.045,.11,1.34,.05,M.charcoal,.01)
   lamp(s*3.35,y,deck-T-.074,.07,1.25,.012,i<1?700:800,'warm')
  }
 }
 B(0,10,z,10,4,T-.03,M.enamel);B(0,10,deck-.012,10,4,.024,M.bamboo)
 B(0,8.02,z-.02,3.8,.09,T+.06,M.charcoal,.012,.01)
 B(0,-12.8,z,10,2.4,T-.03,M.enamel);B(0,-12.8,deck-.012,10,2.4,.024,M.bamboo)
 B(0,-11.58,z-.02,3.8,.09,T+.06,M.charcoal,.012,.01)
 for(const x of [-2.6,0,2.6]){B(x,-12.6,deck-T-.045,1.3,.11,.05,M.charcoal,.01);lamp(x,-12.6,deck-T-.074,1.2,.07,.012,900,'neutral')}
 for(const x of [-3.4,3.4]){B(x,10,deck-T-.045,1.3,.11,.05,M.charcoal,.01);lamp(x,10,deck-T-.074,1.2,.07,.012,900,'neutral')}
 // Balustrade: posts, a bamboo rail, stretched wires.
 function guard(a,b){
  const L=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(L/1.25),at=t=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]
  for(let i=0;i<=n;i++){const [x,y]=at(i/n);B(x,y,deck+.5,.035,.035,1.0,M.charcoal,.006);C(x,y,deck+.01,.045,.02,M.steel,14)}
  for(let k=1;k<6;k++)R([...a,deck+.165*k+.02],[...b,deck+.165*k+.02],.006,M.chrome,8)
  const yaw=Math.atan2(b[1]-a[1],b[0]-a[0]),[x,y]=at(.5);group([x,y,deck+1.03],yaw,()=>B(0,0,0,L+.05,.07,.04,M.bamboo,.014,.012))
 }
 for(const s of both)guard([s*(well+.0),-11.5],[s*(well+.0),s>0?7.95:7.95])
 guard([-well,-11.55],[well,-11.55]);guard([-well,8],[.55,8]);guard([1.75,8],[well,8])
}
function stairs(){
 // Sixteen treads between two steel strings, on the east of the well.
 const x=1.15,w=1.02,y0=2.35,run=.35,n=16,h=deck/n
 for(let i=0;i<n;i++){
  const y=y0+run*(i+.5),z=h*(i+1)
  B(x,y,z-.022,w,run+.03,.044,M.bamboo,.012,.008);B(x,y-run/2+.0,z-.02,w-.02,.012,.03,M.rubber)
 }
 for(const s of both){
  const u=x+s*(w/2+.03),a=[y0-.05,-.02],b=[y0+run*n,deck-.0]
  loft([[-.025],[.025]].map(([d])=>[[u+d,a[0]-.02,0],[u+d,a[0]+.32,0],[u+d,b[0],b[1]-.33],[u+d,b[0],b[1]-.02],[u+d,a[0]+.05,.26]]),M.charcoal)
  const top=[[u,y0+.1,1.0],[u,y0+run*n-.05,deck+1.0]]
  for(let i=0;i<=5;i++){const t=i/5,y=top[0][1]+(top[1][1]-top[0][1])*t,z=top[0][2]+(top[1][2]-top[0][2])*t;B(u,y,z-.5,.03,.03,1.0,M.charcoal,.005)}
  for(let k=1;k<6;k++)R([u,top[0][1],top[0][2]-k*.16],[u,top[1][1],top[1][2]-k*.16],.006,M.steel,8)
  R(top[0],top[1],.024,M.bamboo,14)
 }
}
function cabins(){
 // Four on each side. Two stand open, the rest have the blind down.
 reseed(41)
 for(const s of both)for(let i=0;i<4;i++){
  const y0=-10.9+i*2.75,yc=y0+1.375,open=(s<0&&i===1)||(s>0&&i===2),lit=open||(s>0&&i===0)
  const H=2.28,xf=s*front
  // Side walls, head and the framed front.
  for(const y of [y0,...(i===3?[y0+2.75]:[])])B(s*3.88,y,deck+H/2,2.1,.07,H,M.enamel,.01,.01)
  B(s*3.88,yc,deck+H+.03,2.2,2.75,.06,M.enamel)
  B(xf,yc,deck+H-.12,.08,2.68,.24,M.enamel,.01,.01)
  picture('H'+(s<0?i+1:i+5),xf-s*.043,yc-.75,deck+H-.12,.2,.2,-s*PI/2,{})
  B(xf,y0+.46,deck+1.02,.07,.78,2.04,M.sand,.012,.01)
  B(xf-s*.036,y0+.46,deck+1.35,.012,.5,.9,M[['panelMoss','panelBlue','panelRust','panelOat'][(i+(s>0?2:0))%4]],.02,.006)
  if(open){
   // The blind is folded aside.
   for(let k=0;k<9;k++)B(xf+s*.02,y0+.92+k*.028,deck+1.02,.05,.014,2.0,M.oat,.004)
  }else cloth((u,v)=>[xf+s*(.01+.022*sin(u*TAU*9)),y0+.88+1.8*u,deck+.04+2.0*v],72,2,M.oat)
  if(!lit)continue
  // Bed along the outer wall, with a rumpled blanket.
  const bx=s*4.42
  B(bx,yc,deck+.2,.98,2.62,.36,M.bamboo,.012,.01)
  for(const q of both)B(s*3.92,yc+q*.65,deck+.2,.012,1.2,.24,M.bambooDark,.006,.004)
  cushion(bx,yc,deck+.47,.92,2.5,.17,M.linen,.05,.015,8)
  const m=M[['rust','navy','moss'][i%3]]
  cloth((u,v)=>{const x=(u-.5)*1.02,y=-.98+1.62*v,f=.012*sin(11*v+4*u)+.016*sin(6*u-9*v)*u+.01*sin(23*v*u)
   const edge=Math.max(0,abs(x)-.44);return [bx-s*x,yc+y,deck+.612+f-edge*2.1]},26,30,m)
  cushion(bx+s*.02,yc+1.02,deck+.64,.62,.40,.13,M.linen,.05,.03,8)
  cushion(bx-s*.12,yc+.72,deck+.66,.42,.34,.1,M.oat,.05,.03,8)
  // Shelf, reading lamp, a few things of one's own.
  B(s*4.78,yc,deck+1.36,.28,2.3,.03,M.bamboo,.008,.006)
  books(s*4.78-.08,yc-.9,deck+1.375,9,PI/2,.16);bowl(s*4.76,yc+.1,deck+1.376,.06,'glazeRust')
  const t=potAt(s*4.77,yc+.62,deck+1.376,.07,.1,'glaze');bush(s*4.77,yc+.62,t,.2,.12,16,['leafLight','leaf'],.11,.05)
  B(s*4.7,yc-.05,deck+1.325,.05,1.5,.028,M.charcoal,.006);lamp(s*4.7,yc-.05,deck+1.308,.03,1.4,.008,420,'warm')
  if(open){B(s*3.2,y0+.36,deck+.72,.5,.56,.03,M.bamboo,.012,.006);R([s*3.2,y0+.1,deck],[s*3.2,y0+.1,deck+.7],.018,M.steelDark,12);mug(s*3.16,y0+.4,deck+.736,'glazeRust',1.2)
   picture('NOTE',s*3.3,y0+.09,deck+1.5,.34,.24,PI,{cd:70,mean:.4})}
 }
 // Lids of the cabins store soft bags.
 for(const s of both)for(let i=0;i<9;i++)cushion(s*(3.55+rnd(.35)),-10.4+i*1.2,deck+2.34+.17,.62,.8,.34,M[['oat','navy','sand','moss'][i%4]],.09,.05,6)
}
// Mirrors on the roof follow the Sun and send its light down the well, a
// little towards the hatch. Each panel throws one patch past the galleries.
const slant=[.14,-.42,-1],far=Math.hypot(...slant)
const sunbeam={way:slant.map(v=>v/far),lux:3800,spread:.006,rgb:[1.03,1,.93]}
// A small fitting that gathers its light on what is below it.
function spot(x,y,lm,tint='warm',z=deck-.2){
 C(x,y,z-.02,.062,.05,M.charcoal,20,.006);lamp(x,y,z-.047,.085,.085,.003,lm,tint,'-z',{spot:7})
}
function spots(){
 // Along the shelves above the seat, the worktop and the boards behind.
 for(const y of [-8.05,-7.1,-6.15,-5.2])spot(4.42,y,1500)
 for(const y of [-7.6,-5.6])spot(3.2,y,1300)
 for(const y of [-9.0,-7.7,-6.4,-5.1])spot(-3.95,y,1300)
 for(const y of [1.4,2.6,3.8])spot(-4.3,y,1200,'neutral')
 for(const y of [-1.2,.6,6.4])spot(4.45,y,1000)
 for(const y of [-1.6,6.4])spot(-4.45,y,1000)
 for(const x of [-3.55,3.55])spot(x,7.35,1300,'neutral')
}
function sky(){
 // A panel of daylight over the well, with rounded ends and a white reveal.
 for(let i=0;i<8;i++){
  const y=-10.1+i*2.42
  B(0,y,8.36,2.36,2.32,.1,M.enamel,.03,.01)
  lamp(0,y,8.3,2.12,2.08,.012,6500,'day','-z',{beam:sunbeam})
  for(const s of both){B(s*1.12,y,8.29,.05,2.2,.05,M.enamel,.008);R([s*1.0,y,8.4],[s*1.0,y,9.85],.008,M.steel,8)}
 }
 // Air trunk and cables above the cabins.
 for(const s of both){
  pipe([[s*2.55,-13.6,7.2],[s*2.55,11.6,7.2]],.19,'duct',28)
  // Rolled seams of the spiral trunk.
  for(let i=0;i<42;i++)group([s*2.55,-13.4+i*.6,7.2],0,()=>tilt([0,0,0],TAU/4,()=>lathe([[-.006,.19],[-.003,.195],[.003,.195],[.006,.19]],M.duct,28)))
  for(let i=0;i<10;i++){C;group([s*2.55,-12.7+i*2.6,7.2],0,()=>tilt([0,0,0],TAU/4,()=>lathe([[-.03,.19],[-.03,.205],[.03,.205],[.03,.19]],M.steel,24)));R([s*2.55,-12.7+i*2.6,7.4],[s*2.55,-12.7+i*2.6,9.2],.006,M.steel,6)}
  for(let i=0;i<9;i++)group([s*2.42,-11.4+i*2.6,7.07],0,()=>B(0,0,0,.14,.5,.03,M.black,.01))
  for(let k=0;k<3;k++)pipe([[s*(3.62+.06*k),-13.8,6.35-.03*k],[s*(3.62+.06*k),11.8,6.35-.03*k]],.02,['copper','steel','black'][k],10)
 }
}
function dining(){
 reseed(12)
 const y=-7.4
 // Eight sit at one table under the light.
 B(0,y,.735,1.12,3.1,.045,M.bamboo,.05,.014)
 B(0,y,.69,.9,2.86,.05,M.charcoal,.02,.01)
 for(const q of both){B(0,y+q*1.12,.35,.10,.10,.64,M.charcoal,.012);B(0,y+q*1.12,.025,.78,.12,.05,M.charcoal,.02,.012)}
 for(const s of both)for(let i=0;i<4;i++){
  const pull=(s>0&&i===2)?.38:rnd(.02,.12),a=rnd(-.09,.09)+((s>0&&i===2)?.5:0)
  chair(s*(.80+pull),y-1.12+i*.75,(s>0?PI:0)+a,i%4===1?'rust':'oat')
 }
 // Breakfast is half cleared.
 for(const [x,v,r] of [[-.33,-1.1,.12],[-.34,-.36,.12],[.33,-.38,.12],[.34,.42,.12]]){plate(x,y+v,.758,r,'glaze')}
 bowl(-.33,y-1.1,.768,.07,'glazeBlue');bowl(.33,y-.38,.768,.07,'glazeRust')
 for(const [x,v,m,a] of [[-.2,-.8,'glazeRust',.4],[.18,-.62,'glaze',2.2],[-.16,.0,'glazeBlue',3.6],[.22,.78,'glaze',5],[-.3,1.15,'glazeRust',1]])mug(x,y+v,.758,m,a)
 carafe(-.08,y-.78,.758);carafe(.12,y+1.0,.758,.9);for(const [x,v] of [[-.42,-.92],[-.12,-1.02],[.40,-.22],[.16,.20],[.43,.62],[-.40,.30],[-.2,.62]])tumbler(x,y+v,.758)
 // A big bowl of tomatoes, a jug, bread on a board.
 bowl(.02,y+.42,.758,.17,'glaze');for(let i=0;i<9;i++)ball(.02+.075*cos(i*2.4)*(i?1:.0),y+.42+.075*sin(i*2.4)*(i?1:0),.758+.075+(i%3)*.02,.034,'tomato',16)
 group([.03,y-.12,.758],.3,()=>{B(0,0,.01,.36,.22,.02,M.bambooDark,.03,.006);cushion(0,.01,.06,.29,.13,.10,M.crust,.05,.035,10)})
 group([-.02,y-1.28,.758],.0,()=>lathe([[0,0],[0,.05],[.01,.056],[.12,.062],[.2,.04],[.245,.045],[.25,.043],[.2,.036],[.12,.057],[.012,.05],[.012,0]],M.glaze,28))
 // Pendant: three shaded lamps from the gallery beams.
 R([-well,y-.0,3.0],[well,y-.0,3.0],.018,M.charcoal,12)
 for(const v of [-.0]){}
 for(const v of [-1,0,1]){
  R([-1.86,y+v,3.06],[1.86,y+v,3.06],.007,M.steel,8)
  R([0,y+v,3.05],[0,y+v,2.12],.004,M.black,6)
  group([0,y+v,1.86],0,()=>{lathe([[.0,.185],[.004,.19],[.12,.13],[.21,.045],[.26,.03],[.26,.0]],M.brightCopper,48);lathe([[.005,.183],[.11,.128],[.19,.045],[.19,0]].reverse(),M.enamel,32);C(0,0,.075,.06,.012,glow(white.warm,760/(PI*PI*.0036)),24)})
 }
}
function chair(x,y,a,m){
 group([x,y,0],a+PI,()=>{
  // Sits facing local +x.
  for(const u of both)for(const v of both)R([u*.2,v*.2,0],[u*.16,v*.17,.44],.013,M.charcoal,10)
  for(const u of both)for(const v of both)C(u*.2,v*.2,.006,.018,.012,M.rubber,10)
  cushion(0,0,.455,.43,.44,.055,M[m],.03,.012,8)
  B(0,0,.425,.38,.38,.02,M.bambooDark,.03,.006)
  for(const v of both)R([-.17,v*.17,.42],[-.235,v*.16,.84],.012,M.charcoal,10)
  const back=[];for(let i=0;i<=8;i++){const v=(i/8-.5)*.40,c=.03*(1-(2*i/8-1)**2);back.push([[-.205-c,v,.60],[-.235-c,v,.86]])}
  for(let i=1;i<9;i++)for(const [p,q,d] of [[back[i-1],back[i],0],[back[i],back[i-1],.016]])sheet([[p[0],p[1]].map(w=>[w[0]+d,w[1],w[2]]),[q[0],q[1]].map(w=>[w[0]+d,w[1],w[2]])],M.bamboo)
 })
}
function kitchen(){
 // West side under the gallery: worktop, sink, two ovens, cold store.
 const x=-4.6,y0=-9.6,y1=-4.0,L=y1-y0,yc=(y0+y1)/2
 B(x,yc,.46,.68,L,.80,M.enamel,.01,.008)
 B(x+.30,yc,.05,.06,L,.1,M.black)
 for(let i=0;i<7;i++){const y=y0+.4+i*.8;B(x+.346,y,.50,.018,.784,.70,i===3||i===4?M.glossBlack:M.sand,.008,.005);R([x+.385,y-.25,.80],[x+.385,y+.25,.80],.009,M.chrome,12);for(const q of both)R([x+.35,y+q*.21,.80],[x+.385,y+q*.21,.80],.006,M.chrome,8)}
 for(const y of [y0+2.8,y0+3.6]){B(x+.357,y,.46,.006,.56,.36,M.dim,.02);picture('OVEN',x+.358,y,.735,.3,.05,PI/2,{cd:60,mean:.12})}
 B(x+.01,yc,.885,.72,L+.02,.04,M.basalt,.012,.008)
 // Splash wall, shelf and the strip of light below it.
 B(-4.965,yc,1.25,.03,L,.70,M.glaze)
 for(let i=1;i<14;i++)B(-4.949,y0+i*.4,1.25,.004,.006,.70,M.enamelGrey)
 B(-4.8,yc,1.63,.36,L,.035,M.bamboo,.01,.008)
 B(-4.72,yc,1.602,.05,L-.2,.022,M.charcoal);lamp(-4.72,yc,1.588,.03,L-.3,.008,3000,'neutral')
 B(-4.8,yc,2.08,.36,L,.03,M.bamboo,.01,.008)
 for(let i=0;i<8;i++)B(-4.95,y0+.35+i*.7,1.86,.03,.03,.5,M.charcoal)
 reseed(5)
 for(let i=0;i<11;i++){const y=y0+.3+i*.23;group([-4.8,y,1.648],0,()=>{lathe([[0,0],[0,.075],[.15,.08],[.17,.06],[.17,0]],M[['glaze','clay','glaze','glazeBlue'][i%4]],20);C(0,0,.182,.062,.022,M.bambooDark,20,.004)})}
 for(let i=0;i<6;i++)plate(-4.8,y0+3.2,1.648+i*.012,.12);for(let i=0;i<4;i++)bowl(-4.8,y0+3.52,1.648+i*.022,.08,'glazeBlue')
 for(let i=0;i<5;i++)mug(-4.76,y0+3.8+i*.12,1.648,['glaze','glazeRust','glazeBlue'][i%3],i)
 for(let i=0;i<9;i++){B(-4.8,y0+.35+i*.35,2.095+.13,.26,.3,.26,M[i%3?'oat':'sand'],.02,.01)}
 for(let i=0;i<4;i++){const t=potAt(-4.8,y0+3.7+i*.42,2.095,.085,.13,i%2?'clay':'glaze');bush(-4.78,y0+3.7+i*.42,t,.22,.17,26,['leaf','leafLight'],.13,.055)}
 // Sink with a tall tap, chopping board, kettle, herbs.
 B(x+.02,y0+1.2,.90,.46,.62,.012,M.stainless,.05,.004);B(x+.02,y0+1.2,.907,.40,.56,.004,M.stainless,.05)
 pipe([[x-.2,y0+1.2,.9],[x-.2,y0+1.2,1.24],[x+.0,y0+1.2,1.24],[x+.0,y0+1.2,1.14]],.012,'chrome',16,4)
 group([x+.03,y0+2.1,.905],.12,()=>{B(0,0,.01,.3,.44,.02,M.bambooDark,.03,.006);for(let i=0;i<5;i++)ball(-.05+.03*(i%2),-.12+i*.05,.045,.027,i%2?'tomato':'leafLight',12);R([.09,-.1,.026],[.09,.05,.026],.009,M.black,8);B(.09,.13,.024,.03,.17,.003,M.steel,.01)})
 B(x-.02,y0+3.4,.908,.50,.86,.010,M.glossBlack,.02,.003);C(x-.02,y0+3.2,.914,.115,.002,M.dim,32);C(x-.02,y0+3.6,.914,.09,.002,M.dim,32)
 group([x-.02,y0+3.2,.917],.7,()=>{lathe([[0,0],[0,.105],[.01,.112],[.12,.105],[.16,.07],[.17,.02],[.185,.018],[.19,0]],M.chrome,40);pipe([[-.09,0,.12],[-.09,0,.24],[.07,0,.24],[.07,0,.15]],.008,'black',8,3);R([.09,0,.07],[.16,0,.13],.012,M.steel,10)})
 for(let i=0;i<3;i++){const t=potAt(x-.18,y0+4.4+i*.26,.905,.07,.11,'clay');bush(x-.18,y0+4.4+i*.26,t,.2,.13,30,['leafLight','leaf','leafDark'],.075,.035)}
 // Cold stores at the end.
 for(let i=0;i<2;i++){const y=y1+.43+i*.8;B(x,y,1.08,.72,.78,2.12,M.enamelGrey,.02,.012);B(x+.37,y,1.32,.03,.75,1.55,M.stainless,.012,.008);B(x+.37,y,.30,.03,.75,.44,M.stainless,.012,.008);B(x+.402,y+.3,1.3,.03,.024,.6,M.steel,.008,.006);picture(i?'FRIDGE':'FREEZER',x+.387,y-.1,1.82,.2,.1,PI/2,{cd:60,mean:.2})}
 // Pans of copper and steel on a rail under the shelf, jars above, water.
 R([-4.90,y0+1.9,1.50],[-4.90,y0+4.9,1.50],.009,M.chrome,12);for(let i=0;i<4;i++)R([-4.95,y0+1.95+i*.96,1.50],[-4.90,y0+1.95+i*.96,1.50],.007,M.chrome,8)
 for(const [i,[r,m]] of [[.125,'brightCopper'],[.105,'stainless'],[.09,'brightCopper'],[.075,'stainless']].entries()){const y=y0+2.15+i*.34
  R([-4.895,y,1.50],[-4.885,y,1.50-.17],.006,M.chrome,8);group([-4.93,y,1.33-r],0,()=>tilt([0,0,0],-TAU/4,()=>{}));group([-4.93,y,1.33-r],PI/2,()=>tilt([0,0,0],-TAU/4,()=>lathe([[0,0],[0,r*.92],[.006,r*.96],[.05,r],[.052,r*.97],[.010,r*.90],[.008,0]],M[m],36)))}
 for(let i=0;i<5;i++){const y=y0+3.7+i*.16,l=.16+.03*(i%3);R([-4.895,y,1.50],[-4.885,y,1.50-l],.005,M.chrome,8);if(i%2)ball(-4.88,y,1.50-l-.02,.027,'chrome',16);else B(-4.882,y,1.50-l-.045,.004,.05,.09,M.chrome,.001)}
 for(let i=0;i<5;i++)jar(-4.79,y0+4.42+i*.135,1.648,.052,.15+.03*(i%2),['ear','book3','straw','crust','soil'][i])
 carafe(x+.12,y0+1.72,.905);for(let i=0;i<3;i++)tumbler(x+.16-.09*(i%2),y0+1.86+i*.075,.905)
 for(let i=0;i<2;i++)bottle(x-.02,y1+.43+i*.8-.12,2.14,.06,.30,'green')
 // Somebody's towel.
 cloth((u,v)=>[x+.385+.01*sin(8*u)+.008*v,y0+4.55+.32*u,.80-.42*v],10,8,M.linen)
}
function lounge(){
 reseed(77)
 // East side: a corner seat, a low table, the big picture, shelves.
 const x=4.45
 B(3.5,-6.6,.012,2.3,3.9,.022,M.moss,.05,.006)
 B(x,-6.6,.16,.86,3.7,.24,M.bamboo,.02,.01)
 for(let i=0;i<4;i++){cushion(x-.05,-7.98+i*.92,.37,.84,.90,.19,M.oat,.06,.03,9);cushion(x+.32,-7.98+i*.92,.66,.24,.88,.46,M.oat,.08,.02,9)}
 B(3.55,-4.72,.16,1.0,.86,.24,M.bamboo,.02,.01);cushion(3.55,-4.72,.37,.98,.84,.19,M.oat,.06,.03,9)
 for(const [a,b,c,m] of [[4.35,-8.1,.7,'rust'],[4.3,-7.5,.66,'navy'],[4.35,-5.2,.68,'moss']])group([a,b,c],.2,()=>tilt([0,0,0],.12,()=>cushion(0,0,0,.18,.44,.42,M[m],.07,.03,8)))
 cloth((u,v)=>{const y=-6.25+.75*u,k=v*1.25;return k<.5?[4.6+.1-.5*k+.01*sin(9*u),y,.94-.02*k+.008*sin(14*u)]:k<.72?[4.42-.055,y+.02*sin(7*u),.935-(k-.5)*1.9]:[4.36-(k-.72)*1.1,y+.03*sin(5*u),.523+.01*sin(17*u+5*k)]},22,26,M.navy)
 C(3.15,-6.7,.36,.46,.035,M.bamboo,40,.008);C(3.15,-6.7,.18,.05,.34,M.chrome,28);C(3.15,-6.7,.03,.26,.02,M.charcoal,32,.006)
 mug(3.0,-6.5,.378,'glazeBlue',2);tumbler(3.36,-6.55,.378);group([3.05,-6.72,.378],0,()=>lathe([[0,0],[0,.05],[.012,.06],[.05,.12],[.085,.14],[.088,.136],[.05,.112],[.016,.05],[.014,0]],M.glass,36));for(let i=0;i<5;i++)ball(3.05+.045*cos(i*1.26),-6.72+.045*sin(i*1.26),.432,.032,i%2?'orange':'tomato',14);group([3.28,-6.86,.378],.5,()=>{B(0,0,.008,.21,.29,.014,M.black,.012,.004);picture('READ',3.28,-6.86,.3945,.19,.26,.5,{cd:80,mean:.5,tilt:PI/2-.001})})
 books(3.1,-6.95,.378,0)
 B(3.02,-6.92,.388,.16,.22,.018,M.book2,.002);B(3.03,-6.91,.405,.15,.21,.016,M.book3,.002)
 // Media wall on the end of the shelves, facing the seat from the north.
 B(4.0,-3.85,1.45,1.94,.09,2.75,M.sand,.015,.01)
 picture('WINDOW',4.0,-3.904,1.62,1.72,1.0,0,{cd:190,mean:.35});B(4.0,-3.893,1.62,1.78,.012,1.06,M.black,.01)
 B(4.0,-4.0,.86,1.8,.24,.03,M.bamboo,.01,.008)
 const t=potAt(4.72,-4.0,.876,.08,.14,'glazeBlue');bush(4.72,-4.0,t,.3,.2,34,['leafDark','leaf'],.17,.05)
 books(3.2,-4.0,.876,8,0,.16);ball(4.35,-4.02,.876+.06,.06,'rust',24)
 // Shelves on the outer wall above the seat.
 for(const z of [1.42,1.86]){B(4.83,-6.6,z,.26,3.5,.03,M.bamboo,.008,.006)}
 for(let i=0;i<4;i++)books(4.83,-8.1+i*.92,1.435,10+i%3,PI/2,.17)
 for(let i=0;i<3;i++){const y=-7.7+i*1.15;const q=potAt(4.83,y,1.875,.08,.12,['clay','glaze','clay'][i]);bush(4.8,y,q,.26,.22,40,['leaf','leafLight'],.15,.06)}
 books(4.83,-7.3,1.875,7,PI/2,.17);books(4.83,-6.1,1.875,6,PI/2,.17)
}
function garden(){
 reseed(3)
 // Planted bed under the daylight panel, edged with a seat.
 const x0=-1.55,x1=.35,y0=-3.6,y1=1.5,cx=(x0+x1)/2,cy=(y0+y1)/2
 for(const [x,y,w,l] of [[cx,y0,x1-x0+.24,.24],[cx,y1,x1-x0+.24,.24],[x0,cy,.24,y1-y0+.24],[x1,cy,.24,y1-y0+.24]]){B(x,y,.21,w-.06,l-.06,.42,M.brick,.01);B(x,y,.445,w+.08,l+.08,.05,M.bamboo,.016,.012)}
 B(cx,cy,.17,x1-x0,y1-y0,.34,M.soil)
 for(let i=0;i<260;i++){const x=rnd(x0+.16,x1-.16),y=rnd(y0+.16,y1-.16);ball(x,y,.34+rnd(.008),rnd(.008,.022),rnd()<.3?'bark':'soil',6)}
 // A dwarf citrus tree, ferns, lettuces along the edge.
 tree(cx-.05,-.7,.34);tree(cx+.12,-2.75,.34,.8)
 for(let i=0;i<12;i++){const a=rnd(x0+.3,x1-.3),b=rnd(y0+.35,y1-.35);if(abs(b+.7)<.25||abs(b+2.75)<.25)continue;bush(a,b,.34,rnd(.3,.55),rnd(.28,.42),46,[['leaf','leafDark'],['leafLight','leaf']][i%2],rnd(.2,.34),rnd(.045,.08))}
 for(let i=0;i<9;i++)for(const x of [x0+.27,x1-.27]){const y=y0+.4+i*.54;for(let k=0;k<16;k++){const a=k*2.4;leaf([x+.02*cos(a),y+.02*sin(a),.35],a,1.25-.055*k,.15,.085,M[k<7?'leafLight':'leaf'],.9)}}
 // Drip line and a small pump box.
 for(const x of [x0+.16,x1-.16])pipe([[x,y0+.2,.39],[x,y1-.2,.39]],.007,'black',8)
}
function tree(x,y,z,k=1){
 const tips=[]
 function limb(a,dir,len,r,d){
  const b=a.map((v,i)=>v+dir[i]*len);along(a,b,L=>lathe([[0,r],[L,r*.72]],M.bark,9))
  if(d===0){tips.push(b);return}
  for(let i=0;i<3;i++){const w=i*2.1+rnd(1),t=rnd(.55,.85);const v=[dir[0]+t*cos(w),dir[1]+t*sin(w),dir[2]*.9+.15],n=Math.hypot(...v);limb(b,v.map(q=>q/n),len*rnd(.62,.8),r*.62,d-1)}
  if(d<3)tips.push(b)
 }
 limb([x,y,z],[.03,.02,1],.62*k,.034*k,3)
 for(const p of tips)for(let i=0;i<20;i++){const a=rnd(TAU);leaf([p[0]+rnd(-.09,.09),p[1]+rnd(-.09,.09),p[2]+rnd(-.09,.09)],a,rnd(-.3,1.1),rnd(.075,.115),.042,M[i%3?'leafDark':'leaf'],.4)}
 for(let i=0;i<13;i++){const p=tips[Math.floor(rnd(tips.length))];ball(p[0]+rnd(-.08,.08),p[1]+rnd(-.08,.08),p[2]-.07,.032*k,'orange',14)}
}
function rear(){
 reseed(21)
 // Under the landing: washroom, laundry and the door to the passage.
 B(0,8.1,1.49,10,.1,0,M.enamel)
 for(const [x,w] of [[-3.55,2.9],[3.55,2.9]])B(x,8.2,1.485,w,.1,2.97,M.enamel,.01)
 for(const [x,n,t] of [[-3.55,'WASH','blue'],[3.55,'LAUNDRY','moss']]){
  B(x,8.13,1.06,1.0,.06,2.1,M.sand,.012,.01);B(x,8.10,1.5,.36,.02,.5,M.dim,.03);B(x+.38,8.085,1.05,.025,.05,.22,M.steel,.006,.006)
  for(const s of both)B(x+s*.56,8.12,1.08,.09,.1,2.2,M.charcoal,.01);B(x,8.12,2.2,1.21,.1,.09,M.charcoal,.01)
  picture(n,x-.95,8.147,1.72,.42,.2,0,{})
 }
 // Inner bay: exercise machine and the way to the other houses.
 B(0,11.86,1.36,2.0,.2,2.72,M.enamelGrey,.03,.015);B(0,11.74,1.28,1.5,.06,2.42,M.sand,.03,.012);B(0,11.70,1.7,.5,.02,.62,M.dim,.06)
 for(const s of both)B(s*.56,11.69,1.1,.035,.07,.5,M.orange,.01,.01)
 picture('PASSAGE',0,11.735,2.6,.9,.18,0,{cd:120,mean:.5,tint:[.2,.8,.35]})
 group([-1.45,9.7,0],.1,()=>{
  B(0,0,.05,.5,1.25,.06,M.charcoal,.04,.02);R([0,-.42,.05],[0,-.30,.82],.03,M.enamel,14);R([0,.2,.05],[0,.28,.72],.03,M.enamel,14);R([0,-.35,.45],[0,.24,.36],.035,M.enamel,14)
  cushion(0,.3,.80,.2,.27,.07,M.black,.03,.01,6);R([-.24,-.36,.98],[.24,-.36,.98],.014,M.black,12);R([0,-.31,.8],[0,-.36,.98],.018,M.steel,12)
  tilt([0,-.32,.38],0,()=>group([0,0,0],0,()=>along([-.05,0,0],[.05,0,0],h=>{C(0,0,h/2,.26,h,M.steelDark,36,.012)})))
  picture('BIKE',0,-.37,1.13,.24,.15,PI,{cd:110,mean:.3,tilt:.3});B(0,-.385,1.12,.27,.02,.18,M.black,.012)
 })
 for(const [x,z] of [[1.3,.28],[1.3,.62],[1.3,.96]]){B(1.45,11.2,z,1.2,.36,.02,M.steelDark);for(let i=0;i<4;i++)group([1.02+i*.28,11.2,z+.085],0,()=>along([0,-.13,0],[0,.13,0],h=>{lathe([[0,0],[0,.05+.01*(z<.5)],[.07,.05+.01*(z<.5)],[.07,.016],[h-.07,.016],[h-.07,.05+.01*(z<.5)],[h,.05+.01*(z<.5)],[h,0]],M.rubber,16)}))}
 for(const s of both)B(1.45+s*.6,11.2,.6,.04,.36,1.2,M.charcoal,.008)
 // West wall beyond the garden: workbench. East: a wall of leaf vegetables.
 B(-4.55,2.6,.75,.8,3.2,.045,M.bamboo,.014,.01);for(const y of [1.2,4.0])for(const x of [-4.2,-4.85])B(x,y,.37,.05,.05,.73,M.charcoal,.008)
 B(-4.6,3.6,.38,.55,.6,.66,M.enamelGrey,.012,.01);for(let i=0;i<3;i++)B(-4.32,3.6,.2+i*.21,.012,.56,.19,M.enamel,.006,.004)
 B(-4.93,2.6,1.55,.05,3.0,1.0,M.charcoal,.01)
 for(let i=0;i<6;i++)for(let j=0;j<4;j++)if((i*3+j)%4)group([-4.89,1.35+i*.46+.05*j,1.2+j*.21],0,()=>{const k=(i+2*j)%4;if(k===0){R([.02,0,-.07],[.02,0,.03],.012,M.orange,8);R([.02,0,.03],[.02,0,.09],.004,M.steel,6)}else if(k===1){B(.02,0,0,.012,.02,.15,M.steel,.004);C;B(.02,0,.085,.012,.045,.03,M.steel,.008)}else if(k===2){R([.02,-.02,-.07],[.02,-.005,.05],.008,M.red,8);R([.02,.02,-.07],[.02,.005,.05],.008,M.red,8)}else B(.03,0,0,.05,.09,.08,M.blue,.01,.008)})
 B(-4.68,2.6,2.06,.05,2.6,.03,M.charcoal);lamp(-4.68,2.6,2.042,.03,2.5,.008,2600,'neutral')
 group([-4.5,2.1,.775],.4,()=>{B(0,0,.05,.32,.2,.1,M.charcoal,.02,.012);R([0,0,.1],[0,0,.38],.01,M.steel,10);B(.05,0,.38,.16,.05,.04,M.enamel,.01,.008)})
 for(let i=0;i<4;i++)B(-4.75,3.2+i*.2,.775+.06,.18,.17,.12,M[['blue','sand','sand','rust'][i]],.01,.006)
 chair(-3.75,2.5,PI,'navy')
 // Leaf wall.
 const X=4.93
 B(X,3.4,1.45,.10,4.4,2.6,M.enamelGrey,.02,.01)
 for(let j=0;j<5;j++){
  const z=.42+j*.5
  B(4.76,3.4,z,.22,4.3,.11,M.enamel,.02,.012);B(4.76,3.4,z+.055,.17,4.2,.012,M.soil)
  B(4.80,3.4,z+.44,.05,4.2,.018,M.charcoal);lamp(4.80,3.4,z+.428,.03,4.1,.008,1500,'day')
  for(let i=0;i<20;i++){const y=1.4+i*.21,m=[['leafLight','leaf'],['leaf','leafDark'],['book1','leafDark'],['leafLight','leafLight'],['leaf','leafLight']][j];for(let k=0;k<11;k++){const a=k*2.4+i;leaf([4.76,y,z+.06],a,1.3-.08*k,rnd(.11,.17),.07,M[m[k%2]],.8)}}
 }
}
function signs(){
 picture('EXIT',0,Y0+.052+.002,3.0-.0,.0001,.0001,PI,{})
 picture('HOME',-2.9,Y0+.052,2.2,.9,.34,PI,{})
 picture('MUSTER',2.95,Y0+.052,1.62,.6,.42,PI,{})
 // Emergency air and extinguishers by the hatch and at the stairs.
 for(const [x,y] of [[2.62,Y0+.16],[2.98,8.02]]){group([x,y,0],0,()=>{lathe([[.18,0],[.18,.07],[.2,.078],[.62,.078],[.68,.05],[.7,.022],[.75,.022],[.75,0]],M.red,24);B(0,0,.78,.05,.12,.03,M.black,.01);pipe([[.03,0,.76],[.12,0,.7],[.11,0,.45]],.009,'black',8,3)})}
 R([.0,-11.55,deck+1.05],[.0,-11.55,deck+1.06],.01,M.steel,8)
}
export {chair,hatch}
export const room={
 build(){shell();hatch();lobby();gallery();stairs();cabins();sky();spots();dining();kitchen();lounge();garden();rear();signs()},
 bounds:[[-5,Y0,0],[5,Y1,6.4]],probes:[1.25,1.3,1.05],texel:.024,
 levels:[{z:0},{z:deck,high:.12}],map:4096,coarse:1.4,
 data:{key:26,door:{x:0,y:Y0+1.0,yaw:PI/2},grip:[1.62,Y0+.3,1.2],ramp:{x0:.6,x1:1.7,y0:2.35,y1:7.95,z0:0,z1:deck},
  envs:[{at:[0,-9.9,1.7],box:[[-5,-14,0],[5,8,8.3]]},{at:[1.0,-3.4,1.7]},{at:[-.6,4.6,1.7]}],floor:'floor',wear:.7,air:56}
}
