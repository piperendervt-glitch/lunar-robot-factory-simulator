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
 g.setAttribute('xrCurve',new BufferAttribute(new Float32Array(n*n),1).setUsage(DynamicDrawUsage))
 return g
}

// Catmull-Rom at t=.5 minus the straight chord. Use the actual
// surveyed diagonal for the middle of a cell. Leave freshly moved
// soil and its neighbours untouched and never exceed the local
// four-point range or a 2 mm departure from the contact triangle.
function midpoint(z,edit,a,b){
 if(a===b)return 0
 const c=2*a-b,d=2*b-a
 if(edit&&(edit[a]||edit[b]||edit[c]||edit[d]))return 0
 const x=z[3*a+2],y=z[3*b+2],l=z[3*c+2],r=z[3*d+2]
 const m=(x+y)*.5
 return Math.max(-.002,Math.min(x,y,l,r)-m,Math.min(.002,Math.max(x,y,l,r)-m,(x+y-l-r)/16))
}

// Mask the same cells in both index buffers. The entire dense square
// fits in the 21 m inner solar strip (13 * sqrt(2) < 21), so the
// centre of each strip row is contiguous. Keep the actual survey
// intact for contacts, normals, ray queries and the next grid handoff.
export function groundPatch(terrain,origin,strip,centre){
 const source=terrain.geometry,all=source.index,cover=all.clone()
 // The eye crop can be reused after a move. Its last hole may
 // predate the latest solar upload, so expose the current bounds
 // independently of the renderer-owned updateRanges.
 cover.patchRange=null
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
  const start=6*(top*pitch+left),end=6*(bottom*pitch+left+span)
  cover.patchRange=hide?{start,end}:null
  reserve(cover,start,end)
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
  const curve=g.attributes.xrCurve,edit=source.attributes.disturbed?.array
  let dirty=false
  // The outer 5 cm has zero weight even before the patch shifts
  // by half a metre. Never reach across the 13 m survey boundary.
  for(let j=2;j<n-2;j++)for(let i=j*n+2;i<(j+1)*n-2;i++){
   const v=Math.fround(midpoint(p.array,edit,first[i],second[i]))
   if(curve.array[i]!==v){curve.array[i]=v;dirty=true}
  }
  if(dirty)curve.needsUpdate=true
  for(const [key,to] of Object.entries(g.attributes)){
   if(key==='xrCurve')continue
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
