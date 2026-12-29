// The rear seat sees both arms, including the driver's signal and the
// passenger's far grip. Keep every flexible seam. For rigid parts the
// GPU need not skin triangles facing away from the entire eye region.
import * as T from 'three'
import {indexedSkin} from './future-skin.mjs'

const V=(...xyz)=>new T.Vector3(...xyz)
const Z=V(0,0,1)

// Give each part a local vertex table. Its many different index
// ranges can then address the same skin with 16 bits per corner.
function localSkin(out,source,ids){
 const remap=new Int32Array(source.attributes.position.count),vertices=[]
 for(let j=0;j<ids.length;j++){
  const i=ids[j]
  if(!remap[i])remap[i]=vertices.push(i)
  ids[j]=remap[i]-1
 }
 for(const [name,{itemSize:n,array,normalized}] of Object.entries(source.attributes)){
  const data=new array.constructor(n*vertices.length)
  for(let i=0;i<vertices.length;i++)
   for(let j=0;j<n;j++)data[i*n+j]=array[vertices[i]*n+j]
  out.setAttribute(name,new T.BufferAttribute(data,n,normalized))
 }
}

// In the bind pose, d is the signed distance from a reference eye to a
// triangle plane. An eye within r cannot see a front face with d < -r.
// Store nested ranges, including a full range for boarding/walking.
// The extra 5 mm on each plane covers rounding at grazing angles.
function ranges(g,ids,centre,eye,head,passenger){
 const p=g.attributes.position,a=V(),b=V(),n=V(),v=V()
 const count=ids.length/3,plane=new Float64Array(count*4)
 let radius=0
 for(let i=0,j=0;i<ids.length;i+=3,j+=4){
  a.fromBufferAttribute(p,ids[i]).sub(centre)
  b.fromBufferAttribute(p,ids[i+1]).sub(centre)
  n.fromBufferAttribute(p,ids[i+2]).sub(centre)
  radius=Math.max(radius,a.lengthSq(),b.lengthSq(),n.lengthSq())
  n.crossVectors(b.sub(a),n.sub(a)).normalize()
  n.toArray(plane,j)
  plane[j+3]=n.dot(a)
 }
 radius=Math.sqrt(radius)
 const axis=eye.clone().sub(centre),distance=axis.length()
 const right=V().crossVectors(axis,Z).normalize()
 // Allow the head to turn independently and to bow over the controls.
 const limit=head?9:4,first=passenger&&head?-12:-limit,levels=96,step=distance/160
 const directions=[]
 for(let yaw=first;yaw<=limit;yaw++)for(let pitch=-2;pitch<=2;pitch++){
  const dir=axis.clone().applyAxisAngle(right,pitch*.19).applyAxisAngle(Z,yaw*.2)
  directions.push(dir.clone().multiplyScalar(passenger&&yaw>0?1.28:1))
  if(passenger&&yaw<=0)directions.push(dir.clone().multiplyScalar(.63))
 }
 // Near and far references cover the sideways lean towards and away
 // from the passenger. For a more distant eye use one shared full cut.
 const Type=p.count<65536?Uint16Array:Uint32Array
 const index=new Type(ids.length*(directions.length+1)),lookup=[]
 index.set(ids)
 const bin=new Uint8Array(count)
 let start=ids.length
 for(const dir of directions){
  const ends=new Uint32Array(levels+1)
  for(let i=0,j=0;i<count;i++,j+=4){
   const d=plane[j+3]-dir.x*plane[j]-dir.y*plane[j+1]-dir.z*plane[j+2]
   const k=Math.min(levels,Math.max(0,Math.floor((d-.005)/step)))
   bin[i]=k
   ends[k]+=3
  }
  let cursor=start
  for(let i=0;i<levels;i++){
   const size=ends[i]
   ends[i]=cursor
   cursor+=size
  }
  for(let i=0,j=0;i<count;i++,j+=3){
   const k=bin[i]
   if(k===levels)continue
   const at=ends[k]
   index[at]=ids[j];index[at+1]=ids[j+1];index[at+2]=ids[j+2]
   ends[k]+=3
  }
  lookup.push({dir,start,ends,length:dir.length()})
  start=cursor
 }
 g.setIndex(new T.BufferAttribute(index.slice(0,start),1))
 g.setDrawRange(0,ids.length)
 const sphere=new T.Sphere(centre.clone(),radius+.005)
 function select(point){
  // Scale the ray from each vertex by the same positive factor. At the
  // centre this puts the eye on our reference sphere. The error away
  // from the centre is bounded by |scale-1| times the part radius.
  v.copy(point).sub(centre)
  const length=Math.max(.001,v.length())
  let best,r=Infinity
  for(const entry of lookup){
   const scale=entry.length/length,d=v.distanceToSquared(entry.dir)
   const diff=Math.sqrt(Math.max(0,scale*(d-(length-entry.length)**2)))
   const error=Math.min(diff+Math.abs(scale-1)*radius,Math.sqrt(d))
   if(error<r){best=entry;r=error}
  }
  const k=Math.floor(r/step)
  if(k>=levels)g.setDrawRange(0,ids.length)
  else g.setDrawRange(best.start,best.ends[k]-best.start)
 }
 return {select,sphere}
}

