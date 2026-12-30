// Shell fittings. Local Y is positive into the building, with the
// outside pole of the southern end cap at zero for each entrance.
import * as T from 'three'
import {group,tilt,along,box as B,rod as R,cyl as C} from './mesh.mjs'
import {both,tau,beam,ring,cable,steel,alloy,white,edge,seal,dark,rim} from './heavy-geometry.mjs'
import {drum,wheel} from './excavator-shapes.mjs'
import {pressureLock,lockLights,entryPane,entrySpots,handling} from './future-hatch.mjs'
import {pressureTube,cargoPallet} from './future-airlock.mjs'
import {futureGround} from './future-plan.mjs'
import {hoist} from './future-machines.mjs'
import {model} from './assemblies.mjs'
import {firedFloor} from './future-floor.mjs'
import {hallRoof} from './future-hall-roof.mjs'
import {drain} from './future-bond.mjs'
import {moduleRows,solarBox} from './future-batches.mjs'
import {serviceRows,hallSignLamps,hallEnd,hallLamps,auxiliary,workBeam} from './future-room-light.mjs'
import {weatherVertices} from './weather-vertices.mjs'
import {suitModel} from './suit-model.mjs'
import {inspectors} from './future-inspectors.mjs'
import {roomBeams} from './future-task-lights.mjs'
import {panels,cosineBeam,coneBeam,guideBeam,aimPanel} from './future-emitters.mjs'
import {SENSOR} from './exposure.mjs'
import {MOON} from './physics.mjs'

const safety='e4a33a',oxide='b75631',shadow='303237',blue='4f6a75'
const face=(y,z,draw)=>tilt([0,y,z],tau/4,draw)
const add=(parent,m,x=0,y=0,z=0,angle=0)=>{
 m.position.set(x,y,z)
 m.rotation.z=angle
 parent.add(m)
 return m
}
function frame(parent,p,name){
 const f=add(parent,new T.Group(),p.x,p.y,p.z)
 f.name=name
 return f
}
function surfaces(kit){
 const palette=new Map()
 return (draw,detail=false,lamp,level)=>{
  const m=kit.mesh(draw,detail)
  if(lamp){
   if(!palette.has(lamp))palette.set(lamp,new T.MeshBasicMaterial({color:new T.Color(lamp).multiplyScalar(SENSOR*level)}))
   m.material=palette.get(lamp)
   m.castShadow=m.receiveShadow=false
   return m
  }
  const {dust,finish,position:p}=m.geometry.attributes
  for(let i=0;i<p.count;i++){
   const grit=Math.max(0,1-Math.max(0,p.getZ(i))/.94)
   dust.setX(i,.038+grit*grit*(.26+.07*Math.cos(8*p.getX(i)+p.getY(i))))
   finish.setY(i,142)
  }
  weatherVertices(m.geometry,'heavy',{})
  return m
 }
}
function handrail(x0,x1,y,z){
 for(const h of [.537,1.072])R([x0,y,z+h],[x1,y,z+h],.033,h>1?safety:alloy,8)
 const n=Math.ceil(Math.abs(x1-x0)/1.51)
 for(let i=0;i<=n;i++){
  const x=x0+(x1-x0)*i/n
  C(x,y,z+.54,.034,1.112,alloy,8)
  B(x,y,z+.041,.127,.112,.091,dark)
 }
}
function ladder(x,y,h){
 for(const s of both){
  const a=x+s*.312
  C(a,y,h/2+.5,.036,h+1.031,alloy,8)
  for(let z=.1;z<=h;z+=1.75)R([a,y,z],[a,y+.53,z],.041,steel,6)
 }
 for(let j=1;j<h/.312;j++)R([x-.312,y,j*.312],[x+.312,y,j*.312],.026,j%4?rim:safety,6)
}
// The reveal goes past the inner skin at the top corners, where the
// spherical end has the greatest setback. Cover the first cut tile.
function reveal(p,d,lip){
 const {width:w,height:h}=p.opening
 const r=p.radius-p.thickness
 const back=p.radius-Math.sqrt(r*r-w*w/4-Math.max(0,h-p.wall)**2)+.28
 const y=(back-d)/2,l=back+d
 for(const s of both){
  B(s*(w/2+lip/2-.071),y,h/2,lip+.142,l,h+.073,edge)
  B(s*(w/2-.153),y,h/2+.013,.053,l-.017,h,steel)
  for(const a of [back,-d]){
   B(s*(w/2+.328),a,h/2,.991,.219,h+.264,dark)
   B(s*(w/2+.734),a,h/2,.292,.332,h+.271,alloy)
  }
 }
 B(0,y,h+.54,w+lip*2,l,1.242,steel)
 B(0,y,h-.092,w-.313,l-.045,.072,shadow)
 B(0,y,.021,w-.035,l,.09,dark)
}

