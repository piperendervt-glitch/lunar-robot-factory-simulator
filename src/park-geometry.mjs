// Polar arrays. Right handed, metres, +Z up. The illuminated face is -Y.
// Levels 0 and 1 drop short fasteners and flanges but keep the same chords,
// foot centres, drum diameters and 40 individual sheets at every distance.
import {box as B,cyl as C,rod as R,along,lathe,group,loft,sheet} from './mesh.mjs'
import {parkHandle} from './park-space.mjs'

const sides=[-1,1],pi=Math.PI,tau=2*pi
const alloy='bdc4c8',steel='989491',cast='586574',rim='c3c5c1',foil='d9d7cf',
 white='f2f0e6',rubber='07090a',oxide='de511b',copper='b77943',ink='242d38',brass='e8aa42'
const girder=(a,b,w,d,k)=>along(a,b,h=>B(0,0,h*.5,w,d,h,k))
function circle(n,f){
 for(let i=0;i<n;i++)group([0,0,0],i*tau/n,()=>f(i))
}
function ring(low,high,r,w,c,n){
 lathe([[low,r-w],[low,r],[high,r],[high,r-w],[low,r-w]],c,n)
}
function flange(x,y,z,r,h,t,n=24){
 C(x,y,z,r,h,t,n,.009)
}
// The drive pinion is outside the ring, with its shaft parallel to the
// azimuth bearing. The motor and reduction casing remain on the fixed side.
function drive(){
 C(0,0,.92,1.083,.086,cast,64)
 ring(.964,1.075,1.101,.176,steel,64)
 circle(96,()=>B(1.119,0,1.019,.068,.033,.094,alloy))
 group([1.28,0,0],pi/12,()=>{
  C(0,0,1.018,.125,.107,copper,24)
  circle(12,()=>B(.147,0,1.018,.065,.033,.108,brass))
  C(0,0,1.026,.061,.151,steel,16)
  C(0,0,1.104,.045,.025,ink,6)
  C(0,0,.835,.184,.243,cast,20,.016)
  for(const z of [.737,.916])C(0,0,z,.196,.029,alloy,20)
  C(0,0,.513,.126,.41,steel,20)
  circle(16,()=>B(.134,0,.516,.048,.018,.354,alloy))
  flange(0,0,.312,.14,.074,ink)
 })
 B(1.1,0,.749,.82,.44,.071,cast,.06)
 for(const s of sides){
  girder([.9,.175*s,.38],[1.36,.175*s,.725],.056,.061,alloy)
  R([1.441,.039*s,.375],[1.26,.34*s,.32],.021,rubber,8)
  R([1.26,.34*s,.32],[.838,.477*s,.352],.021,rubber,8)
 }
}

export function chassis(level){
 const fine=level===2,n=[8,20,48][level]
 // A tapered drum carries the slewing bearing. Leave the inner volume for
 // the two conductors and the collector rings, not a solid metal plinth.
 lathe([[.17,.84],[.17,1.05],[.28,1.05],[.75,.896],[.95,.896]],cast,n)
 C(0,0,1.153,.98,.49,alloy,n)
 if(level){
  for(const z of [.224,.788,1.19,1.352])C(0,0,z,1.012,.064,steel,n)
  ring(1.284,1.31,1.003,.038,oxide,n)
  if(fine){
   drive()
   circle(32,()=>{
    C(.913,0,1.414,.031,.038,cast,6)
    C(.918,0,.829,.036,.032,rim,6)
   })
   circle(12,()=>B(.989,0,.496,.099,.036,.428,alloy))
  }else C(0,0,1.005,1.124,.124,steel,n)
  B(0,.946,.511,.59,.304,.47,white,.028)
  B(0,1.094,.512,.52,.039,.42,cast)
  if(fine){
   for(const s of sides){
    R([.084*s,1.107,.493],[.084*s,1.191,.493],.049,brass,16)
    R([.084*s,1.191,.493],[.084*s,1.203,.367],.027,ink,12)
    for(const v of sides)R([.208*s,1.106,.515+.164*v],[.208*s,1.134,.515+.164*v],.015,alloy,6)
    for(let i=0;i<5;i++)B(.294*s,.859+i*.049,.526,.055,.016,.284,steel)
   }
  }
 }
 // Web and flange plates end at the four adjustable jack cheeks.
 group([0,0,0],pi/4,()=>circle(4,()=>{
  B(2.672,0,.477,3.603,level?.078:.253,.313,level?steel:alloy)
  if(!level)return
  for(const s of sides)B(2.662,0,.477+.158*s,3.59,.292,.038,alloy)
  C(4.411,0,.477,.169,.391,cast,n/2)
  C(4.411,0,.713,.134,.096,steel,n/2)
  if(!fine)return
  for(const s of sides){
   girder([1,s*.469,.746],[2.23,s*.086,.515],.082,.068,rim)
   for(const x of [1.209,1.95,2.6,3.25,3.9,4.24])B(x,s*.086,.477,.032,.105,.291,rim)
   for(const x of [1.33,2.645,4.11]){
    B(x,.069*s,.658,.27,.111,.023,cast)
    for(const a of sides)C(x+.088*a,.069*s,.683,.023,.039,alloy,6)
   }
  }
  C(4.411,0,.78,.1,.051,brass,6)
  C(4.411,0,.811,.068,.033,ink,6)
  B(4.171,0,.666,.101,.286,.022,oxide)
 }))
}

