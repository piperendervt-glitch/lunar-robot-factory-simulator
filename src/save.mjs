import {MIN_SAVE,SAVE_VERSION,restorePower} from './sim.mjs'
import {legacyOperator} from './control-voice.mjs'

// A late polar survey can outgrow a browser's per-origin storage even
// though the simulation still fits in memory. Keep the synchronous save
// on page exit. In the fallback only, store two ASCII codes per UTF-16
// unit (0x100..0x40ff), and escape non-ASCII units, including surrogates.
// v32 also fits triples of common JSON characters in 0x4100..0xc0ff.
// Numeric terrain records dominate late missions. Leave prior save slots
// untouched and support their two-character coding without any rounding.
const alphabet='0123456789.-,":e{}[]trufalsnoyix'
const codes=new Int8Array(128).fill(-1)
for(let i=0;i<alphabet.length;i++)codes[alphabet.charCodeAt(i)]=i
function recode(s,unpack){
 const buf=new Uint16Array(8192)
 const chunk=n=>String.fromCharCode.apply(null,buf.subarray(0,n))
 let out=unpack?'':'~',n=0
 for(let i=unpack?1:0;i<s.length;i++){
  const a=s.charCodeAt(i)
  if(unpack){
   if(a<128)buf[n++]=a
   else if(a===128&&i+1<s.length)buf[n++]=s.charCodeAt(++i)
   else if(a>=256&&a<16640){buf[n++]=(a-256)>>7;buf[n++]=a&127}
   else if(a>=0x4100&&a<=0xc0ff){
    const v=a-0x4100
    buf[n++]=alphabet.charCodeAt(v>>10)
    buf[n++]=alphabet.charCodeAt((v>>5)&31)
    buf[n++]=alphabet.charCodeAt(v&31)
   }else throw Error('Invalid packed save')
  }else if(a>=128){
   buf[n++]=128;buf[n++]=a
  }else if(codes[a]>=0&&codes[s.charCodeAt(i+1)]>=0&&codes[s.charCodeAt(i+2)]>=0){
   buf[n++]=0x4100+(codes[a]<<10)+(codes[s.charCodeAt(i+1)]<<5)+codes[s.charCodeAt(i+2)]
   i+=2
  }else if(s.charCodeAt(i+1)<128){
   buf[n++]=256+(a<<7)+s.charCodeAt(++i)
  }else buf[n++]=a
  if(n>=buf.length-2){out+=chunk(n);n=0}
 }
 return out+chunk(n)
}

export function writeMission(store,world){
 const json=JSON.stringify(world)
 try{store(json)}
 catch(e){
  if(!world||e.name!=='QuotaExceededError')throw e
  store(recode(json,false))
 }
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
    if(w.v!==v||!w.teleop||!w.terrain||!w.accounts||!Array.isArray(w.rovers))return {unavailable:v}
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
