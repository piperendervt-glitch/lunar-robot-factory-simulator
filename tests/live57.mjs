import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {init} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {followsBase,keepsTime} from '../src/windows.mjs'
import {seedTasks} from '../src/seed-guide.mjs'

// Work goes on behind a work window. Anything that asks, sets up or pauses waits.
for(const k of ['production','fleet','power','park','heavy','schedule','earth','ops','opsGrowth','opsStock','opsGear','opsCompute','contracts','notices','guide','catalog','search','supply','winter','grade','bill','safety'])
 assert.ok(keepsTime(k),k)
for(const k of ['','menu','settings','startSettings','settingsMore','challengeTune','stopOptions','graphics','keys','tutorial','replace','reset','confirm-title','confirm-quit','confirm-load','luna','lab','pilot','vrDemo','future'])
 assert.ok(!keepsTime(k),k)

// Every window the game can draw is either refreshed or keeps its own state,
// and none of the refreshed ones stops the clock.
const game=readFileSync(new URL('../src/game.mjs',import.meta.url),'utf8').replaceAll('\r\n','\n')
const body=game.slice(game.indexOf('\nfunction contents(k){'),game.indexOf('\nfunction show(k,'))
const names=new Set([...body.matchAll(/k==='(\w+)'/g)].map(m=>m[1]))
for(const k of ['contracts','port','industry','ledger','people','safety','inquiry','suits'])names.add(k)
assert.ok(names.size>45,names.size)
const own=[...names].filter(k=>keepsTime(k)&&!followsBase(k)).sort()
assert.deepEqual(own,['assemblyDesign','assignBuilder','breakage','driverMap','grade','groundMap','heavy','park','pointForm','search','shapes','supply','supplyDesign','survey','winter'])
for(const k of names)if(followsBase(k))assert.ok(keepsTime(k),k)

// The guide says what the clock does while its page is open.
const w=init({...presets.standard,realism:{preset:'intro'}}),D=(en,ja)=>ja
const time=liveWindows=>seedTasks(w,new Set(),{D,liveWindows}).find(t=>t.id==='time')
assert.match(time(true).text,/開いたままでも作業が進みます/)
assert.deepEqual(time(true).open,[])
assert.match(time(false).text,/時間は止まっています/)
assert.equal(time(false).open,undefined)
console.log('PASS 57 windows that leave the clock running, windows that stop it and the guide text')
