// Commissioning rigs with prebuilt rails, stocked docks and no clock edits.
// Run directly to continue both intact flights through arrival at Ryugu.
import assert from 'node:assert/strict'
import {advanceTicks,command,restorePower} from '../src/sim.mjs'
import {fixture,plan} from './ryugu-campaign.mjs'
import {launchQuote} from '../src/ryugu.mjs'
import {craftDraft} from '../src/ryugu-craft.mjs'
import {lunarLimit} from '../src/ryugu-direct.mjs'
import {expeditionDesk,newDraft} from '../src/ryugu-ui.mjs'
import {orbitalStock} from '../src/orbit-market.mjs'

const full=process.argv[1]?.endsWith('ryugu-driver43.mjs')
const go=(w,t)=>advanceTicks(w,Math.round((t-w.t)*30))
const normal={...plan,...craftDraft(),route:'driver'}
const large={...normal,day:23,days:201,reserve:111,g:335,braces:4}
const launch=(w,o)=>command(w,'ryugu',['launch',o])
{
 const w=fixture('intro','compact')
 for(const n of [-1,.5,Infinity])assert.equal(launch(w,{...large,braces:n}),'invalid')
 assert.equal(launch(w,{...large,braces:3}),'load')
 const q=launchQuote(w,large)
 assert.ok(q.shot.payloadG>335&&q.shot.payloadG<q.rating)
 assert.equal(q.shot.lifts,4)
 assert.equal(launch(w,{...large,reserve:116}),'stage')
 const limit=lunarLimit(q,w)
 assert.ok(limit>312&&limit<313)
 for(const ja of [true,false]){
  const ctx={ja,D:(a,b)=>ja?b:a,txt:String,button:(k,s)=>s,credits:String,duration:String,elapsed:String}
  const html=expeditionDesk(w,{...newDraft(0),...large},'out',ctx)
  assert.ok(html.includes('312.2 kg')&&html.includes('name="braces"'))
  assert.ok(!/Infinity|NaN|300 kg rail limit|上限 300 kg/.test(html))
 }
 w.equipment.launchBrace--
 assert.equal(launch(w,large),'stock')
 w.equipment.launchBrace++
 w.driver.sections[5].banks=1
 assert.equal(launch(w,large),'capacity')
 assert.ok(lunarLimit(launchQuote(w,large),w)<limit)
 w.driver.sections[5].banks=30
 w.driver.bucket=10
 assert.equal(launch(w,large),'bucket')
 assert.ok(!w.ryugu&&w.equipment.launchBrace===4)
}
for(const [rail,o,kg] of [[true,normal,208.525],['rated',normal,208.525],['compact',large,308.525]]){
 const w=fixture('intro',rail),q=launchQuote(w,o),unsafe=rail===true
 assert.equal(q.err,'')
 assert.equal(q.mass,kg)
 assert.equal(!!q.shot.structure.first,unsafe)
 assert.equal(lunarLimit(q,w)>=kg,!unsafe)
 assert.equal(launch(w,o),'')
 assert.equal(w.equipment.launchBrace,0)
 assert.ok(Math.abs(orbitalStock(w,'propellant')-(360-q.fuel))<1e-7)
 go(w,240)
 assert.equal(w.driver.shot.onBucket,100)
 go(w,q.start-1)
 assert.equal(w.driver.shot.phase,'hold')
 assert.equal(w.driver.shot.onBucket,kg)
 const b=restorePower(JSON.parse(JSON.stringify(w)))
 go(w,q.start+10)
 go(b,q.start+.5);go(b,q.start+10)
 assert.equal(JSON.stringify(w.ryugu),JSON.stringify(b.ryugu))
 assert.equal(JSON.stringify(w.driver),JSON.stringify(b.driver))
 if(unsafe){
  assert.equal(w.ryugu.phase,'lost')
  assert.equal(w.ryuguReport.mission.failure,'railLoss')
  assert.equal(w.driver.lost,kg)
  assert.equal(w.driver.bucket,0)
  assert.ok(w.driver.sections[w.ryugu.broken.at/100].broken)
  assert.ok(!w.ryugu.intercept&&!w.driver.flying?.length&&!w.ryuguLog.ryLaunch)
  continue
 }
 go(w,q.out.start)
 assert.equal(w.ryugu.phase,'out')
 assert.equal(w.driver.received,kg)
 assert.equal(w.driver.lost,0)
 assert.ok(w.ryuguLog.ryLaunch)
 if(full){
  go(w,q.out.end)
  assert.equal(w.ryugu.surface.phase,'hover')
  go(w,w.ryugu.downlink[0].due)
  assert.ok(w.ryuguLog.ryArrival)
  const a=q.shot
  console.log(rail,{kg,days:o.days,arrival:w.t/86400,stress:a.structure.stress,g:a.payloadG,
   limit:lunarLimit(q,w),energy:a.energy,peakMW:a.peak/1000,upper:q.upper,miss:w.ryugu.intercept.miss})
 }
}
console.log('PASS Ryugu rail loads, cradles, lost craft, booking, save/replay and upper-stage handoff above 300 kg')