// Seven telescoping leaves stack into a shallow pocket overhead.
export function hallDoor(p){
 const {width:w,height:h}=p.opening
 const top=h+2.791
 reveal(p,2.01,1.213)
 B(0,-.598,top-.179,w+2.39,3.934,.395,dark,.091)
 B(0,-1.954,top+.043,w+2.756,1.536,.141,alloy)
 for(let i=0;i<7;i++){
  const y=-2.28+i*.277,z=h+1.049+i*.052
  B(0,y,z,w+.256,.243,2.075,i%2?steel:edge,.041)
  B(0,y,z-1.036,w+.352,.277,.084,i?steel:oxide)
 }
 for(let j=-4;j<=4;j++){
  const x=j*w/9
  B(x,-2.436,h+1.134,w/9-.056,.096,1.699,j%3?alloy:'a4a49f',.031)
  for(const s of both){
   B(x+s*(w/18-.113),-2.519,h+1.136,.097,.121,1.841,dark)
   for(const t of both)R([x+s*.873,-2.541,h+1.128+t*.798],[x+s*.873,-2.622,h+1.128+t*.798],.061,rim,6)
  }
  B(x,-2.507,h+.381,1.523,.087,.081,j%3?edge:oxide)
 }
 for(const s of both){
  const x=(w/2+.792)*s
  B(x,-2.245,h/2+.341,1.376,1.008,h+.93,dark,.105)
  B(x,-2.758,h/2+.191,1.117,.109,h+.458,steel)
  for(let n=0;n<8;n++){
   const z=.897+n*1.616
   B(x,-2.875,z,1.014,.171,1.551,n%3?alloy:edge,.052)
   B(x,-2.978,z-.623,1.063,.083,.15,n===1||n===7?oxide:dark)
   for(const t of both)for(const q of both)
    R([x+t*.405,-2.936,z+q*.564],[x+t*.405,-3.024,z+q*.564],.047,rim,6)
  }
  for(let j=0;j<7;j++)B(x-.789*s,-2.232+.28*j,h/2,.128,.117,h+.067,j%2?dark:rim)
  for(let j=-1;j<2;j++){
   const a=x+s*(.723+.115*j)
   cable([[a,.28,.364],[a,-1.382,1.26],[a,-1.382,h+.3],[a,-2.574,h+1.03]],.067,j?alloy:oxide)
  }
  B(x,-1.35,.254,1.963,4.161,.615,steel,.197)
  B(x,-2.195,h+1.361,1.779,1.923,2.219,edge,.182,.096)
  face(-2.949,h+1.375,()=>group([x,0,0],0,()=>{
   C(0,0,.241,.656,.381,steel,22)
   ring(.426,.522,.569,.092,rim,24)
   C(0,0,.481,.284,.157,oxide,12)
  }))
  ladder(x,-3.393,top+.09)
  B(x,-2.863,top+.044,1.494,.981,.138,dark)
  for(const rise of [2.139,10.224,12.151])
   B((w/2-.029)*s,-2.711,rise,.697,.381,.961,dark,.047)
  for(let j=0;j<=8;j++){
   const z=.843+j*1.458
   B((w/2-.201)*s,2.231,z,.123,7.513,.068,edge)
  }
  for(const y of [-2.719,1.671,5.662])B((w/2-.269)*s,y,h/2,.104,.188,h,dark)
  for(const x of [s*3.462,s*7.251])B(x,-1.975,h-.189,2.861,.838,.371,steel,.047)
 }
 handrail(-w/2,w/2,-2.645,top+.103)
 // Trim channels on the folded shutter cassette carry the enamel sign.
 for(const s of both){
  B(0,-2.747,14.51+s*.681,13.92,.154,.119,steel)
  for(let j=-2;j<=2;j++)B(j*3.05,-2.529,14.51+s*.681,.168,.344,.182,alloy)
 }
 entranceLights(false)
 for(const y of [-2.73,-2.47,5.82])B(0,y,.074,w-.6,.147,.029,rim)
}

