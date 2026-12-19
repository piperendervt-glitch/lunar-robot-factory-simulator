import assert from 'node:assert/strict'
import {command,advanceTicks,step,init,dock,request,ROVER,rates,restorePower} from '../src/sim.mjs'
import {contracts,origin} from '../src/contracts.mjs'
import {ICE_BASIN,NEAR_ICE} from '../src/terrain.mjs'
import {lineQuote} from '../src/line-build.mjs'
import {stock} from '../src/line-build.mjs'
import {vitaminMass} from '../src/vitamins.mjs'
import {lineEditor,network} from '../src/line-ui.mjs'
import {fill} from '../src/line-dispatch.mjs'
import {position} from '../src/line-physics.mjs'
import {initRadio} from '../src/radio.mjs'
import {earthTick} from '../src/earth.mjs'
const near=(a,b,t=1e-8)=>assert.ok(Math.abs(a-b)<t,a+' ≠ '+b)
const clone=o=>JSON.parse(JSON.stringify(o))
const leg=[dock,{x:-2.7,y:-15}]
const issue=(w,...args)=>command(w,'dispatchLine',[w.lines.at(-1).id,...args])
const secs=(w,t,stop)=>advanceTicks(w,Math.round(30*t),undefined,stop)
function provision(w,kind,options={},points=leg){
 const q=lineQuote(w,kind,points,options)
 assert.equal(q.err,'metal')
 for(const [k,v] of Object.entries(q.parts)){
  if(k==='feed')w.feed+=v
  else (vitaminMass[k]?w.equipment:w.metal.stock)[k]+=v
 }
 const local=origin(w).local
 assert.equal(command(w,'line',[kind,points,options]),'')
 for(const k of Object.keys(q.parts))near(stock(w,k),0)
 assert.equal(origin(w).local,local)
 return w.lines.at(-1)
}
function finish(w){
 const l=w.lines.at(-1),r=w.rovers[0]
 secs(w,24000,()=>!w.lineWork||r.stalled)
 assert.ok(!r.stalled&&!w.lineWork&&l.ready,JSON.stringify([r.stalled,w.lineWork]))
 near(l.built,l.length);near(r.load,0)
 assert.equal(r.lineBuilder,undefined)
 return l
}
function replay(w,ticks){
 const a=clone(w),b=clone(w)
 advanceTicks(a,ticks)
 for(let i=0;i<ticks;i++)step(b)
 advanceTicks(w,13)
 const c=restorePower(clone(w))
 advanceTicks(c,ticks-13)
 assert.deepEqual(clone(b),clone(a))
 assert.deepEqual(clone(c),clone(a))
 return a
}
{
 const w=init(),before=clone(w)
 const q=lineQuote(w,'rope',[dock,ICE_BASIN])
 assert.ok(q.length>296&&q.iceSite&&q.spans.length>=8)
 assert.ok(q.points.every((p,i)=>!i||p.s>q.points[i-1].s))
 assert.equal(lineQuote(w,'rail',[dock,{x:dock.x,y:-5},{x:-2,y:-5}]).err,'curve')
 assert.equal(lineQuote(w,'rail',leg,{mu:.05}).warn,'slip')
 assert.equal(lineQuote(w,'rope',[dock,NEAR_ICE],{tension:2400}).warn,'snap')
 assert.equal(command(w,'line',['road',[dock,{x:1,y:NaN}]]),'range')
 assert.equal(command(w,'line',['rope',leg]),'metal')
 assert.deepEqual(clone(w),before)
 w.feed=w.packedFeed=500
 assert.equal(command(w,'line',['road',leg]),'metal')
 w.feed=w.packedFeed=0
 const l=provision(w,'road',{trip:5})
 assert.equal(l.trips,3)
 assert.equal(l.built,0)
 assert.equal(request(w,0,0),'busy')
 command(w,'configure',['furnace',1,'off'])
 secs(w,20);near(w.lineWork.left,l.joules)
 command(w,'configure',['furnace',1,'all'])
 secs(w,30);near(w.lineWork.left,l.joules-240000)
 replay(clone(w),151)
 command(w,'configure',['builder'+l.builder,1,'off'])
 secs(w,20000)
 assert.equal(w.lineWork.phase,'dock')
 near(w.lineWork.stored,l.kg)
 command(w,'configure',['builder'+l.builder,1,'all'])
 secs(w,22000,()=>l.built>1)
 const j=w.lineWork,r=w.rovers[0]
 assert.ok(l.built<l.length&&!l.ready&&r.lineBuilder===l.builder)
 near(j.installed+j.stored+r.load-l.builderKg,l.kg)
 assert.ok(r.load<=ROVER.cap+1e-9)
 assert.equal(command(w,'auto',[true]),'busy')
 assert.equal(command(w,'line',['road',leg]),'rover')
 replay(clone(w),117)
 const paused=clone(w),route=paused.lines[0]
 assert.equal(issue(paused,'recall'),'')
 assert.ok(paused.lineWork&&paused.rovers[0].load>0)
 secs(paused,150,()=>!paused.lineWork)
 assert.ok(!paused.lineWork&&route.paused&&!paused.rovers[0].service)
 near(route.paused.installed+route.paused.stored,route.kg)
 near(route.built,l.built);near(paused.rovers[0].load,0)
 assert.equal(issue(paused,'resume'),'')
 finish(paused)
 near(origin(paused).local,l.kg)
 finish(w)
 near(l.sinterKwh,l.kg*1.5/3.6)
 near(origin(w).local,l.kg)
 assert.ok(w.accounts.paid.road)
}
const rail=init()
provision(rail,'rail',{core:true,signals:true})
finish(rail)
{
 const w=clone(rail),l=w.lines[0],c=l.carts[0]
 assert.equal(l.fault,'')
 fill(l.hopper,99,9,12,13)
 assert.equal(issue(w,'mode','full'),'')
 secs(w,20)
 assert.equal(c.phase,'load')
 assert.equal(l.delivered,0)
 assert.equal(l.hopper.kg,99)
 fill(l.hopper,1,1,12,13)
 command(w,'configure',['line'+l.id,1,'off'])
 secs(w,20)
 assert.equal(l.hopper.kg,100)
 command(w,'configure',['line'+l.id,1,'all'])
 secs(w,4,()=>c.load)
 assert.equal(c.load,100)
 assert.equal(l.hopper.kg,0)
 const a=replay(w,540),line=a.lines[0]
 near(line.delivered,100);near(a.delivered,90);near(a.ice,10)
 near(a.rawFe,13);near(a.rawOre,12)
 near(line.energy,line.heat+line.lift)
 assert.equal(a.haulDay.length,1);near(a.haulDay[0].kg,90)
 const t=contracts.find(c=>c.id==='autoTon')
 a.haulDay.push({kg:910,t:a.t-86401})
 assert.equal(t.done(a),false)
 a.haulDay.at(-1).t=a.t-86400
 assert.equal(t.done(a),true)
}
{
 const w=clone(rail),l=w.lines[0]
 assert.equal(issue(w,'mode','optimize'),'missing')
 w.equipment.rack=1
 assert.equal(issue(w,'mode','optimize'),'')
 assert.ok(rates(w).link)
 secs(w,2)
 const x=l.carts[0].s
 assert.ok(x>l.apron)
 command(w,'configure',['radio',1,'off'])
 secs(w,10);near(x,l.carts[0].s)
 assert.equal(l.blocked,'link')
 assert.equal(issue(w,'mode','timed'),'')
 secs(w,1);assert.ok(l.carts[0].s>x)
 l.options.gap=0
 secs(w,60)
 assert.equal(l.fault,'buckled')
}
{
 // Both clocks receive the same contact gap. The rack loses control,
 // the local relay still advances, and an uplink waits for contact.
 const w=clone(rail),l=w.lines[0]
 w.equipment.rack=1
 assert.equal(issue(w,'mode','optimize'),'')
 secs(w,2)
 const local=clone(w)
 assert.equal(issue(local,'mode','timed'),'')
 const x=l.carts[0].s
 for(const u of [w,local]){
  u.earthHorizon=Math.PI/2
  u.realism.radio=true
  u.radio=initRadio(u)
  assert.equal(u.radio.mbps,0)
  assert.equal(issue(u,'period',60),'')
  secs(u,2)
  assert.equal(u.radio.queue.length,1)
 }
 near(l.carts[0].s,x);assert.equal(l.blocked,'link')
 assert.ok(local.lines[0].carts[0].s>x)
 delete w.earthHorizon
 w.span=null
 secs(w,4)
 assert.ok(l.carts[0].s>x&&l.period===60)
}
{
 // A report due in the middle of a 60 s interval has the very same
 // reception timestamp when the interval ends in one call.
 const frame=(sampled,x)=>({rovers:[{sampled,x,y:0,z:0,v:0,a:0,w:0,load:0}]})
 const report={report:frame(1,0),queue:[{due:12.25,reacquired:true,body:frame(11,1)}]}
 for(const t of [12.266666666666667,15,60]){
  const w={t,teleop:rail.teleop,downlink:clone(report)}
  earthTick(w,{at:1,end:60},0)
  near(w.downlink.reacquired.t,12.25)
 }
}
{
 const w=init()
 provision(w,'rail',{count:2,signals:true})
 const l=finish(w)
 fill(l.hopper,100,0,10,14)
 issue(w,'mode','timed')
 secs(w,6)
 assert.ok(!l.fault&&l.blocked==='block')
 issue(w,'signals',false)
 const a=replay(w,175)
 assert.equal(a.lines[0].fault,'collision')
 near(a.lines[0].carts[1].load,100)
 near(a.delivered,0)
}
{
 const w=init()
 provision(w,'rail',{battery:true})
 const l=finish(w)
 issue(w,'mode','timed')
 secs(w,60)
 assert.ok(l.carts[0].kwh>0&&l.carts[0].s===l.apron)
 near(l.energy,l.carts[0].kwh+l.heat)
 secs(w,9700,()=>l.carts[0].s>l.apron+.5)
 assert.ok(l.carts[0].s>l.apron&&l.carts[0].kwh<1.2)
 near(l.energy,l.carts[0].kwh+l.heat+l.lift)
}
{
 const w=clone(rail),l=w.lines[0]
 l.options.mu=.05
 issue(w,'mode','timed')
 secs(w,20)
 assert.equal(l.blocked,'slip')
 const u=clone(rail),b=u.lines[0]
 Object.assign(u.rovers[0],position(b,4))
 issue(u,'mode','timed')
 secs(u,6)
 assert.equal(b.fault,'collision')
 // A stationary cart is an obstacle too. Driving into it cannot move it
 // out of the way or silently tunnel through the track.
 const v=clone(rail),car=v.lines[0].carts[0],r=v.rovers[0]
 Object.assign(r,{...dock,a:-Math.PI/2,v:0})
 for(let i=0;i<90&&!r.damage;i++)step(v,[0,-1])
 assert.equal(r.damage,1)
 assert.equal(v.lines[0].fault,'collision')
 assert.ok(r.y>position(v.lines[0],car.s).y+1)
}
{
 const w=init(),q=[dock,{x:5.5,y:-11},{x:22,y:-13}]
 provision(w,'rope',{},q)
 const l=finish(w)
 assert.ok(w.accounts.paid.iceLine)
 assert.equal(issue(w,'mode','full'),'missing')
 assert.equal(issue(w,'survey'),'')
 assert.equal(issue(w,'collect',0),'')
 assert.equal(issue(w,'mode','timed'),'')
 secs(w,400,()=>l.delivered>=200||w.rovers[0].stalled)
 assert.equal(l.delivered,200)
 near(w.delivered,l.delivered)
 const remaining=w.sites.filter(s=>s.line===l.id).reduce((sum,s)=>sum+s.m,0)
 near(570-remaining,l.hopper.kg+l.delivered+w.rovers[0].load+l.carts[0].load,1e-6)
 near(l.energy,l.heat+l.lift)
 assert.equal(issue(w,'collect',-1),'')
 assert.ok(!w.rovers[0].service)
 const ui={D:(a,b)=>b,button:(k,v)=>v,ja:true,duration:x=>String(x)}
 assert.match(network(w,ui,true),/物流の地図/)
 assert.match(lineEditor(w,{kind:'rope',points:q,options:{}},ui).html,/最大張力/)
 const spur=lineQuote(w,'rope',[q.at(-1),{x:24,y:-23}])
 assert.equal(spur.parent,l.id)
}
{
 // Both legs need their own crew, motor, electricity, and travel time.
 const w=init()
 provision(w,'rope')
 const trunk=finish(w)
 provision(w,'rope',{},[leg[1],{x:-2.7,y:-22}])
 const branch=finish(w)
 assert.equal(branch.parent,trunk.id)
 fill(branch.hopper,100,4,12,17)
 assert.equal(issue(w,'switch',false),'')
 assert.equal(issue(w,'mode','timed'),'')
 secs(w,50)
 assert.equal(branch.blocked,'switch')
 near(branch.carts[0].load,100);near(trunk.hopper.kg,0)
 assert.equal(issue(w,'switch',true),'')
 secs(w,2)
 near(branch.carts[0].load,0);near(trunk.hopper.kg,100)
 near(w.delivered,0);near(w.ice,0)
 assert.equal(command(w,'dispatchLine',[trunk.id,'mode','timed']),'')
 secs(w,60)
 near(trunk.delivered,100);near(w.delivered,96);near(w.ice,4)
 assert.equal(w.haulDay.length,1)
}
console.log('PASS line siting, kits, firing, cart power, blocks, impacts, schedules, transfer and deterministic replay')
