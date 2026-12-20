// Camera fixtures only. Completed aprons, commissioned rooms, stock and a
// parked vehicle. Pumping and admission use the actual mission state machines.
import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {init,advanceTicks,executeCommand} from '../src/sim.mjs'
import {finishHabitat} from '../src/habitat.mjs'
import {bridgePlan} from '../src/spaceport.mjs'
import {hydroPlan} from '../src/port-physics.mjs'
import {crewQuote} from '../src/crew.mjs'
import {airMass,atmospheres} from '../src/habitat-physics.mjs'
import {embankment} from '../src/apron.mjs'
import {addSoil,ground} from '../src/terrain.mjs'

export function portScene(phase='overview'){
 const w=init({tier:'heavy',items:{reactor:1,rover:1,cable:1,battery:1,tank:1,earthWater:2,earthCooler:1,earthBeacon:3}})
 const p=w.port
 const act=(cmd,...args)=>assert.equal(executeCommand(w,{cmd,args}),'')
 const pad=(x,y)=>({x,y,paved:true,sealed:true,localKg:180,tiles:9,berm:[]})
 Object.assign(p,pad(p.x,p.y))
 const a=pad(-3,-15),b=pad(-10,-20)
 w.aprons=[a,b]
 Object.assign(w.metal.stock,{plate:6,cable:3})
 for(const pad of [-1,0,1]){
  act('spaceport','guide',{pad})
  advanceTicks(w,3000*30,undefined,()=>!p.work)
  assert.ok(!p.work)
  act('spaceport','beacon',{pad})
 }
 const d=Math.hypot(b.x,b.y),u=-b.x/d,v=-b.y/d
 b.wall={x:b.x+u*7.2,y:b.y+v*7.2,u,v}
 for(let i=0;i<4;i++){
  const {x,y}=embankment(b,i).fill
  addSoil(w,x,y,200,.84)
  b.berm.push({x,y,z:ground(x,y,w),kg:200})
 }
 const l={x:a.x,y:a.y,tier:'small',items:{},left:0,hydro:true}
 w.landers.push(l)
 if(phase==='transfer'){
  const q=hydroPlan(0,w.economy)
  p.cryo={oxygen:q.oxygen+10,hydrogen:q.hydrogen+4,kwh:0,heat:0,coldKwh:0,made:0,ventO:0,ventH:0,shadow:false,on:false}
  act('spaceport','fuel',l)
  advanceTicks(w,3000*30,undefined,()=>p.pumping)
  assert.ok(p.pumping)
  advanceTicks(w,7200*30)
  return w
 }
 let lock
 for(let i=0;i<5;i++){
  const h=finishHabitat(w,{kind:i===0?'lock':i===2?'tunnel':'pod',x:8+2*i,y:-9,mode:'oxygen',rot:0,extended:true})
  if(!i)lock=h.id
  Object.assign(h,{on:true,inflate:1,refill:true,kelvin:293,pressure:34.45},airMass(34.45,h.volume,293,atmospheres.oxygen.o2))
 }
 w.oxygen=100
 const bridge=bridgePlan(w,lock)
 assert.ok(bridge)
 p.bridge={...bridge,armed:true,open:false,cycles:0}
 const q=crewQuote(w)
 assert.equal(q.err,'')
 act('crew','book')
 advanceTicks(w,Math.round((q.arrival-w.t)*30))
 assert.ok(w.crew.transfer?.bridge,JSON.stringify([w.crew.transfer,w.habitats[0]]))
 advanceTicks(w,22*30)
 return w
}
if(process.argv[1]?.endsWith('port29-scenes.mjs')){
 mkdirSync('logs/port29',{recursive:true})
 for(const phase of ['overview','transfer','corridor']){
  const w=portScene(phase)
  writeFileSync('logs/port29/'+phase+'.json',JSON.stringify(w))
  console.log(phase,w.port.bridge,w.port.own)
 }
}
