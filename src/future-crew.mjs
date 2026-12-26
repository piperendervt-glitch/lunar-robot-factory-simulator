// Local metres, +Y along the suit's chest, +Z up. The tour has its
// own clock. Selecting a filming mark must give the same foot contacts.
import * as T from 'three'
import {stride,footLift} from './eva-physics.mjs'
import {soilSuit,suitModel} from './suit-model.mjs'
import {ankleHeight,thighLength,shinLength} from './suit-limbs.mjs'
import {box,rod} from './mesh.mjs'
import {edge,rim,alloy,safety,seal,white} from './heavy-geometry.mjs'
import {futureGround} from './future-plan.mjs'
import {rideDuration} from './future-ride.mjs'

const {sin,cos,PI,atan2,acos,hypot,min,max}=Math
const sides=[-1,1],rad=PI/180
const pace=stride(0,5),run=12*pace.length,ramp=pace.seconds
const walk=run/pace.speed+ramp,leg=walk+2.1
const travelAngle=atan2(-.8,.6)
// Seconds from the start of the spotting signals to the shuttle stop.
const signalOffset=9
const smooth=t=>T.MathUtils.smoothstep(t,0,1)

// The tool party walks between the level crossing and the dispatch
// apron. One stride to start and one to brake, then turn on the spot.
// The spotters stand clear of the returning convoy on its eastern side.
export function crewAt(plan,secondsAfterStop){
 const people=[]
 const time=secondsAfterStop+signalOffset
 const t=((time+leg-4.7)%(2*leg)+2*leg)%(2*leg)
 const back=t>=leg,u=t%leg,direction=back?-1:1
 const d=u<ramp?.5*u*u*pace.speed/ramp:u<walk-ramp?(u-.5*ramp)*pace.speed:
  run-.5*max(0,walk-u)**2*pace.speed/ramp
 const speed=pace.speed*max(0,min(1,u/ramp,(walk-u)/ramp))
 for(const [pair,p] of plan.pairs.entries())for(const side of sides){
  const along=(d-run/2)*direction
  const x=pair?p.x+.28*side:p.x+.66+.6*along+.71*side
  const y=pair?p.y+.92*side:p.y+1.42-.8*along+.49*side
  const yaw=pair?PI+.18*side:travelAngle+PI*(+back+smooth((u-walk)/(leg-walk)))
  people.push({pair,side,x,y,z:futureGround(x,y),yaw,speed:pair?0:speed,metres:pair?0:d,task:p.task})
 }
 return people
}

// Keep the existing garment, materials and folds. The original cut
// supplies the reference matrix and vertex range of each rigid link.
// Blend the flexible knee over the adjoining cloth, leaving the
// helmet, connectors and boot soles rigid.
function skin(source,links){
 const index=new T.Uint8BufferAttribute(new Uint8Array(source.attributes.position.count*4),4)
 const weight=new T.Float32BufferAttribute(new Float32Array(index.count*4),4)
 const pos=source.attributes.position,v=new T.Vector3()
 for(const [i,l] of links.entries()){
  const knee=l.name.startsWith('knee')
  const inverse=knee?l.matrix.clone().invert():null
  for(let j=l.first;j<l.end;j++){
   if(!knee){
    index.setX(j,i);weight.setX(j,1)
    continue
   }
   const z=v.fromBufferAttribute(pos,j).applyMatrix4(inverse).z
   const f=smooth(Math.abs(z)/.094)
   index.setXY(j,i,z>0?i-1:i+1);weight.setXY(j,1-f,f)
  }
 }
 source.setAttribute('skinIndex',index)
 source.setAttribute('skinWeight',weight)
 return source
}

// Coalesce vertices on the same moving link only. Reuse the original
// vertex attributes so that the distant figures retain the same finish.
function distant(g){
 const {position:p,skinIndex:b}=g.attributes,map=new Map(),ids=[],triangles=[]
 const cell=v=>Math.round(v/.054)+32
 for(let i=0;i<p.count;i++){
  const key=cell(p.getX(i))+64*(cell(p.getY(i))+64*(cell(p.getZ(i))+128*b.getX(i)))
  if(!map.has(key))map.set(key,i)
  ids.push(map.get(key))
  if(i%3===2){
   const a=ids[i-2],b=ids[i-1],c=ids[i]
   if(a!==b&&b!==c&&c!==a)triangles.push(a,b,c)
  }
 }
 const out=new T.BufferGeometry()
 for(const [key,a] of Object.entries(g.attributes))out.setAttribute(key,a)
 return out.setIndex(triangles)
}

