import {restRock,unpackRock} from './scan-geometry.mjs'

function decode(encoded){
 if(Uint8Array.fromBase64)return Uint8Array.fromBase64(encoded)
 const s=atob(encoded),bytes=new Uint8Array(s.length)
 for(let i=0;i<s.length;i++)bytes[i]=s.charCodeAt(i)
 return bytes
}
// Transfer pixels, not a GPU-backed bitmap. The latter can force the main
// thread to wait for the browser's image compositor inside texSubImage2D.
async function pixels({file,size}){
 const image=await createImageBitmap(new Blob([decode(file)],{type:'image/jpeg'}),
  {imageOrientation:'flipY',colorSpaceConversion:'none',...size})
 try{
  const {width,height}=image
  const ctx=new OffscreenCanvas(width,height).getContext('2d',{willReadFrequently:true})
  ctx.drawImage(image,0,0)
  const data=new Uint8Array(ctx.getImageData(0,0,width,height).data.buffer)
  return {result:{width,height,data},transfer:[data.buffer]}
 }finally{image.close()}
}
function rocks({item,files}){
 const mesh=restRock(item,item.lods.map((lod,i)=>unpackRock(item,lod,decode(files[i]))))
 const transfer=new Set()
 const forms=mesh.forms.map(g=>{
  const {position,normal,uv}=g.attributes
  const fields=[position.array,normal.array,uv.array,g.index.array]
  for(const f of fields)transfer.add(f.buffer)
  return fields
 })
 return {result:{forms,align:mesh.align.toArray(),span:mesh.span.toArray()},transfer:[...transfer]}
}
self.onmessage=async({data})=>{
 const {id}=data
 try{
  const {result,transfer}=data.item?rocks(data):await pixels(data)
  self.postMessage({id,result},transfer)
 }catch(error){self.postMessage({id,error:String(error)})}
}
