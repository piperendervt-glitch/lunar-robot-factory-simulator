import assert from 'node:assert/strict'
import {init,advanceTicks,command} from '../src/sim.mjs'
import {faultFeed,feedPlan,laserFlow,monitor,repeaters} from '../src/mapping-feed.mjs'
import {look} from '../src/mapping-record.mjs'
import {newWorm} from '../src/worm.mjs'
import {changed,STRIDE} from '../src/terrain.mjs'

const run=(w,s,stop)=>advanceTicks(w,Math.round(s*30),undefined,stop)
function send(w,a,why=''){
 assert.equal(command(w,'mapping',[a]),why,JSON.stringify(a))
}
function yard(){
 const w=init({tier:'heavy',items:{reactor:1,battery:1,rover:1,serviceRobot:1}})
 w.terrain.estimated=true
 w.spares=10
 send(w,{do:'unpack',kind:'tender'})
 Object.assign(w.equipment,{wireCart:1,poleRig:1,surveyWire:10,relayPost:30,ditchRig:1,beamKit:1})
 return w
}
function line(w,d=80){
 const points=[{x:8,y:8},{x:8+d,y:8}]
 for(let x=8;x<=8+d;x+=8)look(w,{x,y:8,height:1.2,detail:.05,rays:72,by:10})
 send(w,{do:'feed',points,method:'poles'})
 return w.mapping.feeds.at(-1)
}

