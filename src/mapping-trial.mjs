import {presets} from './manifest.mjs'
import {command,init} from './sim.mjs'

export function surveyTrial(){
 const w=init({...presets.standard,seed:554,realism:{preset:'standard',rough:true}})
 // These deliveries are already at the base. They would exceed the first flight's payload.
 for(const [kind,item,n] of [['worm','groundWorm',3],['pillar','watchPillar',4]]){
  w.equipment[item]=(w.equipment[item]||0)+n
  for(let i=0;i<n;i++){
   const err=command(w,'mapping',[{do:'unpack',kind}])
   if(err)throw Error(err)
  }
 }
 return w
}
