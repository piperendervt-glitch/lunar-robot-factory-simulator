// Open four-seat tender. +X is forward. The footplates, shoulder rails
// and wheel bearings are all in metres in the same local frame as the eyes.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,lathe,along,loft,sheet} from './mesh.mjs'
import {both,beam,cable,wheel as tyre,steel,rim,alloy,dark,seal,foil,cloth,safety,white,edge} from './heavy-geometry.mjs'
import {drivingFit,soilSuit,suitModel} from './suit-model.mjs'
import {wearer} from './suit-optics.mjs'
import {cabinMirror,fixtureLight} from './future-visor.mjs'
import {MOON,wheel,clamp} from './physics.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {access} from './future-vehicle-visibility.mjs'

const pi=Math.PI,graphite='242d38',pad='615746',paint=['d4d6d6',white,'e0dfdb']
const ivory='f0d8a4',amber='c16a32',resin='d48142',web='c49b60',strap='7d4b2b',gold='e8aa42'
// These coatings are specific to the unpressurised shuttle. Keep the
// shop's global stock codes and the crew's materials unchanged.
const finishes=new Map()
const key=(r,g,b)=>(Math.round(255*r)<<16)|(Math.round(255*g)<<8)|Math.round(255*b)
for(const [hex,id,metal,rough] of [
 [ivory,6,.025,.59],[amber,11,.035,.37],[resin,11,.025,.43],
 [web,10,0,.81],[strap,10,0,.73],[pad,10,0,.77]
]){
 const channels=hex.match(/../g).map(q=>(parseInt(q,16)/255)**2.17)
 finishes.set(key(...channels),{id,metal,rough})
}
const radius=.55,tread=.4,mass=1500
const floor=[.72,.92],stations=[[.43,.485], [.43,-.485],[-1.09,-.485],[-1.09,.485]]
const axles=both.flatMap(s=>both.map(d=>[1.55*s,1.075*d,radius]))
const contact=wheel(mass*MOON.g/axles.length,0,2*radius,tread)
export const carSpec={
 length:4.4,width:2.64,height:2.62,radius,tread,mass,sink:contact.z,pressure:mass*MOON.g/(4*tread*contact.L),
 wheels:axles,seats:stations.map(([x,y],i)=>[x+drivingFit.eye[0],y,floor[i>>1]+drivingFit.eye[1]+(i===2?.27:0)])
}
const lean=p=>p?.sway||{roll:0,pitch:0}
export function seatedEye(spec,p,index){
 const [x,y,z]=spec.seats[index]
 if(index!==0&&index!==3)return [x,y,z]
 const [u,w]=drivingFit.eye,{roll,pitch}=lean(p),f=index===0?.39:1
 const c=Math.cos(f*pitch),s=Math.sin(f*pitch),v=w*Math.cos(f*roll)
 return [x-u+u*c-v*s,y-w*Math.sin(f*roll),z-w+u*s+v*c]
}

// Front and rear drives use the shop's common mesh carcass and dished
// spokes, manufactured to half the drum excavator's linear dimensions.
function runningGear(spec,fine){
 group([0,0,0],0,()=>tyre(fine?2:1),spec.radius/1.1)
 // Wind a pair of counter-rotating sets of wire belts over the outer
 // shoulder. The side screen retains grit and protects the exposed
 // spokes. Its openings are real gaps, including in the shadow pass.
 const wires=fine?88:48,steps=fine?6:3
 for(const sign of both)for(let i=0;i<wires;i++){
  sheet(Array.from({length:steps+1},(_,j)=>{
   const t=j/steps,a=2*pi*i/wires+sign*(t*.513+.04*t*t),r=.245+.254*t
   const h=.202+sign*.002+.011*Math.sin(t*pi)
   return both.map(d=>[r*Math.cos(a+d*.011),r*Math.sin(a+d*.011),h])
  }),'1e1e1c')
 }
 for(let i=0;i<5;i++){
  const t=.2+.2*i,h=.207+.011*Math.sin(t*pi),r=.245+.254*t
  lathe([[h,r-.003],[h,r+.003]],'262727',fine?48:28)
 }
 // Polished motor cap. Its turned shoulder protects the drive bolts,
 // leaving the dark woven rim and the ends of the spokes exposed.
 lathe([[.185,.279],[.203,.277],[.215,.268],[.224,.241],[.226,.212],
  [.221,.201],[.221,.167],[.232,.142],[.236,.107],[.237,.044],[.237,0]],'909695',fine?48:32)
 if(fine){
  lathe([[.223,.231],[.229,.227],[.226,.221]],rim,40)
  for(let i=0;i<8;i++)group([0,0,0],i*pi/4,()=>C(.188,0,.224,.009,.011,dark,6))
 }
}

