// Worlds for tests/perf57.py: the day-866 start, a cut in progress on it and
// a later base with a larger survey. Not used by any play-through.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {startWorld} from '../src/starts/index.mjs'
import {command,advanceTicks} from '../src/sim.mjs'
import {capacity} from '../src/rover.mjs'

const root=process.argv[2]||'logs/perf57'
mkdirSync(root,{recursive:true})
const store=(name,w)=>writeFileSync(root+'/'+name+'.json',JSON.stringify(w))
store('arrival',await startWorld('arrival'))
const w=await startWorld('advanced')
store('advanced',w)
for(const r of w.rovers)r.kwh=capacity(r)
const rev=w.terrain.rev
assert.equal(command(w,'field',[0,{kind:'dig',x:-1.260304559655875,y:-5.101100474003787}],0),'')
advanceTicks(w,30*60,undefined,()=>w.terrain.rev>rev+3)
assert.ok(w.terrain.rev>rev+3)
store('dig',w)
