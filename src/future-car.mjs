// Open four-seat tender. +X is forward. The footplates, shoulder rails
// and wheel bearings are all in metres in the same local frame as the eyes.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,tilt,lathe,along,loft,sheet} from './mesh.mjs'
import {both,beam,cable,wheel as tyre,steel,rim,alloy,dark,seal,foil,cloth,safety,white,edge} from './heavy-geometry.mjs'
import {drivingFit,soilSuit,assembleSuit} from './suit-model.mjs'
import {wearer} from './suit-optics.mjs'
import {cabinMirror,fixtureLight} from './future-visor.mjs'
import {carDepth} from './future-car-depth.mjs'
import {MOON,wheel,clamp} from './physics.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {access} from './future-vehicle-visibility.mjs'
import {attachCharts,convexDistances} from './surface-chart.mjs'
import {fascia,headrest,switchgear,upholstery,printKeys} from './future-cabin.mjs'
import {printUV} from './future-polish.mjs'
import {panelStock} from './future-panel-stock.mjs'
import {seatedRig,seatShadow} from './future-rider-rig.mjs'
import {seatRanges} from './future-seat.mjs'
import {indexRiderMotion} from './future-motion.mjs'
import {soilReceiver} from './future-deposit.mjs'

const pi=Math.PI,graphite='242d38',pad='737674',paint=['d4d6d6',white,'e0dfdb']
const ivory='bdb8ab',copper='9d6233',liner='705239',web='74746f',strap='565754',gold='e8aa42'
const cover='656c6c',boss='545957',zinc='727675',grate='55595b',weld='a39f92'
const canvas='c6bfae',binding='414443',bend='bdb8aa'
// These coatings are specific to the unpressurised shuttle. Keep the
// shop's global stock codes and the crew's materials unchanged.
const finishes=new Map()
const key=(r,g,b)=>(Math.round(255*r)<<16)|(Math.round(255*g)<<8)|Math.round(255*b)
const linear=hex=>hex.match(/../g).map(q=>(parseInt(q,16)/255)**2.17)
for(const [hex,id,metal,rough,pigment] of [
 [copper,17,.57,.335],[liner,17,.21,.68],
 [cover,18,.89,.41],[boss,18,.82,.54],
 [web,19,0,.85],[strap,19,0,.8],[binding,19,0,.82],[pad,10,0,.77],[canvas,10,0,.78],
 [ivory,21,.08,.49],[bend,21,.08,.49],[zinc,22,.78,.53],[grate,23,.72,.6],[weld,23,.36,.59],
 [fascia,25,1,.52,edge],[headrest,26,0,.77,pad],
 [printKeys[0],6,0,.54,white],[printKeys[1],6,0,.54,white],[printKeys[2],7,0,.64,seal]
]){
 finishes.set(key(...linear(hex)),{hex,id,metal,rough,rgb:pigment&&linear(pigment),row:printKeys.indexOf(hex)})
}
const radius=.55,tread=.4,mass=1500
// Stagger the driver towards the port rail, leaving the fixed rear eye
// a clearer line along the aisle. The steering column stays on the dash.
const floor=[.72,.92],stations=[[.213,.548],[.43,-.485],[-1.09,-.485],[-1.09,.485]]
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
 const lip=[[.185,.279],[.208,.277],[.219,.269],[.229,.248],[.232,.233],[.231,.218]]
 const dome=[[.222,.161],[.225,.154],[.234,.144],[.241,.119],[.243,.09],[.234,.048],[.231,0]]
 if(fine){
  lathe(lip,cover,52)
  lathe([lip.at(-1),[.221,.211],[.218,.202],[.218,.167],dome[0]],boss,52)
  lathe(dome,cover,52)
  lathe([[.228,.244],[.234,.24],[.233,.236],[.231,.235]],boss,52)
  for(let i=0;i<8;i++)group([0,0,0],i*pi/4,()=>{
   C(.188,0,.22,.016,.005,boss,10)
   C(.188,0,.225,.011,.009,dark,6,.001)
   C(.188,0,.23,.005,.001,seal,6)
  })
 }else lathe([lip[0],lip[1],lip[2],lip[4],[.218,.205],[.218,.167],dome[2],dome[4],dome[6]],cover,32)
}

