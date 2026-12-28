// The visitor moves in the tender's local axes. Keep the detached bones
// here too, so a planted foot never subtracts world-space float positions.
import * as T from 'three'
import {suitModel,soilSuit,suitFit,drivingFit} from './suit-model.mjs'
import {suitRig} from './suit-rig.mjs'
import {wearer} from './suit-optics.mjs'
import {cabinMirror} from './future-visor.mjs'
import {indexedSkin} from './future-crew.mjs'
import {carSpec} from './future-car.mjs'
import {box,loft,rod} from './mesh.mjs'
import {alloy,seal,steel,safety} from './heavy-geometry.mjs'

const V=(...a)=>new T.Vector3(...a),Q=()=>new T.Quaternion(),M=()=>new T.Matrix4()
const Y=V(0,1,0),Z=V(0,0,1),down=V(0,0,-1)
const turn=(axis,a)=>Q().setFromAxisAngle(axis,a)
const facing=a=>turn(Z,a-Math.PI/2)
const {upperLength,forearmLength,thighLength,shinLength,hipHalf,ankleHeight}=suitFit
const point=m=>V().setFromMatrixPosition(m)
const sides=[-1,1]

// On the left glove, the 58 mm rail goes through (.044, y, -.084).
// Compress the underside of the pads against its actual jacket. The
// shaft is on the inboard side of the palm, 55 mm from its centre.
function glove(mesh,link,joint){
 const g=mesh.geometry,{position:p,skinIndex,skinWeight,surf}=g.attributes
 const inv=link.matrix.clone().invert(),v=V()
 const base=mesh.skeleton
 // Sample the curled fingers along their 40 mm neutral radius. The
 // thumb lies on the opposite side of the handle and opens separately.
 const pads=Array.from({length:5},(_,i)=>{
  const bone=new T.Bone()
  bone.name=i===4?'thumb':'finger'+i
  joint.add(bone)
  return bone
 })
 joint.updateMatrixWorld()
 const id=base.bones.length
 mesh.skeleton=new T.Skeleton([...base.bones,...pads],[...base.boneInverses,...pads.map(()=>inv)])
 let cap=false,caps=0
 for(let i=link.first;i<link.end;i++){
  const tip=Math.abs(surf.getY(i)-.57)<.001
  if(!cap&&tip)caps++
  cap=tip
  v.fromBufferAttribute(p,i).applyMatrix4(inv)
  const x=v.x-.044,y=v.y,z=v.z+.084,r=Math.hypot(x,z)
  if(r<.029&&r>0){
   v.set(.044+.029*x/r,v.y,-.084+.029*z/r).applyMatrix4(link.matrix)
   p.setXYZ(i,v.x,v.y,v.z)
  }
  if(caps>=4&&y>.002){
   const f=T.MathUtils.smoothstep(x+.044,.009,.053)
   skinIndex.setY(i,id+4)
   skinWeight.setXY(i,1-f,f)
  }else if(z<0){
   const k=Math.min(4,Math.atan2(-z,-x)/.69),j=Math.min(3,Math.floor(k))
   const f=k-j
   skinIndex.setXY(i,j?id+j-1:skinIndex.getX(i),id+j)
   skinWeight.setXY(i,1-f,f)
  }
 }
 return release=>{
  const arc=(angle,bend)=>bend?
   V(.004+.04*(1-Math.cos(angle*bend))/bend,0,-.084-.04*Math.sin(angle*bend)/bend):
   V(.004,0,-.084-.04*angle)
  for(const [i,bone] of pads.entries()){
   const t=.69*(i+1),thumb=i===4
   const grip=thumb?V(.008,.025,-.025):arc(t,1)
   const open=thumb?grip.clone():arc(t,1-release)
   bone.quaternion.copy(turn(Y,(thumb?-.89:t)*release))
   bone.position.copy(open.sub(grip.applyQuaternion(bone.quaternion)))
  }
 }
}

// Solve the two rigid members in the plane of the elbow or kneecap.
// Bring the shoulder bearing forward under load. A small residual at
// full stride goes into the hip socket, never into the sole or grip.
function limb(a,b,pole,u,l,arm=false){
 const n=b.clone().sub(a),length=n.length()
 n.normalize()
 // Start protraction before the last 38 mm of extension. Feather the
 // transition and leave 12 mm of flexion in the sleeve, avoiding a
 // singular straight-elbow solution when the load comes on and off.
 const room=.038,pull=length-(u+l-.012)
 const reach=arm?pull<-room?0:pull>room?pull:(pull+room)**2/(4*room):0
 const d=T.MathUtils.clamp(length-reach,Math.abs(u-l),u+l)
 const slide=n.clone().multiplyScalar(length-d)
 a.add(slide)
 const x=(d*d+u*u-l*l)/(2*d)
 pole.addScaledVector(n,-pole.dot(n))
 if(pole.lengthSq()<1e-8)pole.crossVectors(n,Math.abs(n.z)<.9?Z:X)
 const joint=a.clone().addScaledVector(n,x).addScaledVector(pole.normalize(),Math.sqrt(Math.max(0,u*u-x*x)))
 return {joint,slide}
}
function aim(a,b,ref){
 return Q().setFromUnitVectors(down.clone().applyQuaternion(ref),b.clone().sub(a).normalize()).multiply(ref)
}
function place(b,p,q){
 b.position.copy(p)
 b.quaternion.copy(q)
 b.updateMatrixWorld()
}

