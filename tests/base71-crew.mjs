// Life in a home of the crewed base: thirty empty days, then a crew that
// lands on a big pad and rides in.
import assert from 'node:assert/strict'
import {init,command,advanceTicks} from '../src/sim.mjs'
import {heavyQuote,serving} from '../src/heavy-build.mjs'
import {shopKit,kitKg} from '../src/heavy-shop.mjs'
import {initializeChassis} from '../src/heavy.mjs'
import {heavyCollision} from '../src/heavy.mjs'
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
import {close,DAY,copy,order,site,slab,world,home,shell,add,supply} from './base71-site.mjs'

{
 // Life in the home. Gas from the stores, warmth from the bus, thirty days
 // empty, then a crew that lands on the big pad and rides in.
 const {w,t}=site()
 w.oxygen=300;w.water=0;w.equipment.earthN2=20;w.equipment.earthWater=60;w.credits=1e6
 w.realism.radiation=true
 const e=w.heavy.find(a=>a.kind==='shelter')
 e.stretches[0]={course:26,part:'print',q:0,by:null};e.closed=true;w.rev++
 order(w,{work:'life',id:t.id,on:true})
 const rooms=roomsOf(w,t)
 advanceTicks(w,30*DAY*3)
 assert.ok(rooms.every(h=>h.tested));assert.ok(t.ok!=null,'the clock runs')
 const r=readiness(w,{count:2,days:7,lock:rooms[0].id})
 assert.ok(r.checks.shield&&r.checks.pressure&&r.checks.climate&&r.checks.town&&!r.checks.trial);close(r.annual,1.2,1)
 advanceTicks(w,30*DAY*29,undefined,()=>t.proved!=null)
 assert.ok(t.proved!=null)
 const p=slab(w,60,-130),b=add(w,'cruiser',90,-90)
 assert.equal(command(w,'crew',['plan',{count:2,days:7,lock:rooms[0].id}]),'')
 const q=crewQuote(w)
 assert.equal(q.err,'');assert.equal(q.y,-130);assert.equal(q.tier,'large')
 assert.equal(command(w,'crew',['book']),'')
 advanceTicks(w,30*DAY*12,undefined,()=>w.crew.transfer)
 const j=w.crew.transfer
 assert.equal(j.cruiser,b.id);assert.equal(b.phase,'crew')
 assert.equal(command(w,'heavy',[{id:b.id,work:'go',x:0,y:0}]),'busy')
 advanceTicks(w,30*3600,undefined,()=>w.crew.people.length||w.crew.transfer?.blocked)
 assert.equal(w.crew.people.length,2);assert.equal(b.phase,'ready')
 close(b.x,60,.1);close(b.y,besideHome(rooms[0]).y,.1);assert.ok(b.kwh<120)
 advanceTicks(w,30*600)
 assert.ok(w.crew.people.every(p=>p.room===rooms[3].id))
 assert.equal(command(w,'crew',['return']),'')
 advanceTicks(w,30*3600,undefined,()=>!w.crew.people.length)
 assert.equal(w.crew.returned.length,1);close(b.y,-130+7.9,3)
}
