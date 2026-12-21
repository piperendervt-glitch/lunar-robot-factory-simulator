import assert from 'node:assert/strict'
import {init,plan,chassis} from '../src/sim.mjs'
import {routeCheck,landerWall,debrisBlocked} from '../src/traverse.mjs'
import {townBlocked} from '../src/town-space.mjs'
import {footprint} from '../src/supply.mjs'
import {landedGuest} from '../src/services.mjs'

// Both endpoints are clear. Independently sample each returned chord
// against the physical boundary, including its off-grid approach.
for(const y of [-14,-31]){
 const o={x:0,y}
 const circle=radius=>(w,r,x,v)=>Math.hypot(x-o.x,v-o.y)<=radius
 const town=(w,r,x,v)=>townBlocked(w,x,v)
 const segment=[{x:-1,y,z:0,s:0},{x:1,y,z:0,s:2}]
 for(const [kind,place,blocked] of [
  ['vehicle',w=>w.rovers.push({...w.rovers[0],...o,v:1}),circle(chassis)],
  ['cart',w=>w.lines.push({kind:'rail',ready:true,points:segment,carts:[{s:1}]}),circle(1.02)],
  ['tower',w=>w.winter.towers.push(o),circle(1.3)],
  ['reactor',w=>w.fission=o,circle(1.23)],
  ['guest',w=>w.port.guest={...o,arrived:true},circle(2.13)],
  ['EVA',w=>w.crew.eva={...o,phase:'outside',z:0},circle(1.02)],
  ['debris',w=>w.debris.push({...o,landed:true}),debrisBlocked],
  ['bridge',w=>w.port.bridge={open:true,a:segment[0],b:segment[1]},town],
  ['pod',w=>w.ryuguLog={landings:[o]},town],
  ['wall',w=>w.buildings.push({x:0,y:y+1,level:0,rot:0,kind:'wall'}),town],
  ['habitat',w=>w.habitats.push(o),town],
  ['excavation',w=>w.lineWork={plan:{...o,method:'cut'}},town],
  ['broken rail',w=>w.driver={x:0,y:y+5,z0:20,az:180,pitch:0,length:100,sections:[{broken:{}}]},town]
 ]){
  const w=init(),r=Object.assign(w.rovers[0],{x:-6.13,y}),end={x:6.15,y}
  place(w)
  const clear=routeCheck(w,r,end,r,footprint,landedGuest(w))
  assert.ok(clear(r.x,y,r.x,y)&&clear(end.x,y,end.x,y),kind)
  assert.ok(!clear(r.x,y,end.x,y),kind)
  const path=plan(w,r,end)
  assert.ok(path?.length,kind)
  let a=r
  for(const b of [...path,end]){
   const n=Math.ceil(Math.hypot(a.x-b.x,a.y-b.y)*100)||1
   for(let i=0;i<=n;i++){
    const x=a.x+(b.x-a.x)*i/n,v=a.y+(b.y-a.y)*i/n
    assert.ok(!blocked(w,r,x,v)&&!landerWall(x,v),kind+' '+x+','+v)
   }
   a=b
  }
 }
}
{
 // The nearest lattice point lies inside the hull clearance. Only a
 // non-inward first segment permits leaving the physical contact.
 const w=init(),r=w.rovers[0],l={x:2,y:-19,tier:'large'}
 w.landers.push(l)
 Object.assign(r,{x:l.x+footprint(l.tier)+.53,y:l.y})
 for(const goal of [{x:-6,y:-24},{x:-6,y:-29}]){
  const path=plan(w,r,goal)
  assert.ok(path?.length&&path[0].x>=r.x)
 }
}
console.log('PASS swept route clearance, off-grid starts and goals, contacts and detours')
