// What the visitor wears and takes hold of. The body is seen from inside
// the helmet only. The grip on the tender is lit from within its sleeve.
import * as T from 'three'
import {suitModel,soilSuit} from './suit-model.mjs'
import {suitRig,insideSkin} from './suit-rig.mjs'
import {tapes,walkingMaterial} from './suit-material.mjs'
import {indexedSkin} from './future-skin.mjs'
import {SENSOR} from './exposure.mjs'
import {handles} from './trial.mjs'
import {wearerPose} from './trial-neck.mjs'

// The two passes share one skeleton and one registration. Keep the exact
// old caster (including the helmet) at the end of the new colour index.
const visits=new WeakMap()
function closeSkin(options,coarse){
 const suit=suitModel({...options,farForearms:false,farBoots:false,holding:true})
 soilSuit(suit,.12)
 const g=insideSkin(suit),colour=g.index.array,n=g.attributes.position.count
 const [left,body,right]=g.userData.ranges
 const cut=g.userData.shadowStart=left+body+right
 for(const [name,a] of Object.entries(g.attributes)){
  const b=coarse.attributes[name],array=new a.array.constructor(a.array.length+b.array.length)
  array.set(a.array);array.set(b.array,a.array.length)
  g.setAttribute(name,new T.BufferAttribute(array,a.itemSize,a.normalized))
 }
 const map=indexedSkin(g).index.array
 const Index=g.attributes.position.count<65535?Uint16Array:Uint32Array
 const ids=new Index(cut+coarse.index.count)
 for(let i=0;i<cut;i++)ids[i]=map[colour[i]]
 for(let i=0;i<coarse.index.count;i++)ids[cut+i]=map[n+coarse.index.array[i]]
 return g.setIndex(new T.BufferAttribute(ids,1))
}
export function ownSuit(person=1){
 const options={far:true,tape:tapes[(person-1)%tapes.length],firstPerson:true,visor:true,person,head:true}
 const root=suitModel(options)
 root.name='wearer'
 soilSuit(root,.12)
 const rig=suitRig(root,{firstPerson:true})
 const pose=wearerPose(root,rig)
 const mesh=root.children[0],coarse=mesh.geometry,screen=mesh.material
 const anchor=rig.joints.helmet.position.clone().applyMatrix4(rig.joints.hut.matrixWorld.clone().invert())
 let close,lit
 // Only one room at a time wears this suit. Upload the alternative
 // while the entry card is visible, including in a seated start.
 root.userData.visitGeometry=session=>{
  const key=session||root
  let stock=visits.get(key)
  if(!stock)visits.set(key,stock=new Map())
  if(!stock.has(person))stock.set(person,closeSkin(options,coarse))
  close=stock.get(person)
  session?.addEventListener('end',()=>{mesh.geometry=coarse;close=null},{once:true})
  return [close]
 }
 root.visible=false
 return {root,light(xr,install){
  if(xr&&!lit){
   mesh.material=lit=walkingMaterial(screen)
   install(mesh)
  }
  mesh.material=xr?lit:screen
 },wear(body){
  root.visible=!!body
  if(!body)return
  mesh.geometry=body.headset&&close||coarse
  body.display=pose(body).display
  // Follow the actual yoke in the colour pass, including its recession
  // under the binocular aperture. The tracked eye itself does not recede.
  if(body.headset&&lit)lit.userData.head.value.copy(anchor).applyMatrix4(rig.joints.hut.matrixWorld)
   .add(screen.userData.liningOffset.value).applyMatrix4(root.matrix)
  body.caster=mesh
 }}
}
// 5 mm of frosted sleeve over the woven part of the two uprights. About
// 900 cd/m² in daylight, so it reads in the sun and does not dazzle in the
// lock. The slow swell is for the eye, the light itself lights nothing.
export function litGrips(){
 const root=new T.Group()
 root.name='lit-grips'
 const g=new T.CapsuleGeometry(.0335,.34,6,20).rotateX(Math.PI/2)
 const m=new T.MeshBasicMaterial({color:0xffffff})
 for(const [x,y,z] of handles){
  const o=new T.Mesh(g,m)
  o.position.set(x,y*1.015/1.03,z+.02)
  root.add(o)
 }
 const base=new T.Color(.30,.94,.86)
 let level=0
 return {root,update(time,wanted,indoors,dt){
  level+=((wanted?1:0)-level)*(1-Math.exp(-dt/.25))
  root.visible=level>.01
  const cd=(indoors?1500:7000)*(.72+.28*Math.sin(time*2.6))*level
  m.color.copy(base).multiplyScalar(SENSOR*cd*Math.PI/136000)
 }}
}
