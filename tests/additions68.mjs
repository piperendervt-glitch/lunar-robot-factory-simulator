import assert from 'node:assert/strict'

// Old Intro recordings predate these bins, the tariff and the machine list.
const standard={earthLiner:175,earthRectifier:450,earthRoll:225,earthWelder:300,earthPumps:200,
 heavyControl:270,heavySeals:120,hubDrive:120,drumDrive:180,heavyActuator:60,drumBits:90}
import {before69} from './additions69.mjs'
export function before68(world){
 const w=before69(world)
 assert.deepEqual(w.heavy,[])
 delete w.heavy
 for(const [key,price] of Object.entries(standard)){
  assert.equal(w.equipment[key],0,'equipment.'+key)
  assert.equal(w.plan.items[key],0,'plan.items.'+key)
  assert.equal(w.economy.prices[key],price*.95,'economy.prices.'+key)
  delete w.equipment[key]
  delete w.plan.items[key]
  delete w.economy.prices[key]
 }
 return w
}
