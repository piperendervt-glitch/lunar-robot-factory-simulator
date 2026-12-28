// All distances are in metres in the suit's +Y forward, +Z up frame.
// Keep the skeleton in that frame too: subtracting large world coordinates
// in a float bone texture is enough to move a planted sole visibly.
import * as T from 'three'
import {cloth} from './suit-cloth-data.mjs'
import {suitFit} from './suit-model.mjs'

const {hipHalf,hipY,hipHeight,thighLength,shinLength,upperLength,forearmLength}=suitFit
const rad=Math.PI/180,{smoothstep,clamp}=T.MathUtils
const vector=(...v)=>new T.Vector3(...v)
const quaternion=()=>new T.Quaternion()
const X=vector(1,0,0),Y=vector(0,1,0),Z=vector(0,0,1),down=vector(0,0,-1)
const rotation=(axis,a)=>quaternion().setFromAxisAngle(axis,a)
const pitch=a=>rotation(X,a),bank=a=>rotation(Y,a),turn=a=>rotation(Z,a)
const palm=Math.hypot(.044,.096)
// An arm that hangs from the shoulder and swings with the walk.
function hanging(s,swing){
 const drive=s*swing
 // The passing glove must clear the raised knee, including the
 // outward edge of the canvas pad at the longest stride.
 const angle=(6+24*drive)*rad,spread=(22+5*Math.max(-drive,0))*rad
 return {raise:pitch(angle).multiply(bank(-s*spread)),
  flex:pitch((27+6*drive)*rad).multiply(bank(s*18*rad))}
}
// Where its palm is, in world metres. The torso carries the shoulder.
export function hangingPalm(s,{x,y,z,yaw,hip,sway=0,lean=0,arms,swing}){
 const {raise,flex}=hanging(s,arms??swing),[a,b,c]=suitFit.shoulder
 const p=vector(s*a,b,c).applyQuaternion(pitch(-suitFit.lean*rad-lean)).add(vector(sway,hipY,hip+suitFit.waist))
 p.add(down.clone().multiplyScalar(upperLength).applyQuaternion(raise))
 p.add(down.clone().multiplyScalar(forearmLength+palm).applyQuaternion(raise.multiply(flex)))
 return p.applyQuaternion(turn(yaw)).add(vector(x,y,z))
}
// The neck ring is 285 mm below the eyes, the pack ends 252 mm behind its frame.
const dock=vector(0,-.537,.19)

// Assign the same blend to both copies of every cloth edge. Use the
// bisector bone at the joint to keep volume under the facing. Continue
// into both adjacent panels, including their overcast and turn-backs.
function weights(g,links,firstPerson){
 const p=g.attributes.position,n=p.count
 const index=new T.Uint8BufferAttribute(new Uint8Array(4*n),4)
 const weight=new T.Uint8BufferAttribute(new Uint8Array(4*n),4,true)
 const lining=firstPerson&&new T.Uint8BufferAttribute(new Uint8Array(2*n),2,true)
 const ids={},back={}
 for(const [i,{name,matrix}] of links.entries()){
  ids[name]=i
  back[name]=matrix.clone().invert()
 }
 const v=vector(),at=vector()
 for(const {name,first,end} of links){
  const s=name.endsWith('-1')?-1:1
  const leg=/^(thigh|knee|shin)/.test(name),sleeve=/^(arm|elbow|forearm)/.test(name)
  const joint=(leg?'knee':'elbow')+s,upper=(leg?'thigh':'arm')+s,lower=(leg?'shin':'forearm')+s
  for(let i=first;i<end;i++){
   let a=ids[name],b=0,t=0
   v.fromBufferAttribute(p,i)
   if(leg||sleeve){
    const h=at.copy(v).applyMatrix4(back[joint]).z
    const width=leg?.145:.127
    if(Math.abs(h)<width){
     a=ids[joint];b=ids[h>0?upper:lower]
     t=smoothstep(Math.abs(h),0,width)
    }else if(name===joint){
     a=ids[h>0?upper:lower]
    }else if(name===upper){
     const z=at.copy(v).applyMatrix4(back[name]).z
     b=ids[leg?'pelvis':'shoulder'+s]
     t=leg?smoothstep(z,-.213,-.021):smoothstep(z,-.155,.003)
    }else if(leg){
     b=ids['boot'+s]
     t=1-smoothstep(at.copy(v).applyMatrix4(back[name]).z+shinLength,.069,.22)
    }
   }else if(name==='pelvis'){
    b=ids.hut
    t=smoothstep(at.copy(v).applyMatrix4(back.hut).z,-.082,-.012)
   }
   index.setXY(i,a,b)
   const k=Math.round(t*255)
   weight.array[4*i]=255-k
   weight.array[4*i+1]=k
   if(lining){
    // A common value across each chart boundary. Never displace boots,
    // the ankle overlap, the wrist, or a tracked grip in either eye.
    const jacket=name==='hut'||name==='console'
    const drape=leg||name==='pelvis'||jacket
    const amount=drape?.62*smoothstep(v.z,.245,.657)+.38*smoothstep(v.z,.53,1.16):
     sleeve?smoothstep(at.copy(v).applyMatrix4(back[upper]).z,-.282,-.034):0
    lining.setXY(i,amount,name==='hut'?smoothstep(v.z,1.286,1.346):0)
   }
  }
 }
 g.setAttribute('skinIndex',index)
 g.setAttribute('skinWeight',weight)
 if(lining)g.setAttribute('lining',lining)
}

