// Near views of the same chassis, drivers, wrists and rail gear. All sections
// are in part space, in metres. The driven poses still come from hardware.mjs.
import {box as B,cyl as C,rod as R,group,tilt,along,loft,sheet,lathe} from './mesh.mjs'
import {RAIL} from './physics.mjs'
import {ROVER} from './power.mjs'
import {FOOT} from './sim.mjs'
import {teeth,toothAngle,halfBlade,sweep} from './tread-profile.mjs'

const alu='bdc4c8',ti='989491',steel='c3c5c1',white='f2f0e6',gold='e8aa42',silver='d9d7cf'
const dark='242d38',seal='111922',wire='292622',copper='b77943',blanket='f3f1e8'
const both=[-1,1],pi=Math.PI,tau=2*pi
const range=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
const polar=(a,r,z)=>[r*Math.cos(a),r*Math.sin(a),z]
function bolts(n,r,z,size,h,col=ti){
 for(let i=0;i<n;i++)C(...polar(tau*i/n,r,z),size,h,col,6)
}

// The cut width of each folded blade is constant in angle. Its two shoulders
// still reach the original drum envelope, including the 18-tooth datum.
export function bladeSection(z){
 const r=ROVER.D/2,b=ROVER.b/2
 const a=toothAngle-halfBlade-sweep*Math.abs(z)/b
 return [[-.035,r-.015],[-.018,r-.015],[-halfBlade,r],[halfBlade,r],[.018,r-.015],[.035,r-.015]]
  .map(([offset,radius])=>{
   const p=polar(a+offset,radius,z)
   p[0]=Math.min(p[0],r*Math.cos(toothAngle))
   return p
  })
}
export function wheel(){
 const b=ROVER.b/2
 // Opposite helices terminate under the rolled lip on either side. Open
 // cells show the spring leaves and the ground beyond the far side.
 for(const s of both){
  for(let i=0;i<36;i++){
   const strands=range(7,k=>{
    const a=i*tau/36+s*k*tau/36,z=(k-3)*(b-.006)/3
    return both.map(edge=>polar(a+edge*.010,.146+s*.0007,z))
   })
   sheet(strands,steel)
  }
  lathe([[b-.012,.142],[b-.012,.148],[b-.003,.148],[b,.145],[b,.135],
   [b-.003,.131],[b-.009,.131],[b-.012,.142]].map(([z,r])=>[s*z,r]),alu,36,0,s*tau)
  // A separate curved leaf on each side couples the hub and tread.
  for(let j=0;j<9;j++)group([0,0,0],j*tau/9,()=>{
   loft([[.044,0,.041],[.061,.008,.047],[.087,.011,.052],[.114,.006,.058],[.137,0,.065]]
    .map(([x,y,z])=>[[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>
     [x,s*y+.002*u,s*z+.005*v])),ti)
  })
  lathe([[.037,.048],[.039,.057],[.052,.057],[.055,.053],[.055,.037],
   [.059,.037],[.059,.029]].map(([z,r])=>[s*z,r]),alu,18,0,s*tau)
  C(0,0,s*.061,.031,.008,dark,18)
  C(0,0,s*.065,.026,.008,steel,12,.002)
  bolts(6,.045,s*.057,.004,.005,dark)
 }
 C(0,0,0,.049,.093,ti,18)
 for(let i=0;i<teeth;i++)group([0,0,0],i*tau/teeth,()=>{
  sheet([-b,0,b].map(bladeSection),alu)
 })
}

// Darts in the insulation terminate at the binding. A slightly irregular
// triangulation avoids repeating folds in adjacent bays. +Z faces out.
export function foldPoint(i,j,n,m,v,w){
 const edge=!j||!i||i===n||j===m
 return [(i+(edge?0:.24*v))/n-.5,(j+(edge?0:.29*w))/m-.5,
  edge?-1:-(.5+.26*v+.24*w)]
}
function wrap(width,height,n,m,depth,col,phase){
 const rows=range(m+1,j=>range(n+1,i=>{
  const [x,y,z]=foldPoint(i,j,n,m,Math.sin(i*71+j*31+phase),Math.sin(i*121-j*7+phase*2))
  return [width*x,height*y,depth*z]
 }))
 sheet(rows,col)
}

export function tub(scale=1){
 // Leave the space below the shoulders clear for the rocker and its axle.
 B(0,0,.359-.073*scale,.97*scale,.57,.146*scale,dark,.069,.023)
 B(0,0,.35,1.02,.706,.041,alu,.077,.006)
 B(-.003,0,.45,1.044,.697,.174,gold,.055,.023)
 group([.525,0,.45],pi/2,()=>tilt([0,0,0],pi/2,()=>wrap(.588,.132,16,5,.006,gold,0)))
 for(const s of both){
  const ends=[-.46,-.25,-.08,.17,.34,.46]
  tilt([0,.3575*s,.45],-s*pi/2,()=>{
   for(let j=1;j<ends.length;j++){
    const x=ends[j-1],w=ends[j]-x
    group([x+w/2,0,0],0,()=>wrap(w,.134,7,5,.009,gold,j+2*s))
   }
   // Lapped upper and lower seams captured under the vertical retainers.
   for(let t of both)B(0,t*.068,-.004,.925,.008,.011,ti)
   for(const x of ends){
    B(x,0,-.003,.012,.144,.012,copper)
    for(const y of [-.063,.063])C(x,y,.002,.004,.002,steel,6)
   }
  })
  B(.23,.359*s,.48,.19,.011,.064,white,.005,.001)
  B(.23,.366*s,.48,.126,.005,.035,'de511b',.003)
 }
}

// The knuckle and motor bosses keep the original pivot and attachment
// centres. Each arm is a web between two flanges, with leads clipped to it.
export function rocker(s,hub=.18){
 function pin(x,z,y0,y1,r){
  along([x,s*y0,z],[x,s*y1,z],l=>{
   C(0,0,(l-.011)/2,r,l-.011,ti,16,.003)
   C(0,0,l-.010,r*.88,.008,alu,16)
   C(0,0,l-.005,r*.62,.007,dark,16)
   C(0,0,l-.002,r*.45,.004,steel,12,.001)
   bolts(6,r*.75,l-.004,r*.081,.004,dark)
  })
 }
 function link(x,z,u,v,y){
  along([x,s*y,z],[u,s*y,v],l=>{
   B(0,-.007,l/2,.042,.019,l,alu,.003)
   for(const t of both)B(.018*t,0,l/2,.006,.047,l,white,.001)
   for(const t of both)C(.0035*t,.008,l/2,.0034,l-.038,t<0?wire:copper,6)
   for(const f of [.28,.72])B(0,.012,l*f,.032,.005,.011,ti)
  },[0,-s,0])
 }
 pin(.018,.42,.34,.45,.068)
 pin(-.209,.372,.323,.433,.05)
 link(-.209,.372,.018,.42,.403)
 link(.018,.42,.307,.376,.403)
 pin(.307,.376,.322,.428,.036)
 link(.307,.376,.418,hub,.346)
 for(const x of [-.418,0])link(x,hub,-.209,.372,.346)
 // The hub cap sits 69 mm inboard of the wheel centre.
 for(const x of [-.418,0,.418])pin(x,hub,.312,.457-.069,.048)
}

export function lamp(s){
 const y=.23*s
 B(.526,y,.42,.047,.146,.127,dark,.012,.006)
 along([.547,y,.42],[.614,y,.42],()=>{
  C(0,0,.025,.055,.05,alu,18,.005)
  // The powered bloom belongs to the existing SpotLight. In daylight
  // the unpowered reflector and the emitter substrate are visible.
  lathe([[.045,.049],[.063,.049],[.064,.045],[.064,.037],[.046,.037]],seal,24)
  lathe([[.061,.047],[.066,.045],[.066,.037],[.061,.037]],ti,24)
  lathe([[.063,.037],[.053,.026],[.051,.013]],steel,24)
  C(0,0,.052,.014,.005,white,12)
  C(0,0,.056,.008,.003,'ffd779',8)
  bolts(6,.041,.066,.002,.001,steel)
 })
}

// Opaque lens approximation. The dark iris masks a second curved glass
// zone. Both retain the original 26 mm clear radius and 5.5 mm sag.
export function stereo(y){
 along([.3245,y,1.125],[.379,y,1.125],()=>{
  C(0,0,.008,.042,.022,ti,24,.003)
  bolts(6,.038,.020,.0024,.003,dark)
  C(0,0,.020,.035,.017,gold,24)
  C(0,0,.035,.034,.027,seal,24,.002)
  for(let z of [.028,.033,.038])C(0,0,z,.035,.002,ti,24)
  lathe([[.044,.034],[.050,.032],[.052,.029],[.052,.027],[.051,.026],[.049,.026]],seal,24)
  // Absorbing stop and chamfered retaining rings behind the objective.
  lathe([[.049,.026],[.0499,.024],[.0508,.022],[.05155,.020]],'112333',32)
  lathe([[.05155,.020],[.05145,.018],[.05135,.013],[.052,.012]],'07090a',32)
  lathe([[.052,.012],[.0529,.010],[.05362,.008],[.0541,.006],
   [.0544,.003],[.0545,0]],'050911',32)
  lathe([[.0513,.028],[.05225,.027],[.05225,.026],[.051,.026]],ti,32)
 })
}

export function navPair(){
 B(.528,0,.45,.028,.202,.144,white,.009,.004)
 for(const s of both){
  along([.541,s*.057,.451],[.5595,s*.057,.451],()=>{
   C(0,0,.004,.039,.008,ti,16,.002)
   C(0,0,.011,.030,.012,seal,18)
   lathe([[.017,.024],[.0176,.019],[.0182,.010],[.0185,0]],'112333',24)
   bolts(4,.033,.009,.002,.002,dark)
  })
 }
}

export function radiators(){
 // The two arrays use a common folded blade section on a dark backing.
 function blades(w,h,count){
  B(0,0,-.009,w,h,.006,seal)
  for(let s of both){
   B(0,s*(h-.006)/2,-.001,w,.006,.022,ti)
   B(s*(w-.006)/2,0,-.001,.006,h-.012,.022,alu)
  }
  const pitch=(w-.012)/count
  for(let i=0;i<count;i++){
   const x=(i+.5-count/2)*pitch
   group([x,0,0],pi/2,()=>tilt([0,0,0],.64,()=>{
    B(0,0,0,h-.010,pitch*.87,.0025,'454e56')
    B(0,pitch*.40,-.001,h-.010,.002,.004,alu)
   }))
  }
 }
 group([.285,.084,.575],0,()=>blades(.37,.192,14))
 B(-.529,0,.445,.012,.492,.124,dark)
 group([-.542,0,.445],-pi/2,()=>tilt([0,0,0],pi/2,()=>blades(.506,.135,19)))
}

// The coax follows one of the tripod legs all the way to the feed horn.
export function dish(){
 B(-.41,.363,.579,.083,.085,.126,dark,.007,.003)
 C(-.41,.38,.789,.019,.321,alu,12)
 C(-.41,.38,.942,.035,.045,dark,16,.004)
 C(-.43,.38,.789,.003,.321,wire,6)
 for(const z of [.681,.86])C(-.41,.38,z,.023,.009,ti,12)
 tilt([-.41,.38,.968],-.7,()=>group([0,0,0],0,()=>{
  C(0,0,0,.047,.066,gold,16,.004)
  // Front face and backing share a rolled edge. Back ribs transfer the
  // load into the central boss without extending beyond the original rim.
  lathe([[.052,.153],[.038,.132],[.026,.109],[.016,.087],[.008,.062],[.003,.034]],white,18)
  lathe([[0,.034],[.005,.062],[.013,.087],[.023,.109],[.035,.132],[.049,.153]],alu,18)
  lathe([[.043,.149],[.043,.153],[.052,.153],[.052,.148]],ti,18)
  for(let j=0;j<6;j++)group([0,0,0],j*pi/3,()=>{
   R([.041,0,0],[.108,0,.019],.004,alu,5)
   R([.108,0,.019],[.15,0,.046],.004,alu,5)
   if(j%2)return
   C(.142,0,.044,.009,.012,ti,8)
   R([.143,0,.044],[0,0,.183],.004,steel,6)
   if(!j)R([.143,.005,.044],[0,.005,.183],.002,wire,5)
  })
  C(0,0,.193,.016,.03,gold,12)
  lathe([[.178,.007],[.158,.018],[.158,.021],[.162,.021],[.179,.011],[.183,.011]],steel,16)
  C(0,0,.177,.008,.004,seal,10)
 },.8))
}

export function bedWalls(){
 for(const s of both){
  // Folded sheet with inturned bottom and a separate rolled wear strip.
  B(-.25,.293*s,.631,.59,.010,.124,white,.004)
  B(-.25,.302*s,.691,.61,.035,.018,'de511b',.004,.002)
  B(-.25,.302*s,.583,.59,.028,.018,alu)
  B(-.25+.294*s,0,.631,.010,.576,.124,ti,.003)
  B(-.25+.294*s,0,.691,.012,.577,.018,alu,.003)
  B(-.55,.183*s,.62,.028,.05,.109,dark,.008,.003)
  for(let j=-1;j<=1;j++){
   const x=-.25+j*.221
   B(x,.312*s,.628,.011,.030,.11,ti)
   B(x,.324*s,.627,.029,.006,.112,alu)
   for(const z of [.585,.669])R([x,.322*s,z],[x,.327*s,z],.0045,dark,6)
  }
 }
}

// Gear case is coaxial with the solved pin. Relative rotation of each
// boom changes neither the number of facets nor their material assignment.
export function gear(p,v,k,col){
 along(p,p.map((x,i)=>x+v[i]),()=>group([0,0,0],0,()=>{
  lathe([[-1.08,0],[-1.08,1.37],[-1.03,1.56],[-.92,1.62],[.91,1.62],
   [1.15,1.6],[1.21,1.52],[1.21,0]],alu,16)
  lathe([[-.3,1.58],[-.27,1.81],[.27,1.81],[.30,1.58]],dark,10)
  C(0,0,-1.12,.92,.14,ti,12,.04)
  C(0,0,-1.19,.58,.04,steel,12)
  bolts(6,1.18,-1.13,.11,.12,dark)
  C(0,0,1.3,1.11,.22,gold,12,.06)
  C(0,0,1.45,.69,.20,col,12,.04)
  C(0,0,1.55,.42,.04,steel,10)
  bolts(8,1.35,1.26,.10,.12,dark)
 },k))
}

// Triangular webs carry the offset from the forearm to the wrist tube.
// The service leads and stay clips fit inside the former round section.
export function offsetLink(p,q,axis,r){
 along(p,q,l=>{
  for(const side of both){
   C(side*.66*r,0,l/2,.26*r,l,alu,8)
   C(side*.10*r,.45*r,l/2,.089*r,l,side>0?wire:copper,6)
  }
  for(const f of [.10,.50,.90]){
   B(0,.22*r,l*f,1.42*r,.22*r,.25*r,ti)
   B(0,.39*r,l*f,.44*r,.40*r,.21*r,white)
  }
  for(let j=0;j<4;j++){
   const x=(j%2?-.66:.66)*r
   R([x,0,l*(.1+.2*j)],[-x,0,l*(.3+.2*j)],.147*r,ti,6)
  }
 },axis)
}

export function harness(p,q,axis,side,r){
 // Pin as an orientation datum prevents cable flips on vertical booms.
 // Both leads pass under the bearing covers, ending inside the glands.
 along(p,q,l=>{
  C(0,0,l/2,r,l,blanket,12)
  for(const t of both){
   const x=t*.081*r,y=1.075*r
   C(x,y,l/2,.08*r,l-1.8*r,t<0?wire:copper,6)
  }
  for(let f of [.16,.84]){
   C(0,0,l*f,r*1.076,l*.094,gold,12)
   C(0,0,l*f,r*1.15,l*.036,ti,12)
   B(0,1.06*r,l*f,.45*r,.30*r,.40*r,dark)
  }
  for(let f of [.34,.53,.68])B(0,1.064*r,l*f,.46*r,.268*r,.25*r,steel)
 },axis.map(x=>-side*x))
}

export function spreader(b,span,col){
 group(b,0,()=>{
  B(0,0,0,.025,2*span,.045,ti)
  C(0,0,-.029,.053,.054,dark,16,.006)
  for(const s of both){
   B(0,0,s*.018,.075,2*span,.009,alu)
   B(0,.24*s,0,.08,.15,.051,col,.008,.003)
   // Ends bear on the same two rail shoulders as the coarse jaw.
   B(0,span*s,-.022,.131,.105,.06,blanket,.012,.004)
   for(const t of both){
    B(0,span*s+.03*t,-.046,.116,.022,.028,ti,.003)
    C(t*.044,span*s,.008,.011,.004,dark,8)
    C(t*.044,span*s,.013,.008,.006,steel,6)
    R([.022*t,0,0],[.022*t,span*s,0],.005,wire,6)
   }
  }
 })
}

export function bucketLiner(width=.6){
 const k=width/.6
 tilt([.105,0,.015],-pi/2,()=>{
  // The seams lie on the inside of the existing quarter-cylinder.
  for(const y of [-.218,-.109,0,.109,.218])
   lathe([[y*k-.006,.13],[y*k-.004,.12],[y*k+.004,.12],[y*k+.006,.13]],ti,10,pi/2,pi/2)
 })
 bucketTeeth(width)
}
export function bucketTeeth(width){
 const k=width/.6
 for(let i=-4;i<=4;i++){
  B(.132,.066*i*k,-.115,.026,.031,.02,ti,.004,.002)
  C(.125,.066*i*k,-.105,.0045,.004,dark,6)
 }
}

// Four steel wheels engage the rail. The two collector shoes on either
// side sit between the axles and feed the carriage bus through flexures.
export function railCar(i){
 const col=i?'377c94':'de511b'
 B(0,0,.119,.62,.742,.14,dark,.052,.019)
 B(0,0,.202,.62,.76,.094,alu,.045,.015)
 B(0,0,.249,.59,.728,.008,blanket,.038)
 for(const s of both){
  // Service covers for the two motor controllers sit inside the end lip.
  group([.318*s,0,.136],s*pi/2,()=>tilt([0,0,0],pi/2,()=>{
   for(const t of both){
    B(.149*t,0,-.007,.29,.134,.01,ti,.008)
    B(.149*t,.019,-.004,.269,.081,.006,white,.004)
    B(.149*t,-.04,-.005,.270,.024,.006,dark,.004)
    for(const u of both){
     C(.149*t+.12*u,.048,-.001,.004,.002,dark,6)
     C(.149*t+.12*u,-.011,-.001,.004,.002,dark,6)
    }
   }
  }))
  B(0,s*.369,.189,.64,.086,.089,col,.017,.006)
  for(const t of both){
   B(0,s*.408,.189+t*.039,.594,.019,.008,ti)
   B(.15*t,s*.414,.189,.012,.007,.071,alu)
   const x=RAIL.half*t,z=RAIL.radius
   along([x,s*.364,z],[x,s*.459,z],()=>{
    lathe([[0,0],[0,.061],[.012,.066],[.012,RAIL.flange],[.024,RAIL.flange],
     [.024,RAIL.radius],[.079,RAIL.radius],[.084,.076],[.084,.066],[.075,.06],
     [.075,.045],[.087,.045],[.087,0]],steel,24)
    C(0,0,.086,.04,.009,ti,16)
    C(0,0,.091,.027,.008,alu,16,.002)
    bolts(6,.052,.078,.004,.008,dark)
   })
   B(.125*t,.416*s,.011,.046,.040,.022,copper,.004)
   B(.125*t,.416*s,.047,.026,.024,.055,ti)
   B(.125*t,.403*s,.071,.042,.050,.013,alu)
   B(.125*t,.38*s,.097,.028,.036,.068,ti)
   B(.125*t,.374*s,.136,.036,.045,.027,alu)
  }
  // Gold-covered electronics pack, strap plates and paired power glands.
  group([-.19,s*.23,.287],0,()=>{
   B(0,0,0,.178,.172,.091,gold,.015,.006)
   for(const t of both){
    tilt([0,.092*t,0],-t*pi/2,()=>wrap(.14,.074,7,4,.007,gold,s+t))
    group([.095*t,0,0],t*pi/2,()=>tilt([0,0,0],pi/2,()=>wrap(.135,.074,6,4,.006,gold,s-t)))
    B(t*.065,0,0,.009,.184,.091,ti,.004)
   }
   B(0,0,.045,.14,.13,.007,alu,.008,.002)
   group([0,0,.0535],0,()=>wrap(.133,.123,6,4,.005,silver,s))
  })
  B(.225,s*.29,.267,.112,.083,.054,ti,.008,.003)
  for(let t of both){
   C(.225+t*.027,s*.29,.291,.012,.006,steel,8)
   const a=[.17,s*.29+t*.008,.268],b=[.102,s*.268+t*.008,.268]
   R(a,b,.005,t<0?wire:copper,6)
   R(b,[.054,s*.152+t*.008,.268],.005,t<0?wire:copper,6)
   R([-.103,s*.207+t*.008,.27],[-.07,s*.156+t*.008,.27],.005,wire,6)
  }
  for(const x of [-.025,.13])C(x,s*.32,.253,.005,.006,ti,6)
 }
 C(0,0,.267,.177,.044,ti,32,.008)
 C(0,0,.302,.13,.039,col,24,.004)
 C(0,0,.334,.099,.039,dark,24,.008)
 bolts(12,.149,.291,.009,.008,steel)
 bolts(8,.114,.324,.005,.006,ti)
}

// Starter and simple-mode frames use the same ceramic finish codes as
// masonry-view. Brace ends are carried right into the corner shoes.
export function frame(h){
 const clay='b4a79a',fired='958676',pale='d0c1aa'
 for(let i of both){
  for(let j of both){
   const x=FOOT.offset*i,y=FOOT.offset*j
   C(x,y,-h+.012,FOOT.r,.024,fired,12,.003)
   C(x,y,-h+.024,FOOT.r*.8,.012,clay,12,.003)
   B(x,y,-h/2,.062,.062,h-.07,clay,.009)
   B(.469*i,.469*j,-h/2,.018,.018,h-.10,pale,.003)
   for(let z of [-h+.055,-.045]){
    B(.441*i,.441*j,z,.111,.109,.096,fired,.012,.006)
    B(.479*i,.437*j,z,.039,.084,.057,pale,.005)
    B(.437*i,.479*j,z,.084,.039,.057,pale,.005)
   }
  }
  for(let z of [-h+.049,-.054]){
   B(.445*i,0,z,.058,.81,.074,clay,.006)
   B(0,.445*i,z,.82,.058,.074,clay,.006)
   for(let j of both){
    B(.445*i,0,z+j*.026,.072,.81,.014,pale)
    B(0,.445*i,z+j*.026,.82,.072,.014,pale)
   }
   B(0,.481*i,z,.68,.018,.026,fired)
   B(0,.492*i,z,.14,.02,.038,clay,.005)
  }
  const brace=(a,b)=>along(a,b,l=>B(0,0,l/2,.033,.031,l,clay,.005))
  for(let j of both){
   brace([.426*j,.44*i,-h+.063],[0,.44*i,-.054])
   brace([.44*i,.426*j,-.054],[.44*i,0,-h+.063])
  }
  B(0,.413*i,-.008,.976,.072,.033,fired)
  B(0,.413*i,.011,.975,.032,.013,pale)
  B(.405*i,0,-.009,.061,.766,.04,fired)
  B(.405*i,0,.014,.031,.758,.007,pale)
 }
}
