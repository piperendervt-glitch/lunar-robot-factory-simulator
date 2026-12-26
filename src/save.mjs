import {MIN_SAVE,SAVE_VERSION,restorePower} from './sim.mjs'
import {legacyOperator} from './control-voice.mjs'
import {recode,developerWorld} from './save-text.mjs'

// Estimate the pressure on the whole origin, including older slots and
// other applications. This is advisory only. A write can still succeed
// above the estimate or fail earlier in a restricted browser profile.
export function storageTight(storage,knownKey,knownSize){
 let used=0
 for(let i=0;i<storage.length;i++){
  const key=storage.key(i)
  if(key!==null)used+=key.length+(key===knownKey?knownSize:storage.getItem(key)?.length??0)
 }
 return used>=4*1024*1024
}

// Store a finished text. Returns true if it only fitted in packed form.
export function storeMission(store,text){
 try{store(text)}
 catch(e){
  if(text[0]==='~'||text==='null'||e.name!=='QuotaExceededError')throw e
  store(recode(text,false))
  return true
 }
 return text[0]==='~'
}
// A report may be opened as a developer world, never as a normal mission.
export function writeMission(store,world){
 if(developerWorld(world))throw Error('Developer world')
 return storeMission(store,JSON.stringify(world))
}

// Checked on a menu action, never in the simulation loop. The same clock
// can have different commands, cargo or pending radio traffic.
export function matchesSave(data,world){
 return !!data&&(data[0]==='~'?recode(data,true):data)===JSON.stringify(world)
}

// Read newest first. A deliberate reset in a newer version masks older
// slots. Leave originals intact even when a quota prevents writing a copy.
export function loadMission(read){
 for(let v=SAVE_VERSION;v>=19;v--){
  const prefix='lrfs'+v+'.'
  try{
   const data=read(prefix+'world')
   if(data&&data!=='null'){
    if(v<MIN_SAVE)return {unavailable:v}
    const w=JSON.parse(data[0]==='~'?recode(data,true):data)
    if(developerWorld(w)||w.v!==v||!w.teleop||!w.terrain||!w.accounts||!Array.isArray(w.rovers))return {unavailable:v}
    if(v<37&&!w.operator){
     // Use only the sidecars belonging to this save slot. An unrelated
     // older mission's queue must never be carried into another world.
     const sidecar=key=>{try{return JSON.parse(read(prefix+key))}catch{return null}}
     w.operator=legacyOperator(sidecar('introductions'),sidecar('pendingGuides'),(w.downlink?.report||w).history)
    }
    return {world:restorePower(w),source:v}
   }
   if(read(prefix+'migrated'+(v-1))==='true')break
  }catch{return {unavailable:v}}
 }
 return {}
}
