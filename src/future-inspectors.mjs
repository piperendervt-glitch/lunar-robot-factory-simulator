// Stationary staff share one indexed standing cut, with the boots
// fixed to their original marks. Hinge only the pieces seen moving
// at the inspection stations. No new draw for a hand or helmet.
import * as T from 'three'
import {indexedSkin} from './future-crew.mjs'
import {fixtureLight} from './future-visor.mjs'

const {sin,floor,abs}=Math
const names=['pelvis','hut','helmet','arm-1','elbow-1','forearm-1','arm1','elbow1','forearm1']
const parent=[-1,0,1,1,3,3,1,6,6]
const blend=T.MathUtils.smoothstep
export function inspectors(suit){
 const {geometry:g,material}=suit.children[0],{links}=suit.userData
 // Preserve the outdoor optical program of the stationary cut.
 fixtureLight(suit.children[0])
 const points=names.map(name=>new T.Vector3().setFromMatrixPosition(links.find(l=>l.name===name).matrix))
 // The helmet turns on its ring, 148 mm below the eye frame.
 points[2].addScaledVector(new T.Vector3(0,0,-1).transformDirection(links[1].matrix),.148)
 const p=g.attributes.position
 const index=new T.Uint8BufferAttribute(new Uint8Array(p.count*4),4)
 const weight=new T.Uint8BufferAttribute(new Uint8Array(p.count*4),4,true)
 for(const {name,first,end} of links){
  const side=name.endsWith('-1')?-1:1
  const sleeve=/^(arm|elbow|forearm)/.test(name),elbow=side<0?4:7
  const joint=name==='helmet'?2:/^hand/.test(name)?elbow+1:
   /^(pelvis|thigh|knee|shin|boot)/.test(name)?0:1
  for(let i=first;i<end;i++){
   if(sleeve){
    const h=p.getZ(i)-points[elbow].z,f=blend(abs(h),0,.104)
    index.setXY(i,elbow,h>0?elbow-1:elbow+1)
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
  mesh.userData.inspect=t=>{
   inspect(bones,id,t)
   bones[0].updateMatrixWorld()
  }
  return mesh
 }
}

// One operator checks a cuff, the colleague responds a few seconds
// later. Alternate hands and vary the pause between the two actions.
// Each shift starts and ends at rest, independently of seeking.
function inspect(bones,id,t){
 const station=floor(id/2),offset=t+station*7.3,shift=floor(offset/22)
 const beat=offset-22*shift,timing=sin(shift*1.61+station)
 const answer=(shift+id)%2!==0&&id!==6
 const u=beat-3-1.9*timing-(answer?5.2+.7*timing:0)
 const hold=(answer?3.6:5.8)+.8*sin(.78*shift+id)
 const cue=delay=>blend(u-delay,0,1.25)*blend(hold+delay-u,0,1.38)
 const raise=cue(.33),watch=cue(0),side=sin(1.8*shift+id)>0?1:-1
 const rest=sin(.35*t+id)+.4*sin(.72*t-id)
 bones[1].rotation.set(-.082*watch,.039*rest,.023*rest-.036*side*watch,'ZXY')
 bones[2].rotation.set(.029*rest-(answer?.068:.112)*watch,0,.054*sin(.51*t+id)-.068*side*watch,'ZXY')
 for(const s of [-1,1]){
  const i=s<0?3:6,action=s===side?raise:0
  const elbow=action*(answer?.31:1.08)
  bones[i].rotation.x=s*.024*rest+action*(answer?.065:-.27)
  bones[i+1].rotation.x=.5*elbow
  bones[i+2].rotation.x=elbow
 }
}