// Put the inside of the collar and the backpack outside the colour pass
// without cutting holes into the shadow. In a single index buffer, the
// jacket and legs sit between the independently tracked arms.
function inside(mesh,links){
 const g=mesh.geometry,batches=[[],[],[],[]]
 for(const {first,end,name} of links){
  const batch=/^(shoulder|helmet|head|hatch|plss)/.test(name)?3:
   /^(arm|elbow|forearm|hand)/.test(name)?(name.endsWith('-1')?0:2):1
  for(let i=first;i<end;i++)batches[batch].push(i)
 }
 // Back the open neck with the last woven course. The helmet normally
 // closes it. Looking down the far edge of a wide XR frustum can reveal
 // the back of the neck even after turning the yoke under.
 const [columns,rows]=cloth.hut00,far=g.attributes.position.count<12000*3
 const n=far?16:columns,m=far?Math.ceil(rows/5):rows
 const edge=links.find(l=>l.name==='hut').first+6*n*(m-1)+5
 for(let j=1;j<n-1;j++)batches[1].push(edge,edge+6*j,edge+6*(j+1))
 g.setIndex(batches.flat())
 let start=0,count=0
 mesh.onBeforeShadow=()=>g.setDrawRange(0,Infinity)
 mesh.onAfterShadow=()=>g.setDrawRange(start,count)
 const offset=mesh.material.userData.liningOffset={value:vector()}
 return (eye,consoleAt,left,right,headYaw,headPitch)=>{
  start=left?0:batches[0].length
  count=batches[1].length+(left?batches[0].length:0)+(right?batches[2].length:0)
  g.setDrawRange(start,count)
  // The camera is above the walking origin, whereas the model's eye
  // is 218 mm ahead. Keep the console below the binocular aperture
  // even when looking down or crouching. Shadows stay at real scale.
  // Looking sideways through the wide part of an XR lens must not
  // expose the inside of the shoulder. Clear the lower rim in both
  // eyes together. The cuff, glove and sole keep their tracked pose.
  const side=smoothstep(Math.abs(headYaw),.67,1.14)*smoothstep(headPitch,-.87,-.12)
  offset.value.set(eye.x,eye.y-consoleAt.y-.118,Math.min(0,eye.z-consoleAt.z-.305)-.34*side)
 }
}

// Intersect spheres about the two ends in the plane chosen by the pole.
// The link lengths are invariants even at full extension.
function bend(start,end,pole,upper,lower){
 const line=end.clone().sub(start),length=line.length()
 if(length<1e-7)line.copy(down)
 else line.divideScalar(length)
 const distance=clamp(length,Math.abs(upper-lower),upper+lower)
 const along=(distance*distance+upper*upper-lower*lower)/(2*distance)
 const radius=Math.sqrt(Math.max(0,upper*upper-along*along))
 pole.addScaledVector(line,-pole.dot(line))
 if(pole.lengthSq()<1e-10)pole.crossVectors(line,Math.abs(line.y)<.8?Y:X)
 const joint=start.clone().addScaledVector(line,along).addScaledVector(pole.normalize(),radius)
 return {joint,end:start.clone().addScaledVector(line,distance)}
}

// A swing without an extra twist about the limb's own axis. The reference
// direction of a straight limb points down.
function aim(from,to,reference){
 const delta=quaternion().setFromUnitVectors(down.clone().applyQuaternion(reference),to.clone().sub(from).normalize())
 return delta.multiply(reference)
}

