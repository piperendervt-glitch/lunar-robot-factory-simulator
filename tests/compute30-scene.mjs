// Focused post-production fixture, not an economic campaign. One finished
// lunar relay is already in the dock inventory. All fitting, chip pickup,
// transmission, delays, power, digging and the flare run on the live clock.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,advanceTicks,command} from '../src/sim.mjs'
export function divisionScene(preset='intro',mode='split'){
 const w=init({seed:24812,tier:'heavy',realism:{preset},items:{
  starter:1,rails:1,rover:1,builder:1,processor:3,battery:1,mre:1,sieve:1
 }})
 w.metal.stock.relayFe=1
 const cmd=(op,...args)=>assert.equal(command(w,op,args),'')
 const wait=(seconds,ok)=>{
  advanceTicks(w,seconds*30,undefined,ok)
  assert.ok(ok(),String(ok))
 }
 cmd('metal','fitHeater')
 wait(200,()=>!!w.metal.thermostat)
 cmd('switch','heater','set')
 wait(30,()=>w.metal.thermostat.closed)
 for(const part of mode==='split'?['field','cache']:['field']){
  cmd('maintain',{target:'core',actor:'builder0',action:'decision',part})
  wait(700,()=>w.chipStore.used.processor===(part==='field'?1:2))
 }
 cmd('camera',0)
 wait(10,()=>w.camera===0)
 for(const key of ['image','design','route']){
  cmd('offload',key,0)
  wait(60,()=>!!w.offload.results?.[key])
 }
 cmd('camera',-1)
 advanceTicks(w,3595*30-Math.round(30*w.t))
 cmd('offload',mode)
 advanceTicks(w,3*30)
 assert.equal(w.offload.mode,mode)
 return w
}
if(process.argv.includes('--shots')){
 mkdirSync('logs/deep30',{recursive:true})
 for(const [mode,name,until] of [['lean','division-outage',3628],['split','division',7238]]){
  const w=divisionScene('standard',mode)
  advanceTicks(w,until*30-Math.round(w.t*30))
  assert.equal(!!w.offload.survived,mode==='split')
  writeFileSync('logs/deep30/'+name+'.json',JSON.stringify(w))
 }
}
