import * as T from 'three'
import {ground} from './terrain.mjs'
import {quarter} from './building-space.mjs'
import {openTrench} from './underground-view.mjs'
import {segmentHit} from './debug-target.mjs'

// d = 20 t. One metre of initial travel per chord gives a maximum
// interpolation error of 3.125 mm. Refine soil contacts on the curve.
const bend=5/(20*20)
function at(ray,d,k){
 const p=ray.at(d,new T.Vector3())
 p.z-=k*d*d
 return p
}
function surface(ray,height,k,limit,trench){
 const {origin:o,direction:v}=ray
 function clearance(d){
  const x=o.x+d*v.x,y=o.y+d*v.y
  if(trench&&Math.abs(x-trench.x)<.995&&Math.abs(y-trench.y)<.995)return Infinity
  return o.z+d*(v.z-k*d)-height(x,y)
 }
 let lo=0
 while(lo<limit){
  let hi=Math.min(limit,lo+(k?.125:Math.max(.1,lo*.02)))
  if(clearance(hi)<=0){
   for(let i=0;i<22;i++){
    const mid=(lo+hi)/2
    if(clearance(mid)>0)lo=mid
    else hi=mid
   }
   return hi
  }
  lo=hi
 }
}
function slope({x,y},h){
 return new T.Vector3(h(x-.08,y)-h(x+.08,y),h(x,y-.08)-h(x,y+.08),.16).normalize()
}

// The deck plates have narrow decorative gaps, including one at the
// exact centre. Close the seams for aiming, leaving the stair cut-outs
// open as in eva-walk. Mesh hits on the way still take precedence.
function panel(ray,k,limit,buildings){
 const {origin:o,direction:v}=ray
 let hit
 for(const b of buildings){
  const roof=b.kind==='roof'
  if(b.broken||!roof&&b.kind!=='base'&&b.kind!=='floor')continue
  const z=b.z+(roof?3.06+(b.sand||0):0)
  const root=Math.sqrt(v.z*v.z+4*k*(o.z-z))
  for(const d of k?[(v.z-root)/(2*k),(v.z+root)/(2*k)]:[(z-o.z)/v.z]){
   if(!(d>.015&&d<limit))continue
   const x=o.x+d*v.x-b.x,y=o.y+d*v.y-b.y
   if(Math.max(Math.abs(x),Math.abs(y))>1)continue
   if(b.hole){
    const [u,v]=quarter(x,y,(4-b.rot)%4)
    if(Math.abs(u)<.75&&(b.level===1?v<.61:v>-.61&&u>0))continue
   }
   hit={distance:d,miss:roof||v.z>2*k*d}
   limit=d
  }
 }
 return hit
}

// Reject even a low lip of machinery that is flush with the soil.
const equipment=new Set(['rover','builder','equipment','base','lander','fission','tower','cell','debris','driver'])
function onMachine(o){
 for(;o;o=o.parent)if(equipment.has(o.userData.selection?.kind))return true
 return false
}

