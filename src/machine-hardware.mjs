// Local machine bodies. Keep the existing wheel centres, camera, tool
// bearings, cargo floor and rail pickup plane in the same coordinates.
import {box as B,cyl as C,rod as R,lathe,group,along,tilt,loft,detailed} from './mesh.mjs'
import {pipe} from './plant-detail.mjs'
import {rocker,lamp,navPair,stereo,radiators,dish} from './mobility.mjs'
import {RAIL} from './physics.mjs'
import {machineSpecs} from './machines.mjs'

const pi=Math.PI,both=[-1,1]
const iron='586574',alu='bdc4c8',steel='c3c5c1',alloy='989491',seal='292622'
const dark='242d38',black='111922',ceramic='958676',glass='d0c1aa',oxide='b77943'
const firing='766960',stripe='de511b'
const strut=(a,b,w,d,c)=>along(a,b,l=>B(0,0,l/2,w,d,l,c))

// Teeth, alternately polished faces of the punchings, insulated Al
// windings and the splined rotor share the same shaft datum, local Z.
export function gearBlank(n,r,h){
 const rim=r-.006
 lathe([[0,.009],[0,rim],[h,rim],[h,.009],[0,.009]],alloy,n*2)
 for(let i=0;i<n;i++)group([0,0,0],i*2*pi/n,()=>{
  const ring=z=>[[rim-.002,-.003,z],[r,-.0018,z],[r,.0018,z],[rim-.002,.003,z]]
  loft([ring(0),ring(h)],steel)
 })
 for(const s of [0,h]){
  C(0,0,s,.014,.005,iron,16)
  if(detailed)for(let j=0;j<6;j++)group([0,0,s],j*pi/3,()=>{
   C(r*.57,0,0,r*.14,.001,black,12)
   C(r*.57,0,.0005,r*.11,.0008,dark,12)
  })
 }
}

export function stator(){
 const n=detailed?32:16
 // A section of the housing is open on the test stand. The alternate
 // sheet edges are representative bundles, not the electrical gauge.
 lathe([[-.06,.098],[-.06,.104],[.043,.104],[.043,.098],[-.06,.098]],iron,n)
 for(let i=0;i<6;i++)group([0,0,0],i*pi/3,()=>{
  B(.079,0,-.008,.058,.017,.103,alloy)
  B(.055,0,-.008,.014,.041,.103,iron,.004)
  if(detailed)for(let j=-7;j<=7;j++){
   B(.055,0,j*.0067-.008,.0146,.0416,.0031,steel,.004)
   B(.078,0,j*.0067-.008,.051,.0175,.0031,steel)
  }
 })
 if(detailed)for(let i=0;i<16;i++){
  const z=-.058+i*.0065
  lathe([[z,.104],[z,.106],[z+.003,.106],[z+.003,.104]],steel,n)
 }
}
export function winding(){
 // Saddle coils turn around each pole. The open sides expose the fine
 // wire under the lacing where the end turns pass over the laminations.
 for(let i=0;i<6;i++)group([0,0,0],i*pi/3,()=>{
  const turns=detailed?10:4
  for(let j=0;j<turns;j++){
   const x=.063+(.5+j)*.029/turns,d=.016+x*.062
   const at=(y,z)=>[x,y*d,z*.061-.008]
   const ends=[at(-1,-.90),at(-1,.90),at(-.68,1),at(.68,1),at(1,.90),at(1,-.90),
    at(.68,-1),at(-.68,-1),at(-1,-.90)]
   for(let k=1;k<ends.length;k++)R(ends[k-1],ends[k],.0144/turns,j%4===0?alu:glass,6)
  }
  for(const s of both){
   B(.08,s*.02,-.009,.032,.012,.009,oxide,.002)
   B(.079,s*.017,.052,.008,.02,.009,oxide,.002)
  }
  R([.093,.017,.045],[.101,.043,.045],.002,steel,6)
  R([.101,.043,.045],[.101,.043,-.061],.002,steel,6)
 })
}
export function rotor(){
 C(0,0,0,.027,.103,iron,24)
 C(0,0,.002,.009,.19,steel,16)
 for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>{
  B(.032,0,0,.022,.029,.103,alloy,.003)
  if(detailed)for(let j=-7;j<=7;j++)B(.032,0,j*.0067,.0226,.0296,.003,steel,.003)
 })
 C(0,0,.052,.023,.006,steel,16)
 C(0,0,.057,.016,.005,dark,16)
 B(0,.01,.081,.005,.003,.03,alloy)
}

