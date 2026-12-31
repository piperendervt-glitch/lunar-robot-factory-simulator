// Read-only coil line. Use the exact construction station for all three
// representations (the terrain slot, 3D sections and the map).
import * as T from 'three'
import {tag} from './selection.mjs'
import {pack} from './assemblies.mjs'
import {box as B,cyl as C,rod as R,group,along,lathe,loft,withDetail} from './mesh.mjs'
import {driverPoint,driverMotion,driverDrop,driverShoulder} from './driver-physics.mjs'
import {driverAxis,bore} from './driver-profile.mjs'
import {grandway,grandBay,grandSled,grandShell,grandTrain} from './driver-grand.mjs'
import {loadingSeconds,feederModules} from './driver-load.mjs'
import {dock} from './realism.mjs'
import {installed} from './driver-chart.mjs'
import {machineLevel} from './cinematic-machines.mjs'
import {buildingLevel,dustFoot} from './building-finish.mjs'

const rad=Math.PI/180,sides=[-1,1],white='f2f0e6',orange='de511b',black='17202c',iron='586574',
 alu='bdc4c8',steel='c3c5c1',insulator='d8c8ae',gold='e8aa42',sea='377c94'

// The 10 cm height lattice stops near the base. Clip the cut in the
// rendered soil instead of stamping kilometres of fictitious dig edits
// into the simulation. The retaining faces meet the uncut shoulders.
export function driverSlot(){
 const axis={value:new T.Vector4()},bed={value:new T.Vector3()}
 // One metre samples of the built floor in horizontal map coordinates.
 // The texture spans the entire diagonal of the measured DEM.
 const heights=new Float32Array(256*256)
 const floor=new T.DataTexture(heights,256,256,T.RedFormat,T.FloatType)
 floor.needsUpdate=true
 let last='',built=0
 const clip=`
   if(uBed.x>0.){
    vec2 offset=vWorld.xy-uAxis.xy;
    float along=dot(offset,uAxis.zw);
    float across=dot(offset,vec2(uAxis.w,-uAxis.z));
    if(along>0.&&along<uBed.x&&abs(across)<uBed.z){
     int j=int(along);
     float h0=texelFetch(uFloor,ivec2(j%256,j/256),0).r;
     float h1=texelFetch(uFloor,ivec2((j+1)%256,(j+1)/256),0).r;
     if(vWorld.z>uBed.y+mix(h0,h1,fract(along)))discard;
    }
   }
 `
 function bind(shader){
  shader.uniforms.uAxis=axis;shader.uniforms.uBed=bed
  shader.uniforms.uFloor={value:floor}
  shader.fragmentShader='uniform highp sampler2D uFloor;uniform vec4 uAxis;uniform vec3 uBed;\n'+shader.fragmentShader
   .replace('#include <clipping_planes_fragment>','$&\n'+clip)
 }
 const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
 depth.onBeforeCompile=sh=>{
  sh.vertexShader='varying vec3 vWorld;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\nvWorld=position;')
  sh.fragmentShader='varying vec3 vWorld;\n'+sh.fragmentShader
  bind(sh)
 }
 return {bind,depth,update(d){
  const length=installed(d)
  if(!length){bed.value.x=built=0;return}
  axis.value.set(d.x,d.y,Math.sin(d.az*rad),Math.cos(d.az*rad))
  const end=driverAxis(d,length).d,signature=[d.x,d.y,d.az,d.pitch,d.rc,d.levelAt,d.follow].join()
  if(last!==signature||built>end){last=signature;built=0}
  if(built<end){
   let s=length
   for(let x=Math.ceil(end);x>=Math.floor(built);x--){
    let p=driverAxis(d,s)
    for(let i=0;i<4&&Math.abs(p.d-x)>1e-5;i++){
     s+=(x-p.d)/Math.cos(p.beta*rad)
     p=driverAxis(d,s)
    }
    heights[x]=p.h
   }
   built=end;floor.needsUpdate=true
  }
  bed.value.set(end,d.z0+.016,.99*bore(d))
 }}
}

const beam=(a,b,w,h,color)=>along(a,b,d=>B(0,0,d/2,w,h,d,color))
const wrap=(lo,hi,r0,r1,tint,n=16)=>lathe([[lo,r0],[lo,r1],[hi,r1],[hi,r0],[lo,r0]],tint,n,-.22,Math.PI+.44)

