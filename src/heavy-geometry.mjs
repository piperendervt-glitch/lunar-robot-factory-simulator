// Chassis stock is shared by the outdoor machines. +X forward, +Y port,
// Z up. Rotating stock is machined about local Z before mounting on a pin.
import {box as B,cyl as C,rod as R,group,tilt,along,lathe,sheet,loft} from './mesh.mjs'
import {facing} from './building-finish.mjs'

export const steel='989491',rim='c3c5c1',alloy='bdc4c8',dark='454e56',seal='292622',
 foil='d9d7cf',cloth='dcdcd8',safety='bc8260',white='dcdddb',edge='8a949d'
export const both=[-1,1],tau=2*Math.PI
export function ring(lo,hi,r,t,color,n,b=0){
 const bore=r-t
 lathe(b?[[lo,bore],[lo,r-b],[lo+b,r],[hi-b,r],[hi,r-b],[hi,bore],[lo,bore]]:
  [[lo,bore],[lo,r],[hi,r],[hi,bore],[lo,bore]],color,n)
}
export const beam=(a,b,w,d,k)=>along(a,b,h=>B(0,0,h*.5,w,d,h,k))
export function cable(points,r,k=seal){
 for(let i=1;i<points.length;i++)R(points[i-1],points[i],r,k,6)
}
function around(n,fn){
 for(let i=0;i<n;i++)group([0,0,0],tau*i/n,()=>fn(i))
}
export function wheel(l,turned=false){
 const fine=l===2,n=turned?48:[10,16,36][l]
 if(!l){
  C(0,0,0,1.1,.8,steel,32)
  C(0,0,.406,.48,.02,alloy,n)
  return
 }
 // Open, woven tyre. Separate hoops and diagonal tapes keep the bright
 // tread faces distinct from the air gaps when viewed end-on.
 for(const s of both){
  const z=s*.347
  ring(z-.038,z+.038,1.067,.157,dark,n,turned?.011:0)
  if(fine){
   ring(z-.043,z+.043,.945,.056,steel,n)
   ring(z+.035*s-.012,z+.035*s+.012,1.036,.023,rim,n)
   ring(z-.019,z+.019,.892,.033,edge,n)
  }
 }
 const k=32
 for(let i=0;i<(fine?9:3);i++){
  const z=(i-(fine?4:1))*(fine?.073:.178)
  lathe([[z-.011,1.047],[z+.011,1.047]],steel,n)
 }
 if(fine)for(const s of both)around(k,()=>{
  sheet(Array.from({length:8},(_,i)=>both.map(d=>{
   const a=i*.098*s+d*.009
   return [1.051*Math.cos(a),1.051*Math.sin(a),.1*i-.35]
  })),rim)
 })
 around(k,i=>{
  for(const s of both){
   tilt([1.066,0,s*.192],s*.29,()=>{
    B(-.007,0,0,.082,.064,.409,i%4?edge:steel)
    if(fine){
     B(-.026,0,0,.019,.11,.413,dark)
     B(.031,-.013,0,.009,.044,.381,rim)
    }
   })
  }
 })
 // A reduction motor in the hub, not a solid disc. The load path runs
 // from the tyre shoulder along paired, dished spokes to the bearing.
 around(fine?12:8,()=>{
  for(const s of fine?both:[1]){
   beam([.342,-.095,.19*s],[.94,.046,.342*s],fine?.097:.143,.086,edge)
   if(fine){
    beam([.353,-.095,.226*s],[.916,.046,.381*s],.146,.021,steel)
    B(.916,.04,s*.34,.121,.157,.089,dark)
   }
  }
 })
 C(0,0,0,.366,.608,dark,n)
 C(0,0,.326,.43,.091,steel,n,turned?.012:0)
 C(0,0,.37,.26,.057,edge,n,turned?.008:0)
 if(fine){
  ring(.398,.418,.251,.037,rim,turned?n:24,turned?.006:0)
  ring(.369,.38,.417,.013,dark,turned?n:32)
  ring(.369,.384,.32,.053,seal,turned?n:32)
  C(0,0,.41,.112,.03,steel,turned?n:12,turned?.005:0)
  C(0,0,.436,.091,.022,dark,6)
  around(12,i=>{
   C(.351,0,.379,.027,.031,steel,6)
   C(.995,0,.391,.021,.02,rim,6)
   if(i%2)C(.16,0,.404,.017,.022,rim,6)
  })
  around(6,()=>B(.388,0,-.032,.088,.12,.544,steel))
  B(.011,0,.451,.079,.021,.01,safety)
 }
}

