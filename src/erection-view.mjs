// Hardware at the landed factory and the active build site. Distances in
// metres. Worker progress drives the poses, including during pause/reload.
import * as T from 'three'
import {pack} from './assemblies.mjs'
import {box as B,cyl as C,rod as R,group,tilt,along,withDetail} from './mesh.mjs'
import {hose,stripes} from './forge.mjs'
import {quarter} from './building-space.mjs'
import {drawMember,boom,sheave,belt,hook} from './town-hardware.mjs'
import {dustFoot} from './building-finish.mjs'
import {clamp} from './physics.mjs'
import {liftPose} from './erection.mjs'

const sides=[-1,1],pi=Math.PI,steel='bdc4c8',iron='8a949d',grey='586574',dark='242d38'
const gold='b86e08',red='9a1c0c',wire='b77943',white='e3e2dc',brass='b99f63'
const width=1.34 // Half the test span in rigTest.
const ceramic=['dcdddb','d4d6d6','e0dfdb']
const smooth=t=>clamp(t)**2*(3-2*clamp(t))

// Four by six 500 mm wall modules or four by four roof modules. Keep the
// joints and the row pitch unchanged on handover. The last roof course can
// carry the retaining lip and cover only when all its supports are present.
function surface(p,i){
 return p.material==='fiber'?'c2c4c2':ceramic[Math.abs(13*p.x+7*p.y+3*p.rot+11*i)%3]
}
function tile(tint,fine){
 B(0,0,0,.493,.493,.010,tint)
 if(!fine)return
 for(const s of sides){
  B(.201*s,0,.006,.017,.425,.003,steel)
  for(const t of sides)C(.218*s,.218*t,.0075,.009,.005,grey,6)
 }
}
function centre(roof,i){
 const u=(i%4-1.5)*.5,v=Math.floor(i/4)*.5
 return roof?[u,.75-v,3.046]:[u,-1.035,.25+v]
}
export function panelMember(p,near,glass,preview,skin,done=p.panels){
 if(!p.panels||p.broken||!(p.kind==='wall'||p.kind==='roof'))
  return drawMember(p,near,glass,preview,skin)
 if(glass)return
 const roof=p.kind==='roof',fine=skin===2&&near&&!preview
 if(roof&&done===p.panels&&p.sand)return drawMember(p,near,false,preview,skin)
 group([p.x,p.y,p.z],p.rot*pi/2,()=>{
  for(let i=0;i<done;i++){
   const [x,y,z]=centre(roof,i)
   if(roof&&i%4===0)B(0,y,2.996,1.99,.052,.022,iron)
   tilt([x,y,z],roof?0:pi/2,()=>{
    // Frame section below the thin face. The raised lips bridge seams
    // but do not extend into the cells that have not yet been filled.
    for(const s of sides)B(.246*s,0,-.022,.008,.50,.034,grey)
    tile(surface(p,i),fine)
    if(near)B(0,-.245,.006,.496,.01,.005,iron)
   })
  }
  if(done!==p.panels)return
  for(const s of sides){
   if(roof){
    B(s*.99,0,3.033,.031,2,.064,iron)
    B(0,s*.99,3.033,1.946,.031,.064,iron)
   }else{
    B(.962*s,-1.012,1.5,.068,.102,2.998,grey)
    B(0,-1.008,1.5+s*1.455,1.984,.086,.08,steel)
    if(fine)for(let j=0;j<6;j++){
     B(.955*s,-1.066,.25+.5*j,.054,.013,.121,iron,.004)
     for(const z of [.21,.29])R([.955*s,-1.072,z+.5*j],[.955*s,-1.078,z+.5*j],.011,steel,6)
    }
   }
  }
 })
}

