import * as T from 'three'
import {charts} from './suit-folds.mjs'

// UV seams live on the expanded triangles. Keep both u=0 and u=1 at
// the same position so the final bay never samples across the pattern.
export function weave(part,name,side,coords){
 const g=part[1],a=new T.BufferAttribute(new Uint16Array(2*g.attributes.position.count),2,true)
 const [x,y,w,h,turn]=charts[name+side]
 for(let i=0;i<a.count;i++){
  const [u,v]=coords(i)
  a.setXY(i,(x+.5+(w-1)*(turn?v:u))/2048,(y+.5+(h-1)*(turn?u:v))/2048)
 }
 g.setAttribute('clothUV',a)
 return part
}

export function courses(part,name,side,n,m){
 const x=[0,1,1,0,1,0],y=[0,0,1,0,1,1]
 return weave(part,name,side,i=>{
  const cell=Math.floor(i/6)
  return cell>=n*m?[0,name==='upper'?1:0]:[(cell%n+x[i%6])/n,(Math.floor(cell/n)+y[i%6])/m]
 })
}

// Cut webbing on the torso's warp, addressing its 1270 x 409 mm
// pattern in millimetres. The ribbon has its own ribbed weave in
// place of the large pressure-garment creases on this chart.
export function webbing(part,n,coords){
 const x=[0,1,1,0,1,0],y=[0,0,1,0,1,1]
 return weave(part,'hut',0,i=>{
  const cell=Math.floor(i/6)
  const [length,width]=coords(cell%n+x[i%6],Math.floor(cell/n)+y[i%6])
  return [length/1270,(width+12.5)/409]
 })
}
