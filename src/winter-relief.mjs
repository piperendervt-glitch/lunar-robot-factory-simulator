import * as T from 'three'
import {MOON} from './physics.mjs'
import {ground,NEAR_ICE,terrainDelta} from './terrain.mjs'
import {elevation} from './lola.mjs'
import {faceNormals} from './ground-grid.mjs'

// Attach to the outermost 128 intervals per side of the 768 m working
// mesh. The nearest row has exactly the same coordinates and elevations.
// Apply only the *additional* curvature beyond that common boundary.
const segments=128,count=segments*4,start=768,last=6400
// Bilinear LOLA elevations have derivative jumps every 20 m. At a grazing
// sun angle even one 0.5 m elevation step would draw a sharp grid on a
// wide shot. Average the diffuse *normal* across a source pixel. Retain
// geometric normals on all visible procedural relief and edited soil.
// This leaves heights, silhouette, shadow casters and pick rays unchanged.
export function surveySlope(x,y,out,i,height=elevation){
 out[2*i]=(height(x-10,y)-height(x+10,y))/20
 out[2*i+1]=(height(x,y-10)-height(x,y+10))/20
}
// slopes: worked out beforehand with surveySlope, for every vertex.
export function surveyNormals(geometry,height=elevation,slopes){
 const own=slopes||new Float64Array(2)
 const {position:p,normal:n,disturbed}=geometry.attributes
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i)
  if(disturbed.getX(i)!==0)continue
  const outside=Math.min((x+2)**2+y*y-22**2,
   (x-NEAR_ICE.x)**2+(y-NEAR_ICE.y)**2-NEAR_ICE.r**2)
  if(outside<=0)continue
  const f=Math.min(1,outside/(32**2-22**2))
  if(!slopes)surveySlope(x,y,own,0,height)
  const a=own[slopes?2*i:0],b=own[slopes?2*i+1:1]
  const z=n.getZ(i)
  if(z<=0)continue
  const dx=a*f+n.getX(i)*(1-f)/z,dy=b*f+n.getY(i)*(1-f)/z
  const k=1/Math.sqrt(1+dx*dx+dy*dy)
  n.setXYZ(i,k*dx,k*dy,k)
 }
 n.needsUpdate=true
}