// A free-standing runway keeps the bridge loads off the sintered vault.
const runway=14.41,track=16.352
function hallRails(p){
 for(const {x,y,u,v} of hallEnd)group([x,y,15.95],-Math.atan2(u,v),()=>{
  // Brackets extend to the curved lining, beyond the bridge's travel.
  B(0,2.72,0,.159,5.294,.153,steel)
  B(0,5.29,0,.624,.211,.568,alloy)
  beam([0,.24,.051],[0,5.01,1.036],.083,.104,alloy)
  B(0,0,0,1.54,.624,.393,dark,.042)
  B(0,-.294,0,1.556,.088,.461,alloy)
 })
 for(const s of both){
  // Side brackets, rather than hangers through the travelling bridge.
  B(s*6.36,-.55,10.59,.817,94.9,.339,steel)
  for(const y of serviceRows){
   B(s*6.36,y,10.451,.848,3.315,.241,dark)
  }
  for(const y of [-46,-39,38,45]){
   const h=p.wall+Math.sqrt((p.radius-p.thickness)**2-6.36**2-(Math.abs(y)-30)**2)
   C(s*6.36,y,(h+10.59)/2,.062,h-10.59,edge,6)
  }
 }
 const end=p.length/2-p.radius
 for(const s of both){
  const x=runway*s
  B(x,0,track-.572,.383,end*2,1.046,edge)
  for(const h of [track-1.115,track-.147])B(x,0,h,.856,end*2,.131,alloy)
  B(x,0,track-.061,.211,end*2-.18,.122,rim)
  for(let i=-3;i<=3;i++){
   const y=i*(end-.71)/3
   B(x,y,7.634,.239,.864,15.353,edge)
   B(s*(runway+6.36)/2,y,10.59,runway-6.36,.224,.273,alloy)
   beam([x,y,13.71],[s*6.36,y,10.59],.127,.084,steel)
   for(const t of both)B(x,y+t*.43,7.624,.813,.124,15.341,alloy)
   B(x,y,.412,1.481,1.787,.943,dark,.073)
   for(const z of [1.11,6.75,14.974])B(x,y,z,.971,1.134,.231,steel)
   for(const t of both){
    if(i*t<3)beam([x,y,11.657],[x,y+t*3.881,15.209],.307,.272,steel)
    for(const d of both)C(x+t*.6,y+d*.726,.892,.073,.203,alloy,6)
   }
   beam([x,y,3.26],[x+s*2.082,y,5.42],.253,.264,steel)
  }
  B(s*(runway+1.206),0,5.56,2.141,end*2,.302,steel)
  group([s*(runway+2.179),0,5.701],tau/4,()=>handrail(-end,end,0,0))
  ladder(s*(runway+1.168),-end-.348,5.76)
  for(let j=-5;j<=5;j++){
   const y=.179*end*j
   B(x,y,15.04,.636,2.341,.235,steel)
   B(s*(runway+1.2),y,5.318,.416,1.437,.235,dark)
   if(!(j%2))B(s*(runway+.68),y,16.072,1.286,1.782,.241,alloy)
  }
  // Service cabinets on the gallery. Each branch is a pair of
  // insulated conductors supported on the rear chord.
  for(const a of both)R([x+s*2.042,-end,4.682+.228*a],[x+s*2.042,end,4.682+.228*a],.091,a>0?blue:edge,8)
  for(let j=-5;j<=5;j++){
   const y=j*5.14
   B(s*(runway+1.753),y,4.83,.648,.203,1.225,steel)
   B(s*(runway+1.237),y,1.726,1.305,3.201,3.598,dark,.106)
   for(const a of both){
    B(s*(runway+.579),y+a*.792,1.774,.112,1.519,3.379,j%2?steel:alloy)
    for(let i=0;i<6;i++)B(s*(runway+.5),y+a*.792,2.456+i*.133,.081,1.25,.067,edge)
    B(s*(runway+.491),y+a*.182,1.617,.127,.088,.418,shadow)
   }
  }
 }
}
function hallBridge(){
 for(const s of both){
  const y=1.67*s
  B(0,y,.987,2*runway+.539,.451,1.237,safety)
  for(const z of [.364,1.61])B(0,y,z,2*runway+.704,.946,.147,z<1?oxide:edge)
  for(let i=-11;i<=11;i++)B(i*1.213,y,.972,.063,.729,1.123,steel)
  for(const t of both){
   const x=runway*t
   B(x,y,.547,1.105,2.494,.708,alloy,.118)
   for(const a of both)R([x-.63,y+a*.67,.319],[x+.63,y+a*.67,.319],.319,shadow,14)
  }
  B(s*5.06,y,.232,1.973,.791,.288,dark,.053)
 }
 for(let j=-10;j<=10;j++)B(1.384*j,0,.556,.156,3.812,.225,edge)
 B(0,0,1.935,4.512,4.518,.501,steel,.11)
 for(const s of both){
  R([-1.648,1.27*s,2.637],[1.648,1.27*s,2.637],.631,edge,24)
  for(let i=-6;i<=6;i++)R([i*.181,s*1.27,2.637],[i*.181+.093,s*1.27,2.637],.656,dark,18)
  B(1.987*s,0,2.69,.774,3.812,1.178,white,.051)
 }
}
const drop=10.04
function spreader(){
 for(const s of both)for(const t of both){
  R([s*.812,t*1.323,0],[s*.824,t*.391,-drop],.039,alloy,8)
  B(s*.824,t*.391,-drop,.363,.319,.589,safety,.063)
  R([s*.824,t*.391,-drop],[s*3.568,t*.391,-drop-2.43],.048,rim,6)
  B(s*3.568,t*.391,-drop-2.657,.281,.349,.752,oxide)
 }
 B(0,0,-drop,2.103,.762,.381,safety)
 for(const y of both){
  B(0,.391*y,-drop-2.889,9.37,.186,.726,edge)
  for(const t of both)B(0,.391*y,-drop-2.889+t*.364,9.37,.587,.073,rim)
 }
}

