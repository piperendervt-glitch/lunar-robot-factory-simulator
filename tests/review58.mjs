// System review: nothing that can break in ordinary play may end the
// campaign for good, and nothing is taken apart without a robot.
import assert from 'node:assert/strict'
import {command,advanceTicks,step,init,dock,restorePower,ground} from '../src/sim.mjs'
import {lineQuote,stock} from '../src/line-build.mjs'
import {repairQuote,repairPlan,stripQuote} from '../src/line-repair.mjs'
import {maintenanceQuote} from '../src/maintenance.mjs'
import {vitaminMass} from '../src/vitamins.mjs'
import {fill} from '../src/line-dispatch.mjs'
import {position,railClearance} from '../src/line-physics.mjs'
import {excavate} from '../src/terrain.mjs'
import {roverSpec} from '../src/rover.mjs'
import {lead,leadIndex} from '../src/site-lead.mjs'
import {realism} from '../src/realism.mjs'
import {presets} from '../src/manifest.mjs'
import {clearAzimuth} from '../src/clear-view.mjs'
import {startWorld} from '../src/starts/index.mjs'

const near=(a,b,t=1e-6)=>assert.ok(Math.abs(a-b)<t,a+' ≠ '+b)
const clone=o=>JSON.parse(JSON.stringify(o))
const leg=[dock,{x:-2.7,y:-15}]
const issue=(w,...args)=>command(w,'dispatchLine',[w.lines.at(-1).id,...args])
const secs=(w,t,stop)=>advanceTicks(w,Math.round(30*t),undefined,stop)
function supply(w,parts){
 for(const [k,v] of Object.entries(parts)){
  if(k==='feed')w.feed+=v
  else (vitaminMass[k]?w.equipment:w.metal.stock)[k]+=v
 }
}
function lay(kind,options={},points=leg,w=init()){
 supply(w,lineQuote(w,kind,points,options).parts)
 assert.equal(command(w,'line',[kind,points,options]),'')
 secs(w,24000,()=>!w.lineWork)
 assert.ok(w.lines.at(-1).ready)
 return w
}
function mate(w,x,y,spec=w.rovers[0].spec){
 const r=clone(w.rovers[0])
 Object.assign(r,{x,y,spec:{...spec},v:0,w:0,load:0,standby:true})
 delete r.service;delete r.damage
 w.rovers.push(r)
 return r
}
// The same order in one call, tick by tick, and across a save.
function replay(w,ticks){
 const a=clone(w),b=clone(w)
 advanceTicks(a,ticks)
 for(let i=0;i<ticks;i++)step(b)
 advanceTicks(w,17)
 const c=restorePower(clone(w))
 advanceTicks(c,ticks-17)
 assert.deepEqual(clone(b),clone(a))
 assert.deepEqual(clone(c),clone(a))
 return a
}
const rail=lay('rail'),rope=lay('rope')

