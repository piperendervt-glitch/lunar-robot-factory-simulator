import assert from 'node:assert/strict'
import {curtain} from '../src/future-scatter.mjs'
import {budgets} from '../src/future-grain-launch.mjs'
import {dustOcclusion} from '../src/future-dust.mjs'
import {rideCar} from '../src/future-ride.mjs'

// At 3 s the tender is still on the paved floor. At 5 s the
// tender emits alone. The guide can move while the guest waits.
const sun={x:1,y:0,z:.03},shadow=dustOcclusion(sun)
const dust=curtain(sun,null,shadow,{})
const {geometry,material}=shadow.pass
for(const tier of [1,2,3]){
 for(const [t,run,which] of [[3,3,null],[5,5,0],[50,50,-1],[50,0,4],[97,97,0],[50,50,-1],[2,2,null]]){
  const frame={leg:0,elapsed:t,run,lead:rideCar(t+4),car:rideCar(run)}
  dust.update(t,tier,false,null,frame,true)
  const mask=material.uniforms.solarCar.value
  const total=budgets[tier]/8
  assert.equal(geometry.drawRange.count,which===null?0:which===-1?total:total/2)
  assert.equal(shadow.uniforms.dustCount.value,which===null?0:2)
  if(which===null)continue
  assert.equal(mask,which)
  // Verify the row, wheel, launch stratum and original blend order.
  let index=0
  for(let i=0;i<total;i++){
   if(which!==-1&&(i&4)!==which)continue
   const recovered=mask<0?index:(index>>2)*8+mask+(index&3)
   assert.equal(i,recovered)
   index++
  }
  assert.equal(index,geometry.drawRange.count)
 }
}
assert.match(material.vertexShader,/if\(solarCar>=0\)i=\(i>>2\)\*8\+solarCar\+\(i&3\);/)
console.log('PASS solar tyre samples, independent clocks, four-second tails and rewind')
