import {MIN_SAVE,SAVE_VERSION,restorePower} from './sim.mjs'

// A late polar survey can outgrow a browser's per-origin storage even
// though the simulation still fits in memory. Keep the synchronous save
// on page exit. In the fallback only, store two ASCII codes per UTF-16
// unit (0x100..0x40ff), and escape non-ASCII units, including surrogates.
// No rounding, dictionary, separate index or deletion of older slots.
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
   else throw Error('Invalid packed save')
  }else if(a>=128){
   buf[n++]=128;buf[n++]=a
  }else if(s.charCodeAt(i+1)<128){
   buf[n++]=256+(a<<7)+s.charCodeAt(++i)
  }else buf[n++]=a
  if(n>=buf.length-1){out+=chunk(n);n=0}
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
    return {world:restorePower(w),source:v}
   }
   if(read(prefix+'migrated'+(v-1))==='true')break
  }catch{return {unavailable:v}}
 }
 return {}
}