// Bin at (+4,+4). Rotate by 90° for each of the other three corners.
// Its sole rests at the surveyed foot elevation, independently of the ring.
export function bin(level){
 const fine=level===2
 if(!level){
  B(0,0,.085,1.524,1.524,.17,cast)
  circle(4,()=>{
   sheet([[[.747,-.747,.111],[.747,.747,.111]],[[.747,-.747,1.024],[.747,.747,1.024]]],alloy)
  })
  B(-.784,-.784,.255,.354,.354,.214,alloy)
  return
 }
 C(0,0,.053,.685,.114,cast,fine?28:8)
 B(0,0,.126,1.564,1.564,.088,cast,.104)
 circle(4,()=>{
  B(.747,0,.583,.034,1.486,.858,alloy)
  B(.755,0,1.006,.084,1.492,.05,rim)
  B(.74,.74,.578,.094,.094,.898,cast)
  if(!fine)return
  for(const z of [.265,.779])B(.777,0,z,.034,1.48,.049,cast)
  for(let i=-2;i<=2;i++)B(.773,.266*i,.547,.039,.05,.719,steel)
  for(const y of sides){
   for(const z of [.268,.784,.95])R([.767,.734*y,z],[.812,.734*y,z],.022,alloy,6)
   B(.761,.585*y,.953,.043,.159,.06,oxide)
   girder([.801,.65*y,.253],[.801,0,.763],.034,.023,alloy)
  }
 })
 group([0,0,0],-3*pi/4,()=>{
  B(1.119,0,.219,.402,.331,.147,alloy)
  C(1.246,0,.35,.112,.399,rim,fine?16:8)
  // Forked cheek plates pin the jack to both faces of the corner post.
  for(const s of sides)girder([1.242,s*.097,.399],[.83,s*.351,.207],.104,.102,rim)
  if(fine){
   C(1.246,0,.306,.117,.077,copper,12)
   B(1.048,0,.472,.152,.239,.462,cast,.025)
   for(const s of sides)girder([1.102,s*.073,.484],[.843,s*.349,.205],.08,.085,alloy)
  }
 })
}

export function drawer(){
 // Latches open toward the rover approaching the NE foot from the north.
 B(0,.806,.663,.66,.129,.352,cast,.027)
 B(0,.872,.663,.614,.027,.319,white,.012)
 B(0,.889,.762,.586,.014,.042,oxide)
 for(const s of sides){
  B(.251*s,.895,.635,.032,.043,.11,steel)
  R([.155*s,.88,.64],[.155*s,.942,.64],.018,cast,8)
 }
 R([-.155,parkHandle.y,parkHandle.z],[.155,parkHandle.y,parkHandle.z],.02,alloy,10)
 R([0,.874,.556],[0,.921,.556],.033,brass,8)
}

// Stitched strips converge on a low mound. Heights are deviations from
// the current fill surface. Reuse the same soil map as the rover tray.
export function ballast(level){
 const n=[1,3,16][level]
 const jitter=(i,j)=>{
  let a=Math.imul(i+3,0x7feb352d)^Math.imul(j+17,0x846ca68b)
  a=Math.imul(a^(a>>>16),0x7feb352d)
  return (a^(a>>>15))/2147483648
 }
 const row=i=>Array.from({length:n+1},(_,j)=>{
  const x=2*j/n-1,y=2*i/n-1
  const r=Math.hypot(x+.073,y-.14)
  const h=level?.103*(.786-r)+.014*jitter(i,j)+.011*jitter(j+9,i):0
  const grain=level===2?.021:0
  return [.73*x+(Math.abs(x)===1?0:grain*jitter(i+24,j)),.73*y+(Math.abs(y)===1?0:grain*jitter(j+39,i)),h]
 })
 sheet(Array.from({length:n+1},(_,i)=>row(i)),white)
}

