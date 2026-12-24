// Local, read-only preview. Serve one built file, never a directory tree.
//   node serve-vr.mjs [port]        the game, by default at port 8080
//   node serve-vr.mjs 8088 --walk   open the spacewalk trial in Chrome at once
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'

const page=readFileSync(new URL('./play/LunarRobotFactorySimulator.html',import.meta.url))
const walk=process.argv.includes('--walk')
const port=Number(process.argv.slice(2).find(a=>/^\d+$/.test(a))||8080)
const address='http://127.0.0.1:'+port+'/'+(walk?'#moonwalk':'')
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
// Windows finds Chrome by its registered name, wherever it is installed.
function open(){
 console.log('PCVR · '+address)
 if(!walk||process.platform!=='win32')return
 spawn('cmd',['/c','start','','chrome','--new-window',address],{stdio:'ignore',windowsHide:true})
  .on('exit',code=>{if(code)console.log('Open the address above in Chrome.')})
}
// Started twice: the first window still serves the page.
server.on('error',error=>{
 if(error.code!=='EADDRINUSE'||!walk)throw error
 open()
})
server.listen(port,'127.0.0.1',open)
