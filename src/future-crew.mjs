// Local metres, +Y along the suit's chest, +Z up. The tour has its
// own clock. Selecting a filming mark must give the same foot contacts.
import * as T from 'three'
import {stride} from './eva-physics.mjs'
import {soilSuit,suitModel,suitFit} from './suit-model.mjs'
import {wearer} from './suit-optics.mjs'
import {fixtureLight} from './future-visor.mjs'
import {box,rod} from './mesh.mjs'
import {edge,rim,alloy,safety,seal,steel} from './heavy-geometry.mjs'
import {futureGround} from './future-plan.mjs'
import {rideDuration} from './future-ride.mjs'

const {sin,cos,PI,atan2,acos,hypot,min,max}=Math
const sides=[-1,1],rad=PI/180
const pace=stride(0,5),steps=12,run=steps*pace.length,ramp=pace.seconds
// Take 2.6 seconds for a loaded half turn, at most 104 degrees/s.
const walk=run/pace.speed+ramp,leg=walk+2.6
const travelAngle=-PI/6,uEast=cos(travelAngle),uNorth=sin(travelAngle)
// Seconds from the start of the spotting signals to the shuttle stop.
const signalOffset=9
const smooth=t=>T.MathUtils.smoothstep(t,0,1)

const {ankleHeight,thighLength,shinLength,hipHeight,hipHalf,hipY}=suitFit
// The tool party follows the same prints as before. The legs splay
// slightly from the narrower hip bearings to reach those prints.
const sink=.015,track=suitFit.walkTrack,offsetToBoot=track/2-hipHalf
// Keep one boot at a fixed print throughout support. Only the other
// boot swings to the next print on its side, landing with zero speed.
export function bootAt({x,y,yaw,side,metres,speed},s){
 const step=metres/pace.length,n=Math.round(step),f=step-n
 let offset=-f,swing=0
 if(s!==side*(n%2?-1:1)){
  // Both feet are together before the first and after the last step.
  const a=n===0?0:-1,b=n===steps?0:1,t=(2*f-a)/(b-a)
  offset+=a+(b-a)*smooth(t)
  swing=speed/pace.speed*.13*sin(PI*t)**2
 }
 const forward=offset*pace.length,lateral=track/2*s
 const px=x+cos(yaw)*(hipY+forward)+sin(yaw)*lateral
 const py=y+sin(yaw)*(hipY+forward)-cos(yaw)*lateral
 return {forward,swing,x:px,y:py,ground:futureGround(px,py),level:swing-sink}
}

// The route is traversed in both directions, twelve steps per pass.
// The packing pattern stays in world coordinates when the pair turn.
function crossing(p,along,side){
 // Walk in file, three steps apart, through the gap between the
 // digger's drum shadow and the edge of the departures board.
 const offset=along-(side<0?3*pace.length:0)
 // Keep the turn and the tool case clear of both passing shuttles.
 return [p.x-1.8+offset*uEast,p.y+1.5+offset*uNorth]
}
export function walkingPath(plan){
 return {step:pace.length,count:steps,track,u:uEast,v:uNorth,
  starts:sides.map(s=>crossing(plan.pairs[0],-run/2,s))}
}
// Flex the knee on transfer. The hip rises over the supporting
// leg, within the reach of both limbs even on the sloping apron.
export function hipOffset(person,feet){
 const step=person.metres/pace.length,u=4*(step-Math.round(step))**2
 let h=hipHeight-sink-.06*u*(1.5-.5*u*u)
 for(const foot of feet){
  const drop=Math.sqrt((thighLength+shinLength-.002)**2-foot.forward**2-offsetToBoot**2)
  h=min(h,foot.ground-person.z+foot.level+ankleHeight+drop)
 }
 return h-hipHeight
}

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
  // Stagger the two signalling stations across the line of sight
  // from the southern approach. Face along the lane, keeping the
  // visor turned towards the returning machines on the western side.
  const [x,y]=pair?[p.x-.16*side,p.y+.92*side]:crossing(p,along,side)
  const yaw=pair?(-63+2*side)*rad:travelAngle+PI*(+back+smooth((u-walk)/(leg-walk)))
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
 const weight=new T.Uint8BufferAttribute(new Uint8Array(index.count*4),4,true)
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

