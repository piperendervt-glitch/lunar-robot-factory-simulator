// The test stand belongs to the dock, on its own adjustable legs behind
// the deployed ship. All motion follows the received process fraction.
import * as T from 'three'
import {box as B,cyl as C,rod as R,detailed,tilt} from './mesh.mjs'
import {stator,rotor,winding,gearBlank,builderBody,roverBody,localPlants} from './machine-hardware.mjs'
import {localFittings} from './cinematic-machines.mjs'
import {pipe} from './plant-detail.mjs'
import {clamp} from './physics.mjs'
import {controllers} from './drives.mjs'
import {gearIds,rackIds} from './machines.mjs'
import {tag} from './selection.mjs'
import {benchElements} from './element-view.mjs'
import {glow} from './metal-view.mjs'
import {PLANT} from './power.mjs'

const pi=Math.PI,both=[-1,1],ease=p=>clamp(p)**2*(3-2*clamp(p))
const iron='586574',alu='bdc4c8',alloy='989491',steel='c3c5c1',dark='242d38',ceramic='d0c1aa'
const copper='b77943',orange='de511b',ink='111922'
const tests={standard:[-10.25,1.25],B:[-10.74,2.60],C:[-9.76,2.60]}
// At reservation the parts already belong to the new job. Unload them
// during the first tenth of the common transport arm's initial stroke.
const unloading=j=>j?.stage==='sinter'?1-ease(j.p/.1):0

// A load or preset change may put an Earth machine back at this index.
// Never apply the reference photographs to a newly cast body.
export function fitBody(o,local,kind,pack,bind,film=false){
 const b=o.parts.body
 if(o.original&&o.local!==b.geometry){
  o.original.geometry.dispose()
  delete o.original;delete o.local
 }
 if(local&&(!o.original||!!o.local.userData.film!==film)){
  if(o.original)b.geometry.dispose()
  else o.original={geometry:b.geometry,material:b.material}
  const body=kind==='builder'?builderBody:roverBody
  b.geometry=o.local=pack(film?()=>{body();localFittings(kind)}:body)
  if(film)o.local.userData.film=true
  bind((film?'cinema-local-':'local-')+kind,[b])
 }else if(!local&&o.original){
  b.geometry.dispose();Object.assign(b,o.original)
  delete o.original;delete o.local
 }
}

// The whole rack uses a fixed number of draws regardless of tube count.
// The last 35 paired heaters are needed only at startup.
export function socketAt(type,i){
 const {width,height}=controllers[type]
 const cols=type==='standard'?25:17,rows=type==='standard'?19:14
 return [(width-.08)*((i%cols+.5)/cols-.5),0,(height-.08)*((Math.floor(i/cols)+.5)/rows-.5)]
}
export function rackState(m,type,power=m.kw){
 const id=rackIds[type],j=m.job?.id===id?m.job:null,c=controllers[type]
 const reserved=m.job?.input?.[id]?unloading(m.job):0
 const p=j?.stage==='mount'?j.p:j?.stage==='warm'||j?.stage==='control'||m.stock[id]?1:reserved
 const hot=power>0&&!m.paused&&(j?.stage==='warm'?c.units:j?.stage==='control'?c.hot:0)
 const kelvin=hot?j.stage==='warm'?300+(c.kelvin-300)*j.p:c.kelvin:300
 return {p,count:Math.floor(c.units*p),hot,kelvin}
}

export function tray(type){
 const {width:w,height:h,depth:d}=controllers[type]
 B(0,d/2-.003,0,w,.006,h,alu)
 B(0,d/2-.012,0,w-.045,.012,h-.056,dark)
 for(const s of both){
  B(s*(w/2-.014),0,0,.028,d,h,iron,.004)
  B(0,0,s*(h/2-.014),w-.046,d,.028,alu,.003)
  B(s*(w/2-.014),-d/2,0,.008,.003,h-.058,steel)
  B(0,-d/2,s*(h/2-.015),w-.22,.003,.009,s>0?dark:copper)
  B(.37*w,-d/2,s*(h/2-.015),.08,.005,.016,type==='C'?orange:iron)
  for(let i=0;i<4;i++)B(s*(w/2-.014),-d/2,(i-1.5)*h/4,.024,.009,.059,alloy,.003)
 }
 const wide=type==='standard',cols=wide?25:17,rows=wide?19:14
 for(let j=0;j<rows;j++){
  const z=socketAt(type,j*cols)[2]
  B(0,.016,z,w-.05,.028,wide?.045:.023,iron)
  B(0,.008,z-.011,w-.052,.014,.003,steel)
  B(0,.014,z+.016,w-.052,.01,.002,copper)
  if(wide)for(const s of both)B(0,.017,z+s*.029,w-.05,.008,.0024,s>0?alu:copper)
 }
 for(let i=0;i<cols;i++){
  const x=socketAt(type,i)[0]
  B(x+.017,.021,0,.003,.012,h-.05,copper)
  if(wide||i%3===2){
   B(x-.018,.018,0,.002,.013,h-.055,alu)
   for(const s of both)R([x,-d/2,s*(h/2-.014)],[x,-d/2-.003,s*(h/2-.014)],.004,steel,6)
  }
 }
}

