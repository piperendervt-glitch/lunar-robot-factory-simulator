import assert from 'node:assert/strict'
import {init,executeCommand} from '../src/sim.mjs'
import {suggestions,guide,goals,allContractsPaid} from '../src/console-ui.mjs'
import {driverPlan} from '../src/driver-work.mjs'
import {siteBlocked} from '../src/apron.mjs'
import {combined} from './driver31-estimate.mjs'
const w=init()
assert.deepEqual(suggestions(w),[])
w.free=true
assert.equal(suggestions(w)[0][6],'mre')
w.order={items:{mre:1}}
assert.equal(suggestions(w)[0][0],'flight')
w.order=null
w.landers.push({items:{mre:1}})
assert.equal(suggestions(w)[0][0],'iron')
w.landers.pop()
w.accounts.paid.iron={t:1,cr:0}
assert.equal(suggestions(w)[0][0],'lunarTie')
delete w.accounts.paid.iron
Object.assign(w.equipment,{mre:1,glassworks:1,coater:1,earthPod:1})
assert.equal(suggestions(w)[0][0],'iron')
const targets=[]
while(suggestions(w).length){
 const [id]=suggestions(w)[0]
 assert.ok(!targets.includes(id))
 targets.push(id)
 w.accounts.paid[id]={t:0,cr:0}
}
for(const id of ['localRover','autoTon','town','firstCrew','driverTest','orbital','proof','buried','deepYear','division','rolling','transmit','coldDrive'])
 assert.ok(targets.includes(id),id)
assert.equal(allContractsPaid(w),true)
delete w.accounts.paid.deepYear
assert.equal(allContractsPaid(w),false)
w.habitats.push({method:'adit'})
assert.equal(suggestions(w)[0][1],'rooms:0')
w.crew.people.push({})
assert.equal(suggestions(w)[0][1],'people')
w.crew.people.pop()
w.crew.enabled=false
assert.deepEqual(suggestions(w),[])
w.crew.enabled=true
w.accounts.paid.deepYear={t:0,cr:0}
w.habitats.pop()
delete w.accounts.paid.buried
delete w.accounts.paid.airtight
w.equipment.earthPod=0
assert.equal(suggestions(w)[0][0],'delivery')
w.habitats.push({kind:'pod'})
assert.equal(suggestions(w)[0][0],'airtight')
w.accounts.paid.airtight={t:0,cr:0}
w.grid=.2;w.rovers[0].waitDock={index:1}
assert.deepEqual(suggestions(w).map(v=>v[0]),['dock','power','buried'])
const before=structuredClone(w)
for(const ja of [false,true]){
 const ui={D:(en,jp)=>ja?jp:en,button:(k,s)=>'<button data-key="'+k+'">'+s+'</button>',name:String,key:String,profile:'intro'}
 for(const html of [guide(w,ui),goals(w,'','',ui)]){
  assert.equal(html.includes('nextOptions'),html.includes('metalRoad'))
  assert.ok(html.includes(ja?'地下倉庫':'Cut and cover'))
  assert.ok(html.includes(ja?'ドックで毎回充電':'a chance to recharge'))
  assert.ok(!/undefined|NaN/.test(html))
 }
}
assert.deepEqual(w,before)
const a=init()
a.free=true
a.metal.builders[0]={mass:78,wear:0}
Object.assign(a.equipment,{driverHead:1,coilKit:10,pulser:1,rotorBank:1,feeder:8})
// A + the undivided 130 kg head = 208 kg. B + head = 190 kg.
assert.equal(driverPlan(a,{...combined,who:0}).err,'builder')
assert.equal(driverPlan(a,{...combined,who:2}).err,'builder')
assert.equal(executeCommand(a,{cmd:'driver',args:['build',{...combined,who:1}]}),'')
assert.equal(a.lineWork.who,1)
assert.equal(a.lineWork.builderKg,60)
const pad={x:-6,y:-25}
assert.ok(!siteBlocked(w,pad))
w.habitats.push({...pad})
assert.ok(siteBlocked(w,pad))
assert.equal(executeCommand(w,{cmd:'service',args:['freightPrint',pad]}),'site')
// A parked vehicle forced the loaded collector to try the east side.
// Clearing the north side does nothing until an explicit retry.
const site=init()
const carrier=site.rovers[0]
const east={x:9,y:-9,id:-5},north={x:7,y:-7}
site.lineWork={town:true,phase:'unload',bays:[{x:7,y:-9}]}
carrier.stalled={...east}
carrier.load=166.7
carrier.service='line'
site.rovers.push({...structuredClone(carrier),...north,stalled:null,load:0,service:null})
assert.equal(executeCommand(site,{cmd:'retry',args:[],rover:0}),'')
assert.equal(carrier.goal.x,east.x)
carrier.stalled={...east}
carrier.goal=null
site.rovers[1].x=11
assert.deepEqual(carrier.stalled,east)
assert.equal(executeCommand(site,{cmd:'retry',args:[],rover:0}),'')
assert.equal(carrier.goal.x,north.x)
assert.equal(carrier.goal.y,north.y)
assert.equal(carrier.load,166.7)
assert.equal(carrier.service,'line')
console.log('PASS later guidance, explicit builder payload, apron exclusion and manual unloading retry')