// The rolled margin of the guard curves across its width as well as
// around the tyre. Share shading normals on the uninterrupted skin only,
// keeping the folded return, screw heads and inset motor seal sharp.
function roundSkin(g,stock){
 const {position:p,normal:n,color:c}=g.attributes
 const sums=new Map(),corners=[]
 for(let i=0;i<p.count;i+=3){
  const code=finishes.get(key(c.getX(i),c.getY(i),c.getZ(i)))?.hex
  if(!stock.includes(code))continue
  for(let j=i;j<i+3;j++){
   const k=Math.round(p.getX(j)*10000)+65536*(Math.round(p.getY(j)*10000)+65536*Math.round(p.getZ(j)*10000))
   let v=sums.get(k)
   if(!v)sums.set(k,v=new T.Vector3())
   v.x+=n.getX(j);v.y+=n.getY(j);v.z+=n.getZ(j)
   corners.push(j,v)
  }
 }
 for(const v of sums.values())v.normalize()
 for(let j=0;j<corners.length;j+=2){
  const v=corners[j+1]
  n.setXYZ(corners[j],v.x,v.y,v.z)
 }
}

function exposure(g,radius,service,cabin=false){
 const {position:p,finish,dust,color,surf,normal,visibility}=g.attributes
 const labels=[]
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
  const tint=finishes.get(key(color.getX(i),color.getY(i),color.getZ(i)))
  if(tint){
   if(tint.row>=0)labels.push(i,tint.row)
   if(tint.rgb)color.setXYZ(i,...tint.rgb)
   surf.setXY(i,tint.metal,tint.rough)
   finish.setX(i,(finish.getX(i)&~31)|tint.id)
  }
  let deposit,polish
  if(radius){
   const r=Math.hypot(x,y),edge=r/radius
   if(edge>1)p.setXYZ(i,x/edge,y/edge,z)
   if(tint?.id===18){
    const rim=clamp((r-.226)/.052),seal=clamp(1-Math.abs(r-.186)/.04)
    deposit=.087+.68*rim+.34*seal+.18*clamp((.226-z)*80)
    polish=0
   }else{
    finish.setX(i,(finish.getX(i)&~31)|20)
    // Only the narrow chevron crowns scuff against the ground. Fines
    // accumulate in the lower recesses between them. Applying tread
    // wear to the side wire turns the whole tyre into a mirror.
    const radial=(normal.getX(i)*x+normal.getY(i)*y)/Math.max(.001,r)
    const tooth=clamp((edge-.98)*60)*clamp(3*radial)
    const screen=clamp((z-.189)*87)*clamp((.517-r)*70)
    polish=.65*tooth
    const wire=.009+.02*color.getX(i)+tooth*.077
    color.setXYZ(i,wire,wire*.99,wire*.95)
    surf.setXY(i,.69,.79-.33*tooth)
    deposit=(.54+.31*clamp((edge-.816)*9)+.11*clamp(-radial))*(1-.83*tooth)
    deposit+=screen*(.21+.18*clamp((r-.408)*11)-deposit)
   }
  }else{
   const up=Math.max(0,normal.getZ(i)),side=Math.abs(y)
   const low=clamp((1.22-z)*1.9),rear=clamp((-x-1.56)*4)
   const step=clamp((1.04-z)*8)*clamp((side-.82)*10)*clamp((.844-Math.abs(x))*8)
   const spray=clamp(1.34-Math.abs(Math.abs(x)-1.55))*clamp((side-.37)*2.4)
   const grip=clamp((side-.898)*14)*clamp((z-1.19)*8)*clamp((1.865-z)*8)
   const trap=(1-visibility.getY(i))*(.04+.3*low)
   const heel=step*clamp(1-Math.abs(Math.abs(x)-.403)*4.3)
   deposit=.03+(.12+.13*low)*up+trap+low*(.42+.31*spray+.19*rear)+.26*step
   polish=0
   if(tint?.id===17){
    // The forward-turning shoulder throws soil into the inner arch.
    // The clean crown retains its paint. Only the hem and exposed ends
    // take stone chips, especially behind the wheel.
    const end=clamp((1.002-z)*5),hem=clamp((Math.abs(side-1.075)-.197)*28)
    const trailing=Math.sign(x)*1.55>x?1:.65
    deposit=tint.hex===liner?.91:.04+.043*up+.07*hem+.59*end*trailing
    polish=.54*end*trailing+.18*hem
   }else if(tint?.id===21){
    const corner=step*clamp((side-.98)*8)*clamp((Math.abs(Math.abs(x)-.403)-.245)*13)
    polish=.83*grip+.58*corner
   }
   else if(tint?.hex===grate){
    polish=up*(.21+.79*heel)
    deposit*=1-.83*polish
    surf.setXY(i,.72+.24*polish,.62-.37*polish)
   }else if([4,5,9].includes(finish.getX(i)&31))deposit*=.22
  }
  dust.setX(i,clamp(deposit)*service)
  finish.setY(i,Math.round(255*service*clamp(polish)))
  // Only the occupied frame gets the close finish. Reserve the last
  // 32 stock codes, keeping the five substrate bits for the chart,
  // exposure and deposit passes. polishedEdges decodes them at upload.
  if(cabin)finish.setX(i,224|(finish.getX(i)&31))
 }
 dust.needsUpdate=finish.needsUpdate=true
 if(labels.length){
  // Manufacture finalises the convex distances when it unwraps the
  // body. Finish that step before registering the printed faces.
  attachCharts(g)
  convexDistances(g)
  for(let i=0;i<labels.length;i+=2)printUV(g.attributes.edgeDist,labels[i],i/2%6,labels[i+1])
 }
 weatherVertices(g,'heavy',null)
 // Shared weatherVertices caps vertical receivers for settling from
 // above. Wheel spray and boots also reach vertical and underside faces.
 const a=g.attributes.weather
 for(let i=0;i<p.count;i++){
  a.setX(i,dust.getX(i))
  a.setZ(i,finish.getY(i)/255)
 }
}

