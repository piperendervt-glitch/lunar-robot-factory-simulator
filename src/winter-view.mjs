// Nothing here dispatches a load. Mechanical gauges reflect the inventories
// in the visible world, including a paused or unpowered plant.
import * as T from 'three'
import {lead,leadIndex} from './site-lead.mjs'
import {box as B,cyl as C,rod as R,group,along,lathe} from './mesh.mjs'
import {plant} from './hardware.mjs'
import {tag} from './selection.mjs'
import {barePair} from './bare-wire-view.mjs'
import {opticalTracker} from './optical-view.mjs'
import {clamp} from './physics.mjs'
import {PLANT} from './power.mjs'
import {RFC,bathCapacity} from './winter-plant.mjs'
import {winterBays,towerPose} from './winter-rig.mjs'

const ink='17202c',black='07090a',white='f2f0e6',steel='989491',alloy='c3c5c1'
const grey='586574',bronze='b77943',gold='e8aa42',orange='de511b',blue='377c94'
const both=[-1,1]
const V=(...a)=>new T.Vector3(...a)
function pipe(path,r,k){
 for(let i=1;i<path.length;i++)R(path[i-1],path[i],r,k,10)
}
function dial(x,y,z){
 const face=(dy,r,k,d)=>R([x,y+dy,z],[x,y+dy+d,z],r,k,24)
 face(0,.047,steel,.04)
 face(-.006,.042,ink,.007)
 face(-.008,.039,white,.003)
 for(let i=0;i<=10;i++){
  const a=(i/10-.5)*4.2
  const at=r=>[x+r*Math.sin(a),y-.009,z+r*Math.cos(a)]
  R(at(.028),at(.037),.0018,i===10?orange:ink,6)
 }
}
function pump(){
 // Alternating bipolar plates with four insulated tension rods, a port
 // on each end plate and separate feed and return headers.
 for(let j=-11;j<=11;j++){
  B(-.12+.016*j,-.212,.012,.013,.126,.238,j%2?steel:ink,.008)
  B(-.12+.016*j,-.278,.013,.011,.007,.192,j%2?grey:blue)
 }
 for(const s of both){
  const x=-.12+s*.197
  B(x,-.215,.009,.027,.17,.287,alloy,.007,.004)
  B(x,-.306,.012,.024,.014,.151,gold)
  for(const y of [-.286,-.151])for(const z of [-.107,.127]){
   R([-.348,y,z],[.109,y,z],.006,grey,8)
   R([x-.022,y,z],[x+.022,y,z],.011,steel,6)
  }
  const z=s*.063,k=s>0?blue:bronze
  pipe([[x,-.21,z],[x+.037*s,-.21,z],[x+.037*s,-.274,z],[x+.037*s,-.274,.17],
   [x,-.264,.188],[x,-.198,.188]],.011,k)
  C(x+.037*s,-.274,.101,.016,.027,alloy,12)
 }
 // Compressor and coolant separator.
 R([.236,-.138,.053],[.236,-.292,.053],.099,grey,20)
 R([.236,-.283,.053],[.236,-.303,.053],.095,alloy,24)
 R([.236,-.303,.053],[.236,-.309,.053],.072,ink,24)
 R([.236,-.309,.053],[.236,-.315,.053],.041,gold,16)
 for(let i=0;i<8;i++){
  const a=i*Math.PI/4,x=.236+.083*Math.cos(a),z=.053+.083*Math.sin(a)
  R([x,-.305,z],[x,-.313,z],.006,grey,6)
 }
 B(.23,-.197,-.113,.243,.121,.105,grey,.009)
 for(let i=0;i<11;i++)B(.134+i*.019,-.265,-.113,.012,.049,.09,steel)
 pipe([[.324,-.232,.074],[.348,-.232,.118],[.348,-.232,.198]],.011,bronze)
}
export function bottleNeck(k){
 lathe([[0,.134],[.023,.130],[.048,.106],[.062,.069],[.071,.041],[.075,.035],[.077,0]],white)
 C(0,0,.025,.132,.024,k,24)
 C(0,0,.085,.039,.027,steel,12)
 C(0,0,.101,.027,.016,bronze,6)
 C(0,0,.113,.01,.011,ink,10)
 B(0,0,.12,.097,.016,.014,k,.004)
}
function bottles(){
 // The front bulkhead exposes necks, regulators and the valve handles.
 // Cylinders and the liquid bladder occupy the recessed part of the bay.
 B(0,-.156,.015,.736,.061,.31,grey,.015)
 for(const s of both){
  const x=s*.185,k=s===1?blue:gold
  along([x,-.184,.018],[x,-.31,.018],()=>bottleNeck(k))
  pipe([[x+.029*s,-.266,.018],[x+s*.132,-.266,.018],[x+s*.155,-.266,.052],
   [x+s*.155,-.266,.162],[x+s*.137,-.238,.198]],.009,bronze)
 }
 dial(0,-.272,.044)
}
function sand(){
 // A sealed insulated crucible. The hot material inside does not shine
 // through its shell. Only the local charge gauge is exposed.
 B(0,-.185,.012,.684,.113,.302,white,.019,.01)
 for(let j=-4;j<=4;j++)B(j*.074,-.245,.012,.067,.012,.278,'d9d7cf',.004)
 for(const s of both){
  B(s*.24,-.248,.012,.031,.021,.308,steel)
  const x=s*.299
  pipe([[x,-.162,-.093],[x,-.282,-.093],[s*.15,-.282,-.093],[s*.15,-.282,.111],
   [x,-.282,.111],[x,-.198,.111]],.016,bronze)
  for(const z of [-.071,.092])C(s*.15,-.282,z,.023,.027,gold,12)
 }
 B(0,-.254,.021,.163,.027,.166,grey,.009)
 dial(0,-.304,.044)
}
export function winterPanel(id){
  B(0,-.006,0,.796,.39,.49,steel,.024,.012)
  B(0,-.165,0,.755,.041,.451,ink,.02)
  const rail=id==='rfc'?blue:id==='sandBath'?orange:grey
  for(const s of both){
   B(0,-.212,s*.221,.789,.044,.046,white,.005)
   B(s*.38,-.205,0,.032,.054,.46,rail,.005)
   R([-.407,-.18,s*.181],[.407,-.18,s*.181],.014,s>0?blue:bronze,10)
   for(const t of both)R([s*.37,-.245,t*.22],[s*.37,-.223,t*.22],.009,grey,6)
  }
  if(id==='rfc')pump()
  else if(id==='sandBath')sand()
  else bottles()
}
function bayModel(bay,{base,make,add,label}){
 const {id,x,y,z}=bay
 const face=tag(make(base,()=>winterPanel(id)), 'equipment',id)
 face.rotation.z=y>0?Math.PI:0
 const title=id==='gasTank'?'H₂   /   O₂      '+String(bay.index+1).padStart(2,'0'):
  id==='rfc'?'RFC    /    STACK':'THERMAL    /    STORE'
 const plate=add(face,label(title,112),0,-.237,-.222)
 plate.rotation.x=Math.PI/2
 plate.scale.set(.28,.3,1)
 const needle=id!=='rfc'&&make(face,()=>{
  B(0,0,.016,.003,.003,.032,orange)
  R([0,-.001,0],[0,.001,0],.005,ink,10)
 },0,id==='gasTank'?-.284:-.316,.044)
 return (w,f)=>{
  face.visible=f>0
  if(!face.visible)return
  face.position.set(x,y*f,z)
  if(!needle)return
  const b=w.winter
  const level=id==='gasTank'?b.gas/(Math.max(w.equipment.gasTank,1)*RFC.kg):b.bathKwh/bathCapacity(b.bathKg)
  needle.rotation.y=4.2*(clamp(level||0)-.5)
 }
}