export function seatRanges(rider,rear,shadow){
 const [mesh,glass]=rider.children,links=rider.userData.links
 const g=indexedSkin(mesh.geometry),index=g.index.array
 const eye=V(...rear).applyMatrix4(rider.matrix.clone().invert())
 // The pack, hatch and chest box share the rigid motion of the torso.
 // Keep the elbow blends in the unabridged draw. A rolled cuff
 // follows the forearm, but only up to its first weighted seam.
 const rigid=new Map(),flex=[],bounds=[]
 const {skinIndex,skinWeight}=g.attributes
 for(const [bone,{name,first,end}] of links.entries()){
  const sleeve=name.startsWith('forearm')
  const key=/^(hut|console|hatch)$/.test(name)?'hut':
   sleeve||/^(plss|helmet|hand-?1)$/.test(name)?name:null
  if(key&&!rigid.has(key))rigid.set(key,[])
  const ids=key?rigid.get(key):flex
  const fixed=i=>skinIndex.getX(i)===bone&&skinWeight.getX(i)===1
  for(let i=first;i<end;i+=3){
   const a=index[i],b=index[i+1],c=index[i+2]
   const to=sleeve&&!(fixed(a)&&fixed(b)&&fixed(c))?flex:ids
   to.push(a,b,c)
  }
 }
 mesh.userData.cabCaster=shadow
 glass.userData.cabCaster=false
 for(const [name,ids] of rigid){
  const joint=mesh.skeleton.getBoneByName(name)
  const rest=links.find(l=>l.name===name).matrix
  const part=new T.BufferGeometry()
  localSkin(part,g,ids)
  const box=new T.Box3(),vertex=V()
  for(const i of ids)box.expandByPoint(vertex.fromBufferAttribute(part.attributes.position,i))
  const {select,sphere}=ranges(part,ids,box.getCenter(V()),eye,name==='helmet',rider.name==='passenger')
  const cut=new T.SkinnedMesh(part,mesh.material)
  cut.name=name
  cut.userData.seatCount=ids.length
  cut.bindMode=mesh.bindMode
  cut.bind(mesh.skeleton,mesh.bindMatrix)
  cut.boundingSphere=sphere
  const local=sphere.center.clone().applyMatrix4(rest.clone().invert())
  const finger=name==='hand-1'&&mesh.skeleton.getBoneByName('thumb')
  let open=false
  bounds.push(()=>{
   sphere.center.copy(local).applyMatrix4(joint.matrixWorld)
   if(finger){
    open=!finger.matrixWorld.equals(joint.matrixWorld)
    cut.boundingSphere=open?mesh.boundingSphere:sphere
   }
  })
  cut.receiveShadow=true
  cut.userData.cabCaster=false
  const inverse=new T.Matrix4(),point=V()
  cut.onBeforeRender=(renderer,scene,camera)=>{
   if(open)return part.setDrawRange(0,ids.length)
   inverse.multiplyMatrices(cut.matrixWorld,joint.matrixWorld).invert()
   select(point.setFromMatrixPosition(camera.matrixWorld).applyMatrix4(inverse).applyMatrix4(rest))
  }
  mesh.add(cut)
 }
 localSkin(g,g,flex)
 g.setIndex(flex)
 return ()=>{for(const update of bounds)update()}
}
