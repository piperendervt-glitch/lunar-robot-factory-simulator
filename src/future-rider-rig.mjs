// Seated occupants use the same cloth weights as walking crew. All bone
// transforms are in suit coordinates (right, forward, up), in metres.
import * as T from 'three'
import {suitRig} from './suit-rig.mjs'
import {drivingFit,suitFit} from './suit-model.mjs'

const V=(...v)=>new T.Vector3(...v),Q=()=>new T.Quaternion(),M=()=>new T.Matrix4()
const {upperLength:a,forearmLength:b}=suitFit
const X=V(1,0,0),Y=V(0,1,0),Z=V(0,0,1),down=V(0,0,-1)
const point=m=>V().setFromMatrixPosition(m)
const rotation=m=>Q().setFromRotationMatrix(m)
const turn=(axis,x)=>Q().setFromAxisAngle(axis,x)
const {smoothstep}=T.MathUtils

export function seatShadow(mesh,source){
 const g=new T.BufferGeometry()
 for(const name of ['position','skinIndex','skinWeight'])g.setAttribute(name,source.attributes[name])
 const proxy=new T.SkinnedMesh(g,new T.MeshBasicMaterial())
 proxy.bindMode=T.DetachedBindMode
 proxy.bind(mesh.skeleton,M())
 proxy.boundingSphere=mesh.boundingSphere
 g.setDrawRange(0,0)
 proxy.onBeforeShadow=()=>g.setDrawRange(0,Infinity)
 proxy.onAfterShadow=()=>g.setDrawRange(0,0)
 mesh.castShadow=false
 proxy.castShadow=true
 mesh.add(proxy)
}

function write(bone,p,q){
 bone.position.copy(p)
 bone.quaternion.copy(q)
 bone.updateMatrixWorld()
}
function setMatrix(bone,m){
 m.decompose(bone.position,bone.quaternion,bone.scale)
 bone.updateMatrixWorld()
}

// Under load the raised welts and fingertip covers compress against the
// cylindrical grip. Fit only buried vertices of this seated mesh once,
// preserving the reference frames, seam weights and the rest of the cut.
function seatPalm(mesh,link,s){
 const p=mesh.geometry.attributes.position,v=V(),inverse=link.matrix.clone().invert()
 for(let i=link.first;i<link.end;i++){
  v.fromBufferAttribute(p,i).applyMatrix4(inverse)
  const x=v.x+s*.044,z=v.z+.084,r2=x*x+z*z
  if(r2>=.025**2||r2===0||Math.abs(v.y)>.084)continue
  const f=.025/Math.sqrt(r2)
  v.set(x*f-s*.044,v.y,z*f-.084).applyMatrix4(link.matrix)
  p.setXYZ(i,v.x,v.y,v.z)
 }
}

// Each gripping finger follows the same 40 mm radius about the handle.
// Sample that arc at four bends and straighten it at constant length.
// The thumb lifts away first, clearing the upper stop of the yoke.
function fingers(mesh,link){
 const {position,skinIndex,skinWeight,surf}=mesh.geometry.attributes
 const inverse=link.matrix.clone().invert(),v=V(),base=mesh.skeleton
 const bones=Array.from({length:5},()=>new T.Bone()),start=base.bones.length
 for(const [i,bone] of bones.entries()){
  bone.name=i===4?'thumb':'knuckle'+i
  setMatrix(bone,link.matrix)
 }
 let caps=0,cap=false
 for(let i=link.first;i<link.end;i++){
  const resin=Math.abs(surf.getY(i)-.57)<.001
  if(resin&&!cap)caps++
  cap=resin
  v.fromBufferAttribute(position,i).applyMatrix4(inverse)
  // The four fingertip caps precede the thumb. Its base and the last
  // pieces of the little finger are on opposite sides of the palm.
  if(caps>=4&&v.y>.002){
   const f=smoothstep(v.x,.009,.053)
   skinIndex.setY(i,start+4)
   skinWeight.setXY(i,1-f,f)
  }else if(v.z<-.084){
   const t=Math.min(4,Math.atan2(-v.z-.084,.044-v.x)/.69)
   const k=Math.min(3,Math.floor(t)),f=t-k
   skinIndex.setXY(i,k?start+k-1:skinIndex.getX(i),start+k)
   skinWeight.setXY(i,1-f,f)
  }
 }
 mesh.skeleton=new T.Skeleton([...base.bones,...bones],
  [...base.boneInverses,...bones.map(()=>inverse)])
 return (hand,release)=>{
  for(const [i,bone] of bones.entries()){
   if(!release){setMatrix(bone,hand);continue}
   const theta=(i+1)*.69,remaining=1-release
   const u=theta*remaining,r=.04/Math.max(.0001,remaining)
   const old=i===4?V(.008,.025,-.025):V(.044-.04*Math.cos(theta),0,-.084-.04*Math.sin(theta))
   const target=i===4?old.clone():V(.004+r*(1-Math.cos(u)),0,-.084-(remaining<.0001?.04*theta:r*Math.sin(u)))
   const q=turn(Y,i===4?-.89*release:theta*release)
   const delta=M().makeRotationFromQuaternion(q).setPosition(target.sub(old.applyQuaternion(q)))
   setMatrix(bone,delta.premultiply(hand))
  }
 }
}