// Segmented shell between two end rings. Each slot has a leading lip,
// a recessed ramp, and teeth backed by a folded gusset, leaving the
// accumulated regolith visible through the apertures.
export function drum(l,turned=false){
 const fine=l===2,n=turned?64:[10,20,44][l]
 if(!l){C(0,0,0,.9,3.5,steel,n);return}
 for(const s of both){
  C(0,0,1.724*s,.807,.052,edge,n,turned?.011:0)
  if(fine){
   ring(s*1.704-.024,s*1.704+.024,.857,.117,rim,n,turned?.009:0)
   C(0,0,1.752*s,.512,.015,dark,turned?n:32,turned?.005:0)
   if(turned){
    ring(s*1.759-.008,s*1.759+.008,.503,.026,steel,n)
    ring(s*1.762-.012,s*1.762+.012,.367,.061,alloy,n,.006)
    ring(s*1.762-.006,s*1.762+.006,.448,.041,seal,n)
   }
   around(12,i=>{
    B(.578,0,1.762*s,.401,.086,.032,i%2?steel:rim)
    C(.712,0,1.782*s,.021,.021,steel,6)
   })
  }
 }
 around(8,j=>{
  const d=tau/8
  const wall=[[-1.705,.8]]
  if(turned){
   // Two uneven, circumferential wear paths on each bucket. Cutting
   // back 3-5 mm turns the reflected ray on the lip of the groove.
   for(let k=0;k<4;k++)for(const s of both){
    const phase=1.44*k+3.17*s
    const at=(k-1.5)*.85+.21*s+.052*Math.cos(phase)
    const width=.037+.011*Math.sin(phase)
    wall.push([at-width,.8],[at,.796+.001*Math.sin(phase+j)],[at+width,.8])
   }
  }
  wall.push([1.705,.8])
  lathe(wall,j%3?steel:edge,turned?7:fine?6:3,.127,d-.245)
  // Curled throat. The lower flange folds into the drum, behind the
  // cutting lip. Stagger alternate rows instead of a continuous blade.
  for(let b=0;b<4;b++){
   const z=(b-1.5)*.85
   tilt([0,0,z],(j%2?.036:-.036),()=>{
    sheet([[.683,-.208],[.775,-.116],[.862,-.026],[.886,.079]].map(([x,y])=>
     both.map(s=>[x,y,.413*s])),j%2?alloy:steel)
    B(.889,.055,0,.019,.074,.821,edge)
    if(turned){
     // The return folds behind the throat. A weld closes the heel,
     // leaving an open pocket between neighbouring transverse ribs.
     sheet([[.793,.101],[.704,.083],[.622,-.097],[.683,-.208]].map(([x,y])=>
      both.map(s=>[x,y,.408*s])),dark)
     C(.868,.015,0,.014,.806,steel,6)
    }
    if(!fine)return
    for(const s of both){
     loft([.394*s,.416*s].map(u=>[[.708,-.093,u],[.786,-.185,u],[.888,.085,u],[.796,.13,u]]),edge)
     for(const t of [.094,.303]){
      const off=s*t+(j%2?.017:-.017)
      B(.876,.097,off,.078,.174,.089,dark,.01)
      if(turned){
       // Worn lands at the rake end of each replaceable tooth.
       loft(both.map(v=>[[.864,.132],[.922,.132],[.922,.154],[.892,.1955],[.864,.1955]]
        .map(([x,y])=>[x,y,off+.0435*v])),rim)
      }else B(.893,.164,off,.058,.063,.087,rim)
     }
     R([.839,-.02,.23*s],[.894,-.02,.23*s],.021,steel,6)
    }
   })
  }
 })
 for(let i=-1;i<=1;i++){
  const z=.85*i
  ring(z-.022,z+.022,.822,.16,alloy,n,turned?.008:0)
 }
}

