// Local metres, +Y along the suit's chest, +Z up. The tour has its
// own clock. Selecting a filming mark must give the same foot contacts.
import * as T from 'three'
import {crewAt,balance,bearing,gloveAngle} from './future-walk.mjs'
export {walkingPath} from './future-footpath.mjs'
export {crewAt,bootAt,hipOffset} from './future-walk.mjs'
import {soilSuit,suitModel,suitFit} from './suit-model.mjs'
import {wearer} from './suit-optics.mjs'
import {fixtureLight} from './future-visor.mjs'
import {box,rod} from './mesh.mjs'
import {edge,rim,alloy,safety,seal,steel} from './heavy-geometry.mjs'
import {rideDuration} from './future-ride.mjs'

const {sin,cos,PI,atan2,acos,hypot,min,max}=Math
const sides=[-1,1],smooth=t=>T.MathUtils.smoothstep(t,0,1)
const {thighLength,shinLength}=suitFit

// Keep the existing garment, materials and folds. The original cut
// supplies the reference matrix and vertex range of each rigid link.
// Blend the flexible knees and elbows over the adjoining cloth, leaving the
// helmet, connectors and boot soles rigid.
function skin(source,links){
 const index=new T.Uint8BufferAttribute(new Uint8Array(source.attributes.position.count*4),4)
 const weight=new T.Uint8BufferAttribute(new Uint8Array(index.count*4),4,true)
 const pos=source.attributes.position,v=new T.Vector3()
 for(const [i,l] of links.entries()){
  const pad=/^(knee|elbow)/.test(l.name)
  const inverse=pad?l.matrix.clone().invert():null
  for(let j=l.first;j<l.end;j++){
   if(!pad){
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

// The full walking suit has about 700,000 triangle corners. Share the
// skin transform across a seam only when every source attribute agrees,
// including the dust film and bone weights. Hash collisions simply
// leave an additional copy in the index.
export function indexedSkin(g){
 const n=g.attributes.position.count
 const keys=new Int32Array(65536),ids=new Uint32Array(n)
 const p=g.attributes.position.array
 const attrs=Object.values(g.attributes)
 let used=0
 for(let i=0;i<n;i++){
  const j=3*i
  const key=((p[j]*32768|0)^Math.imul(8191,p[j+1]*32768|0)^Math.imul(421,p[j+2]*32768|0))&65535
  let k=keys[key]-1
  if(k>=0)match:for(let a=0;a<attrs.length;a++){
   const {array:v,itemSize:size}=attrs[a]
   for(let c=0;c<size;c++)if(v[size*i+c]!==v[size*k+c]){
    k=-1
    break match
   }
  }
  if(k>=0)ids[i]=k
  else{
   keys[key]=used+1
   for(let a=0;a<attrs.length;a++){
    const {array:v,itemSize:size}=attrs[a]
    for(let c=0;c<size;c++)v[size*used+c]=v[size*i+c]
   }
   ids[i]=used++
  }
 }
 for(const [name,a] of Object.entries(g.attributes))
  g.setAttribute(name,new T.BufferAttribute(a.array.slice(0,used*a.itemSize),a.itemSize,a.normalized))
 return g.setIndex(new T.BufferAttribute(ids,1))
}

function toolCase(){
 // The handle is a 45 mm insulated grip centred on the palm.
 rod([0,-.12,0],[0,.12,0],.0225,seal,10)
 for(const side of sides)rod([0,.111*side,0],[0,.111*side,-.116],.012,alloy,8)
 box(0,0,-.254,.197,.454,.276,steel,.025,.013)
 box(0,0,-.176,.204,.461,.026,edge,.022)
 for(const s of sides){
  box(0,s*.228,-.175,.054,.016,.076,seal,.005)
  box(0,s*.236,-.175,.036,.008,.037,alloy)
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
 const ports=sides.map(s=>joints['shoulder'+s].quaternion.clone().invert())
 mesh.boundingSphere=new T.Sphere(new T.Vector3(0,0,1),1.55)
 mesh.receiveShadow=true
 const bag=carrying?caseTemplate.clone():null
 if(bag){
  mesh.add(bag)
  bag.name='case'
 }
 const pivot=new T.Vector3(0,0,.148),neck=joints.helmet.position.clone().sub(pivot)
 let proxy,visor
 function fittings(fine){
  if(!proxy){
   // The driver uses a separate glass + gold pass. It is rigid and
   // already in suit coordinates, so undo the collar's bind transform
   // before parenting it to the moving helmet. The distant cut has its
   // own opaque foil and must never receive this second face.
   visor=fine.visor.clone()
   visor.applyMatrix4(joints.helmet.bindPose.clone().invert())
   joints.helmet.add(visor)
   // The two garment cuts use the same joint frames. Keep the smaller
   // silhouette in both shadow maps and bind it to the moving skeleton.
   const g=new T.BufferGeometry()
   for(const name of ['position','skinIndex','skinWeight'])g.setAttribute(name,near.attributes[name])
   g.setDrawRange(0,0)
   proxy=new T.SkinnedMesh(g,new T.MeshBasicMaterial())
   proxy.bind(mesh.skeleton,mesh.bindMatrix)
   proxy.boundingSphere=mesh.boundingSphere
   proxy.onBeforeShadow=()=>g.setDrawRange(0,Infinity)
   proxy.onAfterShadow=()=>g.setDrawRange(0,0)
   proxy.castShadow=true
   mesh.add(proxy)
   proxy.visible=visor.visible=false
  }
  return [visor,proxy]
 }
 function pose(person,time,range,g,fine){
  const {x,y,z,yaw}=person
  const low=g.density<2
  // A 54 mm cluster is still a pixel at 55 m on the 1080-line
  // platform view. Keep the panel, sleeve and yoke separate until then.
  mesh.geometry=fine?.body||(range>(low?17:g.tourVR?34:56)?far:near)
  mesh.castShadow=!fine&&range<(low?37:105)
  if(fine&&!proxy)fittings(fine)
  if(proxy)proxy.visible=visor.visible=!!fine
  mesh.position.set(x,y,z)
  mesh.rotation.z=yaw-PI/2
  const b=balance(person),{upper,head,arms,pendulum}=bearing(person,b,time)
  const root=new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),PI/2-yaw)
  const pelvis=b.pelvis.clone().invert(),torso=upper.clone().invert()
  joints.pelvis.position.set(b.sway,b.y,b.hip)
  joints.pelvis.quaternion.copy(b.pelvis)
  joints.hut.quaternion.copy(pelvis).multiply(upper)
  joints.helmet.quaternion.copy(head)
  joints.helmet.position.copy(pivot).applyQuaternion(head).add(neck)
  for(const [i,s] of sides.entries()){
   const {lateral,forward,z}=b.legs[i]
   const height=b.hip-z,tilt=atan2(lateral,height),drop=hypot(height,lateral)
   const d=(drop*drop+forward*forward-thighLength**2-shinLength**2)/(2*thighLength*shinLength)
   const bend=acos(max(-1,min(1,d)))
   const thigh=atan2(forward,drop)+atan2(shinLength*sin(bend),thighLength+shinLength*cos(bend))
   const leg=spread(-tilt).multiply(pitch(thigh))
   joints['thigh'+s].quaternion.copy(pelvis).multiply(leg)
   joints['knee'+s].quaternion.copy(pitch(-bend*.5))
   joints['shin'+s].quaternion.copy(pitch(-bend))
   joints['boot'+s].quaternion.copy(leg.multiply(pitch(-bend)).invert()).multiply(root).multiply(person.feet[i].q)

   const {arm,fore}=arms[i]
   if(!carrying)arm.premultiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1),person.gesture.turn))
   joints['arm'+s].quaternion.copy(ports[i]).multiply(torso).multiply(arm)
   joints['elbow'+s].quaternion.identity().slerp(fore,.5)
   joints['forearm'+s].quaternion.copy(fore)
   if(carrying&&s===hand){
    // The case is independent of the hand after release. The same
    // contact pose is reached from either direction when seeking.
    const wrist=joints['hand'+s]
    wrist.quaternion.copy(arm).multiply(fore).invert().multiply(spread(gloveAngle(s,person.place,b.free)))
    if(b.free){
     bag.position.copy(b.bench.centre)
     bag.quaternion.copy(b.bench.q)
    }else{
     bag.position.set(-hand*.049,0,-.104)
     for(let bone=wrist;bone!==mesh;bone=bone.parent)
      bag.position.applyQuaternion(bone.quaternion).add(bone.position)
     bag.quaternion.copy(pitch(pendulum))
     if(b.down)bag.quaternion.slerp(b.bench.q,b.down)
    }
   }
  }
 }
 return {mesh,pose,fittings}
}