export function spills(){
 // Grains caught between the pressed rim and the corner reinforcement.
 // The fine runnels stop at the lip of the bin's own bottom tray.
 for(const d of [-1,1]){
  for(let i=0;i<17;i++){
   const x=d*(.04+.032*i),s=.014+.008*Math.cos(18*i)
   C(x,.762+.008*Math.sin(i),1.029,s,s*.72,'696660',5)
   if(i%3)continue
   B(x,.767,.88,.009,.009,.218,'6b6863')
   C(x,.775,.795,s,s*.81,'716d68',4)
  }
 }
}

function faceTruss(z,i,level){
 const s=i%2?-1:1
 const a=[-.6*s,-.6,z],b=[.6*s,-.6,z+2]
 if(!level){
  // Thin distant members are double-sided ribbons in their own planes.
  sheet([[a,[a[0]+.068,-.6,z]],[b,[b[0]+.068,-.6,z+2]]],alloy)
  sheet([[[-.6,-.6,z],[.6,-.6,z]],[[-.6,-.6,z+.061],[.6,-.6,z+.061]]],steel)
  return
 }
 B(.6,-.6,z+1,.084,.084,2,alloy)
 B(0,-.6,z+.062,1.17,.057,.061,rim)
 girder(a,b,.054,.042,alloy)
 if(level!==2)return
 B(.64,-.6,z+1,.014,.114,2,rim)
 B(.6,-.643,z+1,.096,.015,2,rim)
 // Tapered splice gusset plus the two fasteners on either side of a joint.
 const plate=y=>[[.394,y,z-.087],[.652,y,z-.087],[.652,y,z+.216],[.528,y,z+.216],[.394,y,z+.094]]
 loft([plate(-.649),plate(-.671)],cast)
 for(const d of [-.042,.154])R([.601,-.669,z+d],[.601,-.698,z+d],.024,rim,6)
 R([.459,-.669,z+.034],[.459,-.698,z+.034],.02,rim,6)
}

export function stage(level,i=0,z=0){
 circle(4,j=>faceTruss(z,j+i,level))
 if(!level)return
 for(const s of sides){
  // Builder wheel gauge 810 mm, against the back of the lattice.
  B(.405*s,.683,z+1,.062,.072,2,steel)
  if(level===2){
   B(.405*s,.726,z+1,.099,.017,2,alloy)
   B(.405*s,.638,z+.055,.179,.144,.098,cast)
   B(.405*s,.743,z+.044,.088,.016,.112,brass)
   B(.103*s,-.654,z+1,.027,.041,2,s>0?copper:ink)
   B(.103*s,-.682,z+.064,.061,.029,.076,white)
  }
 }
}

// Twenty nested shells. Each 2 m shell leaves 400 mm in its guide.
export function tube(level,i,z=0){
 const n=level===2?24:10,r=.5-.019*i
 if(!level){
  if(i%4===0)C(0,0,z+3.4,r,6.8,alloy,6)
  return
 }
 lathe([[z,r],[z+2,r],[z+2,r-.008],[z,r-.008]],i%2?alloy:foil,n)
 ring(z+1.918,z+2,r+.009,.034,cast,n)
 if(level===2){
  ring(z+1.937,z+1.97,r+.01,.018,brass,n)
  circle(4,()=>B(r,0,z+1.884,.029,.057,.111,steel,.008))
 }
}

export function head(level){
 B(0,0,.094,1.424,1.424,.189,cast,level?.095:0)
 B(0,-.384,.293,.56,1.975,.235,alloy)
 if(!level){
  B(0,-1.295,.352,.499,.383,.496,steel)
  return
 }
 // Split cheek plates carry the upper block. The wound cable and the
 // two flanges turn about the horizontal drum shaft.
 for(const s of sides){
  B(s*.222,-1.295,.352,.055,.383,.496,steel)
  R([.21*s,-1.312,.364],[.279*s,-1.312,.364],.073,brass,8)
  girder([s*.594,-.56,.151],[s*.208,-1.315,.195],.089,.114,rim)
  if(level===2){
   R([s*.16,-1.307,.363],[s*.192,-1.307,.363],.207,cast,20)
   R([s*.245,-1.312,.364],[s*.287,-1.312,.364],.046,alloy,6)
  }
 }
 R([-.18,-1.307,.363],[.18,-1.307,.363],.166,ink,level===2?20:8)
 if(level===2)for(let i=-6;i<=6;i++){
  const x=i*.024
  R([x-.008,-1.307,.363],[x+.008,-1.307,.363],.169,steel,16)
 }
}

