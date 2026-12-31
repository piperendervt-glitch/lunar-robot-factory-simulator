// The record of a visit without a browser: lines, clock, blocks of sound, the
// way to the disk through a server that fails, and what the server refuses.
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import {Worker} from 'node:worker_threads'
import {existsSync,mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs'
import {request} from 'node:http'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {poseOf,handOf,padOf,eyesOf,readLog,clockOf} from '../src/play-lines.mjs'
import {voiceBlocks} from '../src/play-mic.mjs'
import {pieces} from '../src/play-log.mjs'

// The Vlog flag is read at module load, before any saved settings apply.
// Exercise it in a fresh realm without changing the normal suite's page.
const motion=new Worker(new URL('./play-vlog.mjs',import.meta.url))
assert.deepEqual(await once(motion,'exit'),[0])

// Poses come back as the very 32-bit floats that went in.
const r=n=>Math.fround(Math.sin(n*12.9898)*(n%7))
for(let n=1;n<500;n++){
 const t={position:{x:r(n),y:r(n+.1),z:r(n+.2)},orientation:{x:r(n+.3),y:r(n+.4),z:r(n+.5),w:r(n+.6)}}
 assert.deepEqual(JSON.parse(JSON.stringify(poseOf(t))).map(Math.fround),[...Object.values(t.position),...Object.values(t.orientation)].map(v=>v+0))
}
const pad={buttons:[{pressed:true,touched:true,value:1},{pressed:false,touched:true,value:Math.fround(.37)},{pressed:true}],axes:[0,0,Math.fround(-.3),1]}
const hand=JSON.parse(JSON.stringify(handOf({gamepad:pad},null)))
assert.deepEqual(padOf(hand).buttons.map(b=>[b.pressed,b.touched,b.value===undefined?null:Math.fround(b.value)]),[[true,true,1],[false,true,Math.fround(.37)],[true,false,null]])
assert.deepEqual(padOf(hand).axes.map(Math.fround),pad.axes)
assert.equal(handOf(undefined),0);assert.equal(padOf(0),undefined);assert.equal(padOf(handOf({},null)),undefined)
// Eyes 64 mm apart stay so for a head turned by 90° about the vertical axis:
// its own right then points along -z.
const h=Math.SQRT1_2,view=(eye,z)=>({eye,projectionMatrix:[1],transform:{position:{x:1,y:2,z}}})
assert.deepEqual(eyesOf({transform:{position:{x:1,y:2,z:3},orientation:{x:0,y:h,z:0,w:h}},views:[view('left',3.032),view('right',2.968)]}).map(e=>e.at.map(v=>v+0)),
 [[-.032,0,0],[.032,0,0]])
const log=readLog('{"v":1}\n["e",1,"open",null]\n["f",2,0.1,[0],0,0,[1]]\n["a",0,5]\n["f",3,0.1,[0],0,0,[1]]\n["f",4,0.')
assert.equal(log.head.v,1);assert.equal(log.frames.length,2);assert.equal(log.torn,1)
assert.deepEqual(log.frames.map(f=>f.events.length),[1,0])
// A sound card 60 parts in a million slow, reports up to 40 ms late, half a
// second lost at 300 s and one long stall without loss at 600 s.
const wall=s=>7000+1000.06*s+(s>=300?500:0),heard=[]
for(let i=0;i<9000;i++){const s=i/10;heard.push({sample:4800*i,now:wall(s)+40*Math.abs(Math.sin(i*7.7))**3+(s>=600&&s<602?1000*(602-s):0)})}
const clock=clockOf(heard)
for(const s of [0,150,299.8,300,301,599,600,601,700,890])assert.ok(Math.abs(clock.at(48000*s)-wall(s))<3,'clock at '+s+': '+(clock.at(48000*s)-wall(s)))
for(const n of [1234567,20000000])assert.ok(Math.abs(clock.sample(clock.at(n))-n)<1)
assert.ok(Math.abs(clock.lost-554)<45&&clock.latest>1900)

// Sound: blocks of 128 as the browser gives them, a gap, and full scale.
const got=[],b=voiceBlocks(48000);let clockMs=0
b.take(new Float32Array(128),128,()=>clockMs,()=>assert.fail('not yet a block'))
b.on=true
for(let i=1;i<90;i++)b.take(i<50?Float32Array.from({length:128},(_,k)=>k%2?1:-1):undefined,128,()=>i,m=>got.push(m))
assert.equal(got.length,2);assert.equal(got[0].bytes,undefined,'recording begins with a whole block')
assert.equal(got[1].sample,0);assert.equal(got[1].bytes.length,14400);assert.equal(got[1].peak,1)
const v=new DataView(got[1].bytes.buffer),at=n=>v.getUint8(3*n)|v.getUint8(3*n+1)<<8|v.getInt8(3*n+2)<<16
assert.deepEqual([...new Set(Array.from({length:4800},(_,n)=>at(n)))].sort((x,y)=>x-y),[-8388608,0,8388607])

// A server that loses answers and falls over never costs or doubles a byte.
let disk=Buffer.alloc(0),turn=0
const p=pieces(async(at,piece)=>{
 turn++
 if(turn%5===1)throw Error('away')
 assert.ok(at<=disk.length)
 if(at+piece.length>disk.length)disk=Buffer.concat([disk,piece.subarray(disk.length-at)])
 if(turn%5===3)throw Error('answer lost')
 return disk.length
},1000)
const all=[];for(let i=0;i<200;i++){const x=Uint8Array.from({length:i%90*7},(_,k)=>i*31+k);all.push(x);p.add(x);if(i%3===0)await p.flush()}
while(p.waiting)await p.flush()
assert.ok(disk.equals(Buffer.concat(all)))

// The tab can close while the very first packet is still on its way.
// The keepalive covers both packets even if it arrives before the first.
let release,stored=Buffer.alloc(0)
const closing=pieces(async(at,data,last)=>{
 if(!last)await new Promise(resolve=>{release=resolve})
 if(at+data.length>stored.length)stored=Buffer.concat([stored,data.subarray(stored.length-at)])
 return stored.length
})
closing.add(Buffer.from('first'))
const sending=closing.flush()
closing.add(Buffer.from('tail'))
assert.ok(await closing.flush(true))
assert.equal(stored.toString(),'firsttail')
release()
assert.ok(await sending)
assert.equal(closing.waiting,0)
assert.equal(closing.kept,9)

const temp=mkdtempSync(join(tmpdir(),'lrfs-record-')),dir=join(temp,'r'),cwd=fileURLToPath(new URL('../',import.meta.url))
async function serve(args,run){
 const child=spawn(process.execPath,['serve-vr.mjs','0','--no-open',...args],{cwd,windowsHide:true,env:{...process.env,LUNAR_RECORD_DIR:dir}})
 child.stderr.pipe(process.stderr,{end:false})
 const exited=once(child,'exit')
 try{
  const [out]=await Promise.race([once(child.stdout,'data'),exited.then(()=>[''])])
  const origin=String(out).match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
  assert.ok(origin,'server did not start')
  const send=(method,path,value,headers={})=>new Promise((done,reject)=>{
   const q=request({host:'127.0.0.1',port:new URL(origin).port,method,path,headers:{'Content-Type':'application/octet-stream',Origin:origin,...headers}},res=>{
    const c=[];res.on('data',x=>c.push(x));res.on('end',()=>done({status:res.statusCode,headers:res.headers,json:()=>JSON.parse(Buffer.concat(c))}))
   })
   q.setTimeout(8000,()=>q.destroy(Error('timed out')));q.on('error',reject);q.end(value)
  })
  await run(send)
 }finally{child.kill();await exited}
}
const id='20361228-190500',voiceAt=n=>'/record/'+id+'/voice.wav/'+n
try{
 await serve([],async send=>{
  assert.equal((await send('HEAD','/')).headers['x-lunar-recording'],'off')
  assert.equal((await send('GET','/record/')).status,404,'nothing is offered without --record')
  assert.equal((await send('POST',voiceAt(0),'abc')).status,404)
 })
 assert.ok(!existsSync(dir))
 await serve(['--record'],async send=>{
  const about=(await send('GET','/record/')).json()
  assert.equal(about.vlog,false)
  assert.equal((await send('HEAD','/')).headers['x-lunar-recording'],'voice')
  assert.equal((await send('POST','/record/vlog/'+id+'/moves.jsonl/0','{}')).status,404)
  assert.ok(about.free>0&&about.folder===dir)
  for(const path of ['/record/../x/voice.wav/0','/record/20361228-1905/voice.wav/0','/record/'+id+'/other.exe/0','/record/'+id+'/voice.wav/-1','/record/'+id+'/voice.wav','/record/'+id+'/..%2fvoice.wav/0'])
   assert.equal((await send('POST',path,'abc')).status,404,path)
  assert.equal((await send('POST',voiceAt(0),'abc',{Origin:'https://elsewhere.invalid'})).status,403)
  assert.equal((await send('POST',voiceAt(0),'abc',{'Sec-Fetch-Site':'cross-site'})).status,403)
  assert.equal((await send('POST',voiceAt(0),'abc',{'Content-Type':'text/plain'})).status,415)
  assert.equal((await send('POST',voiceAt(0),undefined,{'Content-Length':9e6})).status,413)
  assert.deepEqual(readdirSync(dir),[],'a refused request writes nothing')
  assert.equal((await send('POST',voiceAt(0),'abcdef')).json().size,6)
  assert.equal((await send('POST',voiceAt(0),'abcdef')).json().size,6,'sent twice')
  assert.equal((await send('POST',voiceAt(3),'defghi')).json().size,9,'overlapping')
  assert.equal((await send('POST',voiceAt(99),'zzz')).json().size,9,'a gap is not written')
  assert.equal((await send('POST','/record/'+id+'/moves.jsonl/0','{}\n')).json().size,3)
 })
 await serve(['--record'],async send=>{assert.equal((await send('POST',voiceAt(9),'jkl')).json().size,12,'goes on after a new start')})
 const w=readFileSync(join(dir,id,'voice.wav'))
 assert.equal(w.subarray(44).toString(),'abcdefghijkl');assert.equal(w.readUInt32LE(40),12);assert.equal(w.readUInt32LE(4),w.length-8)
 assert.equal(w.readUInt32LE(24),48000);assert.equal(w.readUInt16LE(34),24)
 assert.equal(readFileSync(join(dir,id,'moves.jsonl'),'utf8'),'{}\n')
 await serve(['--visit','--vlog'],async send=>{
  const headers=(await send('HEAD','/')).headers
  assert.equal(headers['x-lunar-recording'],'vlog')
  assert.equal(headers['permissions-policy'],'microphone=()')
  assert.equal((await send('GET','/record/')).json().vlog,true)
  const second='20361228-190501',root='/record/vlog/'+second+'/'
  for(const path of [voiceAt(0),root+'voice.wav/0',root.replace('/vlog/','/')+'moves.jsonl/0'])
   assert.equal((await send('POST',path,'abc')).status,404)
  const data='{"vlog":true}\n',path=root+'moves.jsonl/0'
  assert.equal((await send('POST',path,data,{Origin:'https://elsewhere.invalid'})).status,403)
  assert.ok(!existsSync(join(dir,second)))
  for(let i=0;i<2;i++)assert.equal((await send('POST',path,data)).json().size,data.length)
  assert.deepEqual(readdirSync(join(dir,second)),['moves.jsonl'])
  assert.equal(readFileSync(join(dir,second,'moves.jsonl'),'utf8'),data)
 })
}finally{rmSync(temp,{recursive:true,force:true})}
console.log('record of a visit ok')