// Each section is open above the bucket. The line remains clear along
// the centre even after payload release, through the entire brake run.
function coils(length,gap,detail,finished){
 for(const side of sides){
  const y=side*.445
  B(length/2,y,-.048,length,.077,.234,iron)
  B(length/2,y,.081,length,.093,.029,alu)
  // The two feed conductors are aluminium, without insulating gold foil.
  B(length/2,y,.098,length,.042,.013,finished?alu:gold)
  B(length/2,side*.312,-.216,length,.071,.056,steel)
  if(!detail)continue
  B(length/2,side*.312,-.268,length,.018,.056,iron)
  B(length/2,side*.546,-.119,length,.038,.125,black)
  for(const h of [-.071,-.142])R([0,side*.565,h],[length,side*.565,h],.014,alu,8)
 }
 if(length<.15)return
 const stop=length/2
 B(stop,0,-.568,.131,1.445,.121,finished?'999b99':insulator,.014)
 for(const side of sides){
  B(stop,side*.492,-.369,.113,.096,.309,iron)
  B(stop,side*.462,-.188,.214,.166,.128,detail&&!finished?sea:iron,.013)
  B(stop,side*.322,-.37,.122,.092,.304,iron)
 }
 along([0,0,0],[1,0,0],()=>{
  const w=Math.min(.29,(length-gap)*.48)
  wrap(stop-w,stop+w,.358,.421,iron,detail?18:8)
  for(const d of sides){
   const c=stop+w*.83*d
   wrap(c-.031,c+.031,.349,.455,insulator,detail?18:8)
  }
  if(detail)for(let i=-3;i<=3;i++){
   const c=stop+w*i*.21
   wrap(c-.026,c+.026,.354,.45,alu,20)
  }
 })
 if(!detail)return
 for(const side of sides){
  const y=side*.493
  B(stop,y,-.039,.061,.095,.259,finished?steel:orange,.008)
  B(stop,y,.098,.14,.108,.033,finished?'bc8260':white,.011)
  for(const a of sides)C(stop+a*.044,y,.121,.014,.023,iron,6)
 }
}

function bank(d,s,detail,switchOnly=false){
 const sign=s%2?1:-1
 group([0,.76*sign,-.535],0,()=>{
  if(!switchOnly)B(0,0,0,.824,.382,.105,iron,.024)
  if(!switchOnly&&d.storage==='flywheel'){
   C(-.212,0,.254,.176,.416,alu,16,.022)
   for(const h of [.108,.412])C(-.212,0,h,.182,.046,sea,16)
   C(-.212,0,.478,.132,.031,iron,16)
  }else if(!switchOnly)for(const a of sides)for(const b of sides){
   C(-.211+a*.086,.088*b,.25,.081,.39,steel,10)
   C(-.211+a*.086,.088*b,.451,.076,.032,b<0?sea:orange,10)
  }
  B(.177,0,.251,.328,.296,.402,white,.033,.016)
  B(.177,0,.384,.334,.31,.058,d.switching==='local'?sea:orange,.025)
  if(!detail)return
  for(let i=0;i<7;i++)B(.177,0,.107+i*.028,.328,.324,.013,iron)
  for(const i of sides){
   C(.173,.093*i,.5,.036,.117,insulator,12)
   R([.173,.093*i,.533],[.173,-.242*sign,.447],.012,steel,8)
  }
 })
}

function support(a,point,detail){
 const z=a.z-a.ground
 const foot=point(a,0,-z),top=point(a,0,-.945)
 if(!detail){
  beam(foot,top,.321,.343,'ad9988')
  return
 }
 const h=z-.945,n=Math.ceil(h/4)
 for(const side of sides){
  const y=side*.46
  beam(point(a,y,-z),point(a,y,-.93),.171,.171,'ad9988')
  for(let i=0;i<n;i++)beam(point(a,y,-z+i*h/n),point(a,-y,-z+(i+1)*h/n),.058,.058,alu)
 }
 B(foot[0],foot[1],foot[2]+Math.min(0,h-.255),1.5,1.5,.51,'988679',.14)
}

