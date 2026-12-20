// Reproducible QA saves, no changes to vehicle pose, stock or event state.
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {draw} from '../src/incidents.mjs'
import {buyRelay} from '../src/radio.mjs'
import assert from 'node:assert/strict'

const out='logs/astra15/'
mkdirSync(out,{recursive:true})
const save=(w,name)=>writeFileSync(out+name+'.json',JSON.stringify(w))
const setup=seed=>init({tier:'heavy',seed,items:{reactor:1,battery:1,sieve:1,parts:1,rover:1,
 rails:1,builder:2,solar:2,rack:1},realism:{preset:'realistic',remote:false}})
const advance=(w,seconds)=>advanceTicks(w,Math.round(30*seconds))
const w=setup(554)
command(w,'maintain',[{actor:'builder0',target:'sieve',action:'clean'}])
advance(w,76)
assert.equal(w.maintenance.active.phase,'work')
save(w,'clean')
advance(w,100)
command(w,'maintain',[{actor:'builder0',target:'sieve',part:'mesh',action:'replace'}])
advance(w,246)
assert.equal(w.maintenance.active.phase,'work')
save(w,'replace')
advance(w,1310887-w.t)
command(w,'target',[0,'rock'],0)
advance(w,30)
assert.equal(w.radio.queue[0].stage,'queued')
save(w,'queue')
buyRelay(w)
advance(w,3)
assert.equal(w.radio.mbps,4)
save(w,'relay')
console.log(w.history.filter(e=>['meteor','particles'].includes(e.type)))
save(w,'events')
let seed=0
while(draw(seed,'launch',1)>=.02)seed++
const f=setup(seed)
assert.equal(command(f,'order',['small',{feed:40},null,null]),'')
advance(f,1.3)
assert.ok(f.order)
save(f,'launch')
advance(f,1)
assert.equal(f.history.at(-1).type,'launchLost')
save(f,'loss')
