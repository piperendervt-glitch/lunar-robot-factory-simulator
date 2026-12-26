// The long walls, aprons and pipes have bounding spheres that intersect
// both solar cameras even when the entire building misses the near one.
// Test the six planes against the actual local box before drawing depth.
import * as T from 'three'

const clip=new T.Matrix4(),volume=new T.Frustum()
export function solarBox(o){
 let clipped=false,start,count
 o.onBeforeShadow=(renderer,mesh,camera,sun,g)=>{
  const shape=mesh.isInstancedMesh?mesh:g
  if(!shape.boundingBox)shape.computeBoundingBox()
  clip.multiplyMatrices(sun.projectionMatrix,sun.matrixWorldInverse).multiply(mesh.matrixWorld)
  volume.setFromProjectionMatrix(clip)
  clipped=!volume.intersectsBox(shape.boundingBox)
  if(clipped){
   start=g.drawRange.start
   count=g.drawRange.count
   g.setDrawRange(0,0)
  }
 }
 o.onAfterShadow=(renderer,mesh,camera,sun,g)=>{
  if(clipped)g.setDrawRange(start,count)
 }
 return o
}

// The installation sites are stationary. Keep neighbouring copies in one row,
// with their original transforms. If a distance threshold cuts through
// the row, submit the pieces separately until all copies agree again.
// The caller restores each part's visibility before every update.
export function moduleRows(root,parts,animated=false){
 const rows=[]
 root.updateWorldMatrix(true,true)
 const inverse=root.matrixWorld.clone().invert()
 for(const mesh of parts){
  const origin=new T.Vector3().setFromMatrixPosition(mesh.matrixWorld)
  const pattern=mesh.geometry
  let row=rows.find(r=>r.pattern===pattern&&r.items[0].material===mesh.material&&origin.distanceToSquared(r.origin)<112**2)
  if(!row)rows.push(row={origin,pattern,items:[]})
  row.items.push(mesh)
 }
 const groups=rows.filter(row=>row.items.length>1),matrix=new T.Matrix4()
 return (matchCurrent=false)=>{
  for(const row of groups){
   const {items}=row,first=items[0],pattern=matchCurrent?first.geometry:row.pattern
   const active=items.every(o=>o.visible&&o.geometry===pattern&&o.castShadow===first.castShadow)
   if(active&&!row.batch){
    const batch=row.batch=solarBox(new T.InstancedMesh(pattern,first.material,items.length))
    batch.receiveShadow=first.receiveShadow
    if(!animated)for(let i=0;i<items.length;i++)batch.setMatrixAt(i,matrix.multiplyMatrices(inverse,items[i].matrixWorld))
    root.add(batch)
   }
   if(!row.batch)continue
   row.batch.visible=active
   if(active){
    // A whole row of shells can change resolution together. Its local
    // transforms still apply, but the projecting lips change the bounds.
    if(row.batch.geometry!==pattern){
     row.batch.geometry=pattern
     row.batch.boundingBox=row.batch.boundingSphere=null
    }
    // Bridge cranes share a structural template but move on separate
    // rails. Preserve each local transform in both depth projections.
    if(animated){
     for(let i=0;i<items.length;i++){
      const mesh=items[i]
      mesh.updateWorldMatrix(true,false)
      row.batch.setMatrixAt(i,matrix.multiplyMatrices(inverse,mesh.matrixWorld))
     }
     row.batch.instanceMatrix.needsUpdate=true
     row.batch.boundingBox=row.batch.boundingSphere=null
    }
    row.batch.castShadow=first.castShadow
    for(const o of items)o.visible=false
   }
  }
 }
}
