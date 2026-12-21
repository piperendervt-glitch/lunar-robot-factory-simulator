// node --expose-gc tests/ryugu48-metrics.mjs
import {Scene,Raycaster,Vector3,Matrix4} from 'three'
import {landscape,groundPoint} from '../src/ryugu-landscape.mjs'
const scene=new Scene(),site={lat:0,lon:0}
const now=()=>performance.now()
function memory(){
 global.gc()
 const {heapUsed,arrayBuffers}=process.memoryUsage()
 return {heapUsed,arrayBuffers}
}
function inspect(){
 const buffers=new Set()
 let faces=0,instances=0
 scene.traverseVisible(o=>{
  if(!o.isMesh)return
  const g=o.geometry
  for(const attribute of [g.index,...Object.values(g.attributes),o.instanceMatrix,o.instanceColor])
   if(attribute)buffers.add(attribute.array.buffer)
  if(o.isInstancedMesh)instances+=o.count
  const indices=g.groups.length?g.groups.reduce((n,g)=>n+g.count,0):g.index?.count??g.attributes.position?.count??0
  faces+=indices/3*(o.isInstancedMesh?o.count:1)
 })
 return {faces,instances,bytes:[...buffers].reduce((n,b)=>n+b.byteLength,0),memory:memory()}
}
const before=memory(),start=now(),land=landscape(scene),globeMs=now()-start
const globe=inspect(),localStart=now()
land.refresh(site)
const localMs=now()-localStart,local=inspect(),movement=[]
for(let i=1;i<=160;i++){
 const p={lat:.008*i,lon:.027*i}
 const t=now()
 land.refresh(p,true)
 const dt=now()-t
 movement.push({metres:groundPoint(p).distanceTo(groundPoint(site)),ms:dt})
}
function stats(times){
 times.sort((a,b)=>a-b)
 const n=times.length
 return {n,median:(times[(n-1)>>1]+times[n>>1])/2,p95:times[Math.ceil(.95*n)-1],max:times.at(-1)}
}
const samples=movement.map(s=>s.ms)
// Sample the visible mesh, including its full displacement, in the annulus
// outside the feet and inside even the smallest stones' full-size distance.
function contacts(){
 land.refresh(site)
 const meshes=land.object.children
 const patch=meshes.find(m=>m.geometry.userData.changes)
 if(!patch)return null
 const bed=patch.clone()
 bed.geometry=patch.geometry.clone()
 bed.geometry.userData={}
 bed.raycast=patch.raycast
 const {position,heightOffset}=bed.geometry.attributes
 const p=new Vector3(),m=new Matrix4(),c=new Vector3(),up=new Vector3()
 for(let i=0;i<position.count;i++){
  p.fromBufferAttribute(position,i)
  p.setLength(p.length()+heightOffset.getX(i))
  position.setXYZ(i,p.x,p.y,p.z)
 }
 const origin=groundPoint(site),ray=new Raycaster()
 let checked=0,above=0,below=0,maxGap=0
 for(const mesh of meshes){
  if(!mesh.isInstancedMesh)continue
  const vertices=mesh.geometry.attributes.position
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m)
   c.setFromMatrixPosition(m)
   const d=c.distanceTo(origin)
   if(d<2||d>3)continue
   up.copy(c).normalize()
   ray.set(p.copy(c).addScaledVector(up,3),up.negate())
   const {face,point}=ray.intersectObject(bed)[0]
   let lo=Infinity,hi=-Infinity
   for(let j=0;j<vertices.count;j++){
    const z=p.fromBufferAttribute(vertices,j).applyMatrix4(m).sub(point).dot(face.normal)
    lo=Math.min(lo,z);hi=Math.max(hi,z)
   }
   checked++
   if(lo>0)above++
   if(hi<0)below++
   maxGap=Math.max(maxGap,lo)
  }
 }
 return {checked,above,below,maxGap}
}
console.log(JSON.stringify({before,globeMs,globe,localMs,local,moving:stats(samples),
 rebuild:stats(samples.filter(s=>s>.5)),end:memory(),contacts:contacts(),movement},null,2))