function exposure(g,radius,service){
 const {position:p,finish,dust,color,surf,normal,visibility}=g.attributes
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const tint=finishes.get(key(color.getX(i),color.getY(i),color.getZ(i)))
  if(tint){
   surf.setXY(i,tint.metal,tint.rough)
   finish.setX(i,(finish.getX(i)&~31)|tint.id)
  }
  let deposit,polish
  if(radius){
   const r=Math.hypot(x,y),edge=r/radius
   if(edge>1)p.setXYZ(i,x/edge,y/edge,z)
   const outward=Math.abs(normal.getZ(i))
   const tooth=clamp((edge-.944)*20)*(1-outward)
   const cap=r<.281&&z>.178
   finish.setX(i,(finish.getX(i)&~31)|16)
   if(cap){
    surf.setXY(i,.91,.44)
    deposit=.008;polish=0
   }else{
    // Only the narrow chevron crowns scuff against the ground. Fines
    // accumulate in the lower recesses between them. Applying tread
    // wear to the side wire turns the whole tyre into a mirror.
    polish=.13*tooth
    const wire=.006+.009*color.getX(i)+tooth*.016
    color.setXYZ(i,wire,wire*.99,wire*.95)
    surf.setXY(i,.69,.82)
    deposit=.009+.044*tooth+.227*clamp((edge-.866)*15)*(1-tooth)*(1-outward)
   }
  }else{
   const fender=tint?.id===11
   const inside=fender&&normal.getZ(i)<0
   const spray=clamp(1.32-z)**2*clamp(1.45-Math.abs(Math.abs(x)-1.55))
   const step=clamp((1.14-z)*3)*clamp((Math.abs(y)-.55)*2.2)*clamp((.99-Math.abs(x))*4)
   const grip=clamp(1-Math.abs(z-1.351)*6)*clamp((Math.abs(y)-.951)*16)
   const settled=Math.max(0,normal.getZ(i))*(.036+.045*clamp(1.52-z))
   const trap=(1-visibility.getY(i))*clamp(1.19-z)*.14
   deposit=clamp(settled+trap+.68*spray+.23*step+(inside?.35:0))*(.94+.06*Math.cos(12.7*x+18.4*y-2*z))
   polish=clamp(.93*step+.89*grip)
  }
  dust.setX(i,deposit*service)
  finish.setY(i,Math.round(255*service*polish))
 }
 dust.needsUpdate=finish.needsUpdate=true
 weatherVertices(g,'heavy',null)
 if(radius){
  const a=g.attributes.weather
  for(let i=0;i<p.count;i++){
   a.setX(i,dust.getX(i))
   a.setZ(i,finish.getY(i)/255)
  }
 }
}