// Two retractors attached to the actual rear saddle. A continuous
// 48 mm web comes off each spool and wraps round the hip as the metal
// tongue enters the buckle. Move the woven edges with the same guide.
function lapBelt(kit,root,side){
 const [x,y,z]=carSpec.seats[2],hip=V(x-.136,y,z-.758)
 const belt=new T.Group()
 belt.name=side>0?'buckle':'tongue'
 belt.position.copy(hip)
 root.add(belt)
 const n=16
 const strap=kit.mesh(()=>{
  for(const [w,h,c] of [[.021,0,'3f4344'],[.003,-.021,'b28243'],[.003,.021,'b28243']])
   loft(Array.from({length:n+1},(_,i)=>[
    [i/n,-.0025,h-w],[i/n,.0025,h-w],[i/n,.0025,h+w],[i/n,-.0025,h+w]
   ]),c)
 })
 const anchor=kit.mesh(()=>{
  box(0,side*.273,-.16,.085,.037,.061,seal,.009,.004)
  rod([0,side*.25,-.16],[0,side*.296,-.16],.012,alloy)
 })
 const latch=kit.mesh(()=>{
  box(0,0,0,.023,.071,.054,steel,.004,.003)
  box(.011,.023*side,0,.007,.015,.046,seal,.002)
  if(side>0){
   box(.006,-.023,0,.036,.061,.059,seal,.007,.004)
   box(.026,-.022,0,.008,.038,.034,safety,.003,.001)
   for(let i=-1;i<=1;i++)box(.031,-.022,i*.008,.002,.025,.002,alloy)
  }else box(0,.042,0,.009,.032,.027,alloy,.002)
 })
 belt.add(anchor,strap,latch)
 const g=strap.geometry,p=g.attributes.position,pattern=p.array.slice()
 let prev
 return amount=>{
  if(amount===prev)return
  prev=amount
  const a=V(0,side*.273,-.16)
  const end=V(.063+.136*amount,side*(.277-.236*amount),.085+.049*Math.sin(Math.PI*amount))
  latch.position.copy(end)
  latch.rotation.z=side*(1-amount)*Math.PI/2
  const rings=Array.from({length:n+1},(_,i)=>{
   const t=i*Math.PI/(2*n),s=Math.sin(t),c=Math.cos(t)
   const delta=end.clone().sub(a)
   const mid=a.clone().add(V(delta.x*s,delta.y*(1-c),delta.z*s))
   const tangent=V(delta.x*c,delta.y*s,delta.z*c).normalize()
   const normal=V(Math.sin(t*amount),side*Math.cos(t*amount),0)
   const width=V().crossVectors(tangent,normal).normalize()
   normal.crossVectors(width,tangent)
   return {mid,normal,width}
  })
  const v=V()
  for(let i=0;i<p.count;i++){
   const {mid,normal,width}=rings[Math.round(n*pattern[3*i])]
   v.copy(mid).addScaledVector(normal,pattern[3*i+1]).addScaledVector(width,pattern[3*i+2])
   p.setXYZ(i,v.x,v.y,v.z)
  }
  p.needsUpdate=true
  g.computeVertexNormals()
  g.computeBoundingSphere()
 }
}