// The fixed bench, its clamps and the long-stock bed stay at the shop
// when the lifting frame is dispatched. The pads seat on local terrain.
export function benchPreview(m){
 group([m.x,m.y,m.z],0,()=>bench(m,false))
}
function bench(m,fine){
 for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>{
  const h=Math.max(.03,m.z-(m.feet?.[i]??m.z-.10))
  B(-.885,-.885,-h+.006,.222,.222,.044,white,.02)
  C(-.885,-.885,-h/2,.057,h,iron,8)
  B(0,-.885,-.021,1.984,.188,.042,grey)
 })
 for(const i of sides)B(.52*i,0,-.026,.08,1.752,.052,iron)
 B(0,-.669,-.024,.42,.408,.048,white)
 for(const i of sides){
  for(const j of sides){
   B(.52*i,.34*j,.34,.08,.08,.68,grey)
   B(.52*i,.34*j,.031,.18,.16,.062,white,.014)
  }
  R([-.52,.34*i,.08],[.52,.34*i,.63],.019,iron,6)
  B(0,.34*i,.149,1.12,.044,.06,steel)
 }
 if(m.hoist&&!m.mill){
  B(-.08,-.175,.823,.352,.209,.186,dark,.022,.01)
  B(-.08,-.175,.923,.329,.184,.031,white,.012)
  R([.095,-.176,.821],[.209,-.176,.821],.03,steel,fine?16:8)
 }
 B(0,0,.659,1.31,.867,.062,dark,.031)
 for(let i=0;i<6;i++)B(0,(i-2.5)*.14,.71,1.29,.131,.04,white,.005)
 for(const i of sides){
  B(.442*i,.19,.753,.22,.276,.046,grey,.01)
  B(.442*i,.308,.819,.192,.04,.086,steel)
  B(.442*i,.118,.812,.168,.041,.072,gold)
  if(fine){
   R([.442*i,.015,.814],[.442*i,.111,.814],.018,iron,10)
   B(.609*i,-.222,.754,.043,.29,.048,brass,.008)
   for(let j=0;j<12;j++)B(.616*i,-.35+.022*j,.78,.022,.004,.004,dark)
  }
 }
 if(!m.mill)return
 B(0,-.18,.793,2,.3,.109,grey,.007)
 for(const s of sides){
  B(0,-.18+s*.106,.867,2,.04,.045,steel)
  B(.87*s,-.18,.957,.193,.269,.138,white,.018)
  R([.778*s,-.18,.965],[.665*s,-.18,.965],.069,iron,12)
  if(fine)for(let j=0;j<3;j++)group([.665*s,-.18,.965],0,()=>{
   tilt([0,0,0],j*2*pi/3,()=>B(-.019*s,0,.042,.04,.03,.053,grey))
  })
 }
 if(fine){
  R([-.957,-.323,.84],[.957,-.323,.84],.018,brass,10)
  hose([[-.85,-.351,.94],[-.73,-.41,.764],[.15,-.41,.729],[.777,-.295,.833]],.012,dark)
 }
}

function cutter(){
 B(0,0,.91,.218,.36,.049,dark)
 B(0,-.138,1.008,.182,.074,.154,red,.01)
 B(0,-.052,1.087,.121,.128,.043,iron,.009)
 R([0,-.07,1.092],[0,-.055,1.129],.022,steel,10)
}

function track(length,fine,pads){
 for(const s of sides){
  const x=s*width
  B(x,0,.023,.144,length,.046,grey)
  B(x,0,.064,.057,length,.036,iron)
  B(x,0,.094,.1,length,.024,steel)
  for(const t of sides){
   const y=t*(length/2-.12),h=pads.shift()
   B(x,y,-h+.011,.246,.228,.046,white,.024)
   C(x,y,-h/2,.058,h,iron,8)
   B(x,y,.113,.129,.089,.098,red,.009)
   if(fine)for(const u of sides)C(x+.087*u,y,-h+.04,.014,.024,grey,6)
  }
  if(fine)for(let i=0;i<12;i++)
   C(x+.057*s,(i-5.5)*length/12,.05,.009,.012,dark,6)
 }
}

