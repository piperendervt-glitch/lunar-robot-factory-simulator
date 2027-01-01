import {kits} from './power.mjs'
import {role} from './machines.mjs'
import {roverModel} from './rover.mjs'
import {shelter} from './building-space.mjs'
import {roadCount,roadTarget} from './auto-road.mjs'


// The operating base and the last received station report use the same
// ledger. Packed feed from Earth is usable for jobs, not a local reserve.
export function autoPlan(w){
 const extra=w.autoBase?.extraBays||0,storesDue=Math.floor(extra/3)
 const hangarTarget=12+extra-storesDue,storeTarget=6+storesDue
 const goal=hangarTarget+storeTarget+1+roadTarget
 const cells=w.cells||[]
 const film=cells.filter(c=>c.k==='film').length
 const filmTarget=w.plan?.items?.film??0
 const installed=kits.filter(k=>cells.some(c=>!c.factory&&role(c.k)===k)).length
 const rovers=w.rovers?.length||0
 const feed=Math.max(0,(w.feed||0)-(w.packedFeed||0)),target=roverModel(w.roverSpec).kit
 const ready=film>=filmTarget&&installed===kits.length&&rovers>=2&&feed>=target-1e-6&&
  !w.tip&&!w.jobs?.length&&!w.assembly&&!w.progress
 let hangars=0,stores=0
 for(const b of w.buildings||[]){
  if(b.broken||b.kind!=='roof'||b.level)continue
  const room=shelter(w,b)
  if(room?.store)stores++
  else if(room?.hangar)hangars++
 }
 const pad=Number(!!w.port?.paved&&!w.port.damage)
 const roads=roadCount(w)
 const count=Math.min(hangars,hangarTarget)+Math.min(stores,storeTarget)+pad+Math.min(roads,roadTarget)
 const building=!hangars?'hangar':!pad?'pad':stores<storeTarget&&hangars>=Math.max(1,2*stores)?'store':
  hangars<hangarTarget?'hangar':null
 const next=pad&&stores&&roads<roadTarget&&hangars+stores>=2+4*roads?'road':building
 const finished=!next&&!w.lineWork&&!w.port?.work
 const phase=!(ready||w.autoBase?.expanding)?'prepare':finished?'complete':'expand'
 return {film,filmTarget,kits:installed,rovers,feed,target,ready,hangars,stores,pad,roads,count,goal,next,building,phase,hangarTarget,storeTarget,roadTarget}
}
