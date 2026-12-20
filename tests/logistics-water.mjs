// Branch off the fully funded mission after the grid milestone. As for
// logistics-campaign.mjs, issue these orders at lunar reception.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {advanceTicks,executeCommand,restorePower} from '../src/sim.mjs'
import {E_MELT} from '../src/industry.mjs'
import {jointLoss} from '../src/line-physics.mjs'

const dir='logs/logistics26/'
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' ≠ '+b)
for(const preset of ['intro','standard','realistic']){
 const path=dir+preset+'-'
 const {w}=JSON.parse(readFileSync(path+'gridLink.json','utf8'))
 restorePower(w)
 const r=w.rovers[0],rope=w.lines.find(l=>l.kind==='rope'),pipe=w.lines.find(l=>l.kind==='pipe')
 const init=w.t,kwh=w.kwh,T=Math.min(...pipe.temperatures)
 assert.ok(T<273.15&&pipe.options.heated&&!w.water&&!pipe.transit&&!pipe.tank)
 const issue=(l,...args)=>assert.equal(executeCommand(w,{cmd:'dispatchLine',args:[l.id,...args]}),'')
 const wait=done=>{
  if(!done())advanceTicks(w,86400*30,undefined,()=>done()||w.tip||r.stalled||pipe.fault)
  assert.ok(done()&&!w.tip&&!r.stalled&&!pipe.fault,JSON.stringify({at:w.t,r,wait:String(done),why:pipe.blocked,err:pipe.fault}))
 }
 wait(()=>!w.realism.battery||r.kwh===1.2)
 issue(rope,'ice')
 const site=w.sites.find(s=>s.line===rope.id)
 assert.ok(site.ice>0)
 issue(rope,'collect',0)
 wait(()=>rope.hopper.ice>0)
 issue(rope,'collect',-1)
 const {kg,ice}=rope.hopper
 close(kg,200);close(ice,kg*site.ice)
 const first=w.t
 issue(pipe,'mode','in')
 wait(()=>pipe.delivered>0)
 issue(pipe,'mode','off')
 const h=rope.hopper
 close(kg,h.kg+pipe.processed)
 close(h.ice+pipe.tank+pipe.transit+pipe.leaked+pipe.vented+(pipe.sublimed||0)+w.water,ice)
 close(kg-ice,h.kg-h.ice)
 close(pipe.delivered,w.water)
 close(pipe.leaked,jointLoss(1,Math.ceil(pipe.length/5)))
 close(pipe.energy,pipe.traceKwh+pipe.heat+(pipe.lift||0)+(pipe.processed*E_MELT+pipe.buffer)/3.6e6)
 assert.ok(pipe.traceKwh>0&&pipe.delivered>.99&&pipe.processed>=1)
 const report={preset,start:init,elapsed:w.t-init,delivery:w.t-first,deposit:[site.x,site.y],kg,ice,
  initialK:T,finalK:Math.min(...pipe.temperatures),water:w.water,leaked:pipe.leaked,vented:pipe.vented,
  processed:pipe.processed,remote:pipe.tank,traceKwh:pipe.traceKwh,lineKwh:pipe.energy,busKwh:w.kwh-kwh}
 writeFileSync(path+'water.json',JSON.stringify(report,null,2))
 console.log(report)
}