function ready(w,d){
 const f=line(w,d)
 run(w,80000,()=>f.ready&&f.rig.phase==='park')
 assert.ok(f.ready&&f.rig.phase==='park')
 return f
}
const flip=(w,f,op='switch')=>send(w,{do:op,id:f.id})
const charge=f=>f.posts.map(p=>p.wh)
const dark=w=>{
 w.lunarOnly=w.batteryIsolated=true
 w.span=null
}
const power=w=>{
 w.lunarOnly=w.batteryIsolated=false
 w.span=null
}
{
 const w=yard(),equipment={...w.equipment}
 const points=[{x:8,y:8},{x:88,y:8}]
 const ask={do:'feed',points,method:'poles'}
 send(w,ask,'unknown')
 assert.equal(w.mapping.feeds?.length||0,0)
 assert.deepEqual(w.equipment,equipment)
 assert.equal(feedPlan([points[0],points[0]],'surface'),null)
 assert.equal(feedPlan([points[0],{x:1009,y:8}],'poles'),null)
 assert.equal(feedPlan(points,'unknown'),null)
 send(w,{...ask,points:[points[1],points[0]]},'invalid')
 send(w,{do:'beam',id:-2},'missing')
 assert.equal(w.equipment.beamKit,1)
 w.metal.stock.plate=2
 w.equipment.carDrive=1
 send(w,{do:'assemble'},'missing')
 assert.equal(w.metal.stock.plate,2)
 assert.equal(w.equipment.carDrive,1)
 assert.equal(w.mapping.tenders[0].fabricate,undefined)
 for(let x=8;x<=88;x+=8)look(w,{x,y:8,height:1.2,detail:.05,rays:72,by:10})
 w.equipment.relayPost=2
 const before={...w.equipment}
 send(w,ask,'missing')
 assert.deepEqual(w.equipment,before)
 assert.equal(w.mapping.feeds?.length||0,0)
 console.log('PASS unmeasured, invalid and undersupplied orders reserve nothing')
}
{
 const w=yard(),f=line(w)
 const left=f.rig.left
 dark(w)
 run(w,100)
 assert.equal(f.why,'power')
 assert.equal(f.used,0)
 assert.equal(f.rig.left,left)
 assert.equal(faultFeed(w,f,0),'invalid')
 power(w)
 run(w,100)
 assert.ok(f.used>0&&f.rig.left<left)
 flip(w,f)
 const partial={...f.rig},energy=f.used
 run(w,300)
 assert.deepEqual(f.rig,partial)
 assert.equal(f.used,energy)
 flip(w,f)
 run(w,4000,()=>f.posts.length===1)
 const [p]=f.posts
 assert.ok(p.wh>0&&!f.ready&&f.built===0)
 flip(w,f)
 const stored=p.wh
 run(w,600)
 assert.ok(p.wh<stored&&p.wh>0&&f.built===0&&!f.net)
 flip(w,f)
 run(w,13000,()=>f.ready&&f.rig.phase==='park')
 assert.ok(f.ready&&f.posts.length===3&&f.net>0)
 assert.equal(w.equipment.wireCart,1)
 assert.equal(w.equipment.poleRig,1)
 assert.equal(w.equipment.relayPost,27)
 assert.equal(w.equipment.surveyWire,9)
 console.log('PASS unpowered drill, interrupted construction, independent relay batteries and returned tools')
}
{
 const w=yard(),f=ready(w),t=w.mapping.tenders[0]
 assert.equal(faultFeed(w,f,3),'invalid')
 flip(w,f,'monitor')
 assert.equal(faultFeed(w,f,1),'')
 assert.equal(faultFeed(w,f,0),'invalid')
 const parts=t.parts
 run(w,1200)
 assert.ok(f.open&&!f.auto&&!f.call&&!t.job&&!f.net&&!f.sent&&f.posts[1].down)
 assert.equal(t.parts,parts)
 flip(w,f,'monitor')
 run(w,600,()=>t.phase==='work')
 assert.ok(f.call&&t.job?.kind==='line'&&t.phase==='work')
 // Withdrawing the request during the arm stroke must not spend parts.
 flip(w,f,'monitor')
 run(w,1200)
 assert.ok(f.open&&!f.call&&!t.job)
 assert.equal(t.parts,parts)
 flip(w,f,'monitor')
 run(w,2400,()=>!f.open&&f.net>0)
 assert.ok(!f.open&&f.on&&f.net>0&&!f.posts[1].down&&!f.call)
 assert.equal(f.repairs,1)
 assert.equal(t.parts,parts-2)
 console.log('PASS monitor off, cancellation during repair and one completed repair')
}
{
 const w=yard(),f=ready(w)
 w.spares=w.mapping.tenders[0].parts=0
 w.realism={...w.realism,meteor:true}
 f.breakAt=w.t+3
 w.span=null
 run(w,2)
 assert.ok(!f.open&&f.net>0)
 run(w,1)
 assert.ok(f.open&&!f.net&&!f.sent&&f.posts[f.fault.index].down)
 assert.equal(f.fault.t,f.breakAt)
 run(w,29)
 assert.ok(!f.call)
 run(w,61)
 assert.ok(f.call&&f.open&&!f.net)
 assert.equal(w.mapping.tenders[0].why,'spares')
 assert.equal(f.repairs,0)
 w.spares=2
 run(w,1800,()=>f.repairs===1)
 assert.ok(f.repairs===1&&!f.open)
 assert.equal(w.spares,0)
 assert.ok(f.breakAt>w.t)
 console.log('PASS meteor, no dispatch before heartbeat, wait for repair stock and resume')
}
{
 const w=yard(),f=line(w,320)
 run(w,60000,()=>f.rig.phase==='reload')
 assert.ok(!f.ready&&f.posts.length===8&&f.built===280)
 run(w,4000,()=>f.rig.phase==='out')
 assert.equal(f.rig.s,0)
 run(w,14000,()=>f.ready&&f.rig.phase==='park')
 assert.ok(f.ready&&f.posts.length===9&&f.rig.phase==='park')
 run(w,36000,()=>repeaters(w).length===9)
 assert.equal(repeaters(w).length,9)
 // Three 40 m spans fit within one link. A gap of four does not.
 assert.equal(faultFeed(w,f,4),'')
 f.posts[3].down=true
 const redundant=monitor(w,f)
 assert.ok(redundant.through&&redundant.call)
 f.posts[5].down=true
 const cut=monitor(w,f)
 assert.ok(!cut.through&&cut.call.rank<redundant.call.rank)
 flip(w,f,'monitor')
 assert.equal(monitor(w,f).call,null)
 console.log('PASS eight-post reload and loss of relay redundancy across a 160 m gap')
}
{
 const w=yard(),m=w.mapping,t=newWorm(m.next++,100,0)
 m.worms.push(t)
 t.kwh=.4
 send(w,{do:'beam',id:t.id})
 const l=m.laser
 assert.equal(w.equipment.beamKit,0)
 dark(w)
 run(w,10)
 assert.ok(!l.used&&!l.input&&!l.net&&l.why==='power')
 power(w)
 const low=t.kwh
 run(w,10)
 assert.ok(l.used>l.delivered+l.heat&&t.kwh>low&&l.net>0)
 assert.ok(laserFlow(w,t,.5).net<laserFlow(w,t).net)
 assert.ok(laserFlow(w,{...t,x:10000}).net<laserFlow(w,t).net)
 const used=l.used
 Object.assign(w.rovers[0],{x:93,y:0})
 w.span=null
 run(w,10)
 assert.equal(l.why,'traffic')
 assert.ok(!l.input&&!l.net&&l.used===used)
 w.rovers[0].x=-1
 w.crew.eva={x:90,y:0,phase:'outside'}
 assert.equal(laserFlow(w,t).why,'traffic')
 delete w.crew.eva
 w.heavy.push({x:50,y:0})
 assert.equal(laserFlow(w,t).why,'traffic')
 w.heavy.pop()
 send(w,{do:'beam',id:0})
 run(w,10)
 assert.ok(!l.input&&!l.net&&l.used===used)
 send(w,{do:'beam',id:t.id})
 run(w,5)
 assert.ok(l.net>0&&l.used>used&&!w.equipment.beamKit)
 w.terrain.estimated=false
 for(let i=490;i<=510;i++)for(let j=-10;j<=10;j++)w.terrain.dz[i+j*STRIDE]=12
 changed(w.terrain,50,0,3)
 assert.equal(laserFlow(w,t).why,'shadow')
 console.log('PASS laser interlocks for power, rover, person, machinery, terrain and manual stop')
}
{
 const w=yard(),f=ready(w),m=w.mapping
 const t=newWorm(m.next++,88,6)
 m.worms.push(t)
 assert.equal(laserFlow(w,{...t,x:89,y:8.1}).why,'traffic') // terminal post across the ray
 t.kwh=.5
 send(w,{do:'beam',id:t.id})
 run(w,60)
 assert.ok(f.net>0&&!m.laser.input&&!m.laser.used)
 flip(w,f)
 run(w,60)
 assert.ok(!f.net&&m.laser.input>0&&m.laser.net>0)
 const used=m.laser.used
 flip(w,f)
 run(w,60)
 assert.ok(f.net>0&&!m.laser.input&&m.laser.used===used)
 console.log('PASS laser backup and no double supply at a live cable terminal')
}
{
 const w=yard(),f=ready(w)
 const nominal=f.net,initial=charge(f)
 w.batteryIsolated=true
 w.damage=.975
 w.span=null
 run(w,60)
 assert.ok(f.net>0&&f.net<nominal&&f.loss>0)
 // At reduced power even a live line cannot run all relay radios.
 assert.ok(charge(f).every((wh,i)=>wh<initial[i]&&wh>initial[i]-24/60))
 w.damage=0
 power(w)
 flip(w,f)
 const reserve=charge(f)
 run(w,300)
 assert.ok(charge(f).every((wh,i)=>wh<reserve[i]))
 run(w,15000)
 assert.ok(charge(f).every(wh=>wh===0))
 assert.equal(repeaters(w).length,0)
 dark(w)
 flip(w,f)
 run(w,600)
 assert.ok(!f.net&&!f.sent&&charge(f).every(wh=>wh===0))
 power(w)
 const powerAt=f.delivered
 run(w,300)
 assert.ok(charge(f).every(wh=>wh>0))
 assert.ok(charge(f).reduce((sum,wh)=>sum+wh,0)<=1000*(f.delivered-powerAt)+1e-8)
 assert.equal(repeaters(w).length,3)
 run(w,36000)
 assert.ok(charge(f).every(wh=>wh>99&&wh<=100))
 console.log('PASS partial power, grid outage, complete depletion and energy-limited post recharge')
}
