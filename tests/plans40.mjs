import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {loadMission} from '../src/save.mjs'
import {advanceTicks,command,restorePower} from '../src/sim.mjs'
import {simulate} from '../src/sim-batch.mjs'
import {delivery} from '../src/ryugu.mjs'
import {nearby,deposit,jumps} from '../src/ryugu-world.mjs'
import {advanceSurface,createSurface,enqueue,forecast,available,packLimit,forces,migrateSurface} from '../src/ryugu-surface.mjs'
import {fixture,plan} from './ryugu-campaign.mjs'
import {sky} from '../src/physics.mjs'
import {radioDesk} from '../src/control-voice.mjs'

const make=()=>Object.assign(createSurface({time:0,mass:200,fuel:2}),{phase:'landed',z:0})
const report=surface=>({mission:{surface}})
const s=make(),b=nearby(s)[0]
const grip={action:'grip',id:b.id},mine={action:'mine',kg:20},seal={action:'seal'}
const heat={action:'heat',temperature:900,seconds:86400,watts:0}
const program=[grip,mine,seal,heat]
const ahead=forecast(report(s),0,program)
assert.equal(s.results.length,0)
assert.equal(ahead.rows.length,4)
assert.equal(ahead.end.raw,0);assert.ok(ahead.end.carbon>0)
enqueue(s,program)
advanceSurface(s,643)
const resumed=JSON.parse(JSON.stringify(s))
advanceSurface(s,86400)
for(let t=650;t<86400;t+=551)advanceSurface(resumed,t)
advanceSurface(resumed,86400)
assert.deepEqual(s,resumed)
assert.deepEqual(s.results,ahead.rows)
assert.ok(s.scattered>0&&s.closed)
assert.equal(s.rock,b.id)
assert.ok(available(s).kg<deposit(s).kg)
assert.ok(forces(s).hold>forces(s).reaction)
assert.equal(s.raw,0)
for(const [orders,why] of [
 [[mine],'recoil'],[[grip,mine,heat],'vent'],[[grip,mine,seal,{...heat,watts:500}],'battery'],
 [[{action:'hop',east:0,north:0,up:.6}],'escape'],[[{action:'drive',speed:1,seconds:10}],'slip'],
 [[{action:'grip',id:99999999}],'far'],[[grip,mine,{...heat,temperature:400,seconds:30}],'time']
]){
 const q=make(),f=forecast(report(q),0,orders)
 assert.equal(f.rows.at(-1).reason,why)
 enqueue(q,orders)
 advanceSurface(q,86400)
 assert.deepEqual(q.results,f.rows)
 if(why==='escape')assert.equal(q.phase,'lost')
 if(why==='vent')assert.ok(q.vented>0&&!q.cargo)
 if(why==='recoil')assert.ok(q.visits.length&&!q.raw)
 if(why==='battery')assert.equal(q.results.at(-1).battery,0)
}
{
 const q=make()
 q.inside=233.001;q.battery=0;q.lat=90
 advanceSurface(q,300)
 assert.ok(q.blackout&&q.coldPack)
 assert.equal(packLimit(q),q.kit.pack/2)
 q.inside=193.00001
 advanceSurface(q,600)
 assert.equal(q.failure,'cold')
}
{
 const q=make()
 const [low,high]=jumps(q,{lat:.04,lon:1.65},0)
 assert.ok(low.maxHeight<high.maxHeight)
 const orders=[{action:'jet',...low.velocity},{action:'wait',seconds:23}]
 const f=forecast(report(q),0,orders)
 enqueue(q,orders)
 advanceSurface(q,300)
 const again=JSON.parse(JSON.stringify(q))
 advanceSurface(q,7200);advanceSurface(again,7200)
 assert.deepEqual(again,q)
 assert.deepEqual(q.results,f.rows)
 assert.ok(q.fuel<2&&q.lat>0&&q.visits.length===1)
}
{
 const q=make()
 enqueue(q,[grip,mine,{...heat,watts:300,seconds:60}])
 advanceSurface(q,1180)
 const T=q.temperature
 advanceSurface(q,1600)
 assert.ok(T>q.temperature&&q.temperature>250&&q.lostJ>0)
}
{
 const q=make()
 delete q.kit
 Object.assign(q,{phase:'mine',raw:9,progress:.5,siteOffset:142,pits:{142:10},pitX:{142:0},fixed:true})
 migrateSurface(q)
 assert.ok(Math.abs(q.lon-142*360/560)<1e-8)
 const before=available(q)
 assert.equal(q.digKey,before.key)
 assert.equal(q.pits[before.key],10)
 assert.ok(q.cut<=10+before.kg)
 advanceSurface(q,1000)
 assert.ok(q.pits[before.key]<=deposit(q).kg+1e-6)
}
// The v34 packet, the flight computer, and all observations in transit
// must migrate together without changing mass, stock or lunar clock.
const originals=JSON.parse(gunzipSync(readFileSync(new URL('./ryugu34.json.gz',import.meta.url))))
for(const name of ['hover','touch','mine','heat','water','return']){
 const old=originals[name],raw=JSON.stringify(old)
 const {world:w}=loadMission(k=>k==='lrfs34.world'?raw:null)
 assert.equal(w.v,40);assert.equal(w.t,old.t)
 const s=w.ryugu.surface
 assert.equal(s.mass,old.ryugu.surface.mass)
 assert.equal(s.battery,old.ryugu.surface.battery)
 assert.equal(s.lat,0);assert.equal(s.lon,0)
 assert.ok(w.ryuguReport.mission.surface.kit)
 assert.ok(w.ryugu.downlink.every(p=>p.mission.surface.kit))
 assert.equal(Object.values(s.pits).reduce((a,b)=>a+b,0),Object.values(old.ryugu.surface.pits).reduce((a,b)=>a+b,0))
 const copy=restorePower(JSON.parse(JSON.stringify(w)))
 advanceTicks(w,18000);advanceTicks(copy,321);advanceTicks(copy,17679)
 assert.equal(JSON.stringify(w.ryugu),JSON.stringify(copy.ryugu))
}
{
 const w=fixture()
 assert.equal(command(w,'ryugu',['launch',plan]),'')
 const m=w.ryugu
 // Isolate a short link interval. Neither the campaign nor the start saves
 // take this shortcut.
 m.phase='out';w.t=m.out.end-60;w.span=null;w.sun=sky(w.t,undefined,w)
 advanceTicks(w,30*1000)
 const issue=orders=>command(w,'ryugu',['plan',{orders}])
 assert.equal(issue([{action:'mine',kg:-1}]),'invalid')
 assert.equal(issue([{action:'wait',seconds:1e30}]),'invalid')
 assert.equal(issue([{action:'touch',speed:.02}]),'')
 assert.equal(issue(program),'')
 assert.equal(m.uplink.length,2)
 assert.ok(m.uplink[0].due===delivery(w.t))
 assert.equal(m.surface.phase,'hover')
 const result=simulate(w,{speed:1000000,expedition:true,steer:[0,0],ticks:30*4000})
 assert.equal(result.used,30*4000)
 assert.equal(result.reason,undefined)
 assert.ok(result.notifications.some(o=>o.type==='ryuguUpdate'))
 assert.deepEqual(result.notifications.filter(o=>o.seq).map(o=>o.action),['touch','grip','mine','seal'])
 assert.ok(w.ryuguReport.mission.surface.results.length>0)
 assert.ok(!w.ryuguReport.pending&&w.ryuguReport.t<w.t)
 assert.ok(m.surface.fixed)
 // Hold the wing dark. Reports emitted before the outage may still arrive.
 m.surface.damage=1;m.surface.battery=0
 advanceTicks(w,30*3600)
 assert.ok(m.silent&&m.surface.blackout)
 const last=w.ryuguReport.t
 advanceTicks(w,30*600)
 assert.equal(w.ryuguReport.t,last)
 m.surface.damage=0
 advanceTicks(w,30*30000)
 assert.ok(w.ryuguReport.t>last)
}
{
 const w=fixture(),spoken=[]
 const desk=radioDesk({say:id=>spoken.push(id),silence(){}},true)
 w.ryuguReport={mission:{id:1}}
 desk.observe(w)
 for(const t of [0,60000,120000]){
  w.history.push({type:'lowBattery',id:'rover0',t})
  desk.observe(w,[],t,true)
  desk.update(null,t)
 }
 assert.equal(spoken.length,1)
 assert.equal(w.history.filter(e=>e.type==='lowBattery').length,3)
 w.history.push({type:'lowBattery',id:'rover0',t:180000})
 desk.observe(w,[],180000,false)
 desk.update(null,180000)
 assert.deepEqual(spoken,['battery-01'],'Returning to the lunar view must not reset the per-world record')
 assert.equal(w.history.filter(e=>e.type==='lowBattery').length,4)
}
console.log('PASS v34 expedition migration, delayed queues, prediction, thermal limits, escape and playback')
