// Starts at the same completed dock used by the long campaign. Epoch
// jumps here are isolated boundary tests, never used for campaign results.
import assert from 'node:assert/strict'
import {advanceTicks,command,restorePower,SAVE_VERSION} from '../src/sim.mjs'
import {configure,rates} from '../src/power.mjs'
import {sky} from '../src/physics.mjs'
import {initEarth,earthDisplay} from '../src/earth.mjs'
import {orbitalStock} from '../src/orbit-market.mjs'
import {launchQuote,returnedCarbon,returnClear,defaultSite} from '../src/ryugu.mjs'
import {podBudget} from '../src/ryugu-flight.mjs'
import {DAY,ryuguSky} from '../src/ryugu-orbit.mjs'
import {loadMission,writeMission} from '../src/save.mjs'
import {contracts,account} from '../src/contracts.mjs'
import {fixture,plan,back} from './ryugu-campaign.mjs'
import './ryugu-driver43.mjs'

const rail={...plan,route:'driver'}
const issue=(w,...args)=>command(w,'ryugu',args)
const go=(w,t)=>advanceTicks(w,Math.round((t-w.t)*30))
const roundtrip=w=>{
 let json
 writeMission(s=>json=s,w)
 return loadMission(k=>k==='lrfs'+SAVE_VERSION+'.world'?json:null).world
}
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-7,x+' ≠ '+y)
{
 // No other contract is a prerequisite, and later reports do not pay twice.
 const ids=['ryLaunch','ryArrival','ryGrip','ryWater','ryReturn']
 assert.equal(contracts.length,58)
 for(const id of ids){
  const w=fixture(),start=w.credits
  const s={start:0,end:1,rates:rates(w)}
  w.ryuguLog={[id]:true}
  account(w,s,1,true)
  assert.deepEqual(Object.keys(w.accounts.paid),[id])
  account(w,s,1,true)
  close(w.credits-start,w.economy.contracts[id])
 }
}
{
 const w=fixture()
 const pristine=JSON.stringify(w)
 for(const [options,error] of [[rail,'missing'],[{...plan,day:1},'late'],[{...plan,days:80.3},'invalid'],
  [{...plan,reserve:Infinity},'invalid'],[{...plan,route:'other'},'invalid']]){
  assert.equal(issue(w,'launch',options),error)
 }
 assert.equal(JSON.stringify(w),pristine)
 for(const [change,error] of [
  [q=>q.rovers[0].spec={...q.rovers[0].spec,cap:150},'payload'],
  [q=>q.rovers[0].spec={...q.rovers[0].spec,arm:false},'rover'],
  [q=>delete q.ryuguRobot,'stock'],[q=>q.chipStore.dock=[],'stock'],
  [q=>q.equipment.surveyPack=0,'stock'],[q=>q.equipment.samplePod=0,'stock'],
  [q=>q.metal.stock.pv=0,'stock'],[q=>q.metal.stock.reflector=0,'stock'],
  [q=>q.port.cryo.oxygen=0,'lox'],[q=>q.port.cryo.hydrogen=0,'lox'],
  [q=>q.port.own.ready=false,'pod'],[q=>q.port.own=null,'pod'],
  [q=>q.landers[0].damage=true,'pod'],[q=>q.credits=0,'fund']]){
  const f=structuredClone(w);change(f)
  assert.equal(issue(f,'launch',plan),error)
  assert.ok(!f.ryugu&&!f.ryuguLog)
 }
 w.metal.ready=w.ryuguRobot;delete w.ryuguRobot
 assert.equal(issue(w,'hold'),'')
 go(w,61)
 assert.equal(w.ryuguRobot.id,'lBuilder')
 assert.equal(w.metal.ready,null)
 assert.equal(w.ryuguHold,false)
 assert.equal(w.metal.stock.lBuilder,1)
}
{
 const w=fixture('intro',true)
 assert.equal(launchQuote(w,{...rail,brace:false}).err,'load')
 assert.equal(launchQuote(w,{...rail,g:121}).err,'load')
 assert.equal(launchQuote(w,{...rail,g:30}).err,'length')
 const long=structuredClone(w);long.driver.length=12000
 const blocked=launchQuote(long,rail)
 assert.ok(blocked.shot.prediction.nominal.impact)
 assert.ok(blocked.start<19*DAY-47000)
 const q=launchQuote(w,rail)
 const earth=fixture('realistic',true)
 const distant=launchQuote(earthDisplay(earth),rail)
 close(distant.start,q.start);close(distant.upper.fee,launchQuote(earth,rail).upper.fee)
 assert.equal(distant.shot.prediction,undefined)
 assert.equal(issue(w,'launch',rail),'')
 assert.equal(w.driver.shot.phase,'load')
 assert.equal(w.driver.shot.net,q.mass)
 configure(w,'driver',1,'off')
 go(w,q.start)
 assert.equal(w.ryugu.phase,'missed')
 assert.equal(w.driver.shots,0);assert.equal(w.driver.energy,0)
 const old=w.credits,remaining=orbitalStock(w,'propellant')
 assert.equal(issue(w,'rebook',plan),'late')
 assert.equal(issue(w,'rebook',{day:1494,days:369}),'')
 close(old-w.credits,w.ryugu.upper.fee)
 close(remaining,orbitalStock(w,'propellant'))
 assert.equal(w.ryuguLog.flights,1)
 assert.equal(w.driver.shot.fireAt,w.ryugu.start)
}
{
 const w=fixture(),q=launchQuote(w,plan),old=w.credits
 assert.equal(issue(w,'launch',plan),'')
 assert.equal(issue(w,'launch',plan),'busy')
 assert.equal(w.chipStore.used.processor,1)
 assert.ok(!w.ryuguRobot&&!w.equipment.processor&&!w.chipStore.dock.length)
 for(const k of ['lBuilder','pv','reflector'])assert.equal(w.metal.stock[k],0)
 for(const k of Object.keys(q.parts))assert.equal(w.equipment[k],0)
 close(old-w.credits,q.upper.fee)
 close(orbitalStock(w,'propellant'),360-q.fuel)
 assert.equal(w.port.work.task,'ryugu')
 assert.equal(w.rovers[0].service,'terminal')
 assert.equal(rates(w).loads.find(l=>l.id==='expedition').kw,.025)
 advanceTicks(w,157)
 const copy=roundtrip(w)
 go(w,DAY);go(copy,1200);go(copy,DAY)
 assert.equal(JSON.stringify(copy.ryugu),JSON.stringify(w.ryugu))
 assert.ok(w.landers[0].packed)
 close(w.landers[0].ryuguKg,q.mass+q.extra)
 close(w.ryugu.coolKwh,.6)
 const warm=roundtrip(w)
 configure(warm,'expedition',1,'off')
 go(warm,q.out.start)
 assert.equal(warm.ryugu.failure,'warm')
 assert.ok(!warm.ryuguLog.ryLaunch)
 go(w,q.start)
 assert.ok(w.ryugu.lift&&!w.port.own&&!w.landers.length)
 assert.ok(!rates(w).loads.some(l=>l.id==='expedition'))
 go(w,q.out.start)
 assert.equal(w.ryugu.phase,'out')
 close(w.ryugu.cruiseKwh,.033)
 assert.ok(w.accounts.paid.ryLaunch)
 // Inject a short orbital endpoint fixture. Test both directions of the
 // long link, and loss of power at the lunar relay.
 w.t=q.out.end-60;w.span=null;w.sun=sky(w.t,undefined,w)
 go(w,q.out.end)
 const m=w.ryugu
 assert.equal(m.surface.phase,'hover')
 assert.equal(w.ryuguReport.mission.phase,'out')
 assert.ok(!w.accounts.paid.ryArrival)
 assert.equal(issue(w,'touch'),'state')
 const due=m.downlink[0].due
 assert.ok(due-w.t>810)
 go(w,due-1/30)
 assert.equal(w.ryuguReport.mission.phase,'out')
 const outage=roundtrip(w)
 configure(outage,'base',1,'off')
 go(outage,due+100)
 assert.equal(outage.ryuguReport.mission.phase,'out')
 assert.ok(!outage.accounts.paid.ryArrival)
 configure(outage,'base',1,'all')
 go(outage,due+200)
 assert.ok(outage.accounts.paid.ryArrival)
 configure(outage,'base',1,'off')
 assert.equal(issue(outage,'touch'),'down')
 go(w,due)
 assert.equal(w.ryuguReport.mission.surface.phase,'hover')
 assert.ok(!('seed' in w.ryuguReport.mission.surface))
 assert.ok(w.accounts.paid.ryArrival)
 assert.equal(issue(w,'drive'),'invalid')
 assert.equal(issue(w,'touch'),'')
 assert.equal(issue(w,'slam'),'state')
 const link=ryuguSky(w.t),when=w.ryuguReport.pending.due
 assert.ok(when-w.t>=link.delay+4096/link.bps)
 go(w,when-1/30)
 assert.equal(m.surface.phase,'hover')
 const saved=roundtrip(w)
 go(w,when)
 assert.equal(m.surface.phase,'descent')
 assert.equal(w.ryuguReport.mission.surface.phase,'hover')
 go(w,when+2000);go(saved,when+851);go(saved,when+2000)
 assert.equal(JSON.stringify(saved.ryugu),JSON.stringify(m))
 assert.equal(w.ryuguReport.mission.surface.phase,'landed')
 assert.equal(issue(w,'grip'),'')
 go(w,w.t+2400)
 assert.equal(w.ryuguReport.mission.surface.phase,'fixed')
 assert.ok(w.accounts.paid.ryGrip)
 assert.equal(issue(w,'return',back),'')
 go(w,w.t+2400)
 assert.equal(w.ryuguReport.mission.reject,'state')
 assert.equal(returnedCarbon(w),0)
 // Test limiting the sample after a real rejection. The full-length
 // alternative in ryugu-campaign.mjs obtains 5 kg from four actual cuts.
 Object.assign(m.surface,{cargo:5,carbon:.64,water:2.28})
 assert.equal(issue(w,'return',{...back,site:{x:999,y:0}}),'invalid')
 assert.ok(returnClear(w,defaultSite))
 assert.equal(returnClear(w,w.rovers[0]),false)
 assert.equal(issue(w,'return',back),'')
 go(w,w.t+2400)
 assert.equal(w.ryuguReport.mission.reject,'lox')
 assert.ok(!m.back)
 const site={x:-33,y:-48}
 assert.equal(issue(w,'return',{...back,kg:2.7,site}),'')
 go(w,w.t+2400)
 assert.ok(m.back)
 assert.deepEqual(m.back.site,site)
 close(podBudget(2.7,m.back.dv),34.88136809197139)
 assert.equal(returnedCarbon(w),0)
}
{
 const w=fixture('realistic')
 w.ryuguLog={pits:{0:2},landings:[{carbon:.162}]}
 initEarth(w)
 assert.equal(earthDisplay(w).ryuguLog.pits,undefined)
 close(returnedCarbon(w),.162)
 const v29=fixture()
 v29.v=29;delete v29.equipment.samplePod;delete v29.economy.contracts.ryLaunch
 restorePower(v29)
 assert.equal(v29.v,SAVE_VERSION);assert.equal(v29.equipment.samplePod,0)
 assert.equal(v29.economy.contracts.ryLaunch,108)
}
console.log('PASS Ryugu inventory, release, missed flight, power, delayed plans, contracts and saves')