function suspension(x,y,z,fine){
 const s=Math.sign(y)
 const hub=[x,.839*s,z]
 for(const d of both){
  R([x,.715*s,z+d*.084],[x,.975*s,z+d*.084],.065,dark,10)
  for(const f of both){
   const a=[x+.283*f,.471*s,z+.13*d],b=[hub[0],hub[1],z+.083*d]
   R(a,b,.033,alloy,10)
   if(fine)R([a[0],a[1],a[2]-.05],[a[0],a[1],a[2]+.05],.041,steel,8)
  }
 }
 along([x-.186,.516*s,1.014],[x,.82*s,z-.05],h=>{
  C(0,0,h*.55,.025,h*.9,steel,10)
  C(0,0,h*.3,.052,h*.6,foil,12)
  if(fine)for(let j=1;j<=6;j++)C(0,0,h*.091*j,.061,.016,edge,12)
 })
 // A formed mudguard rolls over each tyre. Two turned lips keep both
 // ends stiff. Gaps below the skirts leave the tread and damper visible.
 const a=.46,arc=pi-2*a
 tilt([x,y,z],pi/2,()=>{
  for(const d of both){
   const t=d*.222
   lathe([[t-.012,.571],[t-.012,.608],[t+.012,.608],[t+.012,.571],[t-.012,.571]],amber,20,a,arc)
  }
  for(let j=0;j<3;j++){
   const r=.593+.002*j
   lathe([[-.224,r],[-.224,r+.012],[.224,r+.012],[.224,r],[-.224,r]],j===1?resin:amber,8,a+j*arc/3,arc/3-.002)
  }
  if(fine)for(let i=0;i<=12;i++)group([0,0,0],a+i*arc/12,()=>{
   if(i%4===0)B(.605,0,0,.019,.024,.467,resin)
   for(const d of both)R([.605,0,d*.192],[.618,0,d*.192],.009,dark,6)
  })
 })
 for(const d of both){
  const h=x+.318*d
  R([h,.548*s,.715],[h,.906*s,1.036],.028,dark)
  R([h,.85*s,1.036],[h,1.32*s,1.036],.019,steel)
 }
}

function seat(fine,low){
 // The pressure pack needs an open back. A pair of shoulder hoops,
 // the two side webs and a hip saddle leave the hatch and PLSS clear.
 B(.037,0,.2,.394,.399,.376,dark,.039)
 B(.049,0,.378,.5,.589,.066,steel,.057,.018)
 loft([[-.203,.464],[-.129,.472],[.041,.456],[.252,.397],[.301,.378]].reverse().map(([x,z])=>
  [[x,-.28,z],[x,.28,z],[x,.274,.355],[x,-.274,.355]]),pad)
 if(low){
  B(-.234,0,.486,.109,.602,.222,pad,.04)
  return
 }
 for(const d of both){
  const y=.288*d
  R([-.454,y,.426],[-.541,y,1.088],.028,ivory)
  R([-.541,y,1.088],[-.541,y*.74,1.144],.028,ivory)
  R([-.455,y,.426],[.276,y,.37],.031,alloy)
  R([-.492,y,.777],[-.086,y,.423],.026,edge)
  R([-.38,y,.421],[-.027,y,.085],.023,dark)
  B(-.03,y,.439,.342,.053,.087,pad,.025,.014)
  if(!fine)continue
  for(const x of [-.106,.187]){
   B(x,.202*d,.194,.056,.033,.347,rim,.007)
   B(x,.195*d,.046,.083,.134,.048,edge,.013,.006)
   C(x,.246*d,.065,.014,.023,steel,6)
  }
  for(const z of [.55,.82,1.063])B(-.454-.13*(z-.426),y,z,.078,.069,.049,dark,.009,.006)
  B(-.037,y,.471,.069,.054,.058,safety,.006)
  B(-.037,y,.497,.045,.032,.013,graphite,.005)
 }
 R([-.541,-.22,1.144],[-.541,.22,1.144],.028,ivory)
 R([-.525,-.281,.511],[-.525,.281,.511],.03,ivory)
 // Flexible seat backs. Alternate which strip comes forward at each
 // crossing, and cinch the web at the lower cross tube.
 for(let j=-2;j<=2;j++){
  const y=.101*j
  if(fine){
   const rows=Array.from({length:11},(_,i)=>{
    const x=-.524-.008*(i/10)+.012*Math.cos(.5*pi*(i-1)+j*pi)
    return [[x,y-.031,.511+i*.0633],[x,y+.031,.511+i*.0633]]
   })
   sheet(rows,web)
   B(-.533,y,.566,.024,.074,.045,alloy,.006)
  }else B(-.534,y,.817,.009,.063,.619,web)
 }
 for(let j=0;j<5;j++)B(-.528,0,.574+j*.1266,.009,.565,.062,j===0?strap:web)
 if(fine){
  B(-.55,0,1.097,.083,.444,.106,pad,.028,.018)
  for(const y of both)R([-.539,.234*y,1.147],[-.525,.234*y,1.059],.02,steel,8)
 }
}