export function vestibule(p,rover,length,fine){
 reveal(p,1.948,.995)
 const {port:z,diameter}=rover,r=diameter/2,n=fine?36:16
 // A short pressure room. Pedestrians use the starboard door, leaving
 // the front face clear for an aligned rear-docking rover.
 B(0,-.414,2.244,4.064,3.837,4.554,edge,.17)
 B(0,-2.334,2.181,3.994,.231,4.369,alloy,.091)
 B(0,-.619,4.611,5.014,4.127,.319,dark,.149)
 B(0,-.681,4.805,4.931,4.263,.14,alloy,.138)
 for(const s of both){
  B(s*.434,-2.627,5.296,.099,.159,1.056,steel)
  beam([s*.434,-2.606,5.436],[s*.434,-2.049,4.827],.072,.071,alloy)
 }
 B(0,-1.543,.252,4.491,2.496,.612,steel,.131)
 for(const s of both){
  B(s*1.991,-2.137,2.349,.426,.825,4.41,dark)
  B(s*1.991,-2.588,2.221,.253,.144,4.164,rim)
  B(s*1.671,-2.478,2.331,.403,.267,2.873,steel,.046)
  B(s*1.572,-2.66,3.61,.612,.351,.358,dark,.032)
 }
 face(-2.449,z,()=>{
  const l=length-2.449
  ring(-.06,l,r-.044,.106,dark,n)
  ring(-.032,.161,r+.182,.293,steel,n)
  ring(l-.174,l-.032,r+.046,.184,alloy,n)
  ring(l-.034,l,r,.15,shadow,n)
  C(0,0,.072,r-.134,.073,steel,n)
  if(fine){
   for(let i=0;i<7;i++)ring(.157+i*(l-.327)/7,.186+i*(l-.327)/7,r+.034,.13,i%2?alloy:edge,n)
   for(let j=0;j<24;j++)group([0,0,0],tau*j/24,()=>{
    C(r+.096,0,.173,.026,.049,rim,6)
    C(r-.051,0,l-.021,.021,.037,edge,6)
    if(!(j%3))B(r+.068,0,l-.178,.11,.151,.247,steel)
   })
   B(0,0,.122,.092,1.697,.053,dark)
   for(const s of both)B(s*.491,0,.153,.067,.779,.091,safety)
  }
 })
 group([2.244,-1.095,0],tau/4,()=>{
  B(0,0,2.478,1.614,.381,2.61,dark,.058)
  B(0,-.216,2.464,1.353,.087,2.302,white,.041)
  B(.493,-.282,2.167,.054,.107,.526,oxide)
  B(0,-.714,1.241,1.911,1.389,.197,edge)
  for(const s of both){
   B(.835*s,-1.237,.557,.149,.218,1.44,steel)
   if(fine){
    group([.878*s,-1.309,1.311],tau/4,()=>handrail(0,1.199,0,0))
    R([.883*s,-1.292,2.381],[.883*s,-3.689,1.11],.037,safety,8)
    C(.883*s,-3.658,.621,.041,1.078,alloy,8)
   }
   beam([.812*s,-1.16,1.233],[.812*s,-3.565,.034],.164,.134,dark)
  }
  for(let i=0;i<7;i++)B(0,-1.506-.32*i,1.119-.161*i,1.757,.342,.094,i%2?steel:alloy)
 })
 if(!fine)return
 for(const s of both){
  for(let i=0;i<7;i++){
   const a=1.987*s,h=.497+i*.601
   B(a,-2.579,h,.409,.151,.056,dark)
   R([a,-2.632,h],[a,-2.707,h],.042,steel,6)
  }
  if(s<0)for(let i=0;i<4;i++){
   const a=(2.211+i*.093)*s
   cable([[a,-1.431,.11],[a,-1.431,.851],[a,-2.188,1.384],[a,-2.188,4.121],[a,-1.731,4.511]],
    .047,i===2?oxide:rim)
  }
 }
 for(let j=0;j<8;j++)B(j*.593-2.077,-.674,4.891,.082,3.962,.071,steel)
}