export function chassis(l){
 const fine=l===2
 B(0,0,1.064,4.412,2.627,.602,dark,l?.252:0,fine?.053:0)
 // Two welded longitudinal box girders and projecting axle seats.
 for(const s of both){
  B(0,1.192*s,1.135,4.741,.368,.645,white)
  if(l)for(const t of both){
   B(0,1.192*s,1.135+.323*t,4.786,.415,.043,alloy)
   if(fine){
    R([-2.32,1.376*s,1.135+.299*t],[2.32,1.376*s,1.135+.299*t],.011,steel,5)
    B(2.1*t,1.377*s,1.14,.192,.028,.61,edge)
   }
  }
  R([1.65*s,-1.69,1.09],[1.65*s,1.69,1.09],.189,edge,l?12:6)
  if(!l)continue
  for(const t of both){
   B(2.19*t,.74*s,1.105,.32,.41,.53,edge,.042)
   if(!fine)continue
   for(const a of both)for(const b of both)
    R([2.349*t,.74*s+.151*a,1.105+.21*b],[2.386*t,.74*s+.151*a,1.105+.21*b],.029,rim,6)
   // Strain-relieved motor feed in a clamped loom under each sill.
   for(let i=0;i<3;i++){
    const y=(.65+i*.081)*s
    cable([[0,y,.79],[1.2*t,y,.69],[1.4*t,.87*s,.65],[1.65*t,1.24*s,.68],[1.65*t,1.41*s,1.06]],.031,i===1?foil:seal)
   }
   for(const x of [.44,.85,1.22])B(x*t,.76*s,.716,.044,.373,.128,alloy)
  }
 }
 if(!l)return
 for(let j=0;j<7;j++){
  const x=.553*(j-3)
  B(x,0,.741,.531,1.348,.266,facing({x:j,y:1},j),.027)
  if(fine)for(const s of both)B(x,.48*s,.606,.482,.06,.045,rim)
 }
}

