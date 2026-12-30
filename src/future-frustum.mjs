import {BufferAttribute,DynamicDrawUsage,Frustum,Matrix4} from 'three'

// The two vehicles are 18 m apart. When the Sun is across the road,
// the lead wheel falls just outside the 32 m contact shadow window.
// Move only its orthographic crop, keeping the world sample lattice
// unchanged. Both 4.4 x 2.64 m hulls then fit within the inner 84%.
export function convoyCrop(shadow,sun,eye,lead,az,alt){
 const dx=lead.x-eye.x,dy=lead.y-eye.y,distance=Math.hypot(dx,dy)
 if(distance>=28||distance<10.5)return 0
 const across=(dy*sun.x-dx*sun.y)/Math.hypot(sun.x,sun.y)
 const shift=Math.min(8.5,Math.abs(across)-10.5)
 if(shift<=0)return 0
 const ease=t=>t<=0?0:t>=1?1:t*t*(3-2*t)
 // Ease back to a centred crop when looking sideways or back, and
 // when the lead is too far away to fit the same shadow window.
 const front=(dy*Math.cos(az)-dx*Math.sin(az))*Math.cos(alt)/distance
 const weight=ease((front-.25)/.5)*ease((28-distance)/8)
 const step=32/shadow.mapSize.x
 const x=Math.round(Math.sign(across)*shift*weight/step)*step
 if(x){
  const c=shadow.camera
  c.left=x-16;c.right=x+16
  c.updateProjectionMatrix()
 }
 return x
}

// The tour grid moves only by translation in x,y. Its heights change
// with the tracks, so eliminate z from the camera half-spaces instead
// of culling against yesterday's heights. If p.z < 0 < q.z, the sum
// q.z * p - p.z * q is nonnegative everywhere in the view volume.
function footprint(planes,out,origin){
 let count=0
 function add(x,y,d){
  const length=Math.sqrt(x*x+y*y)
  if(length<1e-7)return
  out[count++]=x/length
  out[count++]=y/length
  out[count++]=(d+x*origin.x+y*origin.y)/length
 }
 for(const p of planes){
  const a=p.normal
  if(!a.z)add(a.x,a.y,p.constant)
  if(a.z>=0)continue
  for(const q of planes){
   const b=q.normal
   if(b.z>0)add(a.x*b.z-b.x*a.z,a.y*b.z-b.y*a.z,p.constant*b.z-q.constant*a.z)
  }
 }
 return count
}

// Consecutive runs are short strips across either a row of the
// 10 cm grid or one side of a surrounding square. Keep their order.
export function surveyWindow(terrain,origin,all=terrain.geometry.index){
 const g=terrain.geometry,original=g.index,p=g.attributes.position
 const stride=3*96,runs=[]
 for(let i=0;i<all.count;i+=stride){
  const part=all.array.subarray(i,i+stride)
  let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity
  for(let j=0;j<part.length;j++){
   const k=part[j],x=p.getX(k)-origin.x,y=p.getY(k)-origin.y
   x0=Math.min(x0,x);x1=Math.max(x1,x)
   y0=Math.min(y0,y);y1=Math.max(y1,y)
  }
  const u=Math.max(-x0,x1),v=Math.max(-y0,y1)
  runs.push({part,x0,x1,y0,y1,offset:-1,pad:.7+.045*Math.sqrt(u*u+v*v)})
 }
 const cull=new Frustum(),clip=new Matrix4()
 const previous=new Float64Array(36),now=new Float64Array(36)
 const kept=new BufferAttribute(new Uint32Array(Math.ceil(all.count*.65)),1).setUsage(DynamicDrawUsage)
 let size=-1,used=Infinity,version,hole
 // When only the 4 m replacement moves, copy the runs touching
 // either hole into their existing positions in the compact index.
 // Multiple moves between eyes or a solar upload do not lose edits.
 function repair(old,next){
  if(used===Infinity)return
  const lo=Math.min(old?.start??Infinity,next?.start??Infinity)
  const hi=Math.max(old?.end??0,next?.end??0)
  let start=Infinity,end=0
  for(let i=Math.floor(lo/stride);i*stride<hi;i++){
   const {part,offset}=runs[i]
   if(offset<0)continue
   kept.array.set(part,offset)
   start=Math.min(start,offset)
   end=offset+part.length
  }
  if(end>start){
   kept.addUpdateRange(start,end-start)
   kept.needsUpdate=true
  }
 }
 function select(camera){
  clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse).multiply(terrain.matrixWorld)
  cull.setFromProjectionMatrix(clip)
  const n=footprint(cull.planes,now,origin)
  // A plane can gain at most dc + |dn| * |xy| at a rejected point.
  // Keep 5 cm extra for Float32 survey translations and clip rounding.
  // This also lets the second eye share a slightly wider index buffer.
  let same=n===size
  for(let i=0;same&&i<n;i+=3){
   const dx=previous[i]-now[i],dy=previous[i+1]-now[i+1]
   same=dx*dx+dy*dy<=.045*.045&&Math.abs(previous[i+2]-now[i+2])<=.65
  }
  if(same&&version===all.version)return
  version=all.version
  const old=hole
  hole=all.patchRange
  if(same&&hole!==undefined){
   repair(old,hole)
   return
  }
  size=n
  previous.set(now)
  used=0
  next:for(const run of runs){
   run.offset=-1
   for(let i=0;i<n;i+=3){
    const a=now[i],b=now[i+1]
    const high=a*(a<0?run.x0:run.x1)+b*(b<0?run.y0:run.y1)+now[i+2]
    if(high< -run.pad)continue next
   }
   if(used+run.part.length>kept.count){used=Infinity;return}
   run.offset=used
   kept.array.set(run.part,used)
   used+=run.part.length
  }
  kept.clearUpdateRanges()
  if(used){
   kept.addUpdateRange(0,used)
   kept.needsUpdate=true
  }
 }
 terrain.onBeforeRender=(renderer,scene,camera)=>{
  if(all!==original)g.setIndex(all)
  if(!camera.isPerspectiveCamera||camera.isArrayCamera||scene.overrideMaterial)return
  select(camera)
  if(used<Infinity){
   g.setIndex(kept)
   g.setDrawRange(0,used)
  }
 }
 terrain.onAfterRender=()=>{
  g.setIndex(original)
  g.setDrawRange(0,Infinity)
 }
 return kept
}