export function crossbar(level,top){
 const sign=top?1:-1
 B(0,-1.153,.056*sign,12.16,.158,.112,alloy)
 // Central tie reaches the single telescopic post as well as the wider
 // pair of lattice chords. A pin locks the yoke when it reaches its stop.
 B(0,-.553,.049*sign,.143,1.143,.112,cast)
 if(!level)return
 C(0,0,.061*sign,.181,.136,alloy,12)
 B(0,-1.009,.369*sign,12.16,.095,.08,rim)
 for(let i=-10;i<10;i++){
  const z=k=>k%2?[k*.603,-1.153,.073*sign]:[k*.603,-1.009,.369*sign]
  girder(z(i),z(i+1),.042,.038,steel)
 }
 for(const s of sides){
  girder([.55*s,-.581,sign*.183],[1.786*s,-1.1,sign*.075],.126,.087,cast)
  B(.574*s,-.822,.213*sign,.169,.507,.275,steel)
  B(6.037*s,-1.157,.223*sign,.124,.206,.471,cast)
  if(level===2){
   for(let j=0;j<=4;j++){
    const x=(j+.92)*1.204*s
    B(x,-1.241,.056*sign,.122,.041,.101,cast)
    R([x,-1.25,.056*sign],[x,-1.279,.056*sign],.026,rim,6)
   }
   B(6.036*s,-1.258,.106*sign,.121,.033,.108,oxide)
   R([6.037*s,-1.301,.25*sign],[6.037*s,-1.001,.25*sign],.091,steel,16)
   R([6.037*s,-1.315,.25*sign],[6.037*s,-.98,.25*sign],.045,brass,6)
  }
 }
}

import {paneCentre} from './park-pose.mjs'
export {paneCentre}
export function hem(level){
 if(level<2)return // Pixel-filtered 40 mm hem on the sheet at distance.
 for(const s of sides){
  B(1.49*s,.01,0,.02,.041,2,alloy)
  B(0,.01,.99*s,2.978,.041,.019,steel)
  // Backing tapes and detachable paired leads at the outer hem.
  B(.96*s,.009,0,.035,.011,1.978,'f3f1e8')
  B(1.298*s,.036,.826,.184,.065,.117,ink,.017)
  R([1.298*s,.053,.787],[1.427*s,.056,.643],.013,copper,6)
  R([1.427*s,.056,.643],[1.467*s,.042,-.976],.018,rubber,6)
  R([1.249*s,.064,.788],[1.374*s,.068,.58],.014,brass,6)
  R([1.374*s,.068,.58],[1.42*s,.054,-.982],.014,copper,6)
  R([1.42*s,.054,-.982],[1.444*s,.041,-.996],.023,rubber,6)
  R([1.467*s,.042,-.976],[1.467*s,.042,-1.012],.025,brass,8)
  for(const p of sides){
   B(1.459*s,.008,.956*p,.084,.056,.082,alloy)
   R([1.458*s,-.032,.955*p],[1.458*s,.045,.955*p],.017,cast,6)
  }
 }
}

export function stays(level){
 for(const s of sides){
  if(!level){
   girder([.152*s,-1.301,33.67],[6*s,-1.077,30.18],.028,.028,alloy)
   continue
  }
  R([.152*s,-1.301,33.67],[6*s,-1.077,30.18],.019,alloy,6)
  R([6.037*s,-1.196,30.12],[6.037*s,-1.196,9.88],.019,steel,6)
  if(level===2){
   R([6.037*s,-1.196,10.12],[6.037*s,-1.196,10.45],.038,brass,10)
   R([6.037*s,-1.196,29.55],[6.037*s,-1.196,29.88],.038,brass,10)
   R([.082*s,-1.077,9.924],[.104*s,-.65,9.74],.021,s>0?copper:ink,8)
  }
 }
}

export function tower(level,earth){
 if(earth)for(let i=0;i<20;i++)tube(level,i,1+1.6*i)
 else{
  for(let i=0;i<16;i++)stage(level,i,1.4+2*i)
  if(!level)circle(4,()=>B(.6,.6,17.4,.092,.092,32,alloy))
 }
 group([0,0,33.4],0,()=>head(level))
 for(const z of [10,30])group([0,0,z],0,()=>crossbar(level,z===30))
 stays(level)
 if(level===2)for(let i=0;i<40;i++)group(paneCentre(i),0,()=>hem(level))
}
