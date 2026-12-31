// Local preview. Serve one built file, never a directory tree.
//   node serve-vr.mjs [port]        the game, by default at port 8080
//   node serve-vr.mjs 8088 --walk   open the spacewalk trial in Chrome at once
//   node serve-vr.mjs 8087 --visit  open the visit to the projected base in Chrome
//   node serve-vr.mjs 8087 --arrival the visit that begins aboard the crew shuttle
//   node serve-vr.mjs 8087 --visit --record  the same, and keep movements and
//                                   microphone of a visit in recordings/
//   node serve-vr.mjs 8087 --visit --vlog  head and hands only, no microphone
//   node serve-vr.mjs 8090 --rover  open the Earth test yard with a link to a rover;
//                                   --rover-listen 0.0.0.0 lets one call from elsewhere
//   node serve-vr.mjs 8089 --debug  enable local reports and open developer mode
//   node serve-vr.mjs 8131 --checks the system tests with the debug saves of
//                                   private/debug-saves, and their results
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
import {ensurePage} from './tools/page.mjs'

const debug=process.argv.includes('--debug')
const reports=debug&&(await import('./tools/debug-http.mjs')).debugRequest
const vlog=process.argv.includes('--vlog'),withVoice=process.argv.includes('--record')
if(vlog&&withVoice)throw Error('Use --vlog or --record, never both.')
const recording=withVoice||vlog,mode=vlog?'vlog':withVoice?'voice':'off'
const records=recording&&(await import('./tools/play-http.mjs')).recordRequest
const distant=process.argv.includes('--rover'),option=(name,other)=>{const i=process.argv.indexOf(name);return i<0?other:process.argv[i+1]}
const testing=process.argv.includes('--checks')
const checks=testing&&(await import('./tools/checks-http.mjs')).checksRequest
const qa=(debug||recording||distant||testing)&&process.argv.includes('--qa')
// The game page is built here when it is missing or older than the source.
const built=readFileSync(qa?new URL('./play/qa.html',import.meta.url):ensurePage())
// Only a page that comes with the debug saves offers the tests.
const flags=(testing?'<meta name="debug-saves" content="on">':'')+(vlog?'<meta name="lunar-vlog" content="on">':'')
const page=flags?Buffer.from(built.toString('utf8').replace('<meta charset="utf-8">',()=>'<meta charset="utf-8">'+flags)):built
const walk=process.argv.includes('--walk'),arrival=process.argv.includes('--arrival'),visit=arrival||process.argv.includes('--visit')
const port=Number(process.argv.slice(2).find((a,i,all)=>/^\d+$/.test(a)&&!all[i-1]?.startsWith('--rover-'))||8080)
const quiet=process.argv.includes('--no-open')
const diagnostics=process.argv.includes('--xrdiag')
const launch=!quiet&&(debug||walk||visit||distant||testing)
let bridge=null
const server=createServer((req,res)=>{
 const here=server.address().port
 const local=['127.0.0.1:'+here,'localhost:'+here].includes(req.headers.host)
 if((debug||recording||distant||testing)&&local&&req.url==='/favicon.ico'&&req.method==='GET')return res.writeHead(204).end()
 if(reports&&local&&req.url.startsWith('/debug/'))return reports(req,res)
 if(bridge&&local&&req.url.startsWith('/rover/'))return bridge.request(req,res)
 if(records&&local&&req.url.startsWith('/record/'))return records(req,res,vlog)
 if(checks&&local&&req.url.startsWith('/checks/'))return checks(req,res)
 if(!local||!['GET','HEAD'].includes(req.method)||!['/','/?xrdiag=1'].includes(req.url)){
  res.writeHead(404).end()
  return
 }
 if(debug||recording||distant||testing)res.setHeader('X-Frame-Options','DENY')
 if(vlog)res.setHeader('Permissions-Policy','microphone=()')
 res.setHeader('X-Lunar-Recording',mode)
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store',
  'Content-Length':page.length,'X-Content-Type-Options':'nosniff'})
 res.end(req.method==='GET'?page:undefined)
})
// Windows finds Chrome by its registered name, wherever it is installed.
function open(){
 const address='http://127.0.0.1:'+(server.address()?.port||port)+(diagnostics?'/?xrdiag=1':'/')+(debug?'#debug':testing?'#checks':arrival?'#arrival':visit?'#visit':walk?'#moonwalk':distant?'#testyard':'')
 console.log('PCVR · '+address)
 if(!launch||process.platform!=='win32')return
 spawn('cmd',['/c','start','','chrome','--new-window',address],{stdio:'ignore',windowsHide:true})
  .on('exit',code=>{if(code)console.log('Open the address above in Chrome.')})
}
// Reuse a launcher only for the same recording policy. In particular,
// a Vlog must never open a tab served by an earlier microphone session.
server.on('error',async error=>{
 if(error.code!=='EADDRINUSE'||!launch)throw error
 const same=await fetch('http://127.0.0.1:'+port+'/',{method:'HEAD',redirect:'error',signal:AbortSignal.timeout(3000)})
  .then(r=>r.ok&&r.headers.get('X-Lunar-Recording')===mode,()=>false)
 if(!same){
  console.error('Close the other black window of the game first, then start this again.\n先に開いているゲームの黒い窓を閉じてから、もう一度開いてください。')
  process.exit(1)
 }
 open()
})
server.listen(port,'127.0.0.1',async()=>{
 if(distant){
  const {roverDesk}=await import('./tools/rover-http.mjs')
  bridge=await roverDesk({port:Number(option('--rover-port',47800)),listen:option('--rover-listen','127.0.0.1'),key:option('--rover-key')})
  console.log('Rover link · waiting on UDP '+option('--rover-listen','127.0.0.1')+':'+bridge.port)
 }
 open()
})