function guard(x,y,fine){
 const a=.46,arc=pi-2*a
 if(!fine){
  lathe([[-.245,.567],[-.228,.589],[-.174,.606],[0,.614],[.174,.606],[.228,.589],[.245,.567],
   [.221,.576],[.163,.598],[-.163,.598],[-.221,.576],[-.245,.567]],copper,18,a,arc)
  return
 }
 // A crowned, rolled edge. The inward impression has the same depth on
 // both skins, so a nick won't open a hole or expose the inner liner.
 const half=[[0,.614],[.108,.612],[.155,.609],[.181,.605],[.209,.598],[.228,.587],[.24,.576],[.245,.566]]
 const profile=[...half.slice(1).reverse().map(([t,r])=>[-t,r]),...half]
 const n=28
 function strip(t,r,inner=false){
  return Array.from({length:n+1},(_,j)=>{
   const angle=a+arc*j/n
   const du=(angle-(x>0?2.21:.84)-.16*Math.sign(y))/.116,dv=(t+.164*Math.sign(y))/.061
   const square=du*du+dv*dv
   const dent=.0062*(1-.42*square)*Math.exp(-square)
   const R=r-dent-(inner?.006:0)
   return [R*Math.cos(angle),R*Math.sin(angle),inner?t*.981:t]
  })
 }
 const outside=profile.map(([t,r])=>strip(t,r)),inside=profile.map(([t,r])=>strip(t,r,true))
 sheet(outside,copper)
 sheet([...inside].reverse(),liner)
 sheet([inside[0],outside[0]],liner)
 sheet([outside.at(-1),inside.at(-1)],liner)
 sheet([inside.map(row=>row[0]),outside.map(row=>row[0])],liner)
 sheet([outside.map(row=>row[n]),inside.map(row=>row[n])],liner)
 // The ribs follow the same angular samples and impression as the skin.
 // Only their fasteners penetrate the shell.
 for(const d of both){
  const t=.16*d
  sheet([strip(t-.014,.604),strip(t-.009,.592),strip(t+.009,.592),strip(t+.014,.604)],liner)
  for(const direction of both)group([0,0,0],pi/2+direction*.579,()=>{
   R([.58,0,t],[.611,0,t],.013,steel,10)
   R([.61,0,t],[.616,0,t],.009,dark,6)
  })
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
 tilt([x,y,z],pi/2,()=>guard(x,y,fine))
 for(const d of both){
  const h=x+.318*d
  R([h,.548*s,.715],[h,.906*s,1.036],.028,dark)
  R([h,.85*s,1.036],[h,1.262*s,1.036],.017,dark)
 }
}

// The bar passes between the main tape and its turned-back tail.
function buckle(x,y,z,width,drop,k){
 const h=width*.5+.006
 for(const d of both)R([x,y+d*h,z-.024],[x,y+d*h,z+.024],.004,alloy,6)
 for(const t of [-.022,0,.022])R([x,y-h,z+t],[x,y+h,z+t],.004,steel,6)
 const fold=[[.004,.022],[.006,.009],[.004,.004],[-.003,.005],[-.006,0],
  [-.004,-.013],[-.008,-.027],[-.016,-drop*.69],[-.011,-drop]]
 sheet(fold.map(([u,v])=>both.map(d=>[x+u,y+d*width*.5,z+v])),k)
}

// Press a thin quilt into the front of the web. The restraints follow
// its back, clear of the lower edge of the crew's pressure pack.
function cushion(){
 const sections=[[.558,.21],[.572,.75],[.6,1],[.735,.93],[.935,1],[1.024,.7],[1.04,.21]]
 const ribs=[[-.264,0],[-.256,.5],[-.236,.76],[-.113,.95],[0,1],[.113,.95],[.236,.76],[.256,.5],[.264,0]]
 loft(sections.map(([z,b])=>[
  ...ribs.map(([y,c])=>[-.514+.031*b*c,y,z]),
  [-.524,.264,z],[-.524,-.264,z]
 ]),canvas)
}

// Rounded side bolsters. Two tapes hold each pad down against the seat
// tube, pinching the cover under the band and leaving a proud hem.
function bolster(y){
 const rows=[[-.20,.55],[-.189,.87],[-.165,1],[-.143,.86],[-.12,.86],[-.093,1],
  [.019,.97],[.049,.85],[.072,.85],[.097,.93],[.129,.75],[.14,.43]]
 function section(x,r){
  return Array.from({length:10},(_,i)=>{
   const t=.2*pi*i
   return [x,y+.032*r*Math.cos(t),.44+.047*r*Math.sin(t)-.04*(x+.03)]
  })
 }
 loft(rows.map(([x,r])=>section(x,r)),pad)
 for(const i of [3,7])sheet([i,i+1].map(j=>{
  const [x,r]=rows[j],row=section(x,r+.04)
  return [...row,row[0]]
 }),binding)
}

function seat(fine,low){
 // The pressure pack needs an open back. A pair of shoulder hoops,
 // the two side webs and a hip saddle leave the hatch and PLSS clear.
 B(.037,0,.2,.394,.399,.376,zinc,.039)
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
  // Pin the diagonal to the wall of the seat box. Its outboard end
  // terminates at the saddle tube rather than beyond the box face.
  R([-.38,y,.421],[-.106,.23*d,.085],.023,dark)
  R([-.106,.188*d,.085],[-.106,.249*d,.085],.032,steel,10)
  if(!fine){
   B(-.03,y,.439,.342,.053,.087,pad,.025,.014)
   continue
  }
  bolster(y)
  for(const x of [-.106,.187]){
   B(x,.202*d,.194,.056,.033,.347,steel,.007)
   B(x,.195*d,.046,.083,.134,.048,edge,.013,.006)
   const stop=x<0?.249:.219
   R([x,(stop-.003)*d,.085],[x,(stop+.009)*d,.085],.014,alloy,6)
  }
  for(const z of [.55,.82,1.063])B(-.454-.13*(z-.426),y,z,.078,.069,.049,dark,.009,.006)
 }
 R([-.541,-.22,1.144],[-.541,.22,1.144],.028,ivory)
 R([-.525,-.281,.511],[-.525,.281,.511],.03,ivory)
 // Flexible seat backs. Alternate which strip comes forward at each
 // crossing, and cinch the web at the lower cross tube.
 for(let j=-2;j<=2;j++){
  const y=.101*j
  if(fine){
   const rows=Array.from({length:11},(_,i)=>{
    const x=-.525-.013*Math.sin(i*pi/10)+.009*Math.cos(.5*pi*(i-1)+j*pi)
    return [[x,y-.031,.511+i*.0633],[x,y+.031,.511+i*.0633]]
   })
   sheet(rows,web)
   if(Math.abs(j)===2)buckle(-.542,y,.595,.062,.072,web)
  }else B(-.534,y,.817,.009,.063,.619,web)
 }
 for(let j=0;j<5;j++)B(-.528,0,.574+j*.1266,.009,.565,.062,j===0?strap:web)
 if(fine){
  cushion()
  B(-.55,0,1.097,.083,.444,.106,headrest,.028,.018)
  upholstery()
  for(const y of both)R([-.539,.234*y,1.147],[-.525,.234*y,1.059],.02,steel,8)
 }
}

