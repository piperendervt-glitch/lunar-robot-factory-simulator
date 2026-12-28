// Work in progress on the four existing demonstration pads. Coordinates
// are local metres. The same patterns go from the rack onto the next jig.
import * as T from 'three'
import {group,tilt,along,box as B,cyl as C,rod as R,sheet} from './mesh.mjs'
import {beam,ring,both,dark,steel,edge,rim,alloy,seal,cable} from './heavy-geometry.mjs'
import {wheel} from './excavator-shapes.mjs'
import {columns} from './heavy-shop-view.mjs'
import {roverBody,tire} from './hardware.mjs'
import {scoopAt} from './assemblies.mjs'
import {rideAt,futureGround} from './future-plan.mjs'
import {EXCAVATOR} from './heavy.mjs'
import {MOON} from './physics.mjs'

const half=Math.PI/2,orange='d27630',primer='ae4324',yellow='eeb643',char='393a3b'
const bay=columns[1]-columns[0]

// Worn lanes on the level pad. Cut down into the powder between the
// raised shoulders. Each row spans the wheel width, not the tyre gauge.
function run(x,y,length,gauge,width,colour,drift){
 const n=Math.ceil(length/.3)
 for(const side of both){
  const rows=Array.from({length:n+1},(_,i)=>{
   const u=i/n,z=.012+.002*Math.sin(i*4.755+side)
   const axis=x+side*gauge+drift*Math.sin(u*3.7)
   const w=width*(.98+.054*Math.sin(i*2.61))
   return [-.67,-.5,-.32,.32,.5,.67].map((a,j)=>
    [axis+a*w,y+u*length,[0,z,.005,.005,z,0][j]])
  })
  for(let i=0;i<n;i++){
   const strip=(a,b,k)=>sheet([rows[i].slice(a,b),rows[i+1].slice(a,b)],k)
   strip(0,3,'73716b');strip(2,4,i%3?colour:'52504a');strip(3,6,'75726b')
  }
 }
}

// Ribbed splice shoe. Two machined slots accept a tie on the line jig.
function shoe(){
 for(const s of both){
  B(0,0,s*.097,.324,.034,.036,orange)
  B(s*.139,0,0,.046,.034,.158,orange)
  for(const t of both)R([s*.139,.017,t*.08],[s*.139,.033,t*.08],.014,steel,6)
 }
 B(0,0,0,.068,.034,.158,orange)
}
function crib(x,y,length,w){
 for(const s of both)B(x+s*length*.39,y,.108,.168,w,.244,dark)
 B(x,y,.277,length,w,.094,'69696a')
 for(const s of both)B(x+s*(length/2-.085),y+w/2+.008,.279,.17,.016,.08,yellow)
}
function plateRack(layers){
 crib(0,0,1.8,1.13)
 for(let j=-1;j<=1;j++)for(let k=0;k<layers;k++)
  group([.417*j,-.04,.341+.05*k],0,()=>tilt([0,0,0],half,shoe))
 for(const s of both)B(.82*s,0,.611,.074,.98,.574,steel)
 B(0,.524,.66,1.582,.064,.67,dark)
 for(let j=-1;j<=1;j++)group([.44*j,.573,.682],0,shoe)
}
export function partsRack(){
 // The open lander, forward footway and its solar farm are untouched.
 run(-1.06,3.12,4.79,.457,.144,'69655e',.17)
 // Face the inspection boards towards the morning Sun. They are
 // north of the deployed lander, clear of its bridge and shadow.
 for(let i=1;i<3;i++)group([-7.59+i*2.16,5.79,0],-.49,()=>plateRack(i+1))
 // Hollow feed stock in sub-metre lengths. The dark recesses are the
 // cut ends of the rectangular tubes, bundled on the two skids.
 crib(2.1,3.98,3.88,1.36)
 for(let k=0;k<4;k++){
  const x=.705+k*.93
  for(let i=-3;i<=3;i++)for(let j=0;j<3;j++){
   const y=3.98+.161*i,z=.39+.132*j
   B(x,y,z,.911,.156,.132,j===2?rim:steel)
   if(k===0||k===3)B(x+(k?.457:-.457),y,z,.003,.145,.121,char)
  }
  B(x,3.98,.731,.086,1.132,.022,seal)
 }
}