// An open ceramic socket. View into the space between the collector
// plates from the side, through the notch in the dust baffle.
export function valve(){
 B(0,-.001,0,.03,.01,.026,ink)
 for(const s of both){
  B(s*.009,-.012,0,.005,.017,.018,ceramic)
  B(0,-.014,s*.0065,.021,.019,.0025,alloy)
  B(0,-.022,s*.0065,.019,.004,.001,steel)
  B(s*.013,-.009,0,.002,.011,.021,copper)
  if(detailed){
   B(0,-.006,s*.012,.025,.006,.002,alu)
   B(s*.008,-.019,0,.002,.006,.014,iron)
   B(s*.004,-.019,0,.0004,.0004,.011,steel)
  }
 }
}

// Reflected heater light on the two inner dust lips. Their faces are
// warm only at the energized sockets, without hundreds of point lights.
function lips(){
 for(const s of both){
  B(0,-.023,s*.0059,.018,.002,.0015,alloy)
  B(s*.007,-.021,0,.0015,.002,.010,ceramic)
 }
}

export function populateSockets(parts,type,reflect,emitter){
 const matrix=new T.Matrix4()
 for(let i=0;i<controllers[type].units;i++){
  const [a,,b]=socketAt(type,i)
  parts.setMatrixAt(i,matrix.makeTranslation(a,0,b))
  reflect?.setMatrixAt(i,matrix)
  emitter?.setMatrixAt(i,matrix.makeTranslation(a,-.015,b))
 }
}

function rack(root,api,type){
 const {make,group3,add}=api,{width,height,units}=controllers[type]
 const [x,z]=tests[type],place=tag(group3(root,x,-1.08,z),'equipment',rackIds[type])
 const frame=make(place,()=>tray(type))
 const slide=make(place,()=>{
  B(0,-.085,0,width+.056,.049,.073,iron,.006)
  B(0,-.111,0,width,.004,.015,orange)
  for(const s of both)B(s*(width/2+.01),-.024,0,.046,.15,.094,alu,.008)
 })
 const template=make(place,valve)
 template.visible=false
 const parts=add(place,new T.InstancedMesh(template.geometry,template.material,units))
 parts.castShadow=parts.receiveShadow=true
 const emitter=add(place,new T.InstancedMesh(new T.BoxGeometry(.011,.005,.008),
  new T.MeshStandardMaterial({color:0x492e20,roughness:.78}),units))
 const reflect=add(place,new T.InstancedMesh(api.pack(lips),
  new T.MeshStandardMaterial({vertexColors:true,roughness:.58}),units))
 populateSockets(parts,type,reflect,emitter)
 return (m,power)=>{
  const {p,count,hot,kelvin}=rackState(m,type,power)
  place.visible=p>0
  if(!place.visible)return
  frame.position.z=height*(p-1)/2
  frame.scale.z=p
  slide.visible=p<1
  slide.position.z=height*(p-.5)
  parts.geometry=template.geometry
  parts.count=count
  reflect.count=emitter.count=hot
  reflect.visible=emitter.visible=hot>0
  glow(emitter.material,kelvin,.75)
  glow(reflect.material,kelvin,.046)
 }
}