// Position the yoke from the same wrist bearings that pose the gloves.
function controls(grips,fine){
 for(const {s,matrix} of grips){
  const grip=u=>{
   const p=new T.Vector3(-s*.044,u,-.084).applyMatrix4(matrix)
   return [p.y,-p.x,p.z]
  }
  // The glove is cut around a 50 mm handgrip. A guard under the little
  // finger connects to two swept spokes. Thumb switches face inwards.
  R(grip(-.089),grip(.084),.025,seal,16)
  for(const t of both)R(grip(.068*t),grip(.084*t),.033,t>0?safety:edge,16)
  R(grip(.084),grip(.091),.027,dark,12)
  R(grip(.091),grip(.098),.015,s>0?'de511b':'377c94',12)
  const shoe=grip(-.084),knee=[.583,-.193*s,.664]
  R(shoe,knee,.017,edge)
  R(knee,[.641,0,.718],.019,alloy)
  R([knee[0]-.018,knee[1],knee[2]],[knee[0]+.021,knee[1],knee[2]],.024,dark)
  if(fine){
   R([knee[0]-.021,knee[1],knee[2]],[knee[0]-.014,knee[1],knee[2]],.012,rim,6)
   R(grip(-.081),grip(-.078),.034,safety,14)
  }
 }
 along([.824,0,.584],[.602,0,.746],h=>{
  C(0,0,h*.51,.034,h*.94,dark,12)
  C(0,0,.05,.056,.092,graphite,12,.007)
  C(0,0,h-.046,.054,.066,edge,16,.006)
  C(0,0,h-.011,.043,.017,dark,16)
  C(0,0,h,.019,.011,steel,6)
  if(fine)for(let j=0;j<5;j++)C(0,0,.106+j*.017,.041,.007,seal,14)
 })
}

