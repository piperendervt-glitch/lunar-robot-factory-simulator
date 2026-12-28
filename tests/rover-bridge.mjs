// Page, bridge and rover as three separate programs on this computer.
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {createSocket} from 'node:dgram'
import {spawn} from 'node:child_process'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {roverDesk} from '../tools/rover-http.mjs'
import {seal,open,secret} from '../rover/seal.mjs'
import {operator} from '../src/rover-remote.mjs'
import {rover as kit} from '../src/earth-rover.mjs'
const dir=mkdtempSync(join(tmpdir(),'rover-')),key=join(dir,'key.txt'),wait=ms=>new Promise(r=>setTimeout(r,ms)),now=()=>performance.now()/1000
const desk=await roverDesk({port:0,key}),server=createServer((q,s)=>desk.request(q,s));await new Promise(r=>server.listen(0,'127.0.0.1',r))
const base='http://127.0.0.1:'+server.address().port
{const k=secret(key),b=seal(k,'order',{a:1});assert.deepEqual(open(k,'order',b),{a:1});assert.equal(open(k,'report',b),null,'not the other way round');b[34]^=1;assert.equal(open(k,'order',b),null);assert.equal(open(k,'order',Buffer.from('x')),null)}
let rover
const call=()=>{rover=spawn(process.execPath,['rover/rover.mjs','--standin','--desk','127.0.0.1:'+desk.port,'--key',key],{stdio:['ignore','pipe','inherit']});rover.out='';rover.stdout.on('data',d=>rover.out+=d)}
try{
 const post=(value,more={})=>fetch(base+'/rover/order',{method:'POST',headers:{'Content-Type':'application/json',Origin:base,...more},body:JSON.stringify(value)}).then(r=>r.status)
 assert.equal(await post({},{Origin:'http://evil.example'}),403);assert.equal(await post({}),400)
 assert.equal((await fetch(base+'/rover/',{headers:{Origin:'http://evil.example'}})).status,403);assert.equal((await fetch(base+'/rover/x')).status,404)
 const good={v:1,n:'x',hail:'h',s:1,t:0,go:true,stop:false,l:0,r:0};assert.equal(await post(good),409,'no orders without a listening page')
 const cut=new AbortController,stream=await fetch(base+'/rover/stream',{signal:cut.signal});assert.equal((await fetch(base+'/rover/stream')).status,409,'one driver only')
 const op=operator({...kit,hail:'page'});let text='',reports=0
 ;(async()=>{try{for await(const c of stream.body){text+=Buffer.from(c).toString();const p=text.split('\n\n');text=p.pop();for(const q of p)if(q.startsWith('data: ')&&op.take(JSON.parse(q.slice(6)),now()))reports++}}catch{}})()
 call()
 let want={go:true};const beat=setInterval(()=>{const m=op.order(want,now());if(m)post(m).catch(()=>{});op.forecast(now())},33)
 for(let i=0;i<60&&!op.status(now()).live;i++)await wait(100)
 assert.ok(op.status(now()).live,'linked');await wait(500);want={go:true,l:.6,r:.6}
 // A stranger without the key shouts at the rover's own desk and changes nothing.
 const stranger=createSocket('udp4');stranger.send(seal(Buffer.alloc(32),'report',{...op.latest,t:1e6,i:1e6}),desk.port,'127.0.0.1');await wait(1500)
 const r=op.latest,s=op.status(now());assert.equal(r.state,'ready');assert.ok(r.rpm[0]>60&&r.odo[0]>.4,'it drives '+r.odo[0]);assert.ok(s.trip<.1,'round trip '+s.trip);assert.ok(op.forecast(now()))
 console.log('three programs: '+reports+' reports, round trip '+(s.trip*1000).toFixed(0)+' ms, forecast off by '+(s.off*1000).toFixed(1)+' mm')
 // The page goes away in the middle of driving.
 clearInterval(beat);cut.abort();stranger.close();await wait(900);assert.ok(/stopped \(link\)/.test(rover.out),rover.out)
}finally{rover?.kill();server.closeAllConnections();server.close();desk.close();await wait(100);rmSync(dir,{recursive:true,force:true})}
console.log('Rover bridge: sealed, one driver, and it stops when the page is gone')
