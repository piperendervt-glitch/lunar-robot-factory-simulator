import assert from 'node:assert/strict'
import {command,restorePower,advanceTicks,SAVE_VERSION} from '../src/sim.mjs'
import {startWorld,arrivals} from '../src/starts/index.mjs'
import {fixture,plan} from './ryugu-campaign.mjs'
import {DAY} from '../src/ryugu-orbit.mjs'
import {radioDesk} from '../src/control-voice.mjs'
import {launchQuote} from '../src/ryugu.mjs'
import {newDraft,expeditionDesk,ryuguGuide} from '../src/ryugu-ui.mjs'
import {chartRange,centreChart} from '../src/ryugu-charts.mjs'
import {rates} from '../src/power.mjs'
import {craftDraft} from '../src/ryugu-craft.mjs'
import {warpTimes} from '../src/ryugu-clock.mjs'

const ui=ja=>({ja,D:(a,b)=>ja?b:a,txt:String,button:(k,s)=>'<button data-key="'+k+'">'+s+'</button>',credits:String,duration:String,elapsed:String})
const json=JSON.stringify
const direct={...newDraft(0),route:'earth',day:1494,days:369}
const w=fixture()
for(const ja of [true,false]){
 const ctx=ui(ja)
 assert.ok(ryuguGuide(w,ctx).includes(ja?'電波':'Radio'))
 const blank=expeditionDesk(w,direct,'back',ctx)
 assert.ok(blank.includes(ja?'下の表か図から出発日を選んでください':'Choose a departure day'))
 assert.ok(!blank.includes('NaN')&&!blank.includes('685,711')&&!blank.includes('ryDo:return')&&!blank.includes('rySite'))
 const view=expeditionDesk(w,direct,'out',ctx)
 assert.ok(view.includes('ryOrbit')&&view.includes('ryDates')&&view.includes('ryCompare')&&view.includes('3,583.1')&&view.includes('1,411.9'))
 assert.ok(view.includes(ja?'必要な速度の変化':'Required speed change'))
 assert.ok(view.includes(ja?'まだ在りません':'No mass driver yet'))
 const driver=expeditionDesk(fixture('intro',true),{...newDraft(0),...plan,route:'driver'},'out',ctx)
 assert.ok(driver.includes(ja?'射出路の支えが、予測では耐えられません':'rail supports are predicted to fail'))
 const radio=radioDesk({say:()=>false,silence(){}},true,()=>ja?'ja':'en')
 const ids=['route','launch','arrival','touch','home','loss'].map(s=>'guide-ryugu-'+s)
 for(const id of ids)radio.introduce(id)
 assert.deepEqual(radio.pending,ids)
 for(const [i,id] of ids.entries()){
  const caption=radio.update(null,i*9000)
  assert.equal(caption.active,id)
  assert.match(caption.text[ja?1:0],ja?/[あ-ん]/:/[A-Za-z]/)
 }
 assert.equal(radio.update(null,60000).text,undefined)
 assert.equal(radio.pending.length,0)
}
const range=chartRange(direct,true,1500)
centreChart(direct,true,1887,250)
assert.ok(range.x<=1887&&range.x+range.dx>=1887)
for(const tier of ['small','medium','large','heavy']){
 const a=fixture(),o={...direct,tier}
 const before=json([a.port,a.equipment,a.chipStore,a.metal,a.ryuguRobot])
 const q=launchQuote(a,o),credits=a.credits
 assert.equal(q.err,'')
 assert.equal(command(a,'ryugu',['launch',o]),'')
 assert.equal(a.credits,credits-q.upper.fee)
 assert.equal(a.ryugu.upper.tier,tier)
 assert.equal(json([a.port,a.equipment,a.chipStore,a.metal,a.ryuguRobot]),before)
 assert.ok(!rates(a).loads.some(item=>item.id==='expedition'))
 assert.equal(warpTimes(a).at(-1).t,Math.ceil(warpTimes(a).at(-1).t))
 assert.equal(command(a,'ryugu',['launch',o]),'busy')
}
for(const [o,err] of [[{tier:'x'},'invalid'],[{day:0},'late'],[{day:1.5},'invalid'],[{tier:'small',...craftDraft('heavy')},'mass']]){
 const before=json(w)
 assert.equal(command(w,'ryugu',['launch',{...direct,...o}]),err)
 assert.equal(json(w),before)
}
assert.deepEqual(arrivals.map(s=>s.id),['arrival','direct'])
assert.equal(launchQuote(w,{...direct,reserve:1600}).err,'directTank')
for(const {id,day} of arrivals){
 const a=await startWorld(id)
 assert.equal(a.v,SAVE_VERSION)
 // Both titles fly four days less to avoid the hot pier at day 1863.
 assert.equal(day,1859)
 assert.equal(a.ryugu.out.start,1494*DAY)
 assert.equal(a.ryugu.out.end,1859*DAY)
 assert.equal(a.ryuguReport.mission.surface.phase,'hover')
 assert.equal(a.ryugu.route,id==='arrival'?'lander':'earth')
 assert.equal(!!a.ryuguLog.ryLaunch,id==='arrival')
 assert.equal(!!a.ryuguRobot,id==='direct')
 assert.equal(a.t,a.ryuguReport.due)
 const b=restorePower(JSON.parse(json(a)))
 advanceTicks(a,7200);advanceTicks(b,811)
 const resumed=restorePower(JSON.parse(json(b)))
 advanceTicks(resumed,6389)
 assert.ok(json(a)===json(resumed),'split replay of '+id)
}
console.log('PASS 41 chart selection, silent missing recordings, hardware, launches, starts and exact replay')