export const turns=j=>j?.stage==='spin'?1500*j.p:j?.stage==='control'?j.turns||0:0
function testStand(root,{make,group3,add}){
 const bench=tag(group3(root,-8.89,-1.10,1.15),'equipment','motor')
 make(bench,()=>{
  B(0,.011,-.135,.55,.297,.036,iron,.014)
  B(0,.132,-.009,.543,.041,.268,alu,.009)
  B(0,.108,-.019,.474,.011,.193,dark,.004)
  for(let i=0;i<11;i++){
   const x=-.222+i*.044
   B(x,.1,.055,.016,.016,.108,alloy)
   C(x,.099,.108,.009,.019,steel,6)
   if(detailed)for(const z of [-.074,-.043])R([x,.106,z],[x,.091,z],.005,steel,6)
  }
  for(const s of both){
   B(.217*s,.019,-.115,.042,.242,.019,alloy)
   B(.243*s,-.115,-.118,.033,.046,.019,alu,.005)
   C(.243*s,-.115,-.102,.008,.015,dark,6)
   B(.093*s,-.133,-.131,.061,.013,.022,orange)
  }
  R([-.067,.13,0],[-.067,.058,0],.049,alloy,24)
 })
 const machine=group3(bench,-.067,0,0)
 make(machine,()=>{
  stator()
  winding()
  for(const s of both){
   B(s*.066,-.096,0,.028,.052,.11,iron,.003)
   B(s*.066,-.114,0,.069,.014,.114,alloy,.005)
   for(const z of [-.041,.041])R([s*.091,-.115,z],[s*.091,-.101,z],.006,steel,6)
  }
  for(const y of [-.048,0,.048])pipe([[-.091,y,-.048],[-.121,y,-.073],[-.121,y,-.111]],.004,alu)
 })
 const shaft=make(machine,rotor)
 machine.rotation.x=pi/2
 const shutter=(x,width)=>make(bench,()=>{
  B(0,0,.133,width,.01,.266,iron,.004)
  for(let j=0;j<9;j++)B(0,-.006,.017+j*.029,width-.01,.006,.005,alu)
  B(0,-.011,.228,width*.7,.004,.016,orange)
 },x,-.14,-.127)
 const left=shutter(-.066,.258),right=shutter(.164,.2)
 make(bench,()=>{
  for(const x of [-.2,.267]){
   B(x,-.136,0,.01,.022,.271,alloy,.002)
   B(x,0,.128,.011,.27,.02,iron,.002)
  }
  B(.034,-.135,.137,.472,.021,.018,alu,.003)
 })
 // The single gain-test coupon stays in its ceramic seat until it is
 // built into a full, single-sided machine.
 const sample=group3(bench,-.235,-.051,.046)
 make(bench,()=>B(-.235,.026,.046,.046,.158,.059,dark))
 make(sample,valve)
 const heater=add(sample,new T.Mesh(new T.BoxGeometry(.011,.005,.008),
  new T.MeshStandardMaterial({color:0x492e20})),0,-.015,0)
 const cut=group3(bench,.127,0,0)
 make(cut,()=>{
  for(const x of [-.007,.092]){
   R([x,.1,0],[x,-.071,0],.008,steel,12)
   R([x,.101,0],[x,.056,0],.031,iron,20)
  }
  for(const s of both)B(.031+s*.067,.08,-.053,.019,.033,.151,iron,.005)
 })
 make(cut,()=>tilt([0,0,0],pi/2,()=>gearBlank(32,.069,.023)),-.007,-.014,0)
 const pinion=make(cut,()=>tilt([0,0,0],pi/2,()=>gearBlank(16,.036,.023)),.092,-.014,0)
 pinion.rotation.y=pi/16
 return (m,power)=>{
  const {job:j,stock}=m
  const taking=j?.machine?unloading(j):0
  const mounting=j?.id==='motor'||j?.id==='motorSlide'
  const installed=stock.motor||stock.motorSlide
  const p=installed||mounting&&j.stage==='spin'?1:mounting?ease(j.p):taking
  const mesh=gearIds.some(k=>stock[k]>0)?1:gearIds.includes(j?.id)&&j.stage==='mount'?ease(j.p):taking
  tag(bench,'equipment',mounting?j.id:stock.motorSlide&&!stock.motor?'motorSlide':'motor')
  left.visible=p<1;left.scale.z=1-p
  right.visible=mesh<1;right.scale.z=1-mesh
  machine.visible=p>0
  shaft.rotation.z=2*pi*turns(j)
  cut.visible=mesh>0
  const tube=stock.triode||j?.stage==='amplify'?1:j?.id==='triode'&&j.stage==='mount'?ease(j.p):
   j?.input?.triode?unloading(j):0
  sample.visible=tube>0
  sample.position.y=.01-.061*tube
  glow(heater.material,j?.stage==='amplify'&&power>0&&!m.paused?controllers.standard.kelvin:300,.75)
 }
}

