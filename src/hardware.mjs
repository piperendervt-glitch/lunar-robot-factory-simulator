import {box as B,cyl as C,group as group,tilt,rod as R,along} from './mesh.mjs'
import {ground} from './sim.mjs'
const W='e4e7e9',P='a3acb8',S='586574',D='242d38',K='111922',A='ffa128',O='de511b',Y='ffd779',U='74faff',F='377c94',G='4de3af',Z='b77943'
const both=[-1,1],pi=Math.PI
const X=(x,y,z,r,d,c,n=40)=>R([x-d/2,y,z],[x+d/2,y,z],r,c,n)
function foil(x,r,d,c,n=48){X(x,0,1.61,r,d,c,n)}
function pin(x,y,z,size=.025){C(x,y,z,size,.014,K,8);C(x,y,z+.009,size*.62,.009,W,6)}
function vent(x,y,z,l,w,n=8){
 B(x,y,z,l,w,.045,D,.025)
 for(let i=0;i<n;i++)B(x-l*.45+i*l*.9/(n-1),y,z+.024,.33*l/n,w*.91,.015,S)
}
function pad(x,y,z,r){C(x,y,z,r,.08,D,12,.02);C(x,y,z+.054,r*.8,.04,A,12);C(x,y,z+.081,r*.45,.04,S,12)}
export function ship(){
 // Pressure shell, thermal bands, radiators and a vacuum-engine cluster.
 foil(-5.44,1.456,4.36,P)
 for(let i=0;i<7;i++){
  let x=-7.27+i*.6
  foil(x,1.477,.584,i===1?O:i===2?A:i===6?S:W)
  for(let j=0;j<18;j++){
   let a=j*pi/9
   group([x,0,1.61],0,()=>tilt([0,0,0],a,()=>{
    B(0,0,1.476,.5,.012,.012,S)
    if(!(j%3)&&i!==1&&i!==2){B(0,.07,1.482,.19,.09,.012,P);B(-.045,.07,1.492,.063,.055,.01,j===0?A:S)}
   }))
  }
 }
 for(let x of [-7.62,-7.45,-5.75,-3.94,-3.35])foil(x,1.51,.075,D)
 for(let x of [-7.5,-5.86,-3.84,-3.24])foil(x,1.51,.051,Z)
 foil(-7.76,1.33,.34,D);foil(-7.92,1.27,.15,Z);foil(-8.06,1.15,.26,S)
 for(let j=0;j<6;j++){
  let a=j*pi/3,y=Math.cos(a)*.76,z=1.61+Math.sin(a)*.76
  for(let i=0;i<8;i++)X(-8.15-i*.077,y,z,.206+i**1.35*.011,.085,i===6?Z:i%2?D:S,18)
  X(-8.75,y,z,.347,.018,K,18)
 }
 X(-8.37,0,1.61,.35,.79,K)
 for(let i of both){
  for(let z of [1.03,1.14,2.17])X(-5.45,i*1.432,z,.04,4.08,z===2.17?Z:S,10)
  for(let x of [-6.9,-5.9,-4.7,-3.54])B(x,1.445*i,1.088,.07,.11,.24,D)
  for(let x of [-6.88,-1.4]){
   let y=i*1.69
   pad(x,y,.05,.29)
   for(let s of both){
    R([x,y,.19],[x+.49*s,1.1*i,1.12],.082,D)
    R([x,y,.19],[x+.26*s,1.38*i,.69],.055,P)
   }
   B(x,i*1.26,1.1,.45,.36,.38,A,.08,.035)
  }
  B(-2.04,.95*i,.71,2.58,.4,.55,W,.08,.04)
  B(-2.05,.92*i,.86,2.74,.51,.14,S)
  B(-1.91,1.26*i,.74,2.88,.07,.115,O)
  B(-2.77,i*1.33,1.66,.21,.14,1.81,P,.03)
  B(-2.77,i*1.418,1.76,.08,.02,1.2,U)
 }
 // Open-ended freight bay. Two builder cradles and one shared transfer rail.
 B(-1.74,0,.54,3.24,2.55,.46,S,.11,.04)
 B(-1.68,0,.81,3.42,2.38,.13,D,.085)
 B(-1.08,0,1.006,2.22,2.62,.19,P,.07)
 // Cradle rails at the carriage gauge, and a traverser pair across the nose that lines up with the frame rails.
 for(let y of [-1.2045,-.3755,.3755,1.2045]){
  B(-.82,y,1.128,2.66,.09,.09,D);B(-.82,y,1.181,2.66,.042,.016,Y)
 }
 for(let x of both){
  B(.4145*x,0,1.128,.09,2.62,.09,D);B(.4145*x,0,1.183,.042,2.62,.016,Y)
  for(let y of both)R([.03,y*1.25,.86],[.4145*x,y*1.25,1.09],.035,S,8)
 }
 for(let i=0;i<15;i++)B(-2.11+.14*i,-1.3,1.01,.06,.025,.1,i%2?A:D)
 // Refinery hopper, filament cartridges, precision print gantry.
 B(-2.68,0,1.093,.97,2.14,.42,D,.052,.036)
 for(let s of both){
  B(-2.75,s*.87,1.69,.81,.32,1.13,W,.05,.04)
  B(-2.76,s*.885,1.95,.83,.34,.16,O)
  X(-2.28,s*.88,1.58,.14,.14,Z,18)
  B(-2.75,s*.72,2.35,.86,.08,.043,U)
  for(let x of [-3.26,-2.14]){
   B(x,.59*s,2.26,.088,.095,1.87,S)
   B(x+(x<-2.7?.05:-.05),.59*s,2.26,.018,.04,1.7,Y)
  }
 }
 // Open-topped furnace: the arm lifts finished parts straight up between the side beams.
 for(let s of both){B(-2.7,.59*s,3.22,1.26,.1,.1,P);B(-2.7,.53*s,3.2,.5,.05,.06,A)}
 // Rover bay: three walls, a roof and the shutter drum.
 for(let s of both)B(-1+.64*s,-2.115,.77,.04,1.57,1.54,P)
 B(-1,-1.35,.77,1.32,.04,1.54,P);B(-1,-2.115,1.565,1.36,1.61,.05,S)
 B(-1,-2.9,1.48,1.32,.12,.12,D);B(-1,-2.1,1.6,.5,.9,.03,D)
 B(-2.7,0,1.338,1.05,1.21,.075,F)
 B(-2.7,-1.544,.96,.96,.72,.6,S,.1,.045)
 B(-2.7,-1.54,1.252,1,.77,.07,A,.04)
 B(-2.7,-1.54,1.29,.9,.62,.046,K)
 for(let j=0;j<8;j++)X(-2.7,-1.8+j*.075,1.307,.033,.83,j%2?S:P,10)
 B(-2.7,-1.915,1.02,.7,.02,.1,U)
 // Communications backbone, antenna, and insulated exposed pipes.
 B(-5.22,0,3.047,3.42,.75,.23,D,.08,.03);vent(-5.55,0,3.178,2.08,.59,20)
 for(let s of both)X(-5,s*.42,3.075,.04,3.36,W,10)
 C(-3.97,0,3.29,.22,.31,S);C(-3.97,0,3.43,.24,.06,A)
 group([-3.97,0,3.48],.45,()=>tilt([0,0,0],.71,()=>{
  for(let i=0;i<5;i++)C(0,0,i*.036,.18+i*.07,.045,i===0?D:W,28)
  for(let d of both)R([d*.37,0,.17],[0,0,.51],.012,D)
  C(0,0,.51,.05,.12,A)
 }))
 C(-4.65,.17,3.69,.018,1.13,W,8);C(-4.65,.17,4.27,.038,.1,O,8)
}
export function hatch(s){
 // Hinge at the top of the barrel.
 for(let j=0;j<8;j++){
  let a=(.5+j)*.174*s
  tilt([0,0,-1.49],-a,()=>{B(0,0,1.47,2.53,.264,.075,j===7?A:W,.014)
   for(let x of [-1.2,0,1.2])B(x,0,1.423,.045,.263,.06,D)
   if(j===6)B(0,0,1.51,2.52,.09,.012,O)
  })
 }
}
export function frame(h=1,c){
 const z=-h/2
 for(let i of both){
  for(let j of both){
   B(.445*i,.445*j,z,.062,.062,h,S,.012)
   B(.465*i,.466*j,z,.027,.028,h-.09,W)
   for(let f of [-h+.055,-.045]){B(.441*i,.441*j,f,.111,.109,.096,D,.012,.006)
    B(.479*i,.437*j,f,.039,.084,.057,A);pin(.448*i,.434*j,f+.049,.018)}
   if(c){const gap=c.z-h-ground(c.x+i*.45,c.y+j*.45)
    if(gap>.008&&gap<.32){C(.445*i,.445*j,-h-gap/2,.037,gap,P,8);C(.445*i,.445*j,-h-gap+.018,.085,.045,D,8)}}
  }
  for(let l of [-h+.049,-.054]){
   B(.445*i,0,l,.072,.81,.074,P)
   B(0,.445*i,l,.82,.072,.074,W)
   B(0,.484*i,l,.68,.012,.026,S)
   B(0,.492*i,l,.14,.02,.038,O)
  }
  for(let a of both)R([.45*a,.44*i,-h+.08],[a*.26,.44*i,-h+.21],.019,P,6)
  B(0,.413*i,-.008,.976,.072,.033,D)
  B(0,.413*i,.011,.975,.032,.013,i===1?U:Y)
  B(.405*i,0,-.009,.061,.766,.04,S)
  B(.405*i,0,.014,.031,.758,.007,Y)
 }
}
export function carriage(i){
 let col=i?F:O,t=i?U:Y
 B(0,0,.12,.65,.84,.155,D,.052,.025)
 B(0,0,.208,.63,.79,.104,W,.045,.015)
 for(let s of both){
  B(0,s*.371,.18,.64,.1,.134,col,.017)
  for(let j of both){
   R([j*.22,s*.449,.084],[j*.22,s*.38,.084],.08,K,16)
   R([j*.22,s*.458,.084],[j*.22,s*.45,.084],.045,P,12)
   B(.125*j,.416*s,.04,.046,.04,.07,Z)
  }
  B(-.172,s*.23,.301,.21,.204,.147,col,.02)
  B(.23,s*.29,.277,.12,.09,.08,t)
 }
 C(0,0,.29,.207,.095,S,16);C(0,0,.35,.17,.06,col,16)
 B(-.235,0,.38,.195,.219,.28,S,.037)
 B(-.235,0,.53,.177,.182,.039,t,.026)
}
export function shutter(){B(0,0,-.71,1.24,.03,1.42,S);for(let i=0;i<7;i++)B(0,-.018,-.1-.2*i,1.24,.008,.02,P)}
// Two rigid links of length L with the elbow up. Only the joint angles change.
export function arm(a,b,col=O,L=1.2,span=.413){
 const dx=b[0]-a[0],dy=b[1]-a[1],r=Math.hypot(dx,dy),dz=b[2]-a[2]
 const d=Math.min(Math.hypot(r,dz),2*L-.001)||.001,th=Math.atan2(dz,r)+Math.acos(d/(2*L))
 const ex=r>1e-6?dx/r:1,ey=r>1e-6?dy/r:0
 const mid=[a[0]+L*Math.cos(th)*ex,a[1]+L*Math.cos(th)*ey,a[2]+L*Math.sin(th)]
 for(let [u,v] of [[a,mid],[mid,b]]){
  R(u,v,.065,D,8)
  along(u,v,l=>{B(0,0,l*.46,.144,.126,l*.66,col,.023,.016);B(.077,0,l*.48,.02,.085,l*.6,W);C(-.091,0,l*.48,.019,l*.83,P,8)})
 }
 for(let p of [a,mid,b]){C(...p,.097,.133,S,12);C(p[0],p[1],p[2]+.07,.074,.023,P,12)}
 if(span){
  // Spreader bar: one clamp on each top rail of a frame.
  B(...b,.09,2*span+.09,.07,D,.015)
  for(let s of both)B(b[0],b[1]+span*s,b[2]-.066,.085,.042,.13,W,.01)
  return
 }
 B(...b,.23,.092,.078,D,.015)
 for(let s of both)B(b[0]+.107*s,b[1],b[2]-.066,.042,.085,.13,W,.01)
}
export function roverBody(){
 B(0,0,.269,1.094,.74,.267,D,.085,.04)
 B(-.015,0,.428,1.12,.74,.22,W,.099,.038)
 B(.256,0,.504,.42,.77,.21,O,.06,.027)
 for(let s of both){
  B(.553,.235*s,.416,.056,.156,.098,K,.015)
  B(.583,.235*s,.429,.018,.107,.046,U)
  B(-.244,.31*s,.598,.606,.077,.185,A,.026)
  B(-.047,.38*s,.426,.42,.026,.084,S)
  for(let x of [-.418,0,.418])R([x+.094,.279*s,.297],[x,.46*s,.19],.046,P,8)
 }
 B(-.262,0,.568,.56,.55,.078,D)
 B(-.556,0,.62,.065,.63,.188,S,.015)
 C(.076,.225,.757,.037,.48,S,10)
 B(.076,.225,.988,.198,.253,.145,W,.025,.016)
 B(.18,.225,.992,.034,.21,.108,K)
 for(let y of [.175,.28])X(.204,y,.992,.032,.036,F,10)
 C(-.408,.34,.965,.009,.629,P,7);C(-.408,.34,1.29,.023,.067,Y,8)
}
export function tire(){
 C(0,0,0,.16,.144,D,20,.014)
 for(let s of both){C(0,0,.078*s,.113,.023,P,14);C(0,0,.095*s,.082,.021,S,10);C(0,0,.107*s,.047,.017,A,8)}
 for(let j=0;j<15;j++)group([0,0,0],j*pi*2/15,()=>B(.161,0,0,.024,.038,.144,K))
}
export function cargo(){
 B(0,0,.132,.425,.387,.258,Z,.034,.014)
 for(let s of both){
  B(0,s*.183,.135,.469,.066,.292,W,.018,.014);B(s*.135,0,.138,.051,.473,.292,D,.014)
  B(0,s*.225,.134,.176,.014,.049,Y)
 }
 B(0,0,.273,.155,.148,.05,A,.021)
}
export function plant(k){
 B(0,0,.071,.925,.92,.14,S,.085,.024);B(0,0,.155,.85,.85,.04,D,.05)
 for(let s of both)for(let a of both){pin(s*.385,a*.378,.148);B(s*.412,a*.243,.127,.046,.128,.043,A)}
 if(k==='solar'){
  // Mast and two-axis drive. The 6 m² wing is a separate mesh so it can track the Sun.
  C(0,0,.3,.12,.28,S,12);C(0,0,1.02,.045,1.72,P,10);C(0,0,1.86,.085,.16,D,10)
 }else if(k==='belt'){
  for(let i=-4;i<=4;i++)R([i*.103,-.32,.242],[i*.103,.32,.242],.05,i%2?P:S)
  for(let s of both)B(0,s*.345,.252,.921,.089,.137,O,.012)
 }else if(k==='coil'){
  for(let s of both){B(.313*s,0,.368,.125,.6,.41,W,.039,.021);X(s*.238,0,.458,.223,.047,S)}
  for(let j=-8;j<=8;j++)X(j*.025,0,.46,.166,.024,j%2?Z:O,22)
 }else if(k==='fab'){
  for(let s of both)for(let i of both)B(s*.33,i*.33,.443,.083,.079,.534,W)
  B(0,0,.7,.821,.84,.125,O,.039)
  C(0,0,.549,.099,.241,S);B(0,0,.28,.428,.376,.195,P,.04)
 }else if(k==='mine'||k==='reactor'){
  C(0,0,.428,.331,.454,W,16);C(0,0,.371,.346,.135,k==='mine'?O:F,16)
  C(0,0,.666,.343,.048,D,16);C(0,0,.72,.236,.071,P,16)
  for(let s of both)C(.355*s,.313,.391,.075,.464,Z,12)
 }else if(k==='hotel'){
  C(0,0,.334,.38,.326,W,12);C(0,0,.545,.366,.141,F,12);C(0,0,.654,.306,.083,W,12)
  C(0,0,.72,.212,.064,P,12)
 }else if(k==='driver'){
  for(let s of both)R([-.41,.22*s,.228],[.416,.22*s,.704],.081,W)
  for(let i=-2;i<=2;i++)B(i*.16,0,.48+i*.093,.067,.667,.168,Z)
 }else{
  for(let i=-1;i<=1;i++){
   B(i*.273,0,.428,.228,.679,.531,k==='ai'?D:P,.034,.016)
   for(let j=-2;j<=2;j++)B(i*.273,-.34,.425+j*.084,.184,.04,.026,k==='battery'?Y:U)
   vent(i*.273,0,.703,.185,.56,5)
  }
 }
}
export function nose(s){
 // Two leaves fold out with the cargo doors.
 for(let i=0;i<10;i++){
  let a=(i+.5)*pi/10
  for(let j=0;j<5;j++){
   let r=(j+.5)*.295
   tilt([0,0,-1.49],-s*a,()=>B(.53-.104*j,0,r,.136,.326*r,.308,j===4?P:j===3?O:W,.012))
  }
  if(i>3)tilt([0,0,-1.49],-s*a,()=>B(-.95,0,1.445,2.09,.46,.062,i===6?A:P))
 }
}
export function wing(){
 // 3 m × 2 m of cells, normal +Z, centred on the drive axis.
 B(0,0,-.03,3.02,.06,.05,P);B(0,0,-.012,3,2,.016,W)
 for(let i=-7;i<=7;i++)for(let j=-4;j<=4;j++)B(i*.196,j*.216,.002,.186,.206,.012,(i+j)%3?'194388':'265098')
 for(let x of [-1.48,0,1.48])B(x,0,-.03,.03,2,.04,S)
}
