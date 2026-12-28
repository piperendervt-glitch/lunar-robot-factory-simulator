import {Matrix4,Vector3} from 'three'

// Clip triangle A to B in the common plane. Every edge of B defines
// a half-space. Merely sharing a vertex or a complete edge has zero
// area, as do neighbouring triangles of the same quad.
function intersection(a,b){
 let ring=[a.a,a.b,a.c],from=b.c
 const edge=new Vector3(),d=new Vector3()
 for(const to of [b.a,b.b,b.c]){
  edge.subVectors(to,from).cross(b.normal)
  const clipped=[]
  let p=ring.at(-1),h=d.subVectors(p,from).dot(edge)
  for(const q of ring){
   const k=d.subVectors(q,from).dot(edge)
   if((h<=0)!==(k<=0))clipped.push(p.clone().lerp(q,h/(h-k)))
   if(k<=0)clipped.push(q)
   p=q
   h=k
  }
  ring=clipped
  if(ring.length<3)return 0
  from=to
 }
 let area=0
 for(let i=2;i<ring.length;i++){
  edge.subVectors(ring[i-1],ring[0])
  d.subVectors(ring[i],ring[0])
  area+=edge.cross(d).dot(a.normal)
 }
 return Math.abs(area)*.5
}

const epsilon=.0003 // m, includes opposing faces on a 0.15 mm foil
const touches=(a,b)=>a.x0<=b.x1+epsilon&&b.x0<=a.x1+epsilon&&
 a.y0<=b.y1+epsilon&&b.y0<=a.y1+epsilon&&a.z0<=b.z1+epsilon&&b.z0<=a.z1+epsilon

// Split along the longest span. Nested boxes and overlapping sheets
// are checked across branches as well as within each leaf.
function tree(faces,lo,hi){
 const t={lo,hi,x0:Infinity,y0:Infinity,z0:Infinity,x1:-Infinity,y1:-Infinity,z1:-Infinity}
 for(let i=lo;i<hi;i++){
  const f=faces[i]
  t.x0=Math.min(t.x0,f.x0);t.x1=Math.max(t.x1,f.x1)
  t.y0=Math.min(t.y0,f.y0);t.y1=Math.max(t.y1,f.y1)
  t.z0=Math.min(t.z0,f.z0);t.z1=Math.max(t.z1,f.z1)
 }
 if(hi-lo<=8)return t
 const x=t.x1-t.x0,y=t.y1-t.y0,z=t.z1-t.z0
 const centre=x>y&&x>z?f=>f.x0+f.x1:y>z?f=>f.y0+f.y1:f=>f.z0+f.z1
 const cut=centre(faces[(lo+hi)>>1])
 let i=lo,j=hi-1
 while(i<=j){
  while(centre(faces[i])<cut)i++
  while(centre(faces[j])>cut)j--
  if(i<=j){
   const a=faces[j]
   faces[j--]=faces[i]
   faces[i++]=a
  }
 }
 t.left=tree(faces,lo,i)
 t.right=tree(faces,i,hi)
 return t
}

export function inspectPlanes(root,minimum,report){
 const faces=[],matrix=new Matrix4()
 let total=0,meshes=0,pairs=0
 const u=new Vector3(),v=new Vector3(),n=new Vector3()
 root.updateMatrixWorld(true)
 root.traverseVisible(o=>{
  if(!o.isMesh||!o.material.visible||!o.material.depthWrite)return
  const {index,attributes:{position:p},drawRange:r}=o.geometry
  const end=Math.min((index||p).count,r.start+r.count)
  const a=new Vector3(),b=new Vector3(),c=new Vector3()
  const point=(s,i)=>s.fromBufferAttribute(p,index?index.getX(i):i).applyMatrix4(matrix)
  for(let instance=0;instance<(o.count??1);instance++){
   meshes++
   if(o.isInstancedMesh){
    o.getMatrixAt(instance,matrix)
    matrix.premultiply(o.matrixWorld)
   }else matrix.copy(o.matrixWorld)
   for(let i=r.start;i+2<end;i+=3){
    total++
    point(a,i);point(b,i+1);point(c,i+2)
    n.crossVectors(u.subVectors(b,a),v.subVectors(c,a))
    // A common patch cannot be larger than either triangle.
    if(n.lengthSq()<4*minimum*minimum)continue
    faces.push({o,instance,index:i/3,a:a.clone(),b:b.clone(),c:c.clone(),normal:n.clone().normalize(),
     x0:Math.min(a.x,b.x,c.x),x1:Math.max(a.x,b.x,c.x),
     y0:Math.min(a.y,b.y,c.y),y1:Math.max(a.y,b.y,c.y),
     z0:Math.min(a.z,b.z,c.z),z1:Math.max(a.z,b.z,c.z)})
   }
  }
 })
 function compare(a,b){
  if(!touches(a,b))return
  const angle=a.normal.dot(b.normal)
  if(Math.abs(angle)<1-1e-8)return
  const dist=p=>Math.abs(u.subVectors(p,a.a).dot(a.normal))
  const gap=Math.max(dist(b.a),dist(b.b),dist(b.c))
  if(gap>epsilon)return
  const area=intersection(a,b)
  if(area>=minimum){
   pairs++
   report({a,b,gap,area,opposed:angle<0})
  }
 }
 function visit(a,b){
  if(a===b&&a.left){
   visit(a.left,a.left)
   visit(a.right,a.right)
   visit(a.left,a.right)
  }else if(touches(a,b)){
   if(a.left&&(!b.left||a.hi-a.lo>b.hi-b.lo)){
    visit(a.left,b);visit(a.right,b)
   }else if(b.left){
    visit(a,b.left);visit(a,b.right)
   }else{
    for(let i=a.lo;i<a.hi;i++)for(let j=a===b?i+1:b.lo;j<b.hi;j++)compare(faces[i],faces[j])
   }
  }
 }
 const t=tree(faces,0,faces.length)
 visit(t,t)
 return {meshes,total,candidates:faces.length,pairs}
}
