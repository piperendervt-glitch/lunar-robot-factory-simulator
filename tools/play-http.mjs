// Keeps a recorded visit on this computer. Mounted only by serve-vr.mjs
// --record or --vlog. The latter accepts only the motion log and uses a
// separate route. Every piece says where it belongs, so one sent twice, or
// after this server was started again, does no harm.
import {closeSync,existsSync,mkdirSync,openSync,fstatSync,statfsSync,writeSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {voice} from '../src/play-lines.mjs'

export const folder=resolve(process.env.LUNAR_RECORD_DIR||fileURLToPath(new URL('../recordings',import.meta.url)))
export const maxPiece=8<<20
const maxFile=0xf0000000 // a WAV file counts its bytes in 32 bits
const head=44
export function wavHead(bytes){
 const b=Buffer.alloc(head),{rate,bytes:n}=voice
 b.write('RIFF',0);b.writeUInt32LE(head-8+bytes,4);b.write('WAVEfmt ',8);b.writeUInt32LE(16,16)
 b.writeUInt16LE(1,20);b.writeUInt16LE(1,22);b.writeUInt32LE(rate,24);b.writeUInt32LE(rate*n,28)
 b.writeUInt16LE(n,32);b.writeUInt16LE(8*n,34);b.write('data',36);b.writeUInt32LE(bytes,40)
 return b
}
// Returns how much of the file is kept now. The page goes on from there.
export function append(id,name,at,piece){
 const dir=join(folder,id),wav=name==='voice.wav',skip=wav?head:0
 mkdirSync(dir,{recursive:true})
 const path=join(dir,name),fd=openSync(path,existsSync(path)?'r+':'w+')
 try{
  const size=Math.max(0,fstatSync(fd).size-skip)
  if(at>size||at+piece.length<=size||at+piece.length>maxFile)return size
  const rest=piece.subarray(size-at)
  for(let n=0;n<rest.length;)n+=writeSync(fd,rest,n,rest.length-n,skip+size+n)
  if(wav)writeSync(fd,wavHead(size+rest.length),0,head,0)
  return size+rest.length
 }finally{closeSync(fd)}
}
const fail=(status,text)=>{throw Object.assign(Error(text),{status})}
function body(req){
 if(req.headers['content-type']!=='application/octet-stream')fail(415,'Expected application/octet-stream')
 if(Number(req.headers['content-length']||0)>maxPiece)fail(413,'Piece too large')
 return new Promise((done,reject)=>{
  const chunks=[];let size=0
  req.on('error',reject)
  req.on('data',c=>{size+=c.length;if(size>maxPiece)reject(Object.assign(Error('Piece too large'),{status:413}));else chunks.push(c)})
  req.on('end',()=>done(Buffer.concat(chunks)))
 })
}
export async function recordRequest(req,res,vlog=false){
 const send=(status,value)=>{
  const bytes=Buffer.from(JSON.stringify(value))
  res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Content-Length':bytes.length,
   'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}).end(bytes)
 }
 try{
  // serve-vr has checked Host. A write must also name this page as its origin.
  const {method,headers}=req
  if(headers.origin!=='http://'+headers.host&&!(method==='GET'&&headers.origin===undefined))fail(403,'Invalid origin')
  if(headers['sec-fetch-site']&&!['same-origin','none'].includes(headers['sec-fetch-site']))fail(403,'Cross-site request')
  if(req.url==='/record/'){
   if(method!=='GET')fail(405,'Read only')
   mkdirSync(folder,{recursive:true})
   const {bavail,bsize}=statfsSync(folder)
   return send(200,{folder,free:bavail*bsize,vlog})
  }
  // If the server was restarted in a different mode, queued writes from
  // an older tab must never turn a Vlog into a microphone recording.
  const route=vlog?/^\/record\/vlog\/(\d{8}-\d{6})\/(moves\.jsonl)\/(0|[1-9]\d{0,9})$/:
   /^\/record\/(\d{8}-\d{6})\/(voice\.wav|moves\.jsonl)\/(0|[1-9]\d{0,9})$/
  const m=route.exec(req.url)
  if(!m)fail(404,'Unknown route')
  if(method!=='POST')fail(405,'Unsupported method')
  const at=Number(m[3]),data=await body(req)
  const size=append(m[1],m[2],at,data)
  // The display must confirm a successful write, not just a launch.
  if(vlog&&at===0&&size>0)console.log('Vlog · 動きを保存中 / writing motion to',join(folder,m[1],m[2]))
  send(200,{size})
 }catch(error){
  if(!error.status)console.error('Recording · '+error.message)
  if(!req.complete){res.setHeader('Connection','close');req.resume()}
  send(error.status||500,{error:error.status?error.message:'Could not write the recording'})
 }
}
