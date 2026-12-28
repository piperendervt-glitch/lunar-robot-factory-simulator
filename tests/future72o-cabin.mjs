import assert from 'node:assert/strict'
import {Box3,DoubleSide,Mesh,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {pack} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {car,carSpec} from '../src/future-car.mjs'
import {coverCentres} from '../src/future-cabin.mjs'

const near=(v,expected,eps=1e-6)=>assert.ok(Math.abs(v-expected)<eps,v+' vs '+expected)
const {root}=car(carSpec,{mesh:fn=>new Mesh(withDetail(()=>pack(fn)),new MeshBasicMaterial({side:DoubleSide}))})
root.updateMatrixWorld(true)
const size=new Box3().setFromObject(root,true).getSize(new Vector3())
near(size.x,4.4)
near(size.y,2.64)
near(size.z,2.62,.001)

const frame=root.children.find(o=>o.isMesh)
const {position,color,finish,surf}=frame.geometry.attributes
const pigments={25:[138,148,157],26:[115,118,116]}
const counts={25:0,26:0}
for(let i=0;i<position.count;i++){
 const id=finish.getX(i)&31
 if(!pigments[id])continue
 counts[id]++
 assert.equal(id,finish.getX(i-i%3)&31)
 for(const [j,byte] of pigments[id].entries())near(color.getComponent(i,j),(byte/255)**2.17)
 near(surf.getZ(i),0)
}
assert.ok(counts[25]>0&&counts[26]>0)

// Probe the actual geometry, from the rear, at the cover plane, gasket,
// edge of the surrounding aluminium, socket and first letter of each word.
function surface(y,z,x=.98){
 const ray=new Raycaster(new Vector3(x,y,z),new Vector3(1,0,0))
 const hit=ray.intersectObject(frame)[0]
 assert.ok(hit)
 return [hit.point.x,finish.getX(hit.face.a)&31]
}
assert.deepEqual(coverCentres.map(([,word])=>word),['DC','AUX'])
for(const [y,word] of coverCentres){
 const [panel,id]=surface(y,1.023)
 near(panel,1.1285)
 assert.equal(id,25)
 // 338 - 332 = 6 mm across the two gasket edges.
 near(surface(y+.16,1.023)[0],panel)
 near(surface(y+.165,1.023)[0],panel+.00215)
 near(surface(y+.167,1.023)[0],1.135)
 near(surface(y+.17,1.023)[0],1.1385)
 for(const a of [-1,1])for(const b of [-1,1]){
  const [socket,kind]=surface(y+.145*a,1.023+.117*b)
  const [head]=surface(y+.145*a+.005,1.023+.117*b)
  near(panel-head,.007)
  near(socket-head,.002)
  assert.equal(kind,7)
 }
 const start=y+(word.length-1)*.022+.0129
 const [ink,code]=surface(start,1.102)
 near(panel-ink,.003)
 assert.equal(code,6)
 // Straight strokes span 4 x 8.6 + 7.6 = 42 mm. At 2.5 m normal
 // incidence, 1080 px and a 60 degree field, this subtends 15.71 px.
 const bounds=new Box3(),point=new Vector3()
 for(let i=0;i<position.count;i++){
  if((finish.getX(i)&31)!==6)continue
  point.fromBufferAttribute(position,i)
  if(Math.abs(point.x-ink)<1e-5&&Math.abs(point.y-y)<.09)bounds.expandByPoint(point)
 }
 const height=bounds.max.z-bounds.min.z
 // Diagonal stroke ends protrude slightly beyond the straight ones.
 near(height,.042,.0032)
 near(height*540/Math.tan(Math.PI/6)/2.5,15.71,1.21)
}

// Three 14 mm sheaths on 18 mm centres leave two 4 mm clearances.
for(const y of [-.005,.013,.031]){
 const [lead]=surface(y,1.01)
 near(lead,1.0897,.0015)
}
for(const y of [.004,.022])near(surface(y,1.01)[0],1.1385)

// The front passenger's head rest is 1 m from the rear seat. The
// binding and its two rows of thread sit in front of the cushion.
const eye=new Vector3(...carSpec.seats[2])
const [face,kind]=surface(-.485,1.817,-.3)
assert.equal(kind,26)
near(face,-.1615)
const dist=eye.distanceTo(new Vector3(face,-.485,1.817))
near(dist,.98515,.001)
// The tape is centred 103 mm to port. Read back the left stem of P,
// check the pigment and ensure the tab stays between the stitched rows.
const [mark,ink]=surface(-.485+.103+.37*(.066+.0129),1.817,-.3)
near(mark,.43-.609)
assert.equal(ink,7)
near(surface(-.485+.103,1.817+.018,-.3)[0],face)
for(const d of [-1,1]){
 const z=1.817+d*.026
 const [thread]=surface(-.485,z,-.3)
 const [binding]=surface(-.48025,z,-.3)
 near(face-binding,.0015)
 near(binding-thread,.00075)
}
console.log('PASS 72o cabin pigments, gaskets, engraved screws, lettering and seams',{counts,dist})
