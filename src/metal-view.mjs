// South-side equipment. Sample only the received state, including unfinished
// jobs. There is no render clock for the deposit, electrode, dies or motors.
import * as T from 'three'
import {box as B,cyl as C,rod as R,lathe,group,along,loft,sheet,detailed} from './mesh.mjs'
import {wheelFittings} from './cinematic-machines.mjs'
import {pipe} from './plant-detail.mjs'
import {cargo} from './hardware.mjs'
import {bladeSection} from './mobility.mjs'
import {PLANT,ROVER} from './power.mjs'
import {SENSOR} from './exposure.mjs'
import {SUN_RADIUS,clamp} from './physics.mjs'
import {recipes} from './metallurgy.mjs'
import {metalSockets,tag} from './selection.mjs'
import {glassWorks,vapourLine} from './glass-view.mjs'
import {localPlants} from './machine-hardware.mjs'

const tau=2*Math.PI,both=[-1,1],axis=new T.Vector3(0,0,1)
const alloy='989491',steel='c3c5c1',alu='bdc4c8',foil='e8aa42',white='f2f0e6'
const orange='de511b',tube='b77943',dark='242d38',ink='111922',blue='377c94'
const swing=t=>clamp(t)**2*(3-2*clamp(t))

// A reserved beam stays with the dock stock until the carrier picks it
// up. It is never a second piece growing in the ceramic sintering bed.
export function bedJob([first,next]){
 const work=first?.p<1?first:next
 return work?.metal||localPlants.includes(work?.k)||['pv','reflector','insulation'].includes(work?.k)?undefined:work
}

// Three narrow pass bands. Divide the monochromatic Planck radiance
// by the irradiance of a uniform solar disc in the very same band.
const solidAngle=Math.PI*Math.sin(SUN_RADIUS)**2
export function incandescence(T,lambda){
 const c=14387769/lambda
 return T>0?Math.expm1(c/5772)/Math.expm1(c/T)/solidAngle:0
}
export function glow(material,T,transmission){
 const gain=SENSOR*transmission
 material.emissive.setRGB(gain*incandescence(T,650),gain*incandescence(T,550),gain*incandescence(T,450))
}

// Additive wheel blank. The bearing and axle caps are fitted later. Keep
// the original rolling radius, tooth profile and the centre of each axle.
export function lunarWheel(mounted=true){
 const b=ROVER.b/2,n=detailed?36:18
 lathe([[-b,.142],[-b,.147],[b,.147],[b,.142],[-b,.142]],alloy,n)
 lathe([[-.053,.032],[-.053,.05],[.053,.05],[.053,.032],[-.053,.032]],steel,n)
 // Sacrificial webs under the overhanging spokes. The finishing cut
 // removes them with the rest of the machining allowance.
 if(!mounted){
  lathe([[-b,.034],[-.052,.034],[-.052,.037],[-b,.037],[-b,.034]],alloy,n)
  for(let i=0;i<9;i++)group([0,0,0],i*tau/9,()=>{
   for(const s of both)loft([[.044,0,-.047],[.14,s*.03344,-.066]].map(([x,y,z])=>
    [[x,y-.0006,-b],[x,y+.0006,-b],[x,y+.0006,z],[x,y-.0006,z]]),alloy)
  })
 }
 for(const s of both){
  lathe([[b-.009,.134],[b-.009,.148],[b-.002,.148],[b,.146],[b,.132],[b-.005,.132],[b-.009,.134]]
   .map(([z,r])=>[s*z,r]),steel,n,0,s*tau)
  for(let i=0;i<9;i++)group([0,0,0],i*tau/9,()=>{
   for(const side of both){
    const mid=side*.022
    loft([[.044,0,.039],[.14,mid*1.52,.058]].map(([x,y,z])=>
     [[-1,-1],[1,-1],[1,1],[-1,1]].map(([u,v])=>[x,y+.002*u,s*z+.008*v])),alloy)
   }
  })
  if(mounted){
   C(0,0,s*.054,.039,.01,dark,n)
   C(0,0,s*.063,.026,.01,steel,12,.002)
   if(detailed)for(let i=0;i<6;i++)group([0,0,0],i*tau/6,()=>C(.043,0,s*.055,.004,.005,dark,6))
  }
 }
 for(let i=0;i<18;i++)group([0,0,0],i*tau/18,()=>sheet([-b,0,b].map(bladeSection),steel))
 if(detailed)for(let i=-4;i<=4;i++){
  const z=i*.013
  lathe([[z-.001,.147],[z,.148],[z+.001,.147]],steel,n)
 }
}

