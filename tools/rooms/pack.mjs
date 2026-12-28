// The file of a baked room. bake.mjs writes it with packed(). To bring an
// older file to this layout: node tools/rooms/pack.mjs home
import {readFileSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {kinds,encode} from '../../src/room-pack.mjs'
const plain=a=>new Uint8Array(a.buffer,a.byteOffset,a.byteLength)
export function packed(head,arrays){
 head={...head,packed:1};const buf=[];let at=0
 for(const [k,a] of Object.entries(arrays)){
  const b=Buffer.from(kinds[k]?encode(k,a):plain(a))
  head[k]=[at,a.length];const pad=(4-b.length%4)%4
  buf.push(b,Buffer.alloc(pad));at+=b.length+pad
 }
 const text=Buffer.from(JSON.stringify(head)),pad=Buffer.alloc((4-text.length%4)%4,32),first=Buffer.alloc(4);first.writeUInt32LE(text.length+pad.length)
 return gzipSync(Buffer.concat([first,text,pad,...buf]),{level:9,memLevel:9})
}
if(process.argv[1]?.endsWith('pack.mjs'))for(const name of process.argv.slice(2)){
 const file=new URL('../../src/rooms/'+name+'.bin',import.meta.url),z=readFileSync(file),b=gunzipSync(z),ab=b.buffer.slice(b.byteOffset,b.byteOffset+b.length)
 const n=new DataView(ab).getUint32(0,true),head=JSON.parse(new TextDecoder().decode(new Uint8Array(ab,4,n))),arrays={}
 if(head.packed){console.log(name,'is packed already');continue}
 for(const [k,v] of Object.entries(head))if(Array.isArray(v)&&v.length===2&&(kinds[k]||/^floor\d$/.test(k))){const Kind=kinds[k]?.[0]||Int16Array;arrays[k]=new Kind(ab,4+n+v[0],v[1])}
 const out=packed(head,arrays);writeFileSync(file,out);console.log(name,z.length,'to',out.length)
}
