// Each call owns a detached assembly. Coordinates are local, Z up.
// Do not use the scene caches, the live world or its clock for these poses.
import * as T from 'three'
import {box as B,rod as R,withDetail} from './mesh.mjs'
import {pack,model,scoopAt} from './assemblies.mjs'
import * as H from './hardware.mjs'
import {roverRig,trayWalls,trayGate,bedDepth} from './rover-view.mjs'
import {trayPose} from './collector.mjs'
import {member,stays} from './masonry-view.mjs'
import {opticalTracker,foldout} from './optical-view.mjs'
import {builderBody,roverBody} from './machine-hardware.mjs'
import {equipmentBay,lunarWheel} from './metal-view.mjs'
import {deckPanel} from './deck-panel.mjs'
import {winterPanel,towerModel} from './winter-view.mjs'
import {reactorView} from './reactor-view.mjs'
import {sampleLine} from './line-view.mjs'
import {driverSample,capsule,workTrain,bucketScale,sled} from './driver-view.mjs'
import {terminalSample} from './port-view.mjs'
import {serviceReel,supplyAprons} from './service-view.mjs'
import {blueprints} from './architecture.mjs'
import {quarter} from './building-space.mjs'
import {drawMember,sheave,hook,belt} from './town-hardware.mjs'
import {drawHabitat,foot,hatch} from './habitat-hardware.mjs'
import {crown} from './deep.mjs'
import {shaftFrame,cutter} from './underground-view.mjs'
import {samplePod} from './ryugu-view.mjs'

// Register each supported shape explicitly. A new bill or plant without an
// accompanying model must fail the inventory check, even if plant() has
// another branch that would draw something in its place.
const keys=(group,list)=>list.split(' ').map(k=>group+':'+k)
const members='beam column tie brace'
const copied='lBelt lCoil lLathe lMre lCast lEbm lGlass lSieve lFurnace lArm lExtruder lBench pv reflector insulation'
const shipped='film mirror'
const aliases=(from,to,list)=>keys(from,list).map(k=>[k,k.replace(from+':',to+':')])
export const modelAliases={
 'cargo:groundWorm':'cargo:rover','cargo:groundCars':'cargo:rover','cargo:serviceRobot':'cargo:builder',
 'cargo:watchPillar':'cargo:mast','cargo:watchPillarTall':'cargo:mast','cargo:watchPillarShort':'cargo:mast',
 'cargo:wireCart':'cargo:cable','cargo:surveyWire':'cargo:cable','cargo:poleRig':'cargo:earthBorer',
 'cargo:relayPost':'cargo:mast','cargo:ditchRig':'cargo:extractor','cargo:beamKit':'cargo:science','cargo:carDrive':'cargo:rover',
 ...Object.fromEntries([...aliases('metal','kit',copied),...aliases('metal','member',members),...aliases('cargo','kit',shipped)]),
 'cargo:earthPod':'town:pod','cargo:earthTunnel':'town:tunnel','cargo:earthLock':'town:lock',
 'town:probe':'cargo:earthBorer','town:rig':'town:crane','cargo:jackKit':'cargo:rails'
}
export const modelKeys=[
 ...keys('shape','frame block column lintel arch corbel slab buttress'),
 ...keys('kit',copied+' '+shipped+' solar battery block belt coil fab reactor mill'),
 ...keys('member',members),
 ...keys('town','base pile floor wall post beam brace roof stairs ramp door crane shield hangar store tower blueprint pod tunnel lock iron'),
 ...keys('route','road rail rope pipe grid driver spaceport bucket cart gondola tower lander base'),
 'port:wall',
 ...keys('metal','lRover lBuilder wheel'),
 ...keys('cargo','reactor solar battery sieve furnace rails starter builder rover science cable extractor tank rfc gasTank sandBath methane rack parcel tie mast'),
 ...keys('cargo','mre extruder ebm lathe glassworks coater samplePod earthBorer flightCan driverHead feeder coilKit pulser rotorBank capBank'),
 ...keys('cargo','earthCold earthHydro earthBeacon earthCollar earthDock'),
 ...Object.keys(modelAliases)
]

