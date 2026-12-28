import assert from 'node:assert/strict'
import {pack} from '../src/assemblies.mjs'
import {plantFinish} from '../src/future-machine-finish.mjs'
import * as stock from '../src/excavator-shapes.mjs'
import {withDetail} from '../src/mesh.mjs'

// The GPU interpolates a stock number across a triangle. At one quarter of
// the way from steel 3 to tread 16 it once read stock 6, white enamel.
const sample=(a,b,t)=>Math.floor(a*(1-t)+b*t+.5)&31
assert.equal(sample(67,80,.25),6)
for(const part of ['wheel','drum','arm','chassis','upper'])for(const level of [0,1,2]){
 const make=()=>pack(()=>stock[part](level)),g=level===2?withDetail(make):make()
 assert.equal(g.index,null)
 const {position,finish,color,surf}=g.attributes
 const before={position:position.array.slice(),color:color.array.slice(),surf:surf.array.slice()},id=[]
 for(let i=0;i<finish.count;i++)id.push(finish.getX(i)&31)
 plantFinish(g,part,null,level)
 // Soil lies on the paint. It never repaints a part or moves an edge.
 for(const [name,a] of Object.entries(before))assert.deepEqual(g.attributes[name].array,a,part+' '+name)
 const seen=new Set()
 for(let i=0;i<finish.count;i+=3){
  for(let j=i;j<i+3;j++)assert.equal(finish.getX(j),id[i]|96)
  seen.add(id[i])
 }
 // Enamel on the plates, bare metal where it runs on soil.
 if(level)assert.ok(seen.has(1)&&(part==='drum'||seen.has(17)),part)
 g.dispose()
}
console.log('PASS excavator stock numbers, paint and shape under the soil')
