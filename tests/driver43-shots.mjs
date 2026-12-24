// Inputs for tests/shot.py. The former title payload predates the
// support model. Only a player-requested shot should break the rail.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {advanced33} from './advanced33.mjs'
import {advanceTicks,executeCommand,ground} from '../src/sim.mjs'
import {shotPlan} from '../src/driver.mjs'
import {driverScene} from './driver-scenes.mjs'
const dir='logs/driver43/'
mkdirSync(dir,{recursive:true})
const save=(name,w)=>writeFileSync(dir+name+'.json',JSON.stringify(w))
const w=advanced33()
assert.equal(w.driver.legacyRisk,true)
assert.equal(shotPlan(w).err,'')
save('legacy',w)
assert.equal(executeCommand(w,{cmd:'driver',args:['fire',{}]}),'')
advanceTicks(w,86400*30,undefined,()=>!!w.driver.failures)
assert.ok(w.driver.sections[0].broken)
save('broken',w)
console.log(w.driver.failures.at(-1))
const piers=driverScene(3200,38,{x:17,y:-12,z0:ground(17,-12),follow:true,rc:2100,levelAt:2900,pitch:-2,
 bucket:760,supports:114,banks:84,feeds:3})
piers.feed=3100
const shot=shotPlan(piers,{target:'escape',kg:3000,g:99.25})
assert.equal(shot.err,'')
assert.equal(shot.structure.first,null)
save('piers',piers)
console.log('PASS migrated route, failure and pier-supported 3 t preview')
