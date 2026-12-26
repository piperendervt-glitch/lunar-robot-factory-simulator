// Check the posed garment rather than the pattern alone. Creases made
// only by darkening the cloth or its normal map cannot pass these tests.
import assert from 'node:assert/strict'
import {Vector3} from 'three'
import {cloth} from '../src/suit-cloth-data.mjs'
import {suitModel} from '../src/suit-model.mjs'

const zones={
 hut:[.274,.341],upper:[-.184,-.01],fore:[-.167,-.061],
 thigh:[-.25,-.085],shin:[-.268,-.135]
}
for(const fallen of [false,true]){
 const root=suitModel({fallen})
 const {position,normal,surf}=root.children[0].geometry.attributes
 const links=Object.fromEntries(root.userData.links.map(l=>[l.name,l]))
 for(const [name,[low,high]] of Object.entries(zones)){
  for(const side of name==='hut'?[0]:[-1,1]){
   const link=({upper:'arm',fore:'forearm'}[name]??name)+(side||'')
   const {matrix,first}=links[link],inverse=matrix.clone().invert()
   const [native,m]=cloth[name+side+Number(fallen)]
   const n=!fallen&&(name==='thigh'||name==='shin')?48:native
   const heights=[],slopes=[]
   for(let i=Math.round(.17*n);i<=Math.round(.33*n);i++){
    // Compare the facing to a chord across six courses. Project
    // radially to exclude the changing pitch of the joint itself.
    const angle=2*Math.PI*i/n
    const radial=new Vector3(Math.cos(angle),Math.sin(angle),0)
    const index=j=>first+6*(i+n*j)
    const point=j=>new Vector3().fromBufferAttribute(position,index(j)).applyMatrix4(inverse)
    for(let j=3;j<m-3;j++){
     const b=point(j)
     if(b.z<low||b.z>high||name==='hut'&&Math.abs(b.x)>.11)continue
     const a=point(j-3),c=point(j+3)
     assert.ok(c.z>b.z&&b.z>a.z,link+' folded through itself')
     heights.push(b.sub(a.lerp(c,(b.z-a.z)/(c.z-a.z))).dot(radial))
     slopes.push(new Vector3().fromBufferAttribute(normal,index(j)).transformDirection(inverse).z)
    }
   }
   assert.ok(heights.length>65,link+' insufficient cloth samples')
   // Require both proud and recessed courses across a substantial
   // fraction of the cut. Single spikes must not count as broad folds.
   const tenth=Math.floor(heights.length*.1)
   heights.sort((a,b)=>a-b)
   slopes.sort((a,b)=>a-b)
   assert.ok(heights[tenth]<-.006&&heights.at(-1-tenth)>.006,link+' missing relief')
   assert.ok(slopes.at(-1-tenth)-slopes[tenth]>.55,link+' flat normals')
  }
 }
 if(fallen)continue // The kneeling facing compresses against the floor.
 for(const side of [-1,1]){
  const {matrix,first,end}=links['knee'+side],inverse=matrix.clone().invert()
  let base=first
  while(base<end&&surf.getY(base)>.9)base++
  const point=i=>new Vector3().fromBufferAttribute(position,i).applyMatrix4(inverse)
  // Cross the centre and both sides of the pad. Count actual backwards
  // steps in height where canvas at least 4 mm deep hangs over itself.
  const columns=32
  for(const column of [12,16,20]){
   const lips=[]
   for(let i=base+6*column;i<end&&surf.getY(i)<.9;i+=6*columns){
    const a=point(i),b=point(i+5)
    if(b.y-a.y>.004&&b.z<a.z)lips.push(a.z)
   }
   assert.equal(lips.length,4,'overlapping knee pleats')
   for(let j=1;j<lips.length;j++){
    const spacing=lips[j]-lips[j-1]
    assert.ok(spacing>.022&&spacing<.04,'knee pleat spacing')
   }
  }
 }
}
console.log('PASS fabric relief, slopes and four overlapping knee pleats')
