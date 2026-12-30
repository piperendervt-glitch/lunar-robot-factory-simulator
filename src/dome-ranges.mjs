import {Box3,Frustum,Matrix4,Vector3} from 'three'

// The room mesh packs beds in planting order. A run may include many
// cultivars and the end of one tray may share a run with the next one.
// Decode the actual unsigned-short positions, including every corner.
// Keep the original index, UVs and triangle order for both pupils.
export function domeRanges(g,uniforms){
 const index=g.index,pos=g.attributes.position
 if(!index||!pos||!uniforms.lo||!uniforms.size)return
 const origin=uniforms.lo.value.clone(),size=uniforms.size.value
 const stride=96*3,span=8,pt=new Vector3()
 const parts=new Map()
 for(const group of g.groups){
  const boxes=[],beds=[],end=group.start+group.count
  for(let first=group.start;first<end;first+=stride){
   const box=new Box3()
   for(let j=first;j<Math.min(first+stride,end);j++)
    box.expandByPoint(pt.fromBufferAttribute(pos,index.getX(j)))
   box.min.multiplyScalar(size).add(origin)
   box.max.multiplyScalar(size).add(origin)
   boxes.push(box.expandByScalar(.01))
   if((boxes.length-1)%span===0)beds.push(new Box3())
   beds.at(-1).union(box)
  }
  parts.set(group,{group,boxes,beds,end})
 }
 const clip=new Matrix4(),volume=new Frustum()
 const draws=[]
 return (list,camera,o)=>{
  if(o.geometry!==g||g.index!==index||g.attributes.position!==pos||uniforms.flex?.value||
     size!==uniforms.size.value||!origin.equals(uniforms.lo.value))return
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(o.matrixWorld)
  volume.setFromProjectionMatrix(clip)
  for(let i=list.length-1;i>=0;i--){
   const item=list[i]
   if(item.object!==o)continue
   const part=parts.get(item.group)
   if(!part)continue
   const {group,boxes,beds,end}=part
   draws.length=0
   let first=-1,last=-1
   const emit=()=>{
    const start=group.start+first*stride
    const count=Math.min(end,group.start+(last+1)*stride)-start
    draws.push({...item,group:{start,count,materialIndex:group.materialIndex}})
   }
   // Reject entire beds first. Refine only the edges of an accepted
   // run; a tray boundary spanning an aisle can hide an entire gap.
   // Bridge up to ten bed widths to avoid separate calls per tray.
   for(let j=0;j<beds.length;j++){
    if(!volume.intersectsBox(beds[j]))continue
    let lo=j*span,hi=Math.min(lo+span,boxes.length)-1
    while(lo<=hi&&!volume.intersectsBox(boxes[lo]))lo++
    if(lo>hi)continue
    while(hi>lo&&!volume.intersectsBox(boxes[hi]))hi--
    if(first<0)first=lo
    else if(lo-last>span*10){emit();first=lo}
    last=hi
   }
   if(!draws.length&&first===0&&last===boxes.length-1)continue
   if(first>=0)emit()
   list.splice(i,1,...draws)
  }
  draws.length=0
 }
}
