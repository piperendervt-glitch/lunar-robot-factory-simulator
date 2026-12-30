import {Box3,FrontSide,Frustum,LessEqualDepth,Matrix4,Mesh,MeshBasicMaterial,Object3D,Sphere,Vector3} from 'three'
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
 // The least dot product over a box is at the corner opposite
 // the normal. All six faces must be safely inside every half-space.
 function coversBox({min,max},eye){
  for(let i=0;i<n;i+=4){
   const a=planes[i],b=planes[i+1],c=planes[i+2]
   if(a*((a<0?max:min).x-eye[12])+b*((b<0?max:min).y-eye[13])+
      c*((c<0?max:min).z-eye[14])<=planes[i+3])return false
  }
  return n>0
 }
 return {project,covers,coversBox}
}

// A single static draw spans multiple industrial terraces. Record
// bounds in site coordinates once, before entry. The stock is packed
// in triangle order, without an index or vertex displacement.
export function wallRuns(o){
 const g=o.geometry,p=g.attributes.position,m=o.material
 const stride=384*3
 if(g.index||o.isInstancedMesh||!o.matrixWorld.equals(new Matrix4())||
    !p.isBufferAttribute||p.itemSize!==3||p.normalized||p.count<8*stride)return
 const boxes=[],version=p.version
 for(let i=0;i<p.count;i+=stride){
  const box=new Box3().setFromArray(p.array.subarray(i*3,(i+stride)*3))
  boxes.push(box.expandByScalar(.05))
 }
 const pose=o.matrixWorld.clone()
 // Only the solid terrace stock uses this pass. Compile the same
 // front-face program as cropDepth before the ride starts.
 const depth=o.name==='retaining-walls'&&m.defines?.SERVICE_COURTS&&new MeshBasicMaterial({colorWrite:false})
 if(depth){
  o.userData.depthPrograms=()=>[new Mesh(g,depth)]
  m.addEventListener('dispose',()=>depth.dispose())
 }
 o.userData.wallRuns=(list,index,visible)=>{
  const begin=index
  const item=list[index]
  if(item.group||item.material!==m||o.geometry!==g||g.index||g.attributes.position!==p||
     p.version!==version||!o.matrixWorld.equals(pose)||m.displacementMap||m.wireframe||
     o.onBeforeRender!==Object3D.prototype.onBeforeRender)return
  let first=-1,end=0
  for(let i=0;i<boxes.length;i++){
   if(!visible(boxes[i]))continue
   if(first>=0)list.splice(index++,0,{...item,group:{start:first,count:end-first}})
   first=i*stride
   // A gap of 31 boxes is bridged, 32 splits the draw. Probe the
   // farthest endpoint first: if visible, everything up to it is
   // drawn regardless. Resume beyond the already tested hidden tail.
   let last=i
   while(i+1<boxes.length){
    const limit=Math.min(last+32,boxes.length-1)
    let j=limit
    while(j>i&&!visible(boxes[j]))j--
    const found=j>i
    i=limit
    if(!found)break
    last=j
   }
   end=Math.min((last+1)*stride,p.count)
  }
  if(first<0){list.splice(index,1);return}
  if(first||end<p.count)item.group={start:first,count:end-first}
  if(!depth||!m.defines.TOUR_SOFT_SUN||m.side!==FrontSide||!m.depthWrite||!m.depthTest||
     m.depthFunc!==LessEqualDepth||m.transparent||m.alphaHash||m.alphaTest||m.alphaMap||
     m.polygonOffset||m.clippingPlanes?.length||g.morphAttributes.position)return
  // The nearby greenhouse already fills depth for the whole opaque
  // list. Otherwise draw these exact ranges before shading the pipes,
  // decks and wall panels. Keep equal-depth colour ties in source order.
  for(let i=0;i<begin;i++){
   const frame=list[i].object
   if(frame.name==='pressure-rings'&&frame.renderOrder<0)return
  }
  const passes=[]
  for(let i=begin;i<=index;i++)passes.push({...list[i],material:depth})
  list.splice(begin,0,...passes)
 }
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
 function spanVisible(box){
  if(!volume.intersectsBox(box))return false
  for(let i=0;i<count;i++)if(cones[i].coversBox(box,eye))return false
  return true
 }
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
  // Work backwards so splitting or removing a range cannot affect
  // the positions of the remaining unsplit entries.
  for(let i=keep-1;i>=0;i--)list[i].object.userData.wallRuns?.(list,i,spanVisible)
 }
}
