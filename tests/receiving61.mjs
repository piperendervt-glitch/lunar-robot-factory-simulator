// Where fired cargo ends up. A test brings its cargo back, a real shot does
// not, and the robot at the landing point sets up the net and empties it.
import assert from 'node:assert/strict'
import {init,executeCommand,advanceTicks,restorePower} from '../src/sim.mjs'
import {sky} from '../src/physics.mjs'
import {driverScene} from './driver-scenes.mjs'
import {cask} from '../src/driver-load.mjs'
import {shotPlan,driverRate} from '../src/driver.mjs'
import {ROBOT,STORE,RADIUS,MASTS,deploySeconds,fetchSeconds,deployPose,fetchPose,storePoint,room,task,siteSun,receivers} from '../src/driver-receiver.mjs'
import {driverPanel,receiverState} from '../src/driver-ui.mjs'
import {landerSites} from '../src/receiver-view.mjs'

const issue=(w,...args)=>executeCommand(w,{cmd:'driver',args})
const ok=(w,...args)=>assert.equal(issue(w,...args),'',JSON.stringify(args))
const copy=w=>restorePower(JSON.parse(JSON.stringify(w)))
const until=(w,test,seconds=400000)=>{
 if(!test())advanceTicks(w,30*seconds,undefined,()=>test()||w.tip)
 assert.ok(test()&&!w.tip,String(test))
}
const near=(a,b,e=1e-6)=>assert.ok(Math.abs(a-b)<e,a+' '+b)
const JP={ja:true,D:(en,ja)=>ja,button:(k,t)=>'['+k+'|'+t+']',duration:String,credits:String}
const p={target:'surface'}
{
 // The robot walks out and back and never lets go of the parcel between.
 near(fetchPose(50,0).robot,0);near(fetchPose(50,0).cargo,1)
 near(fetchPose(50,fetchSeconds(50)).robot,0);near(fetchPose(50,fetchSeconds(50)).cargo,0)
 near(deployPose(0).masts,0);near(deployPose(deploySeconds).masts,MASTS);near(deployPose(deploySeconds).net,1)
 let cargo=1
 for(let t=0;t<=fetchSeconds(50);t+=10){
  const q=fetchPose(50,t)
  assert.ok(q.cargo<=cargo&&q.robot>=0&&q.robot<=1)
  // The parcel moves only while the robot stands at the net.
  if(q.cargo<cargo)near(q.robot,1)
  cargo=q.cargo
 }
 assert.ok(STORE>RADIUS)
}
const w=driverScene(100,128,{bucket:30,supports:6,banks:10})
w.feed=2000;w.credits=3000
const d=w.driver
{
 // Testing brings the cargo back to the store with the cart.
 const feed=w.feed
 ok(w,'fire',{target:'test'})
 until(w,()=>!d.shot)
 // Only the clay of its shell stays baked, and that shell is kept for reuse.
 near(w.feed,feed-cask(10));assert.equal(d.casks.length,1)
 assert.ok(!d.flying?.length&&!receivers(d).length)
 assert.ok(driverPanel(w,{target:'test'},JP).includes('荷物は戻ります'))
}
{
 // The lander brings folded gear. Nothing is caught before the net is up.
 ok(w,'receiver',p)
 assert.equal(landerSites(d,w.t).length,0)
 until(w,()=>d.net)
 const n=d.net,landed=w.t
 assert.equal(room(n),0);assert.equal(task(n).kind,'deploy')
 assert.ok(shotPlan(w,p).overload&&shotPlan(w,p).clearing)
 assert.ok(receiverState(w,n,JP).includes('網を張っています'))
 assert.equal(landerSites(d,w.t).length,1)
 const b=copy(w)
 until(w,()=>n.units)
 assert.ok(w.t-landed>=deploySeconds-1)
 // A saved world continues to the same moment.
 until(b,()=>b.driver.net.units)
 near(b.t,w.t);near(b.driver.net.robot.kwh,n.robot.kwh)
 assert.equal(room(n),300);assert.equal(task(n),null)
}
{
 // A real shot leaves its cargo at the target. The cart returns empty.
 const n=d.net,feed=w.feed
 ok(w,'fire',{...p,kg:200})
 until(w,()=>n.waiting.length)
 const parcel=n.waiting[0]
 assert.ok(feed-w.feed>200)
 assert.deepEqual(n.cargo,{})
 near(room(n),300-parcel.kg)
 const s=storePoint(n,d.az)
 near(parcel.metres,Math.hypot(parcel.x-s.x,parcel.y-s.y))
 // A second heavy parcel would find the net still in use.
 assert.ok(shotPlan(w,{...p,kg:200}).clearing)
 until(w,()=>!n.waiting.length)
 near(n.cargo.feed,200);assert.equal(room(n),300);assert.equal(n.pile.length,1)
}
{
 // A series waits for the robot at the other end instead of losing cargo.
 const n=d.net,lost=d.lost
 let waits=0
 ok(w,'repeat',{...p,kg:200,seconds:60})
 const goal=n.cargo.feed+600
 until(w,()=>{waits+=!!d.repeat?.wait;return n.cargo.feed>=goal-1e-6||!d.repeat})
 assert.ok(d.repeat&&d.lost===lost)
 assert.ok(driverRate(w,d,shotPlan(w,{...p,kg:200}),1e4).cycle>=fetchSeconds(STORE))
 ok(w,'stop')
 until(w,()=>!d.shot&&!d.flying?.length&&!n.waiting.length)
}
{
 // Its panel depends on the Sun above the site. Without it the pack drains
 // and the job stops where it is, then goes on in daylight.
 const b=copy(w),n=b.driver.net
 n.waiting.push({key:'feed',net:10,kg:11,x:n.x,y:n.y,metres:STORE})
 n.robot.kwh=.02
 b.sun=sky(b.t,undefined,b)
 let dark=null
 for(let t=b.t;t<b.t+30*86400&&dark==null;t+=21600){b.sun=sky(t,undefined,b);if(!siteSun(b,n))dark=t}
 assert.ok(dark!=null)
 b.t=dark
 advanceTicks(b,30*7200)
 assert.ok(n.waiting.length===1&&n.robot.kwh<1e-6&&n.robot.done>0)
 assert.ok(receiverState(b,n,JP).includes('日光を待っています'))
 const done=n.robot.done
 until(b,()=>siteSun(b,n)===1,30*86400)
 until(b,()=>!n.waiting.length,86400)
 assert.ok(done<fetchSeconds(STORE)&&n.robot.kwh>=0&&n.robot.kwh<=ROBOT.pack)
}
{
 // Saves from before the robot keep a net that is ready to use.
 const b=copy(w)
 b.driver.net={x:d.net.x,y:d.net.y,z:d.net.z,range:d.net.range,arrival:0,kg:250,cargo:{feed:5}}
 const c=copy(b),n=c.driver.net
 assert.equal(room(n),300);assert.equal(receiverState(c,n,JP),'受け取れます')
 ok(c,'fire',p)
 until(c,()=>n.waiting?.length)
 until(c,()=>!n.waiting.length)
 near(n.cargo.feed,15)
}
assert.equal(room(init().driver?.net),0)
console.log('PASS test return, folded net, real shots, clearing the net, series, night and older saves')