function jacks(m,l){
 const fine=l===2
 for(const s of sides)group([s*width,0,0],0,()=>{
  B(0,0,.16,.244,.618,.106,dark,.023)
  B(0,0,.229,.214,.478,.074,gold,.017)
  // Outboard lead screw and two keeper jaws on distinct bearings.
  for(const t of sides){
   const y=.169*t
   C(.08*s,y,.843,.023,1.184,steel,fine?16:6)
   B(0,y,1.345,.209,.105,.073,grey,.009)
   B(0,.106*t,1.345,.068,.055,.063,steel)
   if(!l)continue
   R([-.067*s,y,.254],[-.067*s,y,1.345],.015,iron,8)
   R([.108*s,y,1.345],[.12*s,y,1.345],.024,iron,8)
   if(fine)for(let j=0;j<26;j++)C(.08*s,y,.41+.034*j,.026,.009,iron,10)
  }
  B(.135*s,0,.272,.122,.253,.162,white,.024,.01)
  if(l){
   B(.198*s,0,.285,.007,.135,.05,m.proof?'377c94':'de511b')
   B(.199*s,0,.233,.009,.17,.016,dark)
   hose([[.141*s,-.074,.35],[.19*s,-.138,.51],[.147*s,-.165,.84],[.1*s,-.167,1.345]],.013,wire)
  }
 })
}
function claws(l){
 for(const s of sides)for(const t of sides)group([s*width,.169*t,.348],0,()=>{
  B(0,0,0,.195,.098,.105,red,.014)
  B(0,-.063*t,0,.071,.051,.057,steel)
  if(l){
   C(.08*s,0,.059,.033,.026,brass,8)
   R([.108*s,0,0],[.12*s,0,0],.024,iron,8)
  }
 })
}
function upright(courses,l){
 for(const s of sides)group([s*width,0,0],0,()=>{
  for(let i=0;i<courses;i++)group([0,0,i+.25],0,()=>{
   for(const t of sides){
    B(0,t*.091,.5,.064,.044,.996,gold)
    B(0,0,t*.473+.5,.116,.249,.052,grey,.005)
    if(l){
     R([-.035,t*.091,.032],[-.035,-t*.091,.966],.014,steel,6)
     if(l===2)for(const h of [.028,.966])R([-.066,t*.079,h],[.066,t*.079,h],.014,iron,6)
    }
   }
   if(l===2)R([.05*s,-.057,0],[.05*s,-.057,1],.007,dark,6)
  })
 })
}
function crosshead(fine){
 for(const s of sides){
  B(0,.083*s,3.282,2*width+.142,.052,.067,gold,.009)
  B(0,.083*s,3.457,2*width+.142,.043,.045,grey)
  const pitch=width/4
  for(let i=0;i<8;i++){
   const x=i*pitch-width
   R([x,.083*s,3.289],[x+pitch/2,.083*s,3.448],.0135,steel,6)
   R([x+pitch/2,.083*s,3.448],[x+pitch,.083*s,3.289],.0135,steel,6)
  }
  if(fine)tilt([0,.111*s,3.282],-s*pi/2,()=>stripes(.769,.053,dark,.092))
 }
 B(0,0,3.248,2*width,.094,.023,steel)
}
function trolley(fine){
 B(0,0,3.223,.196,.287,.097,white,.014)
 B(0,0,3.164,.154,.194,.032,grey)
 for(const s of sides){
  B(0,.132*s,3.282,.209,.036,.111,dark,.008)
  for(const t of sides)R([.067*t,.148*s,3.303],[.067*t,.163*s,3.303],.026,iron,fine?14:6)
 }
 if(fine){
  R([0,-.143,3.21],[0,.143,3.21],.045,red,16)
  R([0,-.161,3.21],[0,.161,3.21],.024,steel,12)
 }
}
function lines(){
 for(const s of sides)R([.05*s,0,0],[.05*s,0,-1],.006,iron,6)
}
function gripper(){
 B(0,0,0,.132,.079,.059,gold,.012)
 for(const s of sides)B(.058*s,0,-.038,.014,.063,.043,grey)
}

// A joined 2 m crosspiece uses the long bed. Before commissioning it,
// two short blanks are clamped under the crane at the centre splice.
function section(post,length,fine){
 if(post){
  B(0,0,0,.12,.12,1,white,fine?.014:0)
  for(const s of sides)B(0,0,s*.468,.143,.143,.044,grey)
 }else{
  B(0,0,0,length,.042,.16,white)
  for(const s of sides)B(0,0,s*.07,length,.117,.019,iron)
 }
 if(!fine)return
 for(const s of sides)for(const t of sides){
  const x=post?.038*s:(length/2-.038)*s,z=(post?.468:.033)*t
  R([x,0,z],[x,post?-.077:-.027,z],.011,steel,6)
 }
}