function foundation(parent,{make,group3}){
 const root=group3(parent)
 make(root,()=>{
  C(0,0,.275,.174,.117,steel,16,.008)
  C(0,0,.32,.18,.021,orange,16)
  B(0,0,.337,.255,.255,.016,alloy,.014)
  for(const s of both)B(.112*s,0,.208,.048,.226,.171,grey,.01)
  B(0,.137,.204,.18,.076,.12,white,.009)
  R([0,.164,.204],[0,.19,.204],.04,ink,12)
 })
 const feet=[]
 for(let i=0;i<4;i++){
  const side=group3(root)
  side.rotation.z=i*Math.PI/2
  const beam=make(side,()=>{
   B(.5,0,.228,.99,.025,.097,steel)
   for(const s of both)B(.5,0,.228+s*.051,.99,.086,.011,alloy)
   C(1,0,.232,.055,.117,grey,12)
   C(1,0,.289,.043,.021,orange,6)
   B(.43,0,.29,.094,.085,.011,gold)
  })
  const jack=make(side,()=>C(0,0,.5,.028,1,alloy,10))
  const pad=make(side,()=>{
   C(0,0,.015,.113,.03,steel,12,.005)
   C(0,0,.036,.065,.024,grey,12)
  })
  feet.push({beam,jack,pad,x:Math.round(Math.cos(side.rotation.z)),y:Math.round(Math.sin(side.rotation.z))})
 }
 return (t,k,z,road)=>{
  root.visible=k>0
  if(!k)return
  for(const {beam,jack,pad,x,y} of feet){
   const d=.145+.855*k
   beam.scale.x=d
   const level=road(t.x+x*d,t.y+y*d)-z-.006
   pad.position.set(d,0,level)
   jack.position.copy(pad.position)
   jack.scale.z=.246-level
  }
 }
}

