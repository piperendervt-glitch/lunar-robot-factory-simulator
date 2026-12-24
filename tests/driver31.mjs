import assert from 'node:assert/strict'
import {init,executeCommand,restorePower} from '../src/sim.mjs'
import {driverScene} from './driver-scenes.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {shotPlan} from '../src/driver.mjs'
import {cask} from '../src/driver-load.mjs'
import {driverPanel} from '../src/driver-ui.mjs'
import {driverSupport} from '../src/driver-structure.mjs'

const w=driverScene(),ask=(w,cmd,p)=>executeCommand(w,{cmd:'driver',args:[cmd,p]})
const before=structuredClone(w)
const trial=shotPlan(w).structure
assert.equal(trial.mode,'slide')
assert.equal(trial.pulse.horizontal,-trial.brake.horizontal)
assert.equal(trial.pulse.down,trial.brake.down)
const hit=shotPlan(w,{target:'surface'}).structure
assert.equal(hit.phase,'brake')
assert.ok(hit.stress>trial.stress)
// The test brings a 10 kg load in its shell back to rest with the cart.
assert.ok(Math.abs(hit.brake.down*(20+cask(10))/10-trial.brake.down)<1e-9)
assert.equal(shotPlan({...w,terrain:{estimated:true}}).structure,null)
assert.deepEqual(w,before)
assert.equal(ask(w,'predict',{target:'surface'}),'')
assert.deepEqual(restorePower(JSON.parse(JSON.stringify(w))).driver.forecast.q.structure,hit)
assert.equal(ask(w,'fire',{target:'surface'}),'')
assert.deepEqual(w.driver.shot.structure,hit)
assert.equal(driverSupport(0,100,{horizontal:0,down:-9000}).mode,'uplift')
const ground=init()
assert.equal(driverPlan(ground).structure.high,0)
assert.ok(driverPlan(ground,{az:45}).structure.high>4)
const high=driverScene(5000,45),options={target:'orbit'}
const q=shotPlan(high,options)
assert.ok(q.structure.high>500&&q.structure.buckling>1)
assert.equal(q.structure.phase,'brake')
assert.equal(q.err,'')
const ui={D:(en,ja)=>ja,button:()=>'',duration:String,credits:String}
const text=driverPanel(high,options,ui)
assert.ok(text.includes('構造予測')&&text.includes('基礎の水平反力')&&text.includes('限界超過'))
assert.ok(q.structure.unstable&&text.includes('支持喪失'))
assert.ok(!text.includes('NaN')&&!text.includes('Infinity'))
console.log('PASS driver construction and launch forecasts, remote report, reversible inspection and manual override')