function plantEnd(p,fine){
 reveal(p,.751,1.036)
 const end=(p.length-p.tubeLength)/2
 B(0,(end-.68)/2,2.247,4.004,end+.743,4.464,dark,.094)
 B(0,-.798,2.313,4.17,.317,4.493,steel,.072)
 B(0,-.967,2.378,3.978,.106,3.894,shadow)
 face(-1.023,2.433,()=>{
  // A thick inspectable stack with a deep outer flange, frame rebate
  // and a dark band around the edge of the laminated pane.
  B(0,0,.033,3.552,3.774,.124,blue,.221)
  for(const s of both){
   B(1.786*s,0,.079,.198,3.892,.427,alloy)
   B(0,1.841*s,.079,3.572,.181,.427,edge)
   B(1.687*s,0,.133,.082,3.574,.177,seal)
   B(0,1.728*s,.139,3.398,.111,.189,seal)
  }
  B(0,0,.166,.123,3.61,.249,steel)
  for(const s of both)B(0,s*.591,.169,3.546,.086,.137,dark)
  if(!fine)return
  for(let j=-6;j<=6;j++)for(const s of both){
   C(1.774*s,j*.288,.303,.031,.064,steel,6)
   C(j*.271,1.837*s,.303,.032,.063,rim,6)
  }
  for(let j=-5;j<=5;j++)B(j*.308,0,.117,.042,3.481,.014,blue)
 })
 B(0,-.861,4.584,4.803,1.308,.181,alloy,.109)
 for(const s of both){
  B(s*.434,-1.201,5.094,.099,.159,1.024,steel)
  beam([s*.434,-1.164,5.367],[s*.434,-.637,4.634],.079,.075,alloy)
 }
 for(const s of both){
  B(2.327*s,-.842,2.287,.364,.479,4.651,edge)
  B(2.327*s,-1.135,2.283,.161,.149,4.671,rim)
 }
}
export function greenhouse(p){
 group([0,0,0],tau/4,()=>pressureTube({length:p.tubeLength,diameter:p.diameter},p.diameter/2,false))
 for(const s of both)R([0,s*(p.tubeLength/2-.109),p.diameter/2],[0,s*p.tubeLength/2,p.diameter/2],p.diameter/2-.089,steel,44)
}
function growLight(){
 face(-1.023,2.433,()=>{
  for(const s of both)for(let j=-1;j<=1;j++){
   B(s*.866,j*1.138,.107,1.582,1.107,.019,'ffffff',.061)
  }
 })
}
// Sign projectors are below the plate but above the clear opening.
function entranceLights(lit){
 for(const lamp of hallSignLamps){
  const [x,y,z]=lamp
  if(!lit){
   B(x,-3.233,13.061,.096,1.843,.082,steel)
   B(x,-2.422,13.196,.211,.319,.391,alloy)
   for(const s of both)B(x+s*.375,y-.058,13.112,.041,.119,.186,steel)
  }
  along([x,y,z],[x,y+1,z+1],()=>{
   if(lit)lit(0,0,0,.647,.149,.023,cosineBeam(lamp))
   else{
    B(0,0,-.066,.738,.206,.112,dark,.022)
    B(0,-.095,.017,.721,.031,.067,alloy)
   }
  })
 }
}
// Keep the original glass envelopes. The existing small front face
// has its own prismatic aperture, fed by the last cell of each row.
function strips(lit){
 for(const lamp of hallLamps){
  const [x,y,z,a,b]=lamp,[main,end]=roomBeams(lamp).map(cosineBeam)
  if(z===15.73||z===16.17){
   group([x,y,z],-Math.atan2(a,b),()=>lit(0,0,0,1.373,.372,.063,main))
  }else if(z===10.27){
   lit(x,y,z,.643,2.994,.19,main)
   lit(x,y-1.482,z,.646,.052,.31,end)
  }else if(z===12.61)lit(x,y,z,2.663,.652,.091,main)
  else if(z===14.91)lit(x,y,z,.571,2.177,.093,main)
  else if(z===5.19)lit(x,y,z,.343,1.279,.081,main)
  else lit(x,y,z,.54,1.68,.159,main)
 }
}
function fittings(root,plan,mesh){
 const ports=[],bank=new Map(),r=plan.rovers[0]
 for(const p of [...plan.homes,...plan.greenhouses]){
  if(!p.opening&&!p.building)continue
  const greenhouseEnd=!!p.diameter
  const f=frame(root,p,greenhouseEnd?'greenhouseEnd':'vestibule')
  const y=-p.length/2
  const rover=p.rover&&plan.rovers.find(q=>q.x===p.x&&Math.abs(q.y-p.y-y)<10)
  const d=rover?p.y+y-rover.y-rover.length/2:2.973
  const key=greenhouseEnd?'plant':rover?'dock':'free'
  if(!bank.has(key)){
   const pattern=fine=>mesh(()=>{
    if(greenhouseEnd)plantEnd(p,fine)
    else if(rover)vestibule(p,r,d,fine)
    else pressureLock(fine)
    group([0,p.radius,0],-.6,()=>drain(p,fine))
   })
   bank.set(key,{body:pattern(false),near:pattern(true),
    tube:greenhouseEnd?mesh(()=>greenhouse(p)):null,
    lens:greenhouseEnd?mesh(growLight,false,0xffac80,.195):!rover?mesh(lockLights,false,0xfff4e1,1/SENSOR):mesh(()=>{
     for(const s of both)B(s*1.571,-2.861,3.578,.527,.086,.195,'ffffff')
    },false,0xffeed4,.58)})
   if(key==='free'){
    const {near,lens}=bank.get(key)
    handling(near.geometry)
    entryPane(lens.material,SENSOR/136000)
   }
  }
  const a=bank.get(key)
  const part=add(f,a.body.clone(),0,y)
  const tube=a.tube?add(f,a.tube.clone()):null
  const lens=add(f,a.lens.clone(),0,y)
  ports.push({part,lens,tube,a,v:new T.Vector3(p.x,p.y+y,p.z+2.42)})
 }
 const batch=moduleRows(root,ports.flatMap(({part,lens})=>[part,lens]))
 root.userData.visitGeometry=()=>[...bank.values()].flatMap(q=>[q.body.geometry,q.near.geometry])
 return (eye,g)=>{
  for(const {part,lens,tube,a,v} of ports){
   const d=eye.distanceTo(v)
   part.visible=lens.visible=true
   part.geometry=d<(g.density>1?62:27)?a.near.geometry:a.body.geometry
   if(tube)tube.visible=d<80
  }
  batch()
 }
}

