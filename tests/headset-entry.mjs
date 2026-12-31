import assert from 'node:assert/strict'
import {headsetEntry} from '../src/headset-entry.mjs'
import {trialDesk} from '../src/trial-desk.mjs'
import {seenUtc,setSeen} from '../src/future-date.mjs'

const noop=()=>{},D=(en,ja)=>ja
const day=seenUtc()
const saved=['document','window','__QA__','__xrPrepare','location','requestAnimationFrame'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)])
let panel,screen,back,session,requests=0,prepare,events=[]
const loading={
 open(title,options){screen=title;back=options.back},
 close(){screen=back=null}
}
const button=id=>panel.children.find(c=>c.id===id)
const gate=headsetEntry(D,loading,options=>{
 requests++
 const {promise,resolve,reject}=Promise.withResolvers()
 session={...options,resolve,reject}
 return promise
})
const options={
 title:'基地',prepare:valid=>prepare?.(valid),retry:()=>gate.open(options),
 failed:e=>events.push(e.message),ended:()=>events.push('end'),back:()=>events.push('back'),
 reset:()=>events.push('reset'),flat:()=>events.push('flat'),cleanup:()=>events.push('cleanup')
}
try{
 for(const [k] of saved)Object.defineProperty(globalThis,k,{value:undefined,writable:true,configurable:true})
 globalThis.window={addEventListener:noop}
 const home={}
 globalThis.document={
  addEventListener:noop,getElementById:id=>id==='home'?home:null,
  body:{append:box=>{panel=box},classList:{add:noop,remove:noop}},
  createElement:()=>({children:[],append(c){this.children.push(c)},setAttribute:noop,remove(){if(panel===this)panel=null}})
 }
 globalThis.__QA__=true
 const late=gate.open(options)
 assert.equal(requests,1)
 assert.match(screen,/接続/)
 back()
 assert.equal(session.signal.aborted,true)
 assert.deepEqual(events,['cleanup','back'])
 assert.equal(screen,null)
 assert.equal(await gate.open(options),false)
 assert.equal(requests,1)
 let retries=0
 const lateSession=session
 lateSession.endFailed(Error('late end'),()=>{retries++;lateSession.reject(Error('late'))})
 const lateRetry=button('xrEndRetry').onclick
 lateRetry();lateRetry()
 assert.equal(retries,1)
 assert.equal(await late,false)
 assert.ok(!gate.active&&!panel&&!screen)

 // End during beforeSetup or setSession rejects the opening request.
 for(const name of ['beforeSetup','setSession']){
  const request=gate.open(options)
  lateSession.endFailed(Error('stale'),noop)
  assert.ok(!panel)
  session.reject(Error(name))
  assert.equal(await request,false)
  assert.equal(events.at(-1),name)
  assert.ok(!screen&&!gate.active)
 }
 let held=Promise.withResolvers()
 prepare=async valid=>{await held.promise;if(valid())events.push('started')}
 const first=gate.open(options)
 const old=session
 session.ready();session.resolve()
 await Promise.resolve()
 assert.equal(screen,'基地')
 session.warning(true)
 assert.equal(panel.children[0].textContent,'ヘッドセットに映像が出ていません')
 session.warning(false)
 assert.ok(!panel)
 session.warning(true)
 const click=button('xrRetry').onclick
 click();click()
 assert.ok(old.signal.aborted&&!panel)
 assert.equal(requests,4)
 old.ended()
 assert.equal(events.at(-1),'reset')
 assert.equal(requests,4)
 prepare=null
 const retry=button('xrRetry').onclick
 retry();retry()
 assert.equal(requests,5)
 old.warning(true);old.ended()
 held.resolve()
 assert.equal(await first,false)
 assert.ok(!events.includes('started')&&!panel)
 assert.match(screen,/接続/)
 session.ready();session.resolve()
 await Promise.resolve();await Promise.resolve()
 assert.ok(!session.waiting()&&!screen)
 session.warning(true)
 button('xrFlat').onclick()
 assert.ok(!events.includes('flat'))
 // The first end request and a retry both fail. Never start another
 // session or release the PC controls until the end event arrives.
 const endError=Error('end refused')
 session.endFailed(endError,()=>{retries++;session.endFailed(endError,()=>{retries++})})
 assert.ok(gate.active.closing)
 assert.equal(panel.children.length,2)
 assert.equal(await gate.open(options),false)
 assert.equal(requests,5)
 const endRetry=button('xrEndRetry').onclick
 endRetry();endRetry()
 assert.equal(retries,2)
 button('xrEndRetry').onclick()
 assert.equal(retries,3)
 assert.ok(!events.includes('flat')&&!panel&&gate.active.closing)
 session.ended()
 assert.equal(events.at(-1),'flat')
 assert.ok(!gate.active&&!screen&&!panel)
 console.log('PASS XR entry cancellation, two-step retry, late completion, failed end and PC control')

 // Exercise the actual card's iterator, before and after the choice.
 const stage={excursion:()=>({host:{renderer:{}},scene:{userData:{}},preload:noop,*prepare(){}})}
 const desk=trialDesk({D,button:()=>''},stage,{},noop,noop,()=>({}),{loading,enterHeadset:gate.open})
 await desk.action()
 for(const pending of [false,true])for(const sync of [true,false]){
  const reason='test-'+pending+'-'+sync
  let calls=0
  globalThis.__xrPrepare=(_,pressed)=>{
   calls++;assert.equal(pressed,pending)
   if(sync)throw Error(reason)
   return Promise.reject(Error(reason))
  }
  const warn=console.warn
  try{
   console.warn=(name,e)=>{assert.equal(name,'Visit');assert.equal(e.message,reason)}
   if(!pending){
    for(let i=0;i<4;i++)desk.tick(0)
    await Promise.resolve()
   }else{
    const start=desk.action('vr')
    session.ready();session.resolve()
    session.signal.addEventListener('abort',session.ended)
    await start
   }
   assert.equal(calls,1)
   assert.ok(!gate.active&&!screen&&!desk.entered)
   assert.ok(desk.card()[1].includes(reason))
  }finally{console.warn=warn}
  globalThis.__xrPrepare=()=>{calls++;return Promise.resolve()}
  const again=desk.action('vr')
  session.ready();session.resolve()
  assert.ok(await again)
  assert.ok(desk.entered)
  assert.equal(calls,2)
  session.ended()
  await desk.action()
 }
 const stale=Promise.withResolvers()
 globalThis.__xrPrepare=()=>stale.promise
 for(let i=0;i<4;i++)desk.tick(0)
 desk.stop();await desk.action()
 stale.reject(Error('stale'))
 await Promise.resolve()
 assert.ok(!desk.card()[1].includes('stale'))
 desk.stop()
 // Switch after an already prepared headset frame without moving the visitor.
 globalThis.requestAnimationFrame=f=>queueMicrotask(f)
 globalThis.__xrPrepare=()=>Promise.resolve()
 const profile={level:'photoreal',cinematic:true,scale:85,filmTone:false}
 let resume,prepared
 const site={scene:{userData:{}},preload:noop,*prepare(u){prepared=u.graphics}}
 const monitor=trialDesk({D,button:noop},{excursion:()=>site},{},noop,noop,()=>profile,
  {loading,enterHeadset({prepare,flat}){resume=flat;return prepare(()=>true)}})
 await monitor.action()
 for(let i=0;i<6;i++)monitor.tick(0)
 assert.ok(!monitor.view,'do not warm the wrong site before a film or VR choice')
 await monitor.action('vr')
 assert.ok(monitor.entered&&monitor.u.graphics.tourVR)
 const walk=monitor.walk
 await resume()
 assert.ok(monitor.entered&&prepared.cinematic&&!prepared.tourVR)
 assert.equal(monitor.walk,walk)
 assert.equal(monitor.u.renderScale,85)
 assert.equal(monitor.u.graphics.filmTone,false)
 monitor.stop()
 console.log('PASS visit preparation throws and rejections before and after VR selection, stale failure')
}finally{
 setSeen(day)
 for(const [k,d] of saved)if(d)Object.defineProperty(globalThis,k,d);else delete globalThis[k]
}