// The open ballast tray is separate from both drums. Its liner is
// 4.30 x 2.24 x 0.56 m. The top of the stored soil moves up the walls.
export function upper(l,field=false){
 const fine=l===2
 B(0,0,1.477,4.47,2.342,.113,steel)
 for(const s of both){
  B(0,1.156*s,1.82,4.433,.072,.633,white)
  B(2.189*s,0,1.82,.078,2.245,.633,alloy)
  B(1.65*s,0,2.49,.282,3.692,.264,edge)
  if(field){
   // Replaceable enamel splash guards on the crossmember. Leave the
   // steel visible at the split and at the retaining bolts.
   for(const k of both){
    B(1.798*s,.624*k,2.493,.019,1.203,.213,white,.009,.006)
    B(1.809*s,1.1*k,2.492,.008,.107,.209,safety)
    for(const y of [.107,.994,1.171]){
     R([1.798*s,y*k,2.492],[1.83*s,y*k,2.492],.033,dark,6)
     R([1.829*s,y*k,2.492],[1.839*s,y*k,2.492],.021,steel,6)
    }
   }
  }
  if(l){
   for(let j=0;j<6;j++){
    const x=.724*(j-2.5)
    B(x,1.209*s,1.84,.707,.057,.537,facing({x:j,y:1},j))
    if(fine){
     B(x-.311,1.241*s,1.827,.037,.041,.493,rim)
     B(x,1.241*s,2.029,.539,.026,.026,alloy)
     for(const z of [1.626,2.021])R([x+.29,1.23*s,z],[x+.29,1.255*s,z],.014,steel,6)
    }
   }
   B(0,1.17*s,2.154,4.464,.155,.067,edge)
   B(2.166*s,0,2.154,.14,2.254,.067,edge)
   for(const t of both){
    B(1.65*s,1.325*t,2.04,.353,.178,1.11,alloy,.017)
    beam([1.23*s,1.32*t,1.475],[1.65*s,1.32*t,2.351],.132,.133,steel)
    if(!fine)continue
    B(1.65*s,1.332*t,1.572,.421,.216,.23,edge,.022)
    for(const z of [1.526,1.627])for(const x of [1.518,1.782])
     R([x*s,1.44*t,z],[x*s,1.458*t,z],.019,rim,6)
   }
  }
  // Access steps fit between the full swept circles of the tyres.
  for(const k of both){
   R([.378*k,2.167*s,.339],[.378*k,1.685*s,2.457],.035,alloy,8)
   R([.378*k,1.685*s,2.457],[.378*k,1.685*s,3.004],.027,safety,8)
   R([.378*k,1.685*s,3.004],[.378*k,1.312*s,3.004],.027,safety,8)
   R([.378*k,1.312*s,3.004],[.378*k,1.312*s,2.108],.029,alloy,8)
   if(l)for(const z of [1.041,1.869])B(.378*k,1.58*s,z,.081,.882,.079,edge)
  }
  if(l)for(let j=0;j<9;j++){
   const y=(2.153-.056*j)*s,z=.397+.248*j
   B(0,y,z,.792,.216,.051,alloy)
   if(field){
    // Fine material kicked forward by the tyre wedges against the
    // outer stringers. Boots clear the middle of the tread.
    for(const k of both){
     const width=.078+.051*Math.sin(j*5.47+1.65*k)
     sheet([.052,.098].map(v=>[[.365*k,y+s*v,z+.026],
      [(.365-width*.48)*k,y+s*v,z+.047],[k*(.365-width),y+s*v,z+.026]]),'514f4d')
    }
   }
   if(fine){
    B(0,y+.11*s,z,.792,.015,.038,j===0||j===8?safety:edge)
    for(let k=0;k<4;k++)B(0,y-.072+.046*k,z+.028,.706,.016,.011,steel)
   }
  }
 }
 // Raised instrument shelf and an insulated camera head; the seat-eye
 // is forward of the glass so the near clip never exposes its interior.
 B(0,0,2.296,2.72,2.73,.126,steel,l?.097:0)
 B(.627,0,2.686,.86,.878,.688,white,l?.117:0,fine?.038:0)
 B(.822,0,3.20,.448,.714,.39,dark,l?.061:0)
 B(.809,0,3.427,.654,.821,.079,white,l?.033:0)
 B(-.62,0,2.512,1.17,2.601,.313,alloy)
 if(!l)return
 for(let j=0;j<6;j++){
  const y=(j-2.5)*.415
  tilt([-.62,y,2.712],.01*Math.sin(j),()=>{
   B(0,0,0,1.104,.404,.079,facing({x:j,y:1},j),.008)
   if(fine)for(let i=0;i<6;i++)B(0,.061*(i-2.5),.044,1.068,.02,.011,alloy)
  })
 }
 for(const s of both){
  const lens=s>0?.112:.079
  R([.968,.172*s,3.244],[1.079,.172*s,3.244],lens+.034,edge,16)
  R([1.076,.172*s,3.244],[1.091,.172*s,3.244],lens,'050911',16)
  B(.571,1.014*s,2.599,.778,.542,.494,cloth,.065,fine?.041:0)
  for(const x of [.323,.767])B(x,1.014*s,2.6,.052,.549,.511,steel,.012)
  R([.941,1.04*s,2.64],[1.045,1.04*s,2.64],.161,edge,16)
  R([1.042,1.04*s,2.64],[1.066,1.04*s,2.64],.131,'f2f0e6',16)
  if(!fine)continue
  R([1.091,.172*s,3.244],[1.109,.172*s,3.244],lens*.66,'112333',16)
  B(1.061,.176*s,3.101,.083,.204,.022,steel)
  B(.821,.367*s,3.209,.282,.046,.239,alloy,.016)
  R([.713,.384*s,3.245],[.713,.421*s,3.245],.078,steel,12)
  C(.831,.301*s,3.473,.022,.019,steel,6)
  for(const z of [2.413,2.861])B(1.057,.283*s,z,.027,.137,.029,dark)
  // Replaceable thermal hood with steel battens over the optical block.
  B(.62,.433*s,2.924,.593,.051,.192,foil,.021)
  for(const x of [.398,.817])B(x,.443*s,2.912,.047,.053,.185,steel)
  cable([[1.546,1.406*s,2.441],[1.454,1.51*s,2.199],[1.452,1.564*s,2.35],
   [1.455,1.72*s,2.493]],.028)
  for(let i=0;i<5;i++)B(.69,.446*s,2.598+.062*i,.506,.034,.036,edge)
  cable([[.33,.195*s,3.001],[.34,.545*s,2.874],[.041,.594*s,2.759],[.044,.876*s,2.542],[.21,.904*s,2.568]],.028,foil)
  cable([[-1.217,1.047*s,2.472],[-1.472,1.061*s,2.454],[-1.732,1.315*s,2.198]],.049)
  for(let i=0;i<12;i++){
   const y=.198*(i-5.5)
   B(2.235*s,y,1.839,.031,.134,.482,i%2?edge:steel)
   B(2.254*s,y,1.839,.016,.031,.439,alloy)
  }
 }
}

