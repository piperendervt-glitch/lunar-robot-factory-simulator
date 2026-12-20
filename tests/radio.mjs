import assert from 'node:assert/strict'
import {init,advanceTicks,command,rates} from '../src/sim.mjs'
import {sky} from '../src/physics.mjs'
import {NEAR_ICE} from '../src/terrain.mjs'
import {configure} from '../src/power.mjs'
import {buyRelay,relayPrice,relayWindow,radioStatus,localNetwork,solarStorm} from '../src/radio.mjs'

const start=(items={},flags={})=>init({tier:'heavy',items:{reactor:1,rover:1,rack:1,...items},realism:{radio:true,...flags}})
const reload=w=>JSON.parse(JSON.stringify(w))
function at(w,t){
 w.t=t
 w.sun=sky(t,undefined,w)
 w.span=null
}
{
 const intro=start({},{radio:false})
 assert.equal(command(intro,'ice',[true]),'')
 assert.ok(intro.feedIce&&!intro.radio)
 const w=start(),p={x:4,y:-5}
 assert.equal(command(w,'via',[p]),'')
 p.x=99
 assert.equal(command(w,'ice',[true]),'')
 advanceTicks(w,38)
 assert.ok(!w.freightRoute&&!w.feedIce)
 const saved=reload(w)
 advanceTicks(w,1)
 assert.equal(w.freightRoute.via.x,4)
 assert.equal(w.feedIce,false)
 advanceTicks(w,1)
 assert.ok(w.feedIce&&!w.radio.queue.length)
 advanceTicks(saved,2)
 assert.deepEqual(saved,w)
 assert.equal(w.radio.last,1/30)
 command(w,'target',[0,'rock',-900],0)
 advanceTicks(w,39)
 assert.equal(w.history.at(-1).type,'commandFailed')
 assert.equal(w.history.at(-1).detail,'blocked')
 console.log('PASS command propagation, independent form snapshots, slot spacing, rejection and mid-flight reload')
}
{
 const w=start()
 command(w,'target',[0,'rock',1],0)
 advanceTicks(w,39)
 assert.ok(w.rovers[0].goal)
 const cash=w.credits
 w.earthDir=[0,0,-1]
 command(w,'stop',[],0)
 advanceTicks(w,900)
 assert.equal(w.rovers[0].load,200) // committed locally before contact loss
 assert.equal(w.radio.queue[0].stage,'queued')
 assert.equal(w.radio.report.ore,0) // surface cargo increased out of view
 assert.equal(w.credits,cash)
 assert.ok(radioStatus(w).age>29&&w.history.some(h=>h.type==='linkDown'))
 delete w.earthDir
 w.span=null
 advanceTicks(w,38)
 assert.equal(w.radio.queue.length,1)
 advanceTicks(w,1)
 assert.ok(!w.radio.queue.length&&w.history.some(h=>h.type==='linkUp'))
 advanceTicks(w,1)
 assert.equal(w.radio.report,undefined)
 configure(w,'base',1,'off')
 command(w,'ice',[true])
 advanceTicks(w,90)
 assert.equal(radioStatus(w).route,'power')
 assert.equal(w.feedIce,false)
 assert.equal(rates(w).compute,0)
 console.log('PASS on-board navigation continues, Earth queue and paid traffic wait for contact and power')
}
{
 const w=start()
 w.earthHorizon=Math.PI/2
 const direct=radioStatus(w),credits=w.credits
 assert.ok(direct.relay&&!direct.direct&&!direct.mbps&&!direct.owned)
 assert.ok(relayWindow(w).set>1700)
 assert.equal(buyRelay(w),'')
 assert.equal(buyRelay(w),'state')
 assert.equal(credits-w.credits,relayPrice(w))
 assert.equal(w.accounts.freight,relayPrice(w))
 assert.equal(rates(w).compute,1.6)
 assert.equal(radioStatus(w).route,'relay')
 command(w,'ice',[true])
 command(w,'ice',[false])
 advanceTicks(w,41)
 assert.equal(w.feedIce,false)
 advanceTicks(w,1)
 assert.equal(w.feedIce,true)
 advanceTicks(w,2)
 assert.equal(w.feedIce,false)
 const snapshot=reload(w)
 advanceTicks(w,30*2000)
 assert.equal(rates(w).compute,0)
 assert.equal(radioStatus(w).route,'horizon')
 for(let i=0;i<200;i++)advanceTicks(snapshot,300)
 assert.deepEqual(w,snapshot)
 const unpaid=start()
 unpaid.credits=0
 assert.equal(buyRelay(unpaid),'fund')
 assert.equal(unpaid.radio.owned,false)
 console.log('PASS paid relay passes, shared 4 Mbit/s capacity and blackout at orbital set')
}
{
 const w=start()
 // The north floor of the subpixel crater is hidden by its lip at
 // garage height. Raising the feed by 4 m restores the direct path.
 const shadow={x:NEAR_ICE.x,y:NEAR_ICE.y+1}
 Object.assign(w.rovers[0],shadow)
 assert.deepEqual(localNetwork(w),[false])
 command(w,'stop',[],0)
 command(w,'ice',[true])
 advanceTicks(w,60)
 assert.equal(w.radio.queue[0].stage,'local')
 assert.ok(w.feedIce)
 assert.equal(rates(w).ai,0)
 w.equipment.mast=1
 w.span=null
 advanceTicks(w,1800)
 assert.equal(w.radio.queue.length,0)
 assert.equal(rates(w).ai,4)
 assert.ok(w.history.some(h=>h.type==='localDown')&&w.history.some(h=>h.type==='localUp'))
 const mesh=start({rover:2})
 Object.assign(mesh.rovers[0],shadow)
 Object.assign(mesh.rovers[1],{x:0,y:-27})
 assert.deepEqual(localNetwork(mesh),[false,true]) // asleep
 mesh.camera=1
 assert.deepEqual(localNetwork(mesh),[true,true])
 mesh.rovers[1].kwh=0
 assert.deepEqual(localNetwork(mesh),[false,true])
 console.log('PASS cold-trap radio shadow, independent base commands, mast and powered surface repeater')
}
{
 const w=start()
 at(w,525470)
 assert.equal(solarStorm(w.seed,525479),false)
 assert.equal(solarStorm(w.seed,525480),true)
 assert.equal(solarStorm(w.seed,529080),false)
 advanceTicks(w,300)
 assert.ok(radioStatus(w).flare&&w.history.some(h=>h.type==='flare'&&h.t===525480))
 assert.equal(rates(w).income,0)
 command(w,'ice',[true])
 const bulk=reload(w)
 advanceTicks(w,3600*30+38)
 assert.ok(!w.feedIce&&w.history.some(h=>h.type==='flareEnd'&&h.t===529080))
 advanceTicks(w,1)
 assert.equal(w.feedIce,true)
 advanceTicks(bulk,3600*30+39)
 assert.deepEqual(bulk,w)
 console.log('PASS seed-fixed flare, scheduled recovery and replay of postponed commands')
}
{
 const w=start()
 advanceTicks(w,38,[0,-1])
 assert.deepEqual(w.radio.steer,[0,0])
 advanceTicks(w,1,[0,-1])
 assert.deepEqual(w.radio.steer,[0,-1])
 const saved=reload(w)
 advanceTicks(w,80)
 for(let i=0;i<80;i++)advanceTicks(saved,1)
 assert.deepEqual(saved,w)
 assert.deepEqual(w.radio.steer,[0,0])
 console.log('PASS steering and release use the same delayed route at 1× and in bulk')
}