function pillar(){
 B(0,0,.5,.12,.12,1,steel,.004)
 for(let i=0;i<4;i++)group([0,0,0],i*Math.PI/2,()=>{
  B(.062,0,.5,.006,.077,.924,grey)
  for(const s of both)B(.064,s*.048,.5,.009,.009,1,alloy)
  B(.066,0,.937,.006,.111,.036,gold)
 })
 for(const z of [.015,.985])B(0,0,z,.158,.158,.029,alloy,.01)
 for(const s of both){
  C(s*.028,-.079,.5,.003,1,bronze,8)
  for(const z of [.042,.94])B(s*.028,-.074,z,.024,.026,.02,white,.003)
 }
}
export function towerModel(t,api){
 const {scene,base,metal,make,group3}=api
 const root=tag(group3(scene),'tower',t.id)
 const legs=foundation(root,api)
 const columns=Array.from({length:t.height},()=>make(root,pillar))
 const tray=make(root,()=>plant('pv'))
 const tracker=opticalTracker(tray,'pv',api)
 const rig=make(root,()=>C(0,0,.5,.023,1,alloy,10))
 const claw=make(root,()=>C(0,0,.5,.009,1,grey,10))
 const cable=barePair(scene,t.id,metal,t.metres,'tower')
 let lastCount,lastPhase,revision,source
 const link=(mesh,a,b)=>{
  mesh.position.copy(a)
  mesh.lookAt(root.localToWorld(b.clone()))
  mesh.scale.z=a.distanceTo(b)
 }
 function update(w,t,road,sun,fleet){
  const z=road(t.x,t.y),{placed,height,open}=towerPose(t)
  root.position.set(t.x,t.y,z)
  const r=lead(w),vehicle=fleet[leadIndex(w)]
  const placing=t.phase==='place',onJack=t.ready||t.phase==='raise'
  legs(t,placed,z,road)
  for(const [i,o] of columns.entries()){
   const foot=i||.34,h=Math.min(i+1,height)-foot
   o.visible=h>0
   if(o.visible){o.position.z=foot;o.scale.z=h}
  }
  // The collector carries the folded module in its case. A temporary
  // hoist on the forward tool rail lifts it clear of the cab before slew.
  rig.visible=claw.visible=placing&&t.progress<1
  if(placing){
   const p=t.progress,{crate,o}=vehicle
   const from=root.worldToLocal(o.localToWorld(V(-.25,0,.7)))
   const pivot=root.worldToLocal(o.localToWorld(V(.48,-.18,1.15)))
   const to=V(0,0,.34),stow=pivot.clone().add(V(0,0,.28))
   const lift=clamp(p/.16),slew=clamp((p-.16)/.32),down=clamp((p-.48)/.16)
   const high=Math.max(pivot.z+.24,to.z+.76)
   const cargo=from.clone().lerp(to,slew)
   cargo.z=from.z+(high-from.z)*lift+(to.z-high)*down
   crate.visible=!placed
   if(crate.visible){
    crate.userData.transferring=true
    crate.position.copy(o.worldToLocal(root.localToWorld(cargo.clone())))
    crate.quaternion.copy(o.getWorldQuaternion(new T.Quaternion())).invert().slerp(new T.Quaternion(),1-lift)
   }
   const hook=cargo.clone().add(V(0,0,.54))
   const end=V(cargo.x,cargo.y,high+.65)
   const retreat=clamp((p-.64)/.36)
   end.lerp(stow,retreat);hook.lerp(stow,retreat)
   link(rig,pivot,end);link(claw,end,hook)
  }
  tray.visible=onJack||placed>0
  if(tray.visible){
   tray.position.z=height
   tracker.pose(open,sun,t)
  }
  cable.visible=!!t.line.length
  if(!cable.visible)return
  // A stopped, completed run is immutable except for ground changes.
  const key=w.terrain.pressure
  if(onJack&&source===key&&revision===w.terrain.rev&&lastPhase===t.phase&&lastCount===t.line.length)return
  source=key;revision=w.terrain.rev;lastCount=t.line.length;lastPhase=t.phase
  const plug=base.localToWorld(V(-2.7,-1.8,.91))
  const end=onJack||tray.visible?V(t.x,t.y+.19,z+.204):
   placing?vehicle.crate.localToWorld(V()):V(r.x,r.y,road(r.x,r.y)+.68)
  cable.route(t.line,0,plug,end,road)
 }
 return {update,metres:t.metres,height:t.height,dispose(){
  tracker.dispose();cable.dispose()
  root.removeFromParent();root.traverse(o=>o.geometry?.dispose())
 }}
}