// Pin centres of the rigid arm in the fully lowered pose. Pairs rotate
// around the transverse pin, never scaling the beam, screw or motor.
export const pivot=[1.65,0,2.52],reach=2.45,drop=1.60
export const lug=[1.094,1.908,.478],eye=[.72,1.908,.521]
export function arm(l,turned=false){
 const fine=l===2,n=turned?48:[6,12,22][l]
 const bearing=turned?(a,b,r,k)=>along(a,b,h=>C(0,0,h/2,r,h,k,n,Math.min(.012,h/4))):R
 for(const s of both){
  const y=s*1.908
  const p=[0,y,0],q=[1.114,y,-.35],end=[reach,y,-drop]
  beam(p,q,.219,.381,alloy)
  beam(q,end,.219,.382,white)
  bearing([0,1.679*s,0],[0,2.099*s,0],.272,steel,n)
  bearing([reach,1.701*s,-drop],[reach,2.098*s,-drop],.332,dark,n)
  if(!l)continue
  for(const a of both){
   beam([0,y,.192*a],[q[0],y,q[2]+.192*a],.267,.042,alloy)
   beam([q[0],y,q[2]+.192*a],[reach+.129*a,y,-drop+.138*a],.267,.042,alloy)
  }
  bearing([0,2.098*s,0],[0,2.138*s,0],.18,dark,n)
  bearing([reach,2.089*s,-drop],[reach,2.161*s,-drop],.271,steel,n)
  bearing([reach,2.16*s,-drop],[reach,2.185*s,-drop],.156,edge,n)
  beam([.773,y,-.254],[lug[0],y,lug[2]],.117,.214,steel)
  R([lug[0],1.804*s,lug[2]],[lug[0],2.029*s,lug[2]],.123,edge,n)
  if(!fine)continue
  // Welds along the plate flanges, a split bearing cap and its keep.
  for(const v of both){
   cable([[.12,2.029*s,-.029+.16*v],[1.107,2.029*s,-.349+.16*v],
    [2.36+.11*v,2.029*s,-1.49+.114*v]],.014,steel)
   R([.13,2.014*s,-.042+.107*v],[.882,2.014*s,-.276+.107*v],.013,dark,6)
  }
  bearing([0,2.132*s,0],[0,2.161*s,0],.139,alloy,16)
  if(turned){
   // Exposed substrate only in narrow chips on the outer web edges.
   // The inboard faces and the field of the warning stripe stay intact.
   along(q,end,h=>{
    for(const [side,start,len] of [[1,.15,.13],[1,.33,.08],[-1,.52,.17],[1,.72,.09]]){
     sheet(Array.from({length:6},(_,i)=>{
      const z=(start+len*i/5)*h
      const w=.003+.034*Math.sin(i*Math.PI/5)*(.73+.27*Math.cos(53*z))
      return [.19,.19-w].map(v=>[-.111*s,v*side,z])
     }),steel)
    }
   })
   // External pressure lubrication line below the power loom. The
   // actuator above the lift arm remains a motor and a lead screw.
   for(const wire of [0,1]){
    const z=.078*wire
    cable([[.061,2.087*s,.186],[.238,2.065*s,.23+z],[.44,2.054*s,.128+z],
     [1.057,2.054*s,-.078+z],[1.246,2.054*s,-.171+z],
     [2.273,2.054*s,-1.128+z],[2.45,2.054*s,-1.206+z],[reach,2.049*s,-1.33]],wire?.026:.021,wire?seal:steel)
   }
   for(const [x,z] of [[.51,.095],[1.041,-.079],[1.507,-.421],[2.115,-.977]])
    B(x,2.035*s,z,.064,.127,.221,alloy,.018)
   R([reach,2.04*s,-1.406],[reach,2.04*s,-1.251],.065,steel,8)
   R([reach,2.04*s,-1.277],[reach,2.04*s,-1.233],.048,safety,6)
   R([reach+.071,2.177*s,-drop],[reach+.071,2.211*s,-drop],.035,rim,6)
   R([reach+.071,2.21*s,-drop],[reach+.071,2.23*s,-drop],.025,safety,8)
   along([reach,2.181*s,-drop],[reach,2.193*s,-drop],h=>ring(0,h,.146,.031,seal,n))
   along([reach,2.155*s,-drop],[reach,2.166*s,-drop],h=>ring(0,h,.261,.025,dark,n))
  }
  for(let j=0;j<8;j++){
   const a=tau*j/8,x=.217*Math.cos(a),z=.217*Math.sin(a)
   R([x,2.098*s,z],[x,2.115*s,z],.025,edge,6)
  }
  R([lug[0],2.029*s,lug[2]],[lug[0],2.048*s,lug[2]],.077,steel,8)
  // Service loop from the pivot to the coaxial reduction gear.
  for(const z of [.063,.152]){
   cable([[.033,1.744*s,.151],[.175,1.718*s,z],[1.019,1.732*s,z-.317],[1.181,1.732*s,z-.407],
    [1.769,1.773*s,z-.941],[2.293,1.802*s,z-1.318]],.032,z>.1?seal:foil)
  }
  for(let j=0;j<10;j++){
   const a=j*tau/10
   R([reach+.22*Math.cos(a),2.16*s,-drop+.22*Math.sin(a)],
    [reach+.22*Math.cos(a),2.181*s,-drop+.22*Math.sin(a)],.023,steel,6)
  }
  for(let j=0;j<6;j++){
   const t=j/5,x=1.132+1.113*t,z=-.376-1.035*t
   beam([x-.109,y+.126*s,z-.117],[x+.109,y+.126*s,z+.117],.036,.047,j%3?steel:edge)
  }
 }
}
export function screw(l,inner){
 const n=[6,10,20][l]
 if(inner){
  C(0,0,.556,.065,1.116,rim,n)
  if(l)C(0,0,.124,.081,.136,steel,n)
 }else{
  C(0,0,.56,.116,1.141,alloy,n)
  if(l){
   C(0,0,.13,.146,.45,dark,n)
   for(const z of [.35,1.027,1.097])C(0,0,z,.134,.047,z===1.027?safety:steel,n)
   if(l===2)around(12,()=>B(.153,0,.131,.026,.021,.319,alloy))
  }
 }
}
// Electronics are on the machine, not a piston hydraulic power unit.
export function trunnion(l){
 for(const s of both){
  const y=eye[1]*s,z=eye[2]+pivot[2]
  R([eye[0],1.371*s,z],[eye[0],2.052*s,z],.134,edge,l?12:6)
  beam([.814,1.258*s,2.29],[eye[0],1.485*s,z],.177,.236,alloy)
  beam([1.266,1.318*s,2.375],[eye[0],1.545*s,z],.095,.102,steel)
  if(l===2){
   R([eye[0],2.036*s,z],[eye[0],2.079*s,z],.075,dark,8)
   cable([[.799,1.874*s,z+.06],[.584,1.886*s,z+.164],[.468,1.813*s,z+.139],[.484,1.46*s,z-.613]],.021)
  }
 }
}

// The rover carries a full quarter-cubic-metre parcel bay even on
// the last, partly filled trip. The case and rack are separate.
export function freightFrame(){
 for(const s of both)for(const u of both){
  B(-.22+.208*s,.35*u,1.025,.046,.061,.99,alloy)
  for(const z of [.693,1.427])B(-.22+.208*s,.35*u,z,.069,.074,.087,steel)
 }
}
export function packageCase(l){
 B(0,0,.494,.502,.505,.986,cloth,.022)
 for(const z of [.041,.352,.708,.943])B(0,0,z,.516,.522,.046,edge)
 if(l){
  for(const s of both){
   B(.154*s,0,.493,.039,.528,.989,rim)
   B(0,.162*s,.493,.524,.043,.992,steel)
   B(.263*s,0,.873,.016,.216,.081,dark)
  }
  // A small bright grip. In shade a wide one would tint the whole lid.
  B(0,0,.994,.198,.197,.03,edge,.029)
  B(0,0,1.001,.12,.045,.024,'b86e08',.01)
 }
}
