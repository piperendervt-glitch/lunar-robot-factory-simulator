// Mounted only by serve-vr.mjs --debug. No arbitrary paths, CORS or uploads
// outside the three fields of a report.
import {add,check,edit,list,maxReport,maxTag,picture,remove,report} from './debug-store.mjs'

export function body(req,limit){
 check(req.headers['content-type']?.split(';')[0].trim()==='application/json',415,'Expected application/json')
 check(Number(req.headers['content-length']||0)<=limit,413,'Request too large')
 return new Promise((resolve,reject)=>{
  const chunks=[]
  let size=0
  req.on('error',reject)
  req.on('data',chunk=>{
   if(size>limit)return
   size+=chunk.length
   if(size>limit)reject(Object.assign(Error('Request too large'),{status:413}))
   else chunks.push(chunk)
  })
  req.on('end',()=>{
   if(size>limit)return
   try{resolve(JSON.parse(Buffer.concat(chunks)))}
   catch{reject(Object.assign(Error('Invalid JSON'),{status:400}))}
  })
 })
}
export async function debugRequest(req,res){
 const send=(status,value,jpeg=false)=>{
  const bytes=jpeg?value:Buffer.from(JSON.stringify(value))
  res.writeHead(status,{
   'Content-Type':jpeg?'image/jpeg':'application/json; charset=utf-8','Content-Length':bytes.length,
   'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'
  }).end(bytes)
 }
 try{
  const {method,headers}=req
  // serve-vr has already checked Host against its own bound port. Chrome
  // normally omits Origin for same-origin GET. Every write must provide it.
  check(req.headersDistinct.host?.length===1&&(req.headersDistinct.origin?.length||0)<=1,403)
  check(headers.origin==='http://'+headers.host||method==='GET'&&headers.origin===undefined,403,'Invalid origin')
  check(!headers['sec-fetch-site']||['same-origin','none'].includes(headers['sec-fetch-site']),403,'Cross-site request')
  const match=/^\/debug\/tags(?:\/([1-9]\d{0,8})(\/view\.jpg)?)?$/.exec(req.url)
  check(match,404,'Unknown route')
  const id=Number(match[1])
  if(method==='GET'){
   if(match[2])return send(200,picture(id),true)
   return send(200,id?report(id):list())
  }
  check(!match[2],405,'Read only')
  if(method==='POST'&&!id)return send(200,add(await body(req,maxReport)))
  if(method==='PUT'&&id)return send(200,edit(id,await body(req,maxTag)))
  if(method==='DELETE'&&id)return send(200,remove(id))
  check(false,405,'Unsupported method')
 }catch(error){
  if(!error.status)console.error(error)
  if(!req.complete){res.setHeader('Connection','close');req.resume()}
  send(error.status||500,{error:error.status?error.message:'Could not access the report files'})
 }
}
