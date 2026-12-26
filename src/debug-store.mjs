// Web storage is partitioned by origin. Only the local page may contact the
// report server. file: uses the same archive format through export/import.
const endpoint='/debug/tags'
const localPage=()=>location.protocol==='http:'&&['127.0.0.1','localhost'].includes(location.hostname)
async function api(path='',method='GET',value){
 const res=await fetch(endpoint+path,{method,mode:'same-origin',redirect:'error',cache:'no-store',
  signal:AbortSignal.timeout(12000),headers:value?{'Content-Type':'application/json'}:undefined,
  body:value&&JSON.stringify(value)})
 if(!res.ok)throw Error('HTTP '+res.status)
 return res.json()
}
export async function packWorld(w){
 // Take the snapshot synchronously, before the next simulation tick.
 const stream=new Blob([JSON.stringify(w)]).stream().pipeThrough(new CompressionStream('gzip'))
 const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
 let data=''
 for(let i=0;i<bytes.length;i+=32768)data+=String.fromCharCode(...bytes.subarray(i,i+32768))
 return btoa(data)
}
export function worldFile(data){
 return new Blob([Uint8Array.from(atob(data),ch=>ch.charCodeAt(0))])
}
function openDB(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('lrfs-debug',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('reports',{keyPath:'tag.uid'})
  r.onerror=()=>reject(r.error)
  r.onsuccess=()=>resolve(r.result)
 })
}
// Wait for the transaction, including the quota check, to commit.
async function writeDB(db,change){
 if(!db)throw Error('IndexedDB')
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('reports','readwrite')
  const q=change(tx.objectStore('reports'))
  tx.oncomplete=()=>resolve(q.result)
  tx.onabort=()=>reject(tx.error)
 })
}
const entry=({tag,view,world})=>({tag,view,world})
export function debugStore(changed){
 const rows=new Map()
 let db,online=false,pending=Promise.resolve()
 function serial(fn){
  const job=pending.then(fn)
  pending=job.catch(()=>{})
  return job
 }
 async function store(row,required=false){
  try{
   await writeDB(db,s=>row.deleted&&!row.dirty?s.delete(row.tag.uid):s.put(row))
  }catch(error){if(required)throw error}
  if(row.deleted&&!row.dirty)rows.delete(row.tag.uid)
  else rows.set(row.tag.uid,row)
 }
 const tags=()=>Array.from(rows.values()).filter(r=>!r.deleted).map(r=>r.tag).sort((a,b)=>b.id-a.id)
 const dirty=()=>Array.from(rows.values()).some(r=>r.dirty)
 async function send(row,known){
  const {tag,deleted}=row
  // Match immutable UUIDs, even after an interrupted POST or CLI import.
  if(deleted){
   if(known)await api('/'+known.id,'DELETE')
   return store({...row,dirty:false})
  }
  let saved=known
  if(!saved){
   if(row.remote||!row.world||!row.view)throw Error('Missing report')
   saved=await api('','POST',entry(row))
  }
  if(row.remote||tag.updated>saved.updated)
   saved=await api('/'+saved.id,'PUT',{...tag,id:saved.id})
  await store({...row,tag:saved,dirty:false,remote:true})
 }
 async function connect(){
  if(!localPage())return
  try{
   const remote=new Map((await api()).map(tag=>[tag.uid,tag]))
   online=true
   for(const row of [...rows.values()]){
    const uid=row.tag.uid,known=remote.get(uid)
    remote.delete(uid)
    if(row.dirty){
     try{await send(row,known)}catch{online=false}
    }else if(!known)await store({...row,deleted:true})
    else if(row.tag.updated!==known.updated||row.tag.id!==known.id)
     await store({...row,tag:known,remote:true})
   }
   for(const tag of remote.values())await store({tag,remote:true})
  }catch{online=false}
 }
 const ready=serial(async()=>{
  try{
   db=await openDB()
   for(const row of await writeDB(db,s=>s.getAll()))rows.set(row.tag.uid,row)
  }catch{db=null}
  await connect()
  changed()
 })
 function change(tag,assets,deleted=false){
  return serial(async()=>{
   const old=rows.get(tag.uid)
   const row={...old,...assets,tag:{...tag,updated:new Date().toISOString()},dirty:true,deleted}
   let durable=true
   try{await store(row,true)}catch{durable=false}
   if(localPage()){
    try{
     const known=old?.remote?old.tag:deleted?(await api()).find(t=>t.uid===tag.uid):null
     await send(row,known)
     online=true
     changed()
     return true
    }catch{online=false}
   }
   if(!durable)throw Error('Storage unavailable')
   changed()
   return false
  })
 }
 async function full(tag){
  const row=rows.get(tag.uid)
  if(row?.world&&row.view)return entry(row)
  const info=await api('/'+tag.id)
  if(info.tag.uid!==tag.uid)throw Error('Report changed')
  return {...info,tag}
 }
 let syncing=false
 async function sync(){
  if(syncing)return
  syncing=true
  const unsent=dirty()
  try{await serial(connect);changed(unsent&&online&&!dirty())}finally{syncing=false}
 }
 const retry=()=>{if(dirty()||!online)sync()}
 const timer=localPage()?setInterval(retry,15000):null
 if(localPage())window.addEventListener('online',retry)
 return {ready,tags,full,sync,change,dirty,get online(){return online},
  dispose(){clearInterval(timer);window.removeEventListener('online',retry);pending.then(()=>db?.close())},
  image(tag){
   const image=rows.get(tag.uid)?.view
   return image?'data:image/jpeg;base64,'+image:endpoint+'/'+tag.id+'/view.jpg'
  },
  async export(){
   const reports=[]
   for(const tag of tags())reports.push(await full(tag))
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify({version:1,reports})],{type:'application/json'}))
   a.download='lunar-debug-'+new Date().toISOString().slice(0,10)+'.json'
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  }}
}
