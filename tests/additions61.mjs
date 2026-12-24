// Request 61 adds a conveyor crate to the price list and the stores, and a
// shelf for used shells to a mass driver. Loading an older world fills these
// in. Check their starting values and return everything else as it was.
import assert from 'node:assert/strict'

export function before61(world){
 const w=JSON.parse(JSON.stringify(world))
 for(const store of [w.equipment,w.plan?.items])if(store&&'feeder' in store){
  assert.equal(store.feeder,0)
  delete store.feeder
 }
 assert.ok(w.economy.prices.feeder>0)
 delete w.economy.prices.feeder
 if(w.driver){
  assert.deepEqual(w.driver.casks,[])
  delete w.driver.casks
 }
 return w
}
