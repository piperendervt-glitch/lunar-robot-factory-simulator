// Z is measured above the base of the pressure vessel. At a subsurface
// lock, local +X points to the surface landing, -X to the next chamber.
import {box as B,cyl as C,rod as R,group} from './mesh.mjs'
import {quarter} from './building-space.mjs'

const pi=Math.PI,sides=[-1,1],yellow='e9ae42',hot='de511b',sea='377c94',dark='242d38',
 steel='8a949d',edge='586574',metal='bdc4c8',cream='f2f0e6'
export const below=h=>h?.method==='cut'||h?.method==='adit'
export const shaft=h=>below(h)&&h.kind==='lock'
export const rise=h=>h.surface-h.z-.27
export function outerFace(h,list){
 if(h.entryFace!=null)return h.entryFace
 const peer=list.find(a=>a.id===h.doors?.[0]?.to)
 const rot=h.rot||0,[dx,dy]=quarter(2,0,rot)
 return peer&&peer.x===h.x+dx&&peer.y===h.y+dy?(rot+2)%4:rot
}

// A single construction order may occupy the trench. The horizontal
// heading does not open a slot in the overburden above the chambers.
export function openTrench(j){
 const h=j?.plan
 if(!j?.town||j.phase==='handover'||!j.bays?.length||!Number.isFinite(h?.surface)||!Number.isFinite(h.z)||
    !(h.method==='cut'||shaft(h)))return
 const q=j.dig?.kg?Math.min(1,(j.excavated||0)/j.dig.kg):0
 if(!(q>0))return
 const top=h.surface
 const bottom=j.phase==='backfill'?top-h.depth*(1-j.q):top-(top-h.z+.1)*q
 return {x:h.x,y:h.y,top,bottom}
}

// Height is scaled as the cut advances. The inner faces and the bearing
// surface are visible from above. Reuse this mesh throughout each job.
export function cutFaces(){
 for(let j=0;j<4;j++)group([0,0,0],j*pi/2,()=>{
  for(let i=0;i<12;i++)
   B(1,0,(i+.5)/12,.019,2.006,1/12,['847c74','746a62','817971','8b8177'][i%4])
 })
 B(0,0,-.008,2.004,2.004,.016,'817971')
}

export function shaftFrame(){
 for(const i of sides){
  B(.91*i,0,.011,.174,1.911,.119,edge)
  for(const j of sides){
   const x=.916*i,y=.749*j
   B(x,y,.446,.081,.096,.843,steel)
   B(x,y,.904,.105,.122,.138,hot)
   R([x,y,.137],[x,.416*j,.831],.027,edge,8)
  }
  B(.912*i,0,.916,.115,1.682,.091,steel)
  B(0,.163*i,.979,1.885,.123,.109,edge)
  B(0,.163*i,1.042,1.886,.054,.017,metal)
 }
 B(0,0,1.048,.484,.469,.179,hot,.021)
 for(const i of sides){
  B(.207*i,0,1.116,.041,.387,.116,dark)
  R([-.189,.108*i,1.138],[.189,.108*i,1.138],.056,metal,12)
 }
}

export function cutter(){
 C(0,0,.259,.184,.281,edge,16)
 C(0,0,.386,.183,.044,hot,16)
 C(0,0,.113,.268,.139,steel,16)
 for(let j=0;j<12;j++)group([0,0,0],j*pi/6,()=>{
  B(.266,0,.051,.108,.093,.098,yellow,.015)
  B(.183,0,.268,.035,.038,.159,metal)
 })
}

function landing(z){
 B(.674,0,z+.292,.65,.827,.07,edge)
 for(let j=0;j<5;j++)B(.415+j*.13,0,z+.33,.122,.788,.012,steel)
 for(const i of sides)B(.673,.329*i,z+.338,.641,.032,.006,yellow)
}