function armSolver(joints,rest,s){
 const arm='arm'+s,fore='forearm'+s,hand='hand'+s,elbow='elbow'+s
 const pole=point(rest[elbow]).sub(point(rest[arm]))
 const initial=point(rest[hand]).sub(point(rest[arm])).normalize()
 pole.addScaledVector(initial,-pole.dot(initial)).normalize()
 const qu=rotation(rest[arm]),ql=rotation(rest[fore]),qe=rotation(rest[elbow])
 const up=down.clone().applyQuaternion(qu),lo=down.clone().applyQuaternion(ql)
 return (body,goal,reach=0)=>{
  const shoulder=point(rest[arm]).applyMatrix4(body)
  const wrist=point(goal),axis=wrist.clone().sub(shoulder)
  const length=axis.length()
  axis.divideScalar(length)
  // The shoulder bearing slides slightly forward at full reach.
  const tension=length-(a+b-.008)
  const slide=tension<-.012?0:tension>.012?tension:(tension+.012)**2/.048
  shoulder.addScaledVector(axis,slide)
  const port=joints['shoulder'+s]
  port.position.addScaledVector(axis,slide);port.updateMatrixWorld()
  const d=length-slide,along=(d*d+a*a-b*b)/(2*d)
  // Swing the elbow out as the forearm folds across the chest. Keeping
  // the forward-driving elbow plane would over-flex the wrist.
  const bend=pole.clone().lerp(V(-.8,.45,-.3),reach).transformDirection(body)
  bend.addScaledVector(axis,-bend.dot(axis)).normalize()
  const joint=shoulder.clone().addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)))
  const upper=Q().setFromUnitVectors(up,joint.clone().sub(shoulder).normalize())
  const lower=Q().setFromUnitVectors(lo,wrist.clone().sub(joint).normalize())
  write(joints[arm],shoulder,upper.clone().multiply(qu))
  write(joints[fore],joint,lower.clone().multiply(ql))
  write(joints[elbow],joint,upper.slerp(lower,.5).multiply(qe))
  setMatrix(joints[hand],goal)
 }
}

// The crown is convex across the back. Chords from its central point
// reach the rim 173 mm away. At grazing incidence those triangles turn
// away from the Sun while the fabric's normals still face it. Reconnect
// the two rims width by width on the detailed seated cut, carrying over
// the original vertices, skinning, seams and material attributes.
function packCrown(g,link){
 const {position:p}=g.attributes,inverse=link.matrix.clone().invert()
 const local=i=>V().fromBufferAttribute(p,i).applyMatrix4(inverse)
 const same=(i,j)=>p.getX(i)===p.getX(j)&&p.getY(i)===p.getY(j)&&p.getZ(i)===p.getZ(j)
 // Each end cap is a fan with the hub last in every triangle. Ignore
 // the underside and the coarse shadow proxy (only 18 facets).
 let start,end
 for(let i=link.first+2;i<link.end;i=end){
  end=i+3
  while(end<link.end&&same(i,end))end+=3
  if(end-i>=32*3&&local(i).z>.25){start=i-2;break}
 }
 if(start===undefined)return
 const count=(end-start-2)/3,faces=[]
 const ring=Array.from({length:count},(_,i)=>local(start+3*i))
 const middle=ring.flatMap((p,i)=>Math.abs(p.x)<1e-6?[i]:[])
 if(middle.length!==2)return
 const [rear,front]=middle
 const width=i=>Math.abs(ring[i].x),corner=width(0)
 for(const s of [-1,1]){
  let a=rear,b=front
  const face=(a,c,b)=>faces.push(...(s<0?[b,c,a]:[a,c,b]))
  while((a+s+count)%count!==b){
   const A=(a+s+count)%count,B=(b-s+count)%count
   // Take the shorter transverse diagonal. At the curved end keep
   // the rear corner as anchor to avoid collinear side-wall triangles.
   const advance=width(a)<corner&&(width(b)>=corner||width(A)+width(a)<=width(B)+width(b))
   const next=advance?A:B
   if(a===rear&&b===front){face(a,next,-1);face(-1,next,b)}
   else face(a,next,b)
   if(advance)a=A
   else b=B
  }
 }
 for(const attr of Object.values(g.attributes)){
  const {itemSize:n,array}=attr,from=array.slice(start*n,(start+3*count)*n)
  for(let j=0;j<faces.length;j++){
   const i=faces[j]<0?2:faces[j]*3
   array.set(from.subarray(i*n,(i+1)*n),(start+j)*n)
  }
 }
}