function toolCase(){
 // The handle is a 45 mm insulated grip centred on the palm.
 rod([0,-.12,0],[0,.12,0],.0225,seal,10)
 for(const side of sides)rod([0,.111*side,0],[0,.111*side,-.116],.012,alloy,8)
 box(0,0,-.254,.197,.454,.276,white,.025,.013)
 box(0,0,-.176,.204,.461,.026,edge,.022)
 for(const s of sides){
  box(0,.169*s,-.254,.207,.032,.282,rim,.008)
  box(.108*s,0,-.234,.018,.257,.071,safety)
  for(const t of sides)box(.108*s,.125*t,-.178,.021,.046,.073,edge)
 }
}
const X=new T.Vector3(1,0,0),Y=new T.Vector3(0,1,0)
const rotation=(axis,a)=>new T.Quaternion().setFromAxisAngle(axis,a)
const pitch=a=>rotation(X,a),spread=a=>rotation(Y,a)
function actor(links,near,far,material,caseTemplate,carrying,hand){
 const mesh=new T.SkinnedMesh(near,material),joints={}
 for(const l of links){
  const parent=joints[l.parent],joint=joints[l.name]=new T.Bone()
  joint.name=l.name
  const local=parent?parent.bindPose.clone().invert().multiply(l.matrix):l.matrix
  joint.bindPose=l.matrix
  local.decompose(joint.position,joint.quaternion,joint.scale)
  const anchor=parent||mesh
  anchor.add(joint)
 }
 mesh.bind(new T.Skeleton(Object.values(joints)))
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,0,1),1.55)
 mesh.receiveShadow=true
 const bag=carrying?caseTemplate.clone():null
 if(bag){
  joints['hand'+hand].add(bag)
  bag.position.set(-hand*.049,0,-.104)
 }
 const pivot=new T.Vector3(0,0,.148),neck=joints.helmet.position.clone().sub(pivot)
 let last=-Infinity
 function pose(person,time,range,g){
  const {x,y,z,yaw,side,metres,speed}=person
  const low=g.density<2
  mesh.geometry=range>(low?17:34)?far:near
  mesh.castShadow=range<(low?37:105)
  const step=range>150?Math.floor(time*8):time
  if(step===last&&range>150)return
  last=step
  mesh.position.set(x,y,z)
  mesh.rotation.z=yaw-PI/2
  const k=PI*metres/pace.length,weight=speed/pace.speed
  const bounce=footLift(metres,pace)
  const lean=(8+weight*3)*rad
  joints.pelvis.quaternion.identity()
  joints.pelvis.position.z=.853+bounce
  joints.hut.quaternion.copy(pitch(-lean))
  // The pressure helmet turns at the collar, below the eye.
  const look=carrying?.08+.072*sin(.84*time+side):.21+.26*smooth(sin(.49*time+side))
  joints.helmet.rotation.set(look,0,.19*sin(.68*time+2*side),'ZXY')
  joints.helmet.position.copy(pivot).applyQuaternion(joints.helmet.quaternion).add(neck)
  for(const s of sides){
   // At a planted step the foot moves backwards at exactly the
   // body's speed. The opposite boot lifts and passes it in flight.
   const phase=s*side,forward=-phase*sin(k)*pace.length/PI
   const swing=weight*.13*max(0,-phase*cos(k))**2
   const lateral=.128*s
   const px=x+cos(yaw)*(.018+forward)+sin(yaw)*lateral
   const py=y+sin(yaw)*(.018+forward)-cos(yaw)*lateral
   const ground=futureGround(px,py)
   const toe=futureGround(px+.18*cos(yaw),py+.18*sin(yaw))
   const drop=.853-ankleHeight-(ground-z)-swing
   const reach=min(thighLength+shinLength,hypot(drop,forward))
   const bend=acos((reach*reach-thighLength**2-shinLength**2)/(2*thighLength*shinLength))
   const thigh=atan2(forward,drop)+atan2(shinLength*sin(bend),thighLength+shinLength*cos(bend))
   joints['thigh'+s].quaternion.copy(pitch(thigh))
   joints['knee'+s].quaternion.copy(pitch(-bend*.5))
   joints['shin'+s].quaternion.copy(pitch(-bend))
   joints['boot'+s].quaternion.copy(pitch(atan2(toe-ground,.18)-thigh+bend))

   const loaded=carrying&&s===hand
   const wave=!carrying&&s===side?smooth(1.63*sin(.79*time+side)+.31):0
   const arm=(loaded?2+3*phase*sin(k):8+weight*phase*21*sin(k)+61*wave)*rad
   const elbow=(loaded?15:26+58*wave)*rad
   const out=(loaded?24:19+14*wave)*rad
   joints['arm'+s].quaternion.copy(spread(s*54*rad)).multiply(pitch(arm+lean)).multiply(spread(-s*out))
   joints['elbow'+s].quaternion.copy(pitch(.5*elbow))
   joints['forearm'+s].quaternion.copy(pitch(elbow)).multiply(spread(s*((loaded?20:22)*rad+wave*.36*sin(time*4))))
   if(loaded){
    const attitude=pitch(arm).multiply(spread(-s*out)).multiply(joints['forearm'+s].quaternion)
    joints['hand'+s].quaternion.copy(attitude.invert())
   }
  }
 }
 return {mesh,pose}
}

export function crew(plan,kit){
 const root=new T.Group(),suit=suitModel({far:true,person:3}),links=suit.userData.links
 soilSuit(suit,.25)
 const {geometry,material}=suit.children[0]
 const near=skin(geometry,links),far=distant(near),cargo=kit.mesh(toolCase,false)
 const team=crewAt(plan,0).map(p=>actor(links,near,far,material,cargo,p.task==='carry',p.side))
 for(const p of team)root.add(p.mesh)
 function update(eye,frame,g){
  root.visible=plan.pairs.some(p=>Math.hypot(eye.x-p.x,eye.y-p.y)<(g.density<2?180:760))
  if(!root.visible)return
  const t=frame.elapsed-rideDuration()
  for(const [i,p] of crewAt(plan,t).entries()){
   const range=Math.hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z)
   team[i].pose(p,t+signalOffset,range,g)
  }
 }
 return {root,update}
}