// Both hatches belong to this same lock. The upper deck is open over the
// ladder well. No wall, door, or ceiling spans the free climbing path.
export function drawShaft(h,open,near,hatch){
 const H=rise(h),top=H+2.049
 B(0,0,.162,1.81,1.61,.323,edge,.05)
 B(0,0,top,1.935,1.771,.153,edge,.099)
 B(0,0,top+.09,1.822,1.632,.061,steel,.077)
 for(const i of sides){
  const z=i>0?H:0
  group([0,0,z],i>0?0:pi,()=>{
   hatch(i>0?h.outer:open[(h.face+2)%4],near,h)
   landing(0)
   B(.859,0,1.948,.122,1.688,.173,edge)
   for(const s of sides)B(.852,.626*s,1.05,.127,.432,1.732,steel)
  })
  B(.838*i,0,i>0?(H+.25)/2:2+H/2,.081,1.651,i>0?H+.25:H+.03,steel)
  B(0,.809*i,top/2,1.821,.087,top,steel)
  B(.851*i,0,.165,.255,.953,.33,edge)
  B(0,.731*i,top/2,.16,.102,top,edge)
  // Guides embedded in the lining and anchored in the lower sill.
  for(const s of sides)B(.661*i,.74*s,top/2,.088,.093,top,edge)
  R([.413,.27*i,.328],[.413,.27*i,H+.91],.025,yellow,10)
  R([-.532,.644*i,.346],[-.532,.644*i,top-.056],.041,i===1?sea:hot,10)
  if(!near)continue
  for(let z=.49;z<top-.05;z+=.518){
   B(0,.752*i,z,1.516,.081,.06,edge)
   if(z<H+.25)B(.609,.272*i,z,.433,.033,.044,metal)
  }
  for(let z=.588;z<top-.26;z+=1.036){
   B(.01,.691*i,z,.281,.017,.193,dark)
   for(const s of sides)R([0,.675*i,z+.055],[s*.087,.675*i,z-.023],.015,yellow,6)
  }
 }
 B(0,0,.328,.733,.814,.02,steel)
 for(let z=.45;z<H+.33;z+=.263){
  R([.413,-.27,z],[.413,.27,z],.023,metal,8)
  if(near)B(.391,0,z,.012,.222,.029,dark)
 }
 // Entrance portal, stiffeners and handrails. The foot of each post
 // reaches the floor plate, even where the ground falls away.
 group([0,0,H],0,()=>{
  for(const i of sides){
   B(.89,.688*i,1.173,.195,.195,1.884,edge,.02)
   B(.878,.689*i,1.18,.222,.123,1.714,metal,.025)
   for(const z of [.392,1.722]){
    B(.89,.689*i,z,.221,.175,.238,hot,.01)
    B(.89,.689*i,z,.226,.181,.043,cream)
   }
   R([.993,.539*i,.524],[.993,.539*i,1.613],.021,yellow,8)
   for(const z of [.524,1.613])R([.882,.539*i,z],[.993,.539*i,z],.023,edge,8)
   for(let j=0;j<3;j++){
    const x=.813-.634*j
    B(x,.842*i,1.196,.107,.087,1.851,edge)
    if(h.support)R([x,.855*i,.354],[Math.max(-.868,x-.567),.855*i,1.998],.043,metal,8)
   }
  }
  B(.912,0,2.023,.176,1.732,.209,edge,.02)
  B(.991,0,2.014,.015,1.272,.119,h.method==='adit'?yellow:sea)
  for(let j=-4;j<=4;j++)B(1.001,.132*j,2.014,.008,.057,.086,dark)
  B(0,0,2.179,1.717,1.496,.032,dark,.054)
  if(near)for(let j=-4;j<=4;j++)B(0,.147*j,2.196,1.673,.138,.011,steel)
 })
}

// Pipes run the full distance between the underground manifold and the
// exposed heat exchanger. All framing stays within this bay's footprint.
export function surfaceFit(h,near){
 const grade=h.surface-h.z,lock=shaft(h)
 group([0,0,0],(lock?h.face:h.rot)*pi/2,()=>{
  const x=lock?-.928:-.724
  for(const i of sides){
   const y=.496*i
   R([x,y,1.667],[x,y,grade+1.17],.038,i<0?sea:hot,10)
   B(x,y,grade+.105,.113,.129,.214,edge)
   if(near)for(let z=1.808;z<grade+1.097;z+=.48)C(x,y,z,.046,.039,metal,10)
  }
  B(x,0,grade+.692,.058,1.041,.992,edge)
  B(x-.032,0,grade+.692,.013,.969,.942,'223b60')
  if(near)for(let i=-5;i<=5;i++)B(x-.046,i*.084,grade+.692,.022,.007,.916,steel)
  if(lock)return
  for(const i of sides)R([x,.496*i,1.667],[-.786,.492*i,1.667],.039,edge,8)
  // The sealed parts transfer cannister is separate from the crew lock.
  if(h.use==='store'&&!h.installing){
   C(.153,0,(grade+2.491)/2,.312,grade-2.491,edge,24)
   C(.153,0,grade+.125,.365,.254,steel,24,.021)
   C(.153,0,grade+.254,.344,.047,yellow,24)
   C(.153,0,grade+.284,.271,.034,dark,24)
   B(.153,0,grade+.325,.056,.347,.051,hot)
  }
 })
}

// A wall-mounted bench and the individual sealed cases share the same
// corner as the removable service cabinet. Do not narrow any hatchway.
export function fitOut(h){
 if(!['store','shop'].includes(h.use))return
 group([0,0,0],pi/4,()=>{
  if(h.use==='store'){
   for(let j=0;j<Math.min(6,h.tins||0);j++){
    const z=.42+j*.17
    B(.739,0,z,.262,.374,.164,edge,.019)
    B(.739,0,z+.051,.269,.38,.036,metal,.019)
    B(.604,0,z-.014,.011,.154,.066,yellow)
    for(const i of sides)B(.599,.141*i,z,.016,.033,.101,dark)
   }
   return
  }
  B(.746,0,1.042,.299,.433,.102,steel,.018)
  B(.743,0,1.096,.318,.461,.018,metal)
  for(const i of sides){
   R([.633,.144*i,1.024],[.856,.144*i,.677],.025,edge,8)
   B(.781,.123*i,1.153,.141,.071,.126,edge)
  }
  R([.769,-.19,1.16],[.769,.19,1.16],.019,metal,8)
 })
}
