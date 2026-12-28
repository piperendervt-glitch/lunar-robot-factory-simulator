// Ready-made pieces of the crewed base for the tests of section 71.
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {heavyQuote,serving} from '../src/heavy-build.mjs'
import {shopKit,kitKg} from '../src/heavy-shop.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {CRUISER} from '../src/heavy-spec.mjs'
import {initializeCrane,printQuote} from '../src/crane-work.mjs'
import {shellBill,share,initializeShelter,HEAD,HEAP,SHELL,HOME,headAt,shellSand,shellOver} from '../src/shelter.mjs'
import {settleHome,roomsOf,trialDays} from '../src/home.mjs'
import {cruiserLeg,besideHome} from '../src/cruiser.mjs'
import {pressureCase} from '../src/habitat-physics.mjs'
import {readiness} from '../src/habitat.mjs'
import {shelter} from '../src/building-space.mjs'
import {spaceDoseRate} from '../src/reactor.mjs'
import {seatPark} from '../src/park.mjs'
import {parkBoxCapacity as PARK_SOIL} from '../src/park-parts.mjs'
import {crewQuote} from '../src/crew.mjs'
import {slabPlan} from '../src/slabs.mjs'
import {SOIL} from '../src/physics.mjs'

export const close=(a,b,tol,why='')=>assert.ok(Math.abs(a-b)<=tol,why+' '+a+' differs from '+b+' by more than '+tol)
export const DAY=86400
export function world(){
 const w=init()
 w.realism={...w.realism,wear:false,meteor:false,radiation:false}
 w.heavy=[];return w
}
export function home(w,x,y){
 const t={id:w.uid++,kind:'home',x,y,a:0,ready:true,phase:'ready',progress:1,installed:{},installedKg:1,parts:{}}
 w.heavy.push(t);settleHome(w,t);w.rev++
 return t
}
export function shell(w,p){
 const q=serving(w,{kind:'shelter',...p})
 const t={id:w.uid++,kind:'shelter',x:q.x,y:q.y,units:q.units,homes:q.homes,a:0,ready:true,phase:'ready',progress:1,installed:{},installedKg:1,parts:{}}
 initializeShelter(t);w.heavy.push(t);w.rev++
 return t
}
export function add(w,kind,x,y,o={}){
 const t={id:w.uid++,kind,x,y,parts:{},installed:{}}
 initializeChassis(t);if(kind==='crane')initializeCrane(t)
 Object.assign(t,o);w.heavy.push(t);w.rev++
 return t
}
export function supply(w,n){
 for(let i=0;i<n;i++)w.park.units.push(seatPark(w,{kind:'pv',id:'p'+i,x:-60+30*(i%5),y:60+30*Math.floor(i/5),
  k:'pv',ready:true,soil:PARK_SOIL,panels:40,cell:'earth',metres:100,kg:769}))
 w.rev++
}
export const copy=w=>JSON.parse(JSON.stringify(w))
export function slab(w,x,y){
 const e={...slabPlan({x,y,width:54,thick:.0762,core:12},w),id:w.uid++,stage:'done'}
 e.lane=e.lanes;(w.terrain.slabs??=[]).push(e);w.terrain.workRev=(w.terrain.workRev||0)+1;w.terrain.rev++
 return e
}
export const order=(w,p)=>assert.equal(command(w,'heavy',[p]),'',JSON.stringify(p))
export function site(){
 const w=world(),t=home(w,60,-60),e=shell(w,{x:60,y:-60}),c=add(w,'crane',60,-45.5,{head:HEAD.kg,ballast:7500})
 supply(w,10);w.freightRoute={mode:'hold'}
 return {w,t,e,c}
}
