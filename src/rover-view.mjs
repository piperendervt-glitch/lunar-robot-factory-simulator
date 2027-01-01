// The bay, unloading lip and wrist have common hard points across the
// family. Change the belly and the hub heights, not the docking geometry.
import {Vector3,Matrix4,BoxGeometry,SpotLight} from 'three'
import {box as B,cyl as C,rod as R,group,tilt} from './mesh.mjs'
import {roverBody} from './hardware.mjs'
import {scoopAt} from './assemblies.mjs'
import {panelHeight,dustDepth,vehicle} from './rover.mjs'
import {settledDust} from './microstructure.mjs'
import {SOIL,clamp} from './physics.mjs'
import {mastStowed} from './chassis.mjs'

const steel='bdc4c8',dark='242d38',gold='edb84d',wire='292622',pi=Math.PI
const sides=[-1,1],width=.96

// Three includes the number of visible spotlights in every lit program
// key, even at zero intensity. Reserve both circuits for two collectors.
// Linked lights use only one circuit at a time. Explicitly switching on
// more lamps must never drop a beam, or relink again when they go dark.
export function roverLights(scene){
 const idle=[],unlit=[]
 let slots=4
 return (fleet,surface)=>{
  unlit.length=0
  let used=0
  for(const {o,beam,task} of fleet){
   beam.visible=!surface||beam.intensity>0
   task.visible=!surface||task.intensity>0
   if(!surface||!o.visible)continue
   if(beam.visible)used++
   else unlit.push(beam)
   if(task.visible)used++
   else unlit.push(task)
  }
  if(surface)slots=Math.max(slots,used)
  for(let i=0;i<unlit.length&&used<slots;i++,used++)unlit[i].visible=true
  const spare=surface?slots-used:0
  while(idle.length<spare){
   const lamp=new SpotLight(0xffffff,0,15,.57,.48,2)
   idle.push(lamp)
   scene.add(lamp)
  }
  for(let i=0;i<idle.length;i++)idle[i].visible=i<spare
 }
}

// A paired lead runs from the winding drum to the accessible side
// of the battery casing. A disconnected lead is inside the drum.
export function leadPair(){
 for(const s of sides)C(s*.009,0,0,.009,1,s>0?'ffa128':dark,8)
 for(const s of sides){
  C(0,0,s*.478,.027,.044,'586574',10)
  C(0,0,s*.448,.022,.02,gold,10)
 }
}
export function socketAt(o,point){
 const to=o.worldToLocal(point.clone())
 const k=Math.max(Math.abs(to.x)/.51,Math.abs(to.y)/.344)
 if(k)to.divideScalar(k)
 to.z=.461
 return o.localToWorld(to)
}
export function connectLead(cable,start,end){
 cable.visible=true
 cable.position.copy(start).lerp(end,.5)
 cable.scale.z=start.distanceTo(end)
 cable.lookAt(end)
}

// Sheet metal at the rim telescopes to the selected soil capacity. The
// sides fold into the fixed cradle when cases or rail hardware are loaded.
export const bedDepth=kg=>kg/(.54*.534*SOIL.rho)
export function bedSoil(){
 const g=new BoxGeometry(.54,.534,1).translate(0,0,.5)
 const p=g.attributes.position
 g.userData.top=[]
 for(let i=0;i<p.count;i++)if(p.getZ(i)>0)g.userData.top.push(i)
 return g
}
export function trayWalls(){
 B(.556,0,.5,.012,.563,1,'586574')
 for(const s of sides){
  B(.278,.274*s,.5,.556,.014,1,'f3f1e8')
  B(.278,.274*s,.98,.556,.017,.04,gold)
  for(const x of [.02,.18,.37,.536]){
   B(x,.283*s,.52,.024,.006,.95,steel)
   for(const z of [.18,.48,.78])R([x,.284*s,z],[x,.287*s,z],.006,dark,6)
  }
 }
 B(.554,0,.985,.016,.556,.03,'586574')
}
export function trayGate(){
 B(.004,0,.5,.012,.531,1,'586574')
 for(const s of sides)B(-.003,.204*s,.5,.012,.03,1,gold)
}
export function loadBed(f,r,m,kg,containers){
 const p=r.tipping?.progress||0
 const depth=containers?.092:bedDepth(m.cap)
 f.walls.scale.z=depth
 f.gate.scale.z=depth*(1-clamp(Math.min(p,1-p)/.32))
 f.gate.position.z=depth-f.gate.scale.z
 f.gate.visible=f.gate.scale.z>0
 f.fill.visible=!containers&&kg>0
 if(f.fill.visible){
  // As the tray tips, lower the front and raise the rear by the same
  // amount. Bound the gradient by both the metal floor and the rim.
  const height=bedDepth(kg),rise=Math.max(0,Math.min(height,depth-height,-.27*Math.tan(f.tray.rotation.y)))
  const g=f.fill.geometry,{position}=g.attributes
  if(g.userData.height===height&&g.userData.rise===rise)return
  g.userData.height=height;g.userData.rise=rise
  for(const i of g.userData.top)position.setZ(i,Math.max(0,height-rise*position.getX(i)/.27))
  position.needsUpdate=true
  g.computeVertexNormals()
  g.computeBoundingSphere()
 }
}