// The hopper and folded structural panels replace the bright blanket
// and smooth deck. The optical head still comes from the imported kit.
export function roverBody(){
 B(0,0,.285,.952,.565,.14,dark,.036,.007)
 B(0,0,.35,1.02,.705,.038,iron,.037,.007)
 B(0,0,.448,1.05,.708,.159,ceramic,.042,.012)
 B(.277,0,.547,.457,.709,.039,iron,.031,.003)
 B(.29,-.13,.582,.218,.196,.048,alloy,.024)
 C(.29,-.13,.61,.087,.05,dark,12)
 C(.29,-.13,.628,.09,.014,steel,12)
 navPair();radiators()
 B(-.25,0,.55,.612,.675,.067,iron,.019)
 B(-.25,0,.588,.594,.614,.024,dark)
 B(.079,-.19,.679,.09,.172,.102,iron,.014)
 R([.077,-.268,.726],[.077,-.113,.726],.035,seal)
 for(const s of both){
  rocker(s);lamp(s)
  B(0,s*.355,.514,.967,.014,.036,iron,.005)
  for(const x of [-.393,-.209,.173,.382]){
   B(x,s*.357,.451,.024,.013,.155,alloy,.003)
   if(detailed)for(const z of [.391,.511])R([x,s*.361,z],[x,s*.369,z],.005,steel,6)
  }
  // Bolted, corrugated rectangular bin with dark wear strips.
  B(-.25,.296*s,.634,.59,.015,.125,firing,.004)
  B(-.25,.308*s,.694,.614,.046,.012,alloy,.005)
  B(-.25+.294*s,0,.634,.010,.575,.124,iron,.003)
  B(-.25+.294*s,0,.694,.012,.577,.012,alloy,.003)
  for(let j=0;j<6;j++){
   const x=-.526+j*.092
   B(x,s*.309,.636,.018,.018,.111,alloy,.003)
   strut([x,s*.31,.581],[x+.092,s*.31,.691],.014,.012,iron)
   if(detailed)for(const z of [.589,.681])R([x,s*.316,z],[x,s*.322,z],.005,steel,6)
  }
  // Twin triangular supports brace the imported camera mast.
  R([.231+s*.144,.292,.555],[.231,.293,.965],.011,alloy,8)
  B(.231+s*.144,.292,.567,.047,.048,.022,alu,.005)
 }
 C(.231,.293,.601,.052,.071,iron,12)
 C(.231,.293,.829,.027,.419,alloy,10)
 C(.231,.293,1.026,.048,.078,dark,12)
 C(.231,.293,1.061,.052,.022,oxide,12)
 pipe([[.188,.29,.563],[.188,.29,.97],[.21,.29,1.053],[.21,.29,1.12]],.006,seal)
 B(.243,.35,1.124,.147,.272,.116,iron,.009,.004)
 B(.317,.35,1.124,.015,.264,.096,black)
 for(const s of both)stereo(.35+s*.086)
 B(.292,.35,1.184,.161,.275,.011,alloy)
 C(.204,.268,1.171,.007,.239,alloy,8)
 C(.204,.268,1.287,.013,.03,glass,8)
 dish()
}

export function builderBody(){
 B(0,0,.114,.625,.736,.132,dark,.019)
 B(0,0,.207,.608,.748,.085,ceramic,.017)
 for(const s of both){
  B(0,.37*s,.189,.64,.082,.086,iron,.012)
  for(const t of both){
   const x=RAIL.half*t,z=RAIL.radius
   R([x,s*.364,z],[x,s*.448,z],RAIL.radius,alloy,20)
   R([x,s*.376,z],[x,s*.388,z],RAIL.flange,iron,20)
   R([x,s*.447,z],[x,s*.459,z],.048,alu,16)
   R([x,s*.455,z],[x,s*.46,z],.026,dark,6)
   B(.125*t,.416*s,.011,.046,.040,.022,oxide)
   B(.125*t,.407*s,.071,.026,.041,.11,alloy)
   B(0,.406*s,.19+t*.033,.612,.017,.009,alu)
   B(-.19+t*.05,s*.23,.291,.021,.202,.096,iron)
  }
  B(-.19,s*.23,.287,.186,.177,.09,firing,.002)
  B(.225,s*.29,.267,.112,.083,.054,alloy)
  if(detailed)for(let i=-4;i<=4;i++)R([i*.066,.409*s,.19],[i*.066,.416*s,.19],.006,steel,6)
 }
 C(0,0,.267,.177,.044,iron,24,.006)
 C(0,0,.302,.13,.039,alloy,20)
 C(0,0,.334,.099,.039,dark,20)
}

