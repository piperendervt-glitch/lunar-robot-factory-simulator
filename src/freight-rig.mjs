// These imports arrive as modules on skids. The winch stays with the
// delivery ship; the receiving hoist stays attached to the original hull.
// Neither is an inventory item or a crane for jobs out on the surface.
import {MOON} from './physics.mjs'
import {fittings,freight} from './supply.mjs'
import {reachCheck} from './erection.mjs'

const modules=['mre','extruder','lathe','jackKit']
export const assisted=items=>!!items&&modules.some(k=>items[k])
export const skidModule=k=>modules.includes(k)

// Check both hoists at the same 1.25 design load. The wrist steers a
// tag line (10% side load) at a guide, never the suspended module.
export function crateLift(kg){
 const pull=1.25*kg*MOON.g,brake=pull*.04,guide=.1*kg
 const {ok,torque}=reachCheck(1.2,1,guide)
 return {kg,pull,brake,guide,torque,ok:kg>0&&pull<=200&&brake<=8&&ok}
}
const split=k=>fittings[k].crates||1
const rating=k=>crateLift(fittings[k].mass/split(k))

// Zero means hold position. Check the whole waybill including any
// lightweight parts sharing this bin. Two kits need two distinct lifts.
export function crateLifts(items,kg){
 let count=0,total=0
 for(const [k,n] of Object.entries(items)){
  if(!Object.hasOwn(freight,k)||!Number.isFinite(n)||n<0)return 0
  total+=n*freight[k].mass
  if(!skidModule(k)||!n)continue
  const pieces=n*split(k)
  if(!Number.isSafeInteger(pieces)||!rating(k).ok)return 0
  count+=pieces
 }
 return Math.abs(total-kg)<1e-7?count:0
}

// Bookkeeping only: the stock remains in r.freight, then w.unpacked,
// then w.equipment. Pre-upgrade modules can have unknown timestamps.
function register(w,k){
 const log=w.freightRig??={}
 if(!log[k]){
  const crates=Array.from({length:(w.unpacked[k]||0)*split(k)},()=>
   ({rover:null,loaded:null,received:null,installed:null}))
  log[k]={...rating(k),crates,installed:null}
 }
 return log[k]
}
export function receiveModules(w,r){
 for(const k of modules)if(r.freight[k]){
  const entry=register(w,k),index=w.rovers.indexOf(r)
  for(let i=0;i<r.freight[k]*split(k);i++)
   entry.crates.push({rover:index<0?null:index,loaded:r.loadedAt??null,received:w.t,installed:null})
 }
 delete r.loadedAt
}
export const canFitModule=(w,k)=>w.unpacked[k]>=1&&rating(k).ok
export function fitModule(w,k){
 if(!skidModule(k))return true
 if(!canFitModule(w,k))return false
 // Mate the skids individually as received, then engage the common
 // connectors. No lift of the assembled 260 kg furnace is possible.
 const entry=register(w,k),n=split(k)
 const slots=entry.crates.filter(c=>c.installed==null).slice(0,n)
 if(slots.length!==n)return false
 for(const c of slots)c.installed=w.t
 entry.installed=w.t
 return true
}
