// Challenges have a place of their own to be saved in, apart from the mission
// under "Continue". The base of a late challenge is several megabytes long and
// would not fit beside a developed mission in the web storage.
function open(){
 return new Promise((resolve,reject)=>{
  const r=indexedDB.open('lrfs-challenge',1)
  r.onupgradeneeded=()=>r.result.createObjectStore('slot')
  r.onerror=()=>reject(r.error)
  r.onsuccess=()=>resolve(r.result)
 })
}
async function run(mode,change){
 const db=await open()
 try{
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction('slot',mode),q=change(tx.objectStore('slot'))
   tx.oncomplete=()=>resolve(q.result)
   tx.onabort=()=>reject(tx.error)
  })
 }finally{db.close()}
}
// kept: the run on file, {id,v,text}. A newer text replaces one that still
// waits, and a write that fails leaves the previous one in place.
export function challengeSlot(failed=()=>{}){
 let kept=null,next,busy=null
 async function flush(){
  while(next!==undefined){
   const row=next;next=undefined
   try{await run('readwrite',s=>row?s.put(row,'run'):s.delete('run'))}
   catch(error){console.error(error);failed()}
  }
  busy=null
 }
 const write=row=>{kept=row;next=row;busy??=flush()}
 const ready=run('readonly',s=>s.get('run')).then(row=>{if(next===undefined&&!kept)kept=row||null},()=>{})
 return {ready,get run(){return kept},keep:write,clear(){write(null)},settled:()=>busy||Promise.resolve()}
}
