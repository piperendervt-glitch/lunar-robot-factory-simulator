// Between the page and a rover elsewhere. Mounted only by serve-vr.mjs --rover.
// It passes messages on and decides nothing: when the page closes, orders end,
// and the rover stops itself.
//   GET  /rover/        is the bridge there, and has a rover called?
//   GET  /rover/stream  reports, as server-sent events. One driver at a time.
//   POST /rover/order   one order
import {createSocket} from 'node:dgram'
import {fileURLToPath} from 'node:url'
import {seal,open,secret} from '../rover/seal.mjs'
import {readOrder,readReport} from '../src/rover-link.mjs'
export const keyFile=fileURLToPath(new URL('../private/rover-key.txt',import.meta.url))
const fail=(status,text)=>{throw Object.assign(Error(text),{status})}
function body(req,limit=2048){
 if(req.headers['content-type']?.split(';')[0].trim()!=='application/json')fail(415,'Expected application/json')
 return new Promise((done,reject)=>{
  const chunks=[];let size=0
  req.on('error',reject);req.on('data',c=>{size+=c.length;if(size<=limit)chunks.push(c)})
  req.on('end',()=>{if(size>limit)return reject(Object.assign(Error('Too large'),{status:413}));try{done(JSON.parse(Buffer.concat(chunks)))}catch{reject(Object.assign(Error('Invalid JSON'),{status:400}))}})
 })
}
// listen: address for rovers. Only this computer unless said otherwise.
export async function roverDesk({port=47800,listen='127.0.0.1',key=keyFile}={}){
 const secretKey=secret(key,true),socket=createSocket('udp4');let rover=null,driver=null
 socket.on('message',(bytes,from)=>{
  const r=readReport(open(secretKey,'report',bytes));if(!r)return
  const now=Date.now()
  // A copy of an old report must not draw the orders to another address.
  if(rover&&(r.n===rover.n?r.t<=rover.t:now-rover.at<1000))return
  rover={n:r.n,t:r.t,at:now,address:from.address,port:from.port}
  if(driver&&driver.writableLength<65536)driver.write('data: '+JSON.stringify(r)+'\n\n')
 })
 socket.on('error',error=>console.error('Rover link · '+error.message))
 await new Promise((ok,no)=>{socket.once('error',no);socket.bind(port,listen,()=>{socket.off('error',no);ok()})})
 const at=socket.address()
 return {port:at.port,close(){driver?.end();socket.close()},async request(req,res){
  const send=(status,value)=>res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}).end(JSON.stringify(value))
  try{
   const {method,headers,url}=req
   // serve-vr has already compared Host with its own address.
   if(headers.origin!=='http://'+headers.host&&!(method==='GET'&&headers.origin===undefined))fail(403,'Invalid origin')
   if(headers['sec-fetch-site']&&!['same-origin','none'].includes(headers['sec-fetch-site']))fail(403,'Cross-site request')
   if(method==='GET'&&url==='/rover/')return send(200,{rover:true,heard:!!rover&&Date.now()-rover.at<2000,busy:!!driver})
   if(method==='GET'&&url==='/rover/stream'){
    if(driver)fail(409,'Another page is driving')
    driver=res;res.on('close',()=>{if(driver===res)driver=null})
    res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.socket?.setNoDelay(true);res.write(': open\n\n');return
   }
   if(method==='POST'&&url==='/rover/order'){
    const m=readOrder(await body(req));if(!m)fail(400,'Not an order');if(!driver)fail(409,'No page is listening')
    if(rover)socket.send(seal(secretKey,'order',m),rover.port,rover.address,()=>{})
    return res.writeHead(204).end()
   }
   fail(404,'Unknown route')
  }catch(error){
   if(!error.status)console.error('Rover link · '+error.message)
   if(res.headersSent)return res.end()
   if(!req.complete){res.setHeader('Connection','close');req.resume()}
   send(error.status||500,{error:error.status?error.message:'The link failed'})
  }
 }}
}
