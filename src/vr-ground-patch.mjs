import {BufferAttribute,BufferGeometry,Mesh,DynamicDrawUsage} from 'three'
import {N} from './ground-grid.mjs'

// Four metres of the 10 cm survey, resampled at 5 cm. Every odd
// vertex bisects a surveyed edge, including the diagonal from the
// lower left to the upper right. No new points on the perimeter:
// the adjacent unrefined triangles meet an identical 10 cm edge.
const half=20,span=2*half,n=2*span+1,mid=(N-1)/2
const pitch=N-1,edge=mid-130
function grid(source){
 const g=new BufferGeometry(),indices=[]
 for(let j=0;j<n-1;j+=2)for(let i=0;i<n-1;i+=2){
  const a=i+n*j,b=a+2*n,c=b+2,d=a+2,centre=a+n+1
  function side(from,to,border){
   if(border)indices.push(from,to,centre)
   else{
    const half=(from+to)/2
    indices.push(from,half,centre,half,to,centre)
   }
  }
  side(a,b,i===0)
  side(b,c,j===n-3)
  side(c,d,i===n-3)
  side(d,a,j===0)
 }
 g.setIndex(indices)
 for(const [key,a] of Object.entries(source.attributes)){
  const count=a.itemSize
  g.setAttribute(key,new BufferAttribute(new Float32Array(n*n*count),count).setUsage(DynamicDrawUsage))
 }
 return g
}

// Mask the same cells in both index buffers. The entire dense square
// fits in the 21 m inner solar strip (13 * sqrt(2) < 21), so the
// centre of each strip row is contiguous. Keep the actual survey
// intact for contacts, normals, ray queries and the next grid handoff.
export function groundPatch(terrain,origin,strip,centre){
 const source=terrain.geometry,all=source.index,cover=all.clone()
 const row=new Uint32Array(N)
 for(let i=0;i<strip.count;i+=3){
  const k=strip.array[i]
  if(k>=N*N)break
  if(k%N===edge&&strip.array[i+1]===k+N)row[Math.floor(k/N)]=i
 }
 const g=grid(source),mesh=new Mesh(g,terrain.material)
 mesh.name='fine-regolith'
 mesh.frustumCulled=false
 mesh.castShadow=mesh.receiveShadow=true
 mesh.renderOrder=1
 mesh.visible=false
 terrain.parent.add(mesh)
 let left,top,version=-1
 const first=new Uint32Array(n*n),second=new Uint32Array(n*n)
 // Both cuts keep the inner cells in row order. Submit one interval
 // per cut, including an old hole restored before this move and any
 // pending edits since that cut was last drawn by a solar camera.
 function reserve(index,start,end){
  const pending=index.updateRanges[0]
  if(pending){
   end=Math.max(end,pending.start+pending.count)
   pending.start=Math.min(start,pending.start)
   pending.count=end-pending.start
  }else index.addUpdateRange(start,end-start)
 }
 function mask(hide){
  for(let y=top;y<top+span;y++){
   const from=6*(y*pitch+left),to=row[y]+6*(left-edge)
   if(hide){
    cover.array.fill(0,from,from+6*span)
    strip.array.fill(0,to,to+6*span)
   }else{
    const original=all.array.subarray(from,from+6*span)
    cover.array.set(original,from)
    strip.array.set(original,to)
   }
  }
  const bottom=top+span-1
  reserve(cover,6*(top*pitch+left),6*(bottom*pitch+left+span))
  reserve(strip,row[top]+6*(left-edge),row[bottom]+6*(left-edge+span))
 }
 function update(){
  const dx=centre.x-origin.x,dy=centre.y-origin.y
  const centreZ=source.attributes.position.getZ(mid*N+mid)
  const active=centre.w>0&&Math.max(Math.abs(dx),Math.abs(dy))<=11&&Math.abs(centre.z-centreZ)<8
  const x=mid-half+5*Math.round(2*dx),y=mid-half-5*Math.round(2*dy)
  const move=!mesh.visible||x!==left||y!==top
  if(move||!active){
   if(!mesh.visible&&!active)return
   if(mesh.visible)mask(false)
   mesh.visible=active
   if(active){
    left=x;top=y
    mask(true)
   }
   cover.needsUpdate=strip.needsUpdate=true
   if(!active)return
   for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++,k++){
    const a=left+(i>>1)+N*(top+(j>>1))
    first[k]=a+(i%2)
    second[k]=a+N*(j%2)
   }
  }
  const p=source.attributes.position
  if(!move&&version===p.version)return
  version=p.version
  // A travelling wheel elsewhere must not upload this patch again.
  if(!move&&p.updateRanges.length&&!p.updateRanges.some(r=>
    r.start<3*((top+span)*N+left+span+1)&&r.start+r.count>3*(top*N+left)))return
  for(const [key,to] of Object.entries(g.attributes)){
   const from=source.attributes[key].array,size=to.itemSize,out=to.array
   let changed=false
   for(let i=0,k=0;i<first.length;i++){
    const a=first[i]*size,b=second[i]*size
    for(let j=0;j<size;j++,k++){
     const v=Math.fround(.5*(from[a+j]+from[b+j]))
     if(out[k]!==v){out[k]=v;changed=true}
    }
   }
   if(changed)to.needsUpdate=true
  }
 }
 return {mesh,cover,update}
}
