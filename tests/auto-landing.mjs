import assert from 'node:assert/strict'
import {fieldLaunch} from '../src/field.mjs'
import {init,selectSite,plan} from '../src/sim.mjs'
import {dock} from '../src/realism.mjs'
import {pickup} from '../src/supply.mjs'
import {nextLanding} from '../src/auto-landing.mjs'

const w=fieldLaunch(init()),pad={x:-2,y:-13.5}
w.aprons=[{...pad,paved:true}]
const before=JSON.stringify(w)
assert.deepEqual(nextLanding(w),pad)
assert.equal(JSON.stringify(w),before)
assert.equal(nextLanding({...w,order:{items:{film:1}}}),null)
const occupied={...pad,tier:'large'}
w.landers.push(occupied)
const point=nextLanding(w)
assert.ok(point&&point.x<pad.x)
const ship=selectSite({...w,landing:point},'small')
assert.deepEqual(ship,{...point,tier:'small'})
assert.ok(plan({...w,landers:[occupied,ship]},dock,{...pickup(ship),id:-4}))
assert.notDeepEqual(nextLanding({...w,rovers:[...w.rovers,point]}),point)
assert.notDeepEqual(nextLanding({...w,lineWork:{bays:[point]}}),point)
const road={kind:'road',corners:[{x:point.x-5,y:point.y},{x:point.x+5,y:point.y}]}
assert.notDeepEqual(nextLanding({...w,lines:[road]}),point)
assert.notDeepEqual(nextLanding({...w,jobs:[{dest:point}]}),point)
assert.notDeepEqual(nextLanding({...w,habitats:[{...pickup(ship),kind:'pod'}]}),point)
// A new suggestion must not repoint a manually selected site.
w.landing={...pad}
for(let n=0;n<24;n++){
 const p=nextLanding(w)
 if(!p)break
 w.landers.push({...p,tier:'small'})
}
assert.equal(nextLanding(w),null)
assert.deepEqual(w.landing,pad)
console.log('Automatic freight sites respect access and occupied land')