// Position the yoke from the same wrist bearings that pose the gloves.
function gripsFor(rider){
 return both.map(s=>{
  const {matrix}=rider.userData.links.find(q=>q.name==='hand'+s)
  return {s,grip(u){
   const p=new T.Vector3(-s*.044,u,-.084).applyMatrix4(matrix)
   return [p.y,-p.x,p.z]
  }}
 })
}
const clevis=s=>[.583,-.193*s,.664]
function lever({s,grip},fine){
 // The glove is cut around a 50 mm handgrip. A guard under the little
 // finger connects to two swept spokes. Thumb switches face inwards.
 R(grip(-.089),grip(.084),.025,seal,16)
 for(const t of both)R(grip(.068*t),grip(.084*t),.033,t>0?safety:edge,16)
 R(grip(.084),grip(.091),.027,dark,12)
 R(grip(.091),grip(.098),.015,s>0?'de511b':'377c94',12)
 R(grip(-.084),clevis(s),.017,edge)
 if(fine)R(grip(-.081),grip(-.078),.034,safety,14)
}
function controls(grips,fine,driver){
 for(const handle of grips){
  const knee=clevis(handle.s)
  if(!driver||handle.s<0)lever(handle,fine)
  R(knee,[.641,0,.718],.019,alloy)
  R([knee[0]-.018,knee[1],knee[2]],[knee[0]+.021,knee[1],knee[2]],.024,dark)
  if(fine){
   R([knee[0]-.021,knee[1],knee[2]],[knee[0]-.014,knee[1],knee[2]],.012,rim,6)
  }
 }
 along([1.254-stations[0][0],.485-stations[0][1],.584],[.602,0,.746],h=>{
  C(0,0,h*.51,.034,h*.94,dark,12)
  C(0,0,.05,.056,.092,graphite,12,.007)
  C(0,0,h-.046,.054,.066,edge,16,.006)
  C(0,0,h-.011,.043,.017,dark,16)
  C(0,0,h,.019,.011,steel,6)
  if(fine)for(let j=0;j<5;j++)C(0,0,.106+j*.017,.041,.007,seal,14)
 })
}

