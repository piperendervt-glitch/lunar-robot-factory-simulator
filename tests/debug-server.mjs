// Exercise the shipped commands against a fresh directory, including the
// literal URL on the wire (fetch would normalise ".." before sending it).
import assert from 'node:assert/strict'
import {spawn,execFileSync} from 'node:child_process'
import {once} from 'node:events'
import {existsSync,mkdtempSync,readFileSync,readdirSync,rmSync,writeFileSync} from 'node:fs'
import {request} from 'node:http'
import {tmpdir} from 'node:os'
import {basename,dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'
import {markdown,maxReport,maxTag} from '../tools/debug-store.mjs'

const cwd=fileURLToPath(new URL('../',import.meta.url))
const temp=mkdtempSync(join(tmpdir(),'lrfs-report-')),dir=join(temp,'debug-reports')
const options={cwd,windowsHide:true,env:{...process.env,LUNAR_DEBUG_DIR:dir}}
const cli=(...args)=>execFileSync(process.execPath,['tools/debug-report.mjs',...args],{...options,encoding:'utf8'})
const saved=file=>readFileSync(join(dir,file),'utf8')
const jpeg=readFileSync(join(cwd,'src/tex/lander-closed/right.jpg')),gzip=gzipSync('{"v":40,"t":10}')
const date='2020-01-02T03:04:05.000Z'
const tag={id:10,uid:'a-001',created:date,updated:date,text:'見た目が変 | <img>\n[foo](bar)',category:'appearance',
 priority:'normal',status:'open',note:'',position:[12.25,-5,3],normal:[0,0,1],distance:2,
 target:{kind:'rover',id:0,name:{ja:'ローバー 1',en:'Rover 1'},part:'右の車輪',source:'src/view.mjs'},
 camera:{position:[12.25,-5,5],direction:[0,0,-1],vr:true},time:{day:1,clock:'00:00:10',seconds:10},
 start:'moonwalk',quality:{preset:'smooth'},version:'1',build:'test'}
const entry={tag,view:jpeg.toString('base64'),world:gzip.toString('base64')}

async function serve(debug,run){
 const child=spawn(process.execPath,['serve-vr.mjs','0','--no-open',...debug?['--debug']:[]],options)
 const exited=once(child,'exit')
 child.stderr.pipe(process.stderr,{end:false})
 try{
  const out=await Promise.race([once(child.stdout,'data'),exited.then(()=>[])])
  const address=String(out[0]).match(/http:\/\/127\.0\.0\.1:(\d+)\//)
  assert.ok(address,'local preview failed to start')
  const port=Number(address[1]),origin=address[0].slice(0,-1)
  function send(method,url='',value,headers={}){
   return new Promise((resolve,reject)=>{
    const h={'Content-Type':'application/json',...headers}
    if(h.Origin==null&&method!=='GET'&&headers.Origin!==null)h.Origin=origin
    if(h.Origin===null)delete h.Origin
    const req=request({host:'127.0.0.1',port,method,path:url==='/'?url:'/debug/tags'+url,headers:h},res=>{
     const chunks=[]
     res.on('data',part=>chunks.push(part))
     res.on('end',()=>{
      const bytes=Buffer.concat(chunks)
      resolve({status:res.statusCode,bytes,json:()=>JSON.parse(bytes)})
     })
    })
    req.setTimeout(8000,()=>req.destroy(Error('Preview request timed out')))
    req.on('error',reject)
    req.end(value===undefined?undefined:JSON.stringify(value))
   })
  }
  await run(send)
 }finally{
  child.kill()
  await exited
 }
}
try{
 await serve(false,async send=>{
  assert.equal((await send('HEAD','/')).status,200)
  assert.equal((await send('POST','',entry)).status,404)
  assert.equal((await send('GET')).status,404)
  assert.ok(!existsSync(dir))
 })
 await serve(true,async send=>{
  for(const headers of [{Origin:'https://elsewhere.invalid'},{Origin:null},{Origin:'null'},{Host:'elsewhere.invalid'}])
   assert.ok((await send('POST','',entry,headers)).status>=400)
  for(const bad of ['/../2','/%2e%2e/2','/1/../2','/0','/1.2','/-1','/1?x','/9007199254740993'])
   assert.equal((await send('DELETE',bad)).status,404)
  assert.equal((await send('POST','',undefined,{'Content-Length':maxReport+1})).status,413)
  assert.equal((await send('PUT','/1',{text:'x'.repeat(maxTag)},{'Transfer-Encoding':'chunked'})).status,413)
  assert.equal((await send('POST','',{...entry,world:'AAAA'})).status,400)
  assert.equal((await send('POST','',{...entry,tag:{...tag,id:'../1'}})).status,400)
  assert.equal((await send('POST','',{...entry,tag:{...tag,position:['..',1,2]}})).status,400)
  assert.ok(!existsSync(dir),'a rejected request must not create files')
  const created=await send('POST','',entry)
  assert.equal(created.status,200)
  const first={...tag,id:1}
  assert.deepEqual(created.json(),first)
  assert.deepEqual((await send('POST','',entry)).json(),first,'retry')
  assert.deepEqual((await send('GET')).json(),[first])
  assert.deepEqual((await send('GET','/1')).json(),{...entry,tag:first})
  assert.deepEqual((await send('GET','/1/view.jpg')).bytes,jpeg)
  assert.deepEqual(JSON.parse(saved('0001/tag.json')),first)
  assert.deepEqual(readFileSync(join(dir,'0001/world.json.gz')),gzip)
  assert.deepEqual(readdirSync(join(dir,'0001')).sort(),['tag.json','view.jpg','world.json.gz'])
  assert.equal(saved('REPORT.md'),markdown([first]))
  for(const s of ['0001/view.jpg','ローバー 1','12.250','src/view.mjs','見た目が変','<br>'])assert.ok(saved('REPORT.md').includes(s))
  assert.doesNotMatch(saved('REPORT.md'),/<img>|\[foo\]/)
  assert.equal((await send('PUT','/1',{...first,uid:'different'})).status,409)
  const edited={...first,text:'音が変',category:'sound'}
  assert.deepEqual((await send('PUT','/1',edited)).json(),edited)
  assert.ok(saved('REPORT.md').includes('音が変'))
  assert.match(cli(),/音が変/)
  cli('done','1','車輪を直した')
  assert.doesNotMatch(cli(),/音が変/)
  assert.match(cli('show','1'),/車輪を直した/)
  const bundle=join(temp,'export.json')
  writeFileSync(bundle,JSON.stringify({version:1,reports:[entry,{...entry,tag:{...tag,uid:'a-002',text:'浮いている'}}]}))
  cli('import',bundle)
  cli('import',bundle)
  const all=(await send('GET')).json()
  assert.deepEqual(all.map(t=>t.id),[2,1])
  assert.equal(all[1].status,'done')
  assert.equal(all[1].note,'車輪を直した')
  assert.ok(saved('REPORT.md').indexOf('浮いている')<saved('REPORT.md').indexOf('車輪を直した'))
  cli('reopen','1')
  assert.match(cli(),/音が変/)
  assert.equal((await send('DELETE','/2')).status,200)
  assert.ok(!existsSync(join(dir,'0002')))
  assert.doesNotMatch(saved('REPORT.md'),/浮いている/)
 })
 await serve(true,async send=>{
  const next=await send('POST','',{...entry,tag:{...tag,uid:'a-003'}})
  assert.equal(next.json().id,3,'a deleted number is not reused after restart')
 })
}finally{
 assert.equal(dirname(resolve(temp)),resolve(tmpdir()))
 assert.ok(basename(temp).startsWith('lrfs-report-'))
 rmSync(temp,{recursive:true,force:true})
}
console.log('PASS 66 · loopback reports, rejected requests, CLI, import and status')