// A detail change reconstructs the reference rig. Restore the original
// photo data after a replacement, and keep each rim's own dust buffer.
export function fitWheels(f,local,pack,bind,film=false){
 const {wheels}=f
 if(f.earth&&wheels[0].geometry!==f.lunar){
  for(const g of f.earth)g.geometry.dispose()
  delete f.earth;delete f.lunar
 }
 if(local&&(!f.earth||!!f.lunar.userData.film!==film)){
  if(f.earth)for(const w of wheels)w.geometry.dispose()
  else f.earth=wheels.map(({geometry,material})=>({geometry,material}))
  f.lunar=pack(()=>{lunarWheel();if(film)wheelFittings()})
  if(film)f.lunar.userData.film=true
  wheels.forEach((wheel,i)=>{
   wheel.geometry=i?f.lunar.clone():f.lunar
   bind(film?'cinema-lunarWheel':'lunarWheel',[wheel])
  })
 }else if(f.earth&&!local){
  wheels.forEach((wheel,i)=>{wheel.geometry.dispose();Object.assign(wheel,f.earth[i])})
  delete f.earth;delete f.lunar
 }
}

export function blank(id){
 const [x,y,h]=recipes[id].size
 if(id==='wheel')return group([0,0,h/2],0,()=>lunarWheel(false))
 if(id==='gear'){
  const r=x/2
  lathe([[0,.021],[0,r-.009],[h,r-.009],[h,.021],[0,.021]],alloy,48)
  for(let i=0;i<24;i++)group([0,0,0],i*tau/24,()=>B(r-.008,0,h/2,.015,.011,h,steel,.002))
 }else if(id==='frame'){
  for(const s of both){
   B(0,s*(y/2-.012),h/2,x,.024,h,steel,.005)
   B(s*(x/2-.012),0,h/2,.024,y-.047,h,alloy,.005)
   R([s*(x/2-.017),-.15,.011],[s*.011,.15,.011],.011,steel)
  }
 }else if(id==='wedge'){
  const row=z=>[[-x/2,-y/2,z],[x/2,-y/2,z],[x/2,y/2,z],[-x/2,y/2,z]]
  loft([row(0),row(h).map(([u,v,z])=>[u,v,u<0?z:.005])],steel)
 }else{
  const bar=id==='link'||id==='tool'
  B(0,0,h/2,x-(bar?y:0),bar?y*.4:y,h,alloy,.006,.002)
  if(bar)for(const s of both)C(s*(x-y)/2,0,h/2,y/2,h,steel,24,.003)
 }
}

// All eight processes share the same 2 mm display increment. Reconstruct
// the current scan from the deposited fraction, even after a long seek.
export function scan(id,f){
 const [x,y,h]=recipes[id].size
 const layers=Math.ceil(h/.002),t=clamp(f)*layers,u=t-Math.floor(t)
 const z=h*Math.ceil(t)/layers
 if(id==='gear'||id==='wheel'){
  const r=id==='gear'?x/2-.014:.145
  return [r*Math.cos(tau*u),r*Math.sin(tau*u),z]
 }
 if(id==='frame'){
  const dx=x-.024,dy=y-.024,p=2*(dx+dy)*u
  return [-dx/2+clamp(p,0,dx)-clamp(p-dx-dy,0,dx),-dy/2+clamp(p-dx,0,dy)-clamp(p-2*dx-dy,0,dy),z]
 }
 if(id==='wedge'){
  const length=x*(1-clamp((z-.005)/(h-.005)))
  return [-x/2+length*(.5+.46*Math.cos(tau*u)),0,z]
 }
 return [x*.46*Math.cos(tau*u),0,z]
}