// A stuffed thermal bag compresses under each real strap. Sample the
// strap and cloth from the same section to avoid floating box corners.
function satchel(x,y,z,depth,width,height,pitch){
 const half=[[0,1],[pitch-.053,.99],[pitch-.02,.935],[pitch+.02,.935],
  [pitch+.049,.99],[width-.036,.95],[width-.009,.86],[width,.63]]
 const rows=[...half.slice(1).reverse().map(([v,r])=>[-v,r]),...half]
 const n=16
 const section=(v,r)=>Array.from({length:n},(_,j)=>{
  const a=2*pi*j/n
  const square=t=>Math.abs(t)<1e-8?0:Math.sign(t)*Math.sqrt(Math.abs(t))
  return [x+depth*r*square(Math.cos(a)),y+v,z-height*r*square(Math.sin(a))]
 })
 loft(rows.map(([v,r])=>section(v,r)),canvas)
 for(const d of both){
  const v=pitch*d
  const tape=both.map(s=>{
   const row=section(v+s*.019,.953)
   return [...row,row[0]]
  })
  sheet(tape,strap)
  buckle(x-depth*.966,y+v,z+.012,.038,.081,strap)
 }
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
 if(fine)satchel(-1.873,-.125,1.766,.191,.294,.113,.177)
 else{
  B(-1.873,-.125,1.766,.375,.585,.221,canvas,.068,.078)
  for(const s of both)B(-1.873,-.125+s*.177,1.766,.387,.039,.237,strap,.012)
 }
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
   for(let j=0;j<6;j++)B(2.068,.411*s,.636+j*.027,.021,.44,.017,j%2?dark:edge)
   for(const d of both)for(const z of [.595,.825,1.151])R([2.056,.366*s+d*.319,z],[2.079,.366*s+d*.319,z],.012,steel,6)
   B(2.059,.365*s,1.198,.025,.682,.042,edge,.009)
   B(2.06,.629*s,1.161,.034,.085,.073,safety,.007)
  }
  // Hinged tool packs and folded blanket behind the seat backs.
  B(-1.872,.369*s,.974,.421,.703,.722,zinc,.043,.013)
  // Keep the handle and reinforcing channels on separate panels. A full
  // height stencil here would otherwise run behind the carrying handle.
  B(-2.084,.369*s,.849,.055,.69,.421,paint[s+1],.022,.012)
  B(-2.084,.369*s,1.18,.057,.69,.217,zinc,.022,.012)
  B(-1.89,.369*s,1.366,.449,.726,.077,white,.03,.017)
  if(fine)satchel(-1.882,.369*s,1.523,.204,.336,.135,.205)
  else B(-1.882,.369*s,1.523,.408,.672,.264,canvas,.081,.05)
  for(const d of both){
   const v=.369*s+.205*d
   if(!fine)B(-1.882,v,1.524,.427,.041,.276,strap,.011,.008)
   B(-2.105,v,1.313,.068,.069,.169,steel,.018)
   if(!fine)continue
   B(-2.131,v,1.296,.033,.037,.095,graphite,.009)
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

function rail(x,d,h,fine){
 const y=1.015*d
 R([x,.733*d,.553],[x,y,.859],.026,ivory)
 R([x,y,.834],[x,y,h-(fine?.051:0)],.026,ivory)
 R([x,y,h-.321],[x,y,h-.09],.029,binding)
 if(fine){
  // Mandrel bend joining the two legs, with a welded collar at each
  // saddle. The split bands secure the replaceable woven grip.
  const radius=.051
  sheet(Array.from({length:9},(_,j)=>Array.from({length:13},(_,i)=>{
   const a=pi*j/8,b=pi*i/6,r=radius+.026*d*Math.sin(b)
   return [x+.026*Math.cos(b),d*(.964+r*Math.cos(a)),h-radius+r*Math.sin(a)]
  })),bend)
  group([x,y,0],0,()=>{
   C(0,0,.868,.036,.043,dark,12)
   for(const z of [.844,.892])lathe([[z-.006,.026],[z,.033],[z+.004,.032],[z+.007,.026]],weld,12)
   R([0,.033*d,.868],[0,.041*d,.868],.008,steel,6)
   for(const z of [h-.32,h-.09])C(0,0,z,.032,.012,steel,12)
  })
 }else R([x,y,h],[x,.913*d,h],.026,ivory)
 R([x,.913*d,h-(fine?.051:0)],[x,.904*d,1.149],fine?.026:.022,ivory)
 R([x,.904*d,1.149],[x,.734*d,.641],.022,ivory)
}

function body(spec,grips,fine,holds,driver){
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
    // The broad roots key into the step. Only the narrow, exposed
    // ridges are worn smooth by a boot.
    for(let k=-5;k<=5;k++){
     const a=u+.051*k
     loft([[.011,-.009],[.005,.002],[.003,.004]].map(([w,t])=>[
      [a-w,v-.101,z+t],[a+w,v-.101,z+t],[a+w,v+.101,z+t],[a-w,v+.101,z+t]
     ]),grate)
    }
   }
   if(fine){
    for(let i=-3;i<=3;i++){
     const a=.435*s+.109*i
     B(a,.47*d,h,.104,.919,.011,zinc,.004)
     for(const t of both)C(a,.47*d+t*.397,h+.005,.011,.009,dark,6)
    }
    for(const i of [1,2,3])R([.152*s,y,.441+i*.029],[1.317*s,y,.441+i*.029],.012,i===2?rim:seal,8)
   }
  }
  // Uprights at the edge of each access gap. The rails stop at the
  // seat instead of crossing the path from the steps to the footwell.
  for(const [x,h] of [[-.869,1.813],[.023,1.632],[.825,1.589]]){
   rail(x,d,h,fine)
  }
 }
 spec.seats.forEach(([x,y,z],i)=>group([x-drivingFit.eye[0],y,z-drivingFit.eye[1]],0,()=>{
  if(i===2)B(0,0,-.135,.43,.43,.27,edge,.022)
  seat(fine,i===2)
  if(!i)controls(grips,fine,driver)
  // The aft passenger steadies both hands on the ends of the saddle
  // rails. The support meets the grip below the little finger.
  if(i===3&&holds)for(const {s,grip} of holds){
   R([.276,-.288*s,.37],grip(-.084),.018,alloy,8)
   R(grip(-.089),grip(.084),.025,seal,16)
  }
 }))
 // Central backbone for the steering drive and instrument binnacle.
 B(1.183,0,1.052,.089,1.528,.51,fascia,.027)
 if(fine)switchgear()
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