// Staged work can span several hauls. Completed members have already been
// committed to w.buildings. Only expose the accepted tiles of the next wall.
export function tileWork(bay){
 let done=bay?.partsDone||0
 for(const p of bay?.pieces||[]){
  const n=p.stages||p.panels||1
  if(done<n)return {p,done}
  done-=n
 }
}

function calibration(){
 B(0,0,0,.3,.3,.1515,'c2c4c2',.008)
 for(const s of sides){
  B(s*.079,0,0,.021,.306,.157,grey)
  R([s*.079,0,.076],[0,0,.113],.007,steel,8)
 }
}

// Ground-built tower. Match the finished crane's bearing and chord axes.
// Each 1 m section overlaps the neighbouring spigots inside the collars.
const launch=.62,bearing=11.095,pitch=(bearing-launch)/12
const yellow='d49034',ochre='e9ae42',slate='616873'
const web=(a,b,w,c)=>along(a,b,h=>B(0,0,h/2,w,w,h,c))
function foundation(p,n,l){
 if(n===8){
  drawMember({...p,kind:'base',x:0,y:0,z:0,rot:0,bottom:(p.bottom??p.z-.15)-p.z,
   feet:p.feet?.map((_,i)=>p.feet[(i+(p.rot||0))%4]-p.z)},l!==0,false,false,l)
  B(0,0,.1,1.76,1.76,.2,'af9d8e',.18)
  B(0,0,.29,1.32,1.32,.18,slate,.07)
  return
 }
 // First the four levelling shoes, then the four bedplate quadrants.
 for(let i=0;i<Math.min(n,4);i++)group([0,0,0],i*pi/2,()=>{
  const toe=Math.min(-.1,(p.feet?.[(i+(p.rot||0))%4]??p.bottom??p.z-.15)-p.z)
  B(-.824,-.824,toe,.34,.34,.075,'858584',.03)
  C(-.824,-.824,toe/2,.11,-toe,steel,8)
  B(-.5,-.5,-.034,.992,.992,.05,grey)
  B(-.44,-.44,.1,.874,.874,.2,'af9d8e',.027)
  if(n>i+4)B(-.33,-.33,.29,.654,.654,.18,slate,.037)
 })
}
function craneHead(drive,jib){
 if(jib===4){group([0,0,-bearing],0,()=>boom());return}
 if(drive>=2)B(0,0,.235,1.43,1,.135,ochre)
 if(drive>=3){
  B(-1,0,.215,.89,.96,.74,slate,.05,.04)
  R([-1,-.503,.23],[-1,.503,.23],.13,steel,12)
 }
 if(drive<4)return
 for(const s of sides){
  const y=.244*s,end=jib-.04
  for(const z of [.365,.795])B((end-1.36)/2,y,z,end+1.36,.057,z<.5?.076:.063,yellow)
  for(let i=-3;i<jib*2;i++){
   const x=i<0?i*.42:i*(end-.03)/(jib*2),d=i<0?.21:(end-.03)/(jib*4)
   web([x,y,.365],[x+d,y,.795],.04,ochre)
   web([x+d,y,.795],[x+2*d,y,.365],.04,ochre)
  }
 }
}
function lattice(n,l,offset=0){
 for(let i=0;i<4;i++)group([0,0,0],i*pi/2,()=>{
  B(.32,.32,n*pitch/2,.086,.086,n*pitch,yellow)
  for(let j=0;j<n;j++){
   const x=(n-j+offset)%2?.32:-.32,z=j*pitch
   web([x,.32,z+.019],[-x,.32,z+pitch-.019],.047,l?ochre:yellow)
   if(!l)continue
   B(0,.32,z+.024,.64,.047,.047,slate)
   B(.32,.32,z+.029,.109,.109,.058,slate,.009)
   if(l===2)R([.32,.368,z+.029],[.32,.39,z+.029],.014,steel,6)
  }
 })
}
// The hoist holds one loose section. The four guides under the tower
// retain the growing assembly while the empty hook clears the infeed.
function shuttle(fine){
 for(const s of sides){
  B(.32*s,-.41,.489,.119,1.98,.139,slate)
  B(.32*s,-.41,.59,.073,1.98,.061,steel)
  for(const t of sides){
   const x=.435*s,y=.31*t
   B(x,y,.469,.133,.166,.176,grey,.012)
   C(x,y,.55,.057,.114,brass,8)
   if(fine)R([x,y,.48],[x+.092*s,y,.48],.03,steel,8)
  }
 }
}
function retainers(locked){
 for(const s of sides)for(const t of sides){
  B(s*.435,t*.31,0,.169,.147,.096,locked?red:yellow,.012)
  C(s*.435,t*.31,.053,.04,.026,steel,8)
 }
}

