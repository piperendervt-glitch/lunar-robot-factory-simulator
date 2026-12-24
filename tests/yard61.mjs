import assert from 'node:assert/strict'
import {init,advanceTicks,command,quote,cell,plan,dock,deckTilt,install} from '../src/sim.mjs'
import {presets} from '../src/manifest.mjs'
import {rates,specs} from '../src/power.mjs'
import {origin} from '../src/contracts.mjs'
import {architectureQuote,installArchitecture} from '../src/architecture.mjs'
import {townQuote} from '../src/town.mjs'
import {townBlocked} from '../src/town-space.mjs'
import {linked,yardEnd} from '../src/yards.mjs'
import {register,placeMember} from '../src/yard-build.mjs'
import {lineQuote} from '../src/line-build.mjs'
const close=(a,b,e=1e-8,m)=>assert.ok(Math.abs(a-b)<=e,(m||'')+' '+a+' vs '+b)
const copy=w=>JSON.parse(JSON.stringify(w))
function base(preset='standard'){
 const w=init({...presets.standard,realism:{preset}})
 w.free=true;w.feed=2000;w.packedFeed=0
 w.equipment.solar=2;w.equipment.battery=20;w.store=400
 return w
}
const site={kind:'yard',x:8,y:-14,nx:2,ny:2,h:1}
function finish(w,limit=3e6){
 const r=w.rovers[0]
 advanceTicks(w,limit,undefined,()=>!w.lineWork&&!r.recharging||r.stalled||w.tip)
 assert.ok(!w.lineWork&&!r.stalled&&!w.tip,'the crew finishes '+JSON.stringify([w.lineWork?.phase,r.stalled]))
}
// Set parts down at once where the test is about something else.
function order(w,p){
 assert.equal(command(w,'town',[p]),'')
 if(w.lineWork.phase==='print')w.lineWork.left=1
 finish(w)
}
{
 // The crew carries the frames out one by one and keys them together.
 const w=base(),kept=copy(w),feed=w.feed,q=townQuote(w,site)
 assert.equal(q.err,'')
 assert.deepEqual(copy(w),kept,'a preview changes nothing')
 assert.equal(q.trips,4);close(q.kg,120)
 assert.ok(q.gap>.1&&q.tilt>.02,'bare sloping ground makes the frame lean')
 const local=origin(w).local
 assert.equal(command(w,'town',[site]),'')
 close(w.feed,feed-120)
 assert.ok(!w.yards,'nothing stands before the first frame is there')
 w.lineWork.left=1
 const r=w.rovers[0]
 advanceTicks(w,2e6,undefined,()=>w.yards)
 assert.equal(w.yards[0].cells.length,1)
 assert.ok(Math.hypot(r.x-8,r.y+14)<=2.4&&r.lineBuilder!=null,'set by the arm on the rover beside it')
 const other=copy(w)
 finish(w);finish(other)
 assert.deepEqual(copy(w),copy(other),'a save in the middle goes on the same way')
 const y=w.yards[0]
 assert.equal(y.cells.length,4)
 close(Math.acos(Math.cos(y.pitch)*Math.cos(y.roll)),q.tilt,2e-3,'the preview shows the lean')
 close(origin(w).local-local,120,1e-6)
 assert.equal(w.cells.length,kept.cells.length,'the base frame is not extended')
 assert.ok(townBlocked(w,8,-14)&&!townBlocked(w,8,-11))
 // A road through the yard goes around it.
 const path=plan(w,{...r,x:8.5,y:-17},{x:8.5,y:-10.5})
 assert.ok(path.length&&path.every(p=>!townBlocked(w,p.x,p.y)))
 // The base stays level, whatever happens to the yard.
 assert.ok(deckTilt(w)<.02)
 const a=y.cells[0]
 // Machines that need stock carried to them are refused with a reason.
 for(const k of ['belt','coil','fab','lMre','mirror'])assert.equal(quote(w,a.id,0,1,k).err,'yardModule',k)
 assert.equal(quote(w,a.id,1).err,'')
 assert.equal(quote(w,a.id,0).err,'taken')
 assert.equal(quote(w,a.id,5).err,'reach')
 // A second layer is within reach of the crew arm. A tall third is not.
 order(w,{kind:'yardPart',id:a.id,dir:4,h:1})
 const top=y.cells.at(-1)
 assert.deepEqual([top.x,top.y,top.z],[0,0,2])
 close(top.links[0],a.id)
 assert.equal(quote(w,top.id,4,1.5).err,'high')
 // Equipment is taken from stock and returns to stock.
 const cores=w.cores,spares=w.spares,left=w.feed
 const b=y.cells.find(c=>c.x===1&&!c.y)
 assert.equal(command(w,'request',[b.id,0,1,'battery']),'')
 close(w.feed,left-specs.battery.print);assert.equal(w.cores,cores-specs.battery.core)
 assert.ok(w.spares<spares)
 if(w.lineWork.phase==='print')w.lineWork.left=1
 finish(w)
 assert.equal(cell(w,b.id).k,'battery')
 assert.equal(command(w,'remove',[a.id]),'space','it carries another frame')
 assert.equal(command(w,'remove',[b.id]),'');finish(w)
 assert.equal(cell(w,b.id).k,'')
 close(w.feed,left,1e-6);assert.equal(w.cores,cores);close(w.spares,spares,1e-9)
 // Taking everything up leaves no yard and no lost material.
 assert.equal(command(w,'remove',[top.id]),'');finish(w)
 for(const x of y.cells.map(c=>c.id).reverse()){assert.equal(command(w,'remove',[x]),'');finish(w)}
 assert.equal(w.yards.length,0)
 close(w.feed,feed,1e-6)
 assert.ok(!townBlocked(w,8,-14))
}
// Stand a yard up at once, on the same records that the crew leaves.
function stand(w,p,more=[]){
 const q=townQuote(w,p)
 assert.equal(q.err,'')
 const j={plan:p,bays:q.bays}
 register(w,j,q)
 for(const b of q.bays)assert.ok(placeMember(w,j,b))
 const y=w.yards.at(-1)
 for(const [x,Y,k] of more)install(w,{id:y.cells.find(c=>c.x===x&&c.y===Y&&!c.k).id,k,packedFeed:0},true)
 w.rev++
 return y
}
const lean=y=>Math.acos(Math.cos(y.pitch)*Math.cos(y.roll))
{
 // A graded foundation takes out the slope that bare ground passes on.
 const bare=base(),raft=base()
 const q=architectureQuote(raft,{kind:'base',x:8,y:-14})
 assert.equal(q.err,'')
 installArchitecture(raft,q.pieces)
 const p={...site,x:8,y:-14,nx:1,ny:1}
 const a=stand(bare,p),b=stand(raft,{...p})
 for(const w of [bare,raft])advanceTicks(w,2)
 assert.ok(lean(a)>.03&&lean(b)<.002,lean(a)+' '+lean(b))
 assert.ok(b.sink<a.sink)
 // Its load passes through the foundation to the soil under it.
 assert.ok(b.pads.length===4)
 close(b.pads.reduce((s,p)=>s+p.n,0),30*1.62,.5)
 // Nothing levels it for the player, and heavier goods sink it further.
 const sink=b.sink
 install(raft,{id:b.cells[0].id,k:'block',packedFeed:0},true);raft.rev++
 advanceTicks(raft,2)
 assert.ok(b.sink>sink)
}
{
 // An arm of frames out over nothing overturns its own yard. The quote
 // says so beforehand and does not forbid it. The base is not touched.
 const w=base(),y=stand(w,{...site,nx:1,ny:1})
 advanceTicks(w,2)
 let id=y.cells[0].id,q
 for(const [dir,h] of [[4,.3],[0,.3],[0,.3],[0,.3]]){
  const p={kind:'yardPart',id,dir,h}
  q=townQuote(w,p)
  assert.equal(q.err,'')
  if(q.warnings.includes('tip'))break
  const j={plan:p,bays:q.bays}
  register(w,j,q);assert.ok(placeMember(w,j,q.bays[0]))
  id=y.cells.at(-1).id
  advanceTicks(w,60)
  assert.ok(!y.tip,'it rocks onto its next foot and stands')
 }
 assert.ok(q.warnings.includes('tip'))
 const j={plan:{kind:'yardPart',id,dir:0,h:.3},bays:q.bays}
 register(w,j,q);assert.ok(placeMember(w,j,q.bays[0]))
 advanceTicks(w,900)
 assert.ok(y.tip&&lean(y)+y.tip.angle>.1&&w.events.includes('yardDown'))
 assert.ok(!w.tip&&deckTilt(w)<.02)
 assert.equal(quote(w,id,4).err,'down')
 const again=copy(w)
 for(const a of [w,again])advanceTicks(a,300)
 assert.deepEqual(copy(w),copy(again))
}
{
 // Power crosses only through a cable. The panels stand in their own
 // light, the frames need their own heat, and the cable takes its loss.
 const w=base(),y=stand(w,{...site,nx:3,ny:1},[[0,0,'solar'],[2,0,'battery']])
 // Loaded all at once it rocks onto its next feet and stays there.
 advanceTicks(w,600)
 const alone=rates(w)
 assert.ok(!alone.yards&&!linked(w,y))
 const route=[dock,{x:8,y:-12.4}]
 const l=lineQuote(w,'grid',route,{})
 assert.equal(l.source,'yard'+y.id)
 w.lines.push({...l,err:'',ready:true,built:l.length,commissioned:0})
 y.kwh=1
 const before=w.store
 advanceTicks(w,1)
 assert.ok(linked(w,y)&&y.live&&w.store>before+.9,'its battery joins the bank with its charge')
 const r=rates(w),a=r.yards[0]
 assert.ok(a.made>.1&&r.cap>alone.cap+.9*specs.battery.kwh)
 assert.ok(r.loads.some(l=>l.kind==='yardHeat'&&l.kw>0))
 assert.ok(a.lost>=0&&a.lost<a.made)
 close(r.gen-alone.gen,a.made-a.lost,1e-6)
 assert.equal(command(w,'grid',[w.lines[0].id,'open']),'')
 advanceTicks(w,1)
 assert.ok(!y.live&&y.kwh>0&&!rates(w).yards)
 // It sits on the map for ships, shelters and other sites as well.
 assert.ok(architectureQuote(w,{kind:'base',x:8,y:-14}).err!=='')
 assert.equal(townQuote(w,{...site,x:10,y:-13}).err,'space')
 assert.equal(townQuote(w,{...site,x:-5,y:0}).err,'ship')
}
{
 // The cable crew stops beside the frame. It never drives through it.
 const w=base(),y=stand(w,{...site,nx:3,ny:1},[[0,0,'solar']])
 w.metal.stock.cable=5
 assert.equal(lineQuote(w,'grid',[dock,{x:8,y:-14}],{}).err,'site')
 const end=yardEnd(w,y,dock)
 assert.ok(!townBlocked(w,end.x,end.y))
 assert.equal(command(w,'line',['grid',[dock,end],{}],0),'')
 finish(w)
 advanceTicks(w,2)
 assert.ok(w.lines[0].ready&&linked(w,y))
}
{
 // A world that has no yard keeps the same records as before.
 const w=base()
 advanceTicks(w,600)
 assert.ok(!('yards' in w))
}
console.log('yard61 ok')