// The wheel links use packed Float32 triples. A separate numeric loop
// avoids boxing each component on both moving vehicles at headset rate.
function poseLinks(points,position,normal,base,n0,x,y,a,dh){
 const s=Math.sin(a),c=Math.cos(a)-1
 for(let k=0;k<points.length;k+=2){
  const i=3*points[k],w=points[k+1]
  const u=base[i]-x,v=base[i+1]-y
  position[i]=base[i]+w*(c*u-s*v)
  position[i+1]=base[i+1]+w*(s*u+c*v)
  position[i+2]=base[i+2]+w*dh
  normal[i]=n0[i]+w*(c*n0[i]-s*n0[i+1])
  normal[i+1]=n0[i+1]+w*(s*n0[i]+c*n0[i+1])
 }
}

let handles,handrails
export function car(...args){
 const parts=buildCar(...args)
 let step
 do step=parts.next();while(!step.done)
 return step.value
}
function* buildCar(spec,kit,driver=true,fine=driver,passenger=driver&&fine,lead=false,ride=null){
 const root=new T.Group()
 const riders=[]
 const near=ride?ride.rideCrew:fine,gear=fine&&!ride
 const cut={far:!driver||!near,farLegs:!driver||!near||!!ride}
 const pilot=driver||!handles?yield* assembleSuit({driving:true,...cut}):null
 handles??=gripsFor(pilot)
 if(driver){
  if(near)pilot.children[0].material.userData.optical.self.value=wearer(pilot)
  const [x,y,z]=spec.seats[0]
  pilot.position.set(x-drivingFit.eye[0],y,z-drivingFit.eye[1])
  pilot.rotation.z=-pi/2
  if(near)pilot.children[0].material.userData.cabMatrix=root.matrixWorld
  soilSuit(pilot,.18)
  riders.push([pilot,.39])
  root.add(pilot)
  yield
 }
 if(passenger){
  // Leave the right rear seat clear for the eye tracked by the headset.
  const guest=yield* assembleSuit({riding:true,...cut,person:2})
  handrails??=gripsFor(guest)
  if(near)guest.children[0].material.userData.optical.self.value=wearer(guest)
  const [x,y,z]=spec.seats[3]
  guest.position.set(x-drivingFit.eye[0],y,z-drivingFit.eye[1])
  guest.rotation.z=-pi/2
  if(near)guest.children[0].material.userData.cabMatrix=root.matrixWorld
  soilSuit(guest,.12)
  guest.name='passenger'
  riders.push([guest,1])
  root.add(guest)
  yield
 }
 const frame=kit.mesh(()=>body(spec,handles,fine,passenger&&handrails,driver),fine)
 yield
 if(fine)roundSkin(frame.geometry,[canvas,bend,pad,headrest])
 access(frame.geometry,'car','body',stations)
 yield
 const service=driver?.95:.68
 exposure(frame.geometry,0,service,driver&&fine&&!lead)
 if(driver)convexDistances(frame.geometry)
 if(lead){
  // The chart cache also holds a weak reference to the first full
  // chassis. Keep it clean if the lead car is inspected first.
  const stock=frame.geometry
  if(stock.attributes.chart){
   frame.geometry=new T.BufferGeometry()
   frame.geometry.attributes={...stock.attributes,edgeDist:stock.attributes.edgeDist.clone()}
   frame.geometry.userData=stock.userData
  }
  panelStock(frame.geometry,'tool')
 }
 root.add(frame)
 yield
 // Keep the original geometry and coating in carriage coordinates.
 // The right-hand link turns about its clevis, the column stays fixed.
 let stick
 if(driver){
  const seat=[...stations[0],floor[0]]
  stick=kit.mesh(()=>group(seat,0,()=>lever(handles[1],fine)),fine)
  access(stick.geometry,'car','lever',stations)
  exposure(stick.geometry,0,service)
  stick.name='steering lever'
  stick.userData.cabSpoke=new T.Vector3(...handles[1].grip(-.084)).sub(new T.Vector3(...clevis(1)))
  stick.position.set(...clevis(1)).add(new T.Vector3(...seat))
  stick.geometry.translate(-stick.position.x,-stick.position.y,-stick.position.z)
  frame.add(stick)
 }
 const pose=[]
 for(const [rider] of riders){
  pose.push(seatedRig(rider,pose.length===0?stick:null))
  yield
 }
 // Only the outboard bearings and guards move the full wheel travel.
 // Leave the inboard pivots on the sprung frame. The short damper rods
 // and lower links interpolate between their actual attachment points.
 const links=kit.mesh(()=>{for(const a of spec.wheels)suspension(...a,gear)},gear)
 if(gear)roundSkin(links.geometry,[copper])
 access(links.geometry,'car','links',stations)
 exposure(links.geometry,0,service)
 if(driver)convexDistances(links.geometry)
 const rack=driver&&soilReceiver(frame.geometry,false)
 const guards=driver&&soilReceiver(links.geometry,true)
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
 yield
 const wheel=kit.mesh(()=>runningGear(spec,gear),gear)
 if(gear)roundSkin(wheel.geometry,[cover])
 access(wheel.geometry,'car','wheel',stations)
 exposure(wheel.geometry,spec.radius,service)
 const hubs=spec.wheels.map(([x,y,z])=>{
  const fork=new T.Group(),spin=wheel.clone()
  fork.position.set(x,y,z)
  spin.userData.rollingRadius=spec.radius
  spin.rotation.order='YXZ'
  spin.rotation.x=-Math.sign(y)*pi/2
  fork.add(spin)
  root.add(fork)
  return {fork,spin,x,y,z,travel:0,steer:0}
 })
 const moving=[...riders.map(([rider])=>rider),...hubs.map(h=>h.spin)]
 if(stick)moving.push(stick)
 return {root,moving,cabin:driver&&passenger?cabinMirror(riders):undefined,roll(metres,steer=0,p){
  const attitude=lean(p)
  if(driver&&p){
   const distance=kit.terrain?.userData.arrivals?.update(metres,p)
   if(distance!=null){rack(distance);guards(distance)}
  }
  for(const [i,[rider,factor]] of riders.entries()){
   rider.rotation.set(attitude.roll*factor,-attitude.pitch*factor,-pi/2,'YXZ')
   pose[i](p?.crew?.[i])
  }
  let dirty=false
  for(const [idx,h] of hubs.entries()){
   const {fork,spin,x,y,z}=h
   const q=p?.wheels?.[idx],dh=q?.travel||0,a=q?.steering??(x>0?steer:0)
   spin.rotation.y=(metres+(q?.offset??0))/spec.radius
   if(h.steer===a&&h.travel===dh)continue
   h.travel=dh;h.steer=a;dirty=true
   fork.rotation.z=a
   fork.position.z=z+dh
   poseLinks(flex[idx],position.array,normal.array,base,n0,x,y,a,dh)
  }
  if(dirty)position.needsUpdate=normal.needsUpdate=true
 }}
}

