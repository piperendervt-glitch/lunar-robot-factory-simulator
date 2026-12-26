// The pack stores split UVs but a single closed position mesh. Weld the
// normals across each atlas seam before restoring the rendering indices.
import * as T from 'three'
const down=new T.Vector3(0,0,-1)
export function unpackRock(item,lod,bytes){
 const {vertices:v,uvVertices:u,faces:f}=lod
 if(bytes.byteLength!==lod.bytes)throw Error(lod.path)
 const a=new Uint16Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/2)
 const uv=2*v+u,idx=uv+2*u
 const source=i=>i<v?i:a[2*v+i]
 const points=new Float32Array(3*u),index=a.subarray(idx)
 if(index.length!==3*f)throw Error(lod.path)
 for(let i=0;i<u;i++){
  const j=source(i)
  if(j>=v)throw Error(lod.path)
  for(let k=0;k<3;k++)points[3*i+k]=item.minM[k]+item.spanM[k]*a[3*j+k]/65535
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.BufferAttribute(points,3))
 g.setAttribute('uv',new T.BufferAttribute(a.subarray(uv,idx),2,true))
 g.setIndex(new T.BufferAttribute(index.map(source),1))
 g.computeVertexNormals()
 const n=g.attributes.normal
 for(let i=v;i<u;i++)n.copyAt(i,n,source(i))
 g.setIndex(new T.BufferAttribute(index,1))
 return g
}

// Orient the saw cut first. All subsequent stretches are in this local
// bedding frame, so the cut stays parallel to the ground even on a grade.
// Use the same origin and scale at all three resolutions.
export function restRock(item,forms){
 const q=new T.Quaternion().setFromUnitVectors(new T.Vector3(...(item.cutNormal||[0,-1,0])),down)
 const align=new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationFromQuaternion(q))
 for(const g of forms)g.applyQuaternion(q)
 const [fine]=forms
 fine.computeBoundingBox()
 const box=fine.boundingBox,span=box.getSize(new T.Vector3()),centre=box.getCenter(new T.Vector3())
 centre.z=box.min.z+item.buryFraction*span.z
 for(const g of forms)g.translate(-centre.x,-centre.y,-centre.z)
 return {align,span,forms}
}

