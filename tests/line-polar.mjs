// Supplied-parts integration test for the measured polar slope.
// For the separate funded campaign use logistics-campaign.mjs.
import assert from 'node:assert/strict'
import {init,command,advanceTicks,dock} from '../src/sim.mjs'
import {ICE_BASIN} from '../src/terrain.mjs'
import {lineQuote,stock} from '../src/line-build.mjs'
import {vitaminMass} from '../src/vitamins.mjs'

const w=init(),r=w.rovers[0],path=[dock,ICE_BASIN]
assert.equal(w.realism.preset,'intro')
const options={core:true,tension:1800,trip:200}
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-6,x+' ≠ '+y)
const draft=lineQuote(w,'rope',path)
assert.equal(draft.warn,'clearance')
const q=lineQuote(w,'rope',path,options)
assert.equal(q.err,'metal')
assert.ok(q.iceSite&&!q.warn)
function minimumHeight(line){
 let min=Infinity
 for(const {a,b,sag} of line.spans)for(const p of line.points){
  if(p.s<a.s||p.s>b.s)continue
  const u=(p.s-a.s)/(b.s-a.s)
  min=Math.min(min,a.z+4+(b.z-a.z)*u-4*sag*u*(1-u)-p.z)
 }
 return min
}
assert.ok(minimumHeight(draft)<1.4&&minimumHeight(q)>1.4)
for(const [part,n] of Object.entries(q.parts)){
 if(part==='feed')w.feed+=n
 else (vitaminMass[part]?w.equipment:w.metal.stock)[part]+=n
}
assert.equal(command(w,'line',['rope',path,options]),'')
for(const part in q.parts)close(stock(w,part),0)
const l=w.lines[0]
function run(seconds,done){
 advanceTicks(w,30*seconds,undefined,()=>done()||r.stalled||w.tip||l.fault)
 assert.ok(done()&&!r.stalled&&!w.tip&&!l.fault,JSON.stringify({
  t:w.t,at:[r.x,r.y],stalled:r.stalled,charge:r.kwh,load:r.load,work:w.lineWork,
  built:l.built,fault:l.fault,blocked:l.blocked,hopper:l.hopper,carts:l.carts,queue:l.queue
 }))
}
run(30000,()=>!w.lineWork)
assert.ok(l.ready&&w.accounts.paid.iceLine)
close(l.built,l.length)
close(r.load,0)
const departed=w.t,buildKwh=w.kwh
const dispatch=(...args)=>assert.equal(command(w,'dispatchLine',[l.id,...args]),'')
dispatch('ice')
const site=w.sites.find(s=>s.line===l.id)
assert.ok(site?.ice>0)
dispatch('collect',0)
dispatch('mode','full')
run(7200,()=>l.delivered>=100)
close(l.delivered,100)
close(w.delivered+w.ice,l.delivered)
close(w.ice,100*site.ice)
close(l.energy,l.heat+l.lift)
close(570-site.m,l.delivered+l.hopper.kg+r.load+l.carts[0].load)
console.log(JSON.stringify({
 fixture:'supplied rope parts, intro',path,options,metres:l.length,grade:l.grade,spans:l.spans.length,
 minHeight1200N:minimumHeight(draft),minHeight1800N:minimumHeight(l),
 sag:Math.max(...l.spans.map(s=>s.sag)),tension:Math.max(...l.spans.map(s=>s.tension)),
 kg:l.kg,local:l.local,parts:l.parts,trips:l.trips,sinterKwh:l.sinterKwh,
 commissioned:l.commissioned,returned:departed,buildKwh,
 dispatchSeconds:w.t-departed,dispatchKwh:w.kwh-buildKwh,driveKwh:l.energy,
 site:[site.x,site.y],iceKg:w.ice,dryKg:w.delivered,remaining:site.m,hopper:l.hopper.kg,aboard:r.load
},null,2))