// Return of wear parts to the maintenance bays: supported bucket drums,
// axle sets, spare tyres and a stack of steel awaiting the bridge.
function maintenance(samples){
 const cradle=(x,y,w,l)=>{
  for(const s of both){
   B(x,y+.37*l*s,.148,w,.427,.282,steel,.062)
   B(x,y+.37*l*s,.265,w,.489,.075,oxide)
   for(let i=-2;i<=2;i++)samples.push([x+w*i/5,y+.37*l*s,.527,.82])
  }
  B(x,y,.352,w-.18,l,.197,dark,.092)
 }
 for(const y of [-20,-14,-8]){
  const x=9.96
  cradle(x,y,4.961,4.271)
  for(const s of both){
   tilt([x+s*1.09,y,1.338],tau/4,()=>drum(1))
   for(const t of both){
    B(x+1.09*s+.785*t,y,.618,.176,3.811,.358,edge)
    for(const u of both)B(x+1.09*s+.87*t,y+1.811*u,.838,.104,.178,.877,safety)
   }
  }
 }
 for(const y of [-18,-12,2,14,25]){
  const x=-10.233
  cradle(x,y,4.543,4.138)
  for(const s of both)for(const t of both){
   const a=x+t*1.133,b=y+s*.866
   tilt([a,b,1.543],tau/4,()=>wheel(1))
   for(const u of both)B(a+u*.924,b,.612,.224,1.057,.338,safety)
  }
 }
 for(const y of [2,16,28])for(const s of both){
  const x=9.889
  B(x,y+s*3.913,.317,4.874,.443,.615,dark)
  for(let k=-3;k<=3;k++){
   samples.push([x+.67*k,y+s*3.913,.67,.787])
   const a=x+.59*k
   B(a,y+s*2.5,1.076,.191,5,1.01,edge)
   for(const t of both)B(a,y+s*2.5,1.076+.483*t,.561,5,.107,rim)
  }
 }
 for(const y of [-9.3,11.6]){
  for(const s of both){
   B(s*3.115,y,.592,.712,4.03,1.187,dark,.052)
   B(s*3.115,y,1.219,.867,4.173,.147,safety)
   for(let j=-2;j<=2;j++)samples.push([s*3.115,y+j*.7,.666,.89])
  }
  for(let i=0;i<3;i++)for(let j=0;j<3;j++){
   const b=y+1.189*(i-1),z=1.669+j*.731
   B(0,b,z,9.37,.186,.726,edge)
   for(const t of both)B(0,b,z+.326*t,9.37,.845,.073,alloy)
   for(const t of both)B(3.731*t,b,z,.106,.88,.732,oxide)
  }
 }
}