function instruments(fine){
 // A mesh relay dish and a separate short-range whip share the radio.
 // Both fit under the airlock lintel, outboard of the rear sightline.
 const pole=[-1.904,.834,2.037],hub=[-1.91,.917,2.105]
 R(pole,hub,.042,dark,10)
 along(hub,[-1.97,1.12,2.179],()=>{
  C(0,0,0,.066,.059,alloy,10)
  const r=.259,depth=.073
  const arc=(radius,w,tint,n)=>lathe([[depth*(radius/r)**2,radius-w],[depth*(radius/r)**2,radius+w]],tint,n)
  arc(r,.008,ivory,32)
  for(let i=1;i<(fine?12:6);i++)arc(r*i/(fine?12:6),.0019,steel,24)
  const ribs=fine?24:12
  for(let i=0;i<ribs;i++)group([0,0,0],i*2*pi/ribs,()=>{
   sheet(Array.from({length:5},(_,j)=>{
    const x=.038+j*(r-.038)/4,z=depth*(x/r)**2
    return [[x,-.0027,z],[x,.0027,z]]
   }),i%3?alloy:ivory)
   if(i%(ribs/3)===0)R([r,0,depth],[0,0,.224],.004,ivory,5)
  })
  C(0,0,.223,.024,.048,gold,10)
  C(0,0,.251,.016,.01,seal,8)
 })
 C(1.387,-.658,1.329,.033,.138,seal,10)
 R([1.387,-.658,1.383],[1.353,-.662,2.394],.006,alloy,6)
 C(1.353,-.662,2.402,.009,.021,safety,8)
 // Laced thermal blanket on the forward power pack. Pressed ripples
 // produce real changes of normal at both close and middle distance.
 const nx=fine?23:9,ny=fine?8:4
 for(const s of both){
  sheet(Array.from({length:ny+1},(_,j)=>Array.from({length:nx+1},(_,i)=>{
   const u=i/nx,v=j/ny
   const fold=.014*Math.sin(31*u+4*v)+.007*Math.cos(56*u-21*v)+.005*Math.sin(137*u+62*v)
   return [1.274+.735*u,s*(.767+.021*Math.sin(pi*v)+fold),.825+.369*v]
  })),gold)
  for(const x of [1.328,1.929]){
   B(x,s*.794,1.015,.036,.019,.407,strap)
   B(x,s*.806,1.157,.048,.013,.041,steel)
  }
  if(fine)for(let i=0;i<12;i++){
   const x=1.332+i*.048
   R([x,.79*s,1.186],[x+.021,.761*s,1.211],.004,cloth,5)
  }
  const line=[[-1.72,.749*s,1.276],[-1.39,.779*s,.871],[-.682,.789*s,.605],[.621,.785*s,.588],[1.266,.759*s,.878]]
  for(let j=0;j<(fine?3:1);j++)cable(line.map(([x,y,z])=>[x,y,z-.024*j]),.011,j===1?strap:seal)
  for(const x of [-.55,.065,.477])B(x,.788*s,.579,.041,.048,.098,ivory,.006)
 }
 // Two sampling tools are retained at both ends on the aft rack.
 B(-1.893,-.766,1.466,.442,.096,.074,ivory,.008)
 for(const d of both){
  const x=-1.892+d*.132
  R([x,-.777,1.475],[x,-.777,1.854],.021,alloy,8)
  R([x,-.777,1.777],[x,-.777,1.873],.029,d===1?strap:seal,8)
  B(x,-.777,1.567,.105,.067,.041,dark)
 }
 B(-1.873,-.125,1.766,.375,.585,.221,cloth,.068,.078)
 for(const s of both)B(-1.873,-.125+s*.177,1.766,.387,.039,.237,strap,.012)
}
function fittings(fine){
 for(const s of both){
  const y=.485*s
  // Paired front battery bays under a canted equipment cover.
  B(1.653,y*.78,.896,.733,.737,.688,dark,.047)
  for(let i=0;i<3;i++){
   const x=1.414+.242*i
   tilt([x,.374*s,1.234],.009*s*(i-1),()=>B(0,0,0,.235,.727,.038,paint[i],.018,.01))
   if(fine){
    for(const d of both)B(x+.091*d,.375*s,1.256,.021,.701,.012,edge,.005)
    for(const d of both)for(const t of both)C(x+.09*t,.372*s+.313*d,1.264,.011,.008,steel,6)
   }
  }
  // Canted brow and splash guard. The two lamp pods have a bright
  // inner reflector, a recessed lens and a dark protective louvre.
  B(2.037,.364*s,.867,.047,.716,.619,ivory,.019,.012)
  B(2.077,.41*s,.993,.089,.471,.22,graphite,.031,.015)
  for(const d of both)along([2.115,.412*s+.11*d,.998],[2.173,.412*s+.11*d,.998],h=>{
   C(0,0,h/2,.085,h,alloy,16,.006)
   C(0,0,h,.07,.012,seal,16)
   C(0,0,h+.006,.059,.009,'f2f0e6',16)
   if(fine)for(let j=-2;j<=2;j++)B(0,j*.022,h+.011,.112,.003,.003,edge)
  })
  if(fine){
   for(let j=0;j<6;j++)B(2.068,.411*s,.636+j*.027,.021,.44,.017,j%2?dark:pad)
   for(const d of both)for(const z of [.595,.825,1.151])R([2.056,.366*s+d*.319,z],[2.079,.366*s+d*.319,z],.012,steel,6)
   B(2.059,.365*s,1.198,.025,.682,.042,edge,.009)
   B(2.06,.629*s,1.161,.034,.085,.073,safety,.007)
  }
  // Hinged tool packs and folded blanket behind the seat backs.
  B(-1.872,.369*s,.974,.421,.703,.722,edge,.043,.013)
  // Keep the handle and reinforcing channels on separate panels. A full
  // height stencil here would otherwise run behind the carrying handle.
  B(-2.084,.369*s,.849,.055,.69,.421,paint[s+1],.022,.012)
  B(-2.084,.369*s,1.18,.057,.69,.217,edge,.022,.012)
  B(-1.89,.369*s,1.366,.449,.726,.077,white,.03,.017)
  B(-1.882,.369*s,1.523,.408,.672,.264,cloth,.081,.05)
  for(const d of both){
   const v=.369*s+.205*d
   B(-1.882,v,1.524,.427,.041,.276,strap,.011,.008)
   B(-2.105,v,1.313,.068,.069,.169,steel,.018)
   if(!fine)continue
   B(-2.131,v,1.296,.033,.037,.095,graphite,.009)
   B(-2.08,v,1.51,.035,.062,.061,alloy,.007)
   for(let j=0;j<3;j++)B(-2.115,v-(.036+.063*j)*d,.849,.018,.022,.283,alloy,.006)
   for(const z of [.695,1.248])R([-2.105,v+.077*d,z],[-2.123,v+.077*d,z],.011,dark,6)
  }
  if(fine){
   R([-2.151,.232*s,1.174],[-2.151,.506*s,1.174],.018,steel)
   for(const v of [.232,.506])R([-2.101,v*s,1.174],[-2.151,v*s,1.174],.018,steel)
  }
 }
 for(const s of both){
  const x=2.158*s
  R([x,-.889,.543],[x,.889,.543],.042,steel)
  for(const d of both){
   R([1.748*s,.585*d,.455],[x,.585*d,.543],.042,alloy)
   R([x,.749*d,.543],[x,.907*d,.543],.042,safety)
  }
 }
 // Optical navigation and the two small receive aerials share a post
 // on the port quarter. It stays clear of the rear passenger's sightline.
 const x=-1.904,y=.834
 R([x,.625,1.221],[x,y,1.221],.056,steel)
 C(x,y,1.815,.037,1.229,alloy)
 for(const z of [1.27,1.609,2.017,2.378])C(x,y,z,.055,.057,dark,10)
 B(x,y,2.478,.209,.233,.179,white,.03,.016)
 R([x+.09,y,2.476],[x+.158,y,2.476],.069,graphite)
 R([x+.154,y,2.476],[x+.167,y,2.476],.048,'112333')
 C(x,y,2.593,.077,.054,rim,16,.012)
 if(fine)cable([[x+.03,y,2.41],[x+.055,y,2.217],[x+.037,y,2.03],[x+.043,y,1.61],[x+.05,y,1.23],[x+.044,.663,1.16]],.012)
}