// The inclined screen discharges coarse grains over its low front lip.
// A separate bin below the mesh catches the sintering fraction.
function sieve(){
 B(0,0,.171,.553,.53,.12,firing,.032)
 B(0,0,.232,.51,.494,.01,dark)
 for(const s of both)for(const t of both){
  const x=s*.254,y=t*.236,h=.222+.072*t
  C(x,y,.11+h/2,.025,h,iron)
  if(detailed)for(let i=1;i<=5;i++)C(x,y,.11+h*i/6,.036,.012,alu)
 }
 tilt([0,0,.359],.29,()=>{
  for(const s of both){
   B(s*.298,0,.045,.035,.74,.175,alloy,.006)
   B(s*.298,0,.134,.045,.744,.014,steel)
   R([s*.31,-.12,.037],[s*.38,-.12,.037],.078,iron,18)
   R([s*.38,-.145,.037],[s*.39,-.145,.037],.042,oxide)
  }
  B(0,.352,.046,.579,.035,.175,ceramic)
  B(0,-.344,0,.58,.064,.019,steel)
  const pitch=detailed?.024:.06
  for(let x=-.26;x<=.26;x+=pitch)B(x,0,0,.009,.657,.01,iron)
  for(let y=-.31;y<=.33;y+=pitch)B(0,y,.009,.577,.011,.009,alu)
 })
}

// Sliding firing tray between the guides of an insulated box furnace.
function sinteringFurnace(){
 B(0,.05,.375,.69,.542,.516,ceramic,.023,.012)
 B(0,-.23,.375,.644,.032,.432,firing,.018)
 B(0,-.252,.365,.538,.014,.288,black)
 for(const s of both){
  B(.31*s,-.252,.38,.039,.047,.477,alu,.004)
  B(.236*s,-.32,.245,.035,.204,.041,iron)
  for(const y of [-.16,.029,.215])B(.345*s,y,.377,.019,.038,.49,iron)
  pipe([[.208*s,.16,.622],[.208*s,.16,.659],[.208*s,.367,.659],[.208*s,.367,.118]],.016,oxide)
  if(detailed)for(let j=0;j<5;j++)B(.348*s,.036,.196+j*.083,.025,.449,.012,alloy)
 }
 for(let i=-2;i<=2;i++)B(0,-.263,.376+.046*i,.467,.017,.017,oxide)
 B(0,-.329,.278,.493,.206,.027,steel,.009)
 B(0,-.285,.543,.572,.064,.098,iron,.006)
 if(detailed)for(let i=-3;i<=3;i++)R([i*.074,-.319,.538],[i*.074,-.327,.538],.012,alu,6)
}

// The links fold under the lifting crossbar, leaving the jaws open.
function transferArm(){
 C(-.192,-.112,.171,.172,.131,firing,18)
 C(-.192,-.112,.244,.152,.032,alu,18)
 B(-.192,-.112,.285,.219,.187,.072,iron,.018)
 const joints=[[-.192,.316],[.153,.565],[.272,.309]]
 for(const s of both){
  const y=-.112+s*.074
  strut([-.192,y,.316],[.153,y,.565],.051,.105,glass)
  if(detailed)strut([-.192,y+s*.027,.316],[.153,y+s*.027,.565],.009,.039,oxide)
  B(.272+s*.06,-.112,.197,.027,.099,.091,steel,.005)
  B(.272+s*.048,-.112,.158,.05,.099,.017,dark)
 }
 strut([.153,-.112,.565],[.272,-.112,.309],.087,.094,alloy)
 for(const [x,z] of joints){
  R([x,-.224,z],[x,.004,z],.079,iron,18)
  R([x,-.242,z],[x,-.222,z],.056,alu,16)
  R([x,-.25,z],[x,-.241,z],.029,oxide,8)
 }
 B(.272,-.112,.244,.197,.115,.055,iron,.009)
 B(.226,-.206,.426,.085,.117,.077,steel,.009)
 C(.226,-.234,.377,.029,.037,dark,12)
 C(.226,-.234,.357,.022,.005,'204968',12)
 if(detailed)pipe([[-.29,-.075,.236],[-.29,-.075,.407],[.086,-.075,.63],[.202,-.075,.63],[.319,-.075,.359]],.009,seal)
}

