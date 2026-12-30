// Local check of the way into the headset. Serves the frozen game page with a recorder added; writes log.txt here.
import {createServer} from 'node:http'
import {readFileSync,appendFileSync} from 'node:fs'
import {spawn} from 'node:child_process'
const at=n=>new URL(n,import.meta.url),port=+(process.argv[2]||8095)
const page=readFileSync(at('../../work/play/LunarRobotFactorySimulator.html')),mark=Buffer.from('<meta charset="utf-8">'),cut=page.indexOf(mark)+mark.length
if(cut<mark.length)throw Error('page start not found')
const game=k=>Buffer.concat([page.subarray(0,cut),Buffer.from(`<script src="/spy.js" data-kind="${k}"></script>`),page.subarray(cut)])
const clock=()=>new Date().toLocaleTimeString('ja-JP',{hour12:false})
createServer((q,r)=>{
 if(!['127.0.0.1:'+port,'localhost:'+port].includes(q.headers.host))return r.writeHead(404).end()
 const u=new URL(q.url,'http://127.0.0.1'),give=(type,b)=>{r.writeHead(200,{'Content-Type':type+'; charset=utf-8','Cache-Control':'no-store'});r.end(b)}
 if(q.method==='POST'&&u.pathname==='/log'){
  let s='';q.on('data',d=>{if(s.length<2e6)s+=d});q.on('end',()=>{appendFileSync(at('log.txt'),s.split('\n').map(l=>clock()+' ['+(u.searchParams.get('kind')||'').replace(/[^\w-]/g,'')+'] '+l).join('\n')+'\n');r.writeHead(204).end()});return
 }
 if(u.pathname==='/')return give('text/html',readFileSync(at('menu.html')))
 if(u.pathname==='/spy.js')return give('text/javascript',readFileSync(at('spy.js')))
 if(u.pathname==='/game-old'||u.pathname==='/game-new')return give('text/html',game(u.pathname.slice(1)))
 r.writeHead(404).end()
}).listen(port,'127.0.0.1',()=>{
 const a=`http://127.0.0.1:${port}/`;console.log('VR check: '+a+'  (close this window to stop)')
 if(!process.argv.includes('--no-open'))spawn('cmd',['/c','start','','chrome','--new-window',a],{stdio:'ignore',windowsHide:true})
})
