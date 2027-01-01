// Start with a bare hull. Build a working line entirely from later orders,
// following the flight clock, the actual ramp and the collector's trips.
import assert from 'node:assert/strict'
import {presets} from '../src/manifest.mjs'
import {trackingLight} from '../src/solar.mjs'
import {configure,rates} from '../src/power.mjs'
import {init,restorePower,step,advanceTicks,PLANT,order,request,target,balance,cell} from '../src/sim.mjs'

let w=init(presets.minimum)
const run=seconds=>advanceTicks(w,Math.round(seconds*30))
function until(done,limit=300){
 if(!done())advanceTicks(w,limit*30,[0,0],done)
 assert.ok(done(),`Timed out at ${w.t} waiting for ${done}`)
}
function receive(tier,items){
 assert.equal(order(w,tier,items),'')
 const index=w.landers.length
 run(PLANT.flight)
 assert.equal(w.order,null)
 assert.deepEqual(w.landers[index].items,items)
}
const reload=()=>{w=restorePower(JSON.parse(JSON.stringify(w)))}
const truck=()=>w.rovers[0]
const circuits=()=>rates(w).loads.map(l=>l.id)
const checkPower=base=>{
 const clear=i=>trackingLight(w,null,w.sun,i)*(1-(w.arrays?.[i]?.damage||0))*Math.exp(-(w.arrays?.[i]?.plantDust?.[0]||0))
 const expected=(base===10?base:clear(0))+(clear(1)+clear(2))*6*1.361*.3
 assert.ok(expected>base&&Math.abs(rates(w).gen-expected)<1e-8)
}

const equipment={solar:2,battery:1,science:1,sieve:1,furnace:1,rails:1,starter:1,builder:1,parts:1}
const supplies={...equipment,feed:300}
receive('large',supplies)
run(600)
assert.deepEqual(w.landers[0].items,supplies)
assert.ok(!w.rovers.length&&!w.cells.length&&!w.feed&&!Object.values(w.equipment).some(Boolean))
assert.equal(request(w,0),'starter')
assert.equal(order(w,'medium',{furnace:1}),'mounts')
console.log('PASS a landed shipment cannot unload or install itself on an empty base')

receive('small',{rover:1})
step(w)
assert.equal(truck().ramp.index,1)
until(()=>truck().loading?.index===0)
assert.ok(!truck().ramp&&truck().wheel>0&&!w.equipment.solar)
until(()=>w.equipment.solar===2)
checkPower(1)
until(()=>w.unpacked.sieve===.5)
assert.ok(!w.equipment.sieve&&!circuits().includes('sieve'))
until(()=>w.equipment.sieve)
assert.ok(circuits().includes('sieve')&&circuits().includes('science'))
assert.equal(rates(w).cap,20)