function body(spec,grips,fine){
 B(0,0,.487,3.988,1.32,.21,dark,.068)
 for(const d of both){
  const y=.717*d
  B(0,y,.557,4.089,.088,.145,ivory,.026,.012)
  for(const s of both){
   const rear=s<0,x=.772*s,h=floor[+rear]
   // Cut back the foot deck in the wheel wells.
   if(d===1){
    B(.431*s,0,h-.051,.855,1.952,.092,ivory,.024)
    B(1.117*s,0,h-.052,.528,1.605,.094,ivory,.022)
   }
   B(x,y,h-.106,.866,.106,.146,dark,.019)
   R([x,y,.511],[x,y,h-.06],.04,rim)
   R([x-.634*s,y,.504],[x,y,h-.06],.026,steel)
   const u=.403*s
   for(let i=0;i<(rear?3:2);i++){
    const z=h*(i+1)/(rear?3:2),v=(1.174-.115*i)*d
    B(u,v,z-.03,.661,.24,.046,ivory,.031,.008)
    for(const t of both)beam([u+.282*t,v,z-.045],[u+.282*t,y,.52],.044,.04,dark)
    if(!fine)continue
    for(let k=-5;k<=5;k++)B(u+.051*k,v,z-.001,.017,.202,.008,steel)
    B(u,v+.105*d,z-.01,.552,.019,.023,safety,.007)
   }
   if(fine){
    for(let i=-3;i<=3;i++){
     const a=.435*s+.109*i
     B(a,.47*d,h,.104,.919,.011,paint[Math.abs(i)%3],.004)
     for(const t of both)C(a,.47*d+t*.397,h+.005,.011,.009,dark,6)
    }
    for(const i of [1,2,3])R([.152*s,y,.441+i*.029],[1.317*s,y,.441+i*.029],.012,i===2?rim:seal,8)
   }
  }
  // Uprights at the edge of each access gap. The rails stop at the
  // seat instead of crossing the path from the steps to the footwell.
  for(const [x,h] of [[-.869,1.813],[.023,1.632],[.825,1.589]]){
   R([x,.733*d,.553],[x,1.015*d,.859],.026,ivory)
   R([x,1.015*d,.834],[x,1.015*d,h],.026,ivory)
   R([x,1.015*d,h-.321],[x,1.015*d,h-.09],.029,strap)
   R([x,1.015*d,h],[x,.913*d,h],.026,ivory)
   R([x,.913*d,h],[x,.904*d,1.149],.022,ivory)
   R([x,.904*d,1.149],[x,.734*d,.641],.022,ivory)
   if(fine)for(const z of [.868,h-.046])C(x,1.015*d,z,.036,.043,dark,10)
  }
 }
 spec.seats.forEach(([x,y,z],i)=>group([x-drivingFit.eye[0],y,z-drivingFit.eye[1]],0,()=>{
  if(i===2)B(0,0,-.135,.43,.43,.27,edge,.022)
  seat(fine,i===2)
  if(!i)controls(grips,fine)
 }))
 // Central backbone for the steering drive and instrument binnacle.
 B(1.183,0,1.052,.089,1.528,.51,edge,.027)
 B(1.186,0,1.277,.198,1.629,.107,graphite,.052,.014)
 for(const s of both){
  R([1.183,.709*s,.77],[1.245,.709*s,1.326],.047,steel)
  B(1.092,.395*s,1.297,.149,.663,.117,paint[s+1],.026,.012)
  if(fine){
   B(1.014,.375*s,1.297,.012,.374,.112,seal)
   for(let i=0;i<6;i++)R([1.006,(.256+.047*i)*s,1.297],[.987,(.256+.047*i)*s,1.297],.013,i===3?safety:edge,8)
  }
 }
 fittings(fine)
 instruments(fine)
}

