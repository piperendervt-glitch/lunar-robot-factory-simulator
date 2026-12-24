// Try the spacewalk in VR at once, without flying a crew in first.
// node tests/vr60-walk.mjs [first|base], then open the printed address.
// It uses its own port, so the saves of the game at port 8080 are not touched.
// Every start of this server gives a fresh world.
import {createServer} from 'node:http'
import {execFileSync} from 'node:child_process'
import {existsSync,readFileSync} from 'node:fs'
import {preset} from '../src/graphics.mjs'
import {recode} from '../src/save-text.mjs'
import {SAVE_VERSION} from '../src/sim.mjs'

const name=process.argv[2]||'first',port={first:8086,base:8087}[name]
if(!port)throw Error('first or base')
const file=new URL('../logs/vr60/'+name+'.json',import.meta.url)
if(!existsSync(file))execFileSync(process.execPath,['tests/vr60-worlds.mjs','logs/vr60',name],{cwd:new URL('..',import.meta.url),stdio:'inherit'})
const world=readFileSync(file,'utf8'),prefix='lrfs'+SAVE_VERSION+'.',id=name+Date.now()
const seed=`<script>if(sessionStorage.walk!=='${id}'){
 const store=${JSON.stringify({[prefix+'world']:recode(world,false),[prefix+'graphics']:JSON.stringify(preset('photoreal')),[prefix+'menus']:'"detail"'}).replaceAll('<','\\u003c')}
 localStorage.clear()
 for(const k in store)localStorage[k]=store[k]
 sessionStorage.walk='${id}'
}</script>`
const html=readFileSync(new URL('../play/LunarRobotFactorySimulator.html',import.meta.url),'utf8')
const page=Buffer.from(html.replace('<title>',()=>seed+'<title>'))
createServer((req,res)=>{
 if(![`127.0.0.1:${port}`,`localhost:${port}`].includes(req.headers.host)||req.method!=='GET'||req.url!=='/')return res.writeHead(404).end()
 res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Content-Length':page.length,'X-Content-Type-Options':'nosniff'})
 res.end(page)
}).listen(port,'127.0.0.1',()=>console.log('PCVR · http://127.0.0.1:'+port+'/'))