// Ribs engage the station's two service rails. Power and the coolant
// return use separate feedthroughs on the back of each baseplate.
function chassis(width,id){
 const w=width/2
 B(0,.38,.445,width,.044,.89,dark,.021)
 B(0,0,.026,width,.78,.052,alu,.031,.009)
 B(0,0,.075,width-.021,.76,.048,dark,.009)
 B(0,0,.875,width,.76,.058,white,.023,.009)
 B(0,-.39,.871,width-.044,.024,.022,id==='mre'||id==='lathe'?orange:blue)
 for(const s of both){
  const x=s*(w-.035)
  B(x,.29,.455,.061,.101,.816,alu,.01)
  B(x,.325,.77,.059,.24,.048,steel)
  B(x,-.349,.457,.041,.046,.815,alu,.007)
  B(x,-.376,.457,.019,.012,.745,dark)
  B(x,0,.82,.042,.72,.052,alu)
  B(x,.495,.052,.066,.257,.059,alloy,.012)
  R([x,.38,.684],[x,.701,.684],.021,steel,8)
  pipe([[x,.24,.81],[x,.24,.09],[x,.495,.09]],.013,s>0?tube:ink)
  if(!detailed)continue
  for(const z of [.09,.805]){
   B(x,-.345,z,.07,.079,.067,steel,.006)
   R([x,-.383,z],[x,-.394,z],.012,dark,6)
  }
  for(let i=0;i<4;i++)B(s*.085+.016*i,-.388,.074,.006,.018,.026,steel)
  for(const z of [.27,.44,.61])B(x,.254,z,.052,.069,.019,alloy,.003)
 }
}

const nozzleX=.232,nozzleY=-.146,spout=.474,moldZ=.143
function smelter(){
 group([-.174,-.019,0],0,()=>{
  C(0,0,.43,.175,.66,dark,32)
  for(const z of [.213,.295,.55,.64]){
   C(0,0,z,.204,.042,alloy,32,.005)
   C(0,0,z,.206,.011,steel,32)
  }
  for(let i=0;i<12;i++)group([0,0,0],i*tau/12,()=>{
   B(.194,0,.428,.021,.024,.253,alloy,.004)
   if(detailed)for(const z of [.244,.523,.672])C(.184,0,z,.008,.027,steel,6)
  })
  C(0,0,.132,.21,.064,white,32,.007)
  C(0,0,.707,.192,.071,white,32,.011)
  for(const s of both){
   C(.072*s,0,.769,.034,.12,dark)
   for(const z of [.758,.787,.817])C(.072*s,0,z,.046,.014,white)
   pipe([[.072*s,0,.8],[.072*s,0,.83],[.072*s,.36,.83]],.015,tube)
  }
  for(const z of [.172,.254,.584])C(0,0,z,.195,.019,tube,32,.003)
  pipe([[0,.17,.456],[0,.265,.456],[0,.265,.207],[0,.363,.207]],.028,steel)
  pipe([[0,0,.736],[0,.014,.784],[0,.357,.784]],.021,steel)
 })
 // Insulated tundish and bottom-pour nozzle sit above the mould socket.
 R([-.066,nozzleY,.597],[nozzleX,nozzleY,.597],.034,alloy)
 for(let i=0;i<6;i++){
  const x=.038*i
  R([x,nozzleY,.597],[x+.017,nozzleY,.597],.046,i===3?orange:steel)
 }
 C(nozzleX,nozzleY,.664,.049,.265,white,16,.006)
 C(nozzleX,nozzleY,.535,.064,.051,alloy,16,.01)
 C(nozzleX,nozzleY,.501,.033,.054,steel,12)
 C(nozzleX,nozzleY,.798,.091,.086,blue,16,.008)
 for(const z of [.556,.636,.701])C(nozzleX,nozzleY,z,.053,.009,tube,16)
 if(detailed){
  for(let i=0;i<8;i++)group([nozzleX,nozzleY,.798],i*tau/8,()=>C(.074,0,.042,.006,.007,steel,6))
  for(const s of both){
   const x=nozzleX+s*.057
   C(x,nozzleY,.708,.006,.149,steel,8)
   R([x,nozzleY,.64],[nozzleX,nozzleY,.64],.007,steel,8)
  }
  for(let i=0;i<8;i++){
   const x=-.322+.044*i
   R([x,-.356,.079],[x+.026,-.356,.048],.007,orange,6)
  }
 }
 pipe([[nozzleX,nozzleY,.716],[nozzleX,.16,.716],[nozzleX,.16,.554],[nozzleX,.36,.554]],.018,ink)
 for(const s of both){
  B(nozzleX+s*.128,0,.112,.027,.704,.033,steel)
  B(nozzleX+s*.128,-.331,.127,.037,.045,.064,orange,.004)
 }
 B(nozzleX,.321,.459,.30,.071,.43,alloy,.015)
 if(detailed)for(let j=0;j<11;j++)B(nozzleX,.264,.29+.032*j,.265,.061,.009,steel)
}