let handles
export function car(spec,kit,driver=true,fine=driver,passenger=driver&&fine){
 const root=new T.Group()
 const riders=[]
 const pilot=driver||!handles?suitModel({driving:true,far:!driver||!fine}):null
 handles??=both.map(s=>({s,matrix:pilot.userData.links.find(q=>q.name==='hand'+s).matrix}))
 if(driver){
  if(fine)pilot.children[0].material.userData.optical.self.value=wearer(pilot)
  const [x,y,z]=spec.seats[0]
  pilot.position.set(x-drivingFit.eye[0],y,z-drivingFit.eye[1])
  pilot.rotation.z=-pi/2
  soilSuit(pilot,.18)
  riders.push([pilot,.39])
  root.add(pilot)
 }
 if(passenger){
  // Leave the right rear seat clear for the eye tracked by the headset.
  const guest=suitModel({riding:true,far:!fine,person:2})
  if(fine)guest.children[0].material.userData.optical.self.value=wearer(guest)
  const [x,y,z]=spec.seats[3]
  guest.position.set(x-drivingFit.eye[0],y,z-drivingFit.eye[1])
  guest.rotation.z=-pi/2
  soilSuit(guest,.12)
  guest.name='passenger'
  riders.push([guest,1])
  root.add(guest)
 }
 const frame=kit.mesh(()=>body(spec,handles,fine),fine)
 access(frame.geometry,'car','body')
 exposure(frame.geometry,0,driver?.79:.54)
 root.add(frame)
 // Only the outboard bearings and guards move the full wheel travel.
 // Leave the inboard pivots on the sprung frame. The short damper rods
 // and lower links interpolate between their actual attachment points.
 const links=kit.mesh(()=>{for(const a of spec.wheels)suspension(...a,fine)},fine)
 access(links.geometry,'car','links')
 exposure(links.geometry,0,driver?.79:.54)
 root.add(links)
 const {position,normal}=links.geometry.attributes
 const base=position.array.slice(),n0=normal.array.slice()
 const flex=spec.wheels.map(()=>[])
 for(let j=0;j<position.count;j++){
  const x=position.getX(j),y=position.getY(j)
  const k=spec.wheels.findIndex(([a,b])=>Math.sign(a)===Math.sign(x)&&Math.sign(b)===Math.sign(y))
  const weight=clamp((Math.abs(y)-.55)/.27)
  if(weight&&k>=0)flex[k].push(j,weight)
 }
 position.setUsage(T.DynamicDrawUsage)
 normal.setUsage(T.DynamicDrawUsage)
 links.geometry.computeBoundingSphere()
 links.geometry.boundingSphere.radius+=.22
 const wheel=kit.mesh(()=>runningGear(spec,fine),fine)
 access(wheel.geometry,'car','wheel')
 exposure(wheel.geometry,spec.radius,driver?.79:.54)
 const hubs=spec.wheels.map(([x,y,z])=>{
  const fork=new T.Group(),spin=wheel.clone()
  fork.position.set(x,y,z)
  spin.rotation.order='YXZ'
  spin.rotation.x=-Math.sign(y)*pi/2
  fork.add(spin)
  root.add(fork)
  return {fork,spin,x,y,z,travel:0,steer:0}
 })
 return {root,cabin:driver&&passenger?cabinMirror(riders):undefined,roll(metres,steer=0,p){
  const attitude=lean(p)
  for(const [rider,factor] of riders)rider.rotation.set(attitude.roll*factor,-attitude.pitch*factor,-pi/2,'YXZ')
  let dirty=false
  for(const [idx,h] of hubs.entries()){
   const {fork,spin,x,y,z}=h
   const q=p?.wheels?.[idx],dh=q?.travel||0,a=q?.steering??(x>0?steer:0)
   spin.rotation.y=metres/spec.radius
   if(h.steer===a&&h.travel===dh)continue
   h.travel=dh;h.steer=a;dirty=true
   fork.rotation.z=a
   fork.position.z=z+dh
   const points=flex[idx],s=Math.sin(a),c=Math.cos(a)-1
   for(let k=0;k<points.length;k+=2){
    const j=points[k],i=3*j,w=points[k+1]
    const u=base[i]-x,v=base[i+1]-y
    position.setXYZ(j,base[i]+w*(c*u-s*v),base[i+1]+w*(s*u+c*v),base[i+2]+w*dh)
    normal.setXY(j,n0[i]+w*(c*n0[i]-s*n0[i+1]),n0[i+1]+w*(s*n0[i]+c*n0[i+1]))
   }
  }
  if(dirty)position.needsUpdate=normal.needsUpdate=true
 }}
}

