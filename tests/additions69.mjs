import assert from 'node:assert/strict'

// Goods of the crane, the leg carrier, the paver, the large port and the
// crewed base. Older recordings
// have neither these bins nor their prices.
const standard={jackKit:36,heavyWinch:165,slewRing:270,legDrive:70,legActuator:55,magnetron:450,cableReel:125,
 cryoStack:900,cryoCold:1100,cryoTank:420,cryoLine:150,padLamp:18,portRadar:700,
 homeAir:900,homeFit:900,homePort:600,homeCool:540,cabGlass:600,
 nukeCore:600,nukeShield:60,nukeConvert:150,nukePanel:60,nukeControl:150,nukeCable:90,nukeBox:180,nukeFrame:40,
 fusionCoil:900,fusionVessel:350,fusionRadio:400,fusionBank:150,millOven:300,heliumBottle:3}
export function before69(world){
 const w=JSON.parse(JSON.stringify(world))
 // Request 100 added the opt-in terrain flag to restored saves. Verify the
 // old flat-ground setting before comparing against the original bytes.
 assert.equal(w.realism.rough,false)
 assert.ok(!('rough' in w.terrain))
 delete w.realism.rough
 assert.equal(w.pallets,undefined)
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