export function die(){
 B(nozzleX,nozzleY,.134,.306,.205,.018,alloy,.004)
 B(nozzleX,nozzleY,moldZ+.002,.261,.175,.004,'958676')
 for(const s of both){
  B(nozzleX+s*.112,nozzleY,.174,.037,.174,.062,'b4a79a',.006,.002)
  B(nozzleX,nozzleY+s*.069,.174,.187,.036,.062,'b4a79a',.004,.002)
  B(nozzleX,nozzleY+s*.093,.165,.268,.012,.049,alloy)
 }
}

export const ingotSize=[.187,.102,.047],ingotColor=0x948379
// Shutter slats telescope behind the header as the work tray opens.
// Handoff to the internal transfer arm takes place behind the shield.
function shield(parent,make,x,width,z,h,header=z,skin){
 const casing=make(parent,()=>{
  for(const s of both){
   const a=x+s*(width/2+.006)
   const v=z-h-.011
   B(a,-.424,(v+.865)/2,.013,.08,.865-v,alu,.002)
   B(a,-.462,(v+.865)/2,.024,.013,.865-v,dark,.002)
   B(a,-.385,v,.028,.17,.035,steel,.004)
   B(a,-.372,.853,.028,.181,.048,steel,.004)
  }
  B(x,-.402,header,width,.138,.046,alu,.006)
  if(detailed)for(const s of both)for(const h of [header-.014,header+.014])
   R([x+s*width*.44,-.479,h],[x+s*width*.44,-.470,h],.005,dark,6)
 })
 const blades=Array.from({length:8},(_,i)=>make(parent,()=>{
  B(0,0,0,width,.006,h/8+.003,alloy,.002)
  B(0,-.004,-h/16+.004,width,.004,.008,i===7?orange:steel)
 },x,-.4-i*.007,z))
 if(skin){
  skin.push([casing,0,0,0])
  blades.forEach((o,i)=>skin.push([o,x,o.position.y,z-(i+.5)*h/8]))
 }
 return opening=>{
  for(const [i,blade] of blades.entries())blade.position.z=z+(header-z)*opening-(i+.5)*h/8*(1-opening)
 }
}

const furnaceLight=()=>new T.PointLight(0xffffff,0,.86,2)
function furnace(root,{add,make,wash=add(root,furnaceLight())},guard){
 make(root,smelter)
 const bath=add(root,new T.Mesh(new T.CylinderGeometry(.184,.184,.218,32),
  new T.MeshStandardMaterial({color:0x35251a,roughness:.57})),-.174,-.019,.421)
 bath.rotation.x=Math.PI/2
 const hot=new T.MeshStandardMaterial({color:ingotColor,roughness:.34,metalness:.69})
 const stream=add(root,new T.Mesh(new T.CylinderGeometry(.010,.007,1,12),hot),nozzleX,nozzleY,spout)
 stream.rotation.x=Math.PI/2
 const casting=make(root,die)
 const bar=add(casting,new T.Mesh(new T.BoxGeometry(ingotSize[0],ingotSize[1],1),hot),nozzleX,nozzleY,moldZ)
 const door=guard(root,make,nozzleX,.34,.581,.485,.774)
 return (m,power)=>{
  const cast=m.job?.stage==='cast'
  const p=cast?m.job.p:m.job?.id==='ingot'&&m.job.stage==='heat'?m.job.resume||0:0
  const poured=clamp((p-.11)/.66),fill=ingotSize[2]*poured
  const open=swing(p/.08)*swing((1-p)/.13)
  door(open)
  casting.visible=p>0
  glow(bath.material,m.T,.04)
  glow(hot,m.T,.14)
  bar.visible=fill>0
  bar.scale.z=fill
  bar.position.z=moldZ+.004+fill/2
  stream.visible=cast&&power>0&&p>.10&&p<.775
  const length=(spout-bar.position.z-fill/2)*swing((p-.10)/.01)
  stream.position.z=spout-length/2
  stream.scale.set(1,length,1)
  wash.color.copy(bath.material.emissive)
  wash.intensity=.016+(stream.visible?.037:0)
  wash.position.set(stream.visible?.113:-.067,-.238,.431)
 }
}