// Move along the outside of the freshly roofed bay before lowering the
// grip. A straight diagonal to a side wall can cut through shielding.
function perimeter(x,y,t){
 const side=x<0?-1:1,limit=1.25
 if(y<=-1)return [x*t,-limit+(y+limit)*t]
 const rear=y>1,edge=rear?limit*side:x
 const distance=Math.abs(edge)+limit+y,walk=t*(distance+(rear?Math.abs(x-edge):0))
 if(walk<Math.abs(edge))return [side*walk,-limit]
 if(walk<distance)return [edge,walk-Math.abs(edge)-limit]
 return [edge-side*(walk-distance),y]
}

// Each slot retains a packed mesh across pose changes and worker replies.
// Dropping the build site disposes all transient buffers in that frame.
export function erectionView(scene,metal){
 const parts=new Map(),seen=new Set()
 function use(name,key,fine,make,at,yaw){
  seen.add(name)
  let node=parts.get(name)
  if(!node||key!==node.userData.stage||fine!==node.geometry.userData.detailed){
   const g=fine?withDetail(()=>pack(make)):pack(make)
   if(!node){
    node=new T.Mesh(g,metal)
    node.name='workshop-'+name
    node.castShadow=node.receiveShadow=true
    parts.set(name,node)
    scene.add(node)
   }else{
    node.geometry.dispose()
    node.geometry=g
   }
   node.userData.stage=key
  }
  node.position.set(...at)
  node.rotation.set(0,0,yaw)
  return node
 }
 return (w,job,bay,eye,ground,level)=>{
  seen.clear()
  const m=w?.workshop,work=bay?.progressive?tileWork(bay):null,part=work?.p
  const target=bay?.pieces?.[bay.accepted||0]
  const stage=target?.kind==='crane'&&bay.craneStage
  const adding=stage?.jib===4&&stage.mast<12
  const unit=clamp(bay?.unitQ||0)
  const desk=job?.plan?.kind==='rig',assembling=job?.phase==='assemble'
  const testing=desk&&job.plan.step==='proof'&&assembling
  const lift=desk&&assembling&&m?liftPose(job.plan.step,job.q,m.mast):null
  const lod=(p,key)=>level(Math.hypot(p.x-eye.x,p.y-eye.y,p.z-(eye.z??0)),parts.get(key)?.userData.lod)
  if(m?.bench){
   const l=lod(m,'bench'),fine=l===2
   const block=use('bench',[m.hoist,m.mill,m.z,m.feet].join(),fine,()=>bench(m,fine),[m.x,m.y,m.z],0)
   block.userData.lod=l
   if(m.mill){
    const cut=job?.phase==='form'&&job.q>0
    const stroke=cut?job.q*job.forming%1:0
    const offset=-.315+.59*smooth(stroke/.77)*smooth((1-stroke)/.23)
    use('cutter',0,fine,cutter,[m.x+offset,m.y-.18,m.z],0)
    if(cut)use('stock',0,fine,()=>{
     for(const s of sides)group([.5*s,0,0],0,()=>section(false,1,fine))
    },[m.x,m.y-.18,m.z+1.106],0)
   }
   if(m.rails)rails(m,false,l)
   if(m.proof||testing||m.test){
    const z=m.z+.07575+(testing?lift.height:0)
    use('weight',0,fine,calibration,[m.x,m.y-.67,z],0)
   }
   if(m.hoist&&!m.travelling){
    if(!m.away)rig(m,false,l)
    else if(bay?.rigged){
     const range=lod(bay,'tracks')
     rails(bay,true,range)
     rig(bay,true,range)
    }
   }
  }
  if(stage?.foot)buildTower(target,stage,lod(target,'footing'))
  if(part?.panels&&work.done){
   const l=lod(part,'tiles'),fine=l===2
   const key=[l,part.kind,part.rot,part.material,part.x,part.y,work.done].join()
   // Pass the world seat into panelMember for its deterministic tint.
   const tiles=use('tiles',key,fine,()=>panelMember({...part,z:0},l!==0,false,false,l,work.done),[0,0,part.z],0)
   tiles.userData.lod=l
  }
  for(const [name,node] of parts)if(!seen.has(name)){
   node.geometry.dispose()
   node.removeFromParent()
   parts.delete(name)
  }
  function buildTower(p,s,l){
   const rot=p.rot||0,yaw=rot*pi/2,fine=l===2
   const seat=(x,y,z)=>{
    const [dx,dy]=quarter(x,y,rot)
    return [p.x+dx,p.y+dy,p.z+z]
   }
   const key=[s.foot,p.feet,p.bottom,p.z,rot,l].join()
   const foot=use('footing',key,fine,()=>foundation(p,s.foot,l),seat(0,0,0),yaw)
   foot.userData.lod=l
   if(fine&&w.terrain)dustFoot(foot.geometry,w,p,-.1)
   if(!s.drive)return
   // Raise, latch, feed a new section from the approach side, release.
   const rise=adding?pitch*smooth((unit-.08)/.32):0
   const top=launch+s.mast*pitch+rise
   use('cradle',0,fine,()=>shuttle(fine),seat(0,0,0),yaw)
   use('towerJaws',!!s.locked,fine,()=>retainers(s.locked),seat(0,0,launch+rise),yaw)
   if(adding&&rise>0)use('ram',0,false,()=>{
    for(const a of sides)for(const b of sides)C(.435*a,.31*b,.5,.036,1,steel,8)
   },seat(0,0,launch),yaw).scale.z=rise
   if(s.mast)use('mast',[s.mast,l].join(),fine,()=>lattice(s.mast,l),seat(0,0,launch+rise),yaw)
   if(adding){
    const y=-1.25*(1-smooth((unit-.48)/.28))
    use('infeed',[l,s.mast%2].join(),fine,()=>lattice(1,l,s.mast),seat(0,y,launch),yaw)
   }
   use('bearing',0,false,()=>C(0,0,.095,.57,.19,slate,16),seat(0,0,top),yaw)
   if(s.drive>=2)use('jib',[s.drive,s.jib].join(),fine,()=>craneHead(s.drive,s.jib),seat(0,0,top),yaw)
   if(!s.testing)return
   // The trial at full outreach measures lift from the actual terrain.
   // Return the block to the outer ledge and stow the unloaded hook.
   const [x,y]=seat(4,0,0),floor=(ground?.(x,y)??p.z)-p.z
   const slide=smooth((unit-.90)/.04),seatLoad=smooth((unit-.94)/.02)
   const radius=4-3.2*slide,home=smooth((unit-.96)/.04)
   const z=floor+(s.height||0)+(.8-floor)*smooth((unit-.87)/.03)-.6*seatLoad
   use('ballast',0,fine,calibration,seat(radius,0,z+.078),yaw)
   const pulley=radius+(3.72-radius)*home
   const drop=1.07+(11.66-z-.47-1.07)*smooth(unit/.13)*(1-home)
   use('sheave',0,false,sheave,seat(pulley,0,11.66),yaw)
   use('rope',0,false,belt,seat(pulley,0,11.66),yaw).scale.z=drop
   use('hook',0,false,hook,seat(pulley,0,11.66-drop),yaw)
  }
  function rails(p,field,l){
   const length=field?3.26:1.98,rot=p.rot||0
   const pads=[]
   for(const i of sides)for(const j of sides){
    const [dx,dy]=quarter(i*width,j*(length/2-.12),rot)
    pads.push(Math.max(.032,p.z-(ground?.(p.x+dx,p.y+dy)??(p.z-.10))))
   }
   const name=field?'tracks':'rails'
   const node=use(name,pads.map(z=>Math.round(z*500)).join(),l===2,
    ()=>track(length,l===2,pads),[p.x,p.y,p.z],rot*pi/2)
   node.userData.lod=l
   if(l===2&&w.terrain)dustFoot(node.geometry,w,p,-.1)
  }
  function rig(p,field,l){
   const rot=p.rot||0,yaw=rot*pi/2,fine=l===2
   const local=(x,y,z=0)=>{
    const [dx,dy]=quarter(x,y,rot)
    return [p.x+dx,p.y+dy,p.z+z]
   }
   // Park the head on the approach side, beyond any completed cover.
   let x=0,y=field?-1.25:-.67,z=field?3.136:2.65
   if(testing){
    const lower=smooth(job.q/.13)*smooth((1-job.q)/.13)
    z+=(.242-z)*lower+lift.height
   }
   const carrying=m.gantry&&field&&assembling&&part&&!part.level
   if(field&&adding){
    const lower=smooth(unit/.16)*smooth((.48-unit)/.16)
    z+=(launch+pitch+.055-z)*lower
   }else if(carrying&&part.batch&&['post','beam'].includes(part.kind)){
    const post=part.kind==='post',n=part.batch.count,length=part.batch.length
    const units=clamp(bay.unitQ||0)*n,course=Math.floor(units),u=units-course
    const r=(part.rot-rot+4)%4
    const a=i=>post?-1:(i-(n-1)/2)*length
    const h=i=>post?i+.5:2.92
    const place=(i,dx,dy,height)=>{
     use('section'+i,post?'post':length,fine,()=>section(post,length,fine),local(dx,dy,height),part.rot*pi/2)
    }
    for(let i=0;i<course;i++)place(i,...quarter(a(i),-1,r),h(i))
    const lift=smooth((u-.24)/.29),carry=smooth((u-.53)/.18),settle=smooth((u-.71)/.09)
    const low=post?.51:.09,high=h(course)+.051
    const centreHeight=low+(high-low)*lift-.051*settle
    const [dx,dy]=quarter(a(course),-1.173+.173*carry,r)
    const reach=smooth(u/.1)*smooth((1-u)/.1)
    x=dx*reach;y+=(dy-y)*reach
    z+=(centreHeight+(post?.562:.142)-z)*smooth((u-.1)/.14)*smooth((.9-u)/.1)
    if(u>=.24&&course<n)place(course,dx,dy,centreHeight)
   }else if(carrying&&part.panels){
    // Return the hook above the roof before the next lift, even at a
    // change of wall. No part of this path is timed by the renderer.
    const roof=part.kind==='roof',u=clamp(bay.unitQ||0)
    const [a,b,h]=centre(roof,work.done)
    const carry=smooth((u-.51)/.21),rise=smooth((u-.27)/.24),land=smooth((u-.72)/.07)
    const low=roof?.11:.25,high=roof?3.071:h+.05
    const slide=roof?-1.294:-1.109,r=(part.rot-rot+4)%4
    const [dx,dy]=quarter(a,slide+(b-slide)*carry,r)
    const bottom=low+(high-low)*rise+(h-high)*land
    const reach=smooth(u/.11)*smooth((1-u)/.11)
    const [tx,ty]=quarter(0,roof?0:-.047,r)
    if(roof){x=dx*reach;y+=(dy-y)*reach}
    else [x,y]=perimeter(dx+tx,dy+ty,reach)
    z+=(bottom+(roof?.065:.268)-z)*smooth((u-.11)/.16)*smooth((.89-u)/.10)
    if(u>=.27){
     const paint=surface(part,work.done)
     const load=use('load',paint,fine,()=>tile(paint,fine),local(dx,dy,bottom),part.rot*pi/2)
     load.rotation.set(roof?0:pi/2,0,part.rot*pi/2,'ZXY')
    }
   }
   const insert=desk&&assembling&&job.plan.step==='mast'
   use('jacks',[m.proof,l].join(),fine,()=>jacks(m,l),local(0,y),yaw)
   use('jaws',l,fine,()=>claws(l),local(0,y,insert?lift.jaw:0),yaw)
   if(m.mast)use('posts',[m.mast,l].join(),fine,()=>upright(m.mast,l),local(0,y,insert?lift.height:0),yaw)
   if(insert&&job.q>=.76)use('course',l,fine,()=>upright(1,l),local(0,y),yaw)
   if(!m.gantry)return
   use('crosshead',0,fine,()=>crosshead(fine),local(0,y),yaw)
   use('trolley',0,fine,()=>trolley(fine),local(x,y),yaw)
   use('line',0,false,lines,local(x,y,3.155),yaw).scale.z=Math.max(.008,3.155-z)
   use('grip',0,fine,gripper,local(x,y,z),yaw)
  }
 }
}
