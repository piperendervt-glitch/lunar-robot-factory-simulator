// The reference PNGs use a single IDAT with filter type 0. Keep both 16-bit
// samples of depth + alpha intact, including when measuring depth steps.
import {crc32,deflateSync,inflateSync} from 'node:zlib'
import {readFileSync,writeFileSync} from 'node:fs'

const signature=Buffer.from([137,80,78,71,13,10,26,10])
function chunk(tag,data=Buffer.alloc(0)){
 const buf=Buffer.alloc(12+data.length)
 buf.writeUInt32BE(data.length)
 buf.write(tag,4)
 data.copy(buf,8)
 buf.writeUInt32BE(crc32(buf.subarray(4,-4)),buf.length-4)
 return buf
}
export function png(path,size,depth,pixels){
 const header=Buffer.alloc(13)
 header.writeUInt32BE(size);header.writeUInt32BE(size,4)
 header[8]=depth?16:8
 header[9]=depth?4:6 // grayscale with alpha, or RGBA
 const rows=Buffer.alloc((4*size+1)*size)
 for(let y=0;y<size;y++)pixels.copy(rows,y*(4*size+1)+1,y*4*size,(y+1)*4*size)
 writeFileSync(path,Buffer.concat([signature,chunk('IHDR',header),chunk('IDAT',deflateSync(rows)),chunk('IEND')]))
}

// Only read our own unedited references. Candidate images go through Pillow.
export function reference(path,size,depth){
 const file=readFileSync(path)
 const invalid=()=>{throw new Error('Unexpected reference format in '+path+'. Run export.mjs again.')}
 if(!file.subarray(0,8).equals(signature)||file.readUInt32BE(16)!==size||file.readUInt32BE(20)!==size||
    file[24]!== (depth?16:8)||file[25]!== (depth?4:6)||file.toString('ascii',37,41)!=='IDAT')invalid()
 const rows=inflateSync(file.subarray(41,41+file.readUInt32BE(33)))
 const stride=4*size+1,pixels=Buffer.alloc(size*size*4)
 if(rows.length!==stride*size)invalid()
 for(let y=0;y<size;y++){
  if(rows[y*stride]!==0)invalid()
  rows.copy(pixels,y*size*4,y*stride+1,(y+1)*stride)
 }
 return pixels
}