const sphere=new T.Sphere(),segment=new T.Ray()
let instance
// A cable may have thousands of little sleeves. Group consecutive
// instances and reuse their local bounds until the payout changes.
const batches=new WeakMap(),size=32
function groups(o){
 const saved=batches.get(o)
 if(saved?.version===o.instanceMatrix.version&&saved.count===o.count)return saved.groups
 const g=o.geometry,groups=[]
 if(!g.boundingSphere)g.computeBoundingSphere()
 for(let i=0;i<o.count;i++){
  if(i%size===0)groups.push(new T.Sphere())
  o.getMatrixAt(i,instance.matrixWorld)
  groups[groups.length-1].union(sphere.copy(g.boundingSphere).applyMatrix4(instance.matrixWorld))
 }
 batches.set(o,{version:o.instanceMatrix.version,count:o.count,groups})
 return groups
}
// The simulation is paused for the duration of one aim. Retain only
// geometry near the arc until the controller sweeps outside that volume.
function candidates(scene,points,cache){
 if(cache?.volume&&points.every(p=>cache.volume.containsPoint(p)))return cache.objects
 const volume=new T.Box3().setFromPoints(points).expandByScalar(2),objects=[]
 function visit(o){
  if(!o.visible||o.userData.debugArm||o.userData.debugGuide||o.name==='EVA')return
  for(const child of o.children)visit(child)
  const m=o.material,g=o.geometry
  if(!o.isMesh||!m?.visible||m.opacity===0||m.userData.soil||m.isShaderMaterial||
     m.colorWrite===false||!g.attributes.position?.count||!g.drawRange.count)return
  const bounds=o.isInstancedMesh?o:g
  if(!bounds.boundingSphere)bounds.computeBoundingSphere()
  if(volume.intersectsSphere(sphere.copy(bounds.boundingSphere).applyMatrix4(o.matrixWorld)))objects.push(o)
 }
 visit(scene)
 if(cache)Object.assign(cache,{objects,volume})
 return objects
}
// Project each bounding sphere onto the horizontal trajectory to
// restrict the chords worth testing.
function intercept(scene,points,cache){
 const start=points[0],end=points.at(-1)
 const dx=end.x-start.x,dy=end.y-start.y,length=Math.hypot(dx,dy)
 const x=length?dx/length:0,y=length?dy/length:0
 let last=points.length-1,hit
 for(const o of candidates(scene,points,cache)){
  if(o.isInstancedMesh){
   const m=o.material,g=o.geometry
   instance??=new T.Mesh(g,m)
   instance.geometry=g;instance.material=m
   const bounds=groups(o)
   for(let j=0;j<bounds.length;j++){
    if(!inPath(bounds[j],o.matrixWorld))continue
    for(let i=j*size;i<Math.min(o.count,(j+1)*size);i++){
     o.getMatrixAt(i,instance.matrixWorld)
     instance.matrixWorld.premultiply(o.matrixWorld)
     check(instance,o)
    }
   }
   instance.geometry=instance.material=null
  }else check(o,o)
 }
 function inPath(bounds,matrix){
  sphere.copy(bounds).applyMatrix4(matrix)
  const a=sphere.center.x-start.x,b=sphere.center.y-start.y,r=sphere.radius
  const along=x*a+y*b
  return along>=-r&&along<=length+r&&Math.abs(y*a-x*b)<=r
 }
 function check(o,original){
  const bounds=o.geometry
  if(!bounds.boundingSphere)bounds.computeBoundingSphere()
  if(!inPath(bounds.boundingSphere,o.matrixWorld))return
  const r=sphere.radius
  for(let i=1;i<=last;i++){
   const p=points[i-1],q=points[i],z=sphere.center.z
   if(z+r<Math.min(p.z,q.z)||z-r>Math.max(p.z,q.z))continue
   segment.origin.copy(p)
   const distance=segment.direction.subVectors(q,p).length()
   if(!distance)continue
   segment.direction.multiplyScalar(1/distance)
   const ahead=segment.direction.dot(sphere.center)-segment.direction.dot(p)
   if(ahead< -r||ahead>distance+r)continue
   if(!segment.intersectsSphere(sphere))continue
   const found=segmentHit(o,segment,i===1?.015:0,distance+1e-8)
   if(!found)continue
   hit=found;hit.object=original;last=i;points[i]=hit.point
   break
  }
 }
 points.length=last+1
 return hit
}
function trace(ray,height,scene,w,k,limit,cache){
 const contact=surface(ray,height,k,limit,openTrench(w?.lineWork))
 const deck=panel(ray,k,contact??limit,w?.buildings||[])
 const distance=deck?.distance??contact??limit,point=at(ray,distance,k)
 const points=[ray.origin.clone()]
 if(k)for(let d=1;d<distance;d++)points.push(at(ray,d,k))
 points.push(point)
 const hit=scene&&intercept(scene,points,cache)
 if(hit)return {...hit,points,miss:onMachine(hit.object)}
 if(deck)return {point,points,normal:new T.Vector3(0,0,1),object:null,miss:deck.miss}
 if(!k&&contact==null)return null
 return {point,points,normal:slope(point,height),object:null,miss:contact==null}
}
export function traceArc(ray,height,scene,w,cache){
 return trace(ray,height,scene,w,bend,120,cache)
}
export function traceScreen(ray,scene,w,cache){
 return trace(ray,(x,y)=>ground(x,y,w),scene,w,0,800,cache)
}
