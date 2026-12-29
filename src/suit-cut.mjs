// Pattern pieces on a joint's local axes. Arc goes counterclockwise
// from +X, courses run from hem to shoulder. Positions in metres.
import * as T from 'three'
import {pack} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'

export const chalk='dddfde',piping='c5c4bd',ivory='f0eee6',alloy='a7afb2',seal='36383f'
const {sin,cos,PI}=Math,turn=2*PI
export const rad=PI/180
export const restSpread=16
export function rigid(kind,fn){
 const g=withDetail(()=>pack(fn))
 if(kind==='paint'){
  // Identify the exposed chamfers while still in the box's frame.
  // Adjacent broad planes keep the original enamel.
  const n=g.attributes.normal,edge=new Uint8Array(n.count)
  for(let i=0;i<n.count;i++){
   if(Math.max(Math.abs(n.getX(i)),Math.abs(n.getY(i)),Math.abs(n.getZ(i)))<.985)edge[i]=1
  }
  g.userData.worn=edge
 }
 return [kind,g]
}

// Closed rows share the first vertex across the cut. Split the rows
// explicitly at hard creases instead of welding unrelated pieces.
export function patch(kind,tint,n,m,point,wrap=false,cap){
 const pos=[],index=[],colour=[],normals=[],w=wrap?n:n+1,c=new T.Color('#'+tint)
 for(let j=0;j<=m;j++)for(let i=0;i<w;i++){
  const [x,y,z,light=1,normal]=point(i/n,j/m,j)
  pos.push(x,y,z)
  if(normal)normals.push(...normal)
  colour.push(c.r*light,c.g*light,c.b*light)
  if(j<m&&i<n){
   const a=j*w+i,b=j*w+(i+1)%w
   index.push(a,b,b+w,a,b+w,a+w)
  }
 }
 if(cap==='start'||cap==='both')sealEnd(pos,colour,index,n,0)
 if(cap==='end'||cap==='both')sealEnd(pos,colour,index,n,m*w)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setIndex(index)
 // Thin sewn features carry the supporting panel's interpolated normal.
 if(normals.length)g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 else g.computeVertexNormals()
 return [kind,g.toNonIndexed()]
}

// Keep the cutter's contact light for the folds tucked under another
// layer. The sleeve has a separate panel underneath the allowance.
export function tuckedCloth(tint,n,m,point,light){
 const cut=patch('cloth',tint,n,m,point)
 const g=cut[1],color=g.attributes.color,green=new T.Color('#'+tint).g
 g.userData.clothLight=Float32Array.from({length:color.count},(_,i)=>light??color.getY(i)/green)
 return cut
}

// Close a convex terminal course with a fan, never by collapsing a
// complete row of quads at its pole. Keep the return normal separate.
export function sealEnd(pos,colour,index,n,first){
 const centre=pos.length/3
 for(const data of [pos,colour]){
  data.push(0,0,0)
  for(let i=0;i<n;i++)for(let k=0;k<3;k++){
   const d=data[3*(first+i)+k]
   data.push(d)
   data[3*centre+k]+=d/n
  }
 }
 for(let i=0;i<n;i++){
  const a=centre+1+i,b=centre+1+(i+1)%n
  if(first===0)index.push(centre,b,a)
  else index.push(centre,a,b)
 }
}

// A signed power gives a soft transition from oval cloth to the
// flatter walls and radiused corners of a moulded housing.
export const round=(v,p)=>Math.sign(v)*Math.abs(v)**p
export function section(kind,tint,n,rows,p=1,adjust){
 return patch(kind,tint,n,rows.length-1,(u,v,i)=>{
  const a=turn*u,[z,r,s=r,y=0,x=0,l=1]=rows[i]
  const pt=[x+r*round(cos(a),p),y+s*round(sin(a),p),z,l]
  return adjust?adjust(pt,a,v):pt
 },true)
}

// Soft gusset across the inclined shoulder coupling.
export function shoulderShell(far){
 return [section('cloth',chalk,far?12:36,far?[
  [-.069,.076],[-.033,.101],[.003,.101],[.057,.068],[.105,.046]]:[
  [-.069,.076],[-.052,.094],[-.033,.101],[-.012,.103],[.003,.101],
  [.017,.097],[.028,.091],[.04,.083],[.057,.068],[.087,.056],[.105,.046]],1,
  ([x,y,z,l],a)=>[x*.51,y*.87,z-.053,.91+.041*sin(7*a+z*41)])]
}