export function guideway(w,d,lo,hi,level,road,f=s=>driverPoint(w,d,s),finished=false){
 if(bore(d)>1)return grandway(d,lo,hi,level,road,f,finished)
 const yaw=Math.PI/2-d.az*rad,u=Math.cos(yaw),v=Math.sin(yaw)
 const point=(p,y,z)=>[p.x-y*v,p.y+y*u,p.z+z]
 const detailed=level===2
 for(let s=lo;s<hi;){
  const t=Math.min(hi,s+(level?1:10)),a=f(s),b=f(t),gap=(d.gap||4)*.001
  const frame=(y,z,width,height,c)=>beam(point(a,y,z),point(b,y,z),width,height,c)
  // The shoulder follows the sampled cut depth. Far blocks take the
  // same 10 m stations as the survey, with one equivalent pier per span.
  const seg=d.sections[Math.floor(s/100)]??d.job?.seg
  const fill=seg?.fillHeight??1
  if(Math.min(a.z-a.ground,b.z-b.ground)<=1.05+fill){
   const cross=p=>{
    const edge=y=>{
     const [x0,y0]=point(p,y*(1+driverShoulder(p.z-p.ground,fill)),0)
     return (level?road(x0,y0):p.ground)-p.z
    }
    return [edge(-1),edge(1)]
   }
   const left=cross(a),right=cross(b)
   for(const [i,sign] of sides.entries()){
    const face=(p,h)=>{
     const toe=sign*(1+driverShoulder(p.z-p.ground,fill))
     return [point(p,sign-.023,-1),point(p,sign+.023,-1),point(p,toe+.023,h),point(p,toe-.023,h)]
    }
    loft([face(a,left[i]),face(b,right[i])],'958677')
   }
   frame(0,-.975,2,.057,'ad9988')
  }
  if(seg?.broken){
   // The failed span lies on the bench or on the ground beneath it.
   const down=p=>p.z-p.ground<=1+fill?-.86:p.ground-p.z+.12
   for(const k of sides)beam(point(a,k*.4,down(a)),point(b,k*.55,down(b)),.17,.18,'ac5943')
   s=t;continue
  }
  if(Math.abs(s%10)<.01&&a.z-a.ground>1+fill&&a.pier!==false)support(a,point,level>0)
  for(const k of sides)frame(k*.469,-.773,.113,.387,iron)
  if(!level){
   frame(0,-.459,1.078,.192,insulator)
   for(const k of sides)frame(k*.431,-.102,.177,.428,alu)
   s=t;continue
  }
  for(const k of sides){
   const y=k*.48
   frame(y,-.934,.166,.045,alu)
   frame(y,-.611,.171,.047,alu)
   beam(point(a,y,-.922),point(b,y,-.629),.045,.047,steel)
   beam(point(a,y,-.629),point(b,y,-.922),.045,.047,steel)
  }
  const count=seg?.banks??d.banks??1
  const edge=m=>point(f(m),0,0)
  const start=edge(s+Math.min(gap/2,(t-s)/4)),end=edge(t-Math.min(gap/2,(t-s)/4))
  along(start,end,l=>{
   // Local +Z of along() is the guide. Restore the cross section to
   // local +X downrange and +Z upward via a second frame.
   along([0,0,0],[0,-1,0],()=>coils(l,gap,detailed,finished),[1,0,0])
  })
  if(s%100<count&&t-s>.95){
   const p=f(s+.5)
   group([p.x,p.y,p.z],yaw,()=>bank(d,s,detailed))
  }
  s=t
 }
}

