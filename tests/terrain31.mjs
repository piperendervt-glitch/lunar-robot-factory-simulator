import assert from 'node:assert/strict'
import {init,advanceTicks,dock} from '../src/sim.mjs'
import {addSoil,lastEdit,terrainDelta} from '../src/terrain.mjs'
import {horizon} from '../src/physics.mjs'
import {lineQuote} from '../src/line-build.mjs'

const w=init()
const l=lineQuote(w,'rail',[dock,{x:dock.x,y:-60}])
Object.assign(l,{ready:true,built:l.length,err:'',commissioned:0,drive:{input:650,output:450},
 probes:[l.points[0],l.points.at(-1)],temperatures:[290,290]})
w.uid++
w.lines.push(l)
const minute=()=>advanceTicks(w,1800)
minute()
const first=l.checkedRev
const view=w=>horizon(-2.7,-42,.2,0,w)
view(w)
for(let i=0;i<6;i++)addSoil(w,i,-45,20,.4)
minute()
assert.equal(l.fault,'')
assert.equal(l.checkedRev,w.terrain.rev)
assert.ok(lastEdit(w.terrain,first))
assert.equal(view(w),view(structuredClone(w)))
const p=l.points[20]
addSoil(w,p.x,p.y,500,.5)
addSoil(w,100,-55,25,.5)
assert.ok(terrainDelta(p.x,p.y,w)>.08)
assert.ok(terrainDelta(100,-55,w)>0)
assert.equal(view(w),view(structuredClone(w)))
const resumed=structuredClone(w)
assert.equal(lastEdit(resumed.terrain,l.checkedRev),undefined)
minute();advanceTicks(resumed,1800)
assert.equal(l.fault,'foundation')
assert.deepEqual(resumed,w)
for(let i=0;i<20;i++)addSoil(w,i,35,1,.5)
assert.equal(lastEdit(w.terrain,first),undefined)
console.log('PASS local rail inspections and horizons match a full survey across reloads')
