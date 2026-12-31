// Work in progress on the six sites where the factory grew. Coordinates
// are local metres. The same patterns go from the rack onto the next jig.
import * as T from 'three'
import {group,tilt,along,lathe,loft,box as B,cyl as C,rod as R,sheet} from './mesh.mjs'
import {beam,ring,both,dark,steel,edge,rim,alloy,seal,foil,cable} from './heavy-geometry.mjs'
import {wheel} from './excavator-shapes.mjs'
import {columns} from './heavy-shop-view.mjs'
import {roverBody,tire} from './hardware.mjs'
import {scoopAt} from './assemblies.mjs'
import {futureGround} from './future-plan.mjs'
import {courierLanes} from './future-growth.mjs'
import {sinterHead,paver} from './future-machines.mjs'
import {incandescence} from './metal-view.mjs'
import {SENSOR} from './exposure.mjs'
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
const plain={rolled:B,brace:beam}
function liftBridge({rolled:B,brace:beam}=plain){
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

// The fourth site bakes soil. Blocks lie in trays under a travelling
// head, five across and nine along. The same head, turned over, made the
// sinter train of the road paver on the next site.
export const blocks={across:5,along:9,pitch:[1.12,1.34],size:[1,1.2,.34],bed:.52,first:-4.6,hot:1440}
const blockAt=(i,j)=>[(i-2)*blocks.pitch[0],blocks.first+j*blocks.pitch[1]]
const fired=['8b857c','938c82','7f7a73','9a9388']
function block(x,y,z,k){
 const [w,l,h]=blocks.size
 B(x,y,z,w,l,h,fired[k%4],.045,.02)
}
export function blockYard(){
 run(-1.1,8.35,2,.457,.144,'56534e',.05)
 // Steel trays on a plinth of the first, crooked blocks.
 for(const s of both){
  B(s*3.3,.76,.16,.62,13.2,.32,'6f6b64',.05)
  B(s*3.3,.76,.365,.2,13.1,.09,rim)
  for(let i=-3;i<=3;i++)B(s*3.3,.76+i*2.1,.34,.52,.3,.07,dark)
 }
 for(let i=0;i<blocks.across;i++)for(let j=0;j<blocks.along;j++){
  const [x,y]=blockAt(i,j)
  B(x,y,.19,1.09,1.31,.18,dark)
  B(x,y,.29,1.06,1.27,.05,steel)
  block(x,y,blocks.bed-blocks.size[2]/2+.02,i*7+j*3)
 }
 // Four pallets of finished blocks beside the road, broken bond.
 for(const [x,y,n] of [[-5.55,7.2,4],[5.55,7.2,5],[5.55,3.6,5],[-5.55,3.7,2]]){
  crib(x,y,2.5,2.6)
  for(let k=0;k<n;k++)for(let i=0;i<2;i++)for(let j=0;j<2;j++){
   const turn=k%2,u=(i-.5)*(turn?1.23:1.04),v=(j-.5)*(turn?1.04:1.23)
   if(k===n-1&&n===5&&i+j===2)continue
   group([x+u,y+v,.326+(k+.5)*.35],turn?half:0,()=>block(0,0,0,i+3*j+5*k))
  }
  for(const s of both)B(x+s*1.02,y,.33+n*.35+.012,.06,2.5,.02,char)
 }
 // Raw soil is screened behind the trays. Coarse pieces run off the
 // sloping mesh, the fines fall into the bin and leave on the belt.
 const y=-8
 for(const s of both)for(const t of both){
  R([s*1.75,y+t*1.25,0],[s*1.45,y+t*1.05,2.7],.09,steel,8)
  B(s*1.78,y+t*1.27,.06,.5,.5,.12,dark)
 }
 for(const t of both)beam([-1.6,y+t*1.15,1.1],[1.6,y+t*1.15,2.2],.1,.1,edge)
 const ringOf=(a,b,z)=>[[-a,y-b,z],[a,y-b,z],[a,y+b,z],[-a,y+b,z]]
 loft([ringOf(.42,.36,1.35),ringOf(1.65,1.25,2.75),ringOf(1.65,1.25,3.15)],alloy)
 loft([ringOf(1.52,1.12,2.9),ringOf(1.1,.8,3.35),ringOf(.3,.2,3.52)],'716e68')
 for(const s of both)B(s*1.68,y,3.17,.08,2.66,.1,orange)
 for(const t of both)B(0,y+t*1.29,3.17,3.36,.08,.1,orange)
 tilt([0,y-.1,3.95],-.42,()=>{
  for(const s of both)B(s*1.5,0,0,.09,3.1,.16,primer)
  for(let i=-7;i<=7;i++)B(i*.2,0,0,.03,3,.03,rim)
  for(let j=-4;j<=4;j++)B(0,j*.36,-.03,3,.035,.035,steel)
 })
 for(const s of both)for(const t of both)R([s*1.5,y+t*1.2,3.15],[s*1.5,y+t*1.2,3.95+t*.5],.05,steel,6)
 // Belt from under the bin to the end of the trays.
 beam([0,y+.2,1.02],[0,blocks.first-1.3,1.18],.86,.12,dark)
 beam([0,y+.2,1.1],[0,blocks.first-1.3,1.26],.62,.05,'69665f')
 for(const s of both)beam([s*.47,y+.2,1.08],[s*.47,blocks.first-1.3,1.24],.05,.22,yellow)
 for(const v of [y+.6,blocks.first-1.5])for(const s of both)R([s*.44,v,0],[s*.44,v,1.05],.045,steel,6)
 // Two heaps: rejected lumps and screened fines waiting for the bin.
 mound(-5.05,-8.15,1.7,.93,1,true)
 mound(5.1,-8.35,1.62,.83,4)
 // Switchgear, and the line that hangs along the east rail.
 B(-6.2,-3.4,.74,.86,1.7,1.3,'777f82',.05,.03)
 for(let i=0;i<4;i++)B(-5.76,-4+i*.4,.86,.02,.3,.7,edge)
 cable([[-5.7,-3.4,.2],[-4.4,-3.4,.05],[-3.72,-3.2,.1],[-3.72,6.9,.12]],.05,seal)
}
// The travelling head. Wheels on the two rails, a cable reel, a skirt
// that keeps the heat on the tray below and the head itself.
// Soil tipped in several loads: slopes near the angle of repose, a blunt
// crown off the middle and an uneven toe that runs out on the floor.
function mound(x,y,r,h,seed,coarse){
 const n=80,m=24,rows=[],tone='6a6761'
 const wave=a=>1+.09*Math.sin(2*a+seed)+.055*Math.sin(3*a-2.1*seed)+.03*Math.sin(7*a+seed*seed)+.012*Math.sin(17*a+3*seed)
 // Clods of a few centimetres, without a direction along the rings.
 const cell=(i,j)=>{const q=Math.sin(i*127.1+j*311.7+seed*74.7)*43758.5453;return q-Math.floor(q)-.5}
 const clods=(u,v)=>{
  const i=Math.floor(u),j=Math.floor(v),a=(u-i)**2*(3-2*(u-i)),b=(v-j)**2*(3-2*(v-j))
  return (cell(i,j)*(1-a)+cell(i+1,j)*a)*(1-b)+(cell(i,j+1)*(1-a)+cell(i+1,j+1)*a)*b
 }
 // The flank runs out into a thin skirt instead of ending in a kerb.
 const height=q=>{
  const f=1.0045-Math.sqrt(q*q+.0081)-.085*Math.sin(Math.PI*Math.min(1,q*1.15))
  return .5*(f+Math.sqrt(f*f+.0022))
 }
 for(let j=0;j<=m;j++)rows.push(Array.from({length:n+1},(_,i)=>{
  const a=2*Math.PI*(i%n)/n,q=1.16*(1-j/m),d=r*q*(1+(wave(a)-1)*Math.min(1,1.6*q))
  const u=d*Math.cos(a),v=d*Math.sin(a)
  const grit=.075*clods(u*2.3,v*2.3)+.034*clods(u*6.1+9,v*6.1)+.012*clods(u*13,v*13+5)
  const lean=.16*r*Math.max(0,1-q),z=h*height(q)
  return [x+u+lean*Math.cos(seed),y+v+lean*Math.sin(seed),j?Math.max(.004,z+(j<m?grit*Math.min(1,z/.12):0)):-.03]
 }))
 sheet(rows,tone)
 for(let i=0;i<(coarse?34:9);i++){
  const u=(i*.618034+seed*.37)%1,a=2*Math.PI*((i*.7548777+seed*.21)%1)
  const q=.3+.86*Math.sqrt(u),s=(coarse?.05:.03)+.085*((i*.41)%1)**2
  group([x+q*r*Math.cos(a)+.16*r*Math.max(0,1-q)*Math.cos(seed),y+q*r*Math.sin(a)+.16*r*Math.max(0,1-q)*Math.sin(seed),
   h*Math.max(0,height(q))+s*.3],a*3,()=>B(0,0,0,s*1.7,s*1.25,s,tone,s*.4,s*.3))
 }
}
function blockGantry(){
 for(const s of both){
  B(s*3.3,0,.62,.32,2.5,.36,primer,.05)
  for(const t of both)R([s*3.42,t*.95,.56],[s*3.18,t*.95,.56],.16,dark,14)
  for(const t of both)beam([s*3.3,t*.85,.7],[s*3.3,t*.35,3.05],.2,.2,orange)
  B(s*3.3,0,3.1,.42,1.3,.34,dark,.04)
  R([s*3.52,-.2,2.2],[s*3.52,.2,2.2],.42,steel,20)
  B(s*3.52,0,.62,.05,1.6,.12,yellow)
 }
 for(const t of both)beam([-3.3,t*.42,3.22],[3.3,t*.42,3.22],.22,.36,orange)
 for(let i=-4;i<=4;i++)B(i*.72,0,3.26,.1,.8,.12,steel)
 // Three heads abreast cover the width of the trays.
 for(let i=-1;i<=1;i++){
  group([i*1.86,0,.72],0,()=>sinterHead(1))
  for(const s of both)R([i*1.86,s*.3,2.2],[i*1.86,s*.34,3.1],.06,alloy,8)
 }
 for(const t of both)B(0,t*.93,.74,5.7,.05,.36,foil)
 cable([[3.4,0,2.6],[2.4,.1,2.75],[1.86,0,2.3]],.05)
 cable([[-3.4,0,2.6],[-2.4,.1,2.75],[-1.86,0,2.3]],.05)
}
const gantryPeriod=126
// Centre of the head along the trays, and the seconds since it last
// stood over a given place.
export function gantryY(t){
 const u=((t/gantryPeriod)%1+1)%1,span=blocks.pitch[1]*(blocks.along-1)
 return blocks.first+span*(u<.5?2*u:2-2*u)
}
function sinceHead(y,t){
 const span=blocks.pitch[1]*(blocks.along-1),v=clampTo((y-blocks.first)/span)/2
 const u=((t/gantryPeriod)%1+1)%1
 return gantryPeriod*Math.min((u-v+1)%1,(u-1+v+1)%1)
}
const clampTo=x=>Math.min(1,Math.max(0,x))
// Radiation alone cools the crust of a block: dT/dt = -k T^4.
export const blockHeat=age=>blocks.hot/Math.cbrt(1+age/9)

// The fifth site puts the first road paver together, in front of the two
// workshops that made its parts.
export function paverBay(){
 run(-8.2,13.2,2.5,.457,.144,'4a4845',.07)
 group([-1.7,12.35,0],0,()=>paver(1))
 // Trestles under the frame, spare wheels and the next sinter shoe.
 for(const x of [-3.5,.1])for(const s of both){
  B(x,12.35+s*.7,.3,.5,.4,.6,yellow,.03)
  B(x,12.35+s*.7,.06,.9,.7,.12,dark)
 }
 crib(-9.4,10.9,2.3,2.4)
 for(const u of both)tilt([-9.4,10.9+u*.62,1.42],half,()=>wheel(1))
 crib(9.2,14.2,2.6,1.5)
 group([9.2,14.2,.33],0,()=>sinterHead(1))
 // Foot of the slewing crane.
 B(6.9,10.5,.2,2.1,2.1,.4,'6f6b64',.2)
 C(6.9,10.5,2.7,.27,4.8,primer,16)
 C(6.9,10.5,.55,.5,.34,dark,16)
 for(let i=0;i<4;i++)group([6.9,10.5,.4],i*half,()=>beam([.62,0,0],[.2,0,1.1],.08,.3,orange))
}
const jib={x:6.9,y:10.5,z:5.1,arm:4.6}
export const jibYaw=t=>2.12+.36*Math.sin(.085*t)
function jibCrane(){
 C(0,0,.18,.4,.42,dark,16)
 beam([-1.3,0,.5],[jib.arm+.5,0,.5],.26,.36,orange)
 beam([0,0,1.7],[jib.arm*.8,0,.68],.07,.07,steel)
 beam([0,0,1.7],[-1.2,0,.68],.07,.07,steel)
 B(0,0,1.1,.3,.3,1.3,primer)
 B(-1.25,0,.35,.7,.8,.6,dark,.05)
 B(jib.arm,0,.2,.5,.42,.26,yellow)
 R([jib.arm,0,.1],[jib.arm,0,-1.5],.03,rim,6)
 group([jib.arm,0,-2.42],.4,()=>{
  for(const s of both)R([0,0,.92],[s*.61,0,.66],.025,rim,6)
  winch()
 })
}

// Three couriers keep the sites supplied along the edge of the street and
// one inspector works at the gate of the largest. Each has its own load,
// distance and pause, so their spacing never repeats.
const cruise=.5,pivotRate=.42
export const errands=[
 {path:courierLanes[0],load:14,unload:19,offset:21},
 {path:courierLanes[1],load:23,unload:11,offset:58},
 {path:courierLanes[2],load:17,unload:26,offset:9},
 {path:courierLanes[3],yaw:1.9,load:1,unload:1,offset:0}
]
const wrap=a=>Math.atan2(Math.sin(a),Math.cos(a))
const programmes=errands.map(({path,load,unload,yaw=0})=>{
 if(path.length===1)return {parts:[{wait:1e9,x:path[0][0],y:path[0][1],yaw,s:0,turned:0,full:true}],period:1e9}
 const parts=[]
 let clock=0,s=0,turned=0,facing
 function leg(line,full){
  for(let i=1;i<line.length;i++){
   const [x,y]=line[i-1],[u,v]=line[i],d=Math.hypot(u-x,v-y),to=Math.atan2(v-y,u-x)
   if(facing!==undefined){
    const by=wrap(to-facing),dt=Math.abs(by)/pivotRate
    if(dt>1e-6)parts.push({t:clock,dt,x,y,yaw:facing,by,s,turned,full})
    clock+=dt;turned+=by
   }
   parts.push({t:clock,dt:d/cruise,x,y,u,v,yaw:to,s,d,turned,full})
   clock+=d/cruise;s+=d;facing=to
  }
 }
 function wait(dt,[x,y],full){parts.push({t:clock,dt,wait:true,x,y,yaw:facing,s,turned,full});clock+=dt}
 const back=path.slice().reverse(),first=Math.atan2(path[1][1]-path[0][1],path[1][0]-path[0][0])
 leg(path,true);wait(unload,back[0],false);leg(back,false)
 // Turn round while the next lot is made ready.
 const by=wrap(first-facing)
 parts.push({t:clock,dt:Math.abs(by)/pivotRate,x:path[0][0],y:path[0][1],yaw:facing,by,s,turned,full:false})
 clock+=Math.abs(by)/pivotRate;facing=first;turned+=by
 wait(load,path[0],false)
 return {parts,period:clock,s,turned}
})
export const errandPeriods=programmes.map(p=>p.period)
export {seat as courierSeat}
// Place, heading, metres run and radians turned of one courier.
export function errandAt(i,t){
 const {parts,period}=programmes[i],u=((t+errands[i].offset)%period+period)%period
 let a=parts[0]
 for(const p of parts)if(p.t<=u)a=p
 const w=a.wait?0:Math.min(1,(u-a.t)/a.dt)
 return {x:a.d?a.x+(a.u-a.x)*w:a.x,y:a.d?a.y+(a.v-a.y)*w:a.y,yaw:a.yaw+(a.by||0)*w,
  s:a.s+(a.d||0)*w,turned:a.turned+(a.by||0)*w,full:a.full,v:a.d?cruise:0,busy:!!a.wait}
}
function seat(x,y,yaw,u,v){
 const c=Math.cos(yaw),d=Math.sin(yaw),z=futureGround(x,y)
 const h=(a,b)=>futureGround(x+a*c-b*d,y+a*d+b*c)
 const pitch=Math.atan((h(u,0)-h(-u,0))/(2*u))
 const bank=Math.atan((h(0,v)-h(0,-v))/(2*v)*Math.cos(pitch))
 return {x,y,z,yaw,pitch,bank}
}
// The contents of a plot may sit off its centre, clear of the arrays.
export const plotOffsets=[[.95,1.4],[-1.3,2],[-2,0],[0,0],[0,0],[0,0]]
export const transferX=t=>1.5*Math.cos(.196*t)
const omega=.141
export const wheelY=t=>9.85+2.89*Math.sin(omega*t)
const pivot=[.29,-.13,.635]
function inspectionTrays(){
 // The legs bear on the yard, independent of the vehicle's chassis.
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
function gauge(reach){
 // The two 400 mm links stay locked. Swing a coupon through the
 // shoulder joint from the incoming tray to the inspection tray.
 group(pivot.map(x=>-x),0,()=>{
  scoopAt([reach,-.13,.608],0,0)
  B(reach,-.13,.49,.042,.106,.042,yellow)
 })
}
// The six wheel centres are fixed in the tender's local frame. Sweep
// the actual tyre (including the tread) around its Y axle. Steering in
// place can turn the two sides in opposite directions.
export function wheelEnvelope(geometry){
 const p=geometry.attributes.position
 let r=0,w=0
 for(let i=0;i<p.count;i++){
  r=Math.max(r,Math.hypot(p.getX(i),p.getZ(i)))
  w=Math.max(w,Math.abs(p.getY(i)))
 }
 const box=new T.Box3(new T.Vector3(-.418-r,-.457-w,.18-r),new T.Vector3(.418+r,.457+w,.18+r))
 return box.expandByScalar(.00001)
}
export function stageHandling(root,stations,part,kit,press){
 // One of the three racks of the first site has reached the second.
 const rack=part(stations[1],()=>plateRack(1))
 rack.name='deliveredPlates'
 rack.position.set(-3.1,6.55,0)
 const bridge=part(stations[5],()=>liftBridge(press)),beam=part(stations[1],beamLift)
 const load=part(bridge,wheelLoad)
 load.name='wheelLoad'
 load.position.z=top
 bridge.name='wheelBridge';beam.name='frameTrolley'
 const gantry=part(stations[3],blockGantry),slew=part(stations[4],jibCrane)
 gantry.name='blockGantry';slew.name='jibCrane'
 slew.position.set(jib.x,jib.y,jib.z)
 // Glow of the crust of each block, seen through the gaps of the skirt
 // and along the whole row behind the head.
 const n=blocks.across*blocks.along,[w,l]=blocks.size
 const crust=new T.InstancedMesh(new T.PlaneGeometry(w-.09,l-.09),
  new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false}),n)
 crust.name='hotBlocks'
 const at=new T.Matrix4(),tint=new T.Color()
 for(let k=0;k<n;k++){
  const [x,y]=blockAt(k%blocks.across,Math.floor(k/blocks.across))
  crust.setMatrixAt(k,at.makeTranslation(x,y,blocks.bed+.026))
  crust.setColorAt(k,tint.setRGB(0,0,0))
 }
 stations[3].add(crust)
 const moving=[beam,bridge,gantry,slew],cars=[]
 const tyre=part(root,()=>tilt([0,0,0],half,tire),false,.7)
 const tray=part(root,inspectionTrays,false,.81)
 root.remove(tyre,tray)
 const docks=new T.InstancedMesh(tray.geometry,tray.material,errands.length)
 docks.name='inspectionTrays'
 docks.castShadow=docks.receiveShadow=true
 root.add(docks)
 const bounds=wheelEnvelope(tyre.geometry)
 const lift=new T.Vector3(),hub=new T.Matrix4(),low=new T.Vector3(0,0,-.024)
 function place(car,x,y,yaw){
  const q=seat(x,y,yaw,.418,.457)
  car.rotation.set(q.bank,-q.pitch,yaw,'ZYX')
  car.position.set(x,y,q.z).add(lift.copy(low).applyQuaternion(car.quaternion))
 }
 const dock=new T.Object3D(),gauges=new Map()
 for(let i=0;i<errands.length;i++){
  // The three couriers pivot at delivery. Set their stands one tyre
  // width further out so even the outer tread clears the inner lip.
  // The gate inspector never turns and retains the shorter reach.
  const {path,yaw}=errands[i],[x,y]=path.at(-1),[u,v]=path.at(-2)??path[0]
  const clearance=path.length>1?.144:0,reach=.937+clearance
  place(dock,x,y,yaw??Math.atan2(y-v,x-u))
  dock.translateX(clearance)
  dock.updateMatrix()
  docks.setMatrixAt(i,dock.matrix)
  const car=i?cars[0].car.clone(false):part(root,()=>roverBody({width:0}),false,.81)
  car.name='stageTender'+(i+1)
  if(i)root.add(car)
  const arm=gauges.get(reach)?.clone()??part(car,()=>gauge(reach),false,.41)
  if(!arm.parent)car.add(arm)
  gauges.set(reach,arm)
  arm.name='gauge'+(i+1)
  arm.position.set(...pivot)
  // Rotate the coupon's bottom front corner down to the tray surface.
  const dx=reach+.021-pivot[0],dz=pivot[2]-(.49-.021)
  const dip=Math.asin((pivot[2]-.27)/Math.hypot(dx,dz))-Math.atan2(dz,dx)
  const goods=part(car,()=>lot(i),false,.27)
  goods.name='lot'+(i+1)
  const hubs=new T.InstancedMesh(tyre.geometry,tyre.material,6)
  hubs.castShadow=hubs.receiveShadow=true
  hubs.boundingBox=bounds.clone()
  hubs.boundingSphere=bounds.getBoundingSphere(new T.Sphere())
  car.add(hubs)
  moving.push(car)
  cars.push({car,goods,hubs,arm,dip,x,y,s:null,turned:null})
 }
 function errand(i,t){
  const p=errandAt(i,t),unit=cars[i],{car,goods,hubs,arm,dip,x,y}=unit
  goods.visible=p.full
  // Stationary arms keep working without sampling the grade again or
  // streaming six unchanged wheel matrices at the headset frame rate.
  if(unit.s!==p.s||unit.turned!==p.turned){
   unit.s=p.s
   unit.turned=p.turned
   place(car,p.x,p.y,p.yaw)
   let k=0
   for(const s of both)for(const axle of [-.418,0,.418]){
    hub.makeRotationY((p.s-s*.457*p.turned)/.16).setPosition(axle,s*.457,.18)
    hubs.setMatrixAt(k++,hub)
   }
   hubs.instanceMatrix.needsUpdate=true
  }
  // Only lower the gauge while parked at the receiving stand.
  const swing=p.busy&&p.x===x&&p.y===y?1:.12,angle=.32*t+i*half
  arm.rotation.set(0,dip*Math.cos(2*angle)*swing,.42*Math.cos(angle)*swing,'ZYX')
 }
 let started=false
 function update(t,frame,eye){
  for(let i=0;i<cars.length;i++){
   const [x,y]=errands[i].path[0]
   if(!started||!eye||(eye.x-x)**2+(eye.y-y)**2<240**2)errand(i,t)
  }
  started=true
  gantry.position.y=gantryY(t)
  slew.rotation.z=jibYaw(t)
  if(!eye||(eye.x-355)**2+(eye.y+2090)**2<300**2){
   for(let j=0;j<blocks.along;j++){
    const T0=blockHeat(sinceHead(blockAt(0,j)[1],t))
    tint.setRGB(...[650,550,450].map(nm=>SENSOR*incandescence(T0,nm)))
    for(let i=0;i<blocks.across;i++)crust.setColorAt(i+j*blocks.across,tint)
   }
   crust.instanceColor.needsUpdate=true
  }
  beam.position.set(transferX(t),4.48,0)
  bridge.position.y=wheelY(t)
  // Forced periodic motion of a small pendulum at steady bridge speed.
  load.rotation.x=(bridge.position.y-9.85)*omega**2/(MOON.g-radius*omega**2)
 }
 return {moving,update}
}