// The headset builds its own cut in the visit queue. Desktop close-ups
// retain their full running gear, optics and motion index.
export function tourCar(spec,kit,lead=false){
 const root=new T.Group(),light=car(spec,kit,true,false,true,lead)
 root.add(light.root)
 if(!lead)carDepth(root,light.root,true)
 let full,seat,active
 function closeUp(close=car(spec,kit,true,true,true,lead),ride=null){
  close.root.userData.skipVisit=!ride
  if(!lead)carDepth(root,close.root,!!ride)
  close.root.traverse(o=>{
   fixtureLight(o)
   if(o.material?.userData?.optical)kit.install?.(o.material)
  })
  root.add(close.root)
  // Use the smaller cut of the same seated pose in both shadow maps.
  // Only the depth pass needs the outline, the eye still gets every
  // layer of the garment. Share positions with the distant version.
  const bounds=[]
  for(const name of ['EVA','passenger']){
   if(ride&&!ride.rideCrew)continue
   const rider=close.root.getObjectByName(name),suit=rider.children[0]
   const source=light.root.getObjectByName(name).children[0].geometry
   seatShadow(suit,source)
   // Build the motion index with the initial cabin, never when a
   // different tender first approaches the detailed range on the road.
   if(ride)bounds.push(seatRanges(rider,spec.seats[2],source))
   else if(!lead)indexRiderMotion(suit.geometry)
  }
  if(bounds.length){
   const roll=close.roll
   close.roll=(...args)=>{roll(...args);for(const update of bounds)update()}
  }
  return close
 }
 function* seatParts(g){
  if(!seat&&!lead&&g.tourVR&&(g.rideCab||g.rideCrew)){
   const close=yield* buildCar(spec,kit,true,g.rideCab,true,lead,g)
   yield
   // Keep the entire car private until complete. Register lights,
   // attach it and cache the result without an interruption between.
   seat=closeUp(close,g)
  }
  if(seat)seat.root.userData.skipVisit=!(g.rideCab||g.rideCrew)
 }
 function prepareSeat(g){for(const _ of seatParts(g)){}}
 function select(g,eye,lod=1){
  const d=eye.distanceTo(root.position)*lod
  if(g.tourVR)active=seat&&(g.rideCab||g.rideCrew)&&d<(active===seat?13:11)?seat:light
  else active=g.density>=2&&d<(full&&active===full?13:11)?full??=closeUp():light
  light.root.visible=active===light
  if(seat)seat.root.visible=active===seat
  if(full)full.root.visible=active===full
  // The lead vehicle can be inspected from a fixed camera of its own.
  // Retain its original distant silhouette everywhere along the route.
  root.visible=lead||d<480
 }
 return {root,select,prepareSeat,seatParts,get moving(){return active.moving},
  roll:(...args)=>active.roll(...args),cabin:(...args)=>active.cabin(...args)}
}