// A complete bay is assembled from short lengths, at the heavy-shop
// column pitch. The dark end ears and orange web survive installation.
function truss(){
 for(const s of both){
  B(0,0,s*.382,bay-.12,.192,.108,alloy)
  B(s*(bay/2-.078),0,0,.144,.221,.901,dark)
  B(s*(bay/2-.078),.124,0,.152,.027,.573,yellow)
 }
 for(let i=0;i<8;i++){
  const x=(i-4)*bay/8,z=i%2?.348:-.348
  along([x,0,z],[x+bay/8,0,-z],h=>B(0,0,h/2,.125,.154,h,orange,.044))
 }
}
export function frameLine(){
 run(0,2.33,5.6,.457,.144,'4a4846',.054)
 // A-frame hoist along the take-off edge of the existing line.
 for(const s of both){
  const x=s*5.27
  for(const t of both){
   const foot=x+1.13*t
   B(foot,4.48,.113,.538,1.5,.278,dark)
   for(const u of both)
    along([foot,4.48+u*.58,.225],[x,4.48+u*.14,5.45],h=>B(0,0,h/2,.174,.188,h,primer,.061))
   group([foot-.057*t,5.154,.497],0,shoe)
   B(foot,4.48,.288,.304,1.413,.145,steel)
  }
  B(x,4.48,5.427,.602,.72,.301,dark)
  B(x,4.48,5.661,.32,.372,.167,yellow)
  B(x,5.018,2.49,1.311,.13,.14,steel)
  group([x,5.1,2.49],0,shoe)
 }
 B(0,4.48,5.401,10.01,.222,.272,steel)
 B(0,4.48,5.57,10.01,.374,.066,rim)
 cable([[5.93,0,.16],[6.39,1.2,.048],[6.4,4.48,.048]],.034)
 // Completed panels on the two stools below the transfer lift.
 for(const s of both){
  const x=2.6*s
  crib(x,5.73,4.52,1.21)
  for(let j=-1;j<=1;j++)group([x,5.73+j*.369,.775],0,truss)
 }
}
function beamLift(){
 B(0,0,5.743,.854,.451,.28,orange)
 for(const s of both){
  B(0,s*.282,5.4,.645,.114,.557,dark)
  R([s*.242,.33,5.439],[s*.242,.369,5.439],.103,alloy,10)
  R([s*.191,0,5.01],[s*1.51,0,3.113],.029,steel,6)
  B(s*1.51,0,3.102,.177,.264,.135,primer)
 }
 B(0,0,5.094,.694,.646,.208,yellow)
 group([0,0,2.636],0,truss)
}

