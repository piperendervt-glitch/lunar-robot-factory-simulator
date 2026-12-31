// The inspection teams share one indexed standing cut. Keep the
// soles on their marks, even as the weight shifts between them.
import * as T from 'three'
import {indexedSkin} from './future-crew.mjs'
import {fixtureLight} from './future-visor.mjs'

const {sin,floor,abs,sqrt,max}=Math
const names=['feet','pelvis','hut','helmet','arm-1','elbow-1','forearm-1','arm1','elbow1','forearm1',
 'thigh-1','knee-1','shin-1','thigh1','knee1','shin1']
const parent=[-1,0,1,2,2,4,4,2,7,7,1,10,10,1,13,13]
const blend=T.MathUtils.smoothstep
export function inspectors(suit){
 const {geometry:g,material}=suit.children[0],{links}=suit.userData
 // Preserve the outdoor optical program of the stationary cut.
 fixtureLight(suit.children[0])
 const point=name=>new T.Vector3().setFromMatrixPosition(links.find(l=>l.name===name).matrix)
 const points=names.map((name,i)=>i?point(name):new T.Vector3())
 // The helmet turns on its ring, 148 mm below the eye frame.
 points[3].addScaledVector(new T.Vector3(0,0,-1).transformDirection(links[1].matrix),.148)
 const p=g.attributes.position
 const index=new T.Uint8BufferAttribute(new Uint8Array(p.count*4),4)
 const weight=new T.Uint8BufferAttribute(new Uint8Array(p.count*4),4,true)
 for(const {name,first,end} of links){
  const side=name.endsWith('-1')?-1:1
  const sleeve=/^(arm|elbow|forearm)/.test(name),leg=/^(thigh|knee|shin)/.test(name)
  const hinge=(side<0?5:8)+(leg?6:0)
  const joint=name==='helmet'?3:/^hand/.test(name)?hinge+1:
   name==='pelvis'?1:/^boot/.test(name)?0:2
  for(let i=first;i<end;i++){
   if(sleeve||leg){
    const h=p.getZ(i)-points[hinge].z,f=blend(abs(h),0,leg?.118:.104)
    index.setXY(i,hinge,h>0?hinge-1:hinge+1)
    weight.setXY(i,1-f,f)
   }else{
    index.setX(i,joint)
    weight.setX(i,1)
   }
  }
 }
 indexedSkin(g.setAttribute('skinIndex',index).setAttribute('skinWeight',weight))
 return id=>{
  const mesh=new T.SkinnedMesh(g,material)
  mesh.name='EVA'
  mesh.castShadow=mesh.receiveShadow=true
  mesh.boundingSphere=new T.Sphere(new T.Vector3(0,0,.91),1.14)
  const bones=[]
  for(const [i,name] of names.entries()){
   const bone=new T.Bone(),j=parent[i]
   bone.name=name
   bone.position.copy(points[i])
   if(j>=0)bone.position.sub(points[j])
   if(j>=0)bones[j].add(bone)
   bones.push(bone)
  }
  // Keep the skeleton local even when surveying an entire building.
  bones[0].updateMatrixWorld()
  mesh.bindMode=T.DetachedBindMode
  mesh.bind(new T.Skeleton(bones),new T.Matrix4())
  const left=legSolver(bones,points,10,point('boot-1'))
  const right=legSolver(bones,points,13,point('boot1'))
  const shift=new T.Vector3()
  let last
  mesh.userData.inspect=t=>{
   if(t===last)return
   last=t
   inspect(bones,id,t,shift)
   bones[1].position.addVectors(points[1],shift)
   left(shift)
   right(shift)
   bones[0].updateMatrixWorld()
  }
  return mesh
 }
}

