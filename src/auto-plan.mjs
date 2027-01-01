import {kits} from './power.mjs'
import {role} from './machines.mjs'
import {roverModel} from './rover.mjs'

// The operating base and the last received station report use the same
// ledger. Packed feed from Earth is usable for jobs, not a local reserve.
export function autoPlan(w){
 const cells=w.cells||[]
 const film=cells.filter(c=>c.k==='film').length
 const filmTarget=w.plan?.items?.film??0
 const installed=kits.filter(k=>cells.some(c=>!c.factory&&role(c.k)===k)).length
 const rovers=w.rovers?.length||0
 const feed=Math.max(0,(w.feed||0)-(w.packedFeed||0)),target=roverModel(w.roverSpec).kit
 const ready=film>=filmTarget&&installed===kits.length&&rovers>=2&&feed>=target-1e-6&&
  !w.tip&&!w.jobs?.length&&!w.assembly&&!w.progress
 return {film,filmTarget,kits:installed,rovers,feed,target,ready}
}
