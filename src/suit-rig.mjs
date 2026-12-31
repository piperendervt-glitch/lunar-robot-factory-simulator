// All distances are in metres in the suit's +Y forward, +Z up frame.
// Keep the skeleton in that frame too: subtracting large world coordinates
// in a float bone texture is enough to move a planted sole visibly.
import * as T from 'three'
import {fingerWeights,poseFingers} from './suit-fingers.mjs'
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
// In the colour pass only, the shoulder follows the recessed liner.
// Carry the same offset from the elbow through the fingers, then undo it
// on the tracking target (the attribute stores a normalised byte).
const sleeveShift=128/255
// An arm that hangs from the shoulder and swings with the walk.
function hanging(s,swing,brace=0){
 const drive=s*swing
 // The passing glove must clear the raised knee, including the
 // outward edge of the canvas pad at the longest stride.
 // Carry the forearms bent for balance on the lope. Keep the passing
 // elbows outboard of the pressure garment and the rising knees.
 const angle=(6+24*drive+8*brace)*rad,spread=(22+5*Math.max(-drive,0)+4*brace)*rad
 return {raise:pitch(angle).multiply(bank(-s*spread)),
  flex:pitch((27+6*drive+17*brace)*rad).multiply(bank(s*18*rad))}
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
function weights(g,links,firstPerson,filmCut=false){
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
 for(const link of links){
  const {name,first,end}=link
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
     if(filmCut&&leg&&t===1){
      // The turned-in crown is already carried by the pelvis. Its
      // upper edge must follow the same waist blend as the cloth over
      // it. In a crouch the two cuts otherwise part like an open tube.
      a=ids.pelvis;b=ids.hut
      t=smoothstep(at.copy(v).applyMatrix4(back.hut).z,-.082,-.012)
     }
    }else if(leg){
     b=ids['boot'+s]
     t=1-smoothstep(at.copy(v).applyMatrix4(back[name]).z+shinLength,.069,.22)
    }
   }else if(name==='pelvis'){
    b=ids.hut
    t=smoothstep(at.copy(v).applyMatrix4(back.hut).z,-.082,-.012)
   }
   if(sleeve&&ids['radius'+s]!=null){
    // Split the heavy shoulder fold over two rotations. A single
    // linear blend collapses its diameter as the arm reaches overhead.
    if(b===ids['shoulder'+s]){
     if(t<.5){b=ids['deltoid'+s];t*=2}
     else{a=ids['deltoid'+s];t=2*t-1}
    }else if(b===ids[lower])b=ids['radius'+s]
    else if(a===ids[lower]){
     const z=at.copy(v).applyMatrix4(back[lower]).z
     a=ids['radius'+s];b=ids[lower];t=smoothstep(-z,.127,.203)
    }
   }
   index.setXY(i,a,b)
   const k=Math.round(t*255)
   weight.array[4*i]=255-k
   weight.array[4*i+1]=k
   if(lining){
    // A common value across each chart boundary. Never displace boots
    // or the ankle overlap. Both eyes share the same sleeves.
    const jacket=name==='hut'||name==='console'
    const drape=leg||name==='pelvis'||jacket
    const amount=drape?.62*smoothstep(v.z,.245,.657)+.38*smoothstep(v.z,.53,1.16):
     sleeve?sleeveShift+(1-sleeveShift)*smoothstep(at.copy(v).applyMatrix4(back[upper]).z,-.282,-.034):
     name.startsWith('hand')?sleeveShift:0
    lining.setXY(i,amount,name==='hut'?smoothstep(v.z,1.286,1.346):0)
   }
  }
 }
 g.setAttribute('skinIndex',index)
 g.setAttribute('skinWeight',weight)
 for(const link of links)if(link.digits){
  const s=link.name.endsWith('-1')?-1:1
  fingerWeights(g,link,ids[s<0?'finger0':'finger0R'],s,back[link.name],v)
 }
 if(lining)g.setAttribute('lining',lining)
}

