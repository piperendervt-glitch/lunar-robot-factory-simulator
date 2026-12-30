import {Vector3} from 'three'
import {suitModel,soilSuit} from '../../src/suit-model.mjs'
const walk=suitModel({far:true,farForearms:false,holding:true,firstPerson:true,head:true})
const board=suitModel({driving:true,far:false,person:1})
for(const suit of [walk,board])soilSuit(suit,.12)
const link=(root,name)=>root.userData.links.find(l=>l.name===name)
const attr=root=>root.children[0].geometry.attributes
for(const key of ['hand-1','forearm-1','hand1','forearm1']){
 const [a,b]=[walk,board].map(suit=>link(suit,key))
 const [p,q]=[walk,board].map(attr)
 const [s,t]=[a,b].map(l=>l.matrix.clone().invert())
 if(a.end-a.first!==b.end-b.first)throw Error(key)
 const [v,w]=[new Vector3(),new Vector3()]
 let shape=0,rgb=0,max=0
 for(let i=0;i<a.end-a.first;i++){
  const j=a.first+i,k=b.first+i
  v.fromBufferAttribute(p.position,j).applyMatrix4(s)
  w.fromBufferAttribute(q.position,k).applyMatrix4(t)
  shape=Math.max(shape,v.distanceTo(w))
  v.fromBufferAttribute(p.color,j).multiplyScalar(p.clothLight.getX(j))
  w.fromBufferAttribute(q.color,k).multiplyScalar(q.clothLight.getX(k))
  const x=v.sub(w)
  const z=[x.x,x.y,x.z].map(Math.abs)
  max=Math.max(max,...z);rgb+=z[0]+z[1]+z[2]
 }
 console.log(key,'triangles',(a.end-a.first)/3,'max position error in metres',shape,'RGB avg',rgb/(3*(a.end-a.first)),'max',max)
}