// Reduction drive with two brake rotors and a grooved cable drum.
// The same casing, stub shaft and feet are bolted to the bridge.
// Keep the drum, brake flanges and spare rings at one angular pitch.
// The smaller shaft needs half as many segments (1.41 mm chord error).
const drumSides=48,shaftSides=24
function winch(){
 B(0,0,.064,1.864,1.109,.128,dark)
 for(const s of both){
  B(s*.611,0,.389,.164,.793,.527,orange)
  B(s*.611,0,.636,.249,.717,.241,dark)
  R([.507*s,0,.61],[.417*s,0,.61],.456,steel,drumSides)
  R([.801*s,0,.61],[.693*s,0,.61],.354,primer,drumSides)
 }
 R([-.92,0,.61],[.92,0,.61],.165,alloy,shaftSides)
 R([-.417,0,.61],[.417,0,.61],.302,char,drumSides)
 for(let i=-3;i<=3;i++)R([i*.106-.041,0,.61],[i*.106+.041,0,.61],.321,rim,drumSides)
 B(0,.482,.237,.888,.123,.182,yellow)
}
export function driveLine(){
 run(1.4,8.59,2.35,.457,.144,'403d39',.039)
 run(-7,6.41,4.54,.457,.144,'494746',.091)
 // Separate the small rail's local supply from the shop's 2 kV inlet.
 cable([[12,-4,.06],[11.4,-4,.06],[11.4,4,.06],[11.4,6.46,.06],
  [3.24,6.46,.06],[3.24,7.95,.06],[3.24,7.95,.36]],.038)
 for(const y of [0,4])R([12,y,.06],[11.4,y,.06],.038,seal,6)
 for(const x of [-.29,0,.29])cable([[x,6.21,.403],[x,6.477,.403],[x,6.51,-.087]],.06,steel)
 // Bolt the completed trusses to the north faces below the crane
 // runway. The loading aperture and the original furnace stay clear.
 for(let j=1;j<columns.length;j++){
  const a=columns[j]
  group([a-bay/2,5.982,4.876],0,truss)
 }
 for(const x of columns)B(x,5.842,4.876,.252,.228,.706,steel)
 for(const x of [5.77,8.02])group([x,7.56,0],.32,()=>{
  crib(0,0,2.073,1.54)
  group([0,0,.324],0,winch)
 })
 // Rings for the next two reductions, upright on a common mandrel.
 crib(-3.28,9.62,2.954,1.35)
 for(const s of both)B(-3.28+s*1.38,9.62,.71,.134,.42,.772,steel)
 R([-4.668,9.62,.92],[-1.892,9.62,.92],.158,seal,shaftSides)
 for(let j=-4;j<=4;j++)group([-3.28+j*.263,9.62,.913],half,()=>
  tilt([0,0,0],half,()=>ring(-.074,.074,.456,.291,j%2?steel:alloy,drumSides)))
}
export function wheelLine(){
 run(0,10.98,8.78,EXCAVATOR.track,EXCAVATOR.b,'302f30',.081)
 for(const s of both){
  const x=4.893*s,y=16.13
  crib(x,y,3.43,2.17)
  for(const u of both){
   B(x+1.11*u,y,.585,.327,1.96,.522,dark)
   B(x+1.11*u,y,.801,.337,1.979,.094,yellow)
   tilt([x,y+u*.497,1.424],half,()=>wheel(1))
  }
 }
 // Four existing furnaces and the centre aisle share the floor bus.
 for(const s of both)for(const t of both)
  cable([[s*6.21,t*6.75,.49],[s*6.67,t*6.75,.094],[s*8.89,t*6.75,.094],[s*9,t*7.43,.094]],.068,dark)
}
function liftBridge(){
 // Same rail gauge as assemblyStand. Triangular crown braces span
 // the aisle, with the winch between them, not over a shop runway.
 for(const s of both){
  const x=5.94*s
  B(x,0,9.772,.88,1.78,.406,primer)
  for(const t of both){
   R([x-.235,t*.643,9.631],[x+.235,t*.643,9.631],.222,dark,12)
   const y=t*.68
   beam([x,y,9.931],[0,y,11.812],.231,.266,orange)
   for(let j=1;j<5;j++){
    const u=1.188*j*s,h=11.816-.376*j
    B(u,y,(h+9.97)/2,.142,.179,h-9.97,edge)
    beam([u,y,9.98],[u-1.188*s,y,h+.359],.141,.152,rim)
   }
  }
  B(0,.68*s,9.936,11.929,.261,.334,yellow)
  B(.611*s,0,9.999,.242,1.099,.208,steel)
 }
 B(0,0,11.75,.29,1.63,.277,steel)
 group([0,0,10.103],0,winch)
}
const top=10.103,radius=top-5.073
function wheelLoad(){
 for(const s of both){
  R([.287*s,0,0],[.287*s,0,6.77-top],.043,dark,6)
  R([0,s*.612,6.77-top],[0,s*.612,-radius],.052,alloy,8)
 }
 B(0,0,6.77-top,.912,1.396,.203,orange)
 R([0,-.717,-radius],[0,.717,-radius],.111,steel,8)
 tilt([0,0,-radius],half,()=>wheel(1))
}