const sun=new T.Vector3(.25,-.75,.6).normalize()
// Present the uncoated edges and the reflected fill light together.
const aluminium=new T.Vector3(.80,-.68,.41).normalize()
function faceNormal(face,n){
 const x=new T.Vector3(-n.y,n.x,0).normalize()
 face.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x,n.clone().cross(x),n))
}
function assemblyApi(metal){
 const base=new T.Group()
 const add=(parent,o,x=0,y=0,z=0)=>{
  o.position.set(x,y,z)
  parent.add(o)
  return o
 }
 const group3=(p,...v)=>add(p,new T.Group(),...v)
 const make=(p,fn,...v)=>add(p,new T.Mesh(pack(fn),metal),...v)
 return {base,scene:base,add,group3,make,pack,faceNormal,metal,
  label:()=>new T.Group(),wirePrint:()=>new T.MeshStandardMaterial()}
}
function robot(kind,d,api){
 const builder=kind==='builder'||kind==='lBuilder',local=kind==='lBuilder'||kind==='lRover'
 const o=model(builder?'builder':'rover',api.metal,d.index||0)
 const {body,wheels}=o.parts
 function replace(mesh,draw){
  mesh.geometry.dispose()
  mesh.geometry=pack(draw)
 }
 if(local)replace(body,builder?builderBody:roverBody)
 if(builder)return o
 if(local||d.wheel)for(const wheel of wheels)replace(wheel,()=>lunarWheel())
 const r={spec:d.spec||d,machine:local}
 const {m,wrist}=roverRig(o,api.make)(r,sun)
 if(m.width&&m.width!==.6)replace(wrist,()=>scoopAt([.67,-.11,.55],0,m.width))
 const bed=trayPose(0),tray=api.group3(o,bed.x,0,bed.z)
 tray.rotation.y=bed.angle
 api.make(tray,()=>B(.278,0,-.012,.556,.563,.024,'586574'))
 for(const part of [trayWalls,trayGate])api.make(tray,part).scale.z=bedDepth(m.cap)
 return o
}
function plant(k,api){
 const {base,make}=api
 make(base,()=>H.plant(k))
 // The foundry tap and the kiln window are on the front of the drum.
 if(k==='lCast'||k==='lGlass'||k==='lFurnace')base.rotation.z=.47
 if(foldout(k))opticalTracker(base,k,api).pose(1,k==='reflector'?aluminium:sun,{plantDust:0})
 if(k==='solar')faceNormal(make(base,H.wing,0,0,1.94),sun)
 if(k==='mirror'){
  make(base,H.mirrorMast)
  faceNormal(make(base,H.reflector,0,0,1.94),sun)
 }
 if(k==='film'){
  make(base,H.blanket)
  make(base,H.drawbar,0,3,0)
 }
 return base
}
function town(k,d,api){
 const {base,make}=api
 const glass=fn=>{
  const pane=make(base,fn)
  pane.material=new T.MeshStandardMaterial({color:0x73b3ca,transparent:true,opacity:.39,
   depthWrite:false,roughness:.16,side:T.DoubleSide})
 }
 const rot=d.rot||0
 if(['pod','iron','tunnel','lock'].includes(k)){
  const shell=k==='iron'?'iron':d.shell==='cloth'?undefined:d.shell
  const h={...d,kind:k==='iron'?'pod':k,shell,rot,x:0,y:0,z:0,bottom:-.1,feet:null,
   face:d.entryFace??rot,inflate:1,surface:crown+(d.depth??2)}
  if(h.kind==='pod'&&h.window)base.rotation.z=-(rot+1)*Math.PI/2
  make(base,()=>{foot(h,true);drawHabitat(h,[],true)})
  if(h.window)glass(()=>drawHabitat(h,[],true,true))
  return base
 }
 const pieces=k==='blueprint'?d.pieces:k==='shield'?
  [...[0,1,2,3].map(rot=>({kind:'post',rot})),{kind:'roof',sand:.125}]:
  blueprints[k]?.pieces||[{kind:k}]
 if(!pieces?.length)return null
 // Repeat one bay or one complete blueprint, even for a large array.
 // The steps and openings depend on each piece's relative elevation.
 const list=pieces.map(s=>{
  const [x,y]=quarter(s.x||0,s.y||0,rot),level=s.level||0
  const material=s.material||d.material||'ceramic'
  return {...s,x,y,level,z:3*level,rot:(rot+(s.rot||0))%4,bottom:-.1,
   material:material==='glass'&&pieces.length>1&&!s.material&&!['wall','roof'].includes(s.kind)?'ceramic':material,
   sand:s.kind==='roof'?(k==='blueprint'?s.sand:d.sand??s.sand):0,
   approach:s.kind==='door'&&!level?-.1:undefined}
 })
 const near=list.length<=80
 // Look down on the sand tray. The store and hangar otherwise have
 // identical walls, footings, flooring and access ramps.
 if(k==='store'&&list.some(p=>p.sand))base.rotateOnAxis(new T.Vector3(5,3,0).normalize(),.45)
 // See the rise and the treads from the side, clear of the front girder.
 if(k==='stairs'||k==='ramp')base.rotation.z=-.55
 make(base,()=>{for(const p of list)drawMember(p,near,false,true)})
 if(list.some(p=>p.material==='glass'&&p.kind==='wall'))glass(()=>{for(const p of list)drawMember(p,near,true)})
 for(const p of list)if(p.kind==='crane'){
  const pivot=api.group3(base,p.x,p.y,p.z)
  pivot.rotation.z=p.rot*Math.PI/2
  const trolley=make(pivot,sheave,3.72,0,11.66)
  make(trolley,belt).scale.z=1.07
  make(trolley,hook,0,0,-1.07)
 }
 return base
}
function build(key,d,api){
 const [group,k]=(modelAliases[key]||key).split(':')
 const {base,make,metal}=api
 const one=fn=>{make(base,fn);return base}
 if(group==='kit')return plant(k,api)
 if(group==='town')return town(k,d,api)
 if(group==='shape'){
  if(k==='frame'&&d.structure===false)return one(()=>H.frame(d.h??1))
  return one(()=>member({shape:k,h:d.h??1,axis:d.axis||'x',faces:d.faces||[1],tie:d.tie,
   fiberTie:d.tie==='fiber',localTie:d.tie==='local'}))
 }
 if(k==='tie'||group==='member'&&k==='brace'){
  // Before installation both rods can lie next to each other in the
  // package. Keep the threads, seats and diameters of the installed set.
  base.rotation.z=-.78
  return one(()=>stays({h:1,faces:[1],fiberTie:k==='brace',localTie:group==='member'},1,.076))
 }
 if(group==='member'){
  // Sight across the top web of the beam, and through the side of
  // the column to show the central post inside the common rail frame.
  base.rotation.set(k==='beam'?.49:-.27,0,.35,'ZXY')
  return one(()=>member({metal:k,shape:k==='beam'?'lintel':'column',h:1,axis:'x',faces:[1]}))
 }
 if(group==='route'){
  if(k==='base'||k==='lander')return model(k==='base'?'lander-open':'supply',metal)
  if(k==='driver')return one(()=>driverSample(k,d))
  if(k==='bucket'){
   make(base,sled).scale.x=bucketScale(d.bucket)
   return base
  }
  if(k==='tower'){
   const t={height:d.height||6,metres:0,x:0,y:0,ready:true,line:[],plantDust:0}
   towerModel(t,api).update({rovers:[]},t,()=>0,sun,[])
   return base
  }
  if(k==='spaceport'){
   supplyAprons(base)({aprons:[{tiles:9,x:0,y:0}],terrain:{rev:0}},true,()=>0)
   return one(()=>terminalSample(k))
  }
  return sampleLine(k,d,metal)
 }
 if(['rover','lRover','builder','lBuilder'].includes(k))return robot(k,d,api)
 if(k==='wheel'){
  make(base,()=>lunarWheel()).rotation.x=Math.PI/2
  return base
 }
 if(k==='reactor'){
  reactorView(api)({fission:{x:0,y:0,modules:8,wings:2,length:0,ready:true,shield:0}},true,()=>0)
  return base
 }
 if(k==='battery')return one(()=>H.equipmentBank(k))
 if(k==='solar'){
  // Ship-mounted array. The separately built grid panel has its own mast.
  const boom=make(base,H.powerBoom)
  boom.scale.y=1.45
  const riser=make(base,H.powerBoom,0,boom.scale.y)
  riser.rotation.x=Math.PI/2
  riser.scale.y=.16
  const hub=api.group3(base,0,boom.scale.y,riser.scale.y)
  faceNormal(hub,sun)
  for(const side of [-1,1])make(hub,H.wingLeaf,side*.75).scale.x=side*.5
  return base
 }
 if(k==='sieve')return one(H.hopper)
 if(k==='starter')return one(()=>H.frame(1))
 if(k==='science')return one(H.scienceCamera)
 if(k==='mast'){
  // Look almost along the four full-length stages so the mounting
  // socket, feed, telescoping collars and white radome are legible.
  base.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),new T.Vector3(.57,-.63,.61).normalize())
  return one(H.antenna)
 }
 if(k==='furnace')return one(()=>{H.gantry();H.furnaceBed()})
 if(k==='rails')return one(()=>{H.bridge();H.bridgeGuides();H.traverser()})
 if(k==='cable'){
  base.rotation.z=Math.PI*.62
  return one(serviceReel)
 }
 if(['extractor','tank','methane','rack','parcel'].includes(k))return one(()=>deckPanel(k))
 if(['rfc','gasTank','sandBath'].includes(k))return one(()=>winterPanel(k))
 if(['mre','extruder','ebm','lathe','glassworks','coater'].includes(k)){
  equipmentBay(k,api,true).run({T:300},0)
  base.traverse(o=>{if(o.isLight)o.visible=false})
  return base
 }
 if(k==='samplePod')return one(samplePod)
 if(k==='flightCan')return one(capsule)
 if(k==='driverHead')return one(workTrain)
 if(['coilKit','feeder','pulser','rotorBank','capBank'].includes(k))return one(()=>driverSample(k,d))
 if(k==='earthDock')return one(()=>hatch(false,true,{kind:'tunnel'}))
 if(k==='earthBorer')return one(()=>{shaftFrame();cutter();R([0,0,.397],[0,0,.981],.026,'6c7e88',8)})
 if(['earthCold','earthHydro','earthBeacon','earthCollar','wall'].includes(k))return one(()=>terminalSample(k))
 return null
}
export function drawModel(key,design,material){
 if(!modelKeys.includes(key))return null
 return withDetail(()=>build(key,design||{},assemblyApi(material)))
}
