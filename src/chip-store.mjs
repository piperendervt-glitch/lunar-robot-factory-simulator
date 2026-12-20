import {MOON,SOIL} from './physics.mjs'
import {spaceDoseRate,doseRate,thickness,separation,reactorOutput} from './reactor.mjs'
import {shelter} from './building-space.mjs'
import {dock} from './realism.mjs'
import {record} from './incidents.mjs'
import {solarStorm} from './radio.mjs'
import {consumeChip} from './offload.mjs'

export const electronicKeys=['processor','precision']
const limit={processor:10,precision:20}
export function chipState(){
 return {dock:[],vault:[],used:{processor:0,precision:0},lost:{processor:0,precision:0}}
}
export function receiveChip(w,key,n=1){
 const stock=w.chipStore
 if(!stock||!electronicKeys.includes(key))return
 for(let i=0;i<n;i++)stock.dock.push({key,dose:0})
}
export function takeChip(w,key){
 const store=w.chipStore
 const i=store.dock.findIndex(p=>p.key===key)
 if(i<0)return null
 return store.dock.splice(i,1)[0]
}
export function useChip(w,p){
 w.chipStore.used[p.key]++
 if(p.key==='processor')consumeChip(w,p.key)
}
export const countChips=(lot,key)=>lot.filter(p=>p.key===key).length
// The original installed processors can run without spares. Once the
// replacement pool runs out, shed the high-duty processing tasks.
export function advanced(w){
 const s=w.chipStore
 return !s||electronicKeys.every(k=>!s.used[k]&&!s.lost[k]||w.equipment[k]||s.vault.some(p=>p.key===k))
}
export const shelfLife=(n,used,t)=>used&&t?n*t/(used*MOON.year):null
export const stockDose=(direct,radiation,storm,sand)=>direct+(radiation?spaceDoseRate(storm,sand*SOIL.rho):0)
export function shelfRate(w,site){
 const f=w.fission
 const direct=f?.running?doseRate(separation(site,f),thickness(f.shield),reactorOutput(f,w.sun,w.temp,w)?.kw||0):0
 return stockDose(direct,w.realism.radiation,solarStorm(w.seed,w.t),shelter(w,site)?.sand||0)
}
export function stockStep(w){
 const s=w.chipStore
 for(const key of ['dock','vault']){
  const lot=s[key]
  if(!lot.length)continue
  const rate=shelfRate(w,key==='dock'?dock:s)
  for(let i=lot.length-1;i>=0;i--){
   const p=lot[i]
   p.dose+=rate/60
   if(p.dose<limit[p.key])continue
   if(key==='dock')w.equipment[p.key]--
   s.lost[p.key]++
   if(p.key==='processor')consumeChip(w,p.key)
   lot.splice(i,1)
   w.fixedRev=-1
   record(w,'failure',key,p.key,p.dose)
  }
 }
}
export const protectedStock=w=>!!(w.chipStore?.vault.some(p=>p.key==='processor')&&shelter(w,w.chipStore)?.store)
