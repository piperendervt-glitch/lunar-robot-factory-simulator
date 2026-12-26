import {metalMass,recipes} from './metallurgy.mjs'
import {addParts} from './park-parts.mjs'
import {lead} from './site-lead.mjs'
import {incomingFittings} from './supply.mjs'

// Only build orders consume the quoted parts. A cancelled unit can still
// be on the map while the rover brings its parts home.
function remaining(w){
 const f=w.park
 if(!f?.units.length)return null
 const ids=new Set([f.job,...f.queue||[]].filter(j=>j?.work==='build'&&!j.withdraw).map(j=>j.id))
 let parts=null
 for(const t of f.units)if(ids.has(t.id)&&!t.ready&&!t.fallen){
  addParts(parts??={},t.parts)
  addParts(parts,t.installed,-1)
  addParts(parts,t.staged,-1)
 }
 return parts
}

function quantities(w,key,need,load){
 const local=Object.hasOwn(metalMass,key)
 const stock=(local?w.metal.stock:w.equipment)[key]||0
 const incoming=local?0:(w.order?.items[key]||0)+incomingFittings(w,key)
 const transit=incoming+(load?.[key]||0)
 return {need,stock,transit,short:Math.max(0,need-stock-transit)}
}

// A site load leaves stock at pickup and joins staged parts at delivery.
// A separate draft cannot use the load already assigned to another site.
export function parkMaterials(w,plan){
 const parts=plan||remaining(w)
 if(!parts)return null
 const load=!plan&&w.park.job?.work==='build'&&!w.park.job.withdraw&&w.lineWork?.phase==='deliver'?
  lead(w)?.parkCargo?.parts:null
 const rows={}
 for(const [key,n] of Object.entries(parts))if(n>0)rows[key]=quantities(w,key,n,load)
 return {ordered:!plan,rows}
}

export function parkImports(w,plan){
 const bill=parkMaterials(w)||(plan&&parkMaterials(w,plan))
 if(!bill)return null
 const {ordered,rows}=bill,imports={}
 for(const [key,row] of Object.entries(rows))if(!Object.hasOwn(metalMass,key))imports[key]=row
 // Bearings and dopant enter through the shop. Parts in production have
 // already consumed their inputs. Count unopened dopant in whole packs.
 const making=key=>[w,...w.factories||[]].reduce((n,f)=>n+(f.metal.job?.output[key]||0),0)
 const toMake=key=>Math.max(0,(rows[key]?.short||0)-making(key))
 const bearings=toMake('motor')*recipes.motor.input.bearing
 const dose=toMake('sailPV')*recipes.sailPV.input.dose-w.metal.stock.dose-making('dose')
 if(bearings>0)imports.bearing=quantities(w,'bearing',bearings)
 if(dose>1e-12)imports.dopant=quantities(w,'dopant',Math.ceil(dose-1e-12))
 return {ordered,rows:imports}
}