// The 1 m³ furnace must arrive as four 0.25 m³, 87.5 kg crates.
// A crate on wheels counts against the order limit but not the hull load.
const before=balance(w).mass
for(let i=1;i<=4;i++){
 until(()=>truck().freight?.furnace)
 assert.equal(truck().load,87.5)
 assert.equal(w.landers[0].items.furnace,1-i/4)
 assert.equal(order(w,'medium',{furnace:1}),'mounts')
 assert.equal(balance(w).mass,before+(i-1)*87.5)
 until(()=>w.unpacked.furnace===i/4)
 assert.equal(balance(w).mass,before+i*87.5)
 assert.ok(!w.equipment.furnace&&!circuits().includes('furnace'))
 if(i<4)assert.ok(!truck().installing)
 if(i===2)reload()
}
until(()=>truck().fitTime>=1)
const worked=truck().fitTime
configure(w,'rover0',1,'off')
run(30)
reload()
assert.equal(truck().fitTime,worked)
assert.ok(!target(w,0)&&!w.equipment.furnace)
assert.equal(balance(w).mass,before+350)
assert.equal(order(w,'medium',{furnace:1}),'mounts')
configure(w,'rover0',1,'all')
until(()=>w.equipment.furnace,5)
assert.ok(circuits().includes('furnace')&&!w.unpacked.furnace)
assert.equal(balance(w).mass,before+350)
until(()=>w.equipment.starter)
assert.ok(cell(w,0)&&w.cells.length===1)
assert.equal(request(w,0),'builder')
until(()=>w.equipment.parts)
assert.deepEqual(w.equipment,{...equipment,reactor:0,cable:0,methane:0,extractor:0,tank:0,rack:0,parcel:0,mast:0,mre:0,extruder:0,ebm:0,lathe:0,anode:0,
 glassworks:0,coater:0,nozzle:0,crucible:0,dopant:0,controller:0,harness:0,rfc:0,gasTank:0,sandBath:0,
 surveyPack:0,rockClaw:0,samplePod:0,launchBrace:0,jackKit:0,
 earthFeet:0,earthHub:0,earthMast:0,earthWing:0,earthArray:0,
 earthLiner:0,earthRectifier:0,earthRoll:0,earthWelder:0,earthPumps:0,heavyControl:0,heavySeals:0,
 hubDrive:0,drumDrive:0,heavyActuator:0,drumBits:0,
 heavyWinch:0,slewRing:0,legDrive:0,legActuator:0,magnetron:0,cableReel:0,
 cryoStack:0,cryoCold:0,cryoTank:0,cryoLine:0,padLamp:0,portRadar:0,
 homeAir:0,homeFit:0,homePort:0,homeCool:0,cabGlass:0,
 nukeCore:0,nukeShield:0,nukeConvert:0,nukePanel:0,nukeControl:0,nukeCable:0,nukeBox:0,nukeFrame:0,
 fusionCoil:0,fusionVessel:0,fusionRadio:0,fusionBank:0,millOven:0,heliumBottle:0,
 earthBorer:0,driverHead:0,feeder:0,coilKit:0,rotorBank:0,capBank:0,pulser:0,flightCan:0,
 earthCooler:0,earthCold:0,earthHydro:0,earthBeacon:0,earthSeam:0,earthCollar:0,
 earthPod:0,earthTunnel:0,earthDock:0,earthLock:0,earthWindow:0,earthN2:0,earthPatch:0,earthWater:0,processor:0,precision:0,
 bearing:0,chip:0,sensor:0,cameraKit:0,cathode:0,lubricant:0,seal:0,lining:0,electrode:0,finishKit:0,pack:0,driver:0,tester:0,ferrite:0,contactKit:0,inverterKit:0})
assert.ok(w.feed===300&&!w.raw&&!w.delivered&&!w.made)
console.log('PASS a later collector transfers, installs and resumes powered work on split shipments')

// A minimum launch followed by two dedicated flights can no longer buy a
// third heavy shipment just by waiting. Keep the split-crate mechanics test
// separate from mission solvency, which tests/workflow.mjs checks end to end.
assert.equal(order(w,'large',{reactor:1}),'fund')
w.credits=375 // Fixed purchasing-power fixture only for the reactor shipment.
receive('large',{reactor:1})
until(()=>w.unpacked.reactor===7/8,600) // Includes recharging between loads.
checkPower(1)
until(()=>w.equipment.reactor)
checkPower(10)
assert.ok(w.landers.every(l=>!Object.values(l.items).some(Boolean)))

function build(id,h=1,k=''){
 assert.equal(request(w,id,0,h,k),'')
 const job=w.jobs[0]
 assert.equal(job.who,0)
 until(()=>!w.jobs.length,12000)
 return job.dest.id
}
const a=build(0),b=build(a),c=build(b,.5)
build(c,1,'belt')
build(b,1,'coil')
build(a,1,'fab')
// 300 − (30 + 30 + 22) − (30 + 45 + 60) = 83 kg before assembly.
assert.ok(w.feed===83&&!w.made&&!w.progress)
w.assembly=true
run(3000)
// 3.5 kW × 3000 s / 52.8 MJ (including the initial charge). Reserve 60 kg only once.
assert.ok(Math.abs(w.progress-10.5/52.8)<1e-10&&w.feed===23)
configure(w,'cell'+b,1,'off')
const progress=w.progress
reload()
run(600)
assert.equal(w.progress,progress)
configure(w,'cell'+b,1,'all')
until(()=>w.made===1,12086)
assert.ok(w.rovers.length===2&&!w.progress&&!w.assembly&&w.feed===23)
assert.ok(!w.plan.items.rover&&!w.plan.items.reactor&&w.plan.landed===1280)
console.log('PASS replenished equipment powers a new collector assembly across power stops and reloads')
