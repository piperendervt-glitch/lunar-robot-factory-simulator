import * as T from 'three'

// The full walking suit has about 700,000 triangle corners. Share the
// skin transform across a seam only when every source attribute agrees,
// including the dust film and bone weights. Hash collisions simply
// leave an additional copy in the index.
export function indexedSkin(g){
 const n=g.attributes.position.count
 const keys=new Int32Array(65536),ids=new Uint32Array(n)
 const p=g.attributes.position.array
 const attrs=Object.values(g.attributes)
 let used=0
 for(let i=0;i<n;i++){
  const j=3*i
  const key=((p[j]*32768|0)^Math.imul(8191,p[j+1]*32768|0)^Math.imul(421,p[j+2]*32768|0))&65535
  let k=keys[key]-1
  if(k>=0)match:for(let a=0;a<attrs.length;a++){
   const {array:v,itemSize:size}=attrs[a]
   for(let c=0;c<size;c++)if(v[size*i+c]!==v[size*k+c]){
    k=-1
    break match
   }
  }
  if(k>=0)ids[i]=k
  else{
   keys[key]=used+1
   for(let a=0;a<attrs.length;a++){
    const {array:v,itemSize:size}=attrs[a]
    for(let c=0;c<size;c++)v[size*used+c]=v[size*i+c]
   }
   ids[i]=used++
  }
 }
 for(const [name,a] of Object.entries(g.attributes))
  g.setAttribute(name,new T.BufferAttribute(a.array.slice(0,used*a.itemSize),a.itemSize,a.normalized))
 return g.setIndex(new T.BufferAttribute(ids,1))
}
