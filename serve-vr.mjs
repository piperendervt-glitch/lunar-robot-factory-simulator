// Local, read-only preview. Serve one built file, never a directory tree.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'

const page=readFileSync(new URL('./play/LunarRobotFactorySimulator.html',import.meta.url))
const port=Number(process.argv[2]||8080)
const server=createServer((req,res)=>{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)||
    !['GET','HEAD'].includes(req.method)||req.url!=='/'){
  res.writeHead(404).end()
  return
 }
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
  'Content-Length':page.length,'X-Content-Type-Options':'nosniff'})
 res.end(req.method==='GET'?page:undefined)
})
server.listen(port,'127.0.0.1',()=>console.log('PCVR · http://127.0.0.1:'+port+'/'))