// Prepare the next 10 m shift off the live mesh. A fixed number of
// vertices per draw makes the changeover independent of CPU speed.
// On a teleport the same operations run immediately, in the same order.
export function terrainSurvey(mesh,xy,grade){
 const draft=new T.BufferGeometry().setIndex(mesh.index)
 const count=mesh.attributes.position.count
 for(const [name,n] of [['position',3],['normal',3],['uv',2],['disturbed',1]])
  draft.setAttribute(name,new T.BufferAttribute(new Float32Array(n*count),n))
 const {position,uv,normal}=draft.attributes
 const base=new Float32Array(count),slopes=new Float32Array(2*count)
 // Heights repeat at every 10 m handoff. Sample the normals on a
 // fixed world grid so a coarse radial triangle never defines the
 // illumination of a bank or moves a band of light with the observer.
 const stride=512,values=new Float32Array(stride**2),tags=new Int32Array(stride**2).fill(-1)
 function level(i,j){
  const k=(i&511)+stride*(j&511),tag=i+65536*j
  if(tags[k]!==tag){
   tags[k]=tag
   values[k]=grade(i,j)
  }
  return values[k]
 }
 function derivative(i,j,s){
  return (level(i-(s===1?1:0),j-(s===1?0:1))-level(i+(s===1?1:0),j+(s===1?0:1)))*.5
 }
 function incline(i,x,y){
  const a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b
  for(let j=0;j<2;j++){
   const step=j?stride:1
   const l=derivative(a,b,step),r=derivative(a+1,b,step)
   const q=derivative(a,b+1,step),t=derivative(a+1,b+1,step)
   slopes[2*i+j]=(l+u*(r-l))*(1-v)+(q+u*(t-q))*v
  }
 }
 let job,delta
 return (x0,y0,w,immediate=false)=>{
  const t=w?.terrain,hits=t?.impacts?.length||0
  if(!job||job.x!==x0||job.y!==y0){
   job={x:x0,y:y0,i:0,dz:t?.dz,revision:t?.rev,hits}
   if(hits)job.delta=delta??=new Float64Array(count)
  }
  // An excavation or impact during the move makes the pending cuts
  // obsolete. Keep the immutable survey and resample edits at commit.
  if(job.dz!==t?.dz||job.revision!==t?.rev||job.hits!==hits)job.delta=null
  if(job.i<count){
   const end=immediate?count:Math.min(count,job.i+(grade?5400:16000))
   for(;job.i<end;job.i++){
    const i=job.i,x=x0+xy[2*i],y=y0+xy[2*i+1]
    const raw=ground(x,y)
    base[i]=grade?grade(x,y,raw):raw
    if(grade&&Math.max(Math.abs(x-x0),Math.abs(y-y0))<155)incline(i,x,y)
    else if(grade&&base[i]!==Math.fround(raw))surveySlope(x,y,slopes,i,grade)
    else surveySlope(x,y,slopes,i)
    position.setXYZ(i,x,y,base[i])
    uv.setXY(i,x/140+.5,y/140+.5)
    // Match terrainDelta on the float32 positions used by the live mesh.
    if(job.delta)job.delta[i]=terrainDelta(position.getX(i),position.getY(i),w)
   }
   if(!immediate)return null
  }
  if(!job.faces){
   faceNormals(draft)
   job.faces=true
   if(!immediate)return null
  }
  if(!job.ready){
   surveyNormals(draft,undefined,slopes)
   draft.computeBoundingSphere()
   job.ready=true
   if(!immediate)return null
  }
  const result={position,normal,uv,base,slopes,bounds:draft.boundingSphere,delta:job.delta}
  job=null
  return result
 }
}
export function distantLevel(x,y,r){
 return ground(x,y)-(x*x+y*y)*(1-(start/r)**2)/(2*MOON.radius)
}
export function distantRelief(terrain,grade){
 let mesh,lastX,lastY,index,workRev
 function build(x0,y0,w){
  const rows=1+(1280-start)/16+(last-1280)/64
  const position=new Float32Array(rows*count*3),uv=new Float32Array(rows*count*2)
  const indices=index??new Uint16Array((rows-1)*count*6)
  let row=0
  for(let r=start;r<=last;r+=r<1280?16:64){
   for(let i=0;i<count;i++){
    const d=(2*(i%segments)/segments-1)*r
    const a=i<segments?d:i<2*segments?r:i<3*segments?-d:-r
    const b=i<segments?r:i<2*segments?-d:i<3*segments?-r:d
    const x=x0+a,y=y0+b
    const p=row+i
    const z=grade?grade(x,y,ground(x,y))-(a*a+b*b)*(1-(start/r)**2)/(2*MOON.radius):distantLevel(x,y,r)
    position[3*p]=x;position[3*p+1]=y;position[3*p+2]=z+(w?.terrain?.works?terrainDelta(x,y,w):0)
    uv[2*p]=x/140+.5;uv[2*p+1]=y/140+.5
    if(!row||index)continue
    const q=row+(i+1)%count,k=6*(p-count)
    indices[k]=p-count;indices[k+1]=q-count;indices[k+2]=indices[k+3]=p
    indices[k+4]=q-count;indices[k+5]=q
   }
   row+=count
  }
  index=indices
  const result=new T.BufferGeometry()
  result.setAttribute('position',new T.BufferAttribute(position,3))
  result.setAttribute('uv',new T.BufferAttribute(uv,2))
  result.setAttribute('normal',new T.BufferAttribute(new Float32Array(position.length),3))
  result.setAttribute('disturbed',new T.BufferAttribute(new Float32Array(position.length/3),1))
  result.setAttribute('bedForm',new T.BufferAttribute(new Float32Array(4*position.length/3),4))
  result.setIndex(new T.BufferAttribute(indices,1));faceNormals(result)
  // The shared row is duplicated in the two draw calls. Copy its
  // optically filtered lighting normals in the same clockwise order.
  // Otherwise grazing sunlight outlines the join at 768 m.
  const near=terrain.geometry?.attributes.normal
  if(near)for(let i=0;i<count;i++)result.attributes.normal.copyAt(i,near,near.count-count+i)
  return result
 }
 // The annulus can obscure the Sun from any ground view. It never
 // accepts construction picks beyond the editable terrain.
 return (show,x,y,w)=>{
  if(mesh)mesh.visible=show
  const rev=w?.terrain?.works?.some(e=>Math.max(Math.abs(e.x-x)+e.width/2,Math.abs(e.y-y)+e.height/2)>=start)?w.terrain.workRev:0
  if(show&&(!mesh||lastX!==x||lastY!==y||workRev!==rev)){
   workRev=rev
   const geometry=build(x,y,w)
   if(!mesh){
    mesh=new T.Mesh(geometry,terrain.material)
    mesh.customDepthMaterial=terrain.customDepthMaterial
    mesh.castShadow=mesh.receiveShadow=true
    terrain.add(mesh)
   }else{
    mesh.geometry.dispose()
    mesh.geometry=geometry
   }
   lastX=x;lastY=y
  }
 }
}
