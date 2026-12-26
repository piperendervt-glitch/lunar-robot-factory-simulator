// These recordings all use Intro prices. Verify the empty park, stores,
// manifest and exact tariffs before comparing the earlier save bytes.
import assert from 'node:assert/strict'
import {before68} from './additions68.mjs'

const prices={earthFeet:28.5,earthHub:95,earthMast:10.45,earthWing:38,earthArray:30.4}
export function before67(world){
 const w=before68(world)
 assert.deepEqual(w.park,{units:[],next:1,job:null})
 delete w.park
 for(const [key,price] of Object.entries(prices)){
  assert.equal(w.equipment[key],0,'equipment.'+key)
  assert.equal(w.plan.items[key],0,'plan.items.'+key)
  assert.equal(w.economy.prices[key],price,'economy.prices.'+key)
  delete w.equipment[key]
  delete w.plan.items[key]
  delete w.economy.prices[key]
 }
 assert.equal(w.metal.stock.sailPV,0)
 delete w.metal.stock.sailPV
 return w
}