function printer(root,{make,add,group3,pack,wirePrint},guard){
 const bottom=.175
 make(root,()=>{
  B(0,0,.117,.675,.67,.043,alloy,.017)
  B(0,0,.155,.63,.63,.04,alu,.016,.004)
  for(const s of both){
   B(s*.348,0,.45,.042,.646,.084,dark,.009)
   B(s*.348,0,.495,.018,.63,.008,steel)
   C(s*.338,-.326,.442,.013,.685,steel,12)
   for(let i=-4;i<=4;i++)C(.064*i,s*.303,.176,.006,.002,dark,6)
  }
  if(detailed){
   // The return feedthrough and wire spool are fixed to the backplane.
   along([-.18,.353,.528],[-.18,.26,.528],h=>{
    C(0,0,h/2,.114,h,alloy,24)
    for(const z of [0,h])C(0,0,z,.129,.008,alu,24)
    C(0,0,h,.039,.043,dark,16)
    for(let j=0;j<6;j++)group([0,0,h],j*tau/6,()=>C(.078,0,.004,.024,.006,dark,16))
   })
   pipe([[-.066,.279,.528],[-.066,.279,.727],[-.066,.325,.816],[.27,.325,.816],[.27,.36,.816]],.003,steel)
   for(let j=0;j<8;j++)B(.171,.331,.467+j*.028,.217,.058,.014,alloy,.003)
   for(const s of both)for(let i=-3;i<=3;i++){
    const x=i*.072
    B(x,s*.31,.146,.045,.028,.031,dark,.006)
    C(x,s*.311,.163,.006,.003,steel,6)
   }
  }
  // Cooling channels terminate in two headers under the platen.
  for(let i=0;i<10;i++)B(-.239+i*.053,-.341,.127,.038,.032,.023,tube,.004)
 })
 const gantry=group3(root),gun=group3(gantry)
 make(gantry,()=>{
  B(0,0,.706,.769,.081,.074,dark,.005)
  for(const s of both){
   B(.354*s,0,.619,.065,.08,.263,alu,.011)
   B(.354*s,0,.495,.074,.113,.065,blue,.011)
   R([-.359,-.049,.706+s*.024],[.359,-.049,.706+s*.024],.009,steel)
  }
 })
 make(gun,()=>{
  B(0,0,.72,.122,.15,.155,white,.013,.006)
  C(0,0,.623,.049,.083,dark,24)
  C(0,0,.606,.05,.024,tube,24)
 })
 const head=make(gun,()=>{
  lathe([[.041,.012],[.06,.029],[.096,.029],[.11,.043],[.158,.043],[.158,0]],steel,24)
  for(const z of [.092,.118,.137])C(0,0,z,.045,.012,tube,24)
  R([.067,0,.166],[.019,0,.026],.008,alloy)
  R([.019,0,.026],[0,0,0],.0018,steel,8)
  R([.067,0,.145],[0,0,.133],.012,dark,8)
  if(detailed){
   for(let i=0;i<8;i++)group([0,0,0],i*tau/8,()=>{
    C(.037,0,.104,.003,.095,steel,6)
    C(.037,0,.07,.005,.01,alloy,6)
   })
   pipe([[0,.034,.129],[.027,.061,.152],[.066,.061,.152],[.068,0,.162]],.006,tube)
   C(0,0,.064,.032,.011,alu,18)
  }
 })
 const post=make(gun,()=>C(0,0,.5,.028,1,alloy,20))
 const plane=new T.Plane(),normal=new T.Vector3(),point=new T.Vector3(),rotation=new T.Quaternion()
 const work=add(root,new T.Mesh(new T.BufferGeometry(),wirePrint(plane)),0,0,bottom)
 work.castShadow=work.receiveShadow=true
 work.material.clipShadows=true
 const pool=add(head,new T.Mesh(new T.SphereGeometry(.0075,14,8),new T.MeshStandardMaterial()),0,0,.002)
 const glowAt=add(head,new T.PointLight(0xffffff,0,.42,2),0,-.01,.019)
 const cover=guard(root,make,0,.74,.792,.674)
 return (m,power,away)=>{
  gun.visible=!away
  const active=!away&&m.job?.stage==='print',p=active?m.job.p:0
  const id=active?m.job.id:'wheel'
  cover(swing(p/.025)*swing((1-p)/.06))
  const [x,y,z]=scan(id,clamp((p-.018)/.957))
  work.visible=z>0
  glowAt.intensity=0
  pool.visible=active&&power>0&&p>.018&&p<.975
  if(!active){
   head.position.z=bottom+.31
   gun.position.x=0;gantry.position.y=0
   post.position.z=head.position.z+.156
   post.visible=false
   return
  }
  if(id!==work.userData.blank||work.geometry.userData.detailed!==head.geometry.userData.detailed){
   work.geometry.dispose()
   work.geometry=pack(()=>blank(id))
   work.userData.blank=id
  }
  plane.setFromNormalAndCoplanarPoint(normal.copy(axis).negate().applyQuaternion(root.getWorldQuaternion(rotation)),
   root.localToWorld(point.set(0,0,bottom+z)))
  head.position.z=bottom+z
  gun.position.x=x;gantry.position.y=y
  post.position.z=head.position.z+.156
  post.scale.z=.598-post.position.z
  post.visible=true
  if(pool.visible){
   glow(pool.material,2150,.38)
   glowAt.color.copy(pool.material.emissive)
   glowAt.intensity=.00015*clamp(power/3)
  }
 }
}