function dock({scene,group3,make}){
 const root=group3(scene)
 const legs=[]
 make(root,()=>{
  for(const x of [-11.29,-10.25,-9.21,-8.61]){
   const top=x===-8.61?1.1:3.04
   B(x,-.961,(top+.183)/2,.048,.072,top-.183,iron,.005)
   for(const z of [.251,1.002,2.203,2.997]){
    if(z>top)break
    B(x,-.992,z,.062,.135,.047,alloy,.008)
    R([x,-1.06,z],[x,-1.074,z],.009,steel,6)
   }
   B(x,-.944,.185,.108,.472,.056,iron,.009)
   R([x,-1.129,.182],[x,-.951,.634],.015,alu,8)
  }
  for(const z of [.251,1.002,2.203,2.997]){
   const right=z>1.1?-9.21:-8.61
   B((-11.29+right)/2,-1.02,z,right+11.344,.083,.049,alu,.004)
  }
  for(const z of [.327,2.227])B(-10.25,-1.06,z,2.072,.114,.041,alloy,.008)
  for(const s of both){
   B(-8.9,-.976+s*.075,1.001,.601,.182,.031,alloy,.006)
   const y=-1.059+.012*s
   pipe([[-11.29,y,.287],[-9.222,y,.287],[-9.222,y,1.008],[-9.072,y,1.008]],.008,s===1?copper:ink)
  }
  R([-9.229,-.931,.25],[-11.28,-.931,2.989],.016,alloy)
  R([-11.28,-.894,.25],[-9.229,-.894,2.989],.016,alloy)
 })
 for(const x of [-11.29,-10.25,-9.21,-8.61])for(const y of [-1.12,-.768]){
  const leg=make(root,()=>C(0,0,.5,.023,1,steel,10),x,y)
  const foot=make(root,()=>C(0,0,.011,.068,.022,alloy,12,.005),x,y)
  legs.push([foot,leg])
 }
 return {root,legs}
}

export function machineWorks(api){
 let stand,motor,elements
 const racks={}
 return (w,active,road,power=w.metal.kw,start=0)=>{
  const delivery=active&&!w.equipment.mre&&w.rovers.find(r=>r.installing?.[0]==='mre')
  const unfold=delivery?ease((delivery.fitTime/PLANT.place-.18)/.80):w.equipment.mre?active?1:start:0
  if(!stand&&!unfold)return
  const m=w.metal
  if(!stand){
   stand=dock(api)
   motor=testStand(stand.root,api)
   elements=benchElements(stand.root,api)
  }
  const {root,legs}=stand
  root.visible=unfold>0
  if(!root.visible)return
  root.position.x=-8.61*(1-unfold)
  root.scale.set(unfold,1,unfold)
  for(const [foot,leg] of legs){
   const {x,y}=foot.position,z=(road(x*unfold+root.position.x,y)-.008)/unfold
   leg.position.z=foot.position.z=z
   leg.scale.z=.187-z
  }
  motor(m,power)
  elements(m)
  for(const [key,id] of Object.entries(rackIds)){
   if(!racks[key]&&!m.stock[id]&&m.job?.id!==id&&!m.job?.input?.[id])continue
   const run=racks[key]??=rack(root,api,key)
   run(m,power)
  }
 }
}

// Keep prebuilt equipment behind a closed stock guard during handoff.
// The two leaves retract vertically against the existing side pillars.
export function stockGuard({base,make}){
 let doors
 return (w,j,active)=>{
  if(!w.equipment.mre&&!doors)return
  const m=w.metal
  const mount=localPlants.includes(m.job?.id)&&m.job.stage==='mount'
  const pick=j?.phase==='grip'&&localPlants.includes(j.k)
  const stored=localPlants.find(k=>m.stock[k]>0)
  const closed=!active?0:pick?1-ease(j.q/PLANT.grip/.2):j?0:stored?1:mount?ease(w.metal.job.p/.18):0
  if(!doors&&!closed)return
  doors??=both.map(s=>make(base,()=>{
   B(0,0,.382,1.032,.019,.764,iron,.005)
   for(let i=0;i<7;i++)B(0,s*.012,i*.106+.052,.99,.011,.009,alu)
   B(0,s*.012,.709,.473,.007,.031,orange)
  },-2.7,s*.515,1.376))
  for(const d of doors){
   d.visible=closed>0
   d.scale.z=closed
  }
  if(active&&!j&&(stored||mount))return {k:mount?m.job.id:stored,p:mount?m.job.p:1}
 }
}