{
 // Rover 02 is hit on the track. 01 straightens the chassis on site with
 // spares from the store, then the crew fits a new wheel to the cart.
 const w=clone(rail),l=w.lines[0]
 const r=mate(w,...Object.values(position(l,6)).slice(0,2))
 issue(w,'mode','timed')
 secs(w,30,()=>l.fault)
 assert.equal(l.fault,'collision');assert.equal(r.damage,1);near(l.faultAt,l.carts[0].s)
 assert.equal(command(w,'target',[1,'point',null,{x:4,y:-9}]),'')
 secs(w,60);near(r.v,0)
 assert.equal(maintenanceQuote(w,{target:'rover0',actor:'rover1',action:'mend'}).err,'invalid')
 const q=maintenanceQuote(w,{target:'rover1',actor:'rover0',action:'mend'})
 assert.deepEqual([q.err,q.spares],['',20])
 supply(w,{wheel:1})
 assert.equal(issue(w,'repair'),'occupied')
 const spares=w.spares
 assert.equal(command(w,'maintain',[{target:'rover1',actor:'rover0',action:'mend'}]),'')
 const done=replay(clone(w),900)
 assert.ok(done.maintenance.active)
 secs(w,3000,()=>!w.maintenance.active)
 assert.ok(!r.damage);near(w.spares,spares-20)
 near(w.maintenance.scrap.at(-1).kg,20)
 command(w,'stop',[],1)
 assert.equal(command(w,'target',[1,'point',null,{x:4,y:-9}]),'')
 secs(w,300,()=>!r.goal);near(r.x,4,.3)
 const wheels=w.metal.stock.wheel
 secs(w,300,()=>!w.rovers[0].v&&!w.rovers[0].goal)
 assert.equal(repairQuote(w,l).err,'')
 assert.equal(issue(w,'repair'),'')
 near(w.metal.stock.wheel,wheels-1)
 replay(clone(w),1200)
 secs(w,3000,()=>!w.lineWork)
 assert.ok(!w.lineWork&&!l.fault&&l.repairs===1)
 fill(l.hopper,100,0,10,14)
 secs(w,900,()=>l.delivered)
 near(l.delivered,100);assert.equal(l.fault,'')
}
{
 // A wrecked vehicle can also be towed home first. It cannot work.
 const w=clone(rail)
 w.rovers[0].damage=1
 mate(w,1,-9)
 assert.equal(maintenanceQuote(w,{target:'rover1',actor:'rover0',action:'tow'}).err,'unavailable')
 Object.assign(w.rovers[0],{x:4,y:-9,damage:1})
 w.rovers[1].x=0
 assert.equal(command(w,'maintain',[{target:'rover0',actor:'rover1',action:'tow'}]),'')
 secs(w,1200,()=>!w.maintenance.active)
 assert.ok(Math.hypot(w.rovers[0].x-dock.x,w.rovers[0].y-dock.y)<2.5)
}
{
 // Contacts and motors wear out. Each spare is a real part of the store.
 const w=clone(rope),l=w.lines[0]
 for(const [fault,key] of [['relay','relayFe'],['motor','motor']]){
  l.fault=fault
  if(fault==='motor')l.carts[0].run=l.drive.hours*3600+1
  else l.pulses=100000
  assert.equal(issue(w,'repair'),'metal')
  supply(w,{[key]:1})
  assert.equal(issue(w,'repair'),'')
  // A recall hands the part back.
  secs(w,5)
  assert.equal(issue(w,'recall'),'')
  secs(w,400,()=>!w.lineWork)
  assert.equal(stock(w,key),1);assert.equal(l.fault,fault)
  assert.equal(issue(w,'repair'),'')
  secs(w,2000,()=>!w.lineWork)
  assert.equal(l.fault,'');assert.equal(stock(w,key),0)
 }
 near(l.pulses,0);near(l.carts[0].run,0)
 issue(w,'mode','timed');fill(l.hopper,100,0,10,14)
 secs(w,900,()=>l.delivered)
 near(l.delivered,100)
}
{
 // Dig away one support. Fired blocks bring it back to its height.
 const w=clone(rail),l=w.lines[0],p=l.points[8]
 excavate(w,{x:p.x,y:p.y},300,.9)
 secs(w,1)
 assert.equal(l.fault,'foundation')
 const q=repairQuote(w,l)
 assert.ok(q.parts.feed>=3&&q.stops.length>=1)
 w.feed=w.packedFeed=0
 assert.equal(issue(w,'repair'),'metal')
 w.feed=q.parts.feed+1
 assert.equal(issue(w,'repair'),'')
 assert.equal(w.lineWork.phase,'print')
 secs(w,20000,()=>!w.lineWork)
 near(w.feed,1)
 assert.equal(l.fault,'')
 assert.ok(l.points.some(p=>p.shim>.05))
 near(ground(p.x,p.y,w)+(l.points[8].shim||0),l.points[8].z,.081)
 secs(w,60);assert.equal(l.fault,'')
}
{
 // Closed joints and a dusty contact rail are treated along the run.
 const w=lay('rail',{gap:0}),l=w.lines[0]
 l.fault='buckled'
 supply(w,{rail:2})
 assert.equal(issue(w,'repair'),'')
 secs(w,4000,()=>!w.lineWork)
 assert.deepEqual([l.fault,l.options.gap],['',4])
 l.dust=.005;l.fault='short'
 assert.deepEqual(repairPlan(w,l).parts,{})
 assert.equal(issue(w,'repair'),'')
 secs(w,4000,()=>!w.lineWork)
 near(l.dust,0);assert.equal(l.fault,'')
}
{
 // Two carts cannot pass on a single track. The quote says so, and a
 // jammed run can be taken up again. Every whole part comes back.
 const w=init()
 assert.equal(lineQuote(w,'rail',leg,{count:2,signals:true}).warn,'single')
 lay('rail',{count:2},leg,w)
 const l=w.lines[0],parts={...l.parts}
 assert.equal(issue(w,'strip'),'')
 assert.equal(issue(w,'recall'),'')
 secs(w,400,()=>!w.lineWork)
 assert.ok(l.paused&&w.lines.length===1)
 assert.equal(issue(w,'resume'),'')
 replay(clone(w),3000)
 secs(w,60000,()=>!w.lineWork)
 assert.equal(w.lines.length,0)
 for(const [k,n] of Object.entries(parts))near(stock(w,k),n)
 near(w.rovers[0].load,0);assert.equal(w.rovers[0].lineBuilder,undefined)
 // The recovered set is enough for the next run.
 assert.equal(command(w,'line',['rail',leg,{count:2}]),'')
}
{
 const w=clone(rail),l=w.lines[0]
 issue(w,'mode','timed')
 assert.equal(issue(w,'strip'),'running')
 issue(w,'mode','off')
 fill(l.hopper,50,0,10,14)
 assert.equal(issue(w,'strip'),'loaded')
 // A dead run cannot be emptied. Its soil stays on the ground.
 l.fault='snap'
 assert.equal(issue(w,'repair'),'rebuild')
 assert.equal(stripQuote(w,l).lost,true)
 assert.equal(issue(w,'strip'),'')
}
{
 // Another mining rover can take over the site jobs.
 const w=init()
 mate(w,2,-7)
 assert.equal(leadIndex(w),0)
 assert.equal(command(w,'lead',[4]),'invalid')
 assert.equal(command(w,'lead',[1]),'')
 assert.equal(lead(w),w.rovers[1])
 w.rovers[0].damage=1
 Object.assign(w.rovers[0],{x:4,y:-7})
 supply(w,lineQuote(w,'road',leg).parts)
 assert.equal(command(w,'line',['road',leg]),'')
 assert.equal(w.rovers[1].service,'line');assert.equal(w.rovers[0].service,undefined)
 assert.equal(command(w,'lead',[0]),'busy')
 replay(clone(w),900)
 secs(w,60000,()=>!w.lineWork)
 assert.ok(w.lines[0].ready)
 assert.equal(command(w,'lead',[0]),'')
 assert.ok(!('lead' in w))
 w.rovers[1].spec=roverSpec({...w.rovers[1].spec,arm:false})
 assert.equal(command(w,'lead',[1]),'missing')
}
{
 // The parts of a vehicle in the middle of a job are not up for grabs.
 const w=init({...presets.standard,realism:realism('standard')})
 mate(w,2,-7)
 advanceTicks(w,1)
 w.health.rover0.failed='drive'
 w.rovers[0].service='line'
 assert.equal(maintenanceQuote(w,{target:'rover0',actor:'rover1',action:'salvage'}).err,'busy')
}
{
 // The developed base has built across part of an old pipe since it was
 // laid. The crew works from beside what stands there now.
 const w=await startWorld('advanced')
 const {id}=w.lines.find(l=>l.fault==='foundation')
 assert.equal(command(w,'dispatchLine',[id,'repair',0]),'')
 secs(w,30000,()=>!w.lineWork)
 const l=w.lines.find(a=>a.id===id)
 assert.equal(l.fault,'')
 assert.ok(l.points.some(p=>p.shim>.08))
 assert.equal(command(w,'dispatchLine',[id,'strip',0]),'')
 replay(clone(w),900)
 secs(w,30000,()=>!w.lineWork)
 assert.ok(!w.lineWork&&!w.lines.includes(l)&&!w.rovers[0].stalled)
}
{
 // "Show location" must not put the camera inside a bay beside the subject.
 const w=init(),p={x:0,y:-8,z:.3},look=()=>clearAzimuth(w,p,.4,.55,6)
 assert.equal(look(),.4)
 w.buildings=[{x:2,y:-13,z:.4}]
 const turned=look()
 assert.ok(turned!==.4&&Math.abs(turned-.4)<1)
 w.buildings=Array.from({length:36},(_,i)=>({x:3*Math.sin(i/6*Math.PI),y:-8-3*Math.cos(i/6*Math.PI),z:.4}))
 assert.equal(look(),.4)
}
console.log('review58 ok')
