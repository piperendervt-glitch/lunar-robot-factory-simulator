// Pattern pieces on a joint's local axes. Arc goes counterclockwise
// from +X, courses run from hem to shoulder. Positions in metres.
import * as T from 'three'
import {pack} from './assemblies.mjs'
import {withDetail} from './mesh.mjs'

export const chalk='e8e7e1',piping='c5c4bd',ivory='f0eee6',alloy='a7afb2',seal='36383f',slate='484953',red='a31b28'
const {sin,cos,PI}=Math,turn=2*PI
export const rad=PI/180
export const rigid=(kind,fn)=>[kind,withDetail(()=>pack(fn))]

// Closed rows share the first vertex across the cut. Split the rows
// explicitly at hard creases instead of welding unrelated pieces.
export function patch(kind,tint,n,m,point,wrap=false){
 const pos=[],index=[],colour=[],w=wrap?n:n+1,c=new T.Color('#'+tint)
 for(let j=0;j<=m;j++)for(let i=0;i<w;i++){
  const [x,y,z,light=1]=point(i/n,j/m,j)
  pos.push(x,y,z)
  colour.push(c.r*light,c.g*light,c.b*light)
  if(j<m&&i<n){
   const a=j*w+i,b=j*w+(i+1)%w
   index.push(a,b,b+w,a,b+w,a+w)
  }
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
 g.setIndex(index)
 g.computeVertexNormals()
 return [kind,g.toNonIndexed()]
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

// Bias folds die out on the taut side of a bend. The two diagonal
// ridges go in opposite directions from the side seam. A little fullness
// at the tight stitched ends gives longitudinal gathers between them.
function cut(a,v,end0,end1,r0,r1,fold,inside,side){
 const sn=sin(a),cs=cos(a),q=(1+sn*inside)*.5
 const t=v+.042*side*cs*sin(PI*v)
 const bias=turn*(4.35*t+.38*cs+.15*sn)
 const slack=(.47+.53*q*q)*sin(PI*v)**.7
 const crease=1.42*fold*slack*(sin(bias)+.45*sin(bias*2-.4)+.41*sin(20*t-3*cs))
 const gather=.0025*(.25+Math.abs(2*v-1)**3)*sin(11*a+1.6*v)
 const r=r0+(r1-r0)*v+crease+gather+.004*sin(PI*v)
 return [r*cs,r*sn,end0+(end1-end0)*v,.91+Math.max(-.43,Math.min(.09,55*crease))-.22*(2*v-1)**8]
}

export function sleeve(far,side,start,end,r0,r1,inside,fold=.006,stripe=false){
 const at=(a,v)=>cut(a,v,start,end,r0,r1,far?0:fold,inside,side)
 const parts=[patch('cloth',chalk,far?10:32,far?4:32,(u,v)=>at(u*turn,v),true)]
 if(!far){
  // Lapped, turned edge on the outboard seam.
  if(stripe)parts.push(patch('cloth',red,3,18,(u,v)=>{
   const a=1.5*PI+(u-.5)*.23
   const [x,y,z]=at(a,v*.69)
   return [x,y-.002,z]
  }))
  parts.push(patch('cloth',piping,3,32,(u,v)=>{
   const a=(side<0?PI:0)+.15*side*sin(v*PI)+.071*(u-.5)
   const [x,y,z]=at(a,v),r=.0004+.0016*sin(PI*u)
   return [x+cos(a)*r,y+sin(a)*r,z]
  }))
 }
 return parts
}

// Stepped ferrule, with the seal recessed behind the turned lips.
export function bearing(far,z,r,width,n=24){
 const a=z-width/2,b=z+width/2,k=width*.16
 return far?[section('metal',alloy,10,[[a,r-.028],[a,r],[b,r],[b,r-.028]])]:[
  section('metal',alloy,n,[[a,r-.028],[a,r-.006],[a+k,r],[z-k,r],[z-.55*k,r-.002],
   [z+.55*k,r-.002],[z+k,r],[b-k,r],[b,r-.006],[b,r-.028]]),
  section('rubber',seal,n,[[z-.68*k,r-.0011],[z+.68*k,r-.0011]])]
}
