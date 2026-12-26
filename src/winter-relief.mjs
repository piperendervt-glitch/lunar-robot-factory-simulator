import * as T from 'three'
import {MOON} from './physics.mjs'
import {ground,NEAR_ICE} from './terrain.mjs'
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
export function distantLevel(x,y,r){
 return ground(x,y)-(x*x+y*y)*(1-(start/r)**2)/(2*MOON.radius)
}
export function distantRelief(terrain){
 let mesh,lastX,lastY,index
 function build(x0,y0){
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
    position[3*p]=x;position[3*p+1]=y;position[3*p+2]=distantLevel(x,y,r)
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
 return (show,x,y)=>{
  if(mesh)mesh.visible=show
  if(show&&(!mesh||lastX!==x||lastY!==y)){
   const geometry=build(x,y)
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