// Intersect the two spheres centred at the loaded hip and the fixed
// ankle. Keep the bend in the original plane of each turned-out boot.
// All 16 joints fit in one 8x8 palette. No per-frame rig allocation.
function legSolver(bones,points,i,ankle){
 const hip=points[i],knee=points[i+1],thigh=knee.clone().sub(hip),shin=ankle.clone().sub(knee)
 const a=thigh.lengthSq(),b=shin.lengthSq(),line=ankle.clone().sub(hip)
 const pole=thigh.clone().addScaledVector(line,-thigh.dot(line)/line.lengthSq()).normalize()
 const reach=new T.Vector3(),upper=new T.Vector3(),lower=new T.Vector3()
 thigh.normalize()
 shin.normalize()
 return shift=>{
  const d=reach.subVectors(line,shift).lengthSq(),f=(d+a-b)/(2*d)
  upper.copy(pole).addScaledVector(reach,-pole.dot(reach)/d).setLength(sqrt(max(0,a-d*f*f)))
   .addScaledVector(reach,f)
  lower.subVectors(reach,upper)
  const q=bones[i].quaternion.setFromUnitVectors(thigh,upper.normalize())
  const bend=bones[i+2].quaternion.setFromUnitVectors(shin,lower.normalize())
  const pad=bones[i+1].quaternion
  bend.premultiply(pad.copy(q).invert())
  pad.identity().slerp(bend,.5)
 }
}

// The two lines of sight converge on the dispatch lane, travelling
// crane or door. The keeper checks the lower service panel alone.
const turn=[1,-1,-1,1,1,-1,-1]
const interval=[7.8,8.6,7.4,8.1]
const cue=(u,end,rise)=>blend(u,0,rise)*blend(end-u,0,1.43)
function inspect(bones,id,t,shift){
 const station=floor(id/2),period=interval[station],clock=t+station*2.81
 const beat=floor(clock/period),time=clock-period*beat
 // Change speaker, hand and duration only at zero influence. Seeking
 // directly to an exposure yields the same response as continuous play.
 const reply=id!==6&&((beat+id)&1)!==0
 const timing=sin(1.82*beat+id),u=time-(reply?1.82:.44)-.35*timing
 const hold=(reply?3.89:5.07)+.36*sin(beat*2.41+id)
 const glance=cue(u,hold,.89),follow=cue(u-.24,hold,1.28),raise=cue(u-.5,hold,1.52)
 const cuff=sin(beat*2.04+id*3.34+.51)>(station===3?-.48:.18)
 const side=cuff&&timing<0?turn[id]:-turn[id]
 const phase=t*(1+.013*id)+id*2.19,breath=sin(phase*1.53)
 const rock=.72*sin(.73*phase)+.28*sin(1.19*phase+1)
 const scan=.65*sin(1.04*phase)+.35*sin(1.82*phase-1)
 const nod=reply?glance*sin(4.91*u):0
 const pitch=cuff?-.092:station===1?.099:station===3?-.07:.025
 shift.set(.024*rock+.013*side*follow,.005*breath+.009*follow,
  -.005-.003*rock*rock-.005*follow+.0015*breath)
 bones[2].rotation.set(.018*breath+pitch*follow,.029*rock+.037*side*follow,
  .062*scan-.175*side*follow,'ZXY')
 bones[3].rotation.set(.02*breath+.8*pitch*glance+.024*nod,-.016*rock,
  .058*scan-.088*side*glance,'ZXY')
 for(let s=-1;s<=1;s+=2){
  const i=s<0?4:7,action=s===side?raise:0
  const roll=sin(phase*1.28+s),sweep=sin(u*2.73+id)
  const lift=action*(cuff?1:reply?.68:.86)
  const elbow=.175+.079*roll+lift*(.99+.061*sweep)
  // Keep the first boarder's left elbow inboard of the handrail.
  const spread=cuff?.032:id===4&&s<0?.097:.37+.068*sweep
  bones[i].rotation.set(-.058+.041*roll-.207*lift,
   -s*(.069+.037*roll+action*spread),.032*scan,'ZXY')
  const fore=bones[i+2]
  fore.rotation.set(elbow,-s*.052*roll,s*action*(cuff?.37:.14+.19*sweep),'ZXY')
  bones[i+1].quaternion.identity().slerp(fore.quaternion,.5)
 }
}
