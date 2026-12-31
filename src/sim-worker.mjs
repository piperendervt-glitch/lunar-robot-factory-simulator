// Runs in a Web Worker so that a slow batch of ticks never holds up the picture.
// Plain messages are ticks to play. Those with an experiment are forecasts.
// build.mjs bundles this file and embeds it in the page as text.
import {integrator} from './sim-batch.mjs'
import {plan} from './sim.mjs'
import {mapTrip} from './mapping-trip.mjs'
import {parkQuote,parkYear} from './park.mjs'
import {annual,readArchive,planningCopy,sensitivity,matches} from './winter-record.mjs'

const step=integrator()
self.onmessage=({data})=>{
 if(!data.experiment)return self.postMessage(step(data))
 if(data.experiment==='trip'){
  const {world,index,point,id}=data
  return self.postMessage({id,estimate:mapTrip(world,world.rovers[index],point)})
 }
 const progress=fraction=>self.postMessage({fraction})
 try{
  if(data.experiment==='parkYear')return self.postMessage({result:parkYear(data.world,data.units)})
  if(data.experiment==='parkRoute')return self.postMessage({result:parkQuote(data.world,data.options,plan)})
  if(data.experiment==='import'){
   const {initial,inputs,trial}=readArchive(data.text)
   const result=annual(initial,{inputs,replay:true,progress})
   result.identical=matches(trial,result)
   result.rounded=!result.identical&&matches(trial,result,1e-8)
   self.postMessage({result})
  }else{
   const world=planningCopy(data.world,data.seed)
   const result=data.experiment==='grid'?sensitivity(world,data.settings,data.x,data.y,progress):
    annual(world,{settings:data.settings,progress})
   self.postMessage({result})
  }
 }catch(e){self.postMessage({error:String(e)})}
}
