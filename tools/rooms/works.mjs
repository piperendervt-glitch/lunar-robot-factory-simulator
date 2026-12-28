// The oxygen works. Four cells hold melted soil at 1600 °C. A current
// splits it: oxygen leaves by the risers, iron is tapped into moulds.
import {B,C,R,lathe,sheet,loft,group,tilt,along,M,lamp,glow,white,cushion,cloth,rnd,reseed,mug,bolts,ball,pipe,picture,pressureDoor,helmet,lookout,bottle,gaugeAt,both,TAU} from './kit.mjs'
const {sin,cos,PI,abs,sqrt,hypot,max}=Math
const X=12,Y0=-7,Y1=7,H=9
// Light of a hot surface: colour of a black body and its luminance.
const hot={melt:[1.95,.80,.11],1500:[2.3,.71,.03],1350:[2.7,.60,0],1200:[3.1,.48,0]}
const heat=(k,cd)=>glow(hot[k],cd)
const flat=(x,y,z,w,l,m)=>sheet([[[x-w/2,y-l/2,z],[x+w/2,y-l/2,z]],[[x-w/2,y+l/2,z],[x+w/2,y+l/2,z]]],m)
const disc=(x,z,r,m)=>{for(let i=0;i<4;i++)sheet([-1,1].map(s=>[0,1].map(k=>{const v=r*(-1+(i+k)/2),u=sqrt(max(0,r*r-v*v));return [x+s*u,v,z]})).map((q,j)=>j?q:q),m)}
function ringed(z0,z1,r0,r1,m,n=48){lathe([[z0,r0],[z0,r1],[z1,r1],[z1,r0],[z0,r0]],M[m],n)}
function shell(){
 B(0,0,-.1,2*X,Y1-Y0,.2,M.floorWorks)
 for(let i=0;i<10;i++)for(let j=0;j<4;j++)for(const [y,s] of [[Y0,1],[Y1,-1]]){
  const x=-X+1.2+2.4*i,z=1.125+2.25*j
  if(s>0&&abs(x)<1.3&&j<2)continue
  B(x,y+s*.03,z,2.36,.06,2.21,M.ceramic,.012,.01)
 }
 for(const [y,s] of [[Y0,1],[Y1,-1]])B(0,y-s*.05,H/2,2*X,.1,H,M.charcoal)
 for(const s of both){B(s*(X+.05),0,H/2,.1,14,H,M.charcoal);for(let i=0;i<6;i++)for(let j=0;j<4;j++)B(s*(X-.03),Y0+1.167+2.333*i,1.125+2.25*j,.06,2.29,2.21,M.ceramic,.012,.01)}
 // Frames, roof and the crane's rails on their brackets.
 for(let i=0;i<6;i++){
  const x=-X+.35+i*4.66
  for(const s of both){B(x,s*6.72,H/2,.34,.44,H,M.sand,.02,.012);for(const k of both)B(x+k*.17,s*6.72,H/2,.04,.52,H,M.sand);B(x,s*6.2,6.62,.28,.9,.5,M.sand,.02,.01);B(x,s*6.72,.06,.6,.75,.12,M.steelDark,.01);for(const u of both)for(const v of both)C(x+u*.24,s*6.72+v*.3,.15,.025,.08,M.steel,8)}
  B(x,0,H-.3,.26,14,.6,M.sand,.02,.012)
 }
 for(let i=0;i<12;i++)B(-X+1+2*i,0,H+.03,1.96,14,.1,M.enamelGrey,.02,.01)
 for(const s of both){B(0,s*5.86,6.98,23.6,.24,.22,M.steelDark,.01);B(0,s*5.86,7.12,23.6,.07,.09,M.steel,.01)}
 // Roof lamps between the frames, and wall lamps under the walkway.
 for(let i=0;i<5;i++)for(const y of [-4.1,0,4.1]){const x=-X+2.68+4.66*i;B(x,y,H-.42,1.5,.42,.16,M.charcoal,.03,.02);lamp(x,y,H-.505,1.36,.32,.01,y<0?7600:6200,'neutral','-z',{spot:5})}
}
const cells=[[-7.4,2.3],[-2.6,2.3],[2.2,2.3],[7.0,2.3]]
function cell(i){
 const [x,y]=cells[i]
 group([x,y,0],0,()=>{
  // Plinth, brick hearth, cooled shell with staves.
  C(0,0,.22,1.95,.44,M.ceramic,48,.03);ringed(.44,.62,1.2,1.78,'steelDark')
  lathe([[.62,1.62],[1.0,1.66],[2.2,1.66],[2.35,1.6],[2.35,.0]],M.fire,64)
  for(let k=0;k<16;k++){const a=k*TAU/16;if(abs(a-TAU*.75)<.3)continue;group([1.70*cos(a),1.70*sin(a),1.5],a,()=>{B(0,0,0,.12,.52,1.44,M.alloy,.03,.015);for(const u of both)R([.075,u*.17,-.66],[.075,u*.17,.66],.022,M.copper,10)})}
  for(const z of [.80,2.20]){let a;for(let k=0;k<=48;k++){const b=[1.83*cos(k*TAU/48),1.83*sin(k*TAU/48),z];if(a)R(a,b,.045,M.copper,10);a=b}}
  // Lid with its flange, three electrodes, riser and sight port.
  lathe([[2.33,1.80],[2.45,1.80],[2.45,1.62],[2.62,1.55],[2.86,1.1],[2.95,.55],[2.95,0]],M.enamel,64);ringed(2.30,2.36,1.5,1.84,'steelDark',64)
  for(let k=0;k<24;k++)C(1.72*cos(k*TAU/24),1.72*sin(k*TAU/24),2.475,.03,.06,M.steel,6)
  for(let k=0;k<3;k++){const a=k*TAU/3+PI/6,u=.62*cos(a),v=.62*sin(a);C(u,v,2.98,.19,.12,M.glaze,28,.02);C(u,v,3.5,.085,1.05,M.black,20);C(u,v,3.72,.15,.20,M.copper,24,.02);B(u,v,3.92,.24,.24,.06,M.steelDark,.02)
   R([u,v,3.72],[u*.2,1.5,4.35],.05,M.copper,12)}
  group([-1.0,-.95,2.62],0,()=>{tilt([0,0,0],.62,()=>{C(0,0,.12,.15,.32,M.steelDark,28,.02);C(0,0,.285,.17,.05,M.steel,28,.01);disc(.0,.318,.095,heat('melt',5200))})})
  // Tap hole in front, its spout and the drip of slag.
  B(0,-1.72,1.02,.62,.32,.56,M.fire,.03,.02);C;group([0,-1.9,.98],0,()=>tilt([0,0,0],TAU/4,()=>{lathe([[-.02,.06],[-.02,.16],[.07,.16],[.07,.06]],M.steelDark,28)}));C;B(0,-1.86,.98,.10,.02,.10,heat(1350,1500))
  loft([[-1.86,.86],[-2.75,.70]].map(([v,z])=>[[-.18,v,z+.14],[-.18,v,z-.06],[.18,v,z-.06],[.18,v,z+.14],[.12,v,z+.14],[.12,v,z],[-.12,v,z],[-.12,v,z+.14]]),M.fire)
  for(const u of both)R([u*.14,-2.4,.0],[u*.14,-2.4,.68],.035,M.steelDark,10)
  // Oxygen up and away, blue bands on it.
  pipe([[.55,.95,2.8],[.55,.95,5.35],[.55,4.0,5.35]],.17,'stainless',32,1.6);for(const z of [3.3,4.6])group([.55,.95,z],0,()=>lathe([[-.05,.17],[-.05,.215],[.05,.215],[.05,.17]],M.steelDark,24));group([.55,.95,3.95],0,()=>lathe([[-.12,.172],[-.12,.176],[.12,.176],[.12,.172]],M.blue,24))
  picture('CELL'+(i+1),-1.02,-1.42-.02,1.92,.62,.36,PI+.0,{cd:85,mean:.2});B(-1.02,-1.40,1.92,.68,.05,.42,M.black,.02,.01);R([-1.02,-1.38,.44],[-1.02,-1.38,1.72],.03,M.steelDark,12)
 })
}
function bars(){
 // Copper bus along the back, on porcelain.
 for(const z of [4.25,4.45])B(-.1,3.86,z,19.6,.05,.15,M.copper,.004,.006)
 for(let i=0;i<9;i++){const x=-9.4+i*2.35;B(x,4.0,4.1,.10,.12,.9,M.steelDark,.01);C(x,3.92,4.12,.05,.13,M.glazeRust,18)}
 for(const [x] of cells)for(const v of both){B(x+v*.18,3.86,3.8,.13,.05,.8,M.copper)}
 // Oxygen header above, water lines and cable trays on the west.
 pipe([[-10.6,6.05,5.35],[11.2,6.05,5.35]],.26,'stainless',36);for(let i=0;i<8;i++)group([-9.8+i*2.8,6.05,5.35],0,()=>along([-.06,0,0],[.06,0,0],h=>lathe([[0,.26],[0,.33],[h,.33],[h,.26]],M.steelDark,28)))
 for(let i=0;i<3;i++)group([-7+i*6.2,6.05,5.35],0,()=>along([-.2,0,0],[.2,0,0],h=>lathe([[0,.262],[0,.267],[h,.267],[h,.262]],M.blue,28)))
 for(let k=0;k<3;k++)pipe([[-11.7+.0,6.3-.3*k,.25],[-11.55,6.3-.3*k,3.3],[-11.55,-6.4,3.3+.24*k]],.075,['green','lagging','lagging'][k],18,2)
 for(let i=0;i<7;i++)B(-11.72,-5.9+i*1.9,3.52,.4,.06,.9,M.steelDark,.01)
}
function walkway(){
 // A grated deck in front of the cells, up two steps of stairs, to look
 // down into the casting bed and across at the sight ports.
 const z=2.1,y=-.95,w=1.3
 for(let i=0;i<16;i++)B(-9.3+i*1.2,y,z-.03,1.18,w,.05,M.grating)
 for(const v of both){B(-.3,y+v*(w/2+.04),z-.1,19.4,.07,.22,M.charcoal,.01);for(let i=0;i<9;i++)if(v<0||i%2===0)B(-9.7+i*2.35,y+v*(w/2-.02),(z-.2)/2,.12,.12,z-.2,M.charcoal,.01)}
 for(const v of both){
  const yy=y+v*(w/2+.02)
  for(let i=0;i<=16;i++){R([-9.95+i*1.206,yy,z],[-9.95+i*1.206,yy,z+1.05],.02,M.yellow,10)}
  for(const h of [.55,1.05])R([-9.95,yy,z+h],[9.35,yy,z+h],.021,M.yellow,12);B(-.3,yy,z+.06,19.3,.012,.12,M.yellow)
 }
 for(const h of [.55,1.05])R([-9.95,y-w/2,z+h],[-9.95,y+w/2,z+h],.021,M.yellow,12)
 // Stairs at the east end, falling to the south.
 const n=12,run=.29,x=10.0
 B(x-.1,y,z-.03,1.3,w,.05,M.grating);for(const h of [.55,1.05]){R([10.6,y-w/2,z+h],[10.6,y+w/2,z+h],.021,M.yellow,12);R([9.4,y+w/2,z+h],[10.6,y+w/2,z+h],.021,M.yellow,12)}
 for(let i=0;i<n;i++)B(x,y-w/2-run*(n-i-.5),z*(i+1)/n-.03,1.1,run+.03,.05,M.grating,.004)
 const f=y-w/2-run*n
 for(const s of both){const u=x+s*.6
  loft([-.03,.03].map(d=>[[u+d,f-.02,0],[u+d,f+.3,0],[u+d,y-w/2,z-.3],[u+d,y-w/2,z-.02],[u+d,f-.02,.14]]),M.charcoal)
  for(const h of [.55,1.05])R([u,f+.05,h],[u,y-w/2,z+h],.021,M.yellow,12)
  for(let i=0;i<=4;i++){const t=i/4,v=f+.05+(y-w/2-f-.05)*t;R([u,v,z*t],[u,v,z*t+1.05],.02,M.yellow,10)}}
}
function casting(){
 reseed(31)
 // Moulds in a sand bed south of the walkway. The nearer the tap, the
 // later the pour: straw, orange, red, black.
 const y0=-4.35,y1=-1.95
 B(-1.8,(y0+y1)/2,.16,15.4,y1-y0+.3,.32,M.ceramic,.02,.015);B(-1.8,(y0+y1)/2,.325,15.0,y1-y0-.05,.02,M.soil)
 for(let i=0;i<24;i++){
  const x=-8.95+i*.62,k=i<4?['melt',1300]:i<8?[1500,520]:i<13?[1350,170]:i<17?[1200,42]:null
  group([x,(y0+y1)/2,.33],0,()=>{
   B(0,0,.10,.44,2.0,.20,M.steelDark,.03,.02)
   const top=k?heat(k[0],k[1]*(1-.14*(i%4))):M.iron
   flat(0,0,.206,.33,1.84,top)
   for(const v of both)B(0,v*.97,.215,.46,.06,.04,M.steelDark,.01)
  })
 }
 // Finished bars, stacked crosswise for the store.
 for(const [px,py] of [[7.1,-3.6],[7.1,-2.35]]){B(px,py,.07,1.5,1.1,.14,M.bambooDark,.01);for(let j=0;j<4;j++)for(let i=0;i<4;i++)group([px,py,.14+.075+j*.15],j%2?PI/2:0,()=>loft([.55,-.55].map(v=>[[-.13,v,-.07],[.13,v,-.07],[.10,v,.07],[-.10,v,.07]].map(p=>[p[0]*(j%2?.92:1)+(i-1.5)*(j%2?.27:.36),p[1]*(j%2?1.28:.92),p[2]])),M.iron))}
}
function crane(){
 const x=-6.6,y=-3.1
 for(const d of both){B(x+d*.55,0,7.42,.34,11.9,.52,M.yellow,.02,.015);B(x+d*.55,0,7.70,.44,11.9,.05,M.yellow)}
 for(const s of both){B(x,s*5.86,7.33,2.1,.36,.34,M.charcoal,.03,.02);for(const u of both)group([x+u*.72,s*5.86,7.22],0,()=>tilt([0,0,0],TAU/4,()=>C(0,0,0,.14,.12,M.steel,24)))}
 B(x,y,7.86,1.5,1.1,.24,M.charcoal,.03,.02);group([x,y,8.12],0,()=>along([-.42,0,0],[.42,0,0],h=>lathe([[0,0],[0,.24],[.04,.24],[.04,.17],[h-.04,.17],[h-.04,.24],[h,.24],[h,0]],M.steelDark,28)))
 B(x+.62,y,8.06,.34,.4,.3,M.orange,.04,.02);picture('TON5',x+.55+.175,-1.2,7.42,1.3,.34,PI/2,{})
 for(const u of both)for(const v of both)R([x+u*.12,y+v*.10,7.75],[x+u*.12,y+v*.10,3.62],.009,M.steelDark,8)
 B(x,y,3.52,.42,.34,.26,M.yellow,.04,.02);C(x,y,3.28,.045,.26,M.steelDark,16)
 // Ladle, crusted over but not quite.
 B(x,y,3.12,1.65,.14,.16,M.steelDark,.02,.01);for(const s of both)B(x+s*.76,y,2.62,.07,.12,1.06,M.steelDark,.01)
 group([x,y,1.5],0,()=>{lathe([[0,0],[0,.48],[.05,.52],[1.05,.64],[1.12,.67],[1.16,.67],[1.16,.55],[.98,.54]],M.steelDark,48);ringed(.42,.5,.55,.605,'steel');ringed(.86,.94,.6,.655,'steel');for(const s of both)group([s*.66,0,.62],0,()=>along([0,0,0],[s*.16,0,0],h=>C(0,0,h/2,.075,h,M.steel,20)))
  C(0,0,.985,.54,.01,M.slag,40)
  reseed(5);for(let k=0;k<26;k++){const a=rnd(TAU),r=.5*sqrt(rnd());group([r*cos(a),r*sin(a),.9925],rnd(TAU),()=>flat(0,0,0,rnd(.05,.28),rnd(.008,.024),heat('melt',7000)))}})
}
function desk(){
 // Panel and a small bench near the way out.
 group([-9.6,-5.9,0],0,()=>{
  B(0,-.3,.46,2.6,.75,.92,M.enamelGrey,.02,.012);tilt([0,.02,.98],-.5,()=>{B(0,0,0,2.6,.62,.05,M.charcoal,.02,.01);for(let i=0;i<14;i++)for(let j=0;j<2;j++)C(-1.05+i*.16,-.14+j*.1,.035,.018,.03,M[['green','green','red','yellow'][(i*3+j)%4]],14,.006);for(let i=0;i<6;i++){B(-.95+i*.38,.14,.03,.06,.14,.02,M.black,.01);R([-.95+i*.38,.14,.03],[-.95+i*.38,.17,.11],.008,M.steel,8);ball(-.95+i*.38,.17,.115,.017,'black',12)}})
  B(0,-.52,1.62,2.6,.10,.98,M.black,.02,.012)
 })
 for(let i=0;i<2;i++)picture(['CELLS','GASES'][i],-10.23+i*1.26,-6.366,1.62,1.2,.88,PI,{cd:95,mean:.2})
 mug(-8.55,-6.05,.922,'glazeRust',1)
 for(let i=0;i<5;i++)gaugeAt(-8.0+i*.17,-6.94,1.62,PI,.066);pipe([[-8.1,-6.95,1.44],[-7.2,-6.95,1.44]],.014,'brightCopper',12);for(let i=0;i<5;i++)R([-8.0+i*.17,-6.95,1.44],[-8.0+i*.17,-6.95,1.58],.007,M.brightCopper,10)
 for(let i=0;i<6;i++)bottle(2.55+.22*i,-6.62,0,.095,1.45,'blue');B(3.1,-6.50,1.0,1.40,.014,.05,M.chrome,.004)
 lookout(10.9,-6.45,3.0,PI*1.25,.30,.34);lookout(-11.2,-6.3,3.3,PI*.75,.30,.34)
 helmet(-10.55,-6.05,.922,1.8)
 // Paint on the floor: the edge of the hot side and the way to the door.
 for(let i=0;i<34;i++)flat(-9.3+i*.55,-4.72,.0022,.42,.07,M.yellow);for(const s of both)flat(s*1.62,-5.85,.0022,.07,2.1,M.yellow)
 // Suits for the heat, tongs, extinguishers and a first aid box.
 for(let i=0;i<4;i++){const x=4.0+i*.8;B(x,-6.86,1.2,.74,.12,2.3,M.enamelGrey,.012,.01);R([x-.25,-6.7,1.95],[x+.25,-6.7,1.95],.012,M.steel,10)
  cloth((u,v)=>[x+(.27-.05*v+.06*v*v)*(2*u-1),-6.66+.10*sin(PI*u)+.018*sin(18*u+3*i)*v,1.93-1.25*v],24,10,M.lagging)
  group([x,-6.7,2.16],0,()=>{lathe([[-.14,.0],[-.14,.13],[.02,.15],[.12,.11],[.16,0]],M.lagging,24);B(0,.12,.02,.2,.06,.1,M.dim,.02,.02)})}
 for(let i=0;i<4;i++)R([7.7+i*.16,-6.78,.05],[7.7+i*.16,-6.86,2.15],.014,M.steelDark,10);B(7.94,-6.88,1.7,.8,.08,.06,M.bamboo,.01)
 for(const x of [2.0,-7.55])group([x,-6.72,0],0,()=>{lathe([[.18,0],[.18,.07],[.2,.078],[.62,.078],[.68,.05],[.7,.022],[.75,.022],[.75,0]],M.red,24);B(0,0,.78,.05,.12,.03,M.black,.01)})
 picture('HEAT',5.2,-6.79,2.78,1.5,.36,PI,{});B(5.2,-6.80,2.78,1.56,.0,.42,M.charcoal)
 // Bags of soil waiting by the feed and the feed screw itself.
 reseed(3)
 for(let i=0;i<3;i++)group([10.3+rnd(-.1,.1),2.2+i*1.35,0],rnd(-.1,.1),()=>{B(0,0,.07,1.1,1.1,.14,M.bambooDark,.01);cushion(0,0,.62,1.05,1.05,.92,M.oat,.1,.06,10);for(const u of both)for(const v of both)pipe([[u*.4,v*.4,1.0],[u*.25,v*.25,1.28],[0,0,1.3]],.02,'orange',8,2)})
 pipe([[11.3,4.9,.6],[11.3,4.9,5.9],[-8.6,4.9,5.9]],.19,'enamel',22,1.4);for(const [x] of cells)pipe([[x-.7,4.9,5.75],[x-.7,3.0,4.0],[x-.7,2.8,2.7]],.12,'enamel',18,2)
}
function door(){
 for(const s of both)B(s*1.915,Y0+.03,2.25,.92,.06,4.46,M.ceramic,.012,.01);B(0,Y0+.03,3.86,2.88,.06,1.24,M.ceramic,.012,.01)
 pressureDoor(Y0)
}
export const room={
 build(){shell();cells.forEach((_,i)=>cell(i));bars();walkway();casting();crane();desk();door()},
 bounds:[[-X,Y0,0],[X,Y1,H]],probes:[1.6,1.4,1.5],texel:.03,
 levels:[{z:0},{z:2.1,high:.12}],map:4096,coarse:1.4,
 data:{key:20,door:{x:0,y:Y0+1.15,yaw:PI/2},grip:[1.22,Y0+.35,1.2],grit:.9,air:56,
  ramp:{x0:9.45,x1:10.55,y0:-.95-.65-12*.29,y1:-.95-.65,z0:0,z1:2.1},
  envs:[{at:[0,-3.4,2.2],box:[[-X,Y0,0],[X,Y1,H]]},{at:[-7.6,-5.2,2.0]},{at:[7.6,-3.8,2.6]}],floor:'floorWorks',wear:1.1}
}
