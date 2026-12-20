// Real construction and pressure history. No hand-placed hardware.
import assert from 'node:assert/strict'
import {init,reactor,advanceTicks,target} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
const drive=init({...presets.standard,realism:{preset:'standard'}})
assert.equal(target(drive,0),true)
advanceTicks(drive,30*13)
const remote=init({tier:'heavy',items:{rover:1,reactor:1,battery:1},realism:{preset:'intro',remote:true}})
assert.equal(reactor(remote,'deploy'),'')
if(process.argv.includes('--haul')){
 console.log(JSON.stringify(remote))
 process.exit(0)
}
advanceTicks(remote,30*12000,undefined,()=>remote.fission.ready)
assert.ok(remote.fission.ready)
console.log(JSON.stringify({drive,remote,base:init()}))
