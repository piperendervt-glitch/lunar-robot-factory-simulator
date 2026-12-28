// What the visitor wears and takes hold of. The body is seen from inside
// the helmet only. The grip on the tender is lit from within its sleeve.
import * as T from 'three'
import {suitModel,soilSuit} from './suit-model.mjs'
import {suitRig} from './suit-rig.mjs'
import {tapes} from './suit-material.mjs'
import {SENSOR} from './exposure.mjs'
import {handles} from './trial.mjs'

export function ownSuit(person=1){
 const root=suitModel({far:true,tape:tapes[(person-1)%tapes.length],firstPerson:true,visor:true,person,head:true})
 root.name='wearer'
 soilSuit(root,.12)
 const rig=suitRig(root,{firstPerson:true})
 root.visible=false
 return {root,wear(body){
  root.visible=!!body
  if(!body)return
  body.display=rig.pose(body.pose,body).display
  body.caster=root.children[0]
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