function extruder(){
 // Ram, heated barrel, die and exit rollers share the same centreline.
 for(const x of [-.298,.137]){
  B(x,-.076,.332,.104,.38,.433,iron,.019)
  B(x,-.076,.555,.125,.401,.029,alloy,.006)
 }
 const tube=(a,b,r,c)=>R([a,-.076,.382],[b,-.076,.382],r,c,20)
 tube(-.259,-.138,.081,alu)
 tube(-.156,.098,.128,firing)
 for(let i=-2;i<=2;i++)tube(i*.048-.045,i*.048-.02,.137,oxide)
 tube(.181,.241,.087,steel)
 tube(.23,.384,.023,dark)
 for(const s of both){
  for(const t of both)R([-.377,-.076+s*.149,.332+t*.167],[.222,-.076+s*.149,.332+t*.167],.017,alu)
  B(.312,-.076+s*.101,.326,.11,.025,.415,alloy,.008)
  const z=.382+s*.089
  R([.312,-.166,z],[.312,.014,z],.066,steel,16)
  if(detailed)R([.312,-.21,z],[.312,-.17,z],.026,iron,8)
 }
}

function assemblyBench(){
 // Slotted table, opposing jaws and a tool on a transverse slide.
 for(const s of both){
  for(const t of both)B(.288*s,.258*t,.188,.061,.073,.166,iron,.009)
  B(.319*s,.194,.466,.052,.079,.326,iron)
  B(.192*s,-.083,.344,.058,.243,.102,alloy,.008)
  B(.152*s,-.083,.364,.027,.204,.057,oxide)
  if(detailed)for(const t of both)C(.192*s,-.083+t*.083,.397,.014,.012,steel,6)
 }
 B(0,0,.273,.742,.672,.044,dark,.021)
 for(let i=-4;i<=4;i++)B(0,.072*i,.299,.736,.057,.021,alu,.005)
 B(0,.194,.615,.705,.105,.069,steel,.008)
 B(.047,.101,.597,.152,.214,.081,iron,.01)
 C(.047,.049,.51,.051,.167,firing)
 C(.047,.049,.396,.021,.083,steel)
}