export const bucketScale=kg=>Math.cbrt((kg||10)/10)
export function sled(){
 B(0,0,-.174,.902,.601,.063,iron,.056,.012)
 for(const k of sides){
  B(0,k*.288,-.11,.925,.057,.134,alu,.018)
  B(0,k*.287,-.04,.911,.061,.022,orange)
  B(0,k*.214,-.118,.666,.055,.069,black)
  for(const s of sides)B(k*.309,s*.302,-.185,.19,.06,.014,black)
 }
}
export function capsule(){
 along([-.31,0,.041],[.31,0,.041],()=>{
  lathe([[0,0],[0,.14],[.04,.183],[.502,.183],[.58,.143],[.62,.07],[.62,0]],white,20)
  for(const s of [.101,.463]){
   C(0,0,s,.186,.046,orange,20)
   C(0,0,s-.041,.185,.022,iron,20)
  }
  C(0,0,.607,.086,.029,steel,16)
 })
}
// Visual length only. The fixed gauge leaves room on the 10 kg sled
// for 0.76 m from the capsule's tail to the front of the deck. It carries
// at most 150 kg. Grow both lengths with the same cube-root convention.
export const cargoScale=kg=>kg>=100?.76/.62*Math.cbrt(kg/150):1
// The shell fills a wider bore only when its load does.
export const cargoGirth=(kg,size)=>Math.min(size,Math.max(1,1.2*Math.cbrt(kg/150)))
export function workTrain(){
 B(0,0,.209,1.34,1.23,.191,iron,.089)
 B(-.31,0,.492,.551,1.036,.421,white,.055,.048)
 for(const i of sides){
  B(0,i*.598,.273,1.144,.061,.105,orange)
  R([.11,.482*i,.366],[.532,.482*i,1.109],.061,alu)
  R([.511,.482*i,1.087],[.934,.482*i,.621],.067,gold)
  C(.94,.482*i,.472,.079,.335,iron,10)
 }
}
// The loading hatch lies between the rails on the bridge, within reach of
// both builders. A slide takes each pack down to the conveyor at the dock.
export const HATCH=[-1.6,0,1.086]
export function loadHatch(){
 const [x,y,z]=HATCH,foot=[dock.x+.12,dock.y+.26,-.31],top=[x,y,z-.17]
 B(x,y,z+.002,.98,.54,.006,black)
 for(const i of sides){
  B(x,y+.285*i,z+.016,1.04,.045,.034,orange,.008)
  B(x+.51*i,y,z+.016,.045,.61,.034,orange,.008)
 }
 for(let i=0;i<7;i++)R([x-.42+.14*i,y-.262,z+.011],[x-.42+.14*i,y+.262,z+.011],.012,alu,8)
 along(top,foot,l=>{
  B(0,0,l/2,.5,.03,l,steel)
  for(const i of sides)B(.255*i,.09,l/2,.028,.2,l,iron)
 },[0,0,1])
}
// One trough: side rails, rollers and a return belt under a removable lid.
export function feederTrough(length=1.6){
 for(const i of sides){
  B(0,.27*i,0,length,.035,.24,alu)
  B(0,.27*i,.128,length,.062,.022,iron)
 }
 B(0,0,.062,length,.46,.014,black)
 B(0,0,-.075,length,.46,.01,black)
 for(let x=-length/2+.1;x<length/2;x+=.25)R([x,-.26,.036],[x,.26,.036],.026,steel,10)
}
// A single support and the adjacent stations, viewed outside the survey.
export function driverSample(kind,design){
 if(kind==='coilKit')coils(1,.004,true)
 else if(kind==='feeder')feederTrough()
 else if(kind==='driver'){
  const line={...design,az:90,sections:[]},size=bore(line)
  guideway(null,line,0,size>1?10:3,2,()=>0,s=>({s,x:s,y:0,z:1.3+size,ground:0}))
 }else bank({storage:kind==='rotorBank'?'flywheel':'capacitor'},0,true,kind==='pulser')
}
export function loadingBay(level){
 // Sealed end of the buried haul line. The lift rises behind the port
 // and pushes each package straight onto the waiting cradle.
 if(level>0){
  B(-.77,0,-.761,1.539,1.272,.554,'747778',.083,.022)
  B(-.77,0,-.432,1.574,1.36,.144,iron,.076,.014)
  B(-.77,0,-.364,1.553,1.331,.035,alu,.066)
  B(-.77,0,-.95,1.57,1.346,.151,'838381',.057,.026)
  for(const i of sides){
   for(let j=0;j<3;j++){
    const x=-1.237+.468*j
    B(x,.644*i,-.687,.454,.027,.322,j===1?'8a949d':'d4d6d6',.011,.006)
    B(x,.662*i,-.545,.432,.018,.035,alu,.006)
    if(level===2)for(const s of sides){
     R([x+s*.172,.662*i,-.55],[x+s*.172,.678*i,-.55],.016,iron,6)
     B(x+s*.173,.664*i,-.836,.066,.028,.058,iron,.009)
    }
    if(level===2&&j===1){
     B(x,.658*i,-.628,.235,.018,.029,black)
     for(let k=0;k<3;k++)B(x,.658*i,-.717-.026*k,.302,.017,.013,iron)
    }
   }
   B(-1.544,.313*i,-.693,.032,.575,.346,'d4d6d6',.012)
  }
 }else B(-.77,0,-.694,1.566,1.35,.669,level===0?'898a88':'ad9988',.089)
 B(-1.071,0,-.244,.957,1.19,.419,iron,.042)
 B(-1.069,0,.17,.939,1.127,.661,level>=0?'dcdddb':white,.081,.049)
 B(-1.068,0,.327,.942,1.138,level>=0?.048:.098,level>=0?iron:sea,.06)
 B(-.582,0,.014,.044,.732,.569,iron,.022)
 B(-.554,0,.021,.019,.601,.482,black,.014)
 if(level>0){
  B(-1.069,0,.502,.861,1.029,.022,iron,.056)
  B(-.589,0,.384,.039,.868,.121,alu,.012,.009)
  B(-.566,0,.391,.014,.762,.064,iron,.005)
  for(const s of sides){
   B(-1.069,.249*s,.514,.827,.476,.022,s>0?'d4d6d6':'e0dfdb',.033,.006)
   B(-.561,.351*s,.016,.061,.043,.552,alu,.007)
   B(-.561,0,.017+s*.26,.064,.625,.032,steel)
  }
 }
 for(const i of sides){
  B(-.257,.445*i,-.081,.537,.09,.326,alu)
  B(-.251,.445*i,.097,.537,.094,.027,level>=0?'bc8260':orange)
  B(-.293,.313*i,-.238,.575,.115,.064,iron)
  B(-1.067,.586*i,.039,.593,.068,.327,iron,.02)
  for(let j=0;j<8;j++)B(-1.31+j*.068,.626*i,.039,.024,.028,.272,alu)
  if(level!==2)continue
  for(const x of [-1.426,-.698])R([x,.561*i,.096],[x,.581*i,.096],.022,iron,6)
  B(-.557,.294*i,.389,.011,.091,.043,'bc8260')
  for(const y of [.064,.127,.19])B(-.557,y*i,.389,.011,.037,.013,black)
  for(const z of [-.292,-.232]){
   R([-1.466,.62*i,z],[-.805,.62*i,z],.019,z<-.25?black:steel,8)
   R([-.805,.62*i,z],[-.628,.506*i,z],.019,alu,8)
  }
  for(const x of [-1.423,-1.154,-.885])B(x,.614*i,-.26,.041,.067,.127,alu,.009)
  B(-1.069,.577*i,.275,.437,.038,.071,iron,.006)
  B(-1.069,.603*i,.275,.226,.019,.023,'bc8260')
  for(const x of [-1.393,-.745])for(const y of [.151,.396])C(x,y*i,.531,.013,.016,iron,6)
 }
}

