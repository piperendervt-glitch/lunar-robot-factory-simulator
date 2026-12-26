import {box as B,cyl as C,group,tilt,rod as R,along,lathe,add,mul,mix,detailed,sheet} from './mesh.mjs'
import {FOOT,LEGS} from './sim.mjs'
import {RAIL} from './physics.mjs'
import {RADIUS,LINER,HINGE,PANELS,facets,NOSE_BASE,NOSE_LENGTH,noseRadius} from './hatch.mjs'
import * as fittings from './plant-detail.mjs'
import * as mobility from './mobility.mjs'
import {localPlants,localPlant} from './machine-hardware.mjs'
const W='e4e7e9',P='a3acb8',S='586574',D='242d38',K='111922',A='ffa128',O='de511b',Y='ffd779',U='74faff',F='377c94',G='4de3af',Z='b77943'
const both=[-1,1],pi=Math.PI
const X=(x,y,z,r,d,c,n=40)=>R([x-d/2,y,z],[x+d/2,y,z],r,c,n)
function pin(x,y,z,size=.025){C(x,y,z,size,.014,K,8);C(x,y,z+.009,size*.62,.009,W,6)}
function vent(x,y,z,l,w,n=8){
 if(detailed){
  B(x,y,z-.006,l,w,.033,D,.025,.005)
  for(let i=0;i<n;i++)group([x-l*.45+i*l*.9/(n-1),y,z],pi/2,()=>{
   const b=l*.431/n
   fittings.strip(-w*.45,w*.45,[[-b,.008],[-b,.014],[b,.0315],[b,.026]].reverse(),'bdc4c8')
  })
  for(const sign of both)B(x,y+w*.455*sign,z+.009,l*.97,.018,.039,S)
  return
 }
 B(x,y,z,l,w,.045,D,.025)
 for(let i=0;i<n;i++)B(x-l*.45+i*l*.9/(n-1),y,z+.024,.33*l/n,w*.91,.015,S)
}
// The exit plane is z=0. Trace the nozzle up to the throat and back down
// the inside, leaving the full bore open as far as the injector plate.
function bell(r,h,n=16){
 const wall=[[0,r],[.34*h,.882*r],[.62*h,.73*r],[.87*h,.498*r],[h,.315*r]]
 lathe(wall,S,n)
 lathe(wall.map(([z,d])=>[z,d-.038*r]).reverse(),K,n)
 lathe([[0,.962*r],[0,1.02*r],[.04*h,1.02*r],[.04*h,.975*r]],P,n)
 C(0,0,h+.055*r,.356*r,.112*r,D,n)
}
// Low-profile, paired descent thrusters. The shallow front crossmembers
// clear the underside of the rover bay throughout its sideways travel.
function descent(s){
 const y=s*1.03
 for(let x of [-6.2,-.85]){
  const rear=x<-2
  group([x,y,.16],0,()=>bell(.183,rear?.237:.11))
  C(x,y,rear?.475:.306,.105,rear?.134:.055,'edb84d',12)
  C(x,y,rear?.54:.332,.17,rear?.082:.024,D,12)
 }
 B(-1.76,.8*s,.578,.115,.109,.56,S)
 B(-1.76,.8*s,.825,.14,.17,.057,Z)
 B(-1.76,.914*s,.312,.108,.322,.063,D)
 B(-1.31,y,.312,.903,.104,.063,S)
 R([-1.76,.8*s,.311],[-1.06,y,.311],.026,P,8)
 X(-1.31,y+s*.062,.31,.018,.91,Z,8)
}
function propulsion(jacket){
 // Axial coordinates in this group run from the vacuum bell towards the payload.
 along([0,0,1.61],[1,0,1.61],()=>{
  const ring=(path,col)=>lathe(path,col,40)
  if(jacket)jacket.nozzle()
  else{
   group([0,0,-9.6],0,()=>bell(.983,1.23,32))
   for(let [x,r] of [[-9.36,.925],[-9.18,.875],[-8.84,.73],[-8.53,.51]])
    lathe([[x-.02,r-.014],[x-.02,r+.022],[x+.02,r+.01],[x+.02,r-.04]],Z,32)
  }
  ring([[-8.29,.34],[-8.22,.44],[-7.95,.48]],'edb84d')
  ring([[-8.245,.411],[-8.245,.47],[-8.17,.47],[-8.17,.445]],S)
  ring([[-8.04,0],[-8.04,.63],[-7.82,1.026]],D)
  ring([[-7.82,1.026],[-7.73,1.28],[-7.6,1.48]],P)
  // Insulation seams and two painted registration bands share edges, with
  // no second cylinder behind the skin.
  if(jacket)jacket.aft()
  let at=-7.6
  for(let [end,color] of [[-7.49,D],[-6.75,W],[-6.68,S],[-6.37,O],[-6.315,W],[-6.25,'edb84d'],[-6.03,W],[-5.965,P],[-3.73,'f3f1e8'],[-3.68,Z],[-3.43,W],[-3.33,S]]){
   if(jacket&&end<=-5.965)continue
   if(detailed&&end===-3.73)fittings.barrelWrap(jacket?.centre)
   else ring([[at,1.48],[end,1.48]],color)
   at=end
  }
  ring([[-3.33,1.48],[-3.33,0]],D)
  for(let j=0;j<8;j++)group([0,0,0],j*pi/4,()=>{
   for(let sign of both){
    const a=[.43,sign*.14,-8.22],b=[1.31,sign*.44,-7.685]
    if(jacket)jacket.strut(a,b)
    else R(a,b,.045,S,8)
   }
   if(j%2){
    // Pressurant bottles held in saddles between the members of the thrust cone.
    group([1.13,0,-8.02],0,()=>{
     if(jacket)jacket.bottle(j)
     else if(detailed){
      lathe([[-.328,0],[-.307,.102],[-.234,.18],[-.14,.2]],'989491',10)
      fittings.wrap([[-.14,.2],[-.083,.2],[0,.2],[.05,.2],[.116,.2],[.16,.2]],10,.009)
      lathe([[.16,.2],[.229,.18],[.304,.09],[.322,0]],'bdc4c8',10)
     }else lathe([[-.328,0],[-.307,.102],[-.234,.18],[-.14,.2],[.16,.2],[.229,.18],[.304,.09],[.322,0]],'edb84d',10)
     if(!jacket)C(0,0,0,.205,.059,D,10)
     C(0,0,-.324,.06,.07,P,8)
    })
    R([1.13,0,-8.368],[.58,0,-8.368],.033,P,8)
    R([.58,0,-8.368],[.42,0,-8.16],.033,P,8)
   }
  })
 })
 for(let s of both){
  descent(s)
  // Insulated coolant trunks and radiator panels on the upper shoulders.
  tilt([0,0,1.61],.643*s,()=>{
   if(detailed)fittings.shoulder()
   else{
    B(-5.24,0,1.486,2.79,.71,.073,P,.045)
    for(let i=0;i<11;i++)B(-6.465+.245*i,0,1.529,.225,.606,.021,'17202c')
   }
   for(let k of both){
    X(-5.24,.387*k,1.483,.043,2.9,k>0?'edb84d':P,10)
    for(let x of [-6.62,-5.99,-5.14,-4.31,-3.87])B(x,k*.376,1.449,.069,.136,.16,S)
   }
  })
  tilt([0,0,1.61],1.29*s,()=>{
   X(-5.03,0,1.5,.034,3.05,'edb84d',8)
   for(let x of [-6.5,-6.01,-5.4,-4.51,-3.69,-3.53])B(x,0,1.49,.047,.122,.1,S)
  })
  // Three-axis RCS block with recessed throat plates and flared exits.
  tilt([0,0,1.61],1.125*s,()=>{
   const n=jacket?16:10
   B(-7.16,0,1.507,.434,.406,.196,D,.052,.023)
   B(-7.16,0,1.578,.442,.36,.09,'edb84d',.03)
   for(let k of both){
    along([-7.16,k*.326,1.542],[-7.16,k*.2,1.542],h=>bell(.078,h,n))
    along([-7.16+k*.092,0,1.764],[-7.16+k*.092,0,1.62],h=>bell(.074,h,n))
   }
   along([-6.805,0,1.54],[-6.95,0,1.54],h=>bell(.082,h,n))
  })
 }
 // A rigid bracket carries the floodlight clear of the cargo door hinge.
 for(let x of [-3.92,-3.43])R([x,-1.11,2.57],[-3.485,-1.4,2.784],.036,P,8)
 B(-3.463,-1.394,2.8,.19,.18,.174,D,.033)
 B(-3.452,-1.483,2.8,.151,.018,.101,U)
}