function mill(root,{make,group3},latheMode,guard){
 const motor=group3(root,-.147,0,.376)
 make(root,()=>{
  for(const s of both){
   B(.021,.14*s,.162,.503,.072,.123,alloy,.008)
   B(.021,.14*s,.225,.486,.041,.016,steel,.003)
  }
  B(-.178,0,.362,.154,.361,.427,white,.032,.018)
  B(-.178,-.178,.362,.134,.035,.321,latheMode?orange:blue,.009)
  B(.164,0,.267,.151,.37,.069,alu,.007)
  C(.19,.136,.445,.064,.42,alloy,16)
  B(.17,.04,.618,.144,.32,.091,alu,.016)
  C(.17,0,.517,.039,.17,steel,16)
  if(detailed)for(let i=0;i<7;i++)B(-.179,-.202,.289+i*.027,.093,.015,.013,dark,.003)
  if(!latheMode)for(const z of [.314,.438])R([.111,-.135,z],[.111,.135,z],.053,alloy,18)
 })
 make(motor,()=>along([0,0,0],[.404,0,0],()=>{
  C(0,0,.063,.126,.061,steel,24,.011)
  C(0,0,.102,.079,.023,dark,24)
  for(let i=0;i<3;i++)group([0,0,0],tau*i/3,()=>B(.058,0,.119,.074,.032,.064,alloy,.007))
 }))
 const stock=make(motor,()=>R([.086,0,0],[.409,0,0],latheMode?.029:.009,steel,16))
 const screen=guard(root,make,0,.51,.795,.689)
 return m=>{
  const p=m.job?.stage===(latheMode?'cut':'extrude')?m.job.p:0
  motor.rotation.x=tau*24*p
  stock.visible=p>0
  screen(swing(p/.1)*swing((1-p)/.1))
 }
}