// Each footlight is clamped to a lower chord of the working boom. Use
// the same end pin and paid-out line as the lifting model. The camera
// only assigns the three close-range light slots, never the fixtures.
function lighting(plan,root,hall,mesh,kit){
 const cranes=plan.cranes.filter(c=>c.target)
 const work=plan.homes.find(p=>p.building)
 // The original three working spots are 9, 15 and 38 times the
 // solar reference in cd. Inverting the integral of Three's cubic
 // penumbra at 150 lm/W gives these equivalent individual ratings.
 const fixtures=[],rating=[15078.2322,25130.3870,53944.4617]
 if(work&&cranes.length>=2)for(const [i,c] of [cranes[0],cranes[1],cranes[0]].entries()){
  const u=(i===2?6:9)/14,{reach,tip}=hoist(c,0)
  const dx=c.target.x-c.x,dy=c.target.y-c.y
  const x=c.x+u*dx,y=c.y+u*dy,z=tip-(1-u)*Math.sqrt(c.arm*c.arm-reach*reach)
  const a=Math.atan2(dy,dx)
  add(root,mesh(()=>{
   B(0,0,0,.241,1.339,.152,steel)
   B(0,0,-.214,.841,1.073,.359,dark,.071)
   for(const s of both)B(.371*s,0,-.226,.098,1.089,.353,oxide)
  }),x,y,z,a)
  const cone=i===2?.977:1.069,tint=i===2?0xffe9c2:0xe6f3ff
  const head=coneBeam([0,0,-1],rating[i]*150,cone,.65)
  const lens=add(root,panels(kit,'boomLens',tint,lit=>lit(.125,0,-.403,.632,.948,.082,head)),x,y,z,a)
  fixtures.push({x,y,z:z-.46,c,cos:Math.cos(a),sin:Math.sin(a),cone,tint,head,lens})
 }
 return (eye,t,aim)=>{
  // Keep the flux and direction of the visible optic independent
  // of which of the three near-field spots the renderer can shade.
  for(const [i,l] of fixtures.entries()){
   const p=i===2?{x:work.x-work.radius,y:work.y-6,z:work.z+4.1}:hoist(l.c,t)
   l.target=[p.x,p.y,p.z+(i===2?0:.34)]
   const dx=p.x-l.x,dy=p.y-l.y
   aimPanel(l.lens,0,[l.cos*dx+l.sin*dy,-l.sin*dx+l.cos*dy,l.target[2]-l.z])
  }
  // Three live spot slots. Combine the three diffusers of a side
  // bracket into one source at their centroid. The cubic penumbra
  // integrates to half the cosine interval between the inner and
  // outer cones. aim() measures intensity in solar units.
  for(const h of plan.homes){
   if(h.rover)continue
   const {x,z}=h,y=h.y-h.length/2
   const range=Math.hypot(eye.x-x,eye.y-y+5,eye.z-z-2)
   if(range>=26)continue
   const {top,side}=entrySpots,k=Math.min(1,(26-range)/6)/136000
   aim(0,root,x,y-8.92,z+3.69,x,y-7.21,z+1.18,0xfff4e1,k*top.peak,top.angle,12)
   for(const s of both)
    aim(s<0?1:2,root,x+s*3.23,y-3.313,z+2.28,x+s*1.79,y-3.04,z+1.96,0xfff4e1,k*side.peak,side.angle,10)
   return true
  }
  const d=eye.distanceTo(hall.position)
  if(d>=116&&d<194&&kit.street){
   // Keep the inspection bay lit through the open door from the stop.
   kit.street(eye,aim)
   aim(1,hall,-6.36,-46,10.09,1,-37,1.3,0xfffaf3,workBeam(auxiliary.hall,1.13,.65),1.13,28)
   return true
  }
  if(d<116){
   const f=Math.min(1,(116-d)/26)
   const y=-7.768+7.63*Math.sin(.099*t)
   const pitch=.179*(plan.hall.length/2-plan.hall.radius)
   aim(0,hall,-6.36,-46,10.09,1,-37,1.3,0xfffaf3,workBeam(auxiliary.hall,1.13,.65),1.13,28)
   aim(1,hall,runway,-pitch,14.849,-3,5,4.6,0xfff6ea,workBeam(auxiliary.hall,1.071,.65)*f,1.071,42)
   aim(2,hall,5.06,y+1.67,track-.036,-2.5,y,4.6,0xdce9ff,workBeam(2*auxiliary.crane,.913,.65)*f,.913,33)
   return true
  }
  if(!fixtures.length)return false
  const distance=Math.hypot(eye.x-work.x,eye.y-work.y,eye.z-work.z)
  if(distance>=111)return false
  const f=Math.min(1,(111-distance)/22)
  for(const [i,l] of fixtures.entries())
   aim(i,root,l.x,l.y,l.z,...l.target,l.tint,l.head.peak*f/136000,l.cone,i===2?27:18)
  return true
 }
}