function display(elbow,wrist,eye,world){
 const centre=elbow.clone().lerp(wrist,.69)
 const x=wrist.clone().sub(elbow).normalize()
 const z=eye.clone().sub(centre)
 z.addScaledVector(x,-z.dot(x))
 if(z.length()<.2)return null
 z.normalize()
 const y=vector().crossVectors(z,x)
 const frame=new T.Matrix4().makeBasis(x,y,z)
 return frame.scale(vector(.72,.72,.72)).setPosition(centre.addScaledVector(z,.128)).premultiply(world)
}

export function suitRig(root,{firstPerson=false}={}){
 const {links}=root.userData,[original,glass]=root.children
 const joints={},rest={},relative={}
 for(const l of links){
  const bone=joints[l.name]=new T.Bone()
  bone.name=l.name
  l.matrix.decompose(bone.position,bone.quaternion,bone.scale)
  bone.updateMatrixWorld()
  rest[l.name]={point:bone.position.clone(),q:bone.quaternion.clone(),inverse:l.matrix.clone().invert()}
  if(l.parent)relative[l.name]=rest[l.parent].inverse.clone().multiply(l.matrix)
 }
 const skeleton=new T.Skeleton(Object.values(joints))
 const mesh=new T.SkinnedMesh(original.geometry,original.material)
 mesh.userData=original.userData
 mesh.bindMode=T.DetachedBindMode
 mesh.bind(skeleton,new T.Matrix4())
 mesh.boundingSphere=new T.Sphere(vector(0,0,1),1.58)
 mesh.castShadow=mesh.receiveShadow=true
 weights(mesh.geometry,links,firstPerson)
 const lining=firstPerson&&inside(mesh,links)
 if(glass&&firstPerson)glass.visible=false
 const restPole={}
 for(const s of [-1,1]){
  const hip=rest['thigh'+s].point
  const axis=rest['boot'+s].point.clone().sub(hip).normalize()
  const knee=rest['knee'+s].point.clone().sub(hip)
  restPole[s]=knee.addScaledVector(axis,-knee.dot(axis)).normalize()
 }
 const {pelvis,hut,helmet}=joints
 const collar=vector(0,0,.148)
 function set(name,point,q){
  const j=joints[name]
  j.position.copy(point);j.quaternion.copy(q)
  j.updateMatrixWorld()
 }
 function follow(name,parent){
  const j=joints[name]
  new T.Matrix4().multiplyMatrices(parent.matrixWorld,relative[name]).decompose(j.position,j.quaternion,j.scale)
  j.updateMatrixWorld()
 }
 function bisect(name,point,upper,lower){
  const delta=k=>joints[k].quaternion.clone().multiply(rest[k].q.clone().invert())
  set(name,point,delta(upper).slerp(delta(lower),.5).multiply(rest[name].q))
 }
 const local=p=>vector().copy(p).sub(root.position).applyQuaternion(root.quaternion.clone().invert())
 function leg(s,foot,weight){
  const start=vector(s*hipHalf,0,0).applyMatrix4(pelvis.matrixWorld)
  const angle=foot.yaw-root.rotation.z,yaw=Math.atan2(Math.sin(angle),Math.cos(angle))
  const pole=restPole[s].clone().lerp(vector(.15*s,1,0).applyQuaternion(turn(.42*yaw)),weight)
  const {joint,end}=bend(start,local(foot.ankle),pole,thighLength,shinLength)
  const thigh='thigh'+s,shin='shin'+s
  const twist=k=>rest[k].q.clone().slerp(turn(.52*yaw),weight)
  set(thigh,start,aim(start,joint,twist(thigh)))
  set(shin,joint,aim(joint,end,twist(shin)))
  bisect('knee'+s,joint,thigh,shin)
  set('boot'+s,end,quaternion().setFromEuler(new T.Euler(foot.pitch,foot.roll,yaw,'ZXY')))
 }
 const relaxed=(s,lower)=>lower.clone().multiply(rest['forearm'+s].q.clone().invert()).multiply(rest['hand'+s].q)
 // `grip.hang` is how far a tracked hand has gone over to a hanging one.
 function arm(s,grip,weight,swing,eye){
  const port='shoulder'+s,arm='arm'+s,fore='forearm'+s,hand='hand'+s
  follow(port,hut)
  const shoulder=vector().setFromMatrixPosition(relative[arm]).applyMatrix4(joints[port].matrixWorld)
  let upper,lower,fist,elbow,wrist
  if(grip){
   const target=local(grip)
   if(firstPerson){
    // Recess the shoulder, then protract it over the ribcage at reach.
    // The elbow pole favours the outside of the chest, below the screen.
    const room=upperLength+forearmLength+palm-target.distanceTo(shoulder)
    shoulder.addScaledVector(vector(0,-.172,-.074),smoothstep(room,.01,.203))
   }
   const reach=target.clone().sub(shoulder)
   const excess=reach.length()-(upperLength+forearmLength+palm-.003)
   if(excess>0)shoulder.addScaledVector(reach.normalize(),Math.min(excess,.145))
   const solve=bend(shoulder,target,vector(1.18*s,-.34,-1.95),upperLength,forearmLength+palm)
   elbow=solve.joint
   upper=aim(shoulder,elbow,rest[arm].q)
   lower=aim(elbow,solve.end,quaternion())
   wrist=down.clone().multiplyScalar(forearmLength).applyQuaternion(lower).add(elbow)
   fist=lower.clone().multiply(bank(-s*Math.atan2(.044,.096)))
   if(grip.hang)fist.slerp(relaxed(s,lower),grip.hang)
  }else{
   const {raise,flex}=hanging(s,swing)
   upper=rest[arm].q.clone().slerp(raise,weight)
   const initial=rest[arm].q.clone().invert().multiply(rest[fore].q)
   lower=upper.clone().multiply(initial.slerp(flex,weight))
   elbow=down.clone().multiplyScalar(upperLength).applyQuaternion(upper).add(shoulder)
   wrist=down.clone().multiplyScalar(forearmLength).applyQuaternion(lower).add(elbow)
   fist=relaxed(s,lower)
  }
  set(arm,shoulder,upper);set(fore,elbow,lower);set(hand,wrist,fist)
  bisect('elbow'+s,elbow,arm,fore)
  if(!grip||!eye)return null
  // Use one binocular decision even if only one eye would be enveloped.
  const near=Math.min(eye.distanceTo(elbow),eye.distanceTo(wrist),eye.distanceTo(local(grip)))
  return near<.196?null:{elbow,wrist}
 }
 function pose(gait,{headYaw=0,headPitch=0,eye,left,right,tool=false,bare=false}={}){
  const {x,y,z,yaw,hip,roll,lean,feet,weight,swing,standing}=gait
  root.position.set(x,y,z);root.rotation.z=yaw
  root.updateMatrix()
  const still=standing&&!firstPerson&&!left&&!right&&!headPitch&&!headYaw
  // Use the original, unskinned draw in the exact standing pose. It
  // keeps the same vertex program, attributes and optical sample points.
  if(root.children[0]!== (still?original:mesh)){
   if(glass)root.remove(glass)
   root.remove(root.children[0]);root.add(still?original:mesh)
   if(glass)root.add(glass)
  }
  if(still){
   if(glass){glass.position.set(0,0,0);glass.quaternion.identity();glass.scale.setScalar(1)}
   return {display:null}
  }
  const sway=gait.sway??0
  set('pelvis',vector(sway,hipY,hip),bank(roll))
  set('hut',rest.hut.point.clone().addScaledVector(X,sway).addScaledVector(Z,hip-hipHeight),pitch(-suitFit.lean*rad-lean))
  for(const k of ['console','hatch'])follow(k,hut)
  follow('plss',joints.hatch)
  const look=turn(clamp(headYaw,-.54,.54)).multiply(pitch(clamp(headPitch+lean*.68,-.36,.39)))
  const centre=vector().setFromMatrixPosition(relative.helmet).sub(collar).add(collar.clone().applyQuaternion(look))
  set('helmet',centre.applyMatrix4(hut.matrixWorld),hut.quaternion.clone().multiply(look))
  if(joints.head){
   set('head',helmet.position,helmet.quaternion)
   // Taken off, the helmet hangs on the back of the pack by its neck ring,
   // the crown to the rear and the visor up.
   if(bare)set('helmet',dock.clone().applyMatrix4(joints.plss.matrixWorld),joints.plss.quaternion.clone().multiply(pitch(Math.PI/2)))
  }
  if(glass&&!firstPerson){
   const delta=helmet.matrixWorld.clone().multiply(rest.helmet.inverse)
   delta.decompose(glass.position,glass.quaternion,glass.scale)
  }
  for(const foot of feet)leg(foot.side,foot,weight)
  const centreEye=eye?local(eye):vector(0,0,1.57)
  const l=arm(-1,left,weight,swing,centreEye),r=arm(1,tool?null:right,weight,swing,centreEye)
  const panel=l&&display(l.elbow,l.wrist,centreEye,root.matrix)
  if(lining)lining(centreEye,joints.console.position,l,r,headYaw,headPitch)
  return {display:panel}
 }
 return {pose,joints,dispose:()=>skeleton.dispose()}
}