// Put the inside of the collar and the backpack outside the colour pass
// without cutting holes into the shadow. In a single index buffer, the
// jacket and legs sit between the independently tracked arms.
export function insideSkin(root){
 const {links,distant}=root.userData,g=root.children[0].geometry,batches=[[],[],[],[]]
 weights(g,links,true,root.userData.filmCut)
 for(const {first,end,name} of links){
  const batch=/^(shoulder|helmet|head|hatch|plss)/.test(name)?3:
   /^(arm|elbow|forearm|hand)/.test(name)?(name.endsWith('-1')?0:2):1
  for(let i=first;i<end;i++)batches[batch].push(i)
 }
 // Back the open neck with the last woven course. The helmet normally
 // closes it. Looking down the far edge of a wide XR frustum can reveal
 // the back of the neck even after turning the yoke under.
 const [columns,rows]=cloth.hut00,far=distant.hut
 const n=far?16:columns,m=far?Math.ceil(rows/5):rows
 const edge=links.find(l=>l.name==='hut').first+6*n*(m-1)+5
 for(let j=1;j<n-1;j++)batches[1].push(edge,edge+6*j,edge+6*(j+1))
 g.setIndex(batches.flat())
 g.userData.ranges=batches.map(b=>b.length)
 return g
}
function inside(mesh){
 let start=0,count=0
 mesh.onBeforeShadow=()=>mesh.geometry.setDrawRange(mesh.geometry.userData.shadowStart||0,Infinity)
 mesh.onAfterShadow=()=>mesh.geometry.setDrawRange(start,count)
 const offset=mesh.material.userData.liningOffset={value:vector()}
 const cowl=mesh.material.userData.liningCowl={value:vector(0,-.186,.048)}
 const jacket=vector()
 const palmShift=mesh.userData.palmShift=vector()
 function draw(left,right){
  const g=mesh.geometry,[a,b,c]=g.userData.ranges
  start=left?0:a
  count=b+(left?a:0)+(right?c:0)
  g.setDrawRange(start,count)
 }
 function place(eye,consoleAt,headYaw,headPitch,film){
  // The camera is above the walking origin, whereas the model's eye
  // is 218 mm ahead. Keep the console below the binocular aperture
  // even when looking down or crouching. Shadows stay at real scale.
  // Looking sideways through the wide part of an XR lens must not
  // expose the inside of the shoulder. Clear the lower rim in both
  // eyes together. The cuff, glove and sole keep their tracked pose.
  const side=smoothstep(Math.abs(headYaw),.67,1.14)*smoothstep(headPitch,-.87,-.12)
  offset.value.set(eye.x,eye.y-consoleAt.y-.118,Math.min(0,eye.z-consoleAt.z-.305)-.34*side)
  // The film camera fits the waist and crouch before solving the
  // limbs. Recess the chest plate before computing the sleeves. Only
  // the collar lining itself needs the remaining vertical clearance.
  cowl.value.set(0,-.186,.048)
  if(film){
   cowl.value.z+=offset.value.z
   jacket.set(offset.value.x,offset.value.y,0)
   offset.value.set(0,0,0)
  }
  return palmShift.copy(offset.value).multiplyScalar(sleeveShift)
 }
 return {draw,place,jacket}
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

// With a straight wrist the controller centre is 44 mm inboard of the
// forearm axis, not on it. Account for that angle even at full flexion.
const toGrip=Math.hypot(forearmLength+.096,.044),cant=Math.atan2(.044,forearmLength+.096)
const folded=Math.sqrt(upperLength**2+toGrip**2+2*upperLength*toGrip*Math.cos(150*rad-cant))
export function trackedArm(s,shoulder,target,orientation,mid){
 // Keep a hand brought to the breastplate in front of its switches and
 // give a raised sleeve room to pass outside the helmet.
 const high=smoothstep(target.z-shoulder.z,.16,.46)
 target.x+=s*high*Math.max(0,.26-s*(target.x-mid))
 const chest=1-smoothstep(s*(target.x-mid),.16,.34)
 // Inside the folded reach, take the grip around the front of the
 // shoulder. Otherwise a few millimetres can reverse the reach axis.
 const radial=(target.x-shoulder.x)**2+(target.z-shoulder.z)**2
 target.y=Math.max(target.y,shoulder.y+.30*chest-.25*(1-chest),shoulder.y+folded-radial/folded)
 const axis=target.clone().sub(shoulder),length=axis.length()
 axis.divideScalar(length)
 // A small protraction at reach. The rest is limited by the two bones.
 // Do not pull the shoulder inwards through the neck on a cross-body reach.
 const across=smoothstep(-s*axis.x,.2,.71)
 const slide=axis.clone().lerp(Y,across).lerp(vector(s,0,1),high*.68).normalize()
 const travel=.055*smoothstep(length,upperLength+toGrip-.024-.06*across,upperLength+toGrip+.055-.06*across)
 target.copy(shoulder).addScaledVector(axis,Math.max(folded+travel,length))
 shoulder.addScaledVector(slide,travel)
 // A straight line to a raised or crossed grip can run through the shell
 // or the chest box. Keep some flexion to go around them at full reach.
 const limit=upperLength+toGrip-.049*high-.074*across
 if(target.distanceTo(shoulder)>limit)target.sub(shoulder).setLength(limit).add(shoulder)
 // Transport the bend plane from a forward reach. Projecting a fixed
 // pole onto the arm can collapse it, flipping the elbow through the
 // sleeve. The chest clearance above excludes a straight backwards reach.
 const reach=target.clone().sub(shoulder).normalize()
 const swing=quaternion().setFromUnitVectors(Y,reach)
 const low=smoothstep(-axis.z,.42,.87)
 const pole=vector(s*(.75+.7*across+high),0,-1.32+1.05*across+.41*low).applyQuaternion(swing)
 const {joint:elbow,end}=bend(shoulder,target,pole,upperLength,toGrip)
 // Outside the side seam and pack, or ahead of the breastplate. If a
 // tracked point demands a path through the wearer's body, swing the
 // upper arm clear at fixed length and let the hand fall short.
 const front=smoothstep(elbow.y-shoulder.y,.085,.295)
 const side=.32-.23*front
 if(s*(elbow.x-mid)<side){
  const x=mid+s*side-shoulder.x
  elbow.sub(shoulder).setX(0)
  if(elbow.lengthSq()<1e-10)elbow.copy(down)
  elbow.setLength(Math.sqrt(upperLength**2-x*x)).setX(x).add(shoulder)
 }
 const upper=aim(shoulder,elbow,swing.multiply(pitch(Math.PI/2)))
 const lower=aim(elbow,end,upper)
 const flex=upper.angleTo(lower)
 if(flex>150*rad-cant)lower.slerp(upper,1-(150*rad-cant)/flex)
 if(orientation){
  // Extract only twist about the reach axis. A tilt of the controller
  // cannot break the wrist, and a backwards grip has no stable twist.
  const q=lower.clone().invert().multiply(orientation)
  // sin(twist) alone unwinds a wrist as it turns past 90 degrees.
  // Follow the signed axial angle, easing only at the anatomical limit
  // and fading the ambiguous half-turn and reversed controller.
  const angle=Math.atan2(2*q.z*q.w,q.w*q.w-q.z*q.z)
  const m=Math.abs(angle),limit=1.25
  const roll=Math.min(m,limit)+.56*Math.tanh(Math.max(0,m-limit)/.56)
  lower.multiply(turn(Math.sign(angle)*roll*(1-smoothstep(m,2.35,Math.PI))
   *smoothstep(q.w*q.w+q.z*q.z,.04,.57)))
 }
 lower.multiply(bank(-s*cant))
 return {upper,lower}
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
 if(firstPerson)insideSkin(root)
 else weights(mesh.geometry,links,false)
 const lining=firstPerson&&inside(mesh)
 // A first-person suit always uses the skeleton, even standing still.
 // Make it available for linking before the seated visitor first stands.
 if(firstPerson){
  if(glass)root.remove(glass)
  root.remove(original);root.add(mesh)
  if(glass)root.add(glass)
 }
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
 function bisect(name,point,upper,lower,tracked=false){
  const delta=k=>joints[k].quaternion.clone().multiply(rest[k].q.clone().invert())
  const a=delta(upper),b=delta(lower)
  // In XR the forearm is built on the upper arm with bounded flexion
  // and roll. Retain that arc even when the bind offsets push it past
  // 180 degrees. Shortest-path slerp would invert the facing in one frame.
  if(tracked)a.set(a.x+b.x,a.y+b.y,a.z+b.z,a.w+b.w).normalize()
  else a.slerp(b,.5)
  set(name,point,a.multiply(rest[name].q))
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
 // Separate forearm roll from the elbow facing and carry the shoulder
 // fold around the actual moving socket, including protraction.
 function sleeve(s,tracked,frame){
  const arm='arm'+s,fore='forearm'+s,port='shoulder'+s
  const a=joints[arm],b=joints[fore],radius='radius'+s
  if(!joints[radius]){
   bisect('elbow'+s,b.position,arm,fore,tracked)
   return
  }
  const anchor=vector().setFromMatrixPosition(relative[arm]).applyMatrix4(joints[port].matrixWorld)
  // In a seat use the same quaternion sign that carried the arm.
  // Re-extracting it from the port matrix can flip at a half turn.
  const delta=frame?.clone()??joints[port].quaternion.clone().multiply(rest[port].q.clone().invert())
  const neutral=delta.multiply(rest[arm].q)
  const q=a.quaternion
  if(tracked)neutral.set(neutral.x+q.x,neutral.y+q.y,neutral.z+q.z,neutral.w+q.w).normalize()
  else neutral.slerp(q,.5)
  set('deltoid'+s,anchor.lerp(a.position,.5),neutral)
  const proximal=tracked?aim(b.position,joints['hand'+s].position,q).slerp(b.quaternion,.32):b.quaternion
  set(radius,b.position,proximal)
  bisect('elbow'+s,b.position,arm,radius,tracked)
 }
 // `grip.hang` is how far a tracked hand has gone over to a hanging one.
 function arm(s,grip,weight,swing,eye,shift,brace){
  const port='shoulder'+s,arm='arm'+s,fore='forearm'+s,hand='hand'+s
  follow(port,hut)
  const shoulder=vector().setFromMatrixPosition(relative[arm]).applyMatrix4(joints[port].matrixWorld)
  let upper,lower,fist,elbow,wrist
  if(shift){
   const hang=grip?grip.hang||0:1
   if(hang<1){
    const target=local(grip).addScaledVector(shift,hang-1)
    const q=grip.orientation&&root.quaternion.clone().invert().multiply(grip.orientation)
    const reach=trackedArm(s,shoulder,target,q,hut.position.x)
    upper=reach.upper;lower=reach.lower
   }
   if(hang){
    const {raise,flex}=hanging(s,swing)
    // Interpolate at the elbow, so the forearm follows the upper arm
    // throughout the handoff to and from the boot controls.
    const joint=upper?upper.clone().invert().multiply(lower).slerp(flex,hang):flex
    // Limit flexion separately from axial roll during a partial release.
    const axis=down.clone().applyQuaternion(joint)
    if(-axis.z<Math.cos(150*rad)){
     const unwind=quaternion().setFromUnitVectors(axis,down)
     joint.premultiply(quaternion().slerp(unwind,1-150*rad/axis.angleTo(down)))
    }
    upper=upper?upper.slerp(raise,hang):raise
    lower=upper.clone().multiply(joint)
   }
   elbow=down.clone().multiplyScalar(upperLength).applyQuaternion(upper).add(shoulder)
   wrist=down.clone().multiplyScalar(forearmLength).applyQuaternion(lower).add(elbow)
   fist=lower.clone()
   if(hang)fist.slerp(relaxed(s,lower),hang)
  }else if(grip){
   const target=local(grip)
   if(firstPerson){
    // Preserve the flat view's original grip and display pose.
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
   const {raise,flex}=hanging(s,swing,brace)
   upper=rest[arm].q.clone().slerp(raise,weight)
   const initial=rest[arm].q.clone().invert().multiply(rest[fore].q)
   lower=upper.clone().multiply(initial.slerp(flex,weight))
   elbow=down.clone().multiplyScalar(upperLength).applyQuaternion(upper).add(shoulder)
   wrist=down.clone().multiplyScalar(forearmLength).applyQuaternion(lower).add(elbow)
   fist=relaxed(s,lower)
  }
  set(arm,shoulder,upper);set(fore,elbow,lower);set(hand,wrist,fist)
  sleeve(s,!!shift)
  if(joints.thumb)poseFingers(joints,s,shift&&grip?.fingers,grip?.hang)
  if(!grip&&!shift||!eye)return null
  // Use one binocular decision even if only one eye would be enveloped.
  const centre=shift?eye.clone().sub(shift):eye
  const near=Math.min(centre.distanceTo(elbow),centre.distanceTo(wrist),grip?eye.distanceTo(local(grip)):Infinity)
  return near<.196?null:{elbow,wrist}
 }
 function pose(gait,{headYaw=0,headPitch=0,eye,left,right,tool=false,wrist=false,bare=false,headset=false,film=false}={}){
  const {x,y,z,yaw,hip,roll,lean,feet,weight,swing,standing,carry}=gait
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
  const jacket=pitch(-suitFit.lean*rad-lean)
  if(carry){
   jacket.premultiply(bank(carry.bank)).premultiply(turn(carry.twist))
   headYaw-=carry.twist
  }
  set('hut',rest.hut.point.clone().addScaledVector(X,sway).addScaledVector(Z,hip-hipHeight),jacket)
  follow('console',hut)
  const centreEye=eye?local(eye):vector(0,0,1.57)
  const offset=lining&&lining.place(centreEye,joints.console.position,headYaw,headPitch,film)
  if(film&&lining){
   hut.position.add(lining.jacket)
   hut.updateMatrixWorld()
   follow('console',hut)
  }
  follow('hatch',hut)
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
  const shift=headset&&offset,drive=headset?gait.arms??swing:carry?.drive??swing
  const brace=carry?weight:0
  const l=arm(-1,left,weight,drive,centreEye,shift,brace),r=arm(1,tool?null:right,weight,drive,centreEye,shift,brace)
  const panel=headset?null:l&&display(l.elbow,l.wrist,centreEye,root.matrix)
  // The mission's raised instrument and power tool supply their own
  // gloves. The visitor can see the two swinging sleeves instead.
  if(lining)lining.draw(l||carry&&!wrist,r||carry&&!tool)
  return {display:panel}
 }
 return {pose,joints,sleeve,dispose:()=>skeleton.dispose()}
}