// Final case to the service bay. The truck engages the powered dock
// attachment. Keep the lift outboard of mounted skids during translation.
export function liftPath(at,x,p){
 const up=swing((p-.17)/.20),out=swing((p-.35)/.08),across=swing((p-.43)/.20)
 const dock=swing((p-.63)/.16)
 return [at.x+(x-at.x)*across,at.y+(-2.95-at.y)*out+1.013*dock,at.z+(1.641-at.z)*up]
}
function loader({make,group3,base}){
 const jib=group3(base)
 make(jib,()=>{
  B(-3.72,-1.158,2.766,.153,.208,.104,alu,.012)
  R([-3.72,-1.149,2.754],[-3.72,-.89,2.554],.035,steel)
 })
 const slide=make(jib,()=>B(0,0,0,.065,1,.065,alloy,.007))
 const rail=make(jib,()=>B(0,0,0,1,.069,.066,alu,.008))
 const fork=make(jib,()=>B(0,.5,0,.095,1,.034,alloy,.009))
 const hook=make(jib,()=>{
  B(0,0,0,.175,.12,.055,orange,.012)
  for(const s of both)C(s*.059,0,.5,.006,1,steel,6)
 })
 const box=make(jib,cargo)
 box.scale.set(1.3,1.3,2.03)
 const cover=make(jib,()=>{
  B(0,0,.5,1,1,1,alloy,.02,.012)
  for(const s of both)B(.348*s,0,.5,.052,1.013,1.012,dark)
  B(0,-.505,.5,.341,.016,.082,orange)
 })
 return {jib,set(f,id,p){
  jib.visible=true
  const {crate,o}=f,[x,width]=metalSockets[id]
  const at=base.worldToLocal(o.localToWorld(crate.position.clone()))
  const [a,b,z]=liftPath(at,x,p)
  const arm=swing(p/.1)*swing((1-p)/.15)
  // The hoist stays beyond the radiators. Its fork inserts the box
  // underneath them on the last metre of travel.
  const j=-3.72+(a+3.72)*arm,k=-1.19+(Math.min(b,-2.85)+1.19)*arm
  slide.position.set(-3.72,(k-1.19)/2,2.766)
  slide.scale.y=Math.abs(k+1.19)+.12
  rail.position.set((j-3.72)/2,k,2.71)
  rail.scale.x=Math.abs(j+3.72)+.089
  const release=swing((p-.1)/.07)*swing((.85-p)/.06)
  const height=2.69-(2.69-z-.607)*release
  hook.position.set(j,k,height)
  hook.scale.z=Math.max(.01,2.705-height)
  fork.position.set(j,k,height)
  fork.scale.y=Math.max(.01,(b-k)*swing((.81-p)/.02)*swing((p-.1)/.07))
  crate.visible=p<.17
  box.visible=p>=.17&&p<.86
  box.position.set(a,b,z)
  box.rotation.z=o.rotation.z*(1-swing((p-.32)/.18))
  // The collapsed, nested guards close around the box on the transfer
  // rail. The receiving tray opens only when the case has been seated.
  const open=swing((p-.79)/.07),clear=swing((p-.86)/.14)
  cover.visible=open>0
  cover.position.set(x,-1.962,1.641)
  cover.scale.set((width+.015)*open,.94*open,.928*open*(1-clear))
 }}
}

export function radiatorLeaf(width){
 B(0,0,0,width,.1,.004,steel,.002)
 B(0,0,.003,width-.016,.096,.002,white)
 for(const s of both)B((width/2+.001)*s,0,0,.009,.108,.012,tube)
}
function radiatorBank({base,make,group3},x,width,id){
 const mount=tag(group3(base,x,-1.596,2.56),'equipment',id)
 make(mount,()=>{
  for(const s of both){
   R([s*(width/2-.06),.46,-.041],[s*(width/2-.06),0,0],.026,steel)
   R([s*(width/2-.06),.3,-.172],[s*(width/2-.06),0,0],.019,tube)
  }
  B(0,0,0,width+.05,.058,.056,alloy,.01)
 })
 const leaves=Array.from({length:10},()=>make(mount,()=>radiatorLeaf(width)))
 return progress=>{
  mount.visible=progress>0
  for(const [i,part] of leaves.entries())part.position.set(0,-.05-i*.1*swing(progress),.004+i*.009)
 }
}