function add(parent,geometry,material){
 const m=new T.Mesh(geometry,material)
 parent.add(m);m.castShadow=m.receiveShadow=true
 return m
}
function clear(o){
 o.traverse(m=>m.geometry?.dispose())
 o.removeFromParent()
}

// Loose fill over each buried trough, and the trough still being dug in.
function feederTop(m,i,road){
 const dx=m.dx*m.length/2,dy=m.dy*m.length/2,n=5
 const at=k=>[m.x+dx*k,m.y+dy*k,road(m.x+dx*k,m.y+dy*k)+.012]
 for(let k=0;k<n;k++)beam(at(-1+2*k/n),at(-1+2*(k+1)/n),.62,.03,k%2?'67625b':'6c6760')
 const [x,y,z]=at(i?-1:-.72)
 group([x,y,z],Math.atan2(m.dy,m.dx),()=>{
  B(0,0,.022,.42,.56,.03,iron,.012)
  B(0,0,.038,.33,.45,.01,i?steel:orange,.01)
 })
}
function feederView(scene,metal){
 let root,key,trough
 return (w,road)=>{
  const d=w?.driver,all=d?feederModules(d):[],done=d?.feeders?d.feeder:d?.length?all.length:0,bay=w?.lineWork?.plan?.kind==='driver'&&w.lineWork.bays[0]
  const k=done?[d.x,d.y,done].join():''
  if(k!==key){
   if(root)clear(root)
   root=null;key=k
   if(done){
    root=tag(new T.Group(),'driver')
    scene.add(root)
    add(root,pack(()=>{
     all.slice(0,done).forEach((m,i)=>feederTop(m,i,road))
     // A round cover closes the pit where one belt drops onto the next.
     for(const b of d.bends||[])if(all.slice(0,done).some(m=>Math.hypot(m.x+m.dx*m.length/2-b.x,m.y+m.dy*m.length/2-b.y)<.01))C(b.x,b.y,road(b.x,b.y)+.03,.4,.05,iron,24)
    }),metal)
   }
  }
  const show=!!(bay&&bay.feeder&&w.lineWork.phase==='assemble')
  if(show){
   const m=all[Math.min(done,all.length-1)]
   trough??=tag(add(scene,pack(()=>feederTrough(1)),metal),'driver')
   const q=w.lineWork.q,z=road(bay.x,bay.y)
   trough.position.set(bay.x,bay.y,z+.17-.55*Math.max(0,Math.min(1,(q-.55)/.35)))
   trough.rotation.z=Math.atan2(m.dy,m.dx)
   trough.scale.x=m.length
  }
  if(trough)trough.visible=show
 }
}
export function driverView(scene,metal){
 let root,key,bucket,train,bay,detail,formed
 const run=feederView(scene,metal)
 const blocks=new Map(),cuts=new Map(),payloads=[]
 let line
 const ensure=(i)=>{
  if(!payloads[i])payloads[i]=add(root,withDetail(()=>pack(bore(line)>1?grandShell:capsule)),metal)
  return payloads[i]
 }
 return (w,eye,road,goal,graphics,optics=0)=>{
  run(w,road);line=w?.driver
  const d=w?.driver,n=installed(d)
  const revision=d&&[d.x,d.y,d.z0,d.pitch,d.az,d.storage,d.switching,d.banks,d.gap,d.follow,d.levelAt,d.rc,bore(d)].join()
  if(root&&(!n||key!==revision)){
   clear(root);blocks.clear();cuts.clear();payloads.length=0
   root=train=bucket=bay=null
  }
  if(!n)return
  const size=bore(d),wide=size>1
  if(!root){
   key=revision
   root=tag(new T.Group(),'driver')
   scene.add(root)
  }
  const range=Math.hypot(d.x-eye.x,d.y-eye.y,d.z0-eye.z)
  const film=!!optics&&buildingLevel(graphics,0)>0
  const skin=film?machineLevel(range,optics,29*size,49*size,detail):buildingLevel(graphics,range,detail)
  const shaped=skin===0||film&&skin===2
  if(!bay||skin!==detail||shaped!==formed){
   if(bay)clear(bay)
   detail=skin;formed=shaped
   const shape=()=>pack(()=>{group([0,0,0],0,()=>loadingBay(skin),size);if(wide)grandBay(size,skin<1?1:skin)})
   bay=add(root,shaped?withDetail(shape):shape(),metal)
   bay.position.set(d.x,d.y,d.z0+size)
   bay.rotation.set(0,-d.pitch*rad,Math.PI/2-d.az*rad,'ZYX')
  }
  if(skin===2)dustFoot(bay.geometry,w,d,-1)
  const yaw=Math.PI/2-d.az*rad,pitch=d.pitch*rad
  const projected=((eye.x-d.x)*Math.cos(yaw)+(eye.y-d.y)*Math.sin(yaw))/Math.cos(pitch)
  const near=Math.hypot(eye.x-goal.x,eye.y-goal.y,eye.z-goal.z)
  const active=new Set()
  if(!film&&cuts.size)cuts.clear()
  for(let s=0;s<n;){
   const width=(film||near<70)&&Math.abs(s-projected)<250?10:100
   // Keep every cached mesh inside a single repairable section.
   const t=Math.min(n,s+width,(Math.floor(s/100)+1)*100),p=driverPoint(w,d,(s+t)/2)
   // Match the extra curvature on the existing outer LOLA annulus.
   const r=Math.max(Math.abs(p.x-goal.x),Math.abs(p.y-goal.y))
   if(r<6400){
    const dist=Math.hypot(p.x-eye.x,p.y-eye.y,p.z-eye.z)
    // Split long spans near the eye, even with a distant camera target.
    // Retain only close-cut decisions, not a second set of track meshes.
    const level=film?machineLevel(dist,optics,26+10*size,61+32*size,cuts.get(s)):
     dist<16+8*size?2:dist<55+30*size?1:0
    if(film){
     if(level)cuts.set(s,level)
     else cuts.delete(s)
    }
    const seg=d.sections[Math.floor(s/100)]
    const finished=skin>=0&&level>0
    const k=[s,t,level,seg?.commissioned,!!seg?.broken,seg?.banks,seg?.fillHeight,finished].join()
    let mesh=blocks.get(k)
    if(!mesh){
     const build=()=>pack(()=>guideway(w,d,s,t,level,road,undefined,finished))
     mesh=add(root,level===2?withDetail(build):build(),metal)
     blocks.set(k,mesh)
    }
    mesh.position.z=r>768?-driverDrop(Math.hypot(p.x,p.y))*(1-(768/r)**2):0
    active.add(k)
   }
   s=t
  }
  for(const [k,m] of blocks)if(!active.has(k)){clear(m);blocks.delete(k)}
  function place(o,p,scale=1,tail=0,heading=yaw,girth=size){
   o.visible=true
   o.position.set(p.x,p.y,p.z)
   o.rotation.set(0,p.beta==null?-pitch:-p.beta*rad,heading,'ZYX')
   // Anchor the rear face. Longer equipment must clear the bay door.
   const long=Math.max(scale,girth)
   o.scale.set(long,girth,girth)
   if(long!==size)o.translateX(tail*(long-size))
   // A slimmer shell rests lower in the wide cradle.
   if(girth!==size)o.translateZ(-.142*(size-girth))
  }
  if(d.job&&d.job.phase!=='deliver'){
   train??=add(root,pack(()=>{group([0,0,0],0,workTrain,size);if(wide)grandTrain(size)}),metal)
   place(train,driverPoint(w,d,d.job.s))
   train.scale.setScalar(1)
  }else if(train)train.visible=false
  if(!bucket)bucket=add(root,withDetail(()=>pack(()=>{sled();if(wide)grandSled()})),metal)
  const s=d.shot,time=s?.launch!=null?w.t-s.launch:0
  const car=s?driverMotion(w,d,s,time).bucket:driverPoint(w,d,0)
  place(bucket,car,bucketScale(d.bucket),.4625)
  bucket.visible=d.bucket!==0
  let used=0
  if(s&&(s.target==='test'||s.launch==null||time<s.release)){
   if(s.phase!=='load')place(ensure(used++),car,cargoScale(s.kg),.31,yaw,cargoGirth(s.kg,size))
   else if(s.kg<100){
    const left=loadingSeconds(d,s.kg)-s.elapsed
    if(left<12)place(ensure(used++),driverPoint(w,d,-.9*left/12),1,.31,yaw,1)
   }else{
    // Show the hoist packing one casing, extending it during the
    // final 12 s of each lift. Power cuts freeze the hoist as well.
    const on=s.onBucket||0,next=Math.min(s.kg,on+100)
    const left=loadingSeconds(d,next)-s.elapsed
    const start=on?cargoScale(on):0
    const scale=start+(cargoScale(next)-start)*Math.max(0,Math.min(1,1-left/12))
    if(scale>0)place(ensure(used++),car,scale,.31,yaw,cargoGirth(s.kg,size))
   }
  }
  for(const f of d.flying||[]){
   if(f.launch==null||w.t>=f.due)continue
   const {payload}=driverMotion(w,d,f,w.t-f.launch)
   if(Math.hypot(payload.x-eye.x,payload.y-eye.y,payload.z-eye.z)<1000){
    payload.beta=driverAxis(d,f.length).beta+(f.dPitch||0)
    place(ensure(used++),payload,cargoScale(f.kg),.31,yaw-(f.dAz||0)*rad,cargoGirth(f.kg,size))
   }
  }
  for(let i=used;i<payloads.length;i++)payloads[i].visible=false
 }
}