export function crew(plan,kit,install){
 const root=new T.Group(),suit=suitModel({far:true,person:3}),links=suit.userData.links
 soilSuit(suit,.25)
 const {geometry,material}=suit.children[0]
 // The carriers start in the works and cross the lane after the two
 // cars have passed. Neither the lock nor the cab crop reaches them.
 material.userData.room='workshop'
 const near=skin(geometry,links),far=distant(near),cargo=kit.mesh(toolCase,false)
 const team=crewAt(plan,0).map(p=>actor(links,near,far,material,cargo,p.task==='carry',p.side))
 for(const p of team)root.add(p.mesh)
 let full
 function closeUp(){
  if(full)return full
  const walker=suitModel({far:false,person:3})
  soilSuit(walker,.25)
  const [coat,visor]=walker.children
  material.userData.optical.self.value=visor.material.userData.optical.self.value=wearer(walker)
  fixtureLight(visor)
  if(!visor.material.userData.optical.enclosure)visor.material.userData.room='workshop'
  install?.(visor.material)
  return full={body:indexedSkin(skin(coat.geometry,walker.userData.links)),visor}
 }
 function update(eye,frame,g,lod=1){
  // Make the shared cut at entry, never on a moving approach to the
  // crossing. The flat-screen preparation and the headset are separate.
  const detailed=!g.tourVR&&g.density>=2&&closeUp()
  root.visible=plan.pairs.some(p=>Math.hypot(eye.x-p.x,eye.y-p.y)<(g.density<2?180:760))
  if(!root.visible)return
  const t=frame.elapsed-rideDuration()
  for(const [i,p] of crewAt(plan,t).entries()){
   const range=Math.hypot(eye.x-p.x,eye.y-p.y,eye.z-p.z)
   // At the crossing the two walkers use the passengers' full suit
   // within 15 m. A long lens can still bring that cut in earlier.
   const fine=(range<=15||range*Math.min(1,lod)<7.6)&&detailed
   team[i].pose(p,t,range*lod,g,fine)
  }
 }
 // Submit the real fitted parts to the program queue even when no
 // pedestrian is yet within 15 m. The range test still owns visibility.
 return {root,update,programs:()=>full?team[0].fittings(full):[]}
}
