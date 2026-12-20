import assert from 'node:assert/strict'
import {rocketFuel,hydroPlan,liquidEnergy,tankBalance,slotGap,approachRisk,DAY} from '../src/port-physics.mjs'
import {economy} from '../src/economy.mjs'
import {scour,screenSlope} from '../src/deposition.mjs'
import {ground} from '../src/terrain.mjs'
import {marketQuote} from '../src/orbit-market.mjs'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
// Exhaust speeds 4412.9925, 3922.66 and 4118.793 m/s. Multiply each
// dry mass by (mass ratio - 1): 1.4699466754, 1.5822886250, 1.5861349242.
for(const [dry,dv,isp,kg] of [[1000,1700,450,469.946675412],[400,1800,400,232.915450016],[500,1900,420,293.067462089]])
 close(rocketFuel(dry,dv,isp),kg)
const e=economy({preset:'standard'})
const trip=hydroPlan(100,e)
close(trip.dry,410.846584587);close(trip.up,240.811531705);close(trip.down,299.425024123)
close(trip.tugTli,661.248386003);close(trip.discount,9.942475021)
// Every 9 kg requires 225 MJ = 62.5 kWh before refrigeration.
// Subtract stored chemical energy of 40 kWh per 9 kg.
for(const [kg,shadow,cold,kwh,heat] of [[9,false,15.2,77.7,37.7],[18,true,17.92,142.92,62.92],[4.5,true,4.48,35.73,15.73]]){
 const q=liquidEnergy(kg,shadow)
 close(q.hydrogen,kg/9);close(q.oxygen,kg*8/9)
 close(q.cold,cold);close(q.kwh,kwh);close(q.heat,heat)
}
// 1% H2, .2% O2 a day. Repeated losses multiply before rounding.
for(const [days,h,o] of [[1,19.8,159.68],[2,19.602,159.36064],[3,19.40598,159.04191872]]){
 const q=tankBalance({hydrogen:20,oxygen:160},0,days*DAY)
 close(q.hydrogen,h);close(q.oxygen,o);close(q.ventH,20-h);close(q.ventO,160-o)
}
const pad={x:0,y:-16,tier:'small',tiles:9,paved:true}
for(const [sealed,damage,kg] of [[false,false,1],[true,false,0],[true,true,25]])
 close(scour({aprons:[{...pad,sealed,damage}]},pad)*25,kg)
// A 0.60 m steel crest five metres from the nozzle raises the
// minimum launch slope by .12 plus the gravity term.
for(const d of [2,4,5]){
 const wall={x:0,y:-16+d,u:0,v:1}
 const flat={terrain:{estimated:true},aprons:[{wall}]}
 const h=ground(wall.x,wall.y,flat)
 close(screenSlope(flat,{x:0,y:-16,z:h},0,1,d+1,80),.6/d+1.624*d/12800)
}
for(const [x,seconds] of [[0,120],[499,120],[500,15]])close(slotGap(pad,{x,y:-16}),seconds)
for(const [lit,overlap,risk] of [[true,false,.035],[true,true,.185],[false,true,.22]])close(approachRisk(.07,lit,overlap),risk)
const w={economy:e,port:{},t:0}
close(marketQuote(w,'orbit','oxygen',10).net,.12)
close(marketQuote(w,'orbit','water',12001).net,216)
close(marketQuote(w,'leo','propellant',100).net,-.16)
console.log('PASS spaceport rocket equation, ice enthalpy, boil-off, sealed plume, shielding, slots and market')
