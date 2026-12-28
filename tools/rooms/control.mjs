// The room at the top of the control tower. Forward is -y, over the pads.
// Slanted windows on three sides, two rows of desks, a wall of displays.
import {B,C,R,lathe,sheet,loft,group,tilt,along,M,lamp,glow,white,cushion,cloth,rnd,reseed,bush,potAt,mug,books,bolts,ball,pipe,picture,tumbler,carafe,helmet,lookout,both,TAU} from './kit.mjs'
const {sin,cos,PI,abs,hypot}=Math
const W=8,F=-5,K=5,sill=.92,head=3.05,out=.72,H=3.45
const wall=[]
function shell(){
 // Carpet under the desks in a frame of steel, ground stone round it.
 const cx=6.75,c0=-4.25,c1=2.0
 B(0,(F+c0)/2,-.1,2*W,c0-F,.2,M.floor);B(0,(c1+K)/2,-.1,2*W,K-c1,.2,M.floor);for(const s of both)B(s*(W+cx)/2,(c0+c1)/2,-.1,W-cx,c1-c0,.2,M.floor)
 B(0,(c0+c1)/2,-.094,2*cx,c1-c0,.2,M.carpet)
 for(const y of [c0,c1])B(0,y,.005,2*cx+.03,.03,.010,M.stainless,.002,.002);for(const s of both)B(s*cx,(c0+c1)/2,.005,.03,c1-c0,.010,M.stainless,.002,.002)
 // Raised strip along the glass for walking behind the front desks.
 for(let i=0;i<14;i++)B(-7.8+1.2*i,K-.03,H/2,1.18,.06,H,M.enamel,.01,.008)
 for(let i=0;i<13;i++)for(const v of both)C(-7.2+1.2*i+v*.52,K-.066,2.2,.01,.008,M.steel,8)
 B(0,K-.08,.05,2*W,.05,.1,M.black)
 for(const s of both)for(let i=0;i<5;i++)B(s*(W-.03),-.35+1.42*i,H/2,.06,1.4,H,s>0&&i?M.bamboo:M.enamel,.01,.008)
 // Below the windows: a deep sill with the air outlets in it.
 B(0,F+.16,sill/2,2*W,.32,sill,M.enamelGrey,.015,.01);B(0,F+.17,sill+.012,2*W,.38,.03,M.enamel,.012,.01)
 for(let i=0;i<10;i++)for(let k=0;k<4;k++)B(-6.9+1.533*i,F+.09+k*.045,sill+.029,1.1,.014,.006,M.black)
 for(const s of both){B(s*(W-.16),-3.0,sill/2,.32,4,sill,M.enamelGrey,.015,.01);B(s*(W-.17),-3.0,sill+.012,.38,4.05,.03,M.enamel,.012,.01)}
 // Mullions lean outwards with the glass.
 const post=(a,b,w,d,yaw)=>{
  const c=cos(yaw),s=sin(yaw),q=(p,u,v)=>[p[0]+c*u-s*v,p[1]+s*u+c*v,p[2]]
  loft([[-w/2,-d/2],[w/2,-d/2],[w/2,d/2],[-w/2,d/2]].map(()=>0).length?[[a],[b]].map(([p])=>[q(p,-w/2,-d/2),q(p,w/2,-d/2),q(p,w/2,d/2),q(p,-w/2,d/2)]):[],M.charcoal)
 }
 for(let i=0;i<=11;i++){const x=-W+2*W*i/11,t=1+out/W*0;post([x,F+.02,sill],[x*(1+out/W),F-out+.02,head],i%11?.07:.16,.15,0)}
 for(const s of both)for(let i=1;i<=3;i++){const y=F+4*i/3;post([s*W,y,sill],[s*(W+out),y-out*(1-i/3),head],.15,i<3?.07:.16,0)}
 for(const [z,h,d] of [[sill+.03,.06,0],[head,.12,out]]){
  R([-W-d,F-d,z],[W+d,F-d,z],h/2,M.charcoal,8)
  for(const s of both)R([s*(W+d),F-d,z],[s*(W+d),-1,z],h/2,M.charcoal,8)
 }
 // Ceiling: dark baffles with a lighter raft over the desks.
 B(0,-.4,H+.1,2*W+2*out+.4,K-F+2*out+.6,.2,M.acoustic)
 B(0,F-out+.12,H-.18,2*W+2*out,.5,.42,M.charcoal,.02,.01)
 for(const s of both){B(s*(W+out-.1),-3.2,H-.18,.5,5,.42,M.charcoal,.02,.01);B(s*(W+.35),-.98,1.75,.72,.08,3.5,M.enamelGrey)}
 for(const y of [-2.4,.9]){
  B(0,y,3.10,12.6,1.5,.06,M.whiteSoft,.03,.012)
  for(const x of [-5.4,-1.8,1.8,5.4])for(const v of both)R([x,y+v*.5,3.13],[x,y+v*.5,H],.005,M.steel,8)
  // Light goes up to the ceiling's raft and falls softly on the desks.
  for(const v of both){B(0,y+v*.79,3.15,12.5,.05,.05,M.charcoal,.01);}
  for(const v of both){B(0,y+v*.42,3.064,11.9,.10,.012,M.charcoal);for(let i=0;i<4;i++)lamp(-4.45+2.967*i,y+v*.42,3.055,2.9,.06,.004,190,'neutral');for(let i=0;i<4;i++)lamp(-4.45+2.967*i,y+v*.30,3.14,2.9,.06,.004,130,'warm','+z')}
 }
 // Timber slats over the way in, with gathered lamps between them.
 for(let i=0;i<27;i++)B(0,2.02+.105*i,H-.055,15.9,.036,.11,M.bamboo,.004)
 for(let i=0;i<6;i++){const x=-6.25+2.5*i;C(x,3.2,H-.075,.085,.15,M.charcoal,24);lamp(x,3.2,H-.152,.12,.12,.004,1700,'warm','-z',{spot:14})}
 // A cool line at the foot of the sill, for the feet of who walks there.
 for(let i=0;i<5;i++)lamp(-6.2+3.1*i,F+.335,.13,3.0,.006,.03,170,'dusk','+y')
 for(const s of both)lamp(s*(W-.335),-3,.13,.006,3.6,.03,200,'dusk',s>0?'-x':'+x')
 B(0,4.30,3.36,15.6,.16,.10,M.charcoal,.01);for(let i=0;i<5;i++)lamp(-6.2+3.1*i,4.30,3.305,3.0,.09,.004,1500,'warm','-z',{spot:2})
}
function seat(x,y,a,m='navy'){
 group([x,y,0],a,()=>{
  // Faces +x. Five feet, gas lift, shaped back with arms.
  for(let i=0;i<5;i++){const t=i*TAU/5+.3;R([.04*cos(t),.04*sin(t),.09],[.31*cos(t),.31*sin(t),.065],.016,M.chrome,14);ball(.31*cos(t),.31*sin(t),.03,.029,'black',14)}
  C(0,0,.25,.027,.32,M.chrome,20);C(0,0,.17,.04,.17,M.black,16);B(0,0,.42,.3,.26,.04,M.black,.03,.01)
  cushion(.02,0,.475,.49,.50,.075,M[m],.05,.015,10)
  R([-.16,0,.43],[-.30,0,.52],.02,M.black,12);R([-.30,0,.52],[-.31,0,.80],.02,M.black,12)
  const rows=[],back=[];for(let j=0;j<=10;j++){const v=j/10,z=.60+.56*v,row=[],b=[];for(let i=0;i<=12;i++){const u=i/12*2-1,w=.235*(1-.12*v*v),k=.055*u*u-.035*sin(v*PI)-.09*v*v;row.push([-.235+k,u*w,z]);b.push([-.275+k,u*w*.97,z])}rows.push(row);back.push(b.reverse())}
  sheet(rows,M[m]);sheet(back,M.charcoal)
  for(const s of both){pipe([[-.02,s*.24,.43],[-.02,s*.30,.45],[-.02,s*.30,.66]],.012,'black',10,2);B(.03,s*.30,.675,.25,.065,.026,M.black,.025,.01)}
 })
}
function desk(x,y,names,{tall=true}={}){
 // One place, 2.5 m wide. The operator faces -y.
 group([x,y,0],0,()=>{
  B(0,0,.735,2.44,.86,.035,M.laminate,.02,.01);B(0,.435,.735,2.44,.03,.03,M.bamboo,.008,.006)
  for(const s of both){B(s*1.16,-.08,.36,.05,.66,.72,M.charcoal,.01);B(s*.86,-.12,.36,.46,.55,.62,M.enamelGrey,.01,.008);for(const z of [.2,.42,.62])B(s*.86,.162,z,.44,.01,.19,M.enamel,.006,.004)}
  B(0,-.38,.40,2.3,.03,.62,M.charcoal)
  B(0,-.36,.80,2.3,.07,.09,M.charcoal,.01)
 })
 // Three screens on arms, leaning back a little.
 const w=.70,h=.42
 for(let i=0;i<3;i++){
  const u=(i-1)*.745,a=-(i-1)*.27,px=x+u,py=y-.20-(i===1?.07:0),pz=1.045
  if(!names[i])continue
  group([px,py,0],a,()=>{
   R([0,-.1,.75],[0,-.1,1.05],.016,M.black,12);B(0,-.07,pz,.16,.05,.12,M.black,.02,.01)
   B(0,-.024,pz,w+.02,.03,h+.02,M.black,.012,.008)
  })
  const n=[sin(a),-cos(a)]
  picture(names[i],px-n[0]*-.0+0,py+.0,pz,w,h,a+PI,{cd:names[i][0]==='C'&&names[i]!=='CALL'?95:75,mean:.18})
 }
 group([x,y,0],0,()=>{
  B(0,.20,.762,.44,.14,.014,M.black,.012,.005);for(let r=0;r<4;r++)B(0,.155+r*.03,.771,.41,.022,.004,M.charcoal,.004)
  C(.42,.21,.760,.10,.006,M.black,28);ball(.42,.21,.775,.028,'steelDark',18)
  B(-.62,.17,.757,.21,.29,.006,M.paper,.004)
  // Handset with a coiled lead.
  B(-1.0,.1,.775,.11,.2,.04,M.charcoal,.02,.01);R([-1.0,.02,.81],[-1.0,.19,.81],.017,M.black,12)
  let a;for(let k=0;k<=60;k++){const b=[-.93+.004*k+.008*cos(k*1.1),.20+.008*sin(k*1.1),.758];if(a)R(a,b,.0022,M.black,5);a=b}
 })
}
function desks(){
 reseed(9)
 // One gathered lamp in the raft above each place. The rest of the room
 // stays dim, for the eyes that have to look out over the pads.
 for(const [x,y] of [[-4.65,-2.86],[-1.55,-2.86],[1.55,-2.86],[4.65,-2.86],[-1.9,.72],[1.9,.72]])for(const v of both){
  C(x+v*.55,y,3.062,.055,.03,M.charcoal,20,.005);lamp(x+v*.55,y,3.045,.075,.075,.003,1250,'warm','-z',{spot:14})
 }
 const f=[['PADA','PADB','CAM1'],['LANDER','CAM2','WEATHER'],['ROADS','TRAINS','CAM3'],['POWER','GRID','CAM4']]
 f.forEach((n,i)=>desk(-4.65+3.1*i,-3.05,n))
 for(let i=0;i<4;i++)seat(-4.65+3.1*i+rnd(-.15,.15),-2.15+rnd(-.05,.35)+(i===2?.35:0),-PI/2+rnd(-.35,.35),i===2?'rust':'navy')
 ;[['ALARMS','CREW','AIRMAP'],['PLAN','CALL','SHIFT']].forEach((n,i)=>desk(-1.9+3.8*i,.55,n))
 for(let i=0;i<2;i++)seat(-1.9+3.8*i+rnd(-.1,.1),1.5,-PI/2+rnd(-.3,.3),'navy')
 // Low panes between the places, to keep the talk of one from the next.
 for(const x of [-3.47,-.37,2.73,3.47]){B(x,-3.02,.98,.008,.80,.42,M.glass);for(const v of both)B(x,-3.02+v*.28,.765,.03,.05,.05,M.chrome,.004)}
 tumbler(-5.55,-2.75,.753);tumbler(2.35,-2.84,.753);tumbler(5.35,-2.82,.753);carafe(.98,.80,.753);tumbler(1.10,.74,.753);tumbler(.90,.70,.753)
 helmet(-7.60,.72,2.055,.2);helmet(-7.60,1.95,2.055,-.3);helmet(-7.60,2.58,2.055,.1)
 // What people leave on a desk.
 mug(-3.7,-2.80,.753,'glazeRust',1);mug(1.0,-2.78,.753,'glaze',2.4);mug(-1.15,.85,.753,'glazeBlue',.4)
 group([-1.05,-2.86,.753],.5,()=>{for(const s of both){along([0,s*.032,.03],[.15,s*.034,.03],h=>lathe([[0,0],[0,.022],[.04,.026],[h-.03,.031],[h,.033],[h,0]],M.black,18))}B(.06,0,.032,.05,.05,.02,M.black,.01,.006)})
 for(const [x,y] of [[4.95,-2.83],[2.6,.82]])group([x,y,.76],.8,()=>{let a;for(let k=0;k<=16;k++){const t=PI*k/16,b=[.085*cos(t),0,.008+.09*sin(t)];if(a)R(a,b,.006,M.black,8);a=b}for(const s of both)group([s*.085,0,.012],0,()=>tilt([0,0,0],TAU/4,()=>lathe([[-.018,0],[-.018,.035],[.012,.038],[.018,.03],[.018,0]],M.charcoal,20)));pipe([[.085,0,.01],[.10,.06,.01],[.05,.10,.01]],.003,'black',6)})
 for(let i=0;i<3;i++)B(4.55+.01*i,-2.86,.757+.007*i,.21,.29,.006,M.paper,.004)
 for(let i=0;i<5;i++)B(-5.45+i*.09,-2.80,.7545,.075,.075,.002,M[['yellow','yellow','orange','yellow','green'][i]])
 const t=potAt(6.5,-3.1,.0,.17,.34,'glaze');bush(6.5,-3.1,t,.75,.5,60,['leaf','leafDark'],.34,.09)
 const v=potAt(-6.6,-3.2,.0,.17,.34,'clay');bush(-6.6,-3.2,v,.6,.5,60,['leafDark','leaf'],.30,.10)
}
function rear(){
 // The big table of the base on the wall behind the shift leader, seen
 // from the desks by turning round, with four smaller panels.
 B(-4.35,K-.11,1.72,4.5,.10,2.16,M.black,.02,.01);picture('MAP',-4.35,K-.166,1.72,4.36,2.02,0,{cd:120,mean:.22})
 for(let i=0;i<2;i++)for(let j=0;j<2;j++){const x=3.05+1.5*i,z=1.32+.86*j;B(x,K-.10,z,1.46,.08,.82,M.black,.012,.008);picture(['OXYGEN','WATER','HOMES','CLOCKS'][i+2*j],x,K-.146,z,1.40,.76,0,{cd:95,mean:.2})}
 // Lift doors.
 const x=0
 B(x,K-.09,1.25,2.34,.14,2.5,M.steelDark,.02,.01);for(const s of both){B(x+s*.46,K-.17,1.12,.90,.05,2.2,M.stainless,.01,.008);B(x+s*1.10,K-.17,1.18,.16,.10,2.36,M.enamel,.02,.01)}
 B(x,K-.17,2.36,2.36,.10,.18,M.enamel,.02,.01);picture('LIFT',x,K-.223,2.36,.7,.13,0,{cd:110,mean:.5,tint:[.3,.8,.5]})
 B(x,K-.42,.012,2.0,.7,.018,M.rubber,.03,.005)
 for(const z of [.95,1.45])B(1.10,K-.26,z,.05,.12,.05,M.steelDark,.01);R([1.10,K-.33,.85],[1.10,K-.33,1.55],.018,M.steel,14)
 for(const z of [.95,1.45])B(-1.10,K-.26,z,.05,.12,.05,M.steelDark,.01);R([-1.10,K-.33,.85],[-1.10,K-.33,1.55],.018,M.steel,14)
 // Coffee corner in the east, lockers for masks in the west.
 B(7.45,2.3,.45,.9,2.6,.86,M.enamelGrey,.012,.01);B(7.42,2.3,.895,.98,2.64,.035,M.bamboo,.012,.01)
 for(let i=0;i<4;i++)B(6.99,1.32+i*.655,.47,.015,.64,.76,M.sand,.008,.005)
 B(7.95,2.3,1.65,.05,2.6,.9,M.whiteSoft);B(7.78,2.3,1.95,.32,2.5,.03,M.bamboo,.01,.008);B(7.72,2.3,1.925,.04,2.4,.02,M.charcoal);lamp(7.72,2.3,1.912,.025,2.3,.006,1500,'warm')
 for(let i=0;i<6;i++)mug(7.76,1.4+i*.13,1.966,['glaze','glazeRust','glazeBlue'][i%3],i*1.7)
 for(let i=0;i<4;i++)group([7.78,2.4+i*.24,1.966],0,()=>{lathe([[0,0],[0,.07],[.15,.075],[.17,.055],[.17,0]],M[['clay','glaze','glazeBlue','clay'][i]],20);C(0,0,.18,.055,.02,M.bambooDark,18)})
 group([7.5,1.55,.913],0,()=>{B(0,0,.18,.34,.30,.36,M.charcoal,.03,.02);B(-.14,0,.06,.16,.26,.02,M.chrome,.01);B(-.175,0,.29,.01,.18,.07,M.dim,.01);C(-.11,.05,.20,.018,.06,M.steel,12);C(-.11,-.05,.20,.018,.06,M.steel,12);C(.02,0,.42,.10,.13,M.dim,24,.01)})
 mug(7.38,1.6,.984,'glaze',2);carafe(7.42,2.02,.913);for(let i=0;i<4;i++)tumbler(7.34+.085*(i%2),2.72+.085*(i>>1),.913)
 // The first lander, plated, under glass at the end of the lift wall.
 B(6.15,3.95,.45,.52,.52,.90,M.glossBlack,.01,.006);C(6.15,3.95,.905,.23,.012,M.stainless,40,.003)
 group([6.15,3.95,.912],.5,()=>{
  for(let i=0;i<4;i++)group([0,0,0],i*TAU/4+TAU/8,()=>{R([.07,0,.12],[.17,0,.012],.005,M.chrome,10);R([.075,.03,.07],[.14,0,.045],.003,M.chrome,8);R([.075,-.03,.07],[.14,0,.045],.003,M.chrome,8);C(.17,0,.006,.022,.006,M.visor,20,.002)})
  lathe([[.055,0],[.055,.085],[.075,.095],[.125,.095],[.135,.085],[.135,0]],M.visor,8);lathe([[.020,.034],[.055,.012]],M.steelDark,24)
  lathe([[.135,0],[.135,.062],[.150,.072],[.235,.072],[.265,.045],[.275,.02],[.275,0]],M.chrome,40);for(const a of [0,2.1,4.2])ball(.066*cos(a),.066*sin(a),.17,.017,'glossBlack',18);R([0,0,.27],[0,0,.335],.0025,M.chrome,8);lathe([[.325,0],[.330,.014],[.340,.026]],M.visor,24)})
 for(const [u,v,w,l] of [[0,.235,.47,.004],[0,-.235,.47,.004],[.235,0,.004,.47],[-.235,0,.004,.47]])B(6.15+u,3.95+v,.91+.24,w,l,.48,M.glass);B(6.15,3.95,1.392,.474,.474,.004,M.glass)
 const t=potAt(7.6,3.2,.913,.08,.13,'clay');bush(7.6,3.2,t,.25,.2,40,['leafLight','leaf'],.13,.05)
 group([7.35,2.35,.913],.1,()=>{bowlOf()})
 for(let i=0;i<5;i++){B(-7.62,.1+i*.62,1.05,.62,.6,2.0,M.enamel,.012,.01);B(-7.3,.1+i*.62,1.05,.016,.57,1.93,M.enamelGrey,.008,.005);B(-7.28,.32+i*.62,1.05,.03,.02,.16,M.steel,.006,.005);picture('M'+(i+1),-7.29,.1+i*.62,1.72,.14,.14,PI/2,{})}
 B(-7.3,4.05,.45,.5,.5,.9,M.red,.02,.015);picture('MASKS',-7.045,4.05,.62,.40,.2,PI/2,{})
 // A window seat along the west side.
 cushion(-7.05,-3.0+.9,.46,.0001,.0001,.0001,M.navy)
}
function bowlOf(){lathe([[0,0],[0,.06],[.01,.07],[.05,.13],[.09,.15],[.092,.145],[.05,.12],[.016,.06],[.014,0]],M.glaze,28);for(let i=0;i<5;i++)ball(.05*cos(i*1.26),.05*sin(i*1.26),.075,.036,i%2?'orange':'tomato',16)}
export const room={
 build(){shell();desks();rear()},
 bounds:[[-W-out,F-out,0],[W+out,K,H]],probes:[1.3,1.2,1.1],texel:.022,
 levels:[{z:0}],map:4096,coarse:1.4,
 data:{key:12,door:{x:0,y:K-1.35,yaw:-PI/2},grip:[1.10,K-.33,1.2],grit:.25,air:56,
  envs:[{at:[0,-.6,1.7],box:[[-W,F,0],[W,K,3.4]]},{at:[5.6,1.6,1.6]},{at:[-5.8,.6,1.6]}],floor:'floor',wear:.45,
  // Glass, seen from inside, by its lower and upper edge.
  panes:[[[-W,F,sill],[W,F,sill],[W+out,F-out,head],[-W-out,F-out,head]],
   [[W,F,sill],[W,-1,sill],[W+out,-1,head],[W+out,F-out,head]],[[-W,-1,sill],[-W,F,sill],[-W-out,F-out,head],[-W-out,-1,head]]]}
}