// The full walking suit has about 700,000 triangle corners. Share the
// skin transform across a seam only when every source attribute agrees,
// including the dust film and bone weights. Hash collisions simply
// leave an additional copy in the index.
function indexedSkin(g){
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
  joints['hand'+hand].add(bag)
  bag.position.set(-hand*.049,0,-.104)
 }
 const pivot=new T.Vector3(0,0,.148),neck=joints.helmet.position.clone().sub(pivot)
 let last=-Infinity,proxy,visor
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
  const {x,y,z,yaw,side,metres,speed}=person
  const low=g.density<2
  // A 54 mm cluster is still a pixel at 55 m on the 1080-line
  // platform view. Keep the panel, sleeve and yoke separate until then.
  mesh.geometry=fine?.body||(range>(low?17:g.tourVR?34:56)?far:near)
  mesh.castShadow=!fine&&range<(low?37:105)
  if(fine&&!proxy)fittings(fine)
  if(proxy)proxy.visible=visor.visible=!!fine
  const step=range>150?Math.floor(time*8):time
  if(step===last&&range>150)return
  last=step
  mesh.position.set(x,y,z)
  mesh.rotation.z=yaw-PI/2
  const k=PI*metres/pace.length,weight=speed/pace.speed
  const feet=[bootAt(person,-1),bootAt(person,1)]
  const hip=hipHeight+hipOffset(person,feet)
  const lean=(suitFit.lean+weight*3)*rad
  joints.pelvis.quaternion.identity()
  joints.pelvis.position.z=hip
  joints.hut.quaternion.copy(pitch(-lean))
  // The pressure helmet turns at the collar, below the eye.
  const look=carrying?.08+.072*sin(.84*time+side):.21+.26*smooth(sin(.49*time+side))
  const glance=sin(.68*time+2*side)
  joints.helmet.rotation.set(look,0,carrying?.19*glance:-.75+.12*glance,'ZXY')
  joints.helmet.position.copy(pivot).applyQuaternion(joints.helmet.quaternion).add(neck)
  for(const s of sides){
   const i=s>0?1:0,phase=s*side,{forward,ground,level,x:px,y:py}=feet[i]
   const toe=futureGround(px+.18*cos(yaw),py+.18*sin(yaw))
   // Each planted sole sees its own crossfall. Sampling between the
   // two ankles instead would rotate that sole while its mate swings.
   const dx=.5*track*sin(yaw),dy=-.5*track*cos(yaw)
   const grade=atan2(futureGround(px-dx,py-dy)-futureGround(px+dx,py+dy),track)
   // Solve in the plane through the hip and the planted ankle.
   // Undo its tilt at the boot before matching the terrain slope.
   const height=hip-ankleHeight-(ground-z)-level
   const tilt=atan2(s*offsetToBoot,height),drop=hypot(height,offsetToBoot)
   const reach=min(thighLength+shinLength,hypot(drop,forward))
   const bend=acos((reach*reach-thighLength**2-shinLength**2)/(2*thighLength*shinLength))
   const thigh=atan2(forward,drop)+atan2(shinLength*sin(bend),thighLength+shinLength*cos(bend))
   joints['thigh'+s].quaternion.copy(spread(-tilt)).multiply(pitch(thigh))
   joints['knee'+s].quaternion.copy(pitch(-bend*.5))
   joints['shin'+s].quaternion.copy(pitch(-bend))
   const boot=joints['boot'+s].quaternion
   boot.copy(pitch(bend-thigh)).multiply(spread(tilt)).multiply(pitch(atan2(toe-ground,.18)))
   if(grade)boot.multiply(spread(grade))

   const loaded=carrying&&s===hand
   const wave=!carrying&&s===side?smooth(1.63*sin(.79*time+side)+.31):0
   const swing=phase*sin(k)
   // Signal at shoulder height (8 + 82 = 90 degrees), keeping the
   // forearm's absolute pitch. The glove clears the chest and visor.
   const arm=(loaded?2+3*swing:8+weight*21*swing+82*wave)*rad
   const elbow=(loaded?15:26+37*wave)*rad
   // Clear the bent knee with the case and the thigh on the backswing.
   const out=(loaded?29:19+14*wave+6*weight*max(0,-swing))*rad
   joints['arm'+s].quaternion.copy(ports[i]).multiply(pitch(arm+lean)).multiply(spread(-s*out))
   joints['elbow'+s].quaternion.copy(pitch(.5*elbow))
   joints['forearm'+s].quaternion.copy(pitch(elbow)).multiply(spread(s*((loaded?20:22)*rad+wave*.36*sin(time*4))))
   if(loaded){
    const attitude=pitch(arm).multiply(spread(-s*out)).multiply(joints['forearm'+s].quaternion)
    joints['hand'+s].quaternion.copy(attitude.invert())
   }
  }
 }
 return {mesh,pose,fittings}
}

export function crew(plan,kit,install){
 const root=new T.Group(),suit=suitModel({far:true,person:3}),links=suit.userData.links
 soilSuit(suit,.25)
 const {geometry,material}=suit.children[0]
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
   team[i].pose(p,t+signalOffset,range*lod,g,fine)
  }
 }
 // Submit the real fitted parts to the program queue even when no
 // pedestrian is yet within 15 m. The range test still owns visibility.
 return {root,update,programs:()=>full?team[0].fittings(full):[]}
}
