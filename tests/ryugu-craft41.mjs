import assert from 'node:assert/strict'
import {fixture,plan} from './ryugu-campaign.mjs'
import {command,advanceTicks,restorePower} from '../src/sim.mjs'
import {startWorld} from '../src/starts/index.mjs'
import {craftDraft,craftLoad} from '../src/ryugu-craft.mjs'
import {craftDesk,craftEstimate,craftManifest} from '../src/ryugu-craft-ui.mjs'
import {dayCheck,referencePlan} from '../src/ryugu-estimate.mjs'
import {launchQuote} from '../src/ryugu.mjs'
import {createSurface,enqueue,advanceSurface} from '../src/ryugu-surface.mjs'
import {transfer,DAY} from '../src/ryugu-orbit.mjs'
import {spaceportMass} from '../src/spaceport.mjs'
import {bill} from '../src/machines.mjs'
import {townCargo} from '../src/town-cargo.mjs'

const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' vs '+y)
const send=(w,o)=>command(w,'ryugu',['launch',o])
const design=(id='efficient')=>({...plan,...craftDraft(id),day:1494,days:369,tier:'heavy'})
const landed=o=>{
 const q=craftLoad(o),s=createSurface({...q,time:1863*DAY,fuel:q.attitude,machine:bill(q.base)})
 enqueue(s,[{action:'touch',speed:.02}]);advanceSurface(s,s.t+1100,true)
 assert.equal(s.phase,'landed')
 return s
}
{
 const w=await startWorld('ready'),o=design(),q=launchQuote(w,o)
 assert.equal(q.err,'')
 assert.equal(launchQuote(w,{...o,reserve:48}).err,'')
 const old=JSON.stringify(w)
 const trial=dayCheck(q,q.out.end,w)
 close(trial.kg,40);close(trial.cargo,2.5)
 assert.ok(trial.night.ok)
 for(const ja of [true,false]){
  const ui={D:(a,b)=>ja?b:a,button:x=>x,credits:String}
  const html=craftDesk(w,o,ui,q.out)
  assert.match(html,ja?/最少 282 往復/:/At least 282 trips/)
  const heavy=design('heavy')
  const blocked=craftDesk(w,heavy,ui,q.out,null,launchQuote(w,heavy))
  assert.match(blocked,ja?/予約できません/:/cannot be booked/)
  for(const field of ['reserve','gear','craft.cuts',...Object.keys(o.craft).map(k=>'craft.'+k)])
   assert.ok(html.includes('name="'+field+'"'),field)
 }
 assert.equal(JSON.stringify(w),old)
 for(const [key,value] of [['mirrors',3],['panels',2],['pack',2.4],['radio',2],['bag',36],['pods',2]]){
  const p=design();p.craft[key]=value
  if(key==='pods')p.craft.pod=5
  const test=launchQuote(w,p)
  assert.ok(test.need.length,key)
  assert.ok(send(w,p))
 }
 for(const [key,value] of [['mirrors',-1],['panels',NaN],['pack',Infinity],['oven',0],['cuts',1.2],
  ['pods',5],['radio',0],['heater',1],['wheels','true'],['legs',null],['attitude',-1]]){
  const p=design();p.craft[key]=value
  assert.equal(launchQuote(w,p).err,'invalid')
  assert.equal(launchQuote(w,{...p,route:'earth'}).err,'invalid')
 }
 const expected=Object.entries(q.parts).reduce((n,[k,count])=>n+townCargo[k][0]*count,0)
 close(q.imports+q.leftover,expected)
 const mass=spaceportMass(w)
 assert.equal(send(w,o),'')
 close(spaceportMass(w),mass+expected)
 close(w.port.work.kg,q.imports+q.local)
 close(w.port.work.loads[0],o.reserve+o.craft.attitude)
 assert.equal(w.ryuguLog.leftover,14)
 for(const k in q.parts)assert.equal(w.equipment[k],0)
 assert.equal(w.metal.stock.pv,0);assert.equal(w.metal.stock.reflector,0)
 o.craft.pack=1.2
 assert.equal(w.ryugu.craft.pack,.6)
 const manifest=craftManifest(w.ryuguReport.mission,{D:(a,b)=>b})
 assert.match(manifest,/出発時の装備/)
 assert.match(manifest,/0\.6 kWh/)
 assert.match(manifest,/2\.5 kg × 1/)
 assert.doesNotMatch(manifest,/1\.2 kWh|<input|<select/)
 const other=restorePower(JSON.parse(JSON.stringify(w)))
 advanceTicks(w,320);advanceTicks(other,13);advanceTicks(other,307)
 assert.equal(JSON.stringify(w.ryugu),JSON.stringify(other.ryugu))
}
{
 const w=fixture('intro',true),o={...plan,...craftDraft('wheels'),route:'driver'}
 assert.equal(launchQuote(w,o).err,'stock')
 w.driver.robot=bill('lRover');w.metal.stock.lRover=1
 assert.equal(send(w,o),'')
 assert.equal(w.ryugu.robot.id,'lRover')
 assert.equal(w.driver.robot,undefined)
 assert.equal(w.ryuguRobot.id,'lBuilder')
 assert.equal(w.metal.stock.lRover,0)
 const s=landed(o)
 enqueue(s,[{action:'grip',id:691},{action:'hop',east:0,north:0,up:.01},{action:'drive',speed:.5,seconds:10}])
 assert.deepEqual(s.results.slice(-2).map(a=>a.reason),['claw','legs'])
 assert.ok(s.wheel.slip>.99)
 advanceSurface(s,s.t+2000,true)
 assert.equal(s.results.at(-1).reason,'slip')
 enqueue(s,[{action:'mine',kg:10}]);advanceSurface(s,s.t+2,true)
 assert.ok(s.flight&&s.z>0)
 assert.equal(s.job.reason,'recoil')
 assert.equal(s.raw,0)
}
{
 // The smaller of the vessel and bag limits a single collection.
 for(const [bag,oven,expected] of [[9,36,9],[36,9,9],[36,18,18]]){
  const o=design();Object.assign(o.craft,{bag,oven})
  const s=landed(o)
  enqueue(s,[{action:'grip',id:691},{action:'mine',kg:40}])
  advanceSurface(s,s.t+2400,true)
  close(s.raw,expected)
  assert.equal(s.results.at(-1).reason,'limited')
 }
 const h={...design('heavy'),route:'earth'},w=await startWorld('ready')
 const q=launchQuote(w,h)
 assert.equal(q.err,'')
 assert.equal(q.local,0)
 assert.equal(referencePlan(q).length,61)
 assert.equal(craftEstimate(h).trips,18)
 close(craftEstimate(h).kg,600)
 close(craftEstimate(h).cargo,40)
 assert.equal(craftEstimate(design('light')).trips,Infinity)
 assert.equal(craftEstimate(design(),transfer(1964*DAY,264,true)).cargo,0)
 const inventory=JSON.stringify([w.equipment,w.metal.stock,w.ryuguRobot,w.port])
 assert.equal(send(w,h),'')
 assert.equal(JSON.stringify([w.equipment,w.metal.stock,w.ryuguRobot,w.port]),inventory)
 assert.equal(w.ryugu.kit.podDry,64)
 const manifest=craftManifest(w.ryuguReport.mission,{D:a=>a})
 assert.match(manifest,/All parts made on Earth/)
 assert.match(manifest,/10 kg × 4/)
}
console.log('PASS Ryugu selected hardware, stock and leftovers, real launch, wheels and recoil, sample storage and day estimates')
