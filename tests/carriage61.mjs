// The carriage must change rails with parts it really has.
import assert from 'node:assert/strict'
import {crossDrive,jackWork,CLEAR} from '../src/carriage.mjs'
import {model} from '../src/assemblies.mjs'
import {withDetail} from '../src/mesh.mjs'
import {RAIL} from '../src/physics.mjs'
import {railRates} from '../src/realism.mjs'
import {PLANT} from '../src/power.mjs'
import {predict} from '../src/predict.mjs'

const near=(a,b,e=1e-6)=>assert(Math.abs(a-b)<=e,`${a} != ${b}`)
// X rails: running wheels carry. Y rails: the crossing set carries, the
// body rides one clear height up. Either way of travel is the same set.
for(const a of [0,Math.PI,-Math.PI]){const s=crossDrive(a);near(s.drop,CLEAR);near(s.lift,0)}
for(const a of [Math.PI/2,-Math.PI/2]){const s=crossDrive(a);near(s.drop,-CLEAR);near(s.lift,CLEAR)}
const middle=crossDrive(Math.PI/4);near(middle.drop,0);near(middle.lift,0)
// One set is always on its rail and the other clears the flange at the end.
for(let i=0;i<=90;i++){
 const {drop,lift}=crossDrive(i*Math.PI/180)
 near(Math.min(lift,lift+drop),0)
}
const engaged=RAIL.flange-RAIL.radius
assert(CLEAR>engaged)

// The treads stand above the actual rails of a frame, in both directions.
for(const build of [f=>f(),withDetail]){
 const {cross,body}=build(()=>model('builder')).parts
 near(cross.position.z,CLEAR)
 const box=(mesh,test)=>{
  const p=mesh.geometry.attributes.position;let low=Infinity
  for(let i=0;i<p.count;i++)if(test(p.getX(i),p.getY(i)))low=Math.min(low,p.getZ(i))
  return low
 }
 for(const s of [-1,1]){
  near(box(cross,(x,y)=>Math.abs(x-s*.415)<.03&&Math.abs(Math.abs(y)-RAIL.half)<.02),0,3e-3)
  near(box(body,(x,y)=>Math.abs(y-s*.42)<.03&&Math.abs(Math.abs(x)-RAIL.half)<.02),0,3e-3)
 }
}

// A loaded swap: energy and power fit the 0.3 kW carriage supply.
const swap=Math.PI/2/railRates({realism:{arm:true}},PLANT).swap
near(swap,15.708,1e-3)
assert(jackWork(PLANT.carriage+62,1.624)/swap<300*.05)

// The machine's own heading stays put. Its travel axis changes.
const drive={t:0,kind:'builder',x:0,y:0,z:1,a:0,axis:Math.PI/2,v:0,arm:0,wrist:0,load:0,phase:'out',points:[],objects:[]}
const next=predict([drive],[{t:0,kind:'builder',drive:1}],2).state
near(next.x,0,1e-9);assert(next.y>.05);near(next.a,0)
console.log('PASS carriage: crossing wheels, jack stroke, rail contact and heading')