export function winterView(api){
 const bays=new Map(),towers=new Map()
 return (w,land,road,sun,fleet,start=0)=>{
  const e=w.equipment
  if(e.rfc||e.gasTank||e.sandBath||bays.size||land&&w.rovers.some(r=>r.installing))for(const bay of winterBays){
   const index=bay.index||0,fitted=e[bay.id]>index
   const arriving=land&&e[bay.id]===index&&w.rovers.find(r=>r.installing?.[0]===bay.id)
   if(!fitted&&!arriving&&!bays.has(bay))continue
   if(!bays.has(bay))bays.set(bay,bayModel(bay,api))
   const stroke=arriving?clamp(arriving.fitTime/PLANT.place):0
   bays.get(bay)(w,fitted?land?1:start:stroke)
  }
  const list=land&&w.winter?.towers
  if(!list?.length&&!towers.size)return
  const stale=new Set(towers.keys())
  for(const t of list||[]){
   if(!t.line?.length&&!t.ready)continue
   stale.delete(t.id)
   const old=towers.get(t.id)
   if(!old||old.metres!==t.metres||old.height!==t.height){
    old?.dispose()
    towers.set(t.id,towerModel(t,api))
   }
   towers.get(t.id).update(w,t,road,sun,fleet)
  }
  for(const id of stale){towers.get(id).dispose();towers.delete(id)}
 }
}