export function shiplet(){
 // Four outrigger pivots on an octagonal bus, a tapered cargo canister
 // and four spherical propellant tanks recessed between the leg bays.
 group([0,0,.14],0,()=>bell(.2,.25))
 C(0,0,.422,.151,.054,S,12)
 B(0,0,.537,.88,.88,.202,D,.21,.022)
 B(0,0,.653,.91,.91,.066,'edb84d',.21)
 if(detailed){
  lathe([[.684,0],[.684,.46],[.75,.45],[.86,.442]],'989491',16)
  fittings.wrap([[.86,.442],[.943,.435],[1,.413],[1.044,.394],[1.102,.37],[1.18,.337],[1.22,.32],[1.297,.252]],
   16,.01,'d9d7cf')
  lathe([[1.297,.252],[1.306,.245],[1.306,0]],'bdc4c8',16)
 }else lathe([[.684,0],[.684,.46],[.95,.435],[1.22,.32],[1.306,.245],[1.306,0]],'f3f1e8',16)
 lathe([[.858,.448],[.942,.44]],O,16)
 C(0,0,1.32,.212,.05,P,12)
 C(0,0,1.352,.162,.02,D,12)
 C(0,0,1.367,.091,.018,'edb84d',12)
 for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>{
  group([.337,.337,.739],0,()=>{
   if(detailed)return fittings.podTank(i)
   lathe([[-.154,0],[-.13,.085],[-.078,.136],[0,.154],[.078,.136],[.13,.085],[.154,0]],'edb84d',10)
   C(0,0,0,.158,.032,S,10)
  })
  B(0,.483,.544,.209,.174,.117,S,.026)
  X(0,.56,.55,.058,.279,P,10)
  X(0,.56,.55,.042,detailed?.284:.296,O,10)
  if(detailed)for(const side of both){
   fittings.pipe([[.216*side,.386,.695],[.137*side,.397,.735],[.044*side,.444,.742]],.012)
   X(side*.142,.56,.55,.035,.004,'989491',12)
   X(side*.145,.56,.55,.021,.006,'c3c5c1',6)
  }
  tilt([0,.392,1.069],.4,()=>{
   B(0,0,0,.246,.052,.204,S)
   B(0,.027,0,.216,.012,.17,'17202c')
  })
  B(0,.439,.75,.106,.058,.078,K)
  B(0,.473,.75,.075,.016,.045,U)
 })
}
export function shipletLeg(i=0,surface=()=>0){
 // Each rigid leg is fitted to its own touchdown height. Its local +Z axis
 // points along the folded strut before the hinge turns 2.41 radians.
 const a=i*pi/2,angle=2.41
 let length=.63
 for(let k=0;k<4;k++){
  const r=.56+length*Math.sin(angle)
  const dz=surface(-r*Math.sin(a),r*Math.cos(a))
  length=(dz+.082-.55)/Math.cos(angle)
 }
 const stroke=Math.min(1,length/.46)
 for(let k of both)R([.102*k,0,0],[0,0,.354*stroke],.022,P,8)
 C(0,0,length*.5,.031,length,detailed?'c3c5c1':S,8)
 if(detailed){
  lathe([[.2855,.031],[.2855,.046],[.305,.046],[.31,.042],[.43,.042],[.439,.046],
   [.4585,.046],[.4585,.031]].map(([z,r])=>[z*stroke,r]),'989491',8)
  for(let j=0;j<4;j++)C(0,0,(.323+.028*j)*stroke,.044,.01*stroke,'e8aa42',8)
 }else C(0,0,.372*stroke,.046,.173*stroke,'edb84d',8)
 tilt([0,0,length],angle,()=>{
  C(0,0,-.019,.042,.071,P,8)
  lathe([[-.082,0],[-.082,.109],[-.069,.116],[-.036,.082],[-.036,0]],D,10)
 })
}
// The supply pods straddle a low roll-on deck. The boom above the rear
// bulkhead slews on the pintle, leaving the central wheel tracks clear.
export function shipletDeck(){
 group([0,0,.14],0,()=>bell(.236,.26))
 C(0,0,.407,.162,.096,'edb84d',12)
 if(detailed){
  // Recess the thrust frame under the continuous floor. Leave the
  // lashing channels and the service pipes accessible at the sides.
  B(0,-.245,.494,1.216,1.99,.172,'989491',.049,.02)
  for(const s of both){
   const x=s*.666
   B(x,-.245,.423,.055,1.922,.03,'bdc4c8')
   B(x,-.245,.56,.055,1.922,.03,'bdc4c8')
   for(let j=0;j<10;j++){
    const z=j%2?.435:.553,y=-1.19+j*.188
    R([x,y,z],[x,y+.188,.988-z],.015,'989491',6)
   }
   for(let j=0;j<3;j++){
    const y=-1.17+j*.926
    B(x,y,.494,.056,.031,.144,'989491')
   }
   fittings.pipe([[s*.746,-.813,.91],[s*.665,-.707,.859],[s*.64,-.684,.48],[s*.547,-.67,.48]],.016)
  }
 }else B(0,-.245,.494,1.39,1.99,.172,D,.049,.02)
 if(detailed)fittings.tracks()
 else B(0,-.245,.587,1.34,1.99,.026,S)
 for(const s of both){
  if(!detailed)B(.46*s,-.24,.598,.222,1.97,.007,P)
  B(.668*s,-.23,.61,.046,1.92,.071,O)
  B(.81*s,.25,.453,.464,.344,.106,W,.031)
  R([.64*s,-.37,.456],[.98*s,.17,.398],.045,P,8)
  // Insulated tanks with metal hoops and a side service panel.
  group([s*.946,-.807,1.044],0,()=>{
   if(detailed)return fittings.tank(s+1)
   lathe([[-.694,0],[-.645,.161],[-.529,.248],[-.397,.284],[.401,.284],[.534,.248],[.646,.161],[.679,0]],'edb84d',16)
   for(const z of [-.41,0,.41])C(0,0,z,.293,.045,S)
   C(0,0,.67,.107,.06,P,12)
   B(0,-.25,-.035,.287,.101,.45,'f3f1e8',.02)
   B(0,-.306,.058,.243,.02,.064,O)
   for(let k=0;k<5;k++)B(0,-.306,-.024-.036*k,.234,.02,.014,D)
  })
  for(let z of [.55,1.325])B(s*.79,-.81,z,.37,.098,.071,S)
  R([.643*s,-1.247,.567],[.042*s,-1.285,1.784],.036,W,8)
  X(s*.467,.75,.569,.04,.29,'edb84d',10)
 }
 if(detailed)return fittings.post()
 B(0,-1.29,1.504,.225,.16,2.074,W,.025)
 B(0,-1.379,1.537,.162,.021,1.889,D)
 for(let j=0;j<4;j++)B(0,-1.398,1.878+.084*j,.17,.02,.038,O)
 C(0,-1.29,2.561,.154,.109,S,12)
}
export function shipletRamp(){
 if(detailed)return fittings.ramp()
 B(0,1,-.054,1.22,2,.083,D,.032)
 for(const s of both){
  B(.47*s,1,-.029,.235,2,.038,P)
  B(.612*s,1,-.014,.052,2,.087,O)
  for(let j=0;j<18;j++)B(.467*s,(j+.5)/9,-.007,.238,.029,.014,S)
  for(let j=0;j<4;j++)B(.612*s,.194+.527*j,.031,.04,.13,.01,Y)
 }
 for(let j=0;j<4;j++)for(const s of both)group([.118*s,.24+.49*j,0],s*.47,()=>B(0,0,0,.29,.056,.012,W))
}
export function shipletJack(){
 if(detailed){
  lathe([[-.49,.065],[-.49,.099],[-.468,.107],[-.414,.107],[-.397,.097],[-.074,.097],
   [-.052,.102],[0,.102],[0,0]],'989491',10)
  C(0,0,-.68,.063,.48,'c3c5c1',10)
  C(0,0,-.873,.08,.074,'bdc4c8',12,.006)
  lathe([[-1,0],[-1,.182],[-.944,.182],[-.944,.165],[-.967,.15],[-.944,.103],
   [-.866,.082],[-.866,0]],'bdc4c8',12)
  return
 }
 C(0,0,-.245,.102,.49,D,10)
 C(0,0,-.45,.107,.095,O,10)
 C(0,0,-.68,.063,.48,P,10)
 lathe([[-1,0],[-1,.182],[-.944,.182],[-.85,.081],[-.85,0]],S,12)
}
export function cargoJib(){
 if(detailed)return fittings.jib()
 B(0,.5,0,.167,1,.135,O)
 for(const s of both)B(.087*s,.5,0,.018,.983,.048,Y)
 B(0,.954,0,.208,.092,.174,D)
 B(0,.96,.089,.214,.081,.017,U)
}
export function cargoLine(){
 for(const s of both)C(.086*s,0,-.5,.01,1,P,6)
}
export function ship({jacket}={}){
 propulsion(jacket)
 // The bottom of the payload barrel is a stationary keel. The other sectors
 // travel with the doors, leaving a through opening for the vehicle lift.
 group([0,0,1.61],0,()=>skin(-3.33,-.31,1.48,pi-.628,1.256,P))
 for(let s of both){
  group([0,0,1.61],0,()=>skin(-2.14,-1.72,1.48,s*1.91,s*(pi-.628-1.91),S))
  B(-1.93,s*.94,.92,.38,.68,.224,D,.04)
  B(-1.93,s*1.24,.899,.37,.34,.212,O,.04)
  // Rigid trunnion blocks below the cut-outs in the hatch.
  for(let [x,y,z] of [[-6.88,1.46,1.035],[-1.93,1.414,.885]]){
   B(x,s*(y-.091),z,.297,.255,.175,P,.035)
   R([x,s*(y-.1),z],[x,s*(y+.075),z],.132,D,12)
   R([x,s*(y+.075),z],[x,s*(y+.092),z],.082,'edb84d',10)
   R([x,s*(y+.092),z],[x,s*(y+.105),z],.041,P,8)
  }
  B(-1.93,s*.86,.647,.26,.14,.482,S,.03)
  B(-1.93,s*.86,1.085,.237,.216,.37,P,.025)
  B(-2.7,s*.415,.302,1.17,.077,.183,S)
  B(-3.295,s*.466,.65,.068,.108,.797,S)
  // Forward guides on the keel capture the starter frame before the
  // bridge comes down. The runner can slide along the bottom of the wing.
  B(-.309,s*.66,.641,.044,.083,.71,S)
  R([-.306,s*.31,.202],[-.306,s*.66,.795],.024,P,8)
 }
 B(-1.91,0,.92,.429,1.89,.22,S,.043,.02)
 // Sockets for the lifting rail. The rams stay engaged at full travel.
 for(let x of [-7.24,-5.76,-4.22,-3.55])C(x,0,2.846,.145,.48,D,12)
}
export function bridgeGuides(){
 // Guides carry the bridge above the rover launch cradle.
 for(let s of both){
  B(-1.93,s*.86,1.64,.116,.127,1.083,D,.02)
  B(-1.93,s*.936,1.667,.075,.028,1.03,Y)
  B(-1.93,s*.86,2.19,.153,.165,.108,S,.02)
 }
}
export function furnaceBed(){
 for(let s of both){
  B(-2.7,s*.78,.947,1.16,.17,.207,D,.023)
  if(detailed)fittings.furnaceSide(s)
  else B(-2.7,s*.81,1.454,.94,.304,.916,'f3f1e8',.042,.027)
  B(-2.7,s*.81,1.566,.954,.316,.125,O)
  B(-2.7,s*.81,1.894,.954,.322,.081,D)
  B(-2.7,s*.981,1.731,.58,.018,.163,'17202c')
  for(let j=-3;j<=3;j++)B(-2.7+.079*j,s*.994,1.732,.013,.013,.154,P)
  for(let x of [-3.236,-2.164]){
   B(x,.584*s,1.68,.084,.099,1.36,S,.01)
   B(x+.044,.584*s,1.86,.012,.042,.97,Y)
  }
 }
 B(-2.7,0,.992,1.17,1.896,.213,D,.04)
 B(-2.7,0,1.209,1.075,1.213,.227,P,.05)
 B(-2.7,0,1.338,1.05,1.21,.075,F)
}
export function hingeTrack(){
 B(-5.43,0,-.101,4.271,.27,.096,D,.031)
 for(let s of both)B(-5.43,s*.084,-.045,4.251,.045,.046,P)
 for(let x of [-7.24,-5.76,-4.22,-3.55]){
  C(x,0,-.385,.099,.512,P,12)
  C(x,0,-.207,.126,.143,'edb84d',12)
  B(x,0,-.12,.287,.329,.135,S,.031)
 }
}
export function gantry(){
 // Separate sleeves travel on the two pairs of columns. No cross member
 // above the print bed. The side beams retract for the sideways transfer.
 for(let s of both){
  for(let x of [-3.236,-2.164])B(x,.584*s,2.699,.062,.073,1.032,P,.009)
  B(-2.7,.584*s,3.185,1.167,.109,.11,W,.015)
  B(-2.7,.584*s,3.245,.99,.096,.019,'edb84d')
  B(-2.7,.525*s,3.17,.72,.013,.038,U)
  for(let x of [-3.23,-2.17])B(x,.584*s,3.177,.15,.15,.145,O,.018)
 }
}
export function bridge(){
 // Rails over the lift shaft. The saddle slides on the guide masts.
 B(-1.326,0,1.02,1.648,2.476,.13,P,.031)
 for(let s of both){
  B(-1.32,s*1.228,1.025,1.617,.051,.096,D)
  B(-1.93,s*.86,1.075,.208,.212,.124,O,.024)
  for(let i=0;i<9;i++)B(-2.052+.179*i,1.257*s,1.019,.091,.014,.066,i%2?D:A)
  for(let y of [.3755,1.2045])trackBeam(-2.15,-.498,y*s)
 }
}
// A shipping bracket can hold a parked builder on the trunnion beam
// even without a rail kit. There is no running surface along the beam.
export function builderBracket(){
 B(-.31,0,-.108,.91,.11,.114,S,.018)
 B(-.678,0,-.122,.166,.215,.132,O,.022)
 for(const s of both){
  B(.22*s,0,-.069,.107,.929,.063,P,.013)
  for(const t of both)B(.22*s,.409*t,-.035,.176,.091,.055,D,.012)
 }
}
// The positive Y direction is outboard on the ship's north flank.
export function powerBoom(){
 if(detailed){
  for(const s of both){
   B(s*.045,.477,0,.02,.912,.108,'989491',.005)
   B(0,.73,.05*s,.081,.62,.023,'bdc4c8')
  }
  for(const x of [-.014,.014])R([x,0,.058],[x,.949,.058],.009,x>0?Z:'292622',8)
  for(const y of [.21,.434,.708,.905])B(0,y,0,.093,.019,.139,'989491')
  C(0,.05,0,.086,.155,'bdc4c8',16,.01)
  C(0,.98,0,.109,.177,'989491',16,.01)
  for(let j=0;j<6;j++)C(.069*Math.cos(pi*j/3),.98+.069*Math.sin(pi*j/3),.082,.009,.013,'c3c5c1',6)
  return
 }
 B(0,.49,0,.11,1,.108,S,.013)
 B(0,.73,0,.081,.62,.123,P)
 B(0,.22,.06,.025,.53,.02,Z)
 C(0,.05,0,.086,.155,O,12)
 C(0,.98,0,.109,.177,'edb84d',12)
}
// The mast is optional. Its mounting socket lands on the existing roof
// rail at z=1.633 m. The top of the radome stays at z=5.75 m.
export function antenna(){
 if(!detailed){
  C(0,0,-.021,.078,.192,S)
  for(let i=0;i<4;i++){
   C(0,0,i+.5,.034-.005*i,1,'c9cfd3',10)
   C(0,0,i+.96,.042-.005*i,.07,A,10)
  }
  C(0,0,3.87,.055,.26,'f3f1e8')
  return
 }
 lathe([[-.117,0],[-.117,.078],[-.093,.078],[-.087,.063],[-.024,.063],[0,.071],
  [.059,.071],[.075,.046],[.075,0]],'989491',16)
 for(let i=0;i<4;i++){
  const r=.034-.005*i
  C(0,0,i+.5,r-.009,1,'bdc4c8',10)
  C(0,0,i+.96,r+.008,.07,'989491',10,.006)
  for(const z of [.18,.51,.856])C(0,0,i+z,r,.014,'c3c5c1',10)
  const a=[r-.005,0,i+.03],b=[r-.005,0,i+.935]
  R(a,b,.004,'292622',6)
  if(i<3)R(b,[a[0]-.005,0,i+1.03],.004,'292622',6)
 }
 C(0,0,3.765,.054,.05,'989491',16)
 C(0,0,3.798,.043,.023,Z,16)
 lathe([[3.808,.041],[3.82,.055],[3.975,.055],[3.991,.043],[4,.015],[4,0]],'f2f0e6',16)
}
export function scienceCamera(){
 C(0,0,.227,.054,.454,P,12)
 for(const z of [.05,.28,.455])C(0,0,z,.077,.051,O,12)
 B(0,0,.515,.261,.131,.118,W,.019)
 for(const s of both){
  const x=.071*s
  R([x,-.058,.522],[x,-.14,.522],.052,S,16)
  R([x,-.14,.522],[x,-.145,.522],.043,'204968',16)
  R([x,-.145,.522],[x,-.149,.522],.024,K,12)
 }
 B(0,0,.581,.098,.058,.022,U)
}
function trackBeam(lo,hi,y){
 B((hi+lo)/2,y,1.126,hi-lo,.081,.091,D)
 B((hi+lo)/2,y,1.181,hi-lo,.042,.016,Y)
}
export function traverser(){
 // The central section is cell 0 itself. Its own rails form the crossing.
 for(let s of both){
  B(-.33,s*.66,.806,.403,.06,.316,D)
  B(-.33,s*.66,.65,.405,.086,.045,O)
  B(0,s*.904,1.018,1,.797,.124,P,.036)
  B(0,s*1.283,1.019,.99,.059,.113,S)
  for(let x of both){
   B(.4145*x,s*.865,1.128,.09,.89,.09,D)
   B(.4145*x,s*.865,1.183,.042,.89,.016,Y)
   R([-.43,s*.49,.747],[.4145*x,s*1.216,.976],.031,S,8)
  }
  trackBeam(-.5,.5,s*1.2045)
  // Inner running faces alongside the narrower frame rail heads.
  B(0,s*.3755,1.147,1,.039,.067,D)
  B(0,s*.3755,1.185,1,.033,.01,Y)
  B(0,s*1.314,1.017,.33,.009,.034,U)
 }
}
export function garage(){
 for(let s of both){
  const x=-1+.639*s
  if(detailed)fittings.bayWall(s)
  else{
   B(x,-2.125,.77,.042,1.55,1.54,W)
   B(x+s*.02,-2.118,.492,.012,1.536,.133,O)
  }
  B(x,-2.875,.728,.053,.055,1.584,D)
  B(x,-2.909,1.105,.028,.018,.344,U)
  for(let y of [-1.51,-2.15,-2.76])B(x,y,.847,.054,.039,1.369,S)
  // The sled stays under the wheels and also forms the threshold.
  B(-1+s*.454,-2.116,-.022,.271,1.574,.04,D)
  B(-1+s*.578,-2.116,-.021,.114,1.56,.039,S)
 }
 B(-1,-1.359,.77,1.312,.036,1.54,P)
 B(-1,-2.119,1.564,1.327,1.583,.06,W,.018)
 B(-1,-2.904,1.477,1.331,.079,.113,S)
 B(-1,-2.948,1.483,.668,.011,.042,A)
 for(let s of both)B(-1+s*.543,-2.949,1.483,.176,.011,.041,U)
 vent(-1,-2.091,1.615,.762,.87,11)
 for(let x of [-1.544,-.456])B(x,-2.115,1.613,.083,1.489,.04,'edb84d')
}
// Each louvre is a rigid slat. Its roller follows the curved guide to the roof.
export function shutter(){
 B(0,0,0,1.231,.022,.087,P)
 B(0,-.013,.031,1.213,.01,.015,S)
}
export function hopper(){
 B(-2.7,-1.54,.955,.866,.456,.249,D,.034)
 B(-2.7,-1.54,1.09,.916,.52,.133,S,.027)
 B(-2.7,-1.54,1.178,.96,.589,.078,A,.028)
 B(-2.7,-1.54,1.217,.881,.509,.027,K)
 for(let j=0;j<7;j++)X(-2.7,-1.748+j*.068,1.231,.025,.844,j%2?S:P,8)
 B(-2.7,-1.809,1.08,.62,.027,.054,U)
 for(let x of [-3.07,-2.33])B(x,-1.302,.886,.066,.747,.09,P)
}
// A single rotating yoke. The shoe has a separate ankle pin so its sole
// finishes parallel to the ground, independently of the strut angle.
export function leg(s,front){
 const dy=s*(front?.276:.23),dz=front?-.785:-.935
 X(0,0,0,.054,.277,S,10)
 for(let i of both){
  R([i*.124,0,0],[i*.035,dy,dz],.041,detailed?'c3c5c1':P,10)
  if(detailed)along([i*.124,0,0],[i*.084,dy*.496,dz*.496],l=>{
   lathe([[0,.041],[0,.054],[.04,.054],[.048,.05],[l-.047,.05],[l-.04,.054],[l,.054],[l,.041]],'989491',10)
   for(const z of [.084,l*.49,l-.084])C(0,0,z,.054,.016,'bdc4c8',10)
  })
  else R([i*.124,0,0],[i*.084,dy*.496,dz*.496],.054,'f3f1e8',10)
  R([i*.081,dy*.53,dz*.53],[i*.074,dy*.589,dz*.589],.047,O,10)
 }
 R([0,dy*.07,dz*.07],[0,dy*.87,dz*.87],.056,D,10)
 X(0,dy,dz,.067,.205,S,12)
}
export function foot(front){
 const r=LEGS[front?0:1].r
 lathe([[-.10,0],[-.10,r*.69],[-.074,r],[-.046,r],[-.062,r*.64],[-.031,.109],[-.031,0]],'edb84d',16)
 C(0,0,-.051,.108,.061,D,12)
 if(detailed)for(let j=0;j<8;j++)group([0,0,0],j*pi/4,()=>{
  R([.098,0,-.032],[r*.97,0,-.051],.006,'989491',6)
 })
 for(let s of both)X(.085*s,0,-.011,.048,.031,P,8)
}
// Local Z of lathe is aligned with the spacecraft X axis. Angle zero is dorsal.
function barrel(profile,c,a,w,n){
 along([0,0,0],[1,0,0],()=>lathe(profile,c,n,-pi/2-a,-w))
}
function skin(x0,x1,r,a,w,c){
 barrel([[x0,r-.031],[x0,r],[x1,r],[x1,r-.031],[x0,r-.031]],c,a,w,facets(w))
}
export function hatch(s){
 // Notch at the forward trunnions. The lower shell stays on the keel.
 for(let [lo,hi,angle] of PANELS){
  // White, one-sided radiator skin. The two transverse headers feed
  // parallel tubes brazed to the panel, with trunks along the hinge.
  const n=facets(angle)
  if(detailed){
   barrel([[lo,LINER],[lo,RADIUS],[lo+.081,RADIUS],[lo+.092,RADIUS-.008]],'bdc4c8',0,s*angle,n)
   barrel([[lo+.092,RADIUS-.008],[hi-.044,RADIUS-.008]],'f3f1e8',0,s*angle,n)
   barrel([[hi-.044,RADIUS-.008],[hi-.033,RADIUS],[hi,RADIUS],[hi,LINER]],'989491',0,s*angle,n)
  }else barrel([[lo,LINER],[lo,RADIUS],[hi,RADIUS],[hi,LINER]],'f3f1e8',0,s*angle,n)
  barrel([[hi,LINER],[lo,LINER]],W,0,s*angle,n)
  for(let x of [lo+.045,hi-.045])skin(x-.027,x+.027,LINER,0,s*angle,S)
  for(let j=1;j<n;j+=3){
   const a=s*j*angle/n,r=LINER-.016
   X((lo+hi)/2,r*Math.sin(a),r*Math.cos(a),detailed?.013:.017,hi-lo-.09,Z,8)
   if(detailed)for(const x of [lo+.098,hi-.098])X(x,r*Math.sin(a),r*Math.cos(a),.017,.053,'c3c5c1',6)
  }
  skin(lo,lo+.044,1.486,0,s*angle,S)
  skin(lo+.046,lo+.068,1.489,0,s*angle,'edb84d')
  skin(lo+.071,hi-.008,1.485,s*1.764,s*.062,O)
  for(let a of [.567,1.282])skin(lo,hi,1.482,s*a,s*.008,P)
 }
 for(let a of [.024,.063])X(-1.235,s*LINER*Math.sin(a),LINER*Math.cos(a)-.022,.022,4.18,S,8)
 for(let x of [-2.86,-1.45,.31]){
  tilt([x,0,0],-s*1.38,()=>{
   B(0,0,1.48,.382,.203,.019,S,.021)
   B(0,0,1.49,.351,.174,.016,'17202c')
   for(let j=-2;j<=2;j++)B(j*.063,0,1.501,.012,.169,.012,P)
  })
 }
 for(let x of [HINGE.aft,-1.66,HINGE.fore])X(x,s*HINGE.y,HINGE.z,.049,.237,S,10)
}
export function frame(h=1){
 if(detailed)return mobility.frame(h)
 const z=-h/2
 for(let i of both){
  for(let j of both){
   B(.445*i,.445*j,z,.062,.062,h,S,.012)
   B(.465*i,.466*j,z,.027,.028,h-.09,W)
   for(let f of [-h+.055,-.045]){B(.441*i,.441*j,f,.111,.109,.096,D,.012,.006)
    B(.479*i,.437*j,f,.039,.084,.057,A);pin(.448*i,.434*j,f+.049,.018)}
   // The sintered sole is part of the frame, flush with its bottom.
   C(FOOT.offset*i,FOOT.offset*j,-h+.012,FOOT.r,.024,P,12,.003)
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
 if(detailed)return mobility.railCar(i)
 const col=i?F:O,t=i?U:Y
 B(0,0,.119,.636,.742,.14,D,.052,.019)
 B(0,0,.205,.62,.76,.096,'f3f1e8',.045,.015)
 for(let s of both){
  B(0,s*.369,.189,.64,.097,.089,col,.017)
  for(let j of both){
   const x=RAIL.half*j,z=RAIL.radius
   R([x,s*.373,z],[x,s*.448,z],RAIL.radius,K,12)
   R([x,s*.376,z],[x,s*.388,z],RAIL.flange,S,12)
   R([x,s*.448,z],[x,s*.459,z],.052,P,10)
   B(.125*j,.416*s,.037,.046,.04,.074,Z)
  }
  B(-.19,s*.23,.287,.19,.184,.091,'edb84d',.02)
  B(-.19,s*.23,.335,.14,.13,.011,S)
  B(.225,s*.29,.267,.112,.083,.054,t)
 }
 C(0,0,.267,.177,.044,S);C(0,0,.302,.13,.039,col)
 C(0,0,.334,.099,.039,D)
}
// The set at right angles to the running wheels. It slides as one piece on
// four screws in the end lips, so it stays apart from the photographed body.
// Treads stand over the cross rails at x = +-.405 m of every frame.
export function crossGear(){
 for(let s of both){
  B(s*.337,0,.205,.036,.62,.07,D,.008)
  for(let j of both){
   const y=RAIL.half*j,z=RAIL.radius
   R([s*.342,y,z],[s*.372,y,z],.052,P,12)
   R([s*.364,y,z],[s*.378,y,z],RAIL.flange,S,detailed?24:12)
   R([s*.374,y,z],[s*.443,y,z],RAIL.radius,K,detailed?24:12)
   R([s*.443,y,z],[s*.455,y,z],.048,P,10)
   B(s*.337,y,.142,.036,.056,.128,P)
   B(s*.402,.118*j,.037,.04,.046,.074,Z)
   B(s*.37,.118*j,.09,.04,.03,.05,P)
   C(s*.337,.105*j,.263,.013,.11,S,detailed?20:10)
  }
 }
}
// Fixed nut housings and the shared jack motor under each end lip.
export function crossJack(){
 for(let s of both){
  for(let j of both)C(s*.337,.105*j,.262,.029,.034,D,detailed?24:12)
  B(s*.337,0,.268,.05,.12,.046,'edb84d',.008)
  R([s*.337,-.1,.268],[s*.337,.1,.268],.011,S,detailed?16:8)
 }
}
// A quarter-cylinder cutting bucket, pivoted about its full-width torque tube.
function bucket(b,width){
 if(!width){
  group(b,0,()=>{
   B(0,0,-.017,.07,.185,.044,S,.009,.004)
   for(const s of both){
    B(0,.083*s,-.077,.054,.019,.095,P,.004)
    B(0,.072*s,-.118,.049,.038,.017,O,.003)
    R([0,.072*s,-.02],[0,.096*s,-.02],.014,D,10)
   }
  })
  return
 }
 const side=width/2
 const tip=Math.max(0,Math.min(1,(.2-b[0])/.4))
 group(b,pi/2,()=>tilt([0,0,0],tip*1.43,()=>group([0,0,0],-pi/2,()=>{
  R([0,.001-side,0],[0,side-.001,0],.022,S,10)
  tilt([.105,0,.015],-pi/2,()=>{
   const n=detailed?18:7
   lathe([[-side,.14],[side,.14],[side,.128],[-side,.128],[-side,.14]],P,n,pi/2,pi/2)
   for(let y of [-side,side-.013])lathe([[y,0],[y,.14],[y+.013,.14],[y+.013,0]],S,n,pi/2,pi/2)
  })
  B(-.018,0,.009,.034,width,.028,D)
  B(.119,0,-.117,.05,width,.016,D)
  if(detailed)mobility.bucketLiner(width)
  else for(let i=-4;i<=4;i++)B(.132,.066*i*width/.6,-.115,.026,.031,.02,'edb84d')
 })))
}
// Solve the shoulder, elbow and grasp triangle first. Offset both ends of
// each boom by the same vector so its two bearing centres stay exactly L apart.
export function arm(a,b,col=O,L=1.2,span=.413,wristYaw=0,width=.6){
 const gold='edb84d',cloth='f3f1e8',r=span?.039:.021
 const cross=([x,y,z],[u,v,w])=>[y*w-z*v,z*u-x*w,x*v-y*u]
 const unit=v=>mul(v,1/(Math.hypot(...v)||1)),at=(p,n,t)=>add(p,mul(n,t))
 const delta=add(b,mul(a,-1)),d=Math.hypot(...delta),dir=d?unit(delta):[1,0,0]
 if(d>2*L)b=at(a,dir,2*L)
 // Bias the scoop's elbow away from the mast when swinging over the bin.
 const normal=cross([0,span?0:-.44*Math.max(0,dir[2]),1],dir)
 const axis=Math.hypot(...normal)>1e-8?unit(normal):[0,1,0]
 const up=cross(dir,axis),mid=at(mix(a,b,.5),up,Math.sqrt(Math.max(0,L*L-d*d/4)))
 const offset=mul(axis,1.52*r),near=p=>add(p,mul(offset,-1)),far=p=>add(p,offset)
 // Two equal doglegs put the forearm above the top rails of the load.
 const n=cross(unit(add(b,mul(mid,-1))),axis)
 const bend=mul([n[0],n[1],Math.abs(n[2])],span?.45:.061)
 const elbow=add(far(mid),bend),wrist=add(far(b),bend)
 function joint(p,v,s=1){
  const k=s*r
  if(detailed)return mobility.gear(p,v,k,col)
  R(at(p,v,-1.21*k),at(p,v,1.21*k),1.71*k,cloth,10)
  R(at(p,v,-.3*k),at(p,v,.3*k),1.81*k,D,10)
  R(at(p,v,1.21*k),at(p,v,1.43*k),1.22*k,gold,10)
  R(at(p,v,1.43*k),at(p,v,1.57*k),.69*k,col,8)
 }
 const shaft=(p,q,r,c,n)=>R(p,q,r,c,n,axis)
 function boom(p,q,side){
  if(detailed)return mobility.harness(p,q,axis,side,r)
  shaft(p,q,r,cloth,10)
  for(let f of [.16,.84]){
   shaft(mix(p,q,f-.047),mix(p,q,f+.047),1.085*r,gold,10)
   shaft(mix(p,q,f-.018),mix(p,q,f+.018),1.15*r,D,10)
  }
  const cable=mul(axis,side*r*1.04)
  shaft(add(cable,mix(p,q,.11)),add(cable,mix(p,q,.89)),.17*r,S,6)
 }
 const shoulder=near(a),elbowIn=near(mid)
 boom(shoulder,elbowIn,-1);boom(elbow,wrist,1)
 // Camera, mounting collar, sunshade and recessed optics on the first boom.
 const cam=at(mix(shoulder,elbowIn,.68),axis,-1.53*r),sight=unit(add(elbowIn,mul(shoulder,-1)))
 shaft(at(cam,sight,-1.52*r),at(cam,sight,1.13*r),1.03*r,D,8)
 shaft(at(cam,sight,-1.35*r),at(cam,sight,.44*r),1.08*r,col,8)
 shaft(at(cam,sight,1.13*r),at(cam,sight,1.28*r),.72*r,'204968',10)
 R(a,shoulder,1.44*r,S,10)
 joint(shoulder,mul(axis,-1))
 R(elbowIn,far(mid),1.26*r,S,10)
 joint(elbowIn,mul(axis,-1))
 if(detailed&&span)mobility.offsetLink(far(mid),elbow,axis,r)
 else shaft(far(mid),elbow,1.09*r,cloth,10)
 shaft(far(mid),mix(far(mid),elbow,.28),1.26*r,gold,10)
 joint(elbow,axis)
 // Wrist pitch at the boom, roll on the tool tube and yaw above the coupler.
 joint(wrist,axis,.91)
 if(detailed&&span)mobility.offsetLink(wrist,far(b),axis,r)
 else{
  shaft(wrist,far(b),r,cloth,10)
  shaft(mix(wrist,far(b),.32),mix(wrist,far(b),.63),1.23*r,gold,10)
 }
 R(far(b),b,r,S,10)
 joint(b,[0,0,1],.76)
 if(!span){
  if(wristYaw)group(b,wristYaw,()=>group(mul(b,-1),0,()=>bucket(b,width)))
  else bucket(b,width)
  return
 }
 if(wristYaw)group(b,wristYaw,()=>coupler([0,0,0],span,col,cloth))
 else coupler(b,span,col,cloth)
}
function coupler(b,span,col,cloth){
 if(detailed)return mobility.spreader(b,span,col)
 const [x,y,z]=b
 B(x,y,z,.075,2*span,.045,D)
 C(x,y,z-.041,.053,.03,S,12)
 for(let s of both){
  const yy=y+span*s
  B(x,y+.24*s,z,.08,.15,.051,col)
  B(x,yy,z-.022,.131,.105,.06,cloth,.012)
  // Clear the rail web while closing around its 32 mm head.
  for(let j of both)B(x,yy+.03*j,z-.046,.116,.022,.028,S)
 }
}
export function roverBody({scale=1,lamps=true,camera=true,relay=true,width=.6,arm=true}={}){
 const gold='edb84d',cloth='f3f1e8',black='17202c',glass='204968'
 const hub=.02+.16*scale
 // A narrow belly leaves room for the bogies between the tub and the wheel drums.
 if(detailed)mobility.tub(scale)
 else{
  B(0,0,.359-.073*scale,.97*scale,.57,.146*scale,D,.069,.023)
  B(0,0,.35,1.02,.706,.041,P,.077)
  B(0,0,.45,1.05,.715,.174,gold,.055,.023)
 }
 // Chamfered electronics cover. The fasteners and joining strips follow
 // the marks on the top reference, within the existing vehicle envelope.
 B(.277,0,.547,.457,.709,.039,cloth,.031,.003)
 for(let x of [.196,.376])B(x,-.283,.5665,.003,.134,.0015,S)
 for(let s of both)for(let x of [.085,.179,.274,.369,.464]){
  C(x,s*.34,.567,.005,.0015,S,8)
  C(x,s*.34,.569,.0038,.003,P,6)
 }
 if(width||arm){
  B(.29,-.13,.582,.218,.196,.048,S,.024)
  C(.29,-.13,.61,.087,.05,D,12)
  C(.29,-.13,.628,.09,.014,O,12)
 }
 for(let s of both){
  if(detailed){
   if(lamps)mobility.lamp(s)
   mobility.rocker(s,hub)
   continue
  }
  for(let x of [-.42,-.25,-.08,.17,.34,.46])B(x,.357*s,.447,.012,.007,.144,Y)
  B(.23,.359*s,.48,.19,.011,.064,cloth)
  B(.23,.366*s,.48,.126,.005,.035,O)
  if(lamps){
   B(.526,.23*s,.42,.047,.146,.127,D,.012)
   X(.571,.23*s,.42,.055,.052,P,12)
   X(.6,.23*s,.42,.049,.023,K,12)
   X(.611,.23*s,.42,.038,.005,U,12)
  }

  // The rocker bridges the chassis pivot and the front motor. A second pivot
  // carries the two trailing motors on a common walking beam.
  const pin=(x,z,y0,y1,r,c)=>R([x,s*y0,z],[x,s*y1,z],r,c,10)
  const link=(x,z,u,v,y,c)=>along([x,s*y,z],[u,s*y,v],l=>B(0,0,l/2,.042,.047,l,c))
  pin(.018,.42,.34,.441,.068,D)
  pin(.018,.42,.439,.45,.047,O)
  pin(-.209,.372,.323,.42,.05,S)
  pin(-.209,.372,.417,.433,.033,gold)
  link(-.209,.372,.018,.42,.403,cloth)
  link(.018,.42,.307,.376,.403,cloth)
  pin(.307,.376,.322,.428,.036,S)
  link(.307,.376,.418,hub,.346,P)
  for(let x of [-.418,0])link(x,hub,-.209,.372,.346,cloth)
  for(let x of [-.418,0,.418])pin(x,hub,.312,.426,.048,D)
 }
 // Radiator panels on the electronics deck and the rear bulkhead.
 if(detailed)mobility.radiators()
 else{
  B(.285,.084,.571,.37,.192,.017,black)
  B(-.532,0,.445,.029,.506,.135,black)
  for(let j=-3;j<=3;j++){
   B(.285+j*.049,.084,.582,.006,.19,.006,P)
   B(-.549,j*.071,.445,.006,.007,.136,P)
  }
 }
 if(camera&&detailed)mobility.navPair()
 else if(camera){
  B(.531,0,.45,.034,.202,.144,cloth)
  for(let s of both)X(.55,.057*s,.451,.026,.019,glass,10)
 }

 // The cargo floor is flush with the equator of the rendered soil pile.
 B(-.25,0,.55,.612,.675,.067,S,.029)
 B(-.25,0,.588,.594,.614,.024,D)
 // Powered discharge roller in the forward lip, clear of the mast.
 if(width){
  B(.079,-.19,.679,.09,.172,.102,S,.014)
  R([.077,-.268,.726],[.077,-.113,.726],.035,D,10)
  for(let y of [-.26,-.12])R([.077,y-.007,.726],[.077,y+.007,.726],.039,gold,10)
 }
 if(detailed)mobility.bedWalls()
 else for(let s of both){
  B(-.25,.302*s,.631,.59,.028,.124,cloth)
  B(-.25,.302*s,.691,.61,.035,.018,O)
  B(-.25+.294*s,0,.631,.010,.576,.124,P)
  B(-.25+.294*s,0,.691,.012,.577,.018,S)
  B(-.55,.183*s,.62,.028,.05,.109,D)
  for(let j=-1;j<=1;j++)B(-.25+j*.221,.318*s,.627,.029,.018,.112,S)
 }

 // Pan mast and stereo pair. Keep the whole head clear of the scoop's swept width.
 C(.231,.293,.6,.052,.071,S,12)
 C(.231,.293,.829,.027,.419,cloth,10)
 C(.231,.293,1.026,.048,.078,D,12)
 C(.231,.293,1.061,.052,.022,O,12)
 R([.185,.293,.567],[.185,.293,1.078],.009,Z,6)
 // A sealed deck connector feeds both leads through the standoff to
 // the mast collar. The signal lead shares three clips with the power loom.
 B(.429,.266,.576,.035,.036,.023,D,.004,.002)
 for(let s of both){
  const elbow=[.389,.266+s*.006,.599],wire=s<0?K:Z
  R([.416,.266+s*.006,.579],elbow,.004,wire,6)
  R(elbow,[.268,.277+s*.006,.599],.004,wire,6)
 }
 B(.333,.271,.584,.014,.033,.04,S,.003,.001)
 R([.194,.305,.603],[.194,.305,1.073],.004,K,6)
 for(let z of [.68,.818,.963])B(.201,.298,z,.053,.038,.009,P,.003,.001)
 B(.243,.35,1.124,.147,.272,.116,cloth,.018,.009)
 B(.317,.35,1.124,.015,.264,.096,black)
 if(camera)for(let s of both){
  let y=.35+s*.086
  if(detailed){mobility.stereo(y);continue}
  X(.337,y,1.125,.042,.033,gold,12)
  X(.36,y,1.125,.035,.027,D,12)
  // Retaining ring and convex coated glass seated on the lens barrel.
  along([.3735,y,1.125],[.379,y,1.125],()=>{
   lathe([[0,.031],[.003,.031],[.003,.026],[0,.026]],K,12)
   lathe([[0,.026],[.003,.02],[.005,.01],[.0055,0]],glass,12)
  })
 }
 B(.292,.35,1.184,.161,.275,.011,P)
 C(.204,.268,1.171,.007,.239,P,6)
 C(.204,.268,1.287,.013,.03,U,8)

 // Shallow dish, gimbal and a three-strut feed on the outboard rear corner.
 if(!relay)return
 if(detailed)return mobility.dish()
 B(-.41,.363,.579,.083,.085,.126,D)
 C(-.41,.38,.789,.019,.321,P,8)
 C(-.41,.38,.942,.035,.045,D,10)
 tilt([-.41,.38,.968],-.7,()=>group([0,0,0],0,()=>{
  C(0,0,0,.047,.066,gold,12)
  lathe([[.052,.153],[.026,.109],[.008,.062],[.003,.034]],cloth,18)
  lathe([[.043,.153],[.052,.153]],S,18)
  for(let j=0;j<3;j++)group([0,0,0],j*2*pi/3,()=>R([.143,0,.044],[0,0,.183],.005,S,5))
  C(0,0,.183,.021,.05,gold,8)
 },.8))
}
export function tire(){
 if(detailed)return mobility.wheel()
 // Open spoked drum. The grouser tips and the two rim faces define D and b.
 lathe([[-.069,.148],[.069,.148]],S,18)
 lathe([[.072,.128],[-.072,.128]],D,18)
 for(let s of both){
  lathe([[s*.069,.148],[s*.072,.146],[s*.072,.128]],W,18,0,s*2*pi)
  C(0,0,s*.053,.057,.013,D,12)
  C(0,0,s*.064,.037,.012,A,8)
 }
 C(0,0,0,.049,.099,P,12)
 const edge=Math.sqrt(.16**2-.009**2)
 for(let j=0;j<18;j++)group([0,0,0],j*pi/9,()=>{
  B(edge-.008,0,0,.016,.018,.144,P)
  if(!(j%3))B(.087,0,0,.09,.017,.039,W)
 })
}
export function loadHeap(){
 const profile=[[0,.268],[.076,.26],[.115,.218],[.159,.154],[.201,.068],[.216,0]]
 if(!detailed)return lathe(profile,S,18)
 // Inscribe a granular surface in the old 18-sided heap. Keep the
 // edge on the bin floor and meet the cap at the last ring.
 const rows=[]
 for(let k=1;k<profile.length;k++)for(let i=0;i<5;i++){
  const [z,r]=mix(profile[k-1],profile[k],i/5)
  const row=[]
  for(let j=0;j<72;j++){
   const a=j*pi/36,x=r*.984*Math.cos(a),y=r*.984*Math.sin(a)
   const basin=.5+.25*Math.sin(x*31+y*23)+.25*Math.cos(47*y-11*x)
   const lumps=.5+.5*Math.sin(193*x+97*y+5*Math.cos(87*y))
   const dz=Math.min(z,Math.max(0,r-.0136),.011*basin+.006*lumps)
   row.push([x,y,z-dz])
  }
  row.push(row[0])
  rows.push(row)
 }
 sheet(rows,S)
 lathe([[.213,.0136*.984],[.216,0]],S,72)
}
export function cargo(){
 if(detailed)return fittings.container()
 B(0,0,.132,.425,.387,.258,Z,.034,.014)
 for(let s of both){
  B(0,s*.183,.135,.469,.066,.292,W,.018,.014);B(s*.135,0,.138,.051,.473,.292,D,.014)
  B(0,s*.225,.134,.176,.014,.049,Y)
 }
 B(0,0,.273,.155,.148,.05,A,.021)
}
export {grasp} from './sim.mjs'
// The cassette sits beyond the north rail. Short hooks under the running
// surface carry the reaction from the two reelable edge booms.
function cassette(){
 for(const s of both){
  B(.36*s,-.042,-.058,.093,.16,.039,S,.011)
  B(.36*s,.008,.035,.093,.063,.209,P,.011)
  B(.436*s,0,.145,.068,.14,.154,W,.015,.009)
  X(.473*s,0,.141,.047,.027,O,12)
  X(.491*s,0,.141,.024,.009,D,10)
 }
 B(0,0,.072,.84,.062,.062,D)
 X(0,0,.141,.058,.801,'194388',24)
 for(const x of [-.38,0,.38])X(x,0,.141,.059,.022,'edb84d',16)
}
// Fixed cell spacing. The leading bar pulls the sheet out along local +Y.
export function blanket(){
 if(detailed)return fittings.rollCells()
 B(0,1.5,.191,.8,3,.008,'17202c')
 for(let i=0;i<20;i++)for(const s of both)
  B(s*.2,(i+.5)*.15,.198,.389,.142,.005,i%3?'265098':'194388')
 for(const s of both){
  B(s*.411,1.5,.185,.026,3,.027,'edb84d')
  B(s*.21,1.5,.202,.005,3,.002,P)
 }
 B(0,1.5,.201,.008,3,.002,Z)
}
export function drawbar(){
 B(0,0,.194,.86,.047,.042,W,.008)
 for(const s of both){
  B(s*.409,0,.19,.084,.071,.067,O,.013)
  pin(s*.409,0,.224,.016)
 }
}
export function mirrorMast(){
 for(let i=0;i<3;i++){
  const z=.22+i*.53,r=.094-.022*i
  C(0,0,z+.265,r,.53,i%2?W:P,12)
  C(0,0,z+.494,r+.009,.056,i===2?D:O,12)
 }
 C(0,0,1.831,.074,.106,S,12)
 X(0,0,1.858,.074,.18,'edb84d',12)
}
export function reflector(){
 // Nine spans of aluminised film, tensioned across a folding truss.
 B(0,0,-.021,2,2,.027,S)
 for(const s of both){
  B(0,s*.996,-.015,2.04,.035,.052,'edb84d')
  B(s*.996,0,-.015,.035,2,.052,'edb84d')
  for(const t of both){
   R([0,0,-.134],[s*.941,t*.941,-.035],.023,P,8)
   B(s*.976,t*.976,.007,.084,.084,.025,O,.01)
  }
 }
 C(0,0,-.09,.115,.113,D,12)
 // The exposed film is at local Z = 0, as used in mirrorBeam.
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++)
  B(i*2/3,j*2/3,-.004,.652,.652,.008,(i+j)%2?'dae9f1':'cee3ec',.012)
}
function heatBlock(){
 // Integral sintered feet, layered shell and a square 0.04 m² dark absorber.
 for(const s of both)for(const t of both)B(s*.28,t*.405,.058,.132,.113,.094,'595451',.017)
 B(0,0,.123,.706,.883,.053,'66615b',.036,.009)
 B(0,0,.218,.6,.6,.14,'3f3b39',.035,.014)
 for(let i=0;i<3;i++)B(0,0,.174+i*.044,.62,.62,.027,'80796d',.035,.006)
 for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>{
  B(.1,.2,.29,.391,.192,.011,'aaa498',.013)
  B(0,.109,.297,.219,.018,.01,'79513a')
  B(.222,.24,.297,.082,.035,.009,'655c51',.006)
 })
 B(0,0,.291,.2,.2,.006,'272627')
}
export function plant(k){
 if(localPlants.includes(k))return localPlant(k)
 if(k==='film')return cassette()
 if(k==='block')return heatBlock()
 if(k==='insulation'){
  // Quilted blankets retained on a carrier, with the lift bar on top.
  B(0,0,.019,.916,.916,.026,'958676',.035)
  for(let i=-3;i<=3;i++)B(.13*i,0,.121,.131,.943,.19,i%2?'d8b886':'e4c89a',.038,.023)
  for(const s of both){
   B(0,s*.427,.223,.933,.035,.018,S,.006)
   B(0,s*.074,.243,.062,.026,.073,P,.006)
   for(let j=1;j<=2;j++){
    const y=s*.177*j
    B(0,y,.218,.94,.028,.009,O)
    for(const a of both)B(.464*a,y,.124,.012,.028,.204,O)
   }
  }
  B(0,0,.281,.067,.18,.026,P,.007)
  return
 }
 B(0,0,.071,.925,.92,.14,S,.085,.024);B(0,0,.155,.85,.85,.04,D,.05)
 for(let s of both)for(let a of both){pin(s*.385,a*.378,.148);B(s*.412,a*.243,.127,.046,.128,.043,A)}
 if(k==='pv'||k==='reflector'){
  // The mast and stack of rigid panes ride in the carrier, then open.
  C(0,0,.201,.224,.093,'989491',32,.008)
  C(0,0,.248,.19,.023,'e8aa42',32,.005)
  for(const s of both){
   B(.39*s,0,.212,.088,.265,.064,'bdc4c8',.016,.007)
   B(.39*s,0,.237,.093,.055,.013,O)
   B(.26*s,-.341,.215,.217,.126,.08,'f2f0e6',.009)
   for(let i=0;i<3;i++)C(.26*s,-.341,.248+i*.013,.039,.008,'b4a79a',12)
   R([.26*s,-.341,.28],[.081*s,-.108,.24],.005,'377c94',8)
  }
  if(k==='pv')for(let j=-2;j<=2;j++)X(.061*j,.332,.235,.06,.061,'989491',16)
 }else if(k==='solar'){
  // Mast and two-axis drive. The 6 m² wing is a separate mesh so it can track the Sun.
  C(0,0,.3,.12,.28,S,12);C(0,0,1.02,.045,1.72,P,10);C(0,0,1.86,.085,.16,D,10)
 }else if(k==='mirror'){
  // Azimuth bearing and collars of the telescopic mast.
  C(0,0,.198,.212,.045,'edb84d',16)
  C(0,0,.218,.183,.013,S,16)
  for(const s of both)B(.32*s,0,.207,.13,.633,.079,W,.018,.008)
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
 }else if(k==='reactor'){
  C(0,0,.428,.331,.454,W,16);C(0,0,.371,.346,.135,F,16)
  C(0,0,.666,.343,.048,D,16);C(0,0,.72,.236,.071,P,16)
  for(let s of both)C(.355*s,.313,.391,.075,.464,Z,12)
 }else equipmentBank(k)
}
export function equipmentBank(k){
 for(let i=-1;i<=1;i++){
  B(i*.273,0,.428,.228,.679,.531,P,.034,.016)
  for(let j=-2;j<=2;j++)B(i*.273,-.34,.425+j*.084,.184,.04,.026,k==='battery'?Y:U)
  vent(i*.273,0,.703,.185,.56,5)
 }
}
export function nose(s){
 // Tangent ogive, with a rounded cap, an inner liner and a return at the rim.
 const base=NOSE_BASE,length=NOSE_LENGTH
 const stations=Array.from({length:13},(_,i)=>{
  const x=length*i/12
  return [base+x,noseRadius(x)]
 })
 stations[12]=[base+length-.01,.022]
 for(let i=0;i<12;i++){
  const c=i===0?D:i===1?'edb84d':i===10?O:i===11?S:'f3f1e8'
  barrel(stations.slice(i,i+2),c,0,s*pi,22)
 }
 barrel([stations[12],[base+length,0]],D,0,s*pi,22)
 const liner=stations.slice(0,12).map(([x,r])=>[x,r-.03])
 barrel([[base+length-.036,0],...liner.reverse()],P,0,s*pi,22)
 // Hoop ribs and stringers follow the same tapered liner.
 for(let i of [0,3,6,9]){
  const [x,r]=stations[i]
  barrel([[x,r-.029],[x,r-.088],[x+.046,r-.088],[x+.046,r-.03]],S,0,s*pi,22)
 }
 for(let j of [4,8,11,14,18]){
  const a=s*j*pi/22
  const at=([x,r])=>[x,(r-.048)*Math.sin(a),(r-.048)*Math.cos(a)]
  for(let i=1;i<12;i++)R(at(stations[i-1]),at(stations[i]),.022,j===11?Z:W,6)
 }
 // Stiffened split edges run back to the longitudinal hinge.
 for(let i=1;i<stations.length;i++){
  const edge=([x,r],k)=>[x,s*.017,k*(r-.016)]
  for(let k of both)R(edge(stations[i-1],k),edge(stations[i],k),.016,S,5)
 }
}
export function wingLeaf(){
 if(detailed)return fittings.trackingArray(true)
 wing()
}
export function wing(){
 if(detailed)return fittings.trackingArray()
 // 3 m × 2 m of cells, normal +Z, centred on the drive axis.
 B(0,0,-.03,3.02,.06,.05,P);B(0,0,-.012,3,2,.016,W)
 for(let i=-7;i<=7;i++)for(let j=-4;j<=4;j++)B(i*.196,j*.216,.002,.186,.206,.012,(i+j)%3?'194388':'265098')
 for(let x of [-1.48,0,1.48])B(x,0,-.03,.03,2,.04,S)
}

export function maintenanceCartridge(){
 B(0,0,-.08,.29,.18,.15,'586574',.024,.012)
 for(const x of [-.093,.093])B(x,0,-.08,.03,.19,.158,'ffa128')
 B(0,-.096,-.08,.098,.009,.061,'f3f1e8')
}