// Survey marks on the industrial side of the existing route. Each
// parked tender relocates from its pad to the incoming inspection point.
export const inspectionBays=[[676,14],[745,11.5],[799.5,14.5],[868,10]]
function seat(x,y,yaw,u,v){
 const c=Math.cos(yaw),d=Math.sin(yaw),z=futureGround(x,y)
 const h=(a,b)=>futureGround(x+a*c-b*d,y+a*d+b*c)
 const pitch=Math.atan((h(u,0)-h(-u,0))/(2*u))
 const bank=Math.atan((h(0,v)-h(0,-v))/(2*v)*Math.cos(pitch))
 return {x,y,z,yaw,pitch,bank}
}
export function inspectionPoint([s,v]){
 const r=rideAt(s)
 return seat(r.x-v*Math.sin(r.yaw),r.y+v*Math.cos(r.yaw),r.yaw,.418,.457)
}
export function deliveryPoint(){
 // The first pad is below the intervening ridge. One of its three
 // racks has been delivered to the incoming inspection point.
 const r=inspectionPoint(inspectionBays[0]),c=Math.cos(r.yaw),d=Math.sin(r.yaw)
 return seat(r.x+4.4*c+.2*d,r.y+4.4*d-.2*c,-.49,.702,.565)
}
export const transferX=t=>1.5*Math.cos(.196*t)
const omega=.141
export const wheelY=t=>9.85+2.89*Math.sin(omega*t)
const pivot=[.29,-.13,.635]
function inspectionCar(){
 roverBody({width:0})
 for(const s of both)for(const x of [-.418,0,.418])tilt([x,s*.457,.18],half,tire)
 // A portable twin tray on short legs, under the articulated gripper.
 for(const s of both){
  const y=-.13+s*.269
  for(const t of both)B(.905+t*.171,y,.098,.058,.209,.212,steel)
  B(.905,y,.221,.454,.419,.062,orange)
  B(.905,y,.261,.416,.375,.018,seal)
  for(const t of both)B(.905+t*.203,y,.283,.038,.417,.062,rim)
 }
}
// Inspection lots on the existing 0.6 m cargo deck: splice shoes,
// truss end ears, drive sleeves and axle fasteners, in build order.
function lot(i){
 group([-.25,0,.6],0,()=>{
  if(i===0){
   for(let j=0;j<3;j++)tilt([0,0,.017+j*.05],half,shoe)
  }else if(i===1){
   for(const s of both){
    for(const t of both)B(.112*s+t*.108,0,.072,.005,.51,.144,dark)
    B(.112*s,0,.1415,.211,.51,.005,dark)
    B(.112*s,0,.1575,.161,.51,.027,yellow)
   }
  }else if(i===2){
   ring(0,.116,.198,.033,primer,drumSides)
   ring(.116,.169,.213,.048,steel,drumSides)
  }else{
   for(const x of [-.15,0,.15])for(const s of both){
    C(x,.129*s,.084,.046,.168,steel,10)
    C(x,.129*s,.199,.071,.062,orange,6)
   }
  }
 })
}
function gauge(){
 // The two 400 mm links stay locked. Swing a coupon through the
 // shoulder joint from the incoming tray to the inspection tray.
 group(pivot.map(x=>-x),0,()=>{
  scoopAt([.937,-.13,.608],0,0)
  B(.937,-.13,.49,.042,.106,.042,yellow)
 })
}
export function stageHandling(root,stations,part){
 const rack=part(root,()=>plateRack(1)),site=deliveryPoint()
 rack.name='deliveredPlates'
 rack.position.copy(site)
 rack.rotation.set(site.bank,-site.pitch,site.yaw,'ZYX')
 const bridge=part(stations[3],liftBridge),beam=part(stations[1],beamLift)
 const load=part(bridge,wheelLoad)
 load.name='wheelLoad'
 load.position.z=top
 bridge.name='wheelBridge';beam.name='frameTrolley'
 const moving=[beam,bridge],arms=[]
 for(const [i,bay] of inspectionBays.entries()){
  const {x,y,z,yaw,pitch,bank}=inspectionPoint(bay)
  const car=i?arms[0].parent.clone(false):part(root,inspectionCar,false,.81)
  car.name='stageTender'+(i+1)
  car.rotation.set(bank,-pitch,yaw,'ZYX')
  car.position.set(x,y,z).add(new T.Vector3(0,0,-.024).applyQuaternion(car.quaternion))
  if(i)root.add(car)
  const arm=i?arms[0].clone():part(car,gauge,false,.41)
  if(i)car.add(arm)
  arm.name='gauge'+(i+1)
  arm.position.set(...pivot)
  part(car,()=>lot(i),false,.27).name='lot'+(i+1)
  arms.push(arm);moving.push(arm)
 }
 function update(t){
  for(const [i,arm] of arms.entries()){
   const angle=.32*t+i*half
   // 315 mrad puts the coupon's low edge on the 270 mm tray.
   arm.rotation.set(0,.315*Math.cos(2*angle),.42*Math.cos(angle),'ZYX')
  }
  beam.position.set(transferX(t),4.48,0)
  bridge.position.y=wheelY(t)
  // Forced periodic motion of a small pendulum at steady bridge speed.
  load.rotation.x=(bridge.position.y-9.85)*omega**2/(MOON.g-radius*omega**2)
 }
 return {moving,update}
}
