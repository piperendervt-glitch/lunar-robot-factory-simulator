import assert from 'node:assert/strict'
import * as T from 'three'
import {suitModel} from '../src/suit-model.mjs'
import {seatedRig} from '../src/future-rider-rig.mjs'

// Compare the same crown at grazing incidence, in local suit space.
// Every old boundary edge must remain and each interior edge must
// appear exactly twice, with opposite winding. Also bound the angle
// between the painted and the actual sun-facing surface at each corner.
function check(riding){
 const suit=suitModel({riding,driving:!riding})
 const link=suit.userData.links.find(l=>l.name==='plss')
 const {position:p,normal:n}=suit.children[0].geometry.attributes
 const get=i=>new T.Vector3().fromBufferAttribute(p,i)
 const local=link.matrix.clone().invert()
 let start,stop
 for(let i=link.first;i<link.end;i+=3){
  const centre=get(i+2)
  if(Math.abs(centre.x)>.000001||centre.clone().applyMatrix4(local).z<.25)continue
  let j=i+3
  while(j<link.end&&get(j+2).equals(centre))j+=3
  if(j-i>96){start=i;stop=j;break}
 }
 assert.equal(stop-start,128*3)
 const coords=i=>get(i).toArray().join(',')
 function read(){
  const vertices=new Set(),edges=new Map(),rim=[]
  let max=0
  for(let i=start;i<stop;i+=3){
   const a=get(i),b=get(i+1),c=get(i+2)
   const axis=b.sub(a).cross(c.sub(a)).normalize()
   assert.ok(axis.z>0,'reversed or collapsed crown face')
   for(let j=0;j<3;j++){
    const x=coords(i+j),y=coords(i+(j+1)%3)
    const key=x<y?x+' / '+y:y+' / '+x
    const dir=x<y?1:-1
    vertices.add(x)
    if(!edges.has(key))edges.set(key,dir)
    else{
     assert.equal(edges.get(key),-dir,'shared edge has an unmatched direction')
     edges.set(key,0)
    }
    max=Math.max(max,axis.angleTo(new T.Vector3().fromBufferAttribute(n,i+j)))
   }
  }
  for(const [edge,d] of edges)if(d)rim.push([edge,d])
  return {vertices,rim:rim.sort(),max}
 }
 const before=read()
 seatedRig(suit,riding?null:new T.Group())
 const after=read()
 assert.deepEqual(after.vertices,before.vertices)
 assert.deepEqual(after.rim,before.rim)
 assert.ok(after.max<.05,`surface error ${after.max} radians`)
 return [before.max,after.max].map(a=>+(a*180/Math.PI).toFixed(3))
}
console.log('PASS seated pack envelope, rim and maximum normal difference in degrees',check(false),check(true))