// Staged deliveries on the north shoulder of the service lane. The
// skids sit on the cross slope and stop short of the roll-up door.
export const deliveries=[[624.5,-2113.82,2],[626.89,-2113.93,2],[629.26,-2113.71,1]]
export function hallDeliveries(){
 for(const [x,y,n] of deliveries){
  const bank=Math.atan(futureGround(x+.5,y)-futureGround(x-.5,y))
  group([x,y,futureGround(x,y)-.021],Math.PI/2,()=>tilt([0,0,0],-bank,()=>{
   group([0,0,0],-Math.PI/2,()=>cargoPallet(0,0,1,n))
  }))
 }
}
export function ports(plan,kit){
 const root=new T.Group(),p=plan.hall,hall=frame(root,p,'hallFittings')
 const mesh=surfaces(kit),end=-p.length/2
 kit.baseLighting=lighting(plan,root,hall,mesh,kit)
 const rooms=fittings(root,plan,mesh)
 const staged=solarBox(add(root,mesh(hallDeliveries)))
 staged.name='hallDeliveries'
 const door=add(hall,mesh(()=>hallDoor(p),true),0,end)
 door.name='hallDoor'
 const crown=solarBox(add(hall,mesh(()=>hallRoof(p))))
 crown.name='hallRoof'
 const inside=add(hall,mesh(()=>hallRails(p),true))
 const samples=[[-7.772,-25,.372,.73],[-5.3,-26.61,.547,.88],[5.64,-15.23,.361,.71]]
 for(const s of both)for(let i=-3;i<=3;i++)samples.push([runway*s,i*(p.length/2-p.radius-.71)/3,1.257,.88])
 const cargo=add(hall,mesh(()=>maintenance(samples)))
 const floor=add(hall,firedFloor(kit,p,samples))
 for(const part of [inside,cargo,floor])solarBox(part)
 const tender=add(hall,model('rover',kit.metal),-5.3,-26.61,.001,1.36)
 const bridge=add(hall,mesh(hallBridge,true))
 const load=add(hall,mesh(spreader,true))
 bridge.name='hallCrane';load.name='hallLoad'
 add(bridge,panels(kit,'hallCraneLens',0xdce9ff,lit=>{
  for(const s of both)lit(s*5.06,1.67*s,.074,1.791,.713,.104,
   coneBeam([-2.5-5.06*s,-1.67*s,4.6-track+.036],auxiliary.crane*150,.913,.65))
 }))
 add(hall,panels(kit,'hallLenses',0xfffbf4,strips))
 add(hall,panels(kit,'hallProjectors',0xfffbf3,entranceLights),0,end)
 add(hall,panels(kit,'hallDoorLights',0xff8124,lit=>{
  for(const s of both)for(const h of [2.139,10.224,12.151])
   lit(s*(p.opening.width/2-.231),end-2.882,h,.238,.217,.712,guideBeam([0,-1,-.125],12))
 }))
 const inspector=inspectors(suitModel({far:true,person:5}))
 const team=plan.teams.hall.map((q,i)=>add(hall,inspector(i+2),...q))
 const lobby=plan.homes[0]
 const entrants=[[-.34,-6.47,.211,-.29],[.56,-7.89,0,.51]].map(([x,y,z,a],i)=>{
  const o=add(root,inspector(i+4),lobby.x+x,lobby.y-lobby.length/2+y,lobby.z+z,a)
  o.name='boarder'
  return o
 })
 const observer=new T.Vector3()
 function update(eye,frame,g){
  rooms(eye,g)
  const t=frame.time,w=.099,w0=Math.sqrt(MOON.g/drop)
  const y=-7.768+7.63*Math.sin(w*t)
  bridge.position.set(0,y,track)
  load.position.set(0,y,track+2.61)
  load.rotation.x=7.63*w*w/(MOON.g-drop*w*w)*(Math.sin(w*t)-w/w0*Math.sin(w0*t))
  const d=eye.distanceTo(hall.position)
  crown.visible=d<(g.tourVR?255:540)
  inside.visible=bridge.visible=load.visible=d<(g.density?536:211)
  floor.visible=d<(g.density?260:121)
  cargo.visible=d<(g.tourVR?91:g.density?217:121)
  tender.visible=d<90
  for(const o of entrants){
   o.visible=eye.distanceToSquared(o.position)<85**2
   if(o.visible)o.userData.inspect(t)
  }
  for(const o of team){
   observer.addVectors(hall.position,o.position)
   o.visible=eye.distanceToSquared(observer)<(g.density?158:83)**2
   if(o.visible)o.userData.inspect(t)
  }
 }
 return {root,update}
}