export function seatedRig(rider,stick){
 // Ask the existing rig for its detached skinned draw once. Its walking
 // solver owns neither a seat datum nor articulated handgrips. Restore
 // the seated bind pose and keep the links as immutable reference data.
 rider.updateMatrix()
 const seat=rider.matrix.clone(),rig=suitRig(rider),{joints}=rig
 rig.pose({x:0,y:0,z:0,yaw:0,hip:drivingFit.hip,roll:0,lean:0,feet:[],weight:0,swing:0})
 seat.decompose(rider.position,rider.quaternion,rider.scale)
 rider.updateMatrix()
 const [mesh,glass]=rider.children,links=rider.userData.links
 packCrown(mesh.geometry,links.find(l=>l.name==='plss'))
 const rest=Object.fromEntries(links.map(l=>[l.name,l.matrix]))
 for(const {name,matrix} of links)setMatrix(joints[name],matrix)
 for(const s of [-1,1])seatPalm(mesh,links.find(l=>l.name==='hand'+s),s)
 const open=stick&&fingers(mesh,links.find(l=>l.name==='hand-1'))
 // The dam is centred 113 mm aft of the eye. Rotate in the plane of
 // the yoke (441 mm at the nape, 370 at the chest, 373 mm apart).
 // Pivoting directly below the eye instead lifts and swings the hem.
 const inverseHead=rest.helmet.clone().invert()
 const neck=V(0,-.113,-.148).applyMatrix4(rest.helmet)
 const bearing=V(0,.071,.373).transformDirection(rest.hut)
 const belt=point(rest.hut)
 const arms=[-1,1].map(s=>({s,solve:armSolver(joints,rest,s),hand:seat.clone().multiply(rest['hand'+s])}))
 const c=Math.cos(.22),s=Math.sin(.22)
 const knob=M().makeBasis(V(-s,-c,0),Z,V(-c,s,0))
 // The index curls back around the near guard as it reaches the knob.
 const touch=V(-.046,.047,-.003).sub(V(.043,.0435,-.178).applyMatrix4(knob))
 knob.setPosition(touch).premultiply(rest.console)
 const wave=M().makeRotationX(2.93).setPosition(-.33,.24,1.222)
 return ({yaw=0,pitch=0,twist=0,roll=0,lean=0,lift=0,breath=0,
  stickSide=0,stickForward=0,signal=0,reach=0,regrip=0,leftGrip=regrip,rightGrip=regrip}={})=>{
  rider.updateMatrix()
  const inverse=rider.matrix.clone().invert()
  const body=M().makeRotationFromEuler(new T.Euler(-lean,roll,twist,'ZYX'))
  body.setPosition(belt.clone().sub(belt.clone().applyMatrix4(body)).addScaledVector(Z,lift+breath))
  for(const name of ['hut','console','hatch','plss','shoulder-1','shoulder1'])
   setMatrix(joints[name],M().multiplyMatrices(body,rest[name]))
  const look=turn(bearing,yaw).multiply(turn(X,pitch))
  const head=M().makeRotationFromQuaternion(look).setPosition(neck.clone().sub(neck.clone().applyQuaternion(look)))
   .multiply(rest.helmet).premultiply(body)
  setMatrix(joints.helmet,head)
  if(glass)head.multiply(inverseHead).decompose(glass.position,glass.quaternion,glass.scale)
  if(stick){
   stick.rotation.set(-stickSide,stickForward,0,'XYZ')
   stick.updateMatrix()
  }
  for(const {s,solve,hand} of arms){
   const target=hand.clone()
   if(stick&&s>0){
    const c=stick.position
    target.premultiply(M().makeTranslation(-c.x,-c.y,-c.z)).premultiply(stick.matrix)
   }
   target.premultiply(inverse)
   if(stick&&s<0){
    const action=Math.max(signal,reach),release=1-(1-action)**4
    if(action>0){
     // Withdraw clear of the stop before crossing the chest panel.
     const t=action*(1-(1-action)**4)
     const end=M().multiplyMatrices(body,signal>reach?wave:knob)
     const p=point(target).lerp(point(end),t)
     p.x-=.057*release*(1-t)
     p.y-=.043*Math.sin(Math.PI*t)
     p.z+=.051*Math.sin(Math.PI*t)
     target.makeRotationFromQuaternion(rotation(target).slerp(rotation(end),t)).setPosition(p)
    }
    solve(body,target,reach)
    open(target,release-.30*reach**4)
   }else{
    if(!stick&&regrip){
     // Keep one glove carrying the load. The other rolls around the
     // actual rail axis, sliding along it within the handhold.
     const x=-s*.044
     const roll=s<0?leftGrip:rightGrip
     target.multiply(M().makeTranslation(x,.003*(roll+regrip),-.084))
      .multiply(M().makeRotationY(.13*s*roll)).multiply(M().makeTranslation(-x,0,.084))
    }
    solve(body,target)
   }
  }
 }
}
