import {PlaneGeometry,BufferAttribute} from 'three'
import {SCALE} from './terrain.mjs'

// The full 10 cm working grid is surrounded by closed square rings.
// Match the two boundaries in angular order, including the dense middle
// of each side. A stretched row spanning 100 m could miss the entire
// slope supporting the remote reactor, even when its feet were correct.
export const N=385
const mid=(N-1)/2,segments=128
// Signed metres, relative to the original survey. The shader receives
// the same displacement as the geometry, including when a cut is filled.
export function putHeight(p,disturbed,base,i,dz){
 const z=Math.fround(base[i]+dz)
 if(p.getZ(i)===z&&disturbed.getX(i)===Math.fround(dz))return false
 p.setZ(i,z)
 disturbed.setX(i,dz)
 return true
}
export function axis(i){
 const d=Math.abs(i)-13*SCALE
 return d<=0?i/SCALE:Math.sign(i)*(13+.5*d+d*d/961)
}
export function terrainMesh(){
 const mesh=new PlaneGeometry(1,1,N-1,N-1)
 const indices=Array.from(mesh.index.array),xy=[]
 for(let j=0;j<N;j++)for(let i=0;i<N;i++)xy.push(axis(i-mid),axis(mid-j))
 const first=xy.length/2
 for(let r=50;r<=768;r+=r<100?2:r<600?4:12){
  const outer=xy.length/2,inner=outer-4*segments
  for(let side=0;side<4;side++){
   const row=side*segments
   const out=i=>outer+(row+i)%(4*segments)
   const edge=i=>[i,N-1+i*N,N*N-1-i,(N-1-i)*N][side]
   let k=0
   for(let i=0;i<segments;i++){
    const q=2*i/segments-1
    const [x,y]=[[q,1],[1,-q],[-q,-1],[-1,q]][side]
    xy.push(r*x,r*y)
    const a=out(i),b=out(i+1)
    if(outer===first){
     while(k<N-1&&axis(k+1-mid)/48<=q+1/segments){
      indices.push(edge(k),edge(k+1),a)
      k++
     }
     indices.push(a,edge(k),b)
     if(i===segments-1)while(k<N-1){
      indices.push(edge(k),edge(k+1),b)
      k++
     }
    }else{
     const c=inner+row+i,d=inner+(row+i+1)%(4*segments)
     indices.push(c,d,a,a,d,b)
    }
   }
  }
 }
 mesh.setIndex(indices)
 for(const [name,n] of [['position',3],['normal',3],['uv',2]])
  mesh.setAttribute(name,new BufferAttribute(new Float32Array(n*xy.length/2),n))
 return {mesh,xy:new Float32Array(xy)}
}