// Compact copies with a common pickup height, seated on the cell's
// perimeter frame. Crossbars take the weight of the complete package.
export const localPlants=Object.keys(machineSpecs)
export function localPlant(k){
 const heat=k==='lMre'||k==='lGlass'||k==='lCast'
 B(0,0,.048,.915,.916,.096,ceramic,.039,.013)
 B(0,0,.102,.891,.865,.019,iron,.025)
 for(const s of both){
  B(s*.42,0,.41,.036,.05,.621,alloy,.005)
  strut([s*.42,.346,.099],[s*.42,0,.694],.031,.035,iron)
  B(s*.419,0,.115,.051,.839,.036,alu,.006)
  if(detailed)for(let i=-3;i<=3;i++)C(s*.419,i*.119,.137,.01,.011,steel,6)
  B(0,.417*s,.065,.85,.067,.088,dark,.008)
  for(const t of both)C(.39*t,.417*s,.117,.022,.034,alloy,6)
 }
 B(0,0,.702,.887,.045,.033,iron)
 B(0,0,.72,.861,.063,.007,alu)
 B(0,0,.727,.142,.16,.016,alloy,.003)
 if(heat){
  // Segmented refractory jacket, two feedthroughs and baffled radiator.
  const x=k==='lMre'?-.082:0,r=k==='lMre'?.248:.302
  group([x,0,0],0,()=>{
   C(0,0,.33,r,.433,firing,18)
   C(0,0,.562,r+.007,.054,ceramic,18,.011)
   for(const z of [.143,.257,.447,.518])C(0,0,z,r+.016,.022,alloy,18,.003)
   for(let i=0;i<12;i++)group([0,0,0],i*pi/6,()=>{
    B(r+.01,0,.331,.024,.04,.406,iron,.003)
    if(detailed)for(const z of [.143,.257,.447,.518])R([r+.021,0,z],[r+.029,0,z],.007,steel,6)
   })
   for(const s of both){
    const u=s*.093
    C(u,-.073,.605,.037,.073,iron)
    for(const z of [.591,.611,.631])C(u,-.073,z,.049,.01,glass)
    pipe([[u,-.073,.628],[u,-.073,.653],[u,.37,.653],[u,.37,.12]],.013,oxide)
   }
   if(k==='lGlass'){
    R([0,-r,.352],[0,-r-.057,.352],.082,alloy,24)
    R([0,-r-.055,.352],[0,-r-.06,.352],.065,'204968',24)
   }
   if(k==='lCast'){
    R([0,-r,.352],[0,-r-.064,.352],.035,alloy)
    C(0,-r-.058,.317,.026,.092,steel)
    B(0,-r-.06,.16,.304,.12,.095,ceramic,.009)
   }
  })
  if(k==='lMre'){
   B(.285,-.169,.319,.189,.164,.405,dark,.008)
   for(let i=0;i<8;i++)B(.285,-.249,.171+i*.041,.161,.057,.016,alu)
   pipe([[-.025,-.095,.574],[.227,-.095,.574],[.253,-.153,.516]],.024,iron)
  }
  B(0,.377,.377,.724,.052,.523,iron)
  if(detailed)for(let j=-6;j<=6;j++)B(0,.409,.378+j*.037,.714,.036,.008,alu)
 }else if(k==='lSieve')sieve()
 else if(k==='lFurnace')sinteringFurnace()
 else if(k==='lArm')transferArm()
 else if(k==='lExtruder')extruder()
 else if(k==='lBench')assemblyBench()
 else if(k==='lBelt'){
  for(let i=-4;i<=4;i++)R([i*.097,-.349,.209],[i*.097,.349,.209],.046,alloy)
  for(const s of both){
   B(0,s*.352,.193,.872,.051,.154,iron,.006)
   if(detailed)for(let i=-4;i<=4;i++)R([i*.097,s*.372,.209],[i*.097,s*.389,.209],.018,steel,8)
  }
 }else if(k==='lCoil'){
  for(const s of both){
   B(.313*s,0,.323,.125,.558,.425,firing,.014)
   R([.248*s,0,.413],[.207*s,0,.413],.211,alloy,24)
  }
  for(let i=-11;i<=11;i++)R([.018*i-.008,0,.413],[.018*i+.008,0,.413],.154,i%4?alu:glass,22)
 }else if(k==='lEbm'){
  for(const s of both)for(const t of both)B(.344*s,.343*t,.39,.046,.046,.554,iron,.004)
  B(0,0,.647,.743,.733,.057,alloy,.012)
  C(0,0,.517,.055,.207,iron)
  for(const z of [.422,.48,.538])C(0,0,z,.067,.017,oxide)
  C(0,0,.398,.019,.041,steel)
  B(0,0,.139,.635,.644,.053,alu,.004)
  R([-.13,.23,.463],[.13,.23,.463],.126,iron,22)
  for(const s of both)R([.133*s,.23,.463],[.152*s,.23,.463],.148,steel,22)
  pipe([[.13,.23,.55],[.13,0,.54],[0,0,.39]],.004,steel)
 }else{
  for(const s of both){
   B(0,.167*s,.176,.725,.084,.128,iron,.014)
   B(0,.167*s,.242,.724,.042,.018,steel)
  }
  B(-.245,0,.354,.197,.425,.433,firing,.01)
  R([-.147,0,.421],[-.051,0,.421],.122,steel,24)
  C(.173,.164,.404,.063,.316,alloy,16)
  B(.174,.021,.507,.16,.38,.086,alu,.011)
  C(.174,-.067,.396,.041,.169,iron)
  if(detailed)for(let i=0;i<6;i++)B(-.244,-.219,.28+.036*i,.137,.029,.012,iron)
 }
 for(const s of both)B(.257*s,-.451,.067,.123,.008,.042,stripe)
}
