// All moving parts follow the powered transfer arm's reported stage, fraction
// and melt temperature. Replaying a report never advances the reel or shutter.
import * as T from 'three'
import {box as B,cyl as C,rod as R,group,lathe,along,detailed} from './mesh.mjs'
import {pipe} from './plant-detail.mjs'
import {clamp} from './physics.mjs'
import {paneMaterial} from './optical-view.mjs'

const tau=2*Math.PI,both=[-1,1]
const steel='c3c5c1',iron='989491',alu='bdc4c8',oxide='de511b',tube='b77943',ivory='f2f0e6'
const dark='242d38',lint='222b33',brass='e8aa42',blue='377c94',yarn='efce94'
const ease=p=>clamp(p)**2*(3-2*clamp(p))
const pot=-.195,spool=.192,filamentY=-.198,lip=.61
const nozzles=11
export function winding(p){
 // The added cross section, not the radius, is proportional to the output mass.
 const radius=Math.sqrt(.05**2+(.105**2-.05**2)*p)
 return {radius,turn:tau*42*p,guide:.065*Math.sin(tau*7*p)}
}
export function platinumNozzle(){
 B(spool,filamentY,.626,.265,.109,.021,'d9d7cf',.004)
 for(let i=-5;i<=5;i++)C(spool+.022*i,filamentY,.614,.006,.017,steel,10)
}
function crucible(){
 // The service rail cantilevers from two hull saddles. The oblique supply
 // tube runs into the back of the pot, clear of the forehearth and take-up.
 group([pot,-.055,0],0,()=>{
  C(0,0,.588,.139,.341,dark,28)
  for(const z of [.484,.705]){
   C(0,0,z,.156,.067,ivory,32,.008)
   for(const s of both)C(0,0,z+.024*s,.16,.014,iron,32,.002)
  }
  for(let i=0;i<10;i++)group([0,0,0],tau*i/10,()=>{
   B(.153,0,.593,.025,.018,.243,iron,.004)
   C(.15,0,.748,.008,.021,steel,6)
  })
  lathe([[.365,.023],[.392,.051],[.453,.141]],alu,24)
  for(const z of [.388,.424,.757])C(0,0,z,z===.388?.061:.145,.019,tube,24,.003)
  C(0,0,.791,.093,.064,iron,24,.004)
  pipe([[0,0,.813],[0,.174,.813],[0,.314,.71],[0,.42,.71]],.029,steel)
  for(const s of both){
   pipe([[.107*s,0,.727],[.107*s,0,.787],[.107*s,.416,.787]],.013,tube)
   B(.148*s,.059,.452,.03,.597,.028,iron)
  }
 })
 // Bottom nozzle feeds the shallow wheeled annealing tray.
 C(pot,-.055,.359,.024,.032,ivory,16)
 for(const s of both){
  B(pot+s*.124,-.037,.124,.031,.585,.058,steel,.008)
  B(pot+s*.166,-.039,.183,.017,.443,.137,iron,.005)
  for(let j=0;j<6;j++)B(pot+s*.16,-.236+.072*j,.211,.026,.046,.072,tube,.004)
 }
 B(pot,-.043,.158,.311,.475,.022,'958676',.01)
 for(const s of both){
  B(pot+s*.145,-.043,.185,.017,.458,.048,'c3ad8e',.004)
  B(pot,-.043+s*.216,.185,.293,.023,.048,'c3ad8e',.004)
 }
 // The bushing carries one row of representative bundled orifices.
 pipe([[-.089,-.055,.677],[.064,-.055,.677],[.064,filamentY,.677],[spool,filamentY,.677]],.032,alu)
 B(spool,filamentY,.676,.279,.104,.098,ivory,.011,.007)
 for(const s of both){
  B(spool+.094*s,filamentY,.774,.039,.044,.115,steel,.005)
  B(spool+.094*s,filamentY,.806,.053,.072,.046,blue,.008)
  pipe([[spool+.094*s,filamentY,.806],[spool+.094*s,.284,.806],[spool+.094*s,.29,.611]],.011,tube)
 }
 platinumNozzle()
 // Take-up shaft and a linear guide with a ceramic eye.
 for(const s of both){
  const x=spool+.137*s
  B(x,-.077,.198,.043,.191,.199,alu,.016)
  R([x-.028,-.093,.235],[x+.028,-.093,.235],.043,iron,20)
  R([x,-.087,.286],[x,-.165,.363],.013,dark)
 }
 R([.049,-.165,.363],[.335,-.165,.363],.008,steel)
 B(.19,.281,.47,.33,.081,.638,lint,.024)
 if(detailed){
  for(let i=0;i<18;i++)B(.19,.234,.207+.029*i,.296,.021,.008,i%3?iron:alu)
  for(const s of both){
   for(let j=0;j<4;j++)B(spool+s*.093,-.251,.652+.016*j,.038,.007,.006,iron)
   pipe([[spool+s*.127,-.109,.687],[spool+s*.127,.068,.687],[spool+s*.127,.114,.158],
    [spool+s*.127,-.079,.158]],.008,tube)
  }
 }
}
export function reel(){
 along([-.112,0,0],[.112,0,0],h=>{
  C(0,0,h/2,.05,h,iron,24)
  for(const z of [.007,h-.007]){
   C(0,0,z,.115,.009,dark,32,.003)
   C(0,0,z,.079,.013,alu,24)
   C(0,0,z,.04,.026,blue,16)
   for(let j=0;j<8;j++)group([0,0,z],tau*j/8,()=>{
    C(.061,0,0,.014,.015,j?dark:oxide,8)
    B(.096,0,0,.03,.012,.011,steel)
   })
  }
 })
}
export function roller(){
 along([-.098,0,0],[.098,0,0],h=>{
  C(0,0,h/2,.1,h,yarn,32)
  for(let i=-8;i<=8;i++)C(0,0,h/2+i*.011,.1005,.002,i%2?'d5ac76':'f9e7c5',32)
  B(.1,0,.098,.003,.002,.179,'ffeaca')
 })
}
export function glassWorks(root,{add,group3,make},glow,shield){
 make(root,crucible)
 const wheel=group3(root,spool,-.093,.235)
 make(wheel,reel)
 const coil=make(wheel,roller)
 const guide=make(root,()=>{
  B(0,0,0,.037,.022,.033,blue,.004)
  B(0,-.014,0,.013,.043,.015,steel,.002)
  C(0,-.033,0,.009,.017,ivory)
 },spool,-.165,.363)
 const ceramic=new T.MeshStandardMaterial({color:0x412411,roughness:.46})
 const molten=new T.MeshStandardMaterial({color:0x574439,roughness:.16})
 const cylinder=(r,R,h,mat,x,y,z)=>{
  const o=add(root,new T.Mesh(new T.CylinderGeometry(r,R,h,24),mat),x,y,z)
  o.rotation.x=Math.PI/2
  return o
 }
 cylinder(.145,.145,.148,ceramic,pot,-.055,.593)
 const wash=add(root,new T.PointLight(0xff9412,0,.92,2),-.137,-.315,.47)
 const melt=cylinder(.009,.006,1,molten,pot,-.055,.343)
 const pool=molten.clone()
 pool.onBeforeCompile=sh=>{
  // Integration through the curved cooler edge gives a darker rim.
  sh.vertexShader='varying vec2 poolUv;\n'+sh.vertexShader.replace('#include <begin_vertex>','$&\n poolUv=2.*uv-1.;')
  sh.fragmentShader='varying vec2 poolUv;\n'+sh.fragmentShader.replace('#include <emissivemap_fragment>',`$&
   float r=length(poolUv);
   totalEmissiveRadiance*=.43+.54*(1.-smoothstep(.4,1.,r))+.61*exp(-40.*r*r);
  `)
 }
 const pane=add(root,new T.Mesh(new T.CylinderGeometry(1,1,.008,64),pool),pot,-.043,.173)
 pane.rotation.x=Math.PI/2
 const ring=pane.geometry.attributes.position
 const raw=ring.clone()
 const die=add(root,new T.Mesh(new T.BoxGeometry(.234,.03,.012),ceramic),spool,filamentY,.611)
 // Distinct hot roots, cooling filaments and the merged tow at the guide.
 const filaments=group3(root)
 const ends=new T.Vector3(),axis=new T.Vector3(0,1,0),delta=new T.Vector3()
 const segment=(r,R,mat)=>{
  const part=add(filaments,new T.Mesh(new T.CylinderGeometry(r,R,1,7),mat))
  return (a,b)=>{
   delta.subVectors(a,b)
   part.position.copy(b).addScaledVector(delta,.5)
   part.scale.y=delta.length()
   part.quaternion.setFromUnitVectors(axis,delta.normalize())
  }
 }
 const threads=new T.MeshStandardMaterial({color:0xffd68d,roughness:.35,metalness:.16})
 const row=Array.from({length:nozzles},(_,i)=>({
  at:new T.Vector3(spool+.022*(i-5),filamentY,.606),
  root:segment(.0038,.00135,molten),silk:segment(.00135,.00085,threads)
 }))
 const tow=segment(.0037,.0037,threads),eye=new T.Vector3()
 const shutter=shield(root,make,spool,.34,.705,.605,.811)
 const door=shield(root,make,pot,.35,.395,.296,.795)
 return (m,power)=>{
  const j=m.job,k=j?.stage,f=j?.p||0
  const fiber=j?.id==='fiber'||j?.id==='glassFiber'
  const pull=fiber&&k==='draw',fill=k==='form'&&!fiber
  const cooling=k==='cool',plate=!fiber&&(fill||k==='anneal'||cooling)
  const T=m.glassT||300
  glow(ceramic,T,.15)
  glow(molten,T,.65)
  molten.color.setHex(j?.transmission>.55?0x9cbbad:0x413022)
  pool.emissive.copy(molten.emissive)
  pool.color.copy(molten.color)
  die.visible=fiber
  wash.position.set(fiber?.192:pot,-.243,fiber?.51:plate?.286:.472)
  wash.intensity=T>750?plate?.021:.044:0
  wash.color.copy(plate?pool.emissive:ceramic.emissive)
  const cast=fill?clamp((f-.07)/.47):plate?1:0
  pane.visible=cast>0
  if(pane.visible&&pane.userData.cast!==cast){
   pane.userData.cast=cast
   // The meniscus first spreads freely, then reaches the walls of the die.
   const r=.236*Math.sqrt(cast)
   for(let i=0;i<ring.count;i++){
    const x=r*raw.getX(i),z=r*raw.getZ(i)
    ring.setXYZ(i,clamp(x,-.136,.136),raw.getY(i),clamp(z,-.203,.203))
   }
   ring.needsUpdate=true
   pane.geometry.computeBoundingSphere()
  }
  const length=.166*ease((f-.05)/.02)
  melt.visible=fill&&power>0&&f>.05&&f<.54
  melt.position.z=.343-length/2
  melt.scale.y=length
  const show=fill?ease(f/.055):cooling?ease((1-f)/.21):1
  door(plate?show:0)
  shutter(fiber&&(pull||cooling)?cooling?ease((1-f)/.21):ease(f/.095):0)
  const p=pull?f:fiber&&cooling?1:0
  const {radius,turn,guide:x}=winding(p)
  wheel.rotation.x=turn
  coil.visible=p>0
  coil.scale.set(1,radius/.1,radius/.1)
  guide.position.x=spool+x
  filaments.visible=pull||fiber&&cooling
  if(!filaments.visible)return
  eye.set(guide.position.x,filamentY,.363)
  for(const strand of row){
   ends.copy(strand.at).lerp(eye,.16)
   strand.root(strand.at,ends)
   strand.silk(ends,eye)
  }
  tow(eye,ends.set(eye.x,-.093-radius,.235))
 }
}

