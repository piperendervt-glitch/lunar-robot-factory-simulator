import {Box3,Frustum,Matrix4,Vector3} from 'three'

// The room mesh packs beds in planting order. A run may include many
// cultivars and the end of one tray may share a run with the next one.
// Decode the actual unsigned-short positions, including every corner.
// Keep the original index, UVs and triangle order for both pupils.
export function domeRanges(g,uniforms){
 const index=g.index,pos=g.attributes.position
 if(!index||!pos||!uniforms.lo||!uniforms.size)return
 const origin=uniforms.lo.value.clone(),size=uniforms.size.value
 const stride=768*3,pt=new Vector3()
 const parts=g.groups.map(group=>{
  const boxes=[],end=group.start+group.count
  for(let first=group.start;first<end;first+=stride){
   const box=new Box3()
   for(let j=first;j<Math.min(first+stride,end);j++)
    box.expandByPoint(pt.fromBufferAttribute(pos,index.getX(j)))
   box.min.multiplyScalar(size).add(origin)
   box.max.multiplyScalar(size).add(origin)
   boxes.push(box.expandByScalar(.01))
  }
  return {group,boxes,end}
 })
 const clip=new Matrix4(),volume=new Frustum()
 return (list,camera,o)=>{
  if(o.geometry!==g||g.index!==index||g.attributes.position!==pos||uniforms.flex?.value||
     size!==uniforms.size.value||!origin.equals(uniforms.lo.value))return
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(o.matrixWorld)
  volume.setFromProjectionMatrix(clip)
  for(let i=list.length-1;i>=0;i--){
   const item=list[i]
   if(item.object!==o)continue
   const part=parts.find(p=>p.group===item.group)
   if(!part)continue
   const {group,boxes,end}=part
   let first=-1,last=-1
   const emit=()=>{
    const start=group.start+first*stride
    const count=Math.min(end,group.start+(last+1)*stride)-start
    if(count===group.count)return
    list.splice(i+1,0,{...item,group:{start,count,materialIndex:group.materialIndex}})
   }
   // Walk backwards so each insert preserves the source order. Bridge
   // short gaps to limit driver work for objects that straddle an aisle.
   for(let j=boxes.length-1;j>=0;j--){
    if(!volume.intersectsBox(boxes[j]))continue
    if(last<0)last=j
    else if(first-j>8){emit();last=j}
    first=j
   }
   if(first===0&&last===boxes.length-1)continue
   if(first>=0)emit()
   list.splice(i,1)
  }
 }
}
