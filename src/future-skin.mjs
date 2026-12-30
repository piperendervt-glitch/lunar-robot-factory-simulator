import * as T from 'three'

// Read the packed integer attributes through the same byte view. Keep
// floating point comparisons numeric, including the two signs of zero.
function channels(g){
 return Object.entries(g.attributes).map(([name,attr])=>{
  const {array,itemSize}=attr
  const v=array.BYTES_PER_ELEMENT<4?new Uint8Array(array.buffer,array.byteOffset,array.byteLength):array
  return {name,attr,v,size:itemSize*array.BYTES_PER_ELEMENT/v.BYTES_PER_ELEMENT}
 })
}

// Copy one attribute at a time, both for a complete indexed suit and
// for the smaller local tables used by the individual moving parts.
export function copySkin(out,source,vertices,used){
 for(const {name,attr:{array,itemSize,normalized},v,size} of channels(source)){
  const output=new array.constructor(used*itemSize)
  const data=v===array?output:new Uint8Array(output.buffer)
  for(let i=0;i<used;i++)
   for(let c=0;c<size;c++)data[size*i+c]=v[size*vertices[i]+c]
  out.setAttribute(name,new T.BufferAttribute(output,itemSize,normalized))
 }
}

// The full walking suit has about 700,000 triangle corners. Share the
// skin transform across a seam only when every source attribute agrees,
// including the dust film and bone weights. Hash collisions simply
// leave an additional copy in the index.
export function indexedSkin(g){
 const n=g.attributes.position.count
 const keys=new Uint32Array(65536),ids=new Uint32Array(n)
 const p=g.attributes.position.array
 // The previous corner in this bucket either added the current vertex
 // or matched it in every attribute. Save its one-based source index.
 for(let i=0;i<n;i++){
  const j=3*i
  const key=((p[j]*32768|0)^Math.imul(8191,p[j+1]*32768|0)^Math.imul(421,p[j+2]*32768|0))&65535
  ids[i]=keys[key]
  keys[key]=i+1
 }
 for(const {v,size} of channels(g)){
  for(let i=0;i<n;i++){
   const k=ids[i]-1
   if(k<0)continue
   for(let c=0;c<size;c++)if(v[size*i+c]!==v[size*k+c]){
    ids[i]=0
    break
   }
  }
 }
 // Resolve chains in source order. The first corner supplies the data.
 const vertices=new Uint32Array(n)
 let used=0
 for(let i=0;i<n;i++){
  if(ids[i])ids[i]=ids[ids[i]-1]
  else{vertices[used]=i;ids[i]=used++}
 }
 copySkin(g,g,vertices,used)
 return g.setIndex(new T.BufferAttribute(ids,1))
}