// Entering via the headset should never wait for the close-up seams,
// optics and fittings. Both versions use the same seat and axle poses.
export function tourCar(spec,kit){
 const root=new T.Group(),light=car(spec,kit,true,false,true)
 root.add(light.root)
 let full,active
 function closeUp(){
  if(full)return full
  full=car(spec,kit,true,true,true)
  full.root.traverse(fixtureLight)
  root.add(full.root)
  // Use the smaller cut of the same seated pose in both shadow maps.
  // Only the depth pass needs the outline, the eye still gets every
  // layer of the garment. Share positions with the distant version.
  for(const name of ['EVA','passenger']){
   const suit=full.root.getObjectByName(name).children[0]
   const source=light.root.getObjectByName(name).children[0].geometry
   const geometry=new T.BufferGeometry()
   geometry.setAttribute('position',source.attributes.position)
   geometry.setDrawRange(0,0)
   const proxy=new T.Mesh(geometry,new T.MeshBasicMaterial())
   proxy.onBeforeShadow=()=>geometry.setDrawRange(0,Infinity)
   proxy.onAfterShadow=()=>geometry.setDrawRange(0,0)
   suit.castShadow=false
   proxy.castShadow=true
   suit.add(proxy)
  }
  return full
 }
 function select(g,eye){
  const d=eye.distanceTo(root.position)
  active=g.density>=2&&d<(full&&active===full?13:11)?closeUp():light
  light.root.visible=active===light
  if(full)full.root.visible=active===full
  root.visible=d<480
 }
 return {root,select,roll:(...args)=>active.roll(...args),cabin:(...args)=>active.cabin(...args)}
}
