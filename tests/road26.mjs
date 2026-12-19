import assert from 'node:assert/strict'
import {init,advanceTicks,step,ROVER,pose} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {roadFactor,terrainState,tread,excavate,impactGround,push,paved} from '../src/terrain.mjs'
import {roadSoil,polarRoute} from '../src/traverse.mjs'
import {wheel} from '../src/physics.mjs'
import {wheelDust} from '../src/deposition.mjs'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,a+' ≠ '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
{
 const w={terrain:terrainState()},r={x:0,y:0,a:0}
 const roll=()=>tread(w,r,100,.07,.144)
 const pass=()=>{
  for(let i=0;i<100;i++)roll()
  r.x=.5;roll();r.x=0;roll()
 }
 const resistance=()=>wheel(100,.3,.32,.144,roadSoil(roadFactor(w,0,0))).Rc
 const initial=resistance()
 pass()
 close(roadFactor(w,0,0),.005)
 assert.ok(resistance()<initial)
 for(let i=0;i<20;i++)pass()
 close(roadFactor(w,0,0),.04)
 const h=copy(w)
 impactGround(h,{x:0,y:0,radius:1,depth:.25,escaped:0})
 close(roadFactor(h,0,0),0)
 push(w,{left:0,row:0,span:1,cut:0},ROVER.scoop)
 close(roadFactor(w,0,0),1)
 excavate(w,{x:0,y:0},.1,.08)
 close(roadFactor(w,0,0),0)
}
function world(built){
 const w=init({...presets.standard,realism:{wear:true}})
 if(built)w.lines.push({id:71,kind:'road',built,length:12,ready:built===12,
  points:[{x:-1,y:-3,s:0},{x:-1,y:-15,s:12}],carts:[]})
 return w
}
{
 const w=world(1)
 assert.ok(paved(w,-1,-4)&&!paved(w,-1,-4.01))
 assert.ok(!paved(w,-.19,-3.5))
 for(const shear of [.01,.02,.03]){
  const apply=world=>{
   const r=world.rovers[0]
   Object.assign(r,{slip:shear,w:1,sink:.01})
   wheelDust(world,r,pose(world),1,ROVER)
   return r.dust.rear
  }
  close(apply(world(12)),apply(world(0))*.1)
 }
}
{
 const loose=world(0),hard=world(12),slow=copy(hard)
 for(const w of [loose,hard])advanceTicks(w,70,[0,-1])
 for(let i=0;i<70;i++)step(slow,[0,-1])
 assert.deepEqual(copy(hard),copy(slow))
 const s=loose.rovers[0],r=hard.rovers[0]
 const parts=w=>w.health.rover0.parts
 assert.ok(r.y<s.y&&r.sink<s.sink&&r.watts<s.watts&&r.dust.rear<s.dust.rear)
 assert.ok(parts(hard).wheels.wear<parts(loose).wheels.wear)
 close(parts(hard).drive.used,parts(hard).wheels.used)
 close(parts(hard).drive.used,parts(hard).bearings.used)
 assert.ok(Object.keys(loose.terrain.pressure).length>0)
 assert.deepEqual(hard.terrain.pressure,{})
}
{
 // A paved path cannot override the physical grade or a parked tower.
 const w=world(12)
 w.winter.towers.push({x:-1,y:-10})
 const path=polarRoute(w,{x:-1,y:-4},{x:-1,y:-14},w.rovers[0])
 assert.ok(path.some(p=>Math.abs(p.x+1)>=1.6))
 const blocked=polarRoute(w,{x:-1,y:-4},{x:-1,y:-10},w.rovers[0])
 assert.equal(blocked,null)
}
console.log('PASS traffic history, loose replacement, blade, paved travel, wear, dust and route constraints')