export function boarder(kit){
 const root=suitModel({driving:true,far:false,person:1})
 root.name='visitor'
 root.children[0].material.userData.optical.self.value=wearer(root)
 root.children[0].material.userData.cabMatrix=root.matrixWorld
 soilSuit(root,.12)
 const cabin=cabinMirror([[root,1]])
 const {joints,pose:bind}=suitRig(root)
 // Fit the garment's existing detached skin once. Playback is controlled
 // by the boarding clock, independent of locomotion and view direction.
 bind({x:0,y:0,z:0,yaw:0,hip:drivingFit.hip,roll:0,lean:0,feet:[],weight:0,swing:0})
 const [mesh,glass]=root.children,links=root.userData.links
 const rest=Object.fromEntries(links.map(l=>[l.name,l.matrix]))
 const hand=links.find(l=>l.name==='hand-1')
 place(joints['hand-1'],point(hand.matrix),Q().setFromRotationMatrix(hand.matrix))
 const fingers=glove(mesh,hand,joints['hand-1'])
 const g=indexedSkin(mesh.geometry),ids=g.index.array
 const {first,end}=links.find(l=>l.name==='helmet')
 const helmet=ids.slice(first,end)
 ids.copyWithin(first,end)
 const inside=ids.length-helmet.length
 ids.set(helmet,inside)
 let count=ids.length
 mesh.onBeforeShadow=()=>g.setDrawRange(0,ids.length)
 mesh.onAfterShadow=()=>g.setDrawRange(0,count)
 const inverse=rest.helmet.clone().invert()
 const eye0=point(rest.helmet),hip0=point(rest.pelvis)
 const waist=sides.map(s=>lapBelt(kit,root,s))
 // Turn the left palm over with the thumb down. As the elbow extends,
 // the shortest quaternion arc can change sign at a half-turn. Use one
 // continuous winding from the relaxed hand to this shaft frame.
 const rail=Q().setFromRotationMatrix(M().makeBasis(V(-1,0,0),down,V(0,-1,0)))
 function pose(state,firstPerson){
  const {eye,hip,yaw,soles,toes,hands,belt,grip}=state
  const base=facing(yaw),head=V(...eye),seat=V(...hip)
  const upright=eye0.clone().sub(hip0).applyQuaternion(base).normalize()
  const tilt=Q().setFromUnitVectors(upright,head.clone().sub(seat).normalize()).multiply(base)
  const body=M().makeRotationFromQuaternion(tilt).setPosition(head.clone().sub(eye0.clone().applyQuaternion(tilt)))
  place(joints.pelvis,seat,base)
  for(const key of ['hut','console','hatch','plss','helmet','shoulder-1','shoulder1']){
   const matrix=M().multiplyMatrices(body,rest[key])
   place(joints[key],point(matrix),Q().setFromRotationMatrix(matrix))
  }
  joints.helmet.matrixWorld.clone().multiply(inverse).decompose(glass.position,glass.quaternion,glass.scale)
  glass.visible=!firstPerson
  count=firstPerson?inside:ids.length
  g.setDrawRange(0,count)
  mesh.boundingSphere.center.copy(seat)
  fingers(.38+.62*T.MathUtils.smoothstep(grip,.04,.48)-T.MathUtils.smoothstep(grip,.88,1))
  for(const [i,s] of sides.entries()){
   const toesQ=facing(toes[i])
   const ankle=V(...soles[i]).sub(V(0,.052,-ankleHeight).applyQuaternion(toesQ))
   const socket=V(hipHalf*s,0,0).applyQuaternion(base).add(seat)
   const path=base.clone().slerp(toesQ,.5)
   const {joint:knee}=limb(socket,ankle,V(.12*s,1,0).applyQuaternion(path),thighLength,shinLength)
   const thigh=aim(socket,knee,path),shin=aim(knee,ankle,path)
   place(joints['thigh'+s],socket,thigh)
   place(joints['knee'+s],knee,thigh.clone().slerp(shin,.5))
   place(joints['shin'+s],knee,shin)
   place(joints['boot'+s],ankle,toesQ)

   const shoulder=point(rest['arm'+s]).applyMatrix4(body)
   const palm=V(...hands[i]),pad=V(.011*s,0,-.084)
   const pole=V(.91*s,-.5,-1).applyQuaternion(base)
   const free=limb(shoulder.clone(),palm,pole.clone(),upperLength,forearmLength+pad.length(),true)
   const gloveQ=aim(free.joint,palm,base).multiply(turn(Y,s*Math.atan2(.011,.084)))
   if(s<0&&grip){
    const q=gloveQ,f=T.MathUtils.smoothstep(grip,0,.64),u=1-f
    q.set(q.x*u,q.y*u+rail.y*f,q.z*u+rail.z*f,q.w*u).normalize()
   }
   const wrist=palm.sub(pad.applyQuaternion(gloveQ))
   const {joint:elbow,slide}=limb(shoulder,wrist,pole,upperLength,forearmLength,true)
   const port=joints['shoulder'+s]
   port.position.addScaledVector(slide,.5)
   port.updateMatrixWorld()
   const upper=aim(shoulder,elbow,base),lower=aim(elbow,wrist,base)
   place(joints['arm'+s],shoulder,upper)
   place(joints['elbow'+s],elbow,upper.clone().slerp(lower,.5))
   place(joints['forearm'+s],elbow,lower)
   place(joints['hand'+s],wrist,gloveQ)
   waist[i](belt)
  }
 }
 return {root,pose,cabin}
}
