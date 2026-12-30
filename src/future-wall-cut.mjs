import {Box3,Frustum,Matrix4,Object3D,Sphere,Vector3} from 'three'
import {envelope,serviceCourt} from './future-terraces.mjs'

// Match the solid boxes of industrial() in future-retaining. A loading
// bay, the lower garages, galleries, cribbing and the open assembly shed
// are NOT occluders. At a recessed service court take just the solid
// backing, over the whole height, and keep clear of its four reveals.
export function wallBoxes(rows){
 const boxes=[]
 for(const row of rows){
  if(row.tier===1||row.hangar)continue
  const q=envelope(row),d=serviceCourt(q)?.depth||0
  const {x,y,z,width:w,length:l,height:h}=q
  // Keep 20 cm inside the actual wall at the silhouette and end planes.
  boxes.push([x-w/2+.2,y-l/2+d+.2,z+.2,x+w/2-.2,y+l/2-.2,z+h-.2])
 }
 return boxes
}

// Shadow of a solid axis-aligned box as seen by one eye. For a ray to
// reach the box before its endpoint, the three intervals of ray times
// inside the coordinate slabs must intersect each other and [0,1].
// Each pair gives the two tangents to a rectangle. Near faces bound
// time at the endpoint. Retain anything touching an edge or crossing it.
export function wallCone(){
 const planes=new Float64Array(9*4),lo=new Float64Array(3),hi=new Float64Array(3)
 let n=0
 function plane(i,a,j,b,offset){
  const scale=1/Math.sqrt(a*a+b*b)
  planes[n]=planes[n+1]=planes[n+2]=0
  planes[n+i]=a*scale
  planes[n+j]=b*scale
  planes[n+3]=offset*scale
  n+=4
 }
 function outside(i){return lo[i]>0||hi[i]<0}
 function edges(i,j){
  if(!outside(i)){
   if(outside(j))edges(j,i)
   return
  }
  const s=lo[i]>0?1:-1
  const near=s>0?lo[i]:-hi[i],far=s>0?hi[i]:-lo[i]
  plane(i,-s*lo[j],j,lo[j]<0?near:far,0)
  plane(i,s*hi[j],j,hi[j]>0?-near:-far,0)
 }
 function project(box,eye,camera){
  n=0
  // If the camera clips this wall, a ray through the omitted part
  // would be unsafe. Use the actual view matrix, not the car heading.
  const m=camera.matrixWorldInverse.elements
  let depth=0
  for(let i=0;i<3;i++){
   lo[i]=box[i]-eye[12+i]
   hi[i]=box[3+i]-eye[12+i]
   const d=-m[4*i+2]
   depth+=d*(d<0?hi[i]:lo[i])
  }
  if(depth<=camera.near+.5)return false
  for(let i=0;i<3;i++)if(outside(i)){
   const s=lo[i]>0?1:-1
   const near=s>0?lo[i]:-hi[i]
   plane(i,s,(i+1)%3,0,near)
  }
  if(!n)return false
  edges(0,1)
  edges(1,2)
  edges(2,0)
  return true
 }
 function covers(x,y,z,r){
  for(let i=0;i<n;i+=4)
   if(planes[i]*x+planes[i+1]*y+planes[i+2]*z<=r+planes[i+3])return false
  return n>0
 }
 return {project,covers}
}

// Treat the other cars, including the seated crew, as single hulls.
// A car fits in 4.4 by 2.64 by 2.62 m about its ground reference.
// Eight metres leaves room for the suspension and even an extended
// rider. Only pieces actually attached when the car is built share it.
export function fleetHulls(fleet){
 for(const car of fleet.children){
  const hull={pose:car.matrixWorld,pass:-1,covered:false}
  car.traverse(o=>{if(o.isMesh)o.userData.fleetHull=hull})
 }
}

// Three has projected this eye, including the very latest headset pose.
// Compact only its opaque draw list. Neither the graph nor the shadow
// lists are altered. Both pupils start with a fresh unrestricted list.
export function wallCut(rows){
 const boxes=wallBoxes(rows),cones=boxes.map(wallCone),sphere=new Sphere()
 const bounds=boxes.map(b=>new Box3(new Vector3().fromArray(b),new Vector3().fromArray(b,3)))
 const clip=new Matrix4(),volume=new Frustum()
 let count=0,eye,pass=0
 function visible(o){
  const bounds=o.isInstancedMesh?o:o.geometry
  if(!bounds.boundingSphere)return true
  sphere.copy(bounds.boundingSphere).applyMatrix4(o.matrixWorld)
  const x=sphere.center.x-eye[12],y=sphere.center.y-eye[13],z=sphere.center.z-eye[14]
  for(let i=0;i<count;i++)if(cones[i].covers(x,y,z,sphere.radius+.05))return false
  return true
 }
 return (list,camera)=>{
  pass++
  eye=camera.matrixWorld.elements
  volume.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  count=0
  // Cabin-only and warm-up passes need not contain the industrial wall.
  if(list.some(({object,material:m})=>object.name==='retaining-walls'&&m.visible&&m.depthWrite&&m.depthTest&&
     m.colorWrite&&!m.wireframe&&!m.alphaTest&&!m.alphaHash&&!m.transparent&&!m.clippingPlanes?.length)){
   for(let i=0;i<boxes.length;i++)
    if(volume.intersectsBox(bounds[i])&&cones[count].project(boxes[i],eye,camera))count++
  }
  let keep=0
  for(let i=0;i<list.length;i++){
   const item=list[i],{object:o,material:m}=item
   const hull=o.userData.fleetHull
   if(count&&hull){
    if(hull.pass!==pass){
     hull.pass=pass
     const m=hull.pose.elements
     hull.covered=false
     for(let j=0;j<count;j++)if(cones[j].covers(m[12]-eye[12],m[13]-eye[13],m[14]-eye[14],8)){
      hull.covered=true
      break
     }
    }
    if(hull.covered)continue
   }
   if(o.userData.signInRow?.())continue
   if(o.userData.signVisible){
    if(!o.userData.signVisible(volume,visible))continue
   }else if(o.userData.diggerVisible){
    if(!o.userData.diggerVisible(volume,visible))continue
   }else if(count&&o.isMesh&&!o.isBatchedMesh&&!o.isSkinnedMesh&&o.frustumCulled&&m.isMeshStandardMaterial&&
      !o.morphTargetInfluences&&!m.displacementMap&&o.onBeforeRender===Object3D.prototype.onBeforeRender&&
      m.depthTest&&o.geometry.attributes.position&&!o.geometry.isInstancedBufferGeometry&&
      !o.geometry.attributes.disturbed&&!o.geometry.attributes.bed&&!o.geometry.attributes.bladeST&&
      !o.geometry.attributes.skinIndex&&!visible(o))continue
   list[keep++]=item
  }
  list.length=keep
 }
}