// The cell face is local +Z. Subdivide the specified aperture. Cover
// glass, rounded cell corners and straps are included in cell efficiency.
function panel(area){
 const height=area/width,cols=8,rows=Math.ceil(height/.12)
 B(0,0,-.008,width+.024,height+.024,.014,dark,.008)
 for(const s of sides){
  B(s*(width+.012)/2,0,-.004,.012,height+.024,.024,steel,.003)
  B(0,s*(height+.012)/2,-.004,width,.012,.024,steel,.003)
  B(s*.23,0,-.024,.025,height+.012,.018,steel)
  B(s*.23,0,-.036,.068,.057,.015,gold,.006)
  R([s*.23,0,-.034],[0,0,-.034],.006,wire,6)
 }
 B(0,0,-.033,.135,.077,.035,dark,.007)
 for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
  const x=width*((i+.5)/cols-.5),y=height*((j+.5)/rows-.5)
  B(x,y,0,width/cols-.004,height/rows-.004,.003,(3*i+j)%5?'194388':'265098',.009)
 }
 for(let i=0;i<cols;i++){
  const x=width*((i+.5)/cols-.5)
  for(const s of sides)B(x+s*.027,0,.002,.0015,height,.001,steel)
 }
}
function upright(m){
 const z=panelHeight(m)+.02
 function face(){
  for(const s of sides){
   R([s*.23,.18,.53-z],[s*.23,.034,0],.012,steel,8)
   R([s*.23,.18,.53-z],[0,.037,0],.008,steel,6)
   B(s*.23,.188,.53-z,.069,.062,.04,gold,.004)
  }
  tilt([0,0,0],pi/2,()=>panel(m.area))
 }
 if(m.panels!==2){
  group([-.58,0,z],-pi/2,()=>{
   for(const s of sides){
    R([s*.318,.047,.55-z],[s*.318,.021,0],.012,steel,8)
    B(s*.318,.05,.55-z,.066,.041,.034,gold,.004)
   }
   tilt([0,0,0],pi/2,()=>panel(m.area))
  })
 }
 if(m.panels>=2)for(const s of sides)group([0,s*.558,z],s===1?pi:0,face)
}
// Clearance above the tray keeps the swept envelope of the tilting
// discharge jacks free. The boom projects from the camera-side rail.
function post(){
 C(.112,.31,.5,.019,1,steel,10)
 C(.112,.31,.18,.028,.36,'586574',10)
 for(const z of [.33,.67,.98])C(.112,.31,z,.029,.027,gold,12)
 C(.132,.31,.5,.004,1,wire,6)
}
function yoke(lift){
 R([.112,.31,0],[.342,0,0],.018,steel,10)
 R([.112,.31,-.09],[.342,0,0],.009,steel,8)
 C(.342,0,0,.039,.047,dark,12)
 C(.342,0,.022,.034,.012,gold,12)
 if(lift)C(.342,0,lift/2,.018,lift,steel,12)
}

// Preserve the baked chassis and the original projected photographs
// whenever that hardware is installed. New geometry has its own finish.
export function roverRig(o,make){
 const {body,tool,wheels}=o.parts
 let key,pv,stand,bracket,shell,wrist
 const temporary=[]
 function fit(draw){
  const node=make(o,draw)
  temporary.push(node)
  return node
 }
 function change(m,local,packed){
  for(const node of temporary){node.geometry.dispose();node.removeFromParent()}
  temporary.length=0
  pv=stand=bracket=null
  body.visible=local||m.scale===1&&m.camera&&m.lamps&&m.relay&&!!m.width
  shell=body.visible?body:fit(()=>roverBody(m))
  tool.visible=!!(m.width||m.arm)
  wrist=tool
  if(!m.width&&m.arm){
   tool.visible=false
   wrist=fit(()=>scoopAt([.67,-.11,.55],0,0))
  }
  wrist.userData.width=m.width
  delete wrist.userData.pose
  for(const wheel of wheels){
   wheel.scale.setScalar(m.scale)
   wheel.position.z=.02+m.D/2
  }
  if(m.mount==='side')pv=fit(()=>upright(m))
  else if(m.panels){
   stand=fit(post)
   bracket=fit(()=>yoke(m.mount==='track'&&!packed?.38:0))
   pv=fit(()=>{
    panel(m.area)
    C(0,0,-.048,.024,.037,steel,12)
   })
  }
 }
 // Follow the incident direction in the vehicle frame. Retain the
 // panel's short axis close to vertical at low solar elevation.
 const sun=new Vector3(),east=new Vector3(),up=new Vector3(0,0,1),vertical=new Vector3(),basis=new Matrix4()
 return (r,light,transport=false)=>{
  const m=vehicle(r)
  const packed=transport||mastStowed(r)
  const tracking=!packed&&m.mount==='track'
  const id=[m.size,m.camera,m.relay,m.lamps,m.arm,m.width,m.mount,m.area,m.panels,!!r.machine,body.geometry.userData.detailed,tracking].join()
  if(key!==id){change(m,!!r.machine,packed);key=id}
  if(pv)settledDust(pv.geometry,dustDepth(r))
  if(stand){
   const pivot=(packed?1.34:panelHeight(m)+.02)-.056
   stand.position.z=.555
   bracket.position.z=pivot-(tracking?.38:0)
   stand.scale.z=bracket.position.z-stand.position.z
   if(tracking){
    sun.copy(light).normalize().applyQuaternion(o.quaternion.clone().invert())
    east.crossVectors(up,sun)
    if(east.lengthSq()<1e-10)east.set(1,0,0)
    east.normalize()
    pv.quaternion.setFromRotationMatrix(basis.makeBasis(east,vertical.crossVectors(sun,east),sun))
   }else pv.rotation.set(0,0,pi/2)
   pv.position.set(0,0,.056).applyQuaternion(pv.quaternion)
   pv.position.x+=.342
   pv.position.z+=pivot
  }
  return {m,shell,wrist,pv,stand,bracket}
 }
}