export function tankShell(){
 lathe([[-.391,0],[-.382,.11],[-.346,.203],[-.275,.276],[-.193,.29],
  [.193,.29],[.275,.276],[.346,.203],[.382,.11],[.391,0]],steel,36)
 C(0,0,0,.291,.079,white,36)
 for(const s of both){
  C(0,0,s*.16,.299,.034,alloy,36)
  B(.162*s,-.485,.167,.061,.59,.056,alu,.009)
  R([.162*s,-.218,-.162],[.162*s,-.628,.167],.018,steel)
 }
 pipe([[0,0,.387],[0,0,.432],[0,-.42,.432]],.019,tube)
}
function additions(api){
 const {base,make,group3}=api
 let shell,bank,table
 return (w,active)=>{
  // A metal-only first flight can have the same rail pickup point
  // without the ceramic printer. Its receiving tray rests on the deck.
  const tray=active&&(w.equipment.lathe||w.equipment.glassworks||w.equipment.coater)&&!w.equipment.furnace
  if(tray&&!table)table=tag(make(base,()=>{
   B(-2.7,0,.992,1.17,1.181,.213,dark,.04)
   for(const s of both){
    B(-2.7,.413*s,1.192,1.063,.088,.237,alu,.009)
    B(-2.7,.413*s,1.231,1.072,.103,.046,blue)
    for(const x of [-3.14,-2.26])C(x,.413*s,1.181,.069,.214,alloy,12)
   }
   B(-2.7,0,1.338,1.05,1.21,.076,steel,.012)
  }),'equipment','lathe')
  if(table)table.visible=!!tray
  const task=w.maintenance?.active
  const progress=k=>!active?0:w.metal?.installed[k]?1:
   task?.phase==='work'&&task.action==='local'&&task.part===k?task.progress:0
  const radiator=progress('radiator'),tank=progress('shell')
  if(radiator&&!bank)bank=radiatorBank(api,-6.22,1,'radiator')
  bank?.(radiator)
  if(tank&&!shell){
   shell=tag(group3(base,-5.45,1.67,.522),'equipment','tank')
   make(shell,tankShell)
  }
  if(shell){
   shell.visible=tank>0
   shell.position.y=1.43+.24*swing(tank)
  }
 }
}

export function equipmentBay(id,api,inspection=false){
 // Park the shutters above the tray in the product view so the mill
 // rollers and furnace are identifiable even at thumbnail resolution.
 const skin=api.skin
 const guard=inspection?(...args)=>{shield(...args)(1);return ()=>{}}:
  skin?(p,make,x,width,z,h,header)=>shield(p,make,x,width,z,h,header,skin):shield
 const root=tag(api.group3(api.base),'equipment',id)
 const body=api.make(root,()=>chassis(metalSockets[id][1],id))
 if(skin)skin.push([body,0,0,0])
 const run=id==='mre'?furnace(root,api,guard):id==='ebm'?printer(root,api,guard):
  id==='glassworks'?glassWorks(root,api,glow,guard):id==='coater'?vapourLine(root,api,glow,guard):
  mill(root,api,id==='lathe',guard)
 return {root,run,skin}
}

export function metalWorks(api){
 const mounts={},update=additions(api)
 // Keep the surface light count stable as the MRE is fitted or removed.
 // Park it off the payload so flight programs are unaffected.
 const wash=api.scene?api.add(api.scene,furnaceLight()):undefined
 let lift
 return (w,active,power,fleet)=>{
  const m=w.metal
  if(lift)lift.jib.visible=false
  update(w,active)
  for(const id in metalSockets){
   const [x]=metalSockets[id],installed=!!w.equipment[id]
   let p=0
   if(active&&!installed){
    const i=w.rovers.findIndex(r=>r.installing?.[0]===id)
    if(i>=0){
     lift??=loader(api)
     p=clamp(w.rovers[i].fitTime/PLANT.place)
     lift.set(fleet[i],id,p)
    }
   }
   if(!installed&&p<.86&&!mounts[id])continue
   const {root,run,panel,skin}=mounts[id]??={...equipmentBay(id,{...api,skin:[],wash}),panel:id==='mre'?radiatorBank(api,-4.638,2,'mre'):null}
   root.visible=!!(m&&active&&(installed||p>=.86))
   if(id==='mre'&&wash){
    const parent=root.visible?root:api.scene
    if(wash.parent!==parent)parent.add(wash)
    if(!root.visible)wash.intensity=0
   }
   panel?.(root.visible?installed?1:swing((p-.86)/.14):0)
   if(!root.visible)continue
   root.position.set(x,-1.937,1.641)
   if(installed&&api.weather?.())for(const [o,u,v,h] of skin)
    api.attachedDeposit(o.geometry,'ship',w,x+u,-1.937+v,1.641+h)
   run(m,power,id==='ebm'&&w.lineWork?.gunAway)
  }
 }
}