export function vapourCrucible(){
 lathe([[-.072,0],[-.072,.072],[-.028,.095],[.048,.098],[.069,.079],[.069,.071],[.003,.056]],dark,36)
 for(let j=0;j<4;j++)C(0,0,-.044+j*.023,.10,.012,tube,36)
 C(0,0,.062,.09,.014,steel,32)
}

// A heated boat evaporates onto one inclined tile of the panel at a time.
// Vacuum is provided by the site. The sliding cover is a transfer guard.
export function vapourLine(root,{add,make,group3},glow,shield){
 make(root,()=>{
  // The last bay overhangs the thrust cone. Struts return to saddles
  // on the cylindrical barrel even if the neighbouring bay is empty.
  for(const y of [-.307,.307]){
   B(.31,y,-.022,1.42,.064,.044,steel,.007)
   R([-.348,y,-.022],[.914,.62,-.325],.025,iron)
  }
  for(const x of [.763,.965]){
   B(x,.149,-.058,.079,.936,.049,iron,.005)
   B(x,.606,-.185,.079,.104,.394,steel,.012)
  }
  // The two insulated buses terminate at either end of the crucible.
  for(const s of both){
   const x=.205*s
   B(x,-.164,.168,.094,.099,.126,ivory,.008)
   for(const z of [.132,.15,.168,.186])B(x,-.164,z,.106,.112,.009,iron,.004)
   R([x,-.164,.224],[x*.39,-.164,.224],.021,tube,12)
   pipe([[x,-.164,.228],[x,.119,.228],[x,.215,.123],[x,.37,.123]],.017,tube)
   B(.311*s,.155,.46,.032,.053,.631,iron,.007)
   R([.311*s,.153,.386],[.311*s,.023,.574],.016,steel,12)
   R([.311*s,.153,.574],[.311*s,.023,.574],.023,steel,12)
   B(.311*s,.293,.739,.048,.174,.052,blue,.005)
   B(.29*s,-.214,.204,.052,.103,.197,dark,.007)
   for(const z of [.116,.274])B(.29*s,-.214,z,.061,.107,.017,brass,.004)
   pipe([[.29*s,-.21,.226],[.111*s,-.253,.256],[.05*s,-.21,.244]],.008,alu)
  }
  group([0,-.164,.174],0,vapourCrucible)
  B(0,.334,.431,.578,.047,.531,dark,.024)
  for(let i=-5;i<=5;i++)B(.048*i,.296,.431,.016,.038,.496,iron,.003)
  if(detailed){
   for(const s of both)for(let i=0;i<5;i++)B(.291*s,-.268,.141+i*.026,.036,.005,.011,i?iron:oxide)
   for(let i=0;i<6;i++)B(-.176+.064*i,-.362,.105,.033,.031,.014,i%2?alu:blue)
  }
 })
 const chuck=group3(root,0,.015,.564)
 // The underside faces the source and the inspection port.
 chuck.rotation.x=2.25
 make(chuck,()=>{
  B(0,0,-.023,.497,.449,.042,dark,.016)
  for(const s of both){
   B(0,.216*s,0,.502,.026,.035,alu,.006)
   B(.24*s,0,0,.023,.412,.035,alu,.005)
   R([.23*s,0,-.013],[.337*s,0,-.013],.043,iron)
   R([.309*s,0,-.013],[.309*s,0,-.109],.031,steel)
   for(let i=-4;i<=4;i++)C(.049*i,.217*s,.022,.006,.012,i===0?oxide:steel,6)
  }
  B(0,0,.001,.453,.397,.009,'31595d',.004)
 })
 const source=add(root,new T.Mesh(new T.CylinderGeometry(.064,.064,.008,32),
  new T.MeshStandardMaterial({color:0x899797,metalness:.68,roughness:.23})),0,-.164,.239)
 source.rotation.x=Math.PI/2
 const radiance=add(root,new T.PointLight(0xffb844,0,.74,2),0,-.164,.288)
 const pane=add(chuck,new T.Mesh(new T.PlaneGeometry(.448,.396),paneMaterial(false)),0,0,.006)
 const mirror=add(chuck,new T.Mesh(pane.geometry,new T.MeshStandardMaterial({
  metalness:.92,roughness:.135,color:0xd8dbdf})),0,0,.006)
 const rail=make(chuck,()=>{
  B(0,0,.026,.039,.478,.032,iron,.005)
  B(0,0,.045,.008,.397,.008,brass)
  for(const s of both)B(0,.214*s,.029,.053,.043,.041,blue,.008)
 })
 const cover=shield(root,make,0,.693,.795,.697,.822)
 return (m,power)=>{
  const j=m.job,coating=j?.stage==='coat',p=coating?j.p:0
  const mount=j?.stage==='cut'&&(j.id==='pv'||j.id==='sailPV'||j.id==='reflector')
  cover(coating?ease(p/.075):mount?ease((.21-j.p)/.18):0)
  const face=j?.id==='reflector'?mirror:pane
  for(const o of [mirror,pane])o.visible=o===face&&(coating||mount)
  const progress=mount?1:p
  face.scale.x=Math.max(.0001,progress)
  face.position.x=.224*(progress-1)
  if(face.visible){
   // Lay down new electrode stripes at fixed pitch behind the moving mask.
   const uv=face.geometry.attributes.uv
   uv.setX(1,progress);uv.setX(3,progress);uv.needsUpdate=true
  }
  rail.position.x=(progress-.5)*.448
  const hot=coating&&power>0
  glow(source.material,hot?1910:300,.27)
  radiance.color.copy(source.material.emissive)
  radiance.intensity=hot?.012:0
 }
}
