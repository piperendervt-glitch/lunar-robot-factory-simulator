// Cosine-weighted visibility in a fixed reference pose. The sampling sphere has
// no relation to site, day or solar azimuth. R = all directions, G = ground.
import * as T from 'three'
import {rasterize} from './projection.mjs'

export function bakeVisibility(root,size=384,samples=96){
 const bounds=new T.Box3().setFromObject(root,true)
 const span=bounds.getSize(new T.Vector3()).length()*1.01
 const center=bounds.getCenter(new T.Vector3()).toArray()
 const parts=[]
 let count=0
 root.traverseVisible(o=>{
  if(!o.isMesh)return
  const {position,normal}=o.geometry.attributes
  const p=position.clone().applyMatrix4(o.matrixWorld).array
  // Sample the vertex's patch inside its face. A shaft whose end rings are
  // both inside bearings would otherwise be completely black end to end.
  // Hardware is a non-indexed triangle list. Use symmetric triangle quadrature
  // (2/3,1/6,1/6), preserving sharp edges and the original drawing positions.
  if(!o.geometry.index)for(let j=0;j<p.length;j+=9)for(let k=j;k<j+3;k++){
   const sum=(p[k]+p[k+3]+p[k+6])/6
   for(let m=k;m<=k+6;m+=3)p[m]=p[m]/2+sum
  }
  parts.push([p,normal.clone().applyNormalMatrix(new T.Matrix3().getNormalMatrix(o.matrixWorld)).array])
  count+=position.count
 })
 const denom=new Float32Array(2*count),visible=new Float32Array(2*count)
 for(let k=0;k<samples;k++){
  // Equal solid angle, golden-angle azimuth. First half sees the ground.
  const z=2*(k+.5)/samples-1,a=k*Math.PI*(3-Math.sqrt(5)),r=Math.sqrt(1-z*z),c=Math.cos(a),s=Math.sin(a)
  const normal=[r*c,r*s,z],right=[-s,c,0],up=[-c*z,-s*z,r]
  const {depth}=rasterize(root,{normal,right,up,center,span,near:0,far:span},size)
  const [nx,ny,nz]=normal,scale=size/span
  let j=0
  for(const [p,n] of parts)for(let i=0;i<p.length;i+=3,j+=2){
   const weight=n[i]*nx+n[i+1]*ny+n[i+2]*nz
   if(weight<=0)continue
   const x=p[i]-center[0],y=p[i+1]-center[1],h=p[i+2]-center[2]
   const u=Math.floor(size/2+(-s*x+c*y)*scale)
   const v=Math.floor(size/2+(z*(c*x+s*y)-r*h)*scale)
   const d=.5-(nx*x+ny*y+nz*h)/span
   denom[j]+=weight
   if(z<0)denom[j+1]+=weight
   // One pixel along the face normal covers the footprint at grazing incidence.
   if((d-depth[v*size+u])*weight*size>1)continue
   visible[j]+=weight
   if(z<0)visible[j+1]+=weight
  }
 }
 return Uint8Array.from(visible,(value,i)=>denom[i]?Math.round(255*value/denom[i]):255)
}

export function applyVisibility(meshes,bytes,closed=bytes){
 if(closed.length!==bytes.length)throw new Error('Incompatible visibility poses')
 let offset=0
 for(const mesh of meshes){
  const g=mesh.geometry,end=offset+2*g.attributes.position.count
  g.setAttribute('visibility',new T.BufferAttribute(bytes.subarray(offset,end),2,true))
  g.setAttribute('stowed',closed===bytes?g.attributes.visibility:new T.BufferAttribute(closed.subarray(offset,end),2,true))
  offset=end
 }
 if(offset!==bytes.length)throw new Error('Visibility data does not match mesh topology')
}
